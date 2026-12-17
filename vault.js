"use strict";

const Vault = (() => {
  const KEY = "sejf";
  const GUARD = "sejf_guard";
  const PREFS = "sejf_prefs";
  const SESS = "sejf_sess";
  const HISTORY_MAX = 10;
  const store = chrome.storage.local;
  const sstore = chrome.storage.session;

  let session = null;
  let data = null;
  let lastIv = "";

  const DEFAULT_PREFS = {
    theme: null,
    lang: null,
    sort: "name",
    autolockSec: 300,
    clipSec: 20,
    size: null,
    lockOnSys: true,
    offerSave: false,
    groupSites: true,
    rowTitle: "login",
  };

  async function getPrefs() {
    const r = await store.get(PREFS);
    return Object.assign({}, DEFAULT_PREFS, r[PREFS] || {});
  }

  async function setPrefs(p) {
    await store.set({ [PREFS]: Object.assign(await getPrefs(), p) });
  }

  async function guardState() {
    const r = await store.get(GUARD);
    return r[GUARD] || { fails: 0, until: 0 };
  }

  async function waitMs() {
    const g = await guardState();
    return Math.max(0, g.until - Date.now());
  }

  async function failCount() {
    return (await guardState()).fails;
  }

  async function registerFail() {
    const g = await guardState();
    g.fails += 1;
    const steps = [30, 60, 300, 900, 1800, 3600];
    if (g.fails % 5 === 0) {
      const sec = steps[Math.min(g.fails / 5 - 1, steps.length - 1)];
      g.until = Date.now() + sec * 1000;
    }
    await store.set({ [GUARD]: g });
    return g;
  }

  async function resetGuard() {
    await store.remove(GUARD);
  }

  async function record() {
    const r = await store.get(KEY);
    return r[KEY] || null;
  }

  async function exists() {
    const rec = await record();
    return !!(rec && rec.header);
  }

  function normalize(d) {
    if (!d || !Array.isArray(d.entries)) throw new Error("CORRUPT");
    if (!Array.isArray(d.folders)) d.folders = [];
    for (const e of d.entries) {
      if (!e.pwChanged) e.pwChanged = e.created || e.updated || Date.now();
    }
    return d;
  }

  async function create(password) {
    session = await SafeCrypto.createSession(password);
    data = { v: 1, entries: [], folders: [] };
    await persist();
    await resetGuard();
  }

  async function unlock(password) {
    const wait = await waitMs();
    if (wait > 0) {
      const e = new Error("WAIT");
      e.wait = wait;
      throw e;
    }
    const rec = await record();
    if (!rec) throw new Error("NO_VAULT");
    let s;
    let d;
    try {
      s = await SafeCrypto.openSession(password, rec.header);
      d = await s.decryptVault(rec.data);
    } catch (e) {
      if (s) s.destroy();
      if (e.message === "KDF_UNAVAILABLE") throw e;
      const g = await registerFail();
      const err = new Error("BAD_PASSWORD");
      err.fails = g.fails;
      err.wait = Math.max(0, g.until - Date.now());
      throw err;
    }
    data = normalize(d);
    session = s;
    lastIv = rec.data.iv;
    await resetGuard();
    if (SafeCrypto.isOutdated(rec.header)) await rekey(password);
  }

  async function reload() {
    if (!session) return false;
    const rec = await record();
    if (!rec || rec.data.iv === lastIv) return false;
    if (rec.header.kdf.salt !== session.header.kdf.salt) {
      lock();
      return true;
    }
    data = normalize(await session.decryptVault(rec.data));
    lastIv = rec.data.iv;
    return true;
  }

  function lock() {
    if (session) session.destroy();
    session = null;
    data = null;
    lastIv = "";
  }

  function isUnlocked() {
    return !!session;
  }

  function siteOf(e) {
    const h = Domain.hostOf(e.url || "");
    return h ? Domain.base(h) : "";
  }

  function applyGroups() {
    const auto = new Set(data.auto || []);
    const managed = (e) => !e.noAuto && (!e.folder || (auto.has(e.folder) && siteOf(e) === e.folder));
    const groups = new Map();
    for (const e of data.entries) {
      if (!managed(e)) continue;
      const site = siteOf(e);
      if (!site) continue;
      if (!groups.has(site)) groups.set(site, []);
      groups.get(site).push(e);
    }
    for (const [site, list] of groups) {
      const exists = data.folders.includes(site) || data.entries.some((x) => x.folder === site);
      if (!exists) {
        data.folders.push(site);
        auto.add(site);
      }
      for (const e of list) e.folder = site;
    }
    for (const name of [...auto]) {
      if (data.entries.some((e) => e.folder === name)) continue;
      data.folders = data.folders.filter((f) => f !== name);
      auto.delete(name);
    }
    data.auto = [...auto];
  }

  function isAuto(name) {
    return !!name && Array.isArray(data.auto) && data.auto.includes(name);
  }

  function movedOut(e, target) {
    if (target) delete e.noAuto;
    else if (!e.folder || isAuto(e.folder)) e.noAuto = true;
  }

  async function regroup() {
    await persist();
  }

  async function persist() {
    if (!session) throw new Error("LOCKED");
    if ((await getPrefs()).groupSites) applyGroups();
    const blob = await session.encryptVault(data);
    lastIv = blob.iv;
    await store.set({ [KEY]: { header: session.header, data: blob } });
  }

  async function rememberSession(timeoutSec) {
    if (!session || !sstore) return;
    if (!timeoutSec) {
      await sstore.remove(SESS);
      return;
    }
    await sstore.set({
      [SESS]: { bits: session.exportBits(), salt: session.header.kdf.salt, last: Date.now(), timeout: timeoutSec },
    });
  }

  async function sessionState() {
    if (!sstore) return null;
    const r = await sstore.get(SESS);
    const s = r[SESS];
    if (!s) return null;
    if (s.timeout > 0 && Date.now() - s.last > s.timeout * 1000) {
      await sstore.remove(SESS);
      return null;
    }
    return s;
  }

  async function touchSession() {
    const s = await sessionState();
    if (!s) return;
    s.last = Date.now();
    await sstore.set({ [SESS]: s });
  }

  async function forgetSession() {
    if (sstore) await sstore.remove(SESS);
  }

  async function resume() {
    if (session) return true;
    const s = await sessionState();
    if (!s) return false;
    const rec = await record();
    if (!rec || rec.header.kdf.salt !== s.salt) {
      await forgetSession();
      return false;
    }
    try {
      const sess = await SafeCrypto.openSessionFromBits(s.bits, rec.header);
      data = normalize(await sess.decryptVault(rec.data));
      session = sess;
      lastIv = rec.data.iv;
      return true;
    } catch {
      data = null;
      await forgetSession();
      return false;
    }
  }

  function newId() {
    return SafeCrypto.b64(SafeCrypto.randomBytes(16)).replace(/[+/=]/g, "");
  }

  function find(id) {
    const e = data && data.entries.find((x) => x.id === id);
    if (!e) throw new Error("NO_ENTRY");
    return e;
  }

  function list() {
    if (!data) return [];
    return data.entries.map(({ secret, ...rest }) => rest);
  }

  async function reveal(id) {
    const e = find(id);
    const s = JSON.parse(await session.decryptSecret(id, e.secret));
    return {
      password: String(s.password || ""),
      notes: String(s.notes || ""),
      totp: String(s.totp || ""),
      history: Array.isArray(s.history) ? s.history : [],
    };
  }

  async function writeSecret(e, s) {
    e.totp = !!s.totp;
    e.secret = await session.encryptSecret(e.id, JSON.stringify(s));
  }

  async function save(input, { noPersist = false } = {}) {
    const { id, title, url, username, password, notes, folder, totp } = input;
    const now = Date.now();
    let e = id ? data.entries.find((x) => x.id === id) : null;
    let old = null;
    if (e) old = await reveal(e.id);
    else {
      e = { id: newId(), created: input.created || now, pwChanged: input.pwChanged || input.created || now };
      data.entries.push(e);
    }
    e.title = String(title || "").slice(0, 200);
    e.url = String(url || "").slice(0, 500);
    e.username = String(username || "").slice(0, 300);
    if (folder !== undefined) {
      const name = cleanFolder(folder);
      if (id && name !== (e.folder || "")) movedOut(e, name);
      e.folder = name;
    }
    e.updated = now;

    const pw = String(password || "");
    let history = Array.isArray(input.history) ? input.history : old ? old.history.slice() : [];
    if (old && old.password && old.password !== pw) {
      history = [{ p: old.password, d: e.pwChanged || e.updated || now }, ...history.filter((h) => h.p !== pw)];
      e.pwChanged = now;
    }
    const secret = {
      password: pw,
      notes: String(notes !== undefined ? notes : old ? old.notes : "").slice(0, 5000),
      totp: String(totp !== undefined ? totp : old ? old.totp : "").trim().slice(0, 500),
      history: history.slice(0, HISTORY_MAX).map((h) => ({ p: String(h.p || ""), d: +h.d || now })),
    };
    await writeSecret(e, secret);
    if (!noPersist) await persist();
    return e.id;
  }

  async function clearHistory(id) {
    const e = find(id);
    const s = await reveal(id);
    s.history = [];
    await writeSecret(e, s);
    await persist();
  }

  async function markUsed(id) {
    find(id).used = Date.now();
    await persist();
  }

  async function remove(id) {
    data.entries = data.entries.filter((x) => x.id !== id);
    await persist();
  }

  async function removeMany(ids) {
    const set = new Set(ids);
    data.entries = data.entries.filter((x) => !set.has(x.id));
    await persist();
  }

  async function duplicate(id, suffix) {
    const e = find(id);
    const s = await reveal(id);
    return save({ title: (e.title || "") + suffix, url: e.url, username: e.username, password: s.password, notes: s.notes, totp: s.totp, history: [], folder: e.folder || "" });
  }

  async function rename(id, title) {
    const e = find(id);
    e.title = String(title).slice(0, 200);
    e.updated = Date.now();
    await persist();
  }

  function cleanFolder(f) {
    const name = String(f || "").trim().slice(0, 60);
    if (name && !data.folders.includes(name)) data.folders.push(name);
    return name;
  }

  function folders() {
    if (!data) return [];
    for (const e of data.entries) if (e.folder && !data.folders.includes(e.folder)) data.folders.push(e.folder);
    return data.folders.slice().sort((a, b) => a.localeCompare(b));
  }

  async function setFolder(ids, folder) {
    const name = cleanFolder(folder);
    for (const e of data.entries) {
      if (!ids.includes(e.id)) continue;
      if (name !== (e.folder || "")) movedOut(e, name);
      e.folder = name;
    }
    await persist();
  }

  async function addFolder(name) {
    cleanFolder(name);
    await persist();
  }

  async function renameFolder(from, to) {
    const name = String(to || "").trim().slice(0, 60);
    if (!name || name === from) return;
    for (const e of data.entries) if (e.folder === from) e.folder = name;
    if (Array.isArray(data.auto)) data.auto = data.auto.filter((f) => f !== from);
    data.folders = data.folders.filter((f) => f !== from && f !== name);
    data.folders.push(name);
    await persist();
  }

  async function deleteFolder(name) {
    for (const e of data.entries) {
      if (e.folder !== name) continue;
      if (isAuto(name)) e.noAuto = true;
      e.folder = "";
    }
    if (Array.isArray(data.auto)) data.auto = data.auto.filter((f) => f !== name);
    data.folders = data.folders.filter((f) => f !== name);
    await persist();
  }

  async function wipeAll() {
    lock();
    await forgetSession();
    await store.remove([KEY, GUARD]);
  }

  async function rekey(newPw) {
    const plain = [];
    for (const e of data.entries) plain.push({ e, s: await reveal(e.id) });
    const fresh = await SafeCrypto.createSession(newPw);
    for (const { e, s } of plain) e.secret = await fresh.encryptSecret(e.id, JSON.stringify(s));
    session.destroy();
    session = fresh;
    await persist();
  }

  async function changeMaster(oldPw, newPw) {
    const rec = await record();
    let check;
    try {
      check = await SafeCrypto.openSession(oldPw, rec.header);
      await check.decryptVault(rec.data);
    } catch {
      throw new Error("OLD_PW");
    } finally {
      if (check) check.destroy();
    }
    await rekey(newPw);
  }

  async function exportBackup(ids) {
    const entries = [];
    for (const e of data.entries) {
      if (ids && !ids.includes(e.id)) continue;
      const s = await reveal(e.id);
      entries.push({
        title: e.title, url: e.url, username: e.username, folder: e.folder || "",
        password: s.password, notes: s.notes, totp: s.totp, history: s.history,
        created: e.created, updated: e.updated, pwChanged: e.pwChanged,
      });
    }
    return {
      format: "SEJF-BACKUP-v1",
      header: session.header,
      payload: await session.encryptExport({ entries }),
    };
  }

  async function importEntries(items) {
    const have = new Set();
    for (const e of data.entries) {
      const s = await reveal(e.id);
      have.add(JSON.stringify([Domain.hostOf(e.url), e.username, s.password]));
    }
    let n = 0;
    for (const x of items || []) {
      if (!x || typeof x !== "object") continue;
      const password = String(x.password || "");
      const username = String(x.username || "");
      if (!password && !username) continue;
      const k = JSON.stringify([Domain.hostOf(x.url || ""), username, password]);
      if (have.has(k)) continue;
      have.add(k);
      await save(
        {
          title: x.title || Domain.hostOf(x.url || "") || "",
          url: x.url || "",
          username,
          password,
          notes: x.notes || "",
          totp: x.totp || "",
          history: Array.isArray(x.history) ? x.history : [],
          folder: x.folder || "",
          created: +x.created || undefined,
          pwChanged: +x.pwChanged || +x.updated || undefined,
        },
        { noPersist: true }
      );
      n++;
    }
    if (n) await persist();
    return n;
  }

  async function importBackup(file, password) {
    if (!file || file.format !== "SEJF-BACKUP-v1") throw new Error("NOT_BACKUP");
    let s;
    let content;
    try {
      s = await SafeCrypto.openSession(password, file.header);
      content = await s.decryptExport(file.payload);
    } catch (e) {
      if (e.message === "KDF_PARAMS" || e.message === "UNKNOWN_FORMAT") throw new Error("NOT_BACKUP");
      throw new Error("BACKUP_AUTH");
    } finally {
      if (s) s.destroy();
    }
    return importEntries(content && content.entries);
  }

  return {
    getPrefs,
    setPrefs,
    waitMs,
    failCount,
    exists,
    create,
    unlock,
    reload,
    lock,
    isUnlocked,
    rememberSession,
    sessionState,
    touchSession,
    forgetSession,
    resume,
    list,
    reveal,
    save,
    clearHistory,
    markUsed,
    remove,
    removeMany,
    duplicate,
    rename,
    folders,
    setFolder,
    addFolder,
    renameFolder,
    deleteFolder,
    regroup,
    wipeAll,
    changeMaster,
    exportBackup,
    importEntries,
    importBackup,
  };
})();
