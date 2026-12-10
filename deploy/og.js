#!/usr/bin/env node
// The link-preview pictures, 1200 x 630: for each game's page and each way of playing one, og/<path>.png,
// one for /tripoley, /british-hearts and the rest, with the game's name, its line and its cards; and the
// site's own, og.png, for the game list and every other page, with the logo and every game's name.
//
// Run it from anywhere with `node deploy/og.js` after changing a game's name, blurb or cards in
// engine/guide.js (or adding a game or a way of playing one), and commit what it writes:
// deploy/og/<path>.svg (the drawing) and og/<path>.png (the picture), and deploy/og.svg and og.png.
// `node deploy/og.js gin-rummy` draws only that page's; `node deploy/og.js og` only the site's. It needs no npm packages, only
// Node 22 or later and Google Chrome, which it runs headless with a throwaway profile to draw each SVG
// with the machine's own fonts (Georgia, as og.svg uses), then reduces each picture to 144 colours
// itself, as pngquant did for og.png. CHROME=/path/to/chrome overrides where Chrome is looked for.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const guide = require(path.join(ROOT, 'engine', 'guide.js'));
const W = 1200, H = 630;
// Colours in each picture: 144 keeps the felt free of visible bands at about 80 KB at most; 256 adds 30 KB.
const COLOURS = 144;

// The cards for a way of playing that has none of its own in the guide.
const VARIANT_CARDS = {
  'british-hearts': ['QS'], // Black Maria herself
  'omnibus-hearts': ['JD', 'QS'],
  'spot-hearts': ['KH', 'AH', 'QS'], // the costliest cards at face value: 13, 14 and 25
  'singapore-bridge': ['AC', 'AD', 'AH', 'AS'], // the four suits, lowest to highest bid
  'solitaire-race': ['KH', 'QS', 'JD', 'TC'],
  'daily-solitaire': ['KD', 'QC', 'JH', 'TS'],
  'daily-pyramid': ['6S', '7H', 'KC'], // a pair making 13, and a King on its own
  'daily-tripeaks': ['5C', '6D', '7S', '6H'], // a run up and back down
  'daily-freecell': ['KH', 'QC', 'JD', 'TS'],
  'daily-spider': ['4S', '3S', '2S', 'AS'], // the end of a run in spades, the one suit, about to leave
  'daily-scatter': ['QH', '2S', '8D', '5C', 'KD', 'AS', '9C'],
  'daily-flutter': ['AS', 'AH', 'AC', 'AD'], // the four Aces, the first cards of every suit, landed on top
  'pot-limit-omaha': ['AS', 'AH', 'KS', 'KH'], // four hole cards
  '5-card-omaha': ['AS', 'AH', 'KS', 'KH', 'QD'], // five hole cards
  '6-card-omaha': ['AS', 'AH', 'KS', 'KH', 'QD', 'JD'], // six
  'short-deck-poker': ['AS', '6S'],
  'omaha-hi-lo': ['AS', '2H', '3D', 'KS'], // the nut low and a high hand in one
  'pineapple-poker': ['AS', 'KH', '7C'], // three hole cards, the third to go
  'crazy-pineapple': ['QH', 'JH', 'AC'],
  'five-card-draw': ['JS', 'JH', '7D', '7C', 'AS'], // two pair, drawing one
  'seven-card-stud': ['--', '--', 'KS', 'KH', '9C', '9S', '--'], // as dealt: two down, four up (two pair showing), one down
  'razz': ['5D', '4C', '3H', '2S', 'AD'], // the wheel, the best low
  'rummoli': ['AD', 'KD'], // the board's pair that pays only together
  'oklahoma-gin': ['7S'], // an upcard that sets the knock at 7, and a spade, so the hand counts double
  'liverpool-rummy': ['9H', '9S', '9D', '5C', '6C', '7C', '8C'], // the second deal's contract: a set and a run
  'shanghai-rummy': ['XX', 'QS', 'KS', 'AS'], // the ace high only, and one Joker to a meld (here for the Jack)
};
// The pages whose cards are thrown about rather than fanned.
const SCATTER = new Set(['52-pickup', 'daily-scatter']);

// Pages named on the command line (`node deploy/og.js gin-rummy`) are drawn alone; with none, every page.
const only = process.argv.slice(2);
const site = !only.length || only.includes('og');
const pages = [...guide.GAMES, ...guide.VARIANTS].filter((g) => !only.length || only.includes(g.path)).map((g) => ({
  path: g.path, name: g.name, blurb: g.blurb, alone: g.players[1] === 1, // alone: a daily game, for one against the clock
  cards: g.cards || VARIANT_CARDS[g.path] || guide.byId(g.id).cards,
}));

// ---------- drawing ----------

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const r1 = (n) => Math.round(n * 10) / 10;
const SUIT = { S: '♠', H: '♥', D: '♦', C: '♣' };
const RED = '#c5222b', BLACK = '#171b20', JOKER = '#6a3fb5';
const DOWN = '--'; // a face-down card, as in engine/cards.js
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, 'Helvetica Neue', Arial, sans-serif";

// One card face up, as css/style.css draws .card: cream face, the rank over its suit at the top left,
// a big pip at the bottom right. w is its width; it is 1.4 times as tall. A face-down card ('--') is
// drawn as .card.back: red, hatched both ways, inside a cream border.
function card(code, x, y, rot, w) {
  const h = w * 1.4, l = -w / 2, t = -h / 2;
  if (code === DOWN) {
    const b = w * 0.06, inner = `x="${r1(l + b)}" y="${r1(t + b)}" width="${r1(w - 2 * b)}" height="${r1(h - 2 * b)}" rx="${r1(w * 0.04)}"`;
    return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)})">`
      + `<rect x="${r1(l)}" y="${r1(t)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(w * 0.09)}" fill="#f6f0df" stroke="#000" stroke-opacity=".25"/>`
      + `<rect ${inner} fill="#8c2f39"/><rect ${inner} fill="url(#hatch)"/></g>`;
  }
  const out = [`<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)})">`,
    `<rect x="${r1(l)}" y="${r1(t)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(w * 0.09)}" fill="url(#face)" stroke="#000" stroke-opacity=".25"/>`];
  const ix = r1(l + w * 0.2), rankY = r1(t + h * 0.04 + w * 0.28);
  if (code === 'XX') { // a Joker, purple as on the table
    out.push(`<g fill="${JOKER}" text-anchor="middle"><text x="${ix}" y="${rankY}" font-size="${r1(w * 0.3)}">★</text>`,
      // JOKER spelt down the corner under the star, as on a real one, where a fan leaves it showing.
      ...[...'JOKER'].map((ch, i) => `<text x="${ix}" y="${r1(rankY + w * (0.25 + i * 0.15))}" font-size="${r1(w * 0.15)}">${ch}</text>`),
      `<text x="${r1(w / 2 - w * 0.3)}" y="${r1(h / 2 - h * 0.05)}" font-size="${r1(w * 0.42)}">★</text></g>`);
  } else {
    const rank = code[0] === 'T' ? '10' : code[0], suit = SUIT[code[1]];
    out.push(`<g fill="${'HD'.includes(code[1]) ? RED : BLACK}">`,
      `<text x="${ix}" y="${rankY}" font-size="${r1(w * 0.31)}" text-anchor="middle"${rank === '10' ? ` letter-spacing="${r1(-w * 0.03)}"` : ''}>${rank}</text>`,
      `<text x="${ix}" y="${r1(rankY + w * 0.28)}" font-size="${r1(w * 0.27)}" text-anchor="middle">${suit}</text>`,
      `<text x="${r1(w / 2 - w * 0.07)}" y="${r1(h / 2 - h * 0.08)}" font-size="${r1(w * 0.6)}" text-anchor="end">${suit}</text></g>`);
  }
  out.push('</g>');
  return out.join('');
}

// The cards across the middle of the top half: a fan, or for 52 Pickup a scatter.
function spread(p) {
  const n = p.cards.length;
  if (SCATTER.has(p.path)) {
    const at = [[-235, 250, -28], [-150, 215, 14], [-60, 262, -8], [35, 222, 31], [118, 270, -19], [205, 230, 9], [262, 268, 38]];
    return p.cards.map((c, i) => card(c, W / 2 + at[i % at.length][0], at[i % at.length][1], at[i % at.length][2], 118)).join('');
  }
  const w = n <= 2 ? 150 : n <= 4 ? 140 : 122;
  const dx = n <= 2 ? 92 : n <= 4 ? 84 : 66, step = n <= 1 ? 0 : n === 2 ? 14 : Math.min(9, 36 / (n - 1));
  return p.cards.map((c, i) => {
    const k = i - (n - 1) / 2;
    return card(c, W / 2 + k * dx, 250 + k * k * (n <= 4 ? 7 : 3.2), k * step, w);
  }).join('');
}

// The logo, as js/logo.js draws it on the page (the letters are outlines, so no font is needed), placed
// at x, y and w wide.
const LOGO_SVG = require(path.join(ROOT, 'js', 'logo.js')).CT.logo;
const logo = (x, y, w) => LOGO_SVG.svg.replace(/^<svg [^>]*?(viewBox="[^"]*")[^>]*>/, (all, box) => `<svg x="${x}" y="${y}" width="${w}" height="${Math.round(w * LOGO_SVG.height / LOGO_SVG.width)}" ${box}>`);

// The felt, the cards' faces and the shadows, the same in every picture.
const DEFS = `<defs>
    <radialGradient id="felt" cx="50%" cy="42%" r="75%">
      <stop offset="0" stop-color="#1c6e55"/><stop offset=".55" stop-color="#0f4a36"/><stop offset="1" stop-color="#072419"/>
    </radialGradient>
    <linearGradient id="face" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf7"/><stop offset="1" stop-color="#f1ead8"/></linearGradient>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#000" flood-opacity=".45"/></filter>
    <filter id="tsh" x="-10%" y="-30%" width="120%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#000" flood-opacity=".35"/></filter>
  </defs>`;

// The hatching of a card's back, only in a picture that has one face down.
const HATCH = `
  <defs><pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M-2.5 2.5l5-5M0 10 10 0M7.5 12.5l5-5M7.5-2.5l5 5M0 0l10 10M-2.5 7.5l5 5" stroke="#fff" stroke-opacity=".13" stroke-width="2.8"/></pattern></defs>`;

// size: { name, blurb } font sizes, fitted to the width beforehand.
function svg(p, size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <!-- Written by deploy/og.js from engine/guide.js: run it again rather than editing this. -->
  ${DEFS}${p.cards.includes(DOWN) ? HATCH : ''}
  <rect width="${W}" height="${H}" fill="url(#felt)"/>
  ${logo(44, 30, 330)}
  <g font-family="${SERIF}" font-weight="700" filter="url(#sh)">${spread(p)}</g>
  <text x="${W / 2}" y="462" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="${size.name}" fill="#f4f0e3" filter="url(#tsh)">${esc(p.name)}</text>
  <text x="${W / 2}" y="528" text-anchor="middle" font-family="${SERIF}" font-size="${size.blurb}" fill="#e4b85c">${esc(p.blurb)}</text>
  <text x="${W / 2}" y="584" text-anchor="middle" font-family="${SANS}" font-size="25" fill="#cfe0d6">Free in the browser, ${p.alone ? 'against the clock, new every day' : 'against the computer or with friends'}</text>
</svg>
`;
}

// The site's own picture (og.png): the logo large at the top left, every game's name beneath it in
// gold (SITE_NAMES, with the daily deals last), what the site is in a few words, and cards thrown down
// the right-hand side. The names run from SITE_LEFT for at most SITE_ROOM, clear of the cards; main
// breaks them into lines that fit.
const SITE_CARDS = [['7D', 1050, 135, 24], ['3C', 1105, 345, -63], ['JS', 885, 485, -142], ['QH', 1065, 535, 38], ['AS', 840, 215, -14], ['KH', 930, 245, 9]];
const SITE_LEFT = 72, SITE_ROOM = 660, SITE_LINES = 4;
const SITE_NAMES = guide.GAMES.map((g) => g.name).concat('Daily Deals');
// lines: the games' names, a line at a time; size: their font size.
function siteSvg(lines, size) {
  const step = Math.round(size * 1.4);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <!-- Written by deploy/og.js from engine/guide.js: run it again rather than editing this. -->
  ${DEFS}
  <rect width="${W}" height="${H}" fill="url(#felt)"/>
  <g font-family="${SERIF}" font-weight="700" filter="url(#sh)">${SITE_CARDS.map(([c, x, y, rot]) => card(c, x, y, rot, 140)).join('')}</g>
  ${logo(60, 50, 560)}
  <g font-family="${SERIF}" font-size="${size}" fill="#e4b85c">
    ${lines.map((line, i) => `<text x="${SITE_LEFT}" y="${262 + i * step}">${esc(line)}</text>`).join('\n    ')}
  </g>
  <g font-family="${SANS}" font-size="28" fill="#cfe0d6">
    <text x="${SITE_LEFT}" y="466">Play the computer, or share a table</text>
    <text x="${SITE_LEFT}" y="504">with friends, straight from the browser.</text>
    <text x="${SITE_LEFT}" y="542">No accounts, no nonsense.</text>
  </g>
</svg>
`;
}

// ---------- Chrome, over the DevTools protocol ----------

function findChrome() {
  const tries = [process.env.CHROME,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const found = tries.find((f) => f && fs.existsSync(f));
  if (!found) throw new Error('Google Chrome was not found: set CHROME to its path');
  return found;
}

async function withChrome(fn) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'og-chrome-'));
  const proc = spawn(findChrome(), ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--no-default-browser-check', '--disable-extensions', '--force-device-scale-factor=1',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const exited = new Promise((res) => proc.once('exit', res));
  try {
    const url = await new Promise((res, rej) => {
      let err = '';
      const timer = setTimeout(() => rej(new Error('Chrome did not start:\n' + err)), 20000);
      proc.stderr.on('data', (d) => {
        err += d;
        const m = err.match(/DevTools listening on (ws:\/\/\S+)/);
        if (m) { clearTimeout(timer); res(m[1]); }
      });
      proc.once('exit', () => rej(new Error('Chrome exited:\n' + err)));
    });
    const ws = new WebSocket(url);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('no DevTools connection')); });
    let id = 0;
    const waiting = new Map(), listeners = [];
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id && waiting.has(msg.id)) {
        const { res, rej } = waiting.get(msg.id);
        waiting.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message)); else res(msg.result);
      } else if (msg.method) listeners.slice().forEach((l) => l(msg));
    };
    const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
      waiting.set(++id, { res, rej });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const page = (method, params) => send(method, params, sessionId);
    await page('Page.enable');
    await page('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    const evaluate = async (expression) => (await page('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;
    const shoot = async (file) => {
      const loaded = new Promise((res) => {
        const l = (m) => { if (m.method === 'Page.loadEventFired' && m.sessionId === sessionId) { listeners.splice(listeners.indexOf(l), 1); res(); } };
        listeners.push(l);
      });
      await page('Page.navigate', { url: 'file://' + file });
      await loaded;
      await evaluate('document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))');
      const { data } = await page('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: W, height: H, scale: 1 } });
      return Buffer.from(data, 'base64');
    };
    const result = await fn({ evaluate, shoot });
    await send('Browser.close').catch(() => {});
    ws.close();
    return result;
  } finally {
    await Promise.race([exited, new Promise((r) => setTimeout(r, 5000))]);
    proc.kill();
    await Promise.race([exited, new Promise((r) => setTimeout(r, 2000))]);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

// ---------- PNG: read Chrome's, write one of 256 colours ----------

function readPng(buf) {
  let pos = 8, width, height, type, idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), kind = buf.toString('latin1', pos + 4, pos + 8), body = buf.subarray(pos + 8, pos + 8 + len);
    if (kind === 'IHDR') {
      width = body.readUInt32BE(0); height = body.readUInt32BE(4); type = body[9];
      if (body[8] !== 8 || (type !== 2 && type !== 6) || body[12]) throw new Error('unexpected PNG from Chrome');
    } else if (kind === 'IDAT') idat.push(body);
    pos += len + 12;
  }
  const bpp = type === 6 ? 4 : 3, stride = width * bpp, raw = zlib.inflateSync(Buffer.concat(idat));
  const px = Buffer.alloc(width * height * 3), prev = Buffer.alloc(stride), cur = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = row[i];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[i] = v & 255;
    }
    for (let x = 0; x < width; x++) for (let k = 0; k < 3; k++) px[(y * width + x) * 3 + k] = cur[x * bpp + k];
    cur.copy(prev);
  }
  return { width, height, px };
}

// Chrome dithers gradients, and the specks cost more to pack than the felt itself: each pixel within 3
// of all its neighbours takes their mean. Edges (cards, letters) are left alone.
function smooth(px, w, h, t) {
  const src = Buffer.from(px);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const o = (y * w + x) * 3, s = [0, 0, 0];
      let flat = true;
      for (let dy = -1; dy <= 1 && flat; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const q = ((y + dy) * w + x + dx) * 3;
          for (let c = 0; c < 3; c++) { if (Math.abs(src[q + c] - src[o + c]) > t) flat = false; s[c] += src[q + c]; }
        }
      }
      if (flat) for (let c = 0; c < 3; c++) px[o + c] = Math.round(s[c] / 9);
    }
  }
}

// Median cut, splitting whichever box holds the most error, then a few rounds of k-means.
function quantize(px, colours) {
  const hist = new Map();
  for (let i = 0; i < px.length; i += 3) {
    const key = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
    hist.set(key, (hist.get(key) || 0) + 1);
  }
  const keys = [...hist.keys()], counts = keys.map((k) => hist.get(k));
  const ch = (k, c) => (k >> (16 - 8 * c)) & 255;
  const stats = (box) => {
    let n = 0; const s = [0, 0, 0], q = [0, 0, 0];
    for (const i of box) { const w = counts[i]; n += w; for (let c = 0; c < 3; c++) { const v = ch(keys[i], c); s[c] += v * w; q[c] += v * v * w; } }
    const err = [0, 1, 2].map((c) => q[c] - s[c] * s[c] / n);
    return { box, n, mean: s.map((v) => v / n), err, total: err[0] + err[1] + err[2] };
  };
  const boxes = [stats(keys.map((_, i) => i))];
  while (boxes.length < colours) {
    let best = 0;
    boxes.forEach((b, i) => { if (b.total > boxes[best].total) best = i; });
    const b = boxes[best];
    if (b.box.length < 2 || b.total <= 0) break;
    const c = b.err.indexOf(Math.max(...b.err));
    const sorted = b.box.slice().sort((x, y) => ch(keys[x], c) - ch(keys[y], c));
    let half = 0, cut = 1;
    for (let i = 0; i < sorted.length - 1; i++) { half += counts[sorted[i]]; if (half >= b.n / 2) { cut = i + 1; break; } cut = i + 1; }
    boxes.splice(best, 1, stats(sorted.slice(0, cut)), stats(sorted.slice(cut)));
  }
  let pal = boxes.map((b) => b.mean);
  const nearest = (k) => {
    const r = ch(k, 0), g = ch(k, 1), bl = ch(k, 2);
    let bi = 0, bd = Infinity;
    for (let i = 0; i < pal.length; i++) {
      const d = (r - pal[i][0]) ** 2 + (g - pal[i][1]) ** 2 + (bl - pal[i][2]) ** 2;
      if (d < bd) { bd = d; bi = i; }
    }
    return bi;
  };
  let index;
  for (let round = 0; round < 4; round++) {
    index = keys.map(nearest);
    const sum = pal.map(() => [0, 0, 0, 0]);
    index.forEach((p, i) => { const w = counts[i]; for (let c = 0; c < 3; c++) sum[p][c] += ch(keys[i], c) * w; sum[p][3] += w; });
    pal = pal.map((old, p) => (sum[p][3] ? sum[p].slice(0, 3).map((v) => v / sum[p][3]) : old));
  }
  pal = pal.map((c) => c.map((v) => Math.max(0, Math.min(255, Math.round(v)))));
  index = keys.map(nearest);
  const map = new Map(keys.map((k, i) => [k, index[i]]));
  const out = Buffer.alloc(px.length / 3);
  for (let i = 0, j = 0; i < px.length; i += 3, j++) out[j] = map.get((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
  return { pal, out };
}

function writePng(width, height, pal, idx) {
  const chunk = (kind, body) => {
    const len = Buffer.alloc(4), crc = Buffer.alloc(4), head = Buffer.from(kind, 'latin1');
    len.writeUInt32BE(body.length);
    crc.writeUInt32BE(zlib.crc32(Buffer.concat([head, body])) >>> 0);
    return Buffer.concat([len, head, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 3;
  // Rows unfiltered, or each with the filter that leaves the smallest sum: whichever packs smaller.
  const rows = (adaptive) => {
    const out = Buffer.alloc((width + 1) * height);
    for (let y = 0; y < height; y++) {
      const row = idx.subarray(y * width, (y + 1) * width), up = y ? idx.subarray((y - 1) * width, y * width) : null;
      let best = 0, bestBuf = row;
      if (adaptive) {
        let bestSum = Infinity;
        for (let f = 0; f < 5; f++) {
          const b = Buffer.alloc(width);
          let sum = 0;
          for (let x = 0; x < width; x++) {
            const a = x ? row[x - 1] : 0, u = up ? up[x] : 0, c = x && up ? up[x - 1] : 0;
            let pr = 0;
            if (f === 1) pr = a; else if (f === 2) pr = u; else if (f === 3) pr = (a + u) >> 1;
            else if (f === 4) { const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c); pr = pa <= pb && pa <= pc ? a : pb <= pc ? u : c; }
            b[x] = (row[x] - pr) & 255;
            sum += b[x] < 128 ? b[x] : 256 - b[x];
          }
          if (sum < bestSum) { bestSum = sum; best = f; bestBuf = b; }
        }
      }
      out[y * (width + 1)] = best;
      bestBuf.copy(out, y * (width + 1) + 1);
    }
    return out;
  };
  const packed = [rows(false), rows(true)].map((r) => zlib.deflateSync(r, { level: 9, memLevel: 9 }));
  const data = packed[0].length <= packed[1].length ? packed[0] : packed[1];
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('PLTE', Buffer.from(pal.flat())), chunk('IDAT', data), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- the pictures ----------

async function main() {
  const svgDir = path.join(__dirname, 'og'), pngDir = path.join(ROOT, 'og');
  fs.mkdirSync(svgDir, { recursive: true });
  fs.mkdirSync(pngDir, { recursive: true });
  await withChrome(async ({ evaluate, shoot }) => {
    // Each name and line as wide as fits between margins of 80 at each side.
    const widths = await evaluate(`(() => {
      const c = document.createElement('canvas').getContext('2d');
      const m = (font, s) => { c.font = font; return c.measureText(s).width; };
      return ${JSON.stringify(pages.map((p) => [p.name, p.blurb]))}.map(([n, b]) =>
        [m(${JSON.stringify('bold 100px ' + SERIF)}, n), m(${JSON.stringify('34px ' + SERIF)}, b)]);
    })()`);
    // And the names on the site's picture, at each size from 32 down to 20: [size, a gap's width, each name's].
    // (Measured now, on the blank page: once a drawing has been shot the page is an SVG, with no canvas.)
    const siteWidths = await evaluate(`(() => {
      const c = document.createElement('canvas').getContext('2d'), out = [];
      for (let size = 32; size >= 20; size--) {
        c.font = size + 'px ' + ${JSON.stringify(SERIF)};
        out.push([size, c.measureText(' · ').width, ${JSON.stringify(SITE_NAMES)}.map((s) => c.measureText(s).width)]);
      }
      return out;
    })()`);
    // A drawing to its picture: shot by Chrome, smoothed and reduced to COLOURS.
    const draw = async (svgFile, pngFile, drawing) => {
      fs.writeFileSync(svgFile, drawing);
      const { width, height, px } = readPng(await shoot(svgFile));
      smooth(px, width, height, 3);
      const { pal, out } = quantize(px, COLOURS);
      fs.writeFileSync(pngFile, writePng(width, height, pal, out));
      console.log(`${path.relative(ROOT, pngFile)}  ${Math.round(fs.statSync(pngFile).size / 1024)} KB`);
    };
    for (const [i, p] of pages.entries()) {
      const room = W - 160;
      const size = { name: Math.min(100, Math.floor(100 * room / widths[i][0])), blurb: Math.min(34, Math.floor(34 * room / widths[i][1] * 10) / 10) };
      await draw(path.join(svgDir, p.path + '.svg'), path.join(pngDir, p.path + '.png'), svg(p, size));
    }
    if (!site) return;
    // The site's: SITE_NAMES in order, a line filled before the next is begun, as large as lets them
    // all fit in SITE_LINES lines.
    for (const [size, gap, each] of siteWidths) {
      const lines = [];
      let line = [], wide = 0;
      SITE_NAMES.forEach((name, i) => {
        if (line.length && wide + gap + each[i] > SITE_ROOM) { lines.push(line.join(' · ')); line = []; wide = 0; }
        wide += (line.length ? gap : 0) + each[i];
        line.push(name);
      });
      lines.push(line.join(' · '));
      if (lines.length <= SITE_LINES || size === 20) { await draw(path.join(__dirname, 'og.svg'), path.join(ROOT, 'og.png'), siteSvg(lines, size)); break; }
    }
  });
}

main().catch((e) => { console.error(e); process.exit(1); });
