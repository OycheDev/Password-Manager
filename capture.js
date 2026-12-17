"use strict";

(() => {
  if (window.__pmCaptureReady) return;
  window.__pmCaptureReady = true;

  let lastSent = "";
  let lastUser = "";
  let bar = null;

  const alive = () => {
    try {
      return !!chrome.runtime && !!chrome.runtime.id;
    } catch {
      return false;
    }
  };

  function ask(msg) {
    if (!alive()) return Promise.resolve(null);
    try {
      return chrome.runtime.sendMessage(msg).catch(() => null);
    } catch {
      return Promise.resolve(null);
    }
  }

  const USERISH = /user|login|email|e-mail|mail|konto|account|benutzer|логин|почт|identifier/i;

  function userValue(scope) {
    const pw = scope.querySelector('input[type="password"]');
    const all = [...scope.querySelectorAll("input")];
    const stop = pw ? all.indexOf(pw) : all.length;
    for (let i = stop - 1; i >= 0; i--) {
      const el = all[i];
      if (["text", "email", "tel"].includes(el.type) && el.value && el.value.length < 200) return el.value.trim();
    }
    return lastUser;
  }

  function collect(scope) {
    const fields = [...scope.querySelectorAll('input[type="password"]')].filter((i) => i.value && i.value.length <= 500);
    if (!fields.length) return null;
    let password = fields[0].value;
    if (fields.length >= 2) {
      const a = fields[fields.length - 2].value;
      const b = fields[fields.length - 1].value;
      if (a === b) password = b;
    }
    return { username: userValue(scope), password };
  }

  function send(scope) {
    if (!alive()) return;
    const c = collect(scope || document);
    if (!c) return;
    const key = c.username + "\n" + c.password;
    if (key === lastSent) return;
    lastSent = key;
    ask({ type: "pm-captured", username: c.username, password: c.password }).then((offer) => offer && showBar(offer));
  }

  document.addEventListener("input", (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement) || !e.isTrusted) return;
    if (["text", "email", "tel"].includes(el.type) && (el.type === "email" || USERISH.test(el.name + " " + el.id + " " + el.autocomplete))) {
      lastUser = el.value.trim().slice(0, 200);
    }
  }, true);

  document.addEventListener("submit", (e) => {
    if (e.isTrusted && e.target instanceof HTMLFormElement) send(e.target);
  }, true);

  document.addEventListener("click", (e) => {
    if (!e.isTrusted) return;
    const b = e.target instanceof Element && e.target.closest('button, a, input[type="submit"], input[type="button"], input[type="image"], [role="button"]');
    if (!b || (bar && bar.contains(b))) return;
    send(b.closest("form") || document);
  }, true);

  document.addEventListener("keydown", (e) => {
    if (e.isTrusted && e.key === "Enter" && e.target instanceof HTMLInputElement) send(e.target.form || document);
  }, true);

  window.addEventListener("pagehide", () => send(document), true);

  const CSS = `
    :host { all: initial; }
    .box {
      --bg: #101112; --card: #191b1d; --fg: #f4f4f4; --muted: #93969d; --line: #2b2e31; --hover: #23262a; --good: #46c478; --danger: #e5484d;
      position: fixed; top: 14px; right: 14px; z-index: 2147483647; width: 330px; box-sizing: border-box;
      border: 1px solid var(--line); border-radius: 14px; background: var(--bg); color: var(--fg); overflow: hidden;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.38); color-scheme: dark;
      font: 13px/1.35 PM-Manrope, Manrope, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      -webkit-font-smoothing: antialiased; animation: pm-in 0.22s ease;
    }
    .box.light {
      --bg: #f8f9fa; --card: #fff; --fg: #1b1d20; --muted: #6d7279; --line: #e0e3e6; --hover: #f0f1f3; --good: #1f9254; --danger: #cc2f34;
      color-scheme: light; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.16);
    }
    @keyframes pm-in { from { opacity: 0; transform: translateY(-8px) scale(0.98); } }
    * { box-sizing: border-box; }
    b { font-weight: 800; }
    .top { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border-bottom: 1px solid var(--line); }
    .brand { display: flex; align-items: center; gap: 9px; }
    .mark { font-size: 18px; line-height: 1; }
    .brand-text { display: flex; flex-direction: column; gap: 2px; line-height: 1.05; }
    .brand-text b { font-size: 13.5px; letter-spacing: -0.3px; }
    .brand-text span { font-size: 9.5px; letter-spacing: 2px; text-transform: uppercase; color: var(--muted); font-weight: 700; }
    .x { all: unset; display: grid; place-items: center; width: 28px; height: 28px; border: 1px solid var(--line); border-radius: 8px; color: var(--muted); cursor: pointer; font-size: 13px; }
    .x:hover { background: var(--hover); color: var(--fg); }
    .body { padding: 12px; }
    .title { font-size: 13.5px; font-weight: 800; margin: 0 0 10px; }
    .row { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border: 1px solid var(--line); border-radius: 11px; background: var(--card); }
    .ico { flex: none; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 8px; background: var(--hover); color: var(--muted); font-weight: 800; font-size: 13px; text-transform: uppercase; }
    .main { min-width: 0; display: flex; flex-direction: column; }
    .name { font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .sub { color: var(--muted); font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .btns { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; }
    button.b { all: unset; cursor: pointer; padding: 8px 14px; border-radius: 9px; font-weight: 800; font-size: 12.5px; }
    button.b.no { border: 1px solid var(--line); color: var(--fg); font-weight: 700 !important; }
    button.b.no:hover { background: var(--hover); }
    button.b.yes { background: var(--fg); color: var(--bg); }
    button.b.yes:hover { opacity: 0.85; }
    .msg { margin-top: 12px; font-weight: 700; color: var(--good); }
    .msg.bad { color: var(--danger); }
  `;

  let fontReady = false;
  function loadFont() {
    if (fontReady) return;
    fontReady = true;
    ask({ type: "pm-font" }).then((list) => {
      for (const b64 of list || []) {
        const bin = atob(b64);
        const buf = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        const face = new FontFace("PM-Manrope", buf.buffer, { weight: "200 800" });
        face.load().then((f) => document.fonts.add(f)).catch(() => {});
      }
    });
  }

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  function showBar(offer) {
    if (bar) bar.remove();
    loadFont();
    const host = document.createElement("div");
    const root = host.attachShadow({ mode: "closed" });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    root.adoptedStyleSheets = [sheet];

    const light = offer.theme ? offer.theme === "light" : matchMedia("(prefers-color-scheme: light)").matches;
    const box = el("div", "box" + (light ? " light" : ""));

    const top = el("div", "top");
    const brand = el("div", "brand");
    const texts = el("div", "brand-text");
    texts.append(el("b", "", "OycheDev"), el("span", "", offer.text.brand || ""));
    brand.append(el("span", "mark", "🔑"), texts);
    const x = el("button", "x", "✕");
    x.type = "button";
    x.title = offer.text.no;
    top.append(brand, x);

    const body = el("div", "body");
    const title = el("div", "title", offer.text.title);
    const row = el("div", "row");
    const label = offer.username || offer.host;
    const main = el("div", "main");
    main.append(el("span", "name", offer.username || "—"), el("span", "sub", offer.host));
    row.append(el("span", "ico", label.trim().charAt(0) || "?"), main);
    const btns = el("div", "btns");
    const no = el("button", "b no", offer.text.no);
    const yes = el("button", "b yes", offer.text.yes);
    no.type = yes.type = "button";
    btns.append(no, yes);
    body.append(title, row, btns);
    box.append(top, body);
    root.append(box);
    const close = () => {
      host.remove();
      if (bar === host) bar = null;
    };
    let timer = setTimeout(close, 30000);

    const dismiss = (e) => {
      if (!e.isTrusted) return;
      ask({ type: "pm-dismiss" });
      close();
    };
    no.addEventListener("click", dismiss);
    x.addEventListener("click", dismiss);
    yes.addEventListener("click", async (e) => {
      if (!e.isTrusted) return;
      const res = await ask({ type: "pm-save-pending" });
      btns.remove();
      const ok = !!(res && res.ok);
      body.append(el("div", ok ? "msg" : "msg bad", ok ? offer.text.saved : offer.text.locked));
      clearTimeout(timer);
      timer = setTimeout(close, res && res.ok ? 1500 : 6000);
    });

    mount(host);
    bar = host;
  }

  function mount(host) {
    const modal = [...document.querySelectorAll("dialog[open]")].reverse().find((d) => d.matches(":modal"));
    if (modal) {
      modal.append(host);
      modal.addEventListener("close", () => host.isConnected && (document.body || document.documentElement).append(host), { once: true });
    } else {
      (document.body || document.documentElement).append(host);
    }
  }

  ask({ type: "pm-pending?" }).then((offer) => offer && showBar(offer));
})();
