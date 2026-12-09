// A QR code of a table's link, for friends in the same room to point a phone at (the lobby, in
// js/app.js). A small encoder of our own, as the site takes nothing from elsewhere: the text as bytes
// (UTF-8), error correction M (about 15 in 100 of the code can be lost or smudged and it still reads)
// or L, and versions 1 to 10, which hold up to 213 bytes at M. A table's link is 30 to 45 or so.
// Checked against another encoder's codes, and read back, in test/qr.js.
// matrix(text, { ecc: 'M' | 'L', mask }) gives { version, size, mask, ecc, rows }, rows[y][x] true
// for a dark module, without the quiet margin round it (four modules, which whoever draws it adds).
// The mask is the one that scores best by the standard's penalties, unless one is asked for (0 to 7).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.CT = root.CT || {}).qr = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // For each version 1 to 10 and level: error-correction codewords in each block, then the blocks as
  // [how many, data codewords in each]. (ISO/IEC 18004, table 9.)
  const BLOCKS = {
    L: [[7, [1, 19]], [10, [1, 34]], [15, [1, 55]], [20, [1, 80]], [26, [1, 108]], [18, [2, 68]], [20, [2, 78]], [24, [2, 97]], [30, [2, 116]], [18, [2, 68], [2, 69]]],
    M: [[10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]], [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]]],
  };
  // Where the smaller squares sit, from version 2 (the same rows and columns).
  const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const LEVEL = { L: 1, M: 0 }; // the level's two bits in the format information

  // Arithmetic in GF(256), modulo x^8 + x^4 + x^3 + x^2 + 1, for the error correction.
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

  // The generator polynomial of the given degree, highest power first, its leading 1 left off.
  function generator(degree) {
    let g = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(g.length + 1).fill(0);
      for (let j = 0; j < g.length; j++) { next[j] ^= g[j]; next[j + 1] ^= mul(g[j], EXP[i]); }
      g = next;
    }
    return g.slice(1);
  }
  // The error-correction codewords for one block of data: the remainder on dividing by the generator.
  function correction(data, degree) {
    const g = generator(degree), out = new Array(degree).fill(0);
    for (const b of data) {
      const f = b ^ out.shift();
      out.push(0);
      for (let i = 0; i < degree; i++) out[i] ^= mul(g[i], f);
    }
    return out;
  }

  const utf8 = (text) => Array.from(new TextEncoder().encode(String(text)));
  // How many data codewords a version holds at a level.
  const capacity = (ecc, v) => BLOCKS[ecc][v - 1].slice(1).reduce((n, [count, size]) => n + count * size, 0);

  // The codewords to place: the data (byte mode) cut into blocks, each with its error correction,
  // then interleaved as the standard has it.
  function codewords(bytes, ecc, v) {
    const bits = [], put = (value, length) => { for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
    put(4, 4); // byte mode
    put(bytes.length, v < 10 ? 8 : 16);
    for (const b of bytes) put(b, 8);
    const room = capacity(ecc, v) * 8;
    put(0, Math.min(4, room - bits.length)); // the terminator, where it fits
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((n, b) => n * 2 + b, 0));
    for (let pad = 0xec; data.length < room / 8; pad ^= 0xec ^ 0x11) data.push(pad);
    const [degree, ...groups] = BLOCKS[ecc][v - 1], blocks = [];
    let at = 0;
    for (const [count, size] of groups) for (let k = 0; k < count; k++) { blocks.push(data.slice(at, at + size)); at += size; }
    const checks = blocks.map((b) => correction(b, degree)), out = [];
    for (let i = 0; i < Math.max(...blocks.map((b) => b.length)); i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
    for (let i = 0; i < degree; i++) for (const c of checks) out.push(c[i]);
    return out;
  }

  // The fifteen bits of format information (level and mask, with their BCH check) and, from version
  // 7, the eighteen of version information.
  function formatBits(ecc, mask) {
    const data = (LEVEL[ecc] << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
  }
  function versionBits(v) {
    let rem = v;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    return (v << 12) | rem;
  }

  const MASKS = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ];

  // The squares, lines and information every code of a version has, with the data not yet in.
  // fixed[y][x] is true where the data may not go.
  function frame(v) {
    const size = 17 + 4 * v;
    const rows = Array.from({ length: size }, () => new Array(size).fill(false));
    const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (x, y, dark) => { if (x >= 0 && y >= 0 && x < size && y < size) { rows[y][x] = dark; fixed[y][x] = true; } };
    // The three corner squares, each with its light border.
    for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, d !== 2 && d !== 4);
      }
    }
    // The timing lines between them.
    for (let i = 8; i < size - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
    // The smaller squares, except where they would lie on a corner square.
    const at = ALIGN[v - 1];
    for (const cy of at) for (const cx of at) {
      if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    // Room for the format information (written once the mask is chosen), and the dark module.
    for (let i = 0; i < 9; i++) { set(8, i, false); set(i, 8, false); }
    for (let i = 0; i < 8; i++) { set(size - 1 - i, 8, false); set(8, size - 1 - i, false); }
    set(8, size - 8, true);
    // The version, twice, from version 7.
    if (v >= 7) {
      const bits = versionBits(v);
      for (let i = 0; i < 18; i++) {
        const dark = ((bits >>> i) & 1) === 1, a = size - 11 + (i % 3), b = Math.floor(i / 3);
        set(a, b, dark); set(b, a, dark);
      }
    }
    // The timing lines again: the corner squares' borders above were drawn over their ends.
    for (let i = 8; i < size - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
    return { size, rows, fixed };
  }

  function writeFormat(rows, size, bits) {
    const bit = (i) => ((bits >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) rows[i][8] = bit(i);
    rows[7][8] = bit(6); rows[8][8] = bit(7); rows[8][7] = bit(8);
    for (let i = 9; i < 15; i++) rows[8][14 - i] = bit(i);
    for (let i = 0; i < 8; i++) rows[8][size - 1 - i] = bit(i);
    for (let i = 8; i < 15; i++) rows[size - 15 + i][8] = bit(i);
    rows[size - 8][8] = true;
  }

  // The data's bits laid in two-module columns from the bottom right, up then down, round what is fixed.
  function place(rows, fixed, size, words) {
    let i = 0;
    const total = words.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5; // (the timing line's column is skipped)
      const up = ((right + 1) & 2) === 0;
      for (let k = 0; k < size; k++) {
        const y = up ? size - 1 - k : k;
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          if (fixed[y][x]) continue;
          rows[y][x] = i < total && ((words[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
          i++;
        }
      }
    }
  }

  // The standard's four penalties for a finished code: long runs of one colour, two-by-two blocks,
  // stretches that look like a corner square, and too much or too little dark.
  function penalty(rows, size) {
    let score = 0, dark = 0;
    const line = (get) => {
      let run = 0, last = null, bits = 0;
      for (let i = 0; i < size; i++) {
        const c = get(i);
        if (c === last) { run++; if (run === 5) score += 3; else if (run > 5) score++; } else { last = c; run = 1; }
        bits = ((bits << 1) | (c ? 1 : 0)) & 0x7ff;
        if (i >= 10 && (bits === 0x5d0 || bits === 0x05d)) score += 40; // 1011101 with four light on one side
      }
    };
    for (let y = 0; y < size; y++) line((x) => rows[y][x]);
    for (let x = 0; x < size; x++) line((y) => rows[y][x]);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (rows[y][x]) dark++;
      if (x < size - 1 && y < size - 1) { const c = rows[y][x]; if (rows[y][x + 1] === c && rows[y + 1][x] === c && rows[y + 1][x + 1] === c) score += 3; }
    }
    return score + 10 * Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size));
  }

  function matrix(text, opts) {
    const o = opts || {}, ecc = o.ecc === 'L' ? 'L' : 'M', bytes = utf8(text);
    let v = 1;
    while (v <= 10 && capacity(ecc, v) * 8 < 4 + (v < 10 ? 8 : 16) + bytes.length * 8) v++;
    if (v > 10) throw new Error('Too long for a QR code here');
    const words = codewords(bytes, ecc, v), { size, rows, fixed } = frame(v);
    place(rows, fixed, size, words);
    const masked = (m) => {
      const r = rows.map((row, y) => row.map((dark, x) => (fixed[y][x] ? dark : dark !== MASKS[m](x, y))));
      writeFormat(r, size, formatBits(ecc, m));
      return r;
    };
    let mask = o.mask, best = null;
    if (mask == null) {
      for (let m = 0; m < 8; m++) { const r = masked(m), p = penalty(r, size); if (!best || p < best.p) best = { m, r, p }; }
      mask = best.m;
    }
    return { version: v, size, mask, ecc, rows: best ? best.r : masked(mask) };
  }

  // The dark modules as one SVG path, a rectangle for each run along a row, offset by the margin.
  function path(m, margin) {
    const q = margin == null ? 4 : margin, parts = [];
    m.rows.forEach((row, y) => {
      for (let x = 0; x < m.size; x++) {
        if (!row[x]) continue;
        let n = 1;
        while (x + n < m.size && row[x + n]) n++;
        parts.push(`M${x + q} ${y + q}h${n}v1h${-n}z`);
        x += n - 1;
      }
    });
    return parts.join('');
  }

  return { matrix, path, BLOCKS, formatBits, correction, MASKS };
});
