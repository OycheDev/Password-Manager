"use strict";

const Importers = (() => {
  function parseCSV(text) {
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;
    const s = String(text).replace(/^﻿/, "");
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (quoted) {
        if (c === '"') {
          if (s[i + 1] === '"') {
            field += '"';
            i++;
          } else quoted = false;
        } else field += c;
        continue;
      }
      if (c === '"') quoted = true;
      else if (c === ",") {
        row.push(field);
        field = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && s[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else field += c;
    }
    if (field || row.length) {
      row.push(field);
      rows.push(row);
    }
    return rows.filter((r) => r.some((v) => v.trim()));
  }

  const COLS = {
    title: ["name", "title", "nazwa"],
    url: ["url", "login_uri", "website", "uri", "web site", "address"],
    username: ["username", "login_username", "login", "user name", "email", "user"],
    password: ["password", "login_password", "pass"],
    notes: ["note", "notes", "extra", "comments"],
    totp: ["login_totp", "totp", "otpauth", "otp"],
    folder: ["folder", "grouping", "group"],
    type: ["type"],
  };

  function fromCSV(text) {
    const rows = parseCSV(text);
    if (rows.length < 2) throw new Error("IMPORT_EMPTY");
    const head = rows[0].map((h) => h.trim().toLowerCase());
    const idx = {};
    for (const [k, names] of Object.entries(COLS)) idx[k] = head.findIndex((h) => names.includes(h));
    if (idx.password < 0) throw new Error("IMPORT_FORMAT");
    const get = (r, k) => (idx[k] >= 0 ? String(r[idx[k]] || "").trim() : "");
    const out = [];
    for (const r of rows.slice(1)) {
      const type = get(r, "type").toLowerCase();
      if (type && type !== "login") continue;
      const item = {
        title: get(r, "title"),
        url: get(r, "url"),
        username: get(r, "username"),
        password: idx.password >= 0 ? String(r[idx.password] || "") : "",
        notes: get(r, "notes"),
        totp: get(r, "totp"),
        folder: get(r, "folder").replace(/\\/g, "/"),
      };
      if (item.folder === "(none)") item.folder = "";
      if (item.password || item.username) out.push(item);
    }
    return out;
  }

  function fromBitwardenJSON(obj) {
    if (obj.encrypted) throw new Error("IMPORT_ENCRYPTED");
    const folders = new Map((obj.folders || []).map((f) => [f.id, f.name]));
    const out = [];
    for (const it of obj.items || []) {
      if (it.type !== 1 || !it.login) continue;
      const uri = (it.login.uris || []).map((u) => u && u.uri).find(Boolean) || "";
      out.push({
        title: it.name || "",
        url: uri,
        username: it.login.username || "",
        password: it.login.password || "",
        notes: it.notes || "",
        totp: it.login.totp || "",
        folder: folders.get(it.folderId) || "",
      });
    }
    return out;
  }

  function detect(text) {
    const s = String(text).replace(/^﻿/, "").trim();
    if (s.startsWith("{")) {
      let obj;
      try {
        obj = JSON.parse(s);
      } catch {
        throw new Error("IMPORT_FORMAT");
      }
      if (obj.format === "SEJF-BACKUP-v1") return { kind: "backup", data: obj };
      if (Array.isArray(obj.items) || obj.encrypted) return { kind: "plain", items: fromBitwardenJSON(obj) };
      throw new Error("IMPORT_FORMAT");
    }
    return { kind: "plain", items: fromCSV(s) };
  }

  return { parseCSV, detect };
})();
