"use strict";

function pmFillPage(username, password, expectHost) {
  const host = location.hostname.replace(/^www\./, "").toLowerCase();
  if (expectHost && host !== expectHost) return { ok: false, reason: "host" };

  const shown = (el) => {
    if (el.disabled || el.readOnly) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const st = getComputedStyle(el);
    return st.visibility !== "hidden" && st.display !== "none";
  };
  const inputs = [...document.querySelectorAll("input")].filter(shown);
  const pwFields = inputs.filter((i) => i.type === "password");
  const userish = (i) => ["text", "email", "tel"].includes(i.type);
  const hint = (i) =>
    [i.autocomplete, i.name, i.id, i.placeholder, i.getAttribute("aria-label")].join(" ").toLowerCase();
  const score = (i) =>
    (/user|login|email|e-mail|mail|konto|account|benutzer|логин|почт|identifier/.test(hint(i)) ? 2 : 0) +
    (i.type === "email" ? 1 : 0) -
    (/search|szukaj|suche|поиск|captcha|code|otp/.test(hint(i)) ? 5 : 0);

  const set = (el, value) => {
    el.focus();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };

  let pwEl = pwFields.find((i) => i === document.activeElement) || pwFields.find((i) => !i.value) || pwFields[0] || null;
  let userEl = null;
  if (username) {
    const cands = inputs.filter((i) => userish(i) && score(i) >= 0);
    if (pwEl) {
      const before = cands.filter((i) => i.compareDocumentPosition(pwEl) & Node.DOCUMENT_POSITION_FOLLOWING);
      const inForm = pwEl.form ? before.filter((i) => i.form === pwEl.form) : [];
      userEl = (inForm.length ? inForm : before).pop() || null;
    } else {
      const best = cands.sort((a, b) => score(b) - score(a))[0];
      if (best && (score(best) > 0 || cands.length === 1)) userEl = best;
    }
  }
  if (userEl) set(userEl, username);
  if (pwEl && password) set(pwEl, password);
  if (pwEl) pwEl.focus();
  return { ok: !!(userEl || (pwEl && password)), user: !!userEl, pass: !!(pwEl && password) };
}
