"use strict";

const Totp = (() => {
  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const ALGOS = { SHA1: "SHA-1", SHA256: "SHA-256", SHA512: "SHA-512" };

  function base32(s) {
    const clean = String(s).toUpperCase().replace(/[\s-]/g, "").replace(/=+$/, "");
    if (!clean || /[^A-Z2-7]/.test(clean)) throw new Error("TOTP_BAD");
    const out = [];
    let bits = 0;
    let val = 0;
    for (const ch of clean) {
      val = ((val << 5) | ALPHABET.indexOf(ch)) & 0xffff;
      bits += 5;
      if (bits >= 8) {
        out.push((val >>> (bits - 8)) & 255);
        bits -= 8;
      }
    }
    return new Uint8Array(out);
  }

  function parse(input) {
    const s = String(input || "").trim();
    if (!s) return null;
    let secret = s;
    let digits = 6;
    let period = 30;
    let algo = "SHA-1";
    if (/^otpauth:\/\//i.test(s)) {
      let u;
      try {
        u = new URL(s);
      } catch {
        throw new Error("TOTP_BAD");
      }
      if (u.host.toLowerCase() !== "totp") throw new Error("TOTP_BAD");
      secret = u.searchParams.get("secret") || "";
      digits = +(u.searchParams.get("digits") || 6);
      period = +(u.searchParams.get("period") || 30);
      algo = ALGOS[(u.searchParams.get("algorithm") || "SHA1").toUpperCase().replace("-", "")];
      if (!algo) throw new Error("TOTP_BAD");
    }
    if (![6, 7, 8].includes(digits) || !(period >= 10 && period <= 300)) throw new Error("TOTP_BAD");
    const key = base32(secret);
    if (key.length < 5) throw new Error("TOTP_BAD");
    return { key, digits, period, algo };
  }

  function valid(input) {
    try {
      return !!parse(input);
    } catch {
      return false;
    }
  }

  async function code(input, now = Date.now()) {
    const p = parse(input);
    if (!p) return null;
    const sec = Math.floor(now / 1000);
    let counter = Math.floor(sec / p.period);
    const msg = new Uint8Array(8);
    for (let i = 7; i >= 0; i--) {
      msg[i] = counter & 255;
      counter = Math.floor(counter / 256);
    }
    const key = await crypto.subtle.importKey("raw", p.key, { name: "HMAC", hash: p.algo }, false, ["sign"]);
    p.key.fill(0);
    const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
    const o = mac[mac.length - 1] & 15;
    const bin = ((mac[o] & 0x7f) << 24) | (mac[o + 1] << 16) | (mac[o + 2] << 8) | mac[o + 3];
    return {
      code: String(bin % 10 ** p.digits).padStart(p.digits, "0"),
      left: p.period - (sec % p.period),
      period: p.period,
    };
  }

  return { valid, code };
})();
