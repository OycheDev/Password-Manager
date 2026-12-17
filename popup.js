"use strict";

const $ = (id) => document.getElementById(id);
const OVERLAYS = ["setupScreen", "lockScreen", "editScreen", "settingsScreen", "reportScreen"];
const SIZE_MIN = { w: 320, h: 400 };
const SIZE_MAX = { w: 780, h: 580 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ICON = {
  key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M16 7l3 3M14 9l2 2"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  open: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
  dup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  rename: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>',
  folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2Z"/></svg>',
  folderFill: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 20a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2Z"/></svg>',
  folderOpen: '<svg viewBox="0 0 24 24"><path fill="currentColor" opacity=".55" d="M4 20a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v1H7.5a2 2 0 0 0-1.9 1.4L4 20Z"/><path fill="currentColor" d="M4 20l2.1-7.3A2 2 0 0 1 8 11.3h13.4a1 1 0 0 1 1 1.3l-1.9 6A2 2 0 0 1 18.6 20Z"/></svg>',
  folderPlus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2Z"/><path d="M12 10v6M9 13h6"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
  del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>',
  empty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  fill: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/></svg>',
  otp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M9 2h6"/></svg>',
  history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  restore: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>',
};

SafeCrypto.setArgon2Runner(
  (pw, salt, k) =>
    new Promise((resolve, reject) => {
      let wk;
      try {
        wk = new Worker("kdf-worker.js");
      } catch {
        return reject(new Error("KDF_UNAVAILABLE"));
      }
      wk.onmessage = (e) => {
        wk.terminate();
        if (e.data && e.data.out instanceof Uint8Array) resolve(e.data.out);
        else reject(new Error("KDF_UNAVAILABLE"));
      };
      wk.onerror = () => {
        wk.terminate();
        reject(new Error("KDF_UNAVAILABLE"));
      };
      const copy = pw.slice();
      wk.postMessage({ pw: copy, salt, m: k.m, t: k.t, p: k.p }, [copy.buffer]);
    })
);

let prefs = null;
let editingId = null;
let currentHost = "";
let currentOrigin = "";
let selectMode = false;
const openFolders = new Set();
const selected = new Set();
const weakOk = { setup: false, cp: false };
let idleTimer = null;
let clipTimer = null;
let toastTimer = null;
let lastClip = null;
let countdown = null;
let countdownEnd = 0;
let lastTouch = 0;
let totpTimer = null;
let editHistory = [];
let reportFilter = "";
let dragIds = [];
let returnTo = null;
const PENDING = "sejf_pending";

function show(name) {
  for (const s of OVERLAYS) $(s).hidden = s !== name;
  const unlocked = Vault.isUnlocked();
  $("lockBtn").hidden = !unlocked;
  $("settingsBtn").hidden = !unlocked;
  $("reportBtn").hidden = !unlocked;
  $("app").style.visibility = unlocked ? "" : "hidden";
  closeMenu();
}

function toast(msg, isErr) {
  const el = $("toast");
  el.textContent = msg;
  el.className = "toast" + (isErr ? " err" : "");
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2600);
}

function clearFields(...ids) {
  for (const id of ids) $(id).value = "";
}

const hostOf = Domain.hostOf;
const sameSite = (url) => !!currentHost && Domain.same(hostOf(url), currentHost);

const ERRORS = {
  OLD_PW: "tOldPw",
  NOT_BACKUP: "tNotBackup",
  BACKUP_AUTH: "tBackupAuth",
  CORRUPT: "eCorrupt",
  NO_VAULT: "eNoVault",
  LOCKED: "eLocked",
  NO_ENTRY: "eNoEntry",
  KDF_PARAMS: "eKdf",
  UNKNOWN_FORMAT: "eFormat",
  KDF_UNAVAILABLE: "eKdfRun",
  IMPORT_FORMAT: "eImportFormat",
  IMPORT_EMPTY: "eImportEmpty",
  IMPORT_ENCRYPTED: "eImportEncrypted",
  TOTP_BAD: "totpBad",
};

function errText(e) {
  const key = ERRORS[e && e.message];
  return key ? t(key) : t("tError") + ((e && e.message) || "?");
}

function ago(ts) {
  const diff = (Number(ts) || Date.now()) - Date.now();
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  const abs = Math.abs(diff) / 1000;
  const steps = [
    [60, "second", 1],
    [3600, "minute", 60],
    [86400, "hour", 3600],
    [86400 * 30, "day", 86400],
    [86400 * 365, "month", 86400 * 30],
    [Infinity, "year", 86400 * 365],
  ];
  for (const [limit, unit, div] of steps) {
    if (abs < limit) return rtf.format(Math.round(diff / 1000 / div), unit);
  }
  return "";
}

const OLD_MS = 365 * 86400 * 1000;

function tierOf(pw) {
  if (!pw) return -1;
  if (pw.length <= 4 || CommonPw.check(pw)) return 0;
  const b = SafeCrypto.estimateBits(pw);
  return b < 28 ? 0 : b < 45 ? 1 : b < 60 ? 2 : b < 80 ? 3 : 4;
}

const TIER_COLORS = ["var(--danger)", "#e0732f", "#e0a33a", "var(--good)", "var(--good)"];

function strength(meterEl, msgEl, pw) {
  const tier = tierOf(pw);
  const bits = SafeCrypto.estimateBits(pw);
  meterEl.style.width = tier < 0 ? "0" : Math.max(6, Math.min(100, bits)) + "%";
  meterEl.style.background = tier < 0 ? "transparent" : TIER_COLORS[tier];
  if (!msgEl) return tier;
  if (tier < 0) {
    msgEl.textContent = "";
    msgEl.className = "pw-msg";
    msgEl.dataset.tier = "";
    return tier;
  }
  const common = pw.length > 4 && CommonPw.check(pw);
  const sig = common ? "c" : String(tier);
  if (msgEl.dataset.tier !== sig || msgEl.dataset.lang !== lang) {
    const pool = common ? [t("strengthCommon")] : t("strength")[tier];
    msgEl.textContent = pool[SafeCrypto.randomBytes(1)[0] % pool.length];
    msgEl.dataset.tier = sig;
    msgEl.dataset.lang = lang;
    msgEl.className = "pw-msg s" + tier;
    void msgEl.offsetWidth;
    msgEl.classList.add("pop");
  }
  return tier;
}

function applyTheme(dark) {
  document.body.classList.toggle("light", !dark);
  $("themeBtn").textContent = dark ? "☾" : "☀";
}

function initTheme() {
  const dark = prefs.theme ? prefs.theme === "dark" : !window.matchMedia("(prefers-color-scheme: light)").matches;
  applyTheme(dark);
  $("themeBtn").addEventListener("click", async () => {
    const nowDark = document.body.classList.contains("light");
    applyTheme(nowDark);
    await Vault.setPrefs({ theme: nowDark ? "dark" : "light" });
  });
}

function applySize(w, h) {
  document.body.style.width = clamp(w, SIZE_MIN.w, SIZE_MAX.w) + "px";
  document.body.style.height = clamp(h, SIZE_MIN.h, SIZE_MAX.h) + "px";
}

function initSize() {
  if (prefs.size) applySize(prefs.size.w, prefs.size.h);
  const grip = $("grip");
  let w = 0, h = 0;
  const onMove = (e) => {
    w = clamp(w + e.movementX, SIZE_MIN.w, SIZE_MAX.w);
    h = clamp(h + e.movementY, SIZE_MIN.h, SIZE_MAX.h);
    applySize(w, h);
  };
  const onUp = async (e) => {
    grip.releasePointerCapture(e.pointerId);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    await Vault.setPrefs({ size: { w, h } });
  };
  grip.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    w = document.body.offsetWidth;
    h = document.body.offsetHeight;
    grip.setPointerCapture(e.pointerId);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  });
}

async function setLang(l) {
  lang = T[l] ? l : "en";
  await Vault.setPrefs({ lang });
  applyI18n();

  strength($("setupMeter"), $("setupMsg"), $("setupPw1").value);
  strength($("cpMeter"), $("cpMsg"), $("cpNew1").value);
  strength($("editMeter"), $("editMsg"), $("fPass").value);
  resetWeak("setup");
  resetWeak("cp");
  $("editTitle").textContent = t(editingId ? "editEntry" : "newEntry");
  if (Vault.isUnlocked()) {
    refreshSite();
    render();
  }
}

function spawnParticles(host, color) {
  host.querySelectorAll(".particle").forEach((p) => p.remove());
  const n = 14;
  for (let i = 0; i < n; i++) {
    const s = document.createElement("span");
    s.className = "particle";
    const ang = (Math.PI * 2 * i) / n + Math.random() * 0.6;
    const dist = 28 + Math.random() * 34;
    s.style.setProperty("--dx", (Math.cos(ang) * dist).toFixed(1) + "px");
    s.style.setProperty("--dy", (Math.sin(ang) * dist).toFixed(1) + "px");
    s.style.setProperty("--r", Math.floor(Math.random() * 360) + "deg");
    s.style.background = color;
    const sz = 4 + Math.random() * 5;
    s.style.width = sz.toFixed(1) + "px";
    s.style.height = sz.toFixed(1) + "px";
    host.appendChild(s);
  }
  setTimeout(() => host.querySelectorAll(".particle").forEach((p) => p.remove()), 700);
}

function flash(screenId, cls) {
  const s = $(screenId);
  s.classList.remove("flash-bad", "flash-good");
  void s.offsetWidth;
  s.classList.add(cls);
  setTimeout(() => s.classList.remove(cls), 700);
}

function animateLockBad() {
  flash("lockScreen", "flash-bad");
  const ico = $("lockIco");
  const svg = ico.querySelector(".lock-svg");
  ico.classList.remove("ok", "bad");
  svg.classList.remove("shatter");
  void ico.offsetWidth;
  ico.classList.add("bad");
  svg.classList.add("shatter");
  spawnParticles(ico, "#e5484d");
  setTimeout(() => {
    ico.classList.remove("bad");
    svg.classList.remove("shatter");
  }, 700);
}

async function animateOpen(screenId, icoId) {
  flash(screenId, "flash-good");
  const ico = $(icoId);
  ico.classList.remove("bad");
  ico.classList.add("ok");
  spawnParticles(ico, "#46c478");
  await sleep(650);
}

function bumpIdle() {
  if (!Vault.isUnlocked()) return;
  clearTimeout(idleTimer);
  const sec = prefs.autolockSec > 0 ? prefs.autolockSec : prefs.autolockSec === 0 ? 300 : 0;
  if (sec) idleTimer = setTimeout(doLock, sec * 1000);
  if (Date.now() - lastTouch > 3000) {
    lastTouch = Date.now();
    Vault.touchSession().catch(() => {});
  }
}

async function remember() {
  await Vault.rememberSession(prefs.autolockSec).catch(() => {});
}

function doLock() {
  Vault.lock();
  Vault.forgetSession().catch(() => {});
  clearInterval(totpTimer);
  $("toast").hidden = true;
  editingId = null;
  setSelectMode(false, true);
  clearFields("fTitle", "fUrl", "fUser", "fPass", "fNotes", "fFolder", "search", "cpOld", "cpNew1", "cpNew2");
  $("list").replaceChildren();
  $("total").textContent = "";
  clearTimeout(idleTimer);
  $("lockIco").classList.remove("ok", "bad");
  updateResetBtn(0);
  show("lockScreen");
  $("unlockPw").focus();
}

async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {}
  const ta = document.createElement("textarea");
  ta.value = text || " ";
  ta.setAttribute("readonly", "");
  ta.style.cssText = "position:fixed;left:-9999px;opacity:0";
  document.body.append(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {}
  ta.value = "";
  ta.remove();
  return ok;
}

const CHECK_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';

function flashDone(btn) {
  if (!btn) return;
  if (!btn._icon) btn._icon = btn.innerHTML;
  clearTimeout(btn._t);
  btn.innerHTML = CHECK_SVG;
  btn.classList.add("done-flash");
  btn._t = setTimeout(() => {
    btn.innerHTML = btn._icon;
    btn.classList.remove("done-flash");
  }, 1200);
}

async function copyText(text, btn) {
  if (!(await writeClipboard(text))) {
    toast(t("tCopyFail"), true);
    return false;
  }
  flashDone(btn);
  const sec = prefs.clipSec;
  clearTimeout(clipTimer);
  lastClip = text;
  if (sec > 0) {
    const bg = await chrome.runtime.sendMessage({ type: "pm-clip", sec }).catch(() => null);
    if (bg && bg.ok) return true;
    clipTimer = setTimeout(async () => {
      try {
        const cur = await navigator.clipboard.readText().catch(() => lastClip);
        if (cur === lastClip) await writeClipboard("");
      } catch {}
      lastClip = null;
    }, sec * 1000);
  }
  return true;
}

function resetWeak(which) {
  weakOk[which] = false;
  const warn = $(which === "setup" ? "setupWarn" : "cpWarn");
  warn.hidden = true;
  $(which === "setup" ? "setupBtn" : "cpBtn").textContent = t(which === "setup" ? "createVault" : "changePwBtn");
}

function weakGate(which, pw) {
  if (tierOf(pw) > 2 || weakOk[which]) return true;
  weakOk[which] = true;
  const warn = $(which === "setup" ? "setupWarn" : "cpWarn");
  warn.textContent = "⚠ " + t("weakQ");
  warn.hidden = false;
  $(which === "setup" ? "setupBtn" : "cpBtn").textContent = t("sure");
  return false;
}

function newSetupGen() {
  $("setupGen").value = SafeCrypto.generatePassword({ length: 20 });
  $("setupCopied").hidden = true;
}

async function onSetup() {
  const p1 = $("setupPw1").value;
  const p2 = $("setupPw2").value;
  if (!p1) return toast(t("tEmptyPw"), true);
  if (p1 !== p2) return toast(t("tMismatch"), true);
  if (!weakGate("setup", p1)) return;
  const btn = $("setupBtn");
  btn.disabled = true;
  btn.textContent = t("creating");
  try {
    await Vault.create(p1);
    await remember();
    clearFields("setupPw1", "setupPw2", "setupGen");
    await animateOpen("setupScreen", "setupIco");
    await enterApp();
  } catch (e) {
    toast(errText(e), true);
  } finally {
    btn.disabled = false;
    resetWeak("setup");
  }
}

function startCountdown(ms) {
  clearInterval(countdown);
  const end = (countdownEnd = Date.now() + ms);
  const btn = $("unlockBtn");
  const info = $("unlockInfo");
  btn.disabled = true;
  info.classList.add("bad");
  const tick = () => {
    const left = Math.ceil((end - Date.now()) / 1000);
    if (left <= 0) {
      clearInterval(countdown);
      btn.disabled = false;
      info.textContent = "";
      info.classList.remove("bad");
      return;
    }
    const m = Math.floor(left / 60);
    const s = left % 60;
    info.textContent = t("tWait", m ? `${m}:${String(s).padStart(2, "0")} min` : `${s} s`);
  };
  tick();
  countdown = setInterval(tick, 500);
}

async function onUnlock() {
  const pw = $("unlockPw").value;
  if (!pw) return;
  const btn = $("unlockBtn");
  btn.disabled = true;
  btn.textContent = t("checking");
  try {
    await Vault.unlock(pw);
    await remember();
    $("unlockPw").value = "";
    $("unlockInfo").textContent = "";
    await animateOpen("lockScreen", "lockIco");
    await enterApp();
  } catch (e) {
    $("unlockPw").value = "";
    if (e.message === "BAD_PASSWORD") {
      animateLockBad();
      if (e.wait > 0) startCountdown(e.wait);
      updateResetBtn(e.fails);
    } else if (e.message === "WAIT") {
      startCountdown(e.wait);
    } else {
      toast(errText(e), true);
    }
  } finally {
    btn.textContent = t("unlock");
    btn.disabled = Date.now() < countdownEnd;
  }
}

async function initSite() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const u = tab && tab.url ? new URL(tab.url) : null;
    if (u && /^https?:$/.test(u.protocol)) {
      currentHost = u.hostname.replace(/^www\./, "");
      currentOrigin = u.origin;
    }
  } catch {}
}

function refreshSite() {
  const has = !!currentHost;
  $("siteHost").textContent = has ? currentHost : t("noSite");
  const n = has ? Vault.list().filter((e) => sameSite(e.url)).length : 0;
  $("siteCount").textContent = has ? t("siteN", n) : t("noSiteDesc");
  $("siteDot").classList.toggle("on", n > 0);
  $("quickAdd").disabled = !has;
}

async function quickAdd() {
  if (!currentHost) return;
  const pw = SafeCrypto.generatePassword({ length: 20 });
  await Vault.save({ title: currentHost, url: currentOrigin, username: "", password: pw, notes: "", folder: "" });
  render();
  refreshSite();
  await copyText(pw, $("quickAdd"));
}

async function enterApp() {
  show(null);
  clearInterval(totpTimer);
  await showSaveBanner();
  $("sort").value = prefs.sort || "name";
  refreshSite();
  render();
  bumpIdle();
  $("search").focus();
}

function syncFolderList() {
  const dl = $("folderList");
  dl.replaceChildren();
  for (const f of Vault.folders()) {
    const o = document.createElement("option");
    o.value = f;
    dl.append(o);
  }
}

function filtered() {
  const q = $("search").value.trim().toLowerCase();
  const onlyThis = pressed("onlyThis");
  let items = Vault.list();
  if (onlyThis && currentHost) items = items.filter((e) => sameSite(e.url));
  if (q) items = items.filter((e) => [e.title, e.url, e.username, e.folder].some((v) => (v || "").toLowerCase().includes(q)));
  const cmp = collator();
  const by = $("sort").value;
  if (by === "date") items.sort((a, b) => added(b) - added(a) || cmp(shownName(a), shownName(b)));
  else if (by === "host") items.sort((a, b) => cmp(hostOf(a.url), hostOf(b.url)) || cmp(shownName(a), shownName(b)));
  else items.sort((a, b) => cmp(shownName(a), shownName(b)));
  return items;
}

function collator() {
  return new Intl.Collator(lang, { numeric: true, sensitivity: "base" }).compare;
}

function added(e) {
  return e.created || e.updated || 0;
}

function shownName(e) {
  return boldLogin(e) ? e.username : e.title || hostOf(e.url) || "";
}

function folderOrder(groups) {
  const cmp = collator();
  const names = [...groups.keys()];
  if ($("sort").value === "date") {
    const newest = (n) => groups.get(n).reduce((m, e) => Math.max(m, added(e)), 0);
    return names.sort((a, b) => newest(b) - newest(a) || cmp(a, b));
  }
  return names.sort(cmp);
}

function makeBtn(cls, icon, title, act) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = cls;
  b.title = title;
  b.setAttribute("aria-label", title);
  b.dataset.act = act;
  b.innerHTML = icon;
  return b;
}

function render() {
  if (!Vault.isUnlocked()) return;
  syncFolderList();
  const all = Vault.list();
  const items = filtered();
  const list = $("list");
  list.replaceChildren();
  $("total").textContent = all.length ? t("totalN", all.length) : "";
  const filtering = !!$("search").value.trim() || pressed("onlyThis");

  if (!items.length && (filtering || !Vault.folders().length)) {
    const d = document.createElement("div");
    d.className = "empty";
    d.innerHTML = ICON.empty;
    const p = document.createElement("p");
    p.textContent = all.length ? t("emptyNoMatch") : t("emptyNone");
    d.append(p);
    list.append(d);
    return;
  }

  const groups = new Map();
  for (const f of Vault.folders()) groups.set(f, []);
  const loose = [];
  for (const e of items) {
    if (e.folder) {
      if (!groups.has(e.folder)) groups.set(e.folder, []);
      groups.get(e.folder).push(e);
    } else loose.push(e);
  }

  for (const name of folderOrder(groups)) {
    const inside = groups.get(name);
    if (filtering && !inside.length) continue;
    const open = filtering || openFolders.has(name);
    const box = document.createElement("div");
    box.className = "folder" + (open ? " open" : "");

    const head = document.createElement("div");
    head.className = "folder-row";
    head.dataset.folder = name;
    const chev = document.createElement("span");
    chev.className = "folder-chev";
    chev.innerHTML = ICON.chevron;
    const ico = document.createElement("span");
    ico.className = "folder-ico";
    ico.innerHTML = open ? ICON.folderOpen : ICON.folderFill;
    const nm = document.createElement("span");
    nm.className = "folder-name";
    nm.textContent = name;
    const count = document.createElement("span");
    count.className = "row-badge";
    count.textContent = String(inside.length);
    head.append(chev, ico, nm, count);
    if (!selectMode) head.append(makeBtn("act more folder-more", ICON.more, t("more"), "fmore"));
    box.append(head);

    if (open) {
      const body = document.createElement("div");
      body.className = "folder-items";
      if (!inside.length) {
        const p = document.createElement("div");
        p.className = "folder-empty";
        p.textContent = t("folderEmpty");
        body.append(p);
      }
      for (const e of inside) body.append(makeRow(e, true));
      box.append(body);
    }
    list.append(box);
  }

  for (const e of loose) list.append(makeRow(e, false));
}

function boldLogin(e) {
  return !!e.username && prefs.rowTitle !== "site";
}

function makeRow(e, inFolder) {
  const site = e.title || hostOf(e.url) || t("noName");
  const byLogin = boldLogin(e, inFolder);
  const label = byLogin ? e.username : site;
  const row = document.createElement("div");
  row.className = "row" + (selected.has(e.id) ? " sel" : "");
  row.dataset.id = e.id;

  if (selectMode) {
    const c = document.createElement("div");
    c.className = "row-check";
    c.innerHTML = ICON.check;
    row.append(c);
  } else {
    const ico = document.createElement("span");
    ico.className = "row-ico";
    ico.textContent = label.trim().charAt(0) || "?";
    row.append(ico);
  }

  const main = document.createElement("div");
  main.className = "row-main";
  main.dataset.act = "edit";
  const nm = document.createElement("div");
  nm.className = "row-name";
  const nmText = document.createElement("span");
  nmText.className = "row-label";
  nmText.textContent = label;
  nmText.title = label;
  nm.append(nmText);
  const sub = document.createElement("div");
  sub.className = "row-sub";
  sub.textContent = (byLogin ? [site !== hostOf(e.url) ? site : "", hostOf(e.url)] : [e.username, hostOf(e.url)]).filter(Boolean).join(" · ") || "—";
  if (e.folder && !inFolder) {
    const f = document.createElement("span");
    f.className = "row-folder";
    f.textContent = " · " + e.folder;
    sub.append(f);
  }
  main.append(nm, sub);
  row.append(main);

  if (!selectMode) {
    const acts = document.createElement("div");
    acts.className = "row-actions";
    if (sameSite(e.url)) acts.append(makeBtn("act fill", ICON.fill, t("fillLogin"), "fill"));
    if (e.totp) acts.append(makeBtn("act otp", ICON.otp, t("copyTotp"), "totp"));
    acts.append(makeBtn("act load", ICON.key, t("copyPw"), "copy"), makeBtn("act more", ICON.more, t("more"), "more"));
    row.append(acts);
  }
  row.draggable = true;
  return row;
}

function setSelectMode(on, silent) {
  selectMode = on;
  if (!on) selected.clear();
  $("selectBtn").setAttribute("aria-pressed", String(on));
  $("bulkBar").hidden = !on;
  updateBulk();
  if (!silent) render();
}

function updateBulk() {
  $("bulkCount").textContent = t("selectedN", selected.size);
  for (const id of ["bulkDelete", "bulkExport", "bulkFolder"]) $(id).disabled = selected.size === 0;
}

function entry(id) {
  return Vault.list().find((e) => e.id === id);
}

async function copyPassword(id, btn) {
  const s = await Vault.reveal(id);
  await copyText(s.password, btn);
}

async function copyTotp(id, btn) {
  const s = await Vault.reveal(id);
  if (!Totp.valid(s.totp)) return toast(t("totpBad"), true);
  const c = await Totp.code(s.totp);
  await copyText(c.code, btn);
}

const rowBtn = (id, act) => document.querySelector(`.row[data-id="${CSS.escape(id)}"] [data-act="${act}"]`);

async function fillEntry(id, btn) {
  const e = entry(id);
  if (!e) return;
  let tab = null;
  try {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  } catch {}
  const tabHost = hostOf(tab && tab.url);
  if (!tab || !tabHost) return toast(t("tNoFill"), true);
  const entryHost = hostOf(e.url);
  if (!Domain.same(entryHost, tabHost) && !confirm(t("cFillOther", entryHost || e.title || "?", tabHost))) return;
  if (Domain.downgrade(e.url, tab.url) && !confirm(t("cFillHttp", tabHost))) return;
  const s = await Vault.reveal(id);
  let r;
  try {
    [r] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: pmFillPage,
      args: [e.username || "", s.password, new URL(tab.url).hostname.replace(/^www\./, "").toLowerCase()],
    });
  } catch {
    return toast(t("tNoFill"), true);
  }
  if (!r || !r.result || !r.result.ok) return toast(t("tNoFields"), true);
  await Vault.markUsed(id);
  if (s.totp && Totp.valid(s.totp)) {
    const c = await Totp.code(s.totp);
    await copyText(c.code, btn);
  } else flashDone(btn);
  setTimeout(() => window.close(), 400);
}

function openMenu(id, anchor) {
  const e = entry(id);
  const items = [
    { act: "fill", icon: ICON.fill, label: t("fillLogin"), off: !currentHost },
    { act: "edit", icon: ICON.edit, label: t("edit") },
    { act: "totp", icon: ICON.otp, label: t("copyTotp"), off: !e.totp },
    { act: "copyUser", icon: ICON.user, label: t("copyUser"), off: !e.username },
    { act: "open", icon: ICON.open, label: t("openSite"), off: !hostOf(e.url) },
    { act: "dup", icon: ICON.dup, label: t("dup") },
    { act: "rename", icon: ICON.rename, label: t("rename") },
    { act: "folder", icon: ICON.folder, label: t("moveFolder") },
    { sep: true },
    { act: "delete", icon: ICON.del, label: t("delete"), danger: true },
  ];
  showMenu(items, anchor, { id, folder: "" });
}

function openFolderMenu(name, anchor) {
  const items = [
    { act: "frename", icon: ICON.rename, label: t("renameFolder") },
    { sep: true },
    { act: "fdelete", icon: ICON.del, label: t("deleteFolder"), danger: true },
  ];
  showMenu(items, anchor, { id: "", folder: name });
}

function showMenu(items, anchor, data) {
  const menu = $("menu");
  menu.replaceChildren();
  for (const it of items) {
    if (it.sep) {
      const s = document.createElement("div");
      s.className = "sep";
      menu.append(s);
      continue;
    }
    if (it.off) continue;
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.mact = it.act;
    if (it.danger) b.className = "danger";
    b.innerHTML = it.icon;
    const sp = document.createElement("span");
    sp.textContent = it.label;
    b.append(sp);
    menu.append(b);
  }
  menu.dataset.id = data.id;
  menu.dataset.folder = data.folder;
  menu.hidden = false;
  const r = anchor.getBoundingClientRect();
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  let top = r.bottom + 4;
  if (top + mh > window.innerHeight - 4) top = r.top - mh - 4;
  menu.style.left = clamp(r.right - mw, 4, window.innerWidth - mw - 4) + "px";
  menu.style.top = clamp(top, 4, window.innerHeight - mh - 4) + "px";
}

function closeMenu() {
  const m = $("menu");
  m.hidden = true;
  m.dataset.id = "";
  m.dataset.folder = "";
}

async function folderAction(act, name) {
  if (act === "frename") {
    const to = (prompt(t("pRenameFolder"), name) || "").trim();
    if (!to || to === name) return;
    await Vault.renameFolder(name, to);
    if (openFolders.delete(name)) openFolders.add(to);
  } else if (act === "fdelete") {
    if (!confirm(t("cDeleteFolder", name))) return;
    await Vault.deleteFolder(name);
    openFolders.delete(name);
  }
  render();
}

async function menuAction(act, id) {
  const e = entry(id);
  if (!e) return;
  if (act === "edit") return openEdit(id);
  if (act === "copyUser") return copyText(e.username, rowBtn(id, "more"));
  if (act === "fill") return fillEntry(id, rowBtn(id, "more"));
  if (act === "totp") return copyTotp(id, rowBtn(id, "more"));
  if (act === "open") {
    const url = e.url.includes("://") ? e.url : "https://" + e.url;
    if (/^https?:\/\//i.test(url)) chrome.tabs.create({ url });
    return;
  }
  if (act === "dup") {
    await Vault.duplicate(id, t("copySuffix"));
  } else if (act === "rename") {
    const name = prompt(t("pRename"), e.title || "");
    if (name === null || !name.trim()) return;
    await Vault.rename(id, name.trim());
  } else if (act === "folder") {
    await askFolder([id], e.folder || "");
  } else if (act === "delete") {
    if (!confirm(t("cDelete", e.title || hostOf(e.url)))) return;
    await Vault.remove(id);
  }
  render();
  refreshSite();
}

async function askFolder(ids, current) {
  const existing = Vault.folders();
  const hint = existing.length ? "\n" + t("pExisting") + existing.join(", ") : "";
  const name = prompt(t("pFolder") + hint, current);
  if (name === null) return false;
  await Vault.setFolder(ids, name.trim());
  return true;
}

async function openEdit(id, preset) {
  editingId = id || null;
  $("editTitle").textContent = t(id ? "editEntry" : "newEntry");
  $("fDelete").hidden = !id;
  $("genBox").hidden = true;
  $("fPass").type = "password";
  if (id) {
    const e = entry(id);
    const s = await Vault.reveal(id);
    $("fTitle").value = e.title || "";
    $("fUrl").value = e.url || "";
    $("fUser").value = e.username || "";
    $("fFolder").value = e.folder || "";
    $("fPass").value = s.password;
    $("fNotes").value = s.notes;
    $("fTotp").value = s.totp;
    editHistory = s.history;
    $("pwAge").textContent = t("pwAge", ago(e.pwChanged));
    $("pwAge").classList.toggle("old", Date.now() - e.pwChanged > OLD_MS);
    $("pwAge").hidden = false;
  } else {
    clearFields("fTitle", "fUrl", "fUser", "fPass", "fNotes", "fFolder", "fTotp");
    editHistory = [];
    $("pwAge").hidden = true;
    if (preset) {
      $("fTitle").value = preset.title || "";
      $("fUrl").value = preset.url || "";
    }
  }
  $("histList").hidden = true;
  renderHistory();
  strength($("editMeter"), $("editMsg"), $("fPass").value);
  clearInterval(totpTimer);
  updateTotpLive();
  totpTimer = setInterval(updateTotpLive, 1000);
  show("editScreen");
  (preset ? $("fUser") : $("fTitle")).focus();
}

function closeEdit() {
  clearInterval(totpTimer);
  clearFields("fTitle", "fUrl", "fUser", "fPass", "fNotes", "fFolder", "fTotp");
  editHistory = [];
  $("histList").replaceChildren();
  editingId = null;
  if (returnTo === "report") {
    returnTo = null;
    openReport();
  } else enterApp();
}

async function updateTotpLive() {
  const v = $("fTotp").value.trim();
  const live = $("totpLive");
  const err = $("totpErr");
  if (!v) {
    live.hidden = true;
    err.hidden = true;
    return;
  }
  if (!Totp.valid(v)) {
    live.hidden = true;
    err.hidden = false;
    return;
  }
  err.hidden = true;
  const c = await Totp.code(v);
  $("totpCode").textContent = c.code.length === 6 ? c.code.slice(0, 3) + " " + c.code.slice(3) : c.code;
  $("totpLeft").textContent = c.left + " s";
  $("totpBar").style.width = Math.round((c.left / c.period) * 100) + "%";
  $("totpBar").classList.toggle("low", c.left <= 5);
  live.hidden = false;
}

function renderHistory() {
  const listEl = $("histList");
  $("histBox").hidden = !editHistory.length;
  $("histSum").textContent = t("historyN", editHistory.length);
  listEl.replaceChildren();
  editHistory.forEach((h, i) => {
    const row = document.createElement("div");
    row.className = "hist-row";
    const pw = document.createElement("code");
    pw.className = "hist-pw";
    pw.textContent = "••••••••";
    const when = document.createElement("span");
    when.className = "hist-date";
    when.textContent = new Date(h.d).toLocaleDateString(lang);
    when.title = ago(h.d);
    const btns = [makeBtn("ghost mini", ICON.eye, t("showPw"), "hshow"), makeBtn("ghost mini", ICON.copy, t("copy"), "hcopy"), makeBtn("ghost mini", ICON.restore, t("restore"), "hrestore")];
    for (const b of btns) b.dataset.i = String(i);
    row.append(pw, when, ...btns);
    listEl.append(row);
  });
}

function onHistoryClick(ev) {
  const b = ev.target.closest("[data-act]");
  if (!b) return;
  const h = editHistory[+b.dataset.i];
  if (!h) return;
  if (b.dataset.act === "hshow") {
    const code = b.parentElement.querySelector(".hist-pw");
    code.textContent = code.textContent === h.p ? "••••••••" : h.p;
  } else if (b.dataset.act === "hcopy") copyText(h.p, b);
  else if (b.dataset.act === "hrestore") {
    $("fPass").value = h.p;
    $("fPass").type = "text";
    strength($("editMeter"), $("editMsg"), h.p);
    flashDone(b);
  }
}

const pressed = (id) => $(id).getAttribute("aria-pressed") === "true";

function runGen() {
  $("fPass").value = SafeCrypto.generatePassword({
    length: +$("gLen").value,
    upper: pressed("gUpper"),
    digits: pressed("gDigits"),
    symbols: pressed("gSymbols"),
  });
  $("fPass").type = "text";
  strength($("editMeter"), $("editMsg"), $("fPass").value);
}

async function onSaveEntry() {
  const title = $("fTitle").value.trim();
  const url = $("fUrl").value.trim();
  if (!title && !url) return toast(t("tNeedTitle"), true);
  const totp = $("fTotp").value.trim();
  if (totp && !Totp.valid(totp)) return toast(t("totpBad"), true);
  const btn = $("fSave");
  btn.disabled = true;
  try {
    await Vault.save({
      id: editingId,
      title,
      url,
      username: $("fUser").value.trim(),
      password: $("fPass").value,
      notes: $("fNotes").value,
      folder: $("fFolder").value,
      totp,
    });
    closeEdit();
  } catch (e) {
    toast(errText(e), true);
  } finally {
    btn.disabled = false;
  }
}

async function onDeleteEntry() {
  if (!editingId) return;
  const e = entry(editingId);
  if (!confirm(t("cDelete", e.title || hostOf(e.url)))) return;
  await Vault.remove(editingId);
  closeEdit();
}

function setChip(id, on) {
  $(id).setAttribute("aria-pressed", String(!!on));
  $(id).textContent = t(on ? "on" : "off");
}

async function updateShortcut() {
  let keys = "";
  try {
    const cmd = (await chrome.commands.getAll()).find((x) => x.name === "fill-login");
    keys = (cmd && cmd.shortcut) || "";
  } catch {}
  $("shortcutDesc").textContent = keys ? t("shortcutDesc", keys) : t("shortcutNone");
}

function openSettings() {
  $("sAutolock").value = String(prefs.autolockSec);
  $("sClip").value = String(prefs.clipSec);
  $("sRowTitle").value = prefs.rowTitle === "site" ? "site" : "login";
  setChip("sLockSys", prefs.lockOnSys);
  setChip("sGroup", prefs.groupSites);
  setChip("sOffer", prefs.offerSave);
  updateShortcut();
  resetWeak("cp");
  show("settingsScreen");
}

async function onOfferToggle() {
  const on = !pressed("sOffer");
  if (on) {
    let ok = false;
    try {
      ok = await chrome.permissions.request({ origins: ["<all_urls>"] });
    } catch {}
    if (!ok) return;
  } else {
    try {
      await chrome.permissions.remove({ origins: ["<all_urls>"] });
    } catch {}
  }
  prefs.offerSave = on;
  await Vault.setPrefs({ offerSave: on });
  setChip("sOffer", on);
  chrome.runtime.sendMessage({ type: "pm-capture-sync" }).catch(() => {});
}

async function showSaveBanner() {
  const b = $("saveBanner");
  let p = null;
  try {
    p = (await chrome.storage.session.get(PENDING))[PENDING] || null;
  } catch {}
  if (!p || Date.now() - p.time > 5 * 60 * 1000 || !Vault.isUnlocked()) {
    b.hidden = true;
    b._p = null;
    return;
  }
  const match = Vault.list().find((e) => Domain.same(hostOf(e.url), p.host) && (e.username || "") === (p.username || ""));
  const mode = match ? "update" : "save";
  b._p = Object.assign({}, p, { id: match ? match.id : "" });
  $("saveTitle").textContent = t(mode === "update" ? "barUpdate" : "barSave", p.host);
  $("saveUser").textContent = p.username || "—";
  $("saveYes").textContent = t(mode === "update" ? "barUpdateBtn" : "barSaveBtn");
  b.hidden = false;
}

async function dropPending() {
  const b = $("saveBanner");
  b.hidden = true;
  b._p = null;
  await chrome.storage.session.remove(PENDING).catch(() => {});
  chrome.runtime.sendMessage({ type: "pm-badge" }).catch(() => {});
}

async function onSaveYes() {
  const p = $("saveBanner")._p;
  if (!p) return;
  const e = p.id && entry(p.id);
  if (e) await Vault.save({ id: e.id, title: e.title, url: e.url, username: e.username, password: p.password });
  else await Vault.save({ title: p.host, url: p.origin, username: p.username, password: p.password, folder: "" });
  await dropPending();
  render();
  refreshSite();
}

async function buildReport() {
  const items = Vault.list();
  const secrets = new Map();
  for (const e of items) secrets.set(e.id, await Vault.reveal(e.id));
  const uses = new Map();
  for (const s of secrets.values()) if (s.password) uses.set(s.password, (uses.get(s.password) || 0) + 1);
  return items.map((e) => {
    const pw = secrets.get(e.id).password;
    const changed = e.pwChanged || e.created || Date.now();
    return {
      e,
      changed,
      weak: !!pw && tierOf(pw) <= 2,
      common: !!pw && CommonPw.check(pw),
      reused: pw ? (uses.get(pw) > 1 ? uses.get(pw) : 0) : 0,
      old: Date.now() - changed > OLD_MS,
    };
  });
}

async function openReport() {
  show("reportScreen");
  const rows = await buildReport();
  const n = (k) => rows.filter((r) => r[k]).length;
  $("nWeak").textContent = n("weak");
  $("nCommon").textContent = n("common");
  $("nReused").textContent = n("reused");
  $("nOld").textContent = n("old");
  const bad = rows.filter((r) => r.weak || r.common || r.reused).length;
  const score = rows.length ? Math.round((100 * (rows.length - bad)) / rows.length - (5 * n("old")) / Math.max(1, rows.length)) : 100;
  const sc = Math.max(0, Math.min(100, score));
  $("scoreNum").textContent = String(sc);
  const level = sc >= 90 ? 3 : sc >= 70 ? 2 : sc >= 40 ? 1 : 0;
  $("scoreNum").parentElement.dataset.level = String(level);
  $("scoreLabel").textContent = t("scoreLevels")[level];
  $("scoreDesc").textContent = t("scoreDesc", bad, rows.length);
  for (const tile of document.querySelectorAll(".tile")) tile.setAttribute("aria-pressed", String(tile.dataset.filter === reportFilter));

  const listEl = $("reportList");
  listEl.replaceChildren();
  const weight = (r) => (r.common ? 8 : 0) + (r.weak ? 4 : 0) + (r.reused ? 2 : 0) + (r.old ? 1 : 0);
  const shown = rows
    .filter((r) => (reportFilter ? r[reportFilter] : weight(r) > 0))
    .sort((a, b) => weight(b) - weight(a) || a.changed - b.changed);
  if (!shown.length) {
    const p = document.createElement("div");
    p.className = "report-ok";
    p.textContent = t("reportOk");
    listEl.append(p);
    return;
  }
  for (const r of shown) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "report-row";
    row.dataset.id = r.e.id;
    const name = document.createElement("b");
    name.textContent = r.e.title || hostOf(r.e.url) || t("noName");
    const sub = document.createElement("span");
    sub.className = "report-sub";
    sub.textContent = [r.e.username, t("pwAge", ago(r.changed))].filter(Boolean).join(" · ");
    const tags = document.createElement("span");
    tags.className = "tags";
    const tag = (cls, text) => {
      const s = document.createElement("span");
      s.className = "tag " + cls;
      s.textContent = text;
      tags.append(s);
    };
    if (r.common) tag("t-common", t("rCommon"));
    else if (r.weak) tag("t-weak", t("rWeak"));
    if (r.reused) tag("t-reused", t("rReusedN", r.reused));
    if (r.old) tag("t-old", t("rOld"));
    row.append(name, sub, tags);
    listEl.append(row);
  }
}

async function onChangePw() {
  const o = $("cpOld").value, n1 = $("cpNew1").value, n2 = $("cpNew2").value;
  if (!o) return toast(t("tNeedOld"), true);
  if (!n1) return toast(t("tEmptyPw"), true);
  if (n1 !== n2) return toast(t("tMismatch"), true);
  if (!weakGate("cp", n1)) return;
  const btn = $("cpBtn");
  btn.disabled = true;
  btn.textContent = t("reencrypting");
  let ok = false;
  try {
    await Vault.changeMaster(o, n1);
    await remember();
    clearFields("cpOld", "cpNew1", "cpNew2");
    strength($("cpMeter"), $("cpMsg"), "");
    ok = true;
  } catch (e) {
    toast(errText(e), true);
  } finally {
    btn.disabled = false;
    resetWeak("cp");
  }
  if (ok) {
    btn._icon = btn.innerHTML;
    flashDone(btn);
  }
}

async function downloadBackup(ids) {
  const data = await Vault.exportBackup(ids);
  const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `sejf-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

async function onImport(ev) {
  const file = ev.target.files[0];
  ev.target.value = "";
  if (!file) return;
  try {
    if (file.size > 20 * 1024 * 1024) throw new Error("IMPORT_FORMAT");
    const found = Importers.detect(await file.text());
    if (found.kind === "backup") {
      const pw = prompt(t("pBackupPw"));
      if (!pw) return;
      const n = await Vault.importBackup(found.data, pw);
      if (!n) toast(t("tImported", 0), true);
    } else {
      const n = await Vault.importEntries(found.items);
      alert(t("importedPlain", n));
    }
    render();
    refreshSite();
  } catch (e) {
    toast(errText(e), true);
  }
}

function clearDrag() {
  dragIds = [];
  document.body.classList.remove("drag-on");
  document.querySelectorAll(".dragging, .drop-hover").forEach((x) => x.classList.remove("dragging", "drop-hover"));
  document.querySelectorAll(".drop-out").forEach((x) => x.remove());
}

function wireDrag() {
  const list = $("list");
  list.addEventListener("dragstart", (ev) => {
    const row = ev.target.closest && ev.target.closest(".row");
    if (!row) return;
    const id = row.dataset.id;
    dragIds = selectMode && selected.has(id) ? [...selected] : [id];
    ev.dataTransfer.effectAllowed = "move";
    ev.dataTransfer.setData("text/plain", " ");
    row.classList.add("dragging");
    const fromFolder = dragIds.some((i) => (entry(i) || {}).folder);
    setTimeout(() => {
      if (!dragIds.length) return;
      document.body.classList.add("drag-on");
      if (fromFolder) {
        const out = document.createElement("div");
        out.className = "drop-out";
        out.textContent = t("dropOut");
        list.prepend(out);
      }
    }, 0);
  });
  list.addEventListener("dragend", clearDrag);
  list.addEventListener("dragover", (ev) => {
    if (!dragIds.length) return;
    const target = ev.target.closest(".folder-row, .drop-out");
    document.querySelectorAll(".drop-hover").forEach((x) => x !== target && x.classList.remove("drop-hover"));
    if (!target) return;
    ev.preventDefault();
    ev.dataTransfer.dropEffect = "move";
    target.classList.add("drop-hover");
  });
  list.addEventListener("drop", async (ev) => {
    const target = ev.target.closest(".folder-row, .drop-out");
    if (!target || !dragIds.length) return;
    ev.preventDefault();
    const ids = dragIds;
    const folder = target.classList.contains("drop-out") ? "" : target.dataset.folder;
    clearDrag();
    await Vault.setFolder(ids, folder);
    if (folder) openFolders.add(folder);
    if (selectMode) setSelectMode(false, true);
    render();
  });
}

async function onWipe() {
  if (!confirm(t("cWipe"))) return;
  if (prompt(t("pWipe")) !== t("cWipeWord")) return;
  await resetAll();
}

async function resetAll() {
  await Vault.wipeAll();
  clearInterval(countdown);
  countdownEnd = 0;
  $("unlockInfo").textContent = "";
  $("unlockBtn").disabled = false;
  updateResetBtn(0);
  $("setupIco").classList.remove("ok");
  newSetupGen();
  show("setupScreen");
  $("setupPw1").focus();
}

function updateResetBtn(fails) {
  $("resetBtn").hidden = fails < 5;
}

async function onResetFromLock() {
  if (!confirm(t("cReset"))) return;
  await resetAll();
}

function wire() {
  $("lockBtn").addEventListener("click", () => doLock());
  $("settingsBtn").addEventListener("click", openSettings);
  $("settingsBack").addEventListener("click", enterApp);
  document.addEventListener("click", (e) => {
    const f = e.target.closest(".flag[data-lang]");
    if (f) setLang(f.dataset.lang);
  });

  $("setupPw1").addEventListener("input", () => {
    strength($("setupMeter"), $("setupMsg"), $("setupPw1").value);
    resetWeak("setup");
  });
  $("setupPw2").addEventListener("input", () => resetWeak("setup"));
  $("setupBtn").addEventListener("click", onSetup);
  $("setupPw2").addEventListener("keydown", (e) => e.key === "Enter" && onSetup());
  $("setupGenNew").addEventListener("click", newSetupGen);
  $("setupGenCopy").addEventListener("click", async () => {
    if (await copyText($("setupGen").value, $("setupGenCopy"))) {
      const c = $("setupCopied");
      c.hidden = false;
      clearTimeout(c._t);
      c._t = setTimeout(() => (c.hidden = true), 2500);
    }
  });
  $("setupGenUse").addEventListener("click", () => {
    $("setupPw1").value = $("setupPw2").value = $("setupGen").value;
    strength($("setupMeter"), $("setupMsg"), $("setupPw1").value);
    resetWeak("setup");
    $("setupBtn").focus();
  });

  $("unlockBtn").addEventListener("click", onUnlock);
  $("resetBtn").addEventListener("click", onResetFromLock);
  $("unlockPw").addEventListener("keydown", (e) => e.key === "Enter" && !$("unlockBtn").disabled && onUnlock());

  $("addBtn").addEventListener("click", () => openEdit(null, currentHost ? { title: currentHost, url: currentOrigin } : null));
  $("quickAdd").addEventListener("click", quickAdd);
  $("search").addEventListener("input", render);
  $("sort").addEventListener("change", async () => {
    prefs.sort = $("sort").value;
    await Vault.setPrefs({ sort: prefs.sort });
    render();
  });
  $("onlyThis").addEventListener("click", () => {
    $("onlyThis").setAttribute("aria-pressed", String(!pressed("onlyThis")));
    render();
  });
  $("selectBtn").addEventListener("click", () => setSelectMode(!selectMode));
  $("bulkCancel").addEventListener("click", () => setSelectMode(false));
  $("bulkExport").addEventListener("click", () => downloadBackup([...selected]));
  $("bulkFolder").addEventListener("click", async () => {
    if (await askFolder([...selected], "")) setSelectMode(false);
  });
  $("bulkDelete").addEventListener("click", async () => {
    const n = selected.size;
    if (!confirm(t("cDeleteN", n))) return;
    await Vault.removeMany([...selected]);
    setSelectMode(false);
    refreshSite();
  });

  $("list").addEventListener("click", (e) => {
    const head = e.target.closest(".folder-row");
    if (head) {
      const name = head.dataset.folder;
      const more = e.target.closest('[data-act="fmore"]');
      if (more) {
        const m = $("menu");
        if (m.dataset.folder === name && !m.hidden) closeMenu();
        else openFolderMenu(name, more);
        return;
      }
      if (openFolders.has(name)) openFolders.delete(name);
      else openFolders.add(name);
      render();
      return;
    }
    const row = e.target.closest(".row");
    if (!row) return;
    const id = row.dataset.id;
    if (selectMode) {
      if (selected.has(id)) selected.delete(id);
      else selected.add(id);
      row.classList.toggle("sel", selected.has(id));
      updateBulk();
      return;
    }
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === "copy") copyPassword(id, btn);
    else if (act === "fill") fillEntry(id, btn);
    else if (act === "totp") copyTotp(id, btn);
    else if (act === "edit") openEdit(id);
    else if (act === "more") {
      const m = $("menu");
      if (m.dataset.id === id && !m.hidden) closeMenu();
      else openMenu(id, btn);
    }
  });
  $("menu").addEventListener("click", (e) => {
    const b = e.target.closest("[data-mact]");
    if (!b) return;
    const id = $("menu").dataset.id;
    const folder = $("menu").dataset.folder;
    closeMenu();
    if (folder) folderAction(b.dataset.mact, folder);
    else menuAction(b.dataset.mact, id);
  });
  document.addEventListener("click", (e) => {
    const m = $("menu");
    if (!m.hidden && !m.contains(e.target) && !e.target.closest('[data-act="more"], [data-act="fmore"]')) closeMenu();
  });
  $("newFolderBtn").addEventListener("click", async () => {
    const name = (prompt(t("pNewFolder")) || "").trim();
    if (!name) return;
    await Vault.addFolder(name);
    openFolders.add(name);
    render();
  });
  window.addEventListener("blur", closeMenu);

  $("editBack").addEventListener("click", closeEdit);
  $("fSave").addEventListener("click", onSaveEntry);
  $("fDelete").addEventListener("click", onDeleteEntry);
  $("fShow").addEventListener("click", () => ($("fPass").type = $("fPass").type === "password" ? "text" : "password"));
  $("fCopy").addEventListener("click", () => $("fPass").value && copyText($("fPass").value, $("fCopy")));
  $("fPass").addEventListener("input", () => strength($("editMeter"), $("editMsg"), $("fPass").value));
  $("fGen").addEventListener("click", () => {
    $("genBox").hidden = !$("genBox").hidden;
    if (!$("genBox").hidden) runGen();
  });
  $("gRun").addEventListener("click", runGen);
  $("gLen").addEventListener("input", () => {
    $("gLenV").textContent = $("gLen").value;
    runGen();
  });
  for (const id of ["gUpper", "gDigits", "gSymbols"]) {
    $(id).addEventListener("click", () => {
      $(id).setAttribute("aria-pressed", String(!pressed(id)));
      runGen();
    });
  }

  $("sAutolock").addEventListener("change", async () => {
    prefs.autolockSec = +$("sAutolock").value;
    await Vault.setPrefs({ autolockSec: prefs.autolockSec });
    await remember();
    bumpIdle();
  });
  $("sLockSys").addEventListener("click", async () => {
    prefs.lockOnSys = !pressed("sLockSys");
    setChip("sLockSys", prefs.lockOnSys);
  setChip("sGroup", prefs.groupSites);
    await Vault.setPrefs({ lockOnSys: prefs.lockOnSys });
  });
  $("sGroup").addEventListener("click", async () => {
    prefs.groupSites = !pressed("sGroup");
    setChip("sGroup", prefs.groupSites);
    await Vault.setPrefs({ groupSites: prefs.groupSites });
    if (prefs.groupSites && Vault.isUnlocked()) {
      await Vault.regroup();
      render();
    }
  });
  $("sOffer").addEventListener("click", onOfferToggle);
  $("shortcutBtn").addEventListener("click", () => chrome.tabs.create({ url: "chrome://extensions/shortcuts" }));

  $("reportBtn").addEventListener("click", () => {
    reportFilter = "";
    openReport();
  });
  $("reportBack").addEventListener("click", enterApp);
  document.querySelector(".tiles").addEventListener("click", (e) => {
    const tile = e.target.closest(".tile");
    if (!tile) return;
    reportFilter = reportFilter === tile.dataset.filter ? "" : tile.dataset.filter;
    openReport();
  });
  $("reportList").addEventListener("click", (e) => {
    const r = e.target.closest(".report-row");
    if (!r) return;
    returnTo = "report";
    openEdit(r.dataset.id);
  });

  $("histToggle").addEventListener("click", () => ($("histList").hidden = !$("histList").hidden));
  $("histList").addEventListener("click", onHistoryClick);
  $("fTotp").addEventListener("input", updateTotpLive);
  $("totpCopy").addEventListener("click", async () => {
    const v = $("fTotp").value.trim();
    if (!Totp.valid(v)) return;
    const c = await Totp.code(v);
    copyText(c.code, $("totpCopy"));
  });

  $("saveYes").addEventListener("click", onSaveYes);
  $("saveNo").addEventListener("click", dropPending);
  wireDrag();

  chrome.storage.onChanged.addListener(async (ch, area) => {
    if (area === "local" && ch.sejf && Vault.isUnlocked()) {
      if (!ch.sejf.newValue) return location.reload();
      try {
        if (await Vault.reload()) {
          if (!Vault.isUnlocked()) return doLock();
          render();
          refreshSite();
        }
      } catch {}
    }
    if (area === "session" && ch[PENDING] && Vault.isUnlocked()) showSaveBanner();
    if (area === "session" && ch.sejf_sess && !ch.sejf_sess.newValue && Vault.isUnlocked() && prefs.autolockSec !== 0) doLock();
  });
  $("sRowTitle").addEventListener("change", async () => {
    prefs.rowTitle = $("sRowTitle").value;
    await Vault.setPrefs({ rowTitle: prefs.rowTitle });
    render();
  });
  $("sClip").addEventListener("change", async () => {
    prefs.clipSec = +$("sClip").value;
    await Vault.setPrefs({ clipSec: prefs.clipSec });
  });
  $("cpNew1").addEventListener("input", () => {
    strength($("cpMeter"), $("cpMsg"), $("cpNew1").value);
    resetWeak("cp");
  });
  $("cpNew2").addEventListener("input", () => resetWeak("cp"));
  $("cpBtn").addEventListener("click", onChangePw);
  $("exportBtn").addEventListener("click", () => downloadBackup());
  $("importFile").addEventListener("change", onImport);
  $("wipeBtn").addEventListener("click", onWipe);

  for (const ev of ["mousemove", "keydown", "click"]) document.addEventListener(ev, bumpIdle, { passive: true });

  window.addEventListener("pagehide", () => Vault.lock());
}

async function init() {
  prefs = await Vault.getPrefs();
  lang = T[prefs.lang] ? prefs.lang : detectLang();
  applyI18n();
  initTheme();
  initSize();
  wire();
  await initSite();

  if (!(await Vault.exists())) {
    newSetupGen();
    show("setupScreen");
    $("setupPw1").focus();
  } else if (await Vault.resume()) {
    await enterApp();
  } else {
    show("lockScreen");
    const w = await Vault.waitMs();
    if (w > 0) startCountdown(w);
    updateResetBtn(await Vault.failCount());
    $("unlockPw").focus();
  }
}

init().catch((e) => toast("Error: " + e.message, true));
