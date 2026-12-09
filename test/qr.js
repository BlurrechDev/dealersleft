// The lobby's QR code (js/qr.js), without a browser or a phone.
//
// First against another encoder: the codes below were made by Core Image's QR generator on a Mac
// (CIQRCodeGenerator, December 2026), for text it also writes as bytes, at the mask it chose; ours,
// told the same mask, must be the same module for module. They cover versions 1 to 10 at both
// levels: one block and several, two sizes of block, the version information from 7, a longer
// count of bytes at 10, and text that is not plain ASCII. (Core Image writes a link's digits and
// capitals in modes of their own, so a link itself cannot be compared this way.)
// Then read back by a reader written here, which finds its own way round the code (the format
// information, the patterns, the zigzag, the blocks, the error correction) and must get the text
// again: links of every kind a table has, odd lengths up to the most a code here holds, every mask.
// Run: node test/qr.js
'use strict';
const assert = require('assert');
const crypto = require('crypto');
const QR = require('../js/qr.js');

const rowsText = (m) => m.rows.map((r) => r.map((d) => (d ? '1' : '0')).join('')).join('\n');
const hash = (m) => crypto.createHash('sha256').update(rowsText(m)).digest('hex').slice(0, 32);

// ---------- the same as Core Image's ----------

const ABC = 'abcdefghijklmnopqrstuvwxyz' + 'thequickbrownfoxjumpsoverthelazydog' + 'packmyboxwithfivedozenliquorjugs';
const LONG = ABC + ABC + 'abcdefghijklmnop';
const SAME = [
  // [level, text, Core Image's mask, version, the first half of the SHA-256 of its rows as 0s and 1s]
  ['M', LONG.slice(0, 5), 4, 1, '7d5baa396cb289c3187ff59fa88e0d9e'],
  ['M', 'Café ♠ ünïcode', 2, 2, '7cf8fa24f13ff5330aea0673ac7143e4'],
  ['M', LONG.slice(0, 42), 2, 3, '1b2a9427b93cf925d400ea066aeb9d77'],
  ['M', LONG.slice(0, 62), 2, 4, '90acb9c466b34277ee6050f62d3cae46'],
  ['M', LONG.slice(0, 134), 6, 8, '1a3329875dde69333f273603e7616b97'],
  ['M', LONG.slice(0, 180), 2, 9, '4cdb69a12a0d3bf662da755af5f9400b'],
  ['M', LONG, 2, 10, '2c3563e848f2b526ecdf400c55d46749'],
  ['M', 'q'.repeat(213), 1, 10, '86d0337bea63245bc07d41bda87bf2cb'],
  ['L', LONG.slice(0, 20), 2, 2, 'e0e3311b7ecb0ea3c0ed9f36ac57b842'],
  ['L', LONG.slice(0, 106), 2, 5, 'c7fcdc065eaf75807c487f0209b6eef2'],
  ['L', LONG.slice(0, 152), 2, 7, '501da038c046dca58be93004d2bb702d'],
  ['L', LONG.slice(0, 154), 2, 7, '1053402531331603223c9ba4edd10839'],
  ['L', LONG, 2, 9, '6f907914979609957766813db735fe1e'],
  ['L', 'q'.repeat(271), 1, 10, 'baef6ef3cac48794294587168298eb31'],
];
for (const [ecc, text, mask, version, want] of SAME) {
  const m = QR.matrix(text, { ecc, mask });
  assert.strictEqual(m.version, version, `${ecc} ${text.length} bytes: version ${version}`);
  assert.strictEqual(m.size, 17 + 4 * version);
  assert.strictEqual(hash(m), want, `${ecc} ${text.length} bytes, mask ${mask}: the same as Core Image's code`);
}
assert.throws(() => QR.matrix('q'.repeat(214)), /Too long/, 'more than version 10 holds at M is refused');
assert.strictEqual(QR.matrix('q'.repeat(214), { ecc: 'L' }).version, 9, 'L holds more');

// ---------- read back ----------

// A reader of its own: nothing below comes from js/qr.js but the table of blocks (which the codes
// above check) and the code being read.
const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const gmul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
// A block reads true when its polynomial is nought at each root the error correction was made with.
const clean = (block, ecLen) => { for (let r = 0; r < ecLen; r++) { let s = 0; for (const c of block) s = gmul(s, EXP[r]) ^ c; if (s) return false; } return true; };
// The smaller squares' rows and columns, by the standard's rule rather than its table.
function alignAt(v) {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2, size = 17 + 4 * v, step = Math.ceil((size - 13) / (2 * n - 2)) * 2, out = [6];
  for (let p = size - 7; out.length < n; p -= step) out.splice(1, 0, p);
  return out;
}
function bch(data, poly, bits) { let r = data << bits; for (let i = 30; i >= bits; i--) if ((r >>> i) & 1) r ^= poly << (i - bits); return (data << bits) | r; }

function read(rows) {
  const size = rows.length, v = (size - 17) / 4;
  assert(Number.isInteger(v) && v >= 1 && v <= 10, 'a size of code a version has');
  const dark = (x, y) => rows[y][x];
  // The corner squares: seven by seven, dark, light, three dark, light, dark, with light round them.
  for (const [ox, oy] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
    for (let y = -1; y <= 7; y++) for (let x = -1; x <= 7; x++) {
      const X = ox + x, Y = oy + y;
      if (X < 0 || Y < 0 || X >= size || Y >= size) continue;
      const d = Math.max(Math.abs(x - 3), Math.abs(y - 3));
      assert.strictEqual(dark(X, Y), d <= 1 || d === 3, 'a corner square where it should be');
    }
  }
  for (let i = 8; i < size - 8; i++) assert(dark(i, 6) === (i % 2 === 0) && dark(6, i) === (i % 2 === 0), 'the timing lines');
  assert(dark(8, size - 8), 'the dark module');
  // The format information, both copies, one of the 32 there can be.
  const first = [], second = [];
  for (let i = 0; i <= 5; i++) first.push([8, i]);
  first.push([8, 7], [8, 8], [7, 8]);
  for (let i = 9; i < 15; i++) first.push([14 - i, 8]);
  for (let i = 0; i < 8; i++) second.push([size - 1 - i, 8]);
  for (let i = 8; i < 15; i++) second.push([8, size - 15 + i]);
  const word = (at) => at.reduce((n, [x, y], i) => n | ((dark(x, y) ? 1 : 0) << i), 0);
  const fmt = word(first);
  assert.strictEqual(word(second), fmt, 'both copies of the format information agree');
  const raw = fmt ^ 0x5412, info = raw >>> 10;
  assert.strictEqual(bch(info, 0x537, 10), raw, 'the format information checks');
  const ecc = { 1: 'L', 0: 'M' }[info >>> 3], mask = info & 7;
  assert(ecc, 'level L or M');
  // From version 7, the version information, both copies.
  const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
  const fix = (x0, y0, w, ht) => { for (let y = y0; y < y0 + ht; y++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && y >= 0 && x < size && y < size) fixed[y][x] = true; };
  fix(0, 0, 9, 9); fix(size - 8, 0, 8, 9); fix(0, size - 8, 9, 8);
  fix(0, 6, size, 1); fix(6, 0, 1, size);
  const at = alignAt(v);
  for (const cy of at) for (const cx of at) if (!((cx < 9 || cx > size - 9) && cy < 9) && !(cx < 9 && cy > size - 9)) fix(cx - 2, cy - 2, 5, 5); // (not over a corner square)
  if (v >= 7) {
    let a = 0, b = 0;
    for (let i = 0; i < 18; i++) { a |= (dark(size - 11 + (i % 3), Math.floor(i / 3)) ? 1 : 0) << i; b |= (dark(Math.floor(i / 3), size - 11 + (i % 3)) ? 1 : 0) << i; }
    assert.strictEqual(a, b, 'both copies of the version information agree');
    assert.strictEqual(a, bch(v, 0x1f25, 12), 'the version information says the version');
    fix(size - 11, 0, 3, 6); fix(0, size - 11, 6, 3);
  }
  // The bits, unmasked, up and down the columns in pairs from the bottom right.
  const flip = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0][mask];
  const bits = [];
  for (let right = size - 1, col = 0; right >= 1; right -= 2, col++) {
    if (right === 6) right = 5;
    for (let k = 0; k < size; k++) {
      const y = col % 2 === 0 ? size - 1 - k : k;
      for (const x of [right, right - 1]) if (!fixed[y][x]) bits.push(dark(x, y) !== flip(x, y) ? 1 : 0);
    }
  }
  const words = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) words.push(bits.slice(i, i + 8).reduce((n, b) => n * 2 + b, 0));
  // Into blocks again, each checked, the data taken from each in turn.
  const [ecLen, ...groups] = QR.BLOCKS[ecc][v - 1], sizes = [];
  for (const [count, n] of groups) for (let k = 0; k < count; k++) sizes.push(n);
  assert.strictEqual(words.length, sizes.reduce((a, b) => a + b, 0) + sizes.length * ecLen, 'as many codewords as the version holds');
  const blocks = sizes.map(() => []);
  let w = 0;
  for (let i = 0; i < Math.max(...sizes); i++) sizes.forEach((n, b) => { if (i < n) blocks[b].push(words[w++]); });
  for (let i = 0; i < ecLen; i++) blocks.forEach((b) => b.push(words[w++]));
  blocks.forEach((b) => assert(clean(b, ecLen), 'every block passes its error correction'));
  const data = [].concat(...blocks.map((b, i) => b.slice(0, sizes[i])));
  // Byte mode: 0100, the count, the bytes, and nothing more but the terminator and padding.
  const dbits = [].concat(...data.map((d) => [7, 6, 5, 4, 3, 2, 1, 0].map((i) => (d >>> i) & 1)));
  let p = 0;
  const take = (n) => { let x = 0; for (let i = 0; i < n; i++) x = x * 2 + dbits[p++]; return x; };
  assert.strictEqual(take(4), 4, 'byte mode');
  const count = take(v < 10 ? 8 : 16), bytes = [];
  for (let i = 0; i < count; i++) bytes.push(take(8));
  assert(dbits.slice(p, p + 4).every((b) => b === 0), 'the terminator');
  return { text: new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes)), ecc, mask, version: v };
}

// Every code above, as made, reads back.
for (const [ecc, text, mask] of SAME) assert.strictEqual(read(QR.matrix(text, { ecc, mask }).rows).text, text);

// Links of every kind: the public site, a home network's address with a port, a numbered address
// that is not IPv4, codes of four to eight letters; and the smallest version that holds them.
const LINKS = ['https://dealersleft.com/?t=ABCDEF', 'https://www.dealersleft.com/?t=QWERTY', 'http://192.168.100.200:8398/?t=ZZZZZZ',
  'http://10.0.0.5/?t=ABCD', 'http://[fe80::1c2b:3aff:fe4d:5e6f]:8377/?t=ABCDEFGH', 'http://my-mac.local:8377/?t=PLAYME'];
for (const link of LINKS) {
  for (const ecc of ['M', 'L']) {
    const m = QR.matrix(link, { ecc }), got = read(m.rows);
    assert.deepStrictEqual([got.text, got.ecc, got.mask], [link, ecc, m.mask], `${link} at ${ecc} reads back`);
    const room = QR.BLOCKS[ecc][m.version - 2];
    if (room) assert(room.slice(1).reduce((n, [c, s]) => n + c * s, 0) < link.length + 2, `${link}: no smaller version would hold it`);
  }
}
assert(QR.matrix(LINKS[0]).version <= 3, 'the site’s own link is a small code, easy to read from across a room');

// Odd lengths up to the most there is room for, and every mask, made from a seeded run of characters
// of one, two, three and four bytes.
let seed = 7;
const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
const CHARS = ['a', 'Z', '0', '/', '?', ' ', 'é', 'ß', '♠', '€', '😀'];
for (let k = 0; k < 120; k++) {
  const ecc = k % 2 ? 'L' : 'M', most = ecc === 'M' ? 213 : 271;
  let text = '';
  const want = k < 8 ? [0, 1, 2, 16, 17, 106, most - 1, most][k] : rnd(most + 1);
  while (new TextEncoder().encode(text).length < want) {
    const c = CHARS[rnd(CHARS.length)];
    if (new TextEncoder().encode(text + c).length > want) break;
    text += c;
  }
  const mask = k % 9 === 8 ? undefined : k % 8, m = QR.matrix(text, { ecc, mask });
  assert.strictEqual(read(m.rows).text, text, `${JSON.stringify(text.slice(0, 20))}… (${want} bytes, ${ecc}, mask ${mask}) reads back`);
}

// The drawing: every dark module inside exactly one of the path's rectangles, and nothing else.
{
  const m = QR.matrix(LINKS[2]), d = QR.path(m, 4), seen = new Set();
  for (const [, x, y, n] of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) for (let i = 0; i < Number(n); i++) {
    const key = `${Number(x) + i - 4},${Number(y) - 4}`;
    assert(!seen.has(key), 'no module drawn twice'); seen.add(key);
    assert(m.rows[Number(y) - 4][Number(x) + i - 4], 'only dark modules drawn');
  }
  assert.strictEqual(seen.size, m.rows.flat().filter(Boolean).length, 'every dark module drawn');
  assert.strictEqual(d.replace(/M\d+ \d+h\d+v1h-\d+z/g, ''), '', 'the path is rectangles and nothing else');
}

console.log('qr ok');
