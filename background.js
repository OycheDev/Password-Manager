"use strict";

importScripts("i18n.js", "common.js", "domain.js", "crypto.js", "vault.js", "totp.js", "fill.js");

const PEND = "sejf_pending";
const PEND_TTL = 5 * 60 * 1000;
const CAPTURE_ID = "pm-capture";
const ALL_URLS = { origins: ["<all_urls>"] };

let queue = Promise.resolve();
function serial(fn) {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

async function withVault(fn) {
  return serial(async () => {
    if (!(await Vault.resume())) return { locked: true };
    try {
      return await fn();
    } finally {
      Vault.lock();
    }
  });
}

async function setup() {
  try {
    await chrome.storage.session.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  } catch {}
  await chrome.alarms.create("pm-tick", { periodInMinutes: 0.5 });
  await syncCapture();
  await refreshBadge();
}

chrome.runtime.onInstalled.addListener(setup);
chrome.runtime.onStartup.addListener(setup);
setup();

let theme = null;

async function useLang() {
  const prefs = await Vault.getPrefs();
  lang = T[prefs.lang] ? prefs.lang : detectLang();
  theme = prefs.theme;
}

async function getPending() {
  const r = await chrome.storage.session.get(PEND);
  const p = r[PEND];
  if (!p) return null;
  if (Date.now() - p.time > PEND_TTL) {
    await chrome.storage.session.remove(PEND);
    return null;
  }
  return p;
}

async function clearPending() {
  await chrome.storage.session.remove(PEND);
  await refreshBadge();
}

async function refreshBadge() {
  const p = await getPending();
  await chrome.action.setBadgeBackgroundColor({ color: "#2f9e5f" });
  await chrome.action.setBadgeText({ text: p ? "1" : "" });
}

chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name !== "pm-tick") return;
  await Vault.sessionState();
  await refreshBadge();
});

chrome.idle.onStateChanged.addListener(async (state) => {
  if (state !== "locked") return;
  const prefs = await Vault.getPrefs();
  if (prefs.lockOnSys) {
    Vault.lock();
    await Vault.forgetSession();
  }
});

async function hasAllUrls() {
  try {
    return await chrome.permissions.contains(ALL_URLS);
  } catch {
    return false;
  }
}

let captureSync = Promise.resolve();
function syncCapture() {
  captureSync = captureSync.then(doSyncCapture, doSyncCapture).catch(() => {});
  return captureSync;
}

async function doSyncCapture() {
  const prefs = await Vault.getPrefs();
  const want = prefs.offerSave && (await hasAllUrls());
  const reg = await chrome.scripting.getRegisteredContentScripts({ ids: [CAPTURE_ID] }).catch(() => []);
  if (want && !reg.length) {
    await chrome.scripting
      .registerContentScripts([
        { id: CAPTURE_ID, js: ["capture.js"], matches: ["http://*/*", "https://*/*"], runAt: "document_idle", allFrames: false },
      ])
      .catch(() => {});
  } else if (!want && reg.length) {
    await chrome.scripting.unregisterContentScripts({ ids: [CAPTURE_ID] }).catch(() => {});
  }
}

chrome.permissions.onAdded.addListener(async (p) => {
  if (p.origins && p.origins.includes("<all_urls>")) {
    await Vault.setPrefs({ offerSave: true });
    await syncCapture();
  }
});

chrome.permissions.onRemoved.addListener(async (p) => {
  if (p.origins && p.origins.includes("<all_urls>")) {
    await Vault.setPrefs({ offerSave: false });
    await syncCapture();
  }
});

let fonts = null;
async function fontData() {
  if (!fonts) {
    fonts = Promise.all(
      ["manrope-latin.woff2", "manrope-latin-ext.woff2"].map(async (f) => {
        const buf = new Uint8Array(await (await fetch(chrome.runtime.getURL("fonts/" + f))).arrayBuffer());
        let bin = "";
        for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        return btoa(bin);
      })
    ).catch(() => {
      fonts = null;
      return [];
    });
  }
  return fonts;
}

let offscreenReady = null;
async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  if (!offscreenReady) {
    offscreenReady = chrome.offscreen
      .createDocument({ url: "offscreen.html", reasons: ["CLIPBOARD"], justification: "Clear a copied password from the clipboard" })
      .finally(() => (offscreenReady = null));
  }
  await offscreenReady;
}

async function clipboard(type, text, sec) {
  await ensureOffscreen();
  return chrome.runtime.sendMessage({ target: "offscreen", type, text, sec });
}

function originOf(sender) {
  try {
    const u = new URL(sender.url);
    return /^https?:$/.test(u.protocol) ? u : null;
  } catch {
    return null;
  }
}

function offerFor(p, unlocked) {
  const L = T[lang] || T.en;
  return {
    host: p.host,
    username: p.username,
    mode: p.mode,
    unlocked,
    theme,
    text: {
      brand: L.subtitle,
      title: p.mode === "update" ? L.barUpdate(p.host) : L.barSave(p.host),
      yes: p.mode === "update" ? L.barUpdateBtn : L.barSaveBtn,
      no: L.barNo,
      locked: L.barLocked,
      saved: L.barSaved,
    },
  };
}

async function onCaptured(msg, sender) {
  const u = originOf(sender);
  if (!u || !sender.tab || sender.frameId !== 0) return null;
  const prefs = await Vault.getPrefs();
  if (!prefs.offerSave) return null;
  const password = String(msg.password || "");
  const username = String(msg.username || "").trim().slice(0, 300);
  if (!password || password.length > 500) return null;
  const host = u.hostname.replace(/^www\./, "");

  const check = await withVault(async () => {
    const same = Vault.list().filter((e) => Domain.same(Domain.hostOf(e.url), host));
    for (const e of same) {
      if ((e.username || "") !== username) continue;
      const s = await Vault.reveal(e.id);
      return s.password === password ? { skip: true } : { mode: "update", id: e.id };
    }
    return { mode: "save" };
  });
  if (check.skip) return null;

  const p = {
    origin: u.origin,
    host,
    username,
    password,
    mode: check.locked ? "save" : check.mode,
    id: check.id || "",
    time: Date.now(),
  };
  await chrome.storage.session.set({ [PEND]: p });
  await refreshBadge();
  await useLang();
  return offerFor(p, !check.locked);
}

async function savePending() {
  const p = await getPending();
  if (!p) return { ok: false };
  const res = await withVault(async () => {
    const existing = p.id && Vault.list().find((e) => e.id === p.id);
    if (existing) {
      await Vault.save({ id: existing.id, title: existing.title, url: existing.url, username: existing.username, password: p.password });
    } else {
      await Vault.save({ title: p.host, url: p.origin, username: p.username, password: p.password, folder: "" });
    }
    await Vault.touchSession();
    return { ok: true };
  });
  if (res.locked) return { ok: false, locked: true };
  await clearPending();
  return res;
}

async function fillActive(tab) {
  const host = Domain.hostOf(tab && tab.url);
  if (!host) return;
  const res = await withVault(async () => {
    const list = Vault.list().filter((e) => Domain.same(Domain.hostOf(e.url), host));
    if (!list.length) return { none: true };
    list.sort((a, b) => (b.used || b.updated || 0) - (a.used || a.updated || 0));
    const e = list[0];
    if (Domain.downgrade(e.url, tab.url)) return { none: true };
    const s = await Vault.reveal(e.id);
    const [r] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: pmFillPage,
      args: [e.username || "", s.password, new URL(tab.url).hostname.replace(/^www\./, "").toLowerCase()],
    });
    if (r && r.result && r.result.ok) {
      await Vault.markUsed(e.id);
      await Vault.touchSession();
      if (s.totp && Totp.valid(s.totp)) {
        const prefs = await Vault.getPrefs();
        const c = await Totp.code(s.totp);
        await clipboard("write", c.code, prefs.clipSec);
      }
    }
    return { ok: true };
  });
  if (res.locked || res.none) {
    try {
      await chrome.action.openPopup();
    } catch {}
  }
}

chrome.commands.onCommand.addListener(async (cmd, tab) => {
  if (cmd !== "fill-login") return;
  if (!tab) [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await fillActive(tab);
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || sender.id !== chrome.runtime.id || msg.target === "offscreen") return;
  const fromExtension = !!sender.url && sender.url.startsWith(chrome.runtime.getURL(""));

  const handle = async () => {
    switch (msg.type) {
      case "pm-captured":
        return sender.tab ? onCaptured(msg, sender) : null;
      case "pm-pending?": {
        const u = originOf(sender);
        const p = await getPending();
        if (!u || !p || !Domain.same(u.hostname, p.host)) return null;
        await useLang();
        return offerFor(p, !!(await Vault.sessionState()));
      }
      case "pm-save-pending": {
        const u = originOf(sender);
        const p = await getPending();
        if (sender.tab && (!u || !p || !Domain.same(u.hostname, p.host))) return { ok: false };
        return savePending();
      }
      case "pm-dismiss": {
        const u = originOf(sender);
        const p = await getPending();
        if (sender.tab && (!u || !p || !Domain.same(u.hostname, p.host))) return { ok: false };
        await clearPending();
        return { ok: true };
      }
      case "pm-font":
        return sender.tab ? fontData() : null;
      case "pm-clip":
        if (!fromExtension) return null;
        await clipboard("arm", "", Math.max(1, +msg.sec || 0));
        return { ok: true };
      case "pm-clip-done":
        if (!fromExtension) return null;
        try {
          await chrome.offscreen.closeDocument();
        } catch {}
        return { ok: true };
      case "pm-capture-sync":
        if (!fromExtension) return null;
        await syncCapture();
        return { ok: true };
      case "pm-badge":
        if (!fromExtension) return null;
        await refreshBadge();
        return { ok: true };
    }
    return null;
  };
  handle().then(reply, () => reply(null));
  return true;
});
