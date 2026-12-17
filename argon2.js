"use strict";

const Argon2 = (() => {
  const IV = new Uint32Array([
    0xf3bcc908, 0x6a09e667, 0x84caa73b, 0xbb67ae85, 0xfe94f82b, 0x3c6ef372, 0x5f1d36f1, 0xa54ff53a,
    0xade682d1, 0x510e527f, 0x2b3e6c1f, 0x9b05688c, 0xfb41bd6b, 0x1f83d9ab, 0x137e2179, 0x5be0cd19,
  ]);

  const SIGMA = [
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
    14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3,
    11, 8, 12, 0, 5, 2, 15, 13, 10, 14, 3, 6, 7, 1, 9, 4,
    7, 9, 3, 1, 13, 12, 11, 14, 2, 6, 5, 10, 4, 0, 15, 8,
    9, 0, 5, 7, 2, 4, 10, 15, 14, 1, 11, 12, 6, 8, 3, 13,
    2, 12, 6, 10, 0, 11, 8, 3, 4, 13, 7, 5, 15, 14, 1, 9,
    12, 5, 1, 15, 14, 13, 4, 10, 0, 7, 6, 3, 9, 2, 8, 11,
    13, 11, 7, 14, 12, 1, 3, 9, 5, 0, 15, 4, 8, 6, 2, 10,
    6, 15, 14, 9, 11, 3, 0, 8, 12, 2, 13, 7, 1, 4, 10, 5,
    10, 2, 8, 4, 7, 6, 1, 5, 15, 11, 9, 14, 3, 12, 13, 0,
  ].map((x) => x * 2);

  const bv = new Uint32Array(32);
  const bm = new Uint32Array(32);

  function add(a, b) {
    const lo = bv[a] + bv[b];
    bv[a + 1] = bv[a + 1] + bv[b + 1] + (lo >= 0x100000000 ? 1 : 0);
    bv[a] = lo;
  }

  function addM(a, i) {
    const lo = bv[a] + bm[i];
    bv[a + 1] = bv[a + 1] + bm[i + 1] + (lo >= 0x100000000 ? 1 : 0);
    bv[a] = lo;
  }

  function mix(a, b, c, d, x, y) {
    add(a, b);
    addM(a, x);
    let l = bv[d] ^ bv[a], h = bv[d + 1] ^ bv[a + 1];
    bv[d] = h;
    bv[d + 1] = l;
    add(c, d);
    l = bv[b] ^ bv[c];
    h = bv[b + 1] ^ bv[c + 1];
    bv[b] = (l >>> 24) ^ (h << 8);
    bv[b + 1] = (h >>> 24) ^ (l << 8);
    add(a, b);
    addM(a, y);
    l = bv[d] ^ bv[a];
    h = bv[d + 1] ^ bv[a + 1];
    bv[d] = (l >>> 16) ^ (h << 16);
    bv[d + 1] = (h >>> 16) ^ (l << 16);
    add(c, d);
    l = bv[b] ^ bv[c];
    h = bv[b + 1] ^ bv[c + 1];
    bv[b] = (h >>> 31) ^ (l << 1);
    bv[b + 1] = (l >>> 31) ^ (h << 1);
  }

  function compress(h, buf, off, count, last) {
    for (let i = 0; i < 16; i++) {
      bv[i] = h[i];
      bv[i + 16] = IV[i];
    }
    bv[24] ^= count >>> 0;
    bv[25] ^= Math.floor(count / 0x100000000);
    if (last) {
      bv[28] = ~bv[28];
      bv[29] = ~bv[29];
    }
    for (let i = 0; i < 32; i++) {
      const j = off + i * 4;
      bm[i] = buf[j] ^ (buf[j + 1] << 8) ^ (buf[j + 2] << 16) ^ (buf[j + 3] << 24);
    }
    for (let r = 0; r < 12; r++) {
      const s = (r % 10) * 16;
      mix(0, 8, 16, 24, SIGMA[s], SIGMA[s + 1]);
      mix(2, 10, 18, 26, SIGMA[s + 2], SIGMA[s + 3]);
      mix(4, 12, 20, 28, SIGMA[s + 4], SIGMA[s + 5]);
      mix(6, 14, 22, 30, SIGMA[s + 6], SIGMA[s + 7]);
      mix(0, 10, 20, 30, SIGMA[s + 8], SIGMA[s + 9]);
      mix(2, 12, 22, 24, SIGMA[s + 10], SIGMA[s + 11]);
      mix(4, 14, 16, 26, SIGMA[s + 12], SIGMA[s + 13]);
      mix(6, 8, 18, 28, SIGMA[s + 14], SIGMA[s + 15]);
    }
    for (let i = 0; i < 16; i++) h[i] ^= bv[i] ^ bv[i + 16];
  }

  function blake2b(input, outLen) {
    if (outLen < 1 || outLen > 64) throw new Error("RANGE");
    const h = new Uint32Array(IV);
    h[0] ^= 0x01010000 ^ outLen;
    const n = input.length;
    let off = 0;
    while (n - off > 128) {
      compress(h, input, off, off + 128, false);
      off += 128;
    }
    const last = new Uint8Array(128);
    last.set(input.subarray(off));
    compress(h, last, 0, n, true);
    const out = new Uint8Array(outLen);
    for (let i = 0; i < outLen; i++) out[i] = h[i >> 2] >>> (8 * (i & 3));
    bv.fill(0);
    bm.fill(0);
    return out;
  }

  function le32(n) {
    return new Uint8Array([n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]);
  }

  function concat(...parts) {
    let len = 0;
    for (const p of parts) len += p.length;
    const out = new Uint8Array(len);
    let o = 0;
    for (const p of parts) {
      out.set(p, o);
      o += p.length;
    }
    return out;
  }

  function hPrime(x, len) {
    const input = concat(le32(len), x);
    if (len <= 64) return blake2b(input, len);
    const out = new Uint8Array(len);
    const r = Math.ceil(len / 32) - 2;
    let v = blake2b(input, 64);
    out.set(v.subarray(0, 32), 0);
    for (let i = 1; i < r; i++) {
      v = blake2b(v, 64);
      out.set(v.subarray(0, 32), i * 32);
    }
    out.set(blake2b(v, len - 32 * r), r * 32);
    return out;
  }

  let RL = 0;
  let RH = 0;

  function bla(xl, xh, yl, yh) {
    xl >>>= 0;
    yl >>>= 0;
    const x0 = xl & 0xffff, x1 = xl >>> 16, y0 = yl & 0xffff, y1 = yl >>> 16;
    const p00 = x0 * y0, p01 = x0 * y1, p10 = x1 * y0;
    const mid = (p00 >>> 16) + (p01 & 0xffff) + (p10 & 0xffff);
    const pl = ((mid << 16) | (p00 & 0xffff)) >>> 0;
    const ph = x1 * y1 + (p01 >>> 16) + (p10 >>> 16) + (mid >>> 16);
    const ql = (pl << 1) >>> 0;
    const qh = (ph << 1) | (pl >>> 31);
    const l = xl + yl + ql;
    RL = l >>> 0;
    RH = (xh + yh + qh + (l >= 0x200000000 ? 2 : l >= 0x100000000 ? 1 : 0)) >>> 0;
  }

  function mulHi(a, b) {
    const a0 = a & 0xffff, a1 = a >>> 16, b0 = b & 0xffff, b1 = b >>> 16;
    const p00 = a0 * b0, p01 = a0 * b1, p10 = a1 * b0;
    const mid = (p00 >>> 16) + (p01 & 0xffff) + (p10 & 0xffff);
    return (a1 * b1 + (p01 >>> 16) + (p10 >>> 16) + (mid >>> 16)) >>> 0;
  }

  let w = null;

  function gb(a, b, c, d) {
    let al = w[a], ah = w[a + 1], bl = w[b], bh = w[b + 1];
    let cl = w[c], ch = w[c + 1], dl = w[d], dh = w[d + 1];
    let xl, xh;
    bla(al, ah, bl, bh);
    al = RL;
    ah = RH;
    xl = dl ^ al;
    xh = dh ^ ah;
    dl = xh;
    dh = xl;
    bla(cl, ch, dl, dh);
    cl = RL;
    ch = RH;
    xl = bl ^ cl;
    xh = bh ^ ch;
    bl = (xl >>> 24) | (xh << 8);
    bh = (xh >>> 24) | (xl << 8);
    bla(al, ah, bl, bh);
    al = RL;
    ah = RH;
    xl = dl ^ al;
    xh = dh ^ ah;
    dl = (xl >>> 16) | (xh << 16);
    dh = (xh >>> 16) | (xl << 16);
    bla(cl, ch, dl, dh);
    cl = RL;
    ch = RH;
    xl = bl ^ cl;
    xh = bh ^ ch;
    bl = (xh >>> 31) | (xl << 1);
    bh = (xl >>> 31) | (xh << 1);
    w[a] = al;
    w[a + 1] = ah;
    w[b] = bl;
    w[b + 1] = bh;
    w[c] = cl;
    w[c + 1] = ch;
    w[d] = dl;
    w[d + 1] = dh;
  }

  function perm(o) {
    gb(o[0], o[4], o[8], o[12]);
    gb(o[1], o[5], o[9], o[13]);
    gb(o[2], o[6], o[10], o[14]);
    gb(o[3], o[7], o[11], o[15]);
    gb(o[0], o[5], o[10], o[15]);
    gb(o[1], o[6], o[11], o[12]);
    gb(o[2], o[7], o[8], o[13]);
    gb(o[3], o[4], o[9], o[14]);
  }

  const ROWS = [];
  const COLS = [];
  for (let i = 0; i < 8; i++) {
    const row = [];
    const col = [];
    for (let k = 0; k < 16; k++) row.push(2 * (16 * i + k));
    for (let k = 0; k < 8; k++) col.push(2 * (2 * i + 16 * k), 2 * (2 * i + 16 * k + 1));
    ROWS.push(row);
    COLS.push(col);
  }

  const R = new Uint32Array(256);
  const Z = new Uint32Array(256);

  function fill(src, prevOff, refOff, dst, dstOff, withXor, refArr) {
    const ref = refArr || src;
    for (let i = 0; i < 256; i++) R[i] = ref[refOff + i] ^ src[prevOff + i];
    if (withXor) for (let i = 0; i < 256; i++) Z[i] = R[i] ^ dst[dstOff + i];
    else Z.set(R);
    w = R;
    for (let i = 0; i < 8; i++) perm(ROWS[i]);
    for (let i = 0; i < 8; i++) perm(COLS[i]);
    for (let i = 0; i < 256; i++) dst[dstOff + i] = Z[i] ^ R[i];
  }

  function loadBlock(mem, off, bytes) {
    for (let i = 0; i < 256; i++) {
      const j = i * 4;
      mem[off + i] = bytes[j] ^ (bytes[j + 1] << 8) ^ (bytes[j + 2] << 16) ^ (bytes[j + 3] << 24);
    }
  }

  function hash({ password, salt, secret = new Uint8Array(0), ad = new Uint8Array(0), m, t, p = 1, len = 32 }) {
    if (!(p >= 1 && p <= 16 && t >= 1 && m >= 8 * p && len >= 4)) throw new Error("RANGE");
    const h0 = blake2b(
      concat(le32(p), le32(len), le32(m), le32(t), le32(0x13), le32(2),
        le32(password.length), password, le32(salt.length), salt,
        le32(secret.length), secret, le32(ad.length), ad),
      64
    );
    const blocks = 4 * p * Math.floor(m / (4 * p));
    const q = blocks / p;
    const seg = q / 4;
    const mem = new Uint32Array(blocks * 256);

    for (let l = 0; l < p; l++) {
      const b0 = hPrime(concat(h0, le32(0), le32(l)), 1024);
      const b1 = hPrime(concat(h0, le32(1), le32(l)), 1024);
      loadBlock(mem, l * q * 256, b0);
      loadBlock(mem, (l * q + 1) * 256, b1);
      b0.fill(0);
      b1.fill(0);
    }
    h0.fill(0);

    const zero = new Uint32Array(256);
    const input = new Uint32Array(256);
    const addr = new Uint32Array(256);

    const nextAddresses = () => {
      input[12] = input[12] + 1;
      fill(zero, 0, 0, addr, 0, false, input);
      fill(zero, 0, 0, addr, 0, false, addr);
    };

    for (let pass = 0; pass < t; pass++) {
      for (let slice = 0; slice < 4; slice++) {
        for (let lane = 0; lane < p; lane++) {
          const indep = pass === 0 && slice < 2;
          if (indep) {
            input.fill(0);
            input[0] = pass;
            input[2] = lane;
            input[4] = slice;
            input[6] = blocks;
            input[8] = t;
            input[10] = 2;
          }
          let start = 0;
          if (pass === 0 && slice === 0) {
            start = 2;
            if (indep) nextAddresses();
          }
          let cur = lane * q + slice * seg + start;
          let prev = cur % q === 0 ? cur + q - 1 : cur - 1;
          for (let i = start; i < seg; i++, cur++, prev++) {
            if (cur % q === 1) prev = cur - 1;
            let j1, j2;
            if (indep) {
              if (i % 128 === 0) nextAddresses();
              j1 = addr[(i % 128) * 2];
              j2 = addr[(i % 128) * 2 + 1];
            } else {
              j1 = mem[prev * 256];
              j2 = mem[prev * 256 + 1];
            }
            let refLane = j2 % p;
            if (pass === 0 && slice === 0) refLane = lane;
            const same = refLane === lane;
            let area;
            if (pass === 0) {
              if (slice === 0) area = i - 1;
              else area = same ? slice * seg + i - 1 : slice * seg + (i === 0 ? -1 : 0);
            } else {
              area = same ? q - seg + i - 1 : q - seg + (i === 0 ? -1 : 0);
            }
            const x = mulHi(j1, j1);
            const rel = area - 1 - mulHi(area >>> 0, x);
            const startPos = pass !== 0 && slice !== 3 ? (slice + 1) * seg : 0;
            const refIdx = refLane * q + ((startPos + rel) % q);
            fill(mem, prev * 256, refIdx * 256, mem, cur * 256, pass !== 0);
          }
        }
      }
    }

    const c = new Uint32Array(256);
    for (let l = 0; l < p; l++) {
      const off = (l * q + q - 1) * 256;
      for (let i = 0; i < 256; i++) c[i] ^= mem[off + i];
    }
    const cb = new Uint8Array(1024);
    for (let i = 0; i < 256; i++) {
      cb[i * 4] = c[i];
      cb[i * 4 + 1] = c[i] >>> 8;
      cb[i * 4 + 2] = c[i] >>> 16;
      cb[i * 4 + 3] = c[i] >>> 24;
    }
    const out = hPrime(cb, len);
    mem.fill(0);
    c.fill(0);
    cb.fill(0);
    R.fill(0);
    Z.fill(0);
    addr.fill(0);
    return out;
  }

  return { hash, blake2b };
})();
