#!/usr/bin/env node
// The site's other icons, drawn from favicon.svg: favicon.ico (32 and 16 across, for browsers and
// crawlers that ask for /favicon.ico whatever the page says) and apple-touch-icon.png (180 across, for
// Add to Home Screen on an iPhone or iPad, which rounds the corners itself, so it is drawn square).
//
// Run it with `node deploy/icons.js` after changing favicon.svg, and commit what it writes. Like
// deploy/og.js it needs only Node and Google Chrome (CHROME=/path/to/chrome to say where).
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const CHROME = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  .find((f) => f && fs.existsSync(f));
if (!CHROME) { console.error('Google Chrome was not found: set CHROME to its path'); process.exit(1); }

const svg = fs.readFileSync(path.join(ROOT, 'favicon.svg'), 'utf8');

// One PNG of the icon, size pixels across; square drops the rounded corners of the green.
function draw(size, square) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'icons-'));
  try {
    const art = square ? svg.replace(/(<rect width="64" height="64") rx="14"/, '$1') : svg;
    const page = path.join(dir, 'icon.html'), out = path.join(dir, 'icon.png');
    fs.writeFileSync(page, `<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${art}`);
    execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--force-device-scale-factor=1',
      `--user-data-dir=${path.join(dir, 'profile')}`, '--default-background-color=00000000', `--window-size=${size},${size}`,
      `--screenshot=${out}`, 'file://' + page], { stdio: 'ignore' });
    return fs.readFileSync(out);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

// An .ico holding PNGs, which every browser since 2007 reads.
function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let at = head.length;
  pngs.forEach(([size, png], i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size % 256, e); head.writeUInt8(size % 256, e + 1);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(png.length, e + 8); head.writeUInt32LE(at, e + 12);
    at += png.length;
  });
  return Buffer.concat([head, ...pngs.map(([, png]) => png)]);
}

fs.writeFileSync(path.join(ROOT, 'favicon.ico'), ico([[32, draw(32)], [16, draw(16)]]));
fs.writeFileSync(path.join(ROOT, 'apple-touch-icon.png'), draw(180, true));
// For manifest.webmanifest (the site added to an Android home screen, or installed): square as well,
// since the launcher cuts its own shape out of them, and the drawing keeps well inside that.
fs.writeFileSync(path.join(ROOT, 'icon-192.png'), draw(192, true));
fs.writeFileSync(path.join(ROOT, 'icon-512.png'), draw(512, true));
for (const f of ['favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png']) console.log(`${f}  ${fs.statSync(path.join(ROOT, f)).size} bytes`);
