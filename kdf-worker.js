"use strict";

importScripts("argon2.js");

self.onmessage = (e) => {
  const { pw, salt, m, t, p } = e.data || {};
  try {
    const out = Argon2.hash({ password: pw, salt, m, t, p, len: 64 });
    self.postMessage({ out }, [out.buffer]);
  } catch {
    self.postMessage({ out: null });
  } finally {
    if (pw) pw.fill(0);
  }
};
