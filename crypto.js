"use strict";

const SafeCrypto = (() => {
  const te = new TextEncoder();
  const td = new TextDecoder();

  const FORMAT = "SEJF-v1";
  const PBKDF2 = "PBKDF2-HMAC-SHA256";
  const ARGON = "Argon2id";
  const ARGON_DEFAULT = { m: 65536, t: 2, p: 1 };
  const PBKDF2_RANGE = [310000, 5000000];
  const SALT_BYTES = 32;
  const IV_BYTES = 12;
  const PAD_BLOCK = 4096;

  let argonRunner = null;

  function setArgon2Runner(fn) {
    argonRunner = fn;
  }

  function randomBytes(n) {
    const b = new Uint8Array(n);
    crypto.getRandomValues(b);
    return b;
  }

  function b64(buf) {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(s);
  }

  function unb64(str) {
    if (typeof str !== "string") throw new Error("CORRUPT");
    let s;
    try {
      s = atob(str);
    } catch {
      throw new Error("CORRUPT");
    }
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  function wipe(buf) {
    if (buf && typeof buf.fill === "function") buf.fill(0);
  }

  function constantTimeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
  }

  const isInt = (n) => Number.isInteger(n);

  function checkKdf(k) {
    if (!k || typeof k !== "object" || typeof k.salt !== "string") throw new Error("KDF_PARAMS");
    if (k.alg === PBKDF2) {
      if (!isInt(k.iterations) || k.iterations < PBKDF2_RANGE[0] || k.iterations > PBKDF2_RANGE[1]) throw new Error("KDF_PARAMS");
      return;
    }
    if (k.alg === ARGON) {
      const ok =
        isInt(k.m) && isInt(k.t) && isInt(k.p) &&
        k.m >= 19456 && k.m <= 262144 &&
        k.t >= 1 && k.t <= 10 &&
        k.p >= 1 && k.p <= 4 &&
        k.m * k.t >= 38912 && k.m * k.t <= 524288;
      if (!ok) throw new Error("KDF_PARAMS");
      return;
    }
    throw new Error("KDF_PARAMS");
  }

  function checkHeader(h) {
    if (!h || h.format !== FORMAT) throw new Error("UNKNOWN_FORMAT");
    checkKdf(h.kdf);
  }

  function canonicalHeader(h) {
    const k = h.kdf;
    if (k.alg === PBKDF2) return te.encode(JSON.stringify([h.format, k.alg, k.iterations, k.salt, h.createdAt]));
    return te.encode(JSON.stringify([h.format, k.alg, k.m, k.t, k.p, k.salt, h.createdAt]));
  }

  function pad(bytes) {
    const total = Math.ceil((bytes.length + 4) / PAD_BLOCK) * PAD_BLOCK;
    const out = randomBytes(total);
    new DataView(out.buffer).setUint32(0, bytes.length, false);
    out.set(bytes, 4);
    return out;
  }

  function unpad(bytes) {
    if (bytes.length < 4) throw new Error("CORRUPT");
    const len = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, false);
    if (len > bytes.length - 4) throw new Error("CORRUPT");
    return bytes.slice(4, 4 + len);
  }

  async function runArgon(pw, salt, k) {
    let out;
    if (argonRunner) out = await argonRunner(pw, salt, { m: k.m, t: k.t, p: k.p });
    else if (typeof Argon2 !== "undefined") out = Argon2.hash({ password: pw, salt, m: k.m, t: k.t, p: k.p, len: 64 });
    if (!(out instanceof Uint8Array) || out.length !== 64) throw new Error("KDF_UNAVAILABLE");
    return out;
  }

  async function deriveBits(password, header) {
    checkHeader(header);
    const k = header.kdf;
    const salt = unb64(k.salt);
    if (salt.length < 16) throw new Error("KDF_PARAMS");
    const pw = te.encode(String(password).normalize("NFKC"));
    try {
      if (k.alg === PBKDF2) {
        const base = await crypto.subtle.importKey("raw", pw, "PBKDF2", false, ["deriveBits"]);
        return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: k.iterations }, base, 512));
      }
      return await runArgon(pw, salt, k);
    } finally {
      wipe(pw);
    }
  }

  async function subKey(master, info, salt) {
    return crypto.subtle.deriveKey(
      { name: "HKDF", hash: "SHA-256", salt, info: te.encode("sejf/" + info) },
      master,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  async function seal(key, plainBytes, aad) {
    const iv = randomBytes(IV_BYTES);
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad, tagLength: 128 }, key, plainBytes);
    return { iv: b64(iv), ct: b64(ct) };
  }

  async function open(key, blob, aad) {
    try {
      const pt = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: unb64(blob.iv), additionalData: aad, tagLength: 128 },
        key,
        unb64(blob.ct)
      );
      return new Uint8Array(pt);
    } catch {
      throw new Error("AUTH_FAIL");
    }
  }

  function newHeader() {
    return {
      format: FORMAT,
      kdf: { alg: ARGON, m: ARGON_DEFAULT.m, t: ARGON_DEFAULT.t, p: ARGON_DEFAULT.p, salt: b64(randomBytes(SALT_BYTES)) },
      createdAt: Date.now(),
    };
  }

  function isOutdated(header) {
    const k = header && header.kdf;
    return !k || k.alg !== ARGON || k.m < ARGON_DEFAULT.m || k.t < ARGON_DEFAULT.t;
  }

  async function createSession(password) {
    const header = newHeader();
    return makeSession(await deriveBits(password, header), header);
  }

  async function openSession(password, header) {
    return makeSession(await deriveBits(password, header), header);
  }

  async function openSessionFromBits(bitsB64, header) {
    checkHeader(header);
    const bits = unb64(bitsB64);
    if (bits.length !== 64) throw new Error("CORRUPT");
    return makeSession(bits, header);
  }

  async function makeSession(bits, header) {
    let master;
    try {
      master = await crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
    } catch (e) {
      wipe(bits);
      throw e;
    }
    const salt = unb64(header.kdf.salt);
    const vaultKey = await subKey(master, "vault", salt);
    const exportKey = await subKey(master, "export", salt);
    const entryKeys = new Map();
    const aadHeader = canonicalHeader(header);

    async function entryKey(id) {
      let k = entryKeys.get(id);
      if (!k) {
        k = await subKey(master, "entry:" + id, salt);
        entryKeys.set(id, k);
      }
      return k;
    }

    return {
      header,

      exportBits() {
        return b64(bits);
      },

      async encryptVault(obj) {
        const plain = pad(te.encode(JSON.stringify(obj)));
        try {
          return await seal(vaultKey, plain, aadHeader);
        } finally {
          wipe(plain);
        }
      },

      async decryptVault(blob) {
        const plain = await open(vaultKey, blob, aadHeader);
        try {
          return JSON.parse(td.decode(unpad(plain)));
        } finally {
          wipe(plain);
        }
      },

      async encryptSecret(id, text) {
        const bytes = te.encode(text);
        try {
          return await seal(await entryKey(id), bytes, te.encode("entry|" + id));
        } finally {
          wipe(bytes);
        }
      },

      async decryptSecret(id, blob) {
        const bytes = await open(await entryKey(id), blob, te.encode("entry|" + id));
        try {
          return td.decode(bytes);
        } finally {
          wipe(bytes);
        }
      },

      async encryptExport(obj) {
        const bytes = te.encode(JSON.stringify(obj));
        try {
          return await seal(exportKey, bytes, te.encode("export|" + header.kdf.salt));
        } finally {
          wipe(bytes);
        }
      },

      async decryptExport(blob) {
        const bytes = await open(exportKey, blob, te.encode("export|" + header.kdf.salt));
        try {
          return JSON.parse(td.decode(bytes));
        } finally {
          wipe(bytes);
        }
      },

      destroy() {
        entryKeys.clear();
        wipe(bits);
      },
    };
  }

  const SETS = {
    lower: "abcdefghijkmnopqrstuvwxyz",
    upper: "ABCDEFGHJKLMNPQRSTUVWXYZ",
    digits: "23456789",
    symbols: "!@#$%^&*()-_=+[]{};:,.<>?/~",
  };

  function randomInt(max) {
    if (max <= 0 || max > 0x100000000) throw new Error("RANGE");
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    for (;;) {
      crypto.getRandomValues(buf);
      if (buf[0] < limit) return buf[0] % max;
    }
  }

  function generatePassword({ length = 24, lower = true, upper = true, digits = true, symbols = true, ambiguous = false } = {}) {
    const groups = [];
    if (lower) groups.push(SETS.lower + (ambiguous ? "l" : ""));
    if (upper) groups.push(SETS.upper + (ambiguous ? "IO" : ""));
    if (digits) groups.push(SETS.digits + (ambiguous ? "01" : ""));
    if (symbols) groups.push(SETS.symbols);
    if (!groups.length) groups.push(SETS.lower);
    length = Math.max(length, groups.length);
    const all = groups.join("");
    const out = [];

    for (const g of groups) out.push(g[randomInt(g.length)]);
    while (out.length < length) out.push(all[randomInt(all.length)]);

    for (let i = out.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out.join("");
  }

  function estimateBits(pw) {
    if (!pw) return 0;
    if (typeof CommonPw !== "undefined" && CommonPw.check(pw)) return Math.min(12, pw.length * 2);
    let pool = 0;
    if (/[a-z]/.test(pw)) pool += 26;
    if (/[A-Z]/.test(pw)) pool += 26;
    if (/[0-9]/.test(pw)) pool += 10;
    if (/[^A-Za-z0-9]/.test(pw)) pool += 33;
    if (/[^\x00-\x7F]/.test(pw)) pool += 40;
    const unique = new Set(pw).size;
    let bits = Math.log2(Math.max(pool, 2)) * pw.length;

    bits *= Math.min(1, unique / Math.max(pw.length * 0.6, 1));
    if (/(.)\1{2,}/.test(pw)) bits -= 10;
    if (/(0123|1234|2345|3456|4567|5678|6789|abcd|qwer|asdf|zxcv|haslo|password|passwort|admin)/i.test(pw)) bits -= 20;
    if (/(19|20)\d{2}$/.test(pw)) bits -= 8;
    return Math.max(0, Math.round(bits));
  }

  return {
    b64,
    unb64,
    wipe,
    constantTimeEqual,
    randomBytes,
    setArgon2Runner,
    isOutdated,
    createSession,
    openSession,
    openSessionFromBits,
    generatePassword,
    estimateBits,
  };
})();
