#!/usr/bin/env node
// The New Game panel on each game's page, as the app first draws it: its rule sets and players, with
// Customise the Rules shut beneath them, and what its buttons say. The server writes the panel into the
// page (PANELS in server.js) so that the Play button is where the app will put it, and the page does
// not move when the app takes over. Only the app knows how to draw the panel (the rules are its own:
// SCHEMA in js/app.js), so this runs the site, opens every game's page and way of playing's in a
// browser that has never been here (the rules a new visitor is shown), and keeps what the app drew
// in panels.json.
//
// Run it from anywhere with `node deploy/panels.js` after changing a game's rule sets, its numbers of
// players or the words about them in js/app.js (or adding a game or a way of playing one), and commit
// panels.json. `node deploy/panels.js --check` writes nothing, and fails if the file is out of date.
// A page whose panel is out of date still works: the app draws its own, and the page moves as it does.
// It needs no npm packages, only Node 22 or later and Google Chrome, run headless with a throwaway
// profile, as deploy/og.js runs it. CHROME=/path/to/chrome overrides where Chrome is looked for.
'use strict';

const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'panels.json');
const guide = require(path.join(ROOT, 'engine', 'guide.js'));
const CHECK = process.argv.includes('--check');

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const freePort = () => new Promise((done, fail) => { const s = net.createServer(); s.once('error', fail); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });

function findChrome() {
  const tries = [process.env.CHROME,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const found = tries.find((f) => f && fs.existsSync(f));
  if (!found) throw new Error('Google Chrome was not found: set CHROME to its path');
  return found;
}

// The site, on a port of its own, keeping what it keeps in a folder thrown away afterwards.
async function withSite(fn) {
  const port = await freePort(), data = fs.mkdtempSync(path.join(os.tmpdir(), 'panels-data-'));
  const proc = spawn(process.execPath, [path.join(ROOT, 'server.js')], { env: Object.assign({}, process.env, { PORT: String(port), HOST: '127.0.0.1', DATA_DIR: data, RATE_LIMIT: 'off', PUBLIC_URL: '', TIP_URL: '' }), stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  try {
    for (let i = 0; ; i++) {
      try { if ((await fetch(base + '/api/info')).ok) break; } catch (e) { /* not up yet */ }
      if (i > 100) throw new Error('The site did not start');
      await sleep(100);
    }
    return await fn(base);
  } finally {
    // (Waited for: the server writes what it has counted as it stops, into the folder about to be removed.)
    await new Promise((done) => { proc.once('exit', done); proc.kill(); setTimeout(done, 3000); });
    fs.rmSync(data, { recursive: true, force: true, maxRetries: 3 });
  }
}

// Chrome, over the DevTools protocol: one page, and what a script run in it answers.
async function withPage(fn) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'panels-chrome-'));
  const proc = spawn(findChrome(), ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const exited = new Promise((done) => proc.once('exit', done));
  try {
    const port = await new Promise((done, fail) => {
      let err = '';
      const timer = setTimeout(() => fail(new Error('Chrome did not start:\n' + err)), 20000);
      proc.stderr.on('data', (d) => { err += d; const m = err.match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//); if (m) { clearTimeout(timer); done(m[1]); } });
      proc.once('exit', () => fail(new Error('Chrome exited:\n' + err)));
    });
    const tab = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
    const ws = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((done, fail) => { ws.onopen = done; ws.onerror = () => fail(new Error('no DevTools connection')); });
    let id = 0;
    const waiting = new Map();
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data), w = msg.id && waiting.get(msg.id);
      if (!w) return;
      waiting.delete(msg.id);
      if (msg.error) w.fail(new Error(msg.error.message)); else w.done(msg.result);
    };
    const send = (method, params = {}) => new Promise((done, fail) => { waiting.set(++id, { done, fail }); ws.send(JSON.stringify({ id, method, params })); });
    const run = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ': ' + expression.slice(0, 80));
      return r.result.value;
    };
    await send('Page.enable');
    try { return await fn({ send, run }); } finally { ws.close(); }
  } finally {
    proc.kill();
    await exited;
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

// What the app drew under New Game: the rules (or, on a way of playing's page, the line that names
// them), with everything under Customise the Rules left out, since it is shut; and its buttons' words.
// Nothing until the app has taken the page over (its Play button is a button, the server's a link).
const READ = `(() => {
  const sheet = Array.from(document.querySelectorAll('#app .sheet')).find((x) => x.firstElementChild && x.firstElementChild.textContent === 'New Game');
  const cta = sheet && sheet.querySelector(':scope > .cta'), buttons = cta ? Array.from(cta.children) : [];
  if (!buttons.length || buttons[0].tagName !== 'BUTTON') return null;
  const panel = sheet.querySelector(':scope > .options, :scope > .rulesnow');
  if (!panel) return JSON.stringify({ panel: '', play: buttons[0].textContent, host: buttons.length > 1 });
  const copy = panel.cloneNode(true);
  for (const d of copy.querySelectorAll('details')) { if (d.open) return JSON.stringify({ open: true }); for (const x of Array.from(d.childNodes)) if (x.nodeName !== 'SUMMARY') x.remove(); }
  for (const a of copy.querySelectorAll('a[href]')) a.setAttribute('href', './' + a.getAttribute('href').replace(/^.*#/, '#'));
  return JSON.stringify({ panel: copy.outerHTML, play: buttons[0].textContent, host: buttons.length > 1 });
})()`;

(async () => {
  const pages = guide.GAMES.concat(guide.VARIANTS).map((g) => g.path), out = {};
  await withSite((base) => withPage(async ({ send, run }) => {
    for (const p of pages) {
      await send('Page.navigate', { url: `${base}/${p}` });
      let got = null;
      for (let i = 0; i < 200 && !got; i++) { await sleep(50); got = await run(`location.pathname === '/${p}' ? ${READ} : null`).catch(() => null); }
      if (!got) throw new Error(`The app did not draw /${p}`);
      const read = JSON.parse(got);
      if (read.open) throw new Error(`Customise the Rules is open on /${p} as first drawn: the panel kept would be the wrong height`);
      out[p] = read;
    }
  }));
  // (A line for each page, so that a change shows as that page's line.)
  const text = `{"v": 1, "pages": {\n${pages.map((p) => `${JSON.stringify(p)}: ${JSON.stringify(out[p])}`).join(',\n')}\n}}\n`;
  let had = '';
  try { had = fs.readFileSync(OUT, 'utf8'); } catch (e) { /* none yet */ }
  if (CHECK) {
    if (had === text) return console.log(`panels   ok  panels.json is as the app draws ${pages.length} pages`);
    console.error('panels.json is out of date: run node deploy/panels.js and commit it');
    process.exit(1);
  }
  if (had === text) return console.log(`panels.json is up to date (${pages.length} pages)`);
  fs.writeFileSync(OUT, text);
  console.log(`Wrote panels.json (${pages.length} pages, ${text.length.toLocaleString('en-GB')} characters)`);
})().catch((e) => { console.error(e.message || e); process.exit(1); });
