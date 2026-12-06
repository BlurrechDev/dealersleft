// Builds the Dealers Left logo: the pack with its top card dealt to the left, beside engraved capitals.
// The letters are outlines (logo-glyphs.json), so the logo looks the same wherever it is shown.
//   node design/logo-build.js          writes design/logo.svg, js/logo.js and favicon.svg
//   node design/logo-build.js --try    also writes design/logo-try.html, for looking at it on the felt
'use strict';
const fs = require('fs'), path = require('path');
const G = require('./logo-glyphs.json');

const INK = '#f4f0e3', GOLD = '#e4b85c', CARD = '#fbf7ec', EDGE = '#cfc4a6', BACK = '#8c2f39';
const n2 = (v) => String(+v.toFixed(2));

// ---- the mark ----
const W = 72, H = 100, R = 8;
const back = `<rect x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" rx="${R}" fill="${CARD}"/><rect x="${-W / 2 + 4.5}" y="${-H / 2 + 4.5}" width="${W - 9}" height="${H - 9}" rx="${R - 3.5}" fill="${BACK}"/><path d="M0 ${-H * .2}L${n2(W * .19)} 0 0 ${H * .2} ${n2(-W * .19)} 0z" fill="none" stroke="${GOLD}" stroke-width="3"/>`;
const VIEW = 'scale(1 .6) rotate(-38)';
const PILE = { x: 116, y: 68, n: 9, gap: 3.2 }, DEALT = { x: 60, y: 44, turn: -20 };
function mark() {
  let out = '';
  for (let i = PILE.n - 1; i >= 0; i--) {
    out += `<g transform="translate(${PILE.x} ${n2(PILE.y + i * PILE.gap)}) ${VIEW}">${i ? `<rect x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" rx="${R}" fill="${i % 2 ? EDGE : CARD}"/>` : back}</g>`;
  }
  return out + `<g transform="translate(${DEALT.x} ${DEALT.y}) ${VIEW} rotate(${DEALT.turn})">${back}</g>`;
}
// Where the mark's ink reaches, from the corners of its cards (the rounding only pulls them in).
function markBox() {
  const pts = [];
  const add = (cx, cy, deg) => {
    const a = deg * Math.PI / 180;
    for (const [x, y] of [[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [-W / 2, H / 2]]) pts.push([cx + x * Math.cos(a) - y * Math.sin(a), cy + (x * Math.sin(a) + y * Math.cos(a)) * .6]);
  };
  add(PILE.x, PILE.y, -38); add(PILE.x, PILE.y + (PILE.n - 1) * PILE.gap, -38); add(DEALT.x, DEALT.y, -38 + DEALT.turn);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

// ---- the letters ----
// One path for a word: each glyph moved to its place, `track` extra units between letters.
function word(glyphs, x, y, track) {
  let d = '';
  glyphs.forEach((g, i) => {
    const dx = x + g.x + i * track;
    d += g.d.replace(/([MLQC])([^MLQCZ]*)/g, (m, cmd, nums) => cmd + nums.trim().split(/\s+/).map((v, k) => n2(+v + (k % 2 ? y : dx))).join(' '));
  });
  const last = glyphs[glyphs.length - 1];
  return { d, x0: x + glyphs[0].l, x1: x + last.x + (glyphs.length - 1) * track + last.r };
}

function build(o) {
  o = Object.assign({ x: 196, top: 70, bottom: 124, track: 3, leftTrack: 30, justify: false }, o);
  const dealers = word(G.dealers, o.x, o.top, o.track);
  // LEFT starts on the same ink edge as DEALERS; justified, it is spaced out to end on the same edge too.
  const lx = o.x + G.dealers[0].l - G.left[0].l;
  const natural = word(G.left, lx, o.bottom, 0);
  const lt = o.justify ? (dealers.x1 - natural.x1) / (G.left.length - 1) : o.leftTrack;
  const left = word(G.left, lx, o.bottom, lt);
  const m = markBox(), pad = 3;
  const box = { x: Math.floor(m.x0 - pad), y: Math.floor(Math.min(m.y0, o.top - 31) - pad) };
  box.w = Math.ceil(Math.max(dealers.x1, left.x1) + pad) - box.x;
  box.h = Math.ceil(Math.max(m.y1, o.bottom + 1.2) + pad) - box.y;
  const body = `${mark()}<path fill="${INK}" d="${dealers.d}"/><path fill="${GOLD}" d="${left.d}"/>`;
  return { box, body, svg: (attrs) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.x} ${box.y} ${box.w} ${box.h}"${attrs || ''}>${body}</svg>` };
}

// ---- the favicon: the mark alone on the felt, drawn bolder so it survives at 16 pixels ----
// Fewer, thicker cards in the pack, the dealt card pulled in so the two fill a square, a heavier diamond.
function favicon(o) {
  o = Object.assign({ n: 4, gap: 7, dx: -50, dy: -22, turn: -20, fill: 57, border: 6, diamond: 5, bg: '#0f4a36' }, o);
  const card = `<rect x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" rx="${R + 2}" fill="${CARD}"/><rect x="${-W / 2 + o.border}" y="${-H / 2 + o.border}" width="${W - 2 * o.border}" height="${H - 2 * o.border}" rx="${R - 2}" fill="${BACK}"/>${o.diamond ? `<path d="M0 ${-H * .2}L${n2(W * .19)} 0 0 ${H * .2} ${n2(-W * .19)} 0z" fill="none" stroke="${GOLD}" stroke-width="${o.diamond}"/>` : ''}`;
  const pts = [];
  const add = (cx, cy, deg) => { const a = deg * Math.PI / 180; for (const [x, y] of [[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [-W / 2, H / 2]]) pts.push([cx + x * Math.cos(a) - y * Math.sin(a), cy + (x * Math.sin(a) + y * Math.cos(a)) * .6]); };
  add(0, 0, -38); add(0, (o.n - 1) * o.gap, -38); add(o.dx, o.dy, -38 + o.turn);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), k = o.fill / Math.max(w, h);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  let cards = '';
  for (let i = o.n - 1; i >= 0; i--) cards += `<g transform="translate(0 ${n2(i * o.gap)}) ${VIEW}">${i ? `<rect x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" rx="${R + 2}" fill="${i % 2 ? EDGE : CARD}"/>` : card}</g>`;
  cards += `<g transform="translate(${o.dx} ${o.dy}) ${VIEW} rotate(${o.turn})">${card}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${o.bg}"/><g transform="translate(32 32) scale(${n2(k)}) translate(${n2(-cx)} ${n2(-cy)})">${cards}</g></svg>`;
}

module.exports = { build, favicon };
if (require.main === module) {
  const logo = build(JSON.parse(process.env.LOGO || '{}'));
  fs.writeFileSync(path.join(__dirname, 'logo.svg'), logo.svg(' role="img" aria-label="Dealers Left"') + '\n');
  fs.writeFileSync(path.join(__dirname, '..', 'js', 'logo.js'), `// The Dealers Left logo, drawn inline so it is there with the first paint. Built by design/logo-build.js: change it there.
(function (root) {
  'use strict';
  (root.CT = root.CT || {}).logo = { width: ${logo.box.w}, height: ${logo.box.h}, svg: '${logo.svg(' role="img" aria-label="Dealers Left"')}' };
})(typeof self !== 'undefined' ? self : this);
`);
  console.log('logo', logo.box, fs.statSync(path.join(__dirname, 'logo.svg')).size, 'bytes');
  fs.writeFileSync(path.join(__dirname, '..', 'favicon.svg'), favicon(JSON.parse(process.env.FAVICON || '{}')) + '\n');
  if (process.argv.includes('--try')) {
    const tries = [['As Chosen', {}], ['Left Spaced to the Full Width', { justify: true }]];
    const cell = (name, l) => `<div class="opt"><h2>${name}</h2><div class="big">${l.svg(' style="height:130px"')}</div><div class="small"><div class="bar">${l.svg(' style="height:52px"')}</div><div class="bar">${l.svg(' style="height:28px"')}</div><div class="bar light">${l.svg(' style="height:52px"')}</div></div></div>`;
    fs.writeFileSync(path.join(__dirname, 'logo-try.html'), `<!doctype html><meta charset="utf-8"><style>
body { margin: 0; padding: 24px; background: #071c15; color: #f4f0e3; font: 15px system-ui; width: 1344px; box-sizing: border-box; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; } .opt { border: 1px solid rgba(255,255,255,.14); border-radius: 16px; background: #0a2a20; }
h2 { font: 700 13px system-ui; letter-spacing: .08em; text-transform: uppercase; color: #e4b85c; margin: 0; padding: 12px 16px 0; }
.big { margin: 10px 16px 0; border-radius: 12px; padding: 26px 20px; background: radial-gradient(ellipse at 50% 40%, #1b6b53, #0c3b2c 85%); display: flex; justify-content: center; }
.small { display: flex; align-items: center; gap: 20px; padding: 14px 20px 16px; } .bar { background: #0a2119; border: 1px solid rgba(255,255,255,.1); border-radius: 10px; padding: 8px 14px; display: flex; } .light { background: #fbf7ec; }
svg { display: block; }</style><div class="grid">${tries.map(([n, o]) => cell(n, build(o))).join('')}</div>`);
  }
}
