#!/usr/bin/env node
// Dealers Left server: serves the page and hosts shared tables. No dependencies.
//   node server.js            then open the printed address; share the LAN one with other players.
// Updates go out over Server-Sent Events, moves come in as small JSON POSTs.
//
// Settings, all optional (environment variables):
//   PORT, HOST      where to listen (8377 on every interface)
//   PUBLIC_URL      the site's public address, e.g. https://example.com (used in link previews)
//   TRUST_PROXY=1   behind a reverse proxy on this machine: take the visitor's address from X-Forwarded-For
//   TIP_URL         an https link for "Buy Me a Coffee"; the link is not shown until this is set
//   CODE_LENGTH     letters in a table code, 4 to 8 (6)
//   MAX_ROOMS       tables open at once (2000)
//   RATE_LIMIT=off  switch the per-address limits off
//   DATA_DIR        where finished public games and the Daily Scatter boards are kept (./data, or the folder systemd provides),
//                   and where tables in play are saved so that they carry on after a restart.
//                   Keep it outside the folder the code is deployed into, so a redeployment leaves it alone.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { Room, GAMES } = require('./engine/room.js');
const { Results, Daily } = require('./results.js');

const PORT = Number(process.env.PORT) || 8377;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;
const MAX_ROOMS = Number(process.env.MAX_ROOMS) || 2000;
const IDLE_MS = 3 * 60 * 60 * 1000;   // a table nobody is connected to is forgotten after this long
const UNUSED_MS = 10 * 60 * 1000;     // and one nobody ever connected to, after this long
const PUBLIC_URL = /^https?:\/\/[\w.:\-\[\]]+$/.test(process.env.PUBLIC_URL || '') ? process.env.PUBLIC_URL : '';
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const TIP_URL = /^https:\/\/[^\s"'<>]+$/.test(process.env.TIP_URL || '') ? process.env.TIP_URL : '';
const LIMITS_ON = process.env.RATE_LIMIT !== 'off';
// STATE_DIRECTORY is set by systemd (StateDirectory= in the service file).
const DATA_DIR = path.resolve(process.env.DATA_DIR || (process.env.STATE_DIRECTORY || '').split(':')[0] || path.join(__dirname, 'data'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };
const STATIC = /^\/(?:index\.html|favicon\.svg|og\.png|robots\.txt|(?:css|js|engine)\/[\w.-]+\.(?:js|css))$/;
const SECURE = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
  // Everything the page loads is its own: no third-party scripts, styles, fonts or frames.
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};

const rooms = new Map(); // code -> { room, streams: Map(pid -> Set(res)), created, used }
const results = new Results({ dir: DATA_DIR, games: Object.keys(GAMES) });
const daily = new Daily({ dir: DATA_DIR, saving: results.saving }); // the Daily Scatter board

// ---------- per-address limits ----------
// Nothing here needs an account, so the only handle on a misbehaving client is its address.
// Each kind of request has a bucket: [how many at once, how many more per second].
const LIMITS = {
  page: [300, 30],      // files, the table list
  create: [5, 1 / 30],  // new tables
  action: [120, 40],    // moves (a household sharing one address in a 52 Pickup scramble fits easily)
  stream: [30, 1],      // opening an event stream
  miss: [20, 1 / 6],    // asking for tables that do not exist, i.e. guessing codes
};
const MAX_STREAMS = 60; // event streams held open by one address
const buckets = new Map(); // "kind address" -> { tokens, at }
const streamCount = new Map();

function addressOf(req) {
  let a = req.socket.remoteAddress || 'unknown';
  if (TRUST_PROXY) { // the proxy appends the address it saw, so the last entry is the one to believe
    const seen = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (seen.length) a = seen[seen.length - 1];
  }
  a = a.replace(/^::ffff:/, '');
  if (!a.includes(':')) return a;
  // One IPv6 customer usually holds a whole /64, so count that as a single address.
  const [head, tail = ''] = a.split('::');
  const groups = head.split(':').filter(Boolean);
  const pad = 8 - groups.length - tail.split(':').filter(Boolean).length;
  return groups.concat(new Array(Math.max(0, pad)).fill('0')).slice(0, 4).join(':') + '::/64';
}

function bucket(kind, addr) {
  const [burst, rate] = LIMITS[kind], key = kind + ' ' + addr, now = Date.now();
  let b = buckets.get(key);
  if (!b) { b = { tokens: burst, at: now }; buckets.set(key, b); }
  b.tokens = Math.min(burst, b.tokens + ((now - b.at) / 1000) * rate);
  b.at = now;
  return b;
}
// Take one from the bucket; false when it is empty.
function allow(kind, addr) {
  if (!LIMITS_ON) return true;
  const b = bucket(kind, addr);
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  return true;
}
const empty = (kind, addr) => LIMITS_ON && bucket(kind, addr).tokens < 1;
const slowDown = (res) => { res.setHeader('Retry-After', '5'); send(res, 429, { error: 'Too many requests: wait a moment and try again' }); };

// This machine's addresses on the local network, real network cards before virtual ones
// (VM bridges, VPN tunnels and the like would give other players a link that goes nowhere).
function lanAddresses() {
  const found = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' || a.internal) continue;
      const virtual = /^(bridge|utun|vmnet|vboxnet|docker|veth|br-|awdl|llw|tun|tap|virbr)/i.test(name);
      found.push({ address: a.address, rank: virtual ? 2 : /^(en|eth|wl)/i.test(name) ? 0 : 1 });
    }
  }
  return found.sort((a, b) => a.rank - b.rank).map((f) => f.address);
}

// Six letters from 23 (no I, L or O) is about 148 million codes. CODE_LENGTH can be set from 4 to 8.
const CODE_LENGTH = Math.max(4, Math.min(8, Number(process.env.CODE_LENGTH) || 6));
function newCode() {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  for (;;) {
    let code = '';
    for (const b of crypto.randomBytes(CODE_LENGTH)) code += letters[b % letters.length];
    if (!rooms.has(code)) return code;
  }
}

// ---------- tables that outlive a restart ----------
// Tables live in memory. So that a new version can go out while people are playing, every table
// is written to one file when the server is told to stop (and once a minute, in case it is not
// told), and read back when it starts. Players' pages reconnect by themselves and carry on.
const TABLES_FILE = path.join(DATA_DIR, 'tables.json');
const TABLES_MAX_AGE = 15 * 60 * 1000; // a saved file older than this is from an outage, not a restart: its players have gone
let tablesDirty = false;

function addRoom(room, entry) {
  entry.room = room;
  rooms.set(room.code, entry);
  return entry;
}
// A short, one-way mark for a browser's seat key: enough to tell players apart on the daily board
// without keeping the key itself.
const whoIs = (seat) => (seat.key ? crypto.createHash('sha256').update('daily:' + seat.key).digest('hex').slice(0, 20) : 'name:' + seat.name.toLowerCase());
function onResult(r, room) {
  if (r.listed) results.add(r);
  // A Daily Scatter run played here from start to finish goes on the day's board, and the player
  // is told where it leaves them.
  if (r.daily && room && room.seats[0]) {
    const p = r.players[0];
    r.board = daily.add({ day: r.day, who: whoIs(room.seats[0]), name: p.name, ms: r.ms, at: r.at, id: r.id });
  }
}
const hooksFor = (entry) => ({ onUpdate: () => push(entry), onResult });

function saveTables() {
  if (!results.saving) return false; // nowhere to write (the start-up message has already said so)
  const tables = [];
  for (const { room } of rooms.values()) {
    if (room.closed || !room.members.size) continue;
    try { tables.push(room.snapshot()); } catch (e) { console.error(`Could not save table ${room.code}: ${e.message}`); }
  }
  const tmp = TABLES_FILE + '.tmp';
  try {
    const fd = fs.openSync(tmp, 'w');
    try { fs.writeSync(fd, JSON.stringify({ v: 1, at: Date.now(), tables })); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, TABLES_FILE); // swapped in whole: a crash mid-write leaves the previous file
    tablesDirty = false;
    return true;
  } catch (e) {
    console.error(`Could not save the tables in play (${e.code || e.message})`);
    return false;
  }
}

function loadTables() {
  let saved;
  try { saved = JSON.parse(fs.readFileSync(TABLES_FILE, 'utf8')); } catch (e) { return 0; } // no file, or not ours to read
  if (!saved || saved.v !== 1 || !Array.isArray(saved.tables) || !(Date.now() - saved.at < TABLES_MAX_AGE)) return 0;
  let n = 0;
  for (const data of saved.tables) {
    if (rooms.size >= MAX_ROOMS) break;
    try {
      const entry = { streams: new Map(), created: Date.now(), used: true };
      const room = Room.restore(data, hooksFor(entry));
      if (!room || rooms.has(room.code)) continue;
      addRoom(room, entry);
      if (room.state) room.notice('The Server Restarted: The Game Carries On');
      n++;
    } catch (e) { console.error(`Could not restore a table: ${e.message}`); } // one bad table must not cost the rest
  }
  return n;
}

// A table that has closed (everyone left): end its streams and forget it.
function drop(entry) {
  for (const set of entry.streams.values()) for (const res of set) res.end();
  rooms.delete(entry.room.code);
}

function push(entry) {
  tablesDirty = true;
  if (!entry.room) return; // still being restored
  if (entry.room.closed) return drop(entry);
  for (const [pid, set] of entry.streams) {
    if (!set.size) continue;
    const data = `data: ${JSON.stringify(entry.room.viewFor(pid))}\n\n`;
    for (const res of set) res.write(data);
  }
}

function send(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, SECURE));
  res.end(text);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 32768) { reject(new Error('Request too large')); req.destroy(); } else chunks.push(c);
    });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')); } catch (e) { reject(new Error('Bad JSON')); } });
    req.on('error', reject);
  });
}

const validPid = (pid) => typeof pid === 'string' && /^[\w-]{8,40}$/.test(pid);

// A table by its code. Guessing codes runs the "miss" bucket dry, after which every lookup is refused.
function findRoom(res, addr, code) {
  if (empty('miss', addr)) { slowDown(res); return null; }
  const entry = rooms.get(String(code || '').toUpperCase());
  if (!entry) { allow('miss', addr); send(res, 404, { error: 'That table no longer exists' }); return null; }
  return entry;
}

async function api(req, res, url) {
  const addr = addressOf(req);
  if (url.pathname === '/api/info') {
    if (!allow('page', addr)) return slowDown(res);
    // On a public site the machine's own network addresses are nobody's business.
    return send(res, 200, { ok: true, port: PORT, addresses: PUBLIC_URL || TRUST_PROXY ? [] : lanAddresses(), tip: TIP_URL || null });
  }

  if (url.pathname === '/api/rooms') { // public tables that still have someone at them
    if (!allow('page', addr)) return slowDown(res);
    const list = [];
    for (const { room } of rooms.values()) {
      if (!room.public) continue;
      const sum = room.summary();
      if (sum.here && !sum.idle) list.push(sum);
    }
    list.sort((a, b) => a.started - b.started);
    return send(res, 200, { rooms: list.slice(0, 50) });
  }

  if (url.pathname === '/api/results') { // finished games at public tables, newest first
    if (!allow('page', addr)) return slowDown(res);
    const game = url.searchParams.get('game');
    return send(res, 200, { results: results.latest(GAMES[game] ? game : null, 60) });
  }

  if (url.pathname === '/api/daily') { // the Daily Scatter board: each player's best time for a day's scatter
    if (!allow('page', addr)) return slowDown(res);
    const today = GAMES.pickup.today(), day = url.searchParams.get('day');
    return send(res, 200, Object.assign({ today }, daily.top(/^\d{4}-\d\d-\d\d$/.test(day || '') ? day : today, 50)));
  }

  if (url.pathname === '/api/create' && req.method === 'POST') {
    if (!allow('create', addr)) return slowDown(res);
    const body = await readJson(req);
    if (rooms.size >= MAX_ROOMS) return send(res, 503, { error: 'Too many tables are open right now' });
    const entry = { streams: new Map(), created: Date.now(), used: false };
    addRoom(new Room(Object.assign({ code: newCode(), gameId: body.gameId, options: body.options, isPublic: body.public === true, quick: body.quick === true, hosted: true }, hooksFor(entry))), entry);
    return send(res, 200, { code: entry.room.code });
  }

  if (url.pathname === '/api/action' && req.method === 'POST') {
    if (!allow('action', addr)) return slowDown(res);
    const body = await readJson(req);
    const entry = findRoom(res, addr, body.room);
    if (!entry) return;
    if (!validPid(body.pid)) return send(res, 400, { error: 'Bad player id' });
    try {
      entry.room.handle(body.pid, body.action);
      return send(res, 200, { ok: true });
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  }

  if (url.pathname === '/api/events') {
    if (!allow('stream', addr) || (LIMITS_ON && (streamCount.get(addr) || 0) >= MAX_STREAMS)) return slowDown(res);
    const entry = findRoom(res, addr, url.searchParams.get('room'));
    if (!entry) return;
    const pid = url.searchParams.get('pid');
    // Only someone who has joined the table (a seat, or watching) gets its updates.
    if (!validPid(pid) || !entry.room.members.has(pid)) return send(res, 403, { error: 'Join the table first' });
    res.writeHead(200, Object.assign({
      'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive', 'X-Accel-Buffering': 'no',
    }, SECURE));
    entry.used = true;
    streamCount.set(addr, (streamCount.get(addr) || 0) + 1);
    res.write('retry: 1500\n\n');
    if (!entry.streams.has(pid)) entry.streams.set(pid, new Set());
    const set = entry.streams.get(pid);
    set.add(res);
    entry.room.setConnected(pid, true);
    res.write(`data: ${JSON.stringify(entry.room.viewFor(pid))}\n\n`);
    const ping = setInterval(() => res.write(': ping\n\n'), 15000);
    req.on('close', () => {
      clearInterval(ping);
      const left = (streamCount.get(addr) || 1) - 1;
      if (left > 0) streamCount.set(addr, left); else streamCount.delete(addr);
      set.delete(res);
      if (!set.size) entry.room.setConnected(pid, false);
    });
    return;
  }

  send(res, 404, { error: 'Not found' });
}

// The address people reach the site at, for the link-preview tags (which need absolute addresses).
function originOf(req) {
  if (PUBLIC_URL) return PUBLIC_URL;
  const host = String(req.headers.host || '').replace(/[^\w.:\-\[\]]/g, '');
  const proto = TRUST_PROXY && req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  return host ? `${proto}://${host}` : '';
}

const server = http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch (e) { res.writeHead(400, SECURE); return res.end(); }
  if (url.pathname.startsWith('/api/')) {
    api(req, res, url).catch((e) => { if (!res.headersSent) send(res, 400, { error: e.message }); });
    return;
  }
  const plain = Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, SECURE);
  if (!allow('page', addressOf(req))) { res.writeHead(429, Object.assign({ 'Retry-After': '5' }, plain)); return res.end('Too many requests'); }
  const rel = url.pathname === '/' ? '/index.html' : url.pathname;
  if (!STATIC.test(rel) || (req.method !== 'GET' && req.method !== 'HEAD')) {
    res.writeHead(404, plain);
    return res.end('Not found');
  }
  const file = path.join(ROOT, rel);
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) { res.writeHead(404, plain); return res.end('Not found'); }
    const page = rel === '/index.html';
    // Browsers ask again each time but only download a file that has changed.
    const stamp = stat.mtime.toUTCString();
    const headers = Object.assign({ 'Content-Type': TYPES[path.extname(rel)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }, SECURE);
    if (!page) {
      headers['Last-Modified'] = stamp;
      if (req.headers['if-modified-since'] === stamp) { res.writeHead(304, headers); return res.end(); }
    }
    fs.readFile(file, (err2, data) => {
      if (err2) { res.writeHead(404, plain); return res.end('Not found'); }
      if (page) { // link previews want the picture and the page as full addresses
        const origin = originOf(req);
        data = data.toString().replace(/content="og\.png"/g, `content="${origin}/og.png"`).replace('property="og:url" content=""', `property="og:url" content="${origin}/"`);
      }
      res.writeHead(200, headers);
      res.end(req.method === 'HEAD' ? undefined : data);
    });
  });
});

// Forget tables nobody has touched for a few hours.
setInterval(() => {
  const now = Date.now();
  for (const [code, entry] of rooms) {
    const watched = [...entry.streams.values()].some((set) => set.size);
    const stale = entry.used ? now - entry.room.touched > IDLE_MS : now - entry.created > UNUSED_MS;
    if (!watched && stale) { entry.room.onUpdate = function () {}; entry.room.close(); rooms.delete(code); }
  }
  for (const [key, b] of buckets) if (now - b.at > 10 * 60 * 1000) buckets.delete(key);
  results.flush(); // anything that could not be written earlier (a full disk, say)
  if (tablesDirty) saveTables(); // so that even a crash loses at most the last minute of play
}, 60 * 1000).unref();

const restored = loadTables();

server.listen(PORT, HOST, () => {
  const port = server.address().port;
  console.log('\n  Dealers Left is running\n');
  console.log(`  This computer:   http://localhost:${port}`);
  console.log(`  Results kept in: ${results.saving ? results.file : 'memory only (nowhere to save them)'}`);
  if (restored) console.log(`  Tables restored: ${restored}`);
  if (PUBLIC_URL) console.log(`  Public address:  ${PUBLIC_URL}`);
  else if (HOST !== '127.0.0.1' && HOST !== 'localhost') for (const a of lanAddresses()) console.log(`  On your network: http://${a}:${port}`);
  console.log('\n  Host a table in the browser, then share its link with the other players.\n');
});

// Being stopped (a redeployment, a reboot): results are already on disk; the tables in play are
// saved now, and the next start picks them up.
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { saveTables(); results.flush(); process.exit(0); });
