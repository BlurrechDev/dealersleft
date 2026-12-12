#!/usr/bin/env node
// Dealer’s Left server: serves the page and hosts shared tables. No dependencies.
//   node server.js            then open the printed address; share the LAN one with other players.
// Updates go out over Server-Sent Events, moves come in as small JSON POSTs.
//
// Settings, all optional (environment variables):
//   PORT, HOST      where to listen (8377 on every interface)
//   PUBLIC_URL      the site's public address, e.g. https://example.com (used in link previews)
//   TRUST_PROXY=1   behind a reverse proxy on this machine: take the visitor's address from X-Forwarded-For
//   TIP_URL         an https link for "Buy Me a Coffee"; the link is not shown until this is set
//   CODE_LENGTH     letters in a table code, 4 to 8 (6)
//   MAX_ROOMS       tables open at once (5000); when full, a table everyone has left makes way for a new one.
//                   A table in play with its players connected takes about 30 KB of memory.
//   RATE_LIMIT=off  switch the per-address limits off
//   STATUS_TOKEN    a secret for /api/status: asked with "Authorization: Bearer <it>", the answer has the server's
//                   numbers (tables, connections, memory, uptime); without it, only whether the server is up
//   MINIFY=off      send the scripts and the style sheet exactly as written, comments and all
//   BUNDLE=off      have the page load each script by itself, not all of them as js/all.js
//   DATA_DIR        where finished public games and the daily boards are kept (./data, or the folder systemd provides),
//                   and where tables in play are saved so that they carry on after a restart. The site's numbers
//                   (stats.json) and the key to their page (stats-key: the page is /stats/<what is in it>) are here too,
//                   and the secret the daily deals are shuffled with (daily-secret.json).
//                   Keep it outside the folder the code is deployed into, so a redeployment leaves it alone.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const zlib = require('zlib');
const vm = require('vm');
const minify = require('./minify.js');
const { Room, GAMES } = require('./engine/room.js');
const CARDS = require('./engine/cards.js');
const { Results, Daily } = require('./results.js');
const { Stats, page: statsPage } = require('./stats.js');
const GUIDE = require('./engine/guide.js');

const PORT = Number(process.env.PORT) || 8377;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;
const MAX_ROOMS = Number(process.env.MAX_ROOMS) || 5000;
const IDLE_MS = 3 * 60 * 60 * 1000;   // a table nobody is connected to is forgotten after this long
const UNUSED_MS = 60 * 1000;          // and one nobody ever connected to, after this long (a page joins the table it made at once)
const EVICT_MS = Number(process.env.EVICT_MS) || 2 * 60 * 1000; // with the server full, a table nobody has been connected to for this long makes way for a new one
const STREAM_BACKLOG = 1024 * 1024;   // an event stream this far behind is cut off; the page reconnects and is sent the table afresh
const PUBLIC_URL = /^https?:\/\/[\w.:\-\[\]]+$/.test(process.env.PUBLIC_URL || '') ? process.env.PUBLIC_URL : '';
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const TIP_URL = /^https:\/\/[^\s"'<>]+$/.test(process.env.TIP_URL || '') ? process.env.TIP_URL : '';
const LIMITS_ON = process.env.RATE_LIMIT !== 'off';
const MINIFY = process.env.MINIFY !== 'off';
// Kept only as a fingerprint. A request's token is compared by its own fingerprint, which takes the same
// time however much of it is right, so the token cannot be found a letter at a time.
const STATUS_KEY = (process.env.STATUS_TOKEN || '').length >= 16 ? crypto.createHash('sha256').update(process.env.STATUS_TOKEN).digest() : null;
// STATE_DIRECTORY is set by systemd (StateDirectory= in the service file).
const DATA_DIR = path.resolve(process.env.DATA_DIR || (process.env.STATE_DIRECTORY || '').split(':')[0] || path.join(__dirname, 'data'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8' };
const STATIC = /^\/(?:index\.html|favicon\.svg|favicon\.ico|apple-touch-icon\.png|icon-(?:192|512)\.png|manifest\.webmanifest|og\.png|robots\.txt|indexnow\.txt|og\/[\w-]+\.png|(?:css|js|engine)\/[\w.-]+\.(?:js|css))$/;
// What the page may do, sent with every answer. Everything it loads is its own: no third-party scripts,
// styles, fonts or frames, nothing inline, and nothing not named here. Trusted Types: the page may only
// write markup as text through its named policies, in js/app.js: the logo, and the address of the long
// words (engine/guidetext.js), the one script the app loads itself.
const CSP = [
  "default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self' data:", "connect-src 'self'", "manifest-src 'self'",
  "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'",
  "require-trusted-types-for 'script'", 'trusted-types logo words',
].join('; ');
const SECURE = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': CSP,
  // A window this page opens, or one that opened it, gets no handle on it; other sites cannot load its
  // files or its answers into their pages (the pictures are the exception: see sendFile).
  'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin',
  // Things a card table never asks for, switched off for the page and anything it might ever embed.
  'Permissions-Policy': 'accelerometer=(), camera=(), display-capture=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), midi=(), payment=(), usb=()',
};

const rooms = new Map(); // code -> { room, streams: Map(pid -> Set(res)), open, quiet, created, used }
let streamsOpen = 0;     // event streams held open, over every table
const results = new Results({ dir: DATA_DIR, games: Object.keys(GAMES) });
// The site's numbers (stats.js): visits, pages and games counted by day, and nothing about anyone.
const stats = new Stats({ dir: DATA_DIR, games: Object.keys(GAMES), isPage: (p) => /^\/[a-z0-9-]+$/.test(p) && !!sitePage(p.slice(1)) });
setInterval(() => stats.flush(), 60000).unref();
// The day's boards: the Daily Scatter's, and the Daily Solitaire's (where a game takes minutes,
// and one got out in under forty seconds is a script's).
// A day's deal is shuffled from its date, by code every browser is sent: so that nobody can lay a
// day out and solve it before Go, each day from `from` on is shuffled from the date and a mark only
// this server can make, with a secret made the first time it starts and kept in DATA_DIR
// (daily-secret.json). Days before `from` keep the deals they had, so a day already being played
// when the secret was made is one deal for everybody, and a previous day played again is the deal
// it was. With nowhere to keep a secret there is none: deals that changed whenever the server
// started again would be worse than deals that can be worked out.
function dayKeys() {
  const file = path.join(DATA_DIR, 'daily-secret.json');
  let kept = null;
  try { kept = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { /* none yet */ }
  if (!kept || kept.v !== 1 || !/^[0-9a-f]{64}$/.test(kept.secret) || !/^\d{4}-\d\d-\d\d$/.test(kept.from)) {
    if (!results.saving) return;
    // (Two days on: no day that is somebody's today already, anywhere, changes under them.)
    kept = { v: 1, secret: crypto.randomBytes(32).toString('hex'), from: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10) };
    try { fs.writeFileSync(file, JSON.stringify(kept), { mode: 0o600 }); } catch (e) { console.error(`The daily deals' secret could not be kept (${e.code || e.message}): the deals come from the date alone.`); return; }
  }
  const secret = Buffer.from(kept.secret, 'hex');
  CARDS.dayKeys((day) => (day >= kept.from ? `${day}#${crypto.createHmac('sha256', secret).update(String(day)).digest('hex').slice(0, 32)}` : day));
}
dayKeys();
// The least time a board takes is well on the far side of anybody quick, and set by the quickest
// times people have really put up (December 2026: 6.4 seconds at the Scatter, 45 at the Flutter,
// 115 at the Solitaire): a program can play as fast as it likes, and gains nothing under these.
const daily = {
  pickup: new Daily({ dir: DATA_DIR, saving: results.saving }),
  solitaire: new Daily({ dir: DATA_DIR, saving: results.saving, file: 'daily-solitaire.jsonl', minMs: 40000, maxMs: 60 * 60000 }),
  // The Daily Flutter: 52 Pickup with each suit in order, Ace to King, so slower than the Scatter.
  flutter: new Daily({ dir: DATA_DIR, saving: results.saving, file: 'daily-flutter.jsonl', minMs: 18000, maxMs: 30 * 60000 }),
  // The Daily Pyramid and Daily TriPeaks: shorter games than Klondike, so twenty seconds is a script's.
  pyramid: new Daily({ dir: DATA_DIR, saving: results.saving, file: 'daily-pyramid.jsonl', minMs: 20000, maxMs: 60 * 60000 }),
  tripeaks: new Daily({ dir: DATA_DIR, saving: results.saving, file: 'daily-tripeaks.jsonl', minMs: 20000, maxMs: 60 * 60000 }),
  // The Daily FreeCell and the Daily Spider (one suit), patience games of minutes like the Solitaire.
  freecell: new Daily({ dir: DATA_DIR, saving: results.saving, file: 'daily-freecell.jsonl', minMs: 40000, maxMs: 60 * 60000 }),
  spider: new Daily({ dir: DATA_DIR, saving: results.saving, file: 'daily-spider.jsonl', minMs: 60000, maxMs: 2 * 60 * 60000 }),
};
// A board's time is the server's own, so it cannot be made up; but a program can play faster than
// hands can, and the least time for a whole run (above) does not catch one that takes 51 cards the
// moment the count down ends and waits out the clock before the last. So a run is also kept off its
// board when its moves came faster than a person's can (the table keeps each player's pace: see
// paced in engine/room.js). Both floors are set well on the far side of anybody quick:
//   quick  the least time any twelve moves in a row may take. Twelve of the Scatter's cards in
//          under 0.9 seconds is more than twelve a second, each one aimed at: about what two hands
//          manage drumming on one spot, and half as fast again as the six-second floor for all 52
//          asks on average. It is twelve in a row and not the gap between two because two cards
//          can honestly arrive together: two fingers, or a phone's connection letting several go
//          at once. The Flutter's cards must be found in order, so twelve take 1.4 seconds at the
//          least (three times the pace its eighteen-second floor asks). A patience game's moves each wait
//          for the table to show the last: twelve in 1.2 seconds, ten a second, is nobody's.
//   each   the least time a card moved takes averaged over the whole run, thinking included: a
//          third of a second, three moves a second and more from Go to the last card. (The Scatter and the
//          Flutter are always 52 cards, so their least time for the run is already this.)
// A program that keeps to all of it is still let on the board, at just over the least time: the
// floors only see to it that it gains nothing by being a program.
const PATIENCE_PACE = { quick: 1200, each: 300 };
const PACE = { pickup: { quick: 900 }, flutter: { quick: 1400 }, solitaire: PATIENCE_PACE, pyramid: PATIENCE_PACE, tripeaks: PATIENCE_PACE, freecell: PATIENCE_PACE, spider: PATIENCE_PACE };
const tooQuick = (board, ms, pace) => {
  const floor = PACE[board];
  if (!floor || !pace || !(pace.n > 0)) return false; // (a table from before paces were kept has none: its time is taken as it is)
  return (typeof pace.run === 'number' && pace.run < floor.quick) || (!!floor.each && ms / pace.n < floor.each);
};
// And one address may put only so many lines on a day's board: a board key is whatever a browser
// says it is, so without this one program could fill a day's fifty under fifty names. A player
// bettering their own line adds none. Past it a run is still played and timed, and told why it is
// not on the board. Counted in memory only (no address is ever written down), so afresh after a restart.
const BOARD_LINES = 5;
const OFF_BOARD_FULL = 'Five Players From Your Network Are on This Board Today: this time stays off it.'; // (five: BOARD_LINES)
// A line belongs to the browser that played it, by a key it keeps (see whoIs). With none there is only
// the name to go by, and anybody can type a name: such a run is timed and told, and not put on the board.
const OFF_BOARD_NOBODY = 'This Time Stays off the Board: your browser kept nothing to know you by.';
const boardLines = new Map(); // "board day address" -> Set(who)

// ---------- per-address limits ----------
// Nothing here needs an account, so the only handle on a misbehaving client is its address.
// Each kind of request has a bucket: [how many at once, how many more per second].
// An office, a campus or a phone network can put hundreds of people behind one address, so the
// allowances are sized for a crowd arriving together from one place, not for one household.
const LIMITS = {
  page: [600, 60],      // files, the table list (a page is about two dozen files, most answered "not changed")
  create: [30, 1 / 3],  // new tables (every Daily Scatter or Daily Solitaire run is one)
  action: [300, 100],   // moves (a 52 Pickup scramble is several grabs a second from each player)
  deal: [30, 1 / 3],    // starting a daily game whose deal has still to be found (see dealing): as new tables are, and never the day's players, whose deal was found for the first of them
  stream: [60, 2],      // opening an event stream
  beat: [200, 8],       // "still playing the computer", one from each such player every half minute
  miss: [20, 1 / 6],    // asking for tables that do not exist, i.e. guessing codes
  listed: [12, 1 / 300], // games listed in the Results for everybody (see listable): a dozen, then one every five minutes
  hint: [20, 1],        // hints at a game the server works out a way through for (FreeCell), each of them a search
};
// What one address may hold at once. A table with somebody connected to it is never made to give way
// (see makeRoom), so without these a couple of dozen addresses could keep every table the server has.
// An office or a family behind one address still has plenty: a player holds one stream, at one table.
const MAX_STREAMS = 40;     // event streams held open by one address
const PID_STREAMS = 4;      // and by one player at one table (the same page open in a few tabs)
const MAX_TABLES = 20;      // tables made from one address that are still open
const buckets = new Map(); // "kind address" -> { tokens, at }
const streamsFrom = new Map(); // address -> the event streams it holds open, oldest first: { pid, res, shut }
const streamsNear = new Map(); // and how many an IPv6 address and its neighbours hold between them (see wideOf)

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
// But a home or an office on IPv6 is very often given 256 of those (a /56) or more, and a program
// there has a fresh "address" for the asking. So an IPv6 address is counted twice over: as its /64,
// and with its neighbours as the /56 they share, which is allowed WIDE times what one address is
// (some networks do put unrelated people side by side in one). Null for an IPv4 address.
const WIDE = 4;
function wideOf(addr) {
  if (!addr.endsWith('::/64')) return null;
  const g = addr.slice(0, -5).split(':');
  return `${g[0]}:${g[1]}:${g[2]}:${('0000' + g[3]).slice(-4).slice(0, 2)}00::/56`;
}

function bucket(kind, addr, times) {
  const [burst, rate] = LIMITS[kind].map((x) => x * (times || 1)), key = kind + ' ' + addr, now = Date.now();
  let b = buckets.get(key);
  if (!b) { b = { tokens: burst, at: now }; buckets.set(key, b); }
  b.tokens = Math.min(burst, b.tokens + ((now - b.at) / 1000) * rate);
  b.at = now;
  return b;
}
// Take one from the bucket; false when it is empty.
function allow(kind, addr) {
  if (!LIMITS_ON) return true;
  const wide = wideOf(addr), b = bucket(kind, addr), w = wide ? bucket(kind, wide, WIDE) : null;
  if (b.tokens < 1 || (w && w.tokens < 1)) return false;
  b.tokens -= 1;
  if (w) w.tokens -= 1;
  return true;
}
const empty = (kind, addr) => LIMITS_ON && (bucket(kind, addr).tokens < 1 || (!!wideOf(addr) && bucket(kind, wideOf(addr), WIDE).tokens < 1));
const slowDown = (res, error) => { res.setHeader('Retry-After', '5'); send(res, 429, { error: error || 'Too Many Requests: wait a moment and try again.' }); };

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

// by: the address the table was made from (a restored table has none, and counts against nobody).
const newEntry = (used, by) => ({ streams: new Map(), open: 0, quiet: Date.now(), created: Date.now(), used: !!used, by: by || null, wide: by ? wideOf(by) : null });
function addRoom(room, entry) {
  entry.room = room;
  rooms.set(room.code, entry);
  return entry;
}
// A short, one-way mark for a browser's seat key: enough to tell players apart on the daily board
// without keeping the key itself.
const whoIs = (seat) => (seat.key ? crypto.createHash('sha256').update('daily:' + seat.key).digest('hex').slice(0, 20) : 'name:' + seat.name.toLowerCase());
// The address whose request is being handled at a table right now (a run for a board ends with its
// player's own last move, so this is who finished it); otherwise the one the table was made from.
let acting = null;
// Where each player at a table is playing from, as last heard (in memory only, and gone with the table).
function cameFrom(entry, pid, addr) {
  if (!entry.from) entry.from = new Map();
  if (entry.from.size > 4 * 40 && !entry.from.has(pid)) for (const id of [...entry.from.keys()]) if (!entry.room.members.has(id)) entry.from.delete(id);
  entry.from.set(pid, addr);
}
// The Results everybody sees are of games between people, and anybody can be two players in two
// tabs: a game is listed when its players came from two places at least, and each place has so many
// listed in an hour (LIMITS.listed). Without both, one program could write the whole list, under any
// names and with any scores, and push everybody else's results off the end of it. A player whose
// address is not known (the server restarted mid-game) is taken to be somebody else.
function listable(room, entry) {
  if (!LIMITS_ON) return true;
  const places = new Map();
  let able = 0;
  for (const s of room.seats) {
    if (s.kind !== 'human') continue;
    const a = entry && entry.from && entry.from.get(s.pid);
    if (a) places.set(wideOf(a) || a, a); else able++;
  }
  for (const a of places.values()) if (allow('listed', a)) able++;
  return able >= 2;
}
function onResult(r, room, entry) {
  if (r.listed && room && !listable(room, entry)) r.listed = false;
  if (r.listed) results.add(r);
  // A Daily Scatter or Daily Solitaire run played here from start to finish goes on the day's
  // board for that game, and the player is told where it leaves them. One played faster than hands
  // can (see PACE) does not, and the page says it was too fast for the board, as it does of a time
  // under the board's least; nor does one more line than an address may add, which is told why.
  const board = r.flutter ? 'flutter' : r.game;
  if (r.daily && daily[board] && room && room.seats[0]) {
    const p = r.players[0], who = whoIs(room.seats[0]), from = acting || (entry && entry.by);
    r.board = null;
    if (tooQuick(board, r.ms, room.seats[0].pace)) return;
    if (!room.seats[0].key) { r.off = OFF_BOARD_NOBODY; return; }
    // (An IPv6 address is counted with its neighbours too, as everywhere: see wideOf.)
    const wide = from ? wideOf(from) : null;
    const key = `${board} ${r.day} ${from}`, mine = boardLines.get(key), nearKey = `${board} ${r.day} ${wide}`, near = wide && boardLines.get(nearKey);
    const full = (set, most) => !!set && set.size >= most && !set.has(who);
    if (LIMITS_ON && from && !daily[board].has(r.day, who) && (full(mine, BOARD_LINES) || full(near, BOARD_LINES * WIDE))) { r.off = OFF_BOARD_FULL; return; }
    r.board = daily[board].add({ day: r.day, who, name: p.name, ms: r.ms, at: r.at, id: r.id });
    if (r.board && from) boardLines.set(key, (mine || new Set()).add(who));
    if (r.board && wide) boardLines.set(nearKey, (near || new Set()).add(who));
  }
}
const hooksFor = (entry) => ({ onUpdate: () => push(entry), onResult: (r, room) => onResult(r, room, entry), streamed: true });

function saveTables() {
  if (!results.saving) return false; // nowhere to write (the start-up message has already said so)
  const tmp = TABLES_FILE + '.tmp';
  try {
    const fd = fs.openSync(tmp, 'w');
    try {
      // Written a piece at a time, so that saving a great many tables never needs them all in
      // memory at once as one enormous string.
      let part = `{"v":1,"at":${Date.now()},"tables":[`, n = 0;
      for (const { room } of rooms.values()) {
        if (room.closed || !room.members.size) continue;
        let text;
        try { text = JSON.stringify(room.snapshot()); } catch (e) { console.error(`Could not save table ${room.code}: ${e.message}`); continue; }
        part += (n++ ? ',' : '') + text;
        if (part.length > 1 << 20) { fs.writeSync(fd, part); part = ''; }
      }
      fs.writeSync(fd, part + ']}');
      fs.fsyncSync(fd);
    } finally { fs.closeSync(fd); }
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
      const entry = newEntry(true);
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
  listStale = true;
}
// Close a table from this side (nobody has been near it for too long).
function forget(entry) {
  entry.room.onUpdate = function () {};
  entry.room.close();
  drop(entry);
}

// A table nobody is connected to, for long enough to make way for a new one. (A table nobody ever
// sat down at is given far less time than one somebody may come back to.)
const deserted = (entry, now) => !entry.open && now - entry.quiet > (entry.used ? EVICT_MS : Math.min(EVICT_MS, 10000));
// Is there room for one more table? When the server is full, the table that has stood deserted
// longest goes: a crowd of new players is never turned away to keep seats for people who left.
// Only when every table has someone connected to it is the answer no.
function makeRoom() {
  if (rooms.size < MAX_ROOMS) return true;
  const now = Date.now();
  let oldest = null;
  for (const entry of rooms.values()) if (deserted(entry, now) && (!oldest || entry.quiet < oldest.quiet)) oldest = entry;
  if (!oldest) return false;
  forget(oldest);
  return true;
}
// May this address make one more table? The same again for each address's own tables: when it has
// MAX_TABLES open, its own table deserted longest makes way, and only when all of them are in use
// is the answer no. A table whose game is over (a daily run done, its time on the board) is not in
// use, even with its result still on somebody's screen: it does not count towards the twenty, so a
// classroom or an office playing the daily one after another is not turned away. It still counts
// towards twice that many, so finished tables cannot be piled up without end; at that many, a
// deserted one makes way, or else a finished one: the one whose game ended first of those nobody is
// watching, and only if every one of them has its player's page still connected, the first of those.
//
// A finished game stays on the table for five minutes and then the table goes back to its lobby
// (GAME_OVER in engine/room.js), where a day's player may leave it open for the rest of the day.
// It is no more in use for that: a table of one whose last game was played to its end, and no new
// one started, is finished still. (With two or more sitting in the lobby it is a table of people
// about to play again.)
function finished(entry) {
  const room = entry.room;
  if (room.state) return room.state.phase === 'gameOver';
  return !!room.endedAt && room.seats.filter((s) => s.kind === 'human').length <= 1;
}
// Returns null when there is room as things are, the table of this address's that must make way
// when there is room only without it, and false when there is none. (Nothing is closed here: the
// table making way is forgotten once the new one is certain, see /api/create.)
function roomFor(addr) {
  if (!LIMITS_ON) return null;
  const now = Date.now(), first = (a, b) => !b || (a.room.endedAt || 0) < (b.room.endedAt || 0), wide = wideOf(addr);
  let live = 0, all = 0, idle = null, idleLive = null, done = null, watched = null, near = 0;
  for (const entry of rooms.values()) {
    if (wide && entry.wide === wide && !finished(entry)) near++;
    if (entry.by !== addr) continue;
    all++;
    const over = finished(entry);
    if (!over) live++;
    if (deserted(entry, now)) {
      if (!idle || entry.quiet < idle.quiet) idle = entry;
      if (!over && (!idleLive || entry.quiet < idleLive.quiet)) idleLive = entry;
    }
    if (over && !entry.open && first(entry, done)) done = entry;
    if (over && entry.open && first(entry, watched)) watched = entry;
  }
  if (near >= MAX_TABLES * WIDE) return idleLive || false; // (its neighbours' tables are not this address's to close)
  if (live < MAX_TABLES && all < MAX_TABLES * 2) return null;
  return (live >= MAX_TABLES ? idleLive : idle || done || watched) || false;
}

// A day's deal is one the computer has got out, and finding one is the heaviest thing a request can
// ask for: a tenth of a second and more of this one thread, for a Spider day. Each is found once and
// kept (dealsKept in engine/cards.js), so today's players cost nothing after the first of them. But
// a host can ask for any day back to a game's first (configure, start, back to the lobby, and round
// again), so a start that has a deal still to find is counted against its address like a new table:
// thirty at once, then one every three seconds. Is this request one?
function dealing(room, pid, action) {
  return LIMITS_ON && pid === room.hostPid && room.dealToFind(action);
}
// Should none of a day's shuffles come out, the first is dealt unchecked (see unchecked in
// engine/cards.js): "always winnable" is then not so for that day, and the log says which.
CARDS.onUnchecked((game, day) => console.error(`No winnable deal was found for the daily ${game} of ${day}: the first shuffle is dealt unchecked`));

// Write to an event stream, unless its reader has stopped reading: what is waiting for a page that
// has gone quiet (a phone in a tunnel) would otherwise pile up here without end.
function feed(res, data) {
  if (res.writableLength > STREAM_BACKLOG) return res.destroy();
  res.write(data);
}

// Close an event stream to make way for a newer one of the same player's. Should its page still be
// there after all (the same table open in one tab too many), it is told to wait a minute before
// asking again, so that two tabs do not keep closing each other's stream.
function replaced(st) {
  st.shut();
  try { st.res.end('retry: 60000\n\n'); } catch (e) { st.res.destroy(); }
}

function push(entry) {
  tablesDirty = true;
  if (!entry.room) return; // still being restored
  if (entry.room.public || entry.listed) listStale = true; // (a table just made private has to come off the list too)
  entry.listed = entry.room.public;
  // A table with one person at it and a game going is somebody playing alone (see soloCounts):
  // when one starts or stops being that, the counts in the list have changed.
  const alone = !!entry.room.state && entry.room.seats.filter((x) => x.kind === 'human').length === 1;
  if (alone !== !!entry.alone) { entry.alone = alone; listStale = true; }
  // (And so have they when a move is made at one left so long that it had stopped being counted.)
  if (alone && entry.room.touched - (entry.moved || 0) >= SOLO_IDLE) listStale = true;
  entry.moved = entry.room.touched;
  if (entry.room.closed) return drop(entry);
  for (const [pid, set] of entry.streams) {
    const data = `data: ${JSON.stringify(entry.room.viewFor(pid))}\n\n`;
    // (What a page has already been sent is not sent again: an update that changed nothing this
    // player can see costs them nothing.)
    for (const res of set) if (res.sent !== data) { res.sent = data; feed(res, data); }
  }
}

function sendText(res, status, text) {
  res.writeHead(status, Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(text) }, SECURE));
  res.end(text);
}
const send = (res, status, body) => sendText(res, status, JSON.stringify(body));

// The list of public tables is asked for by every page that is showing it, every few seconds, so
// it is worked out once and handed to everyone until a public table changes.
// ---------- playing against the computer ----------
// A game against the computer is played in the visitor's own browser, so the server would never
// hear of it. While one is on screen the page says so every half minute: which game, and a random
// mark made when the page was loaded (the browser keeps it nowhere, so it says nothing about who
// is playing, only that this is the same page as before). The marks heard from lately are held in
// memory, never written down, and counted for the list of games.
const SOLO_EVERY = 30000;   // how often a page says it is still playing (told to the page)
const SOLO_TTL = 75000;     // a mark not heard from for this long has stopped
const SOLO_AWAY = Number(process.env.SOLO_AWAY_MS) || 5 * 60000; // but a game whose page has gone to the background is counted this long: a phone shows one tab at a time and stops the rest, so the game there is never in front while the list of games is being looked at
const SOLO_IDLE = Number(process.env.SOLO_IDLE_MS) || 10 * 60000; // a game nobody has made a move in for this long is not counted: a page left open on a desk is not somebody playing (told to the page, which keeps to it for its own games)
const SOLO_MAX = 50000;     // marks held at once
const SOLO_FROM = 40;       // and from one address: a mark is whatever a page says it is, so without this one program could be two hundred people playing Bridge
const solo = new Map();     // mark -> { game, until, from }
const soloFrom = new Map(); // address (an IPv6 one with its neighbours) -> how many marks it has
function soloDrop(mark) {
  const was = solo.get(mark);
  if (!was) return null;
  solo.delete(mark);
  if (was.from) { if (soloFrom.get(was.from) > 1) soloFrom.set(was.from, soloFrom.get(was.from) - 1); else soloFrom.delete(was.from); }
  return was;
}
// away: the page is going to the background and will not be heard from until it is looked at again.
function soloBeat(mark, game, away, addr) {
  const was = soloDrop(mark);
  if ((was ? was.game : null) !== game) listStale = true; // the counts in the list of tables have changed
  if (!game) return;
  const wide = addr ? wideOf(addr) : null, from = LIMITS_ON && addr ? wide || addr : null;
  if (from && (soloFrom.get(from) || 0) >= SOLO_FROM * (wide ? WIDE : 1)) return; // (heard, and not counted)
  if (solo.size >= SOLO_MAX) soloDrop(solo.keys().next().value);
  solo.set(mark, { game, until: Date.now() + (away ? SOLO_AWAY : SOLO_TTL), from });
  if (from) soloFrom.set(from, (soloFrom.get(from) || 0) + 1);
}
// How many people are playing each game with nobody but the computer: those pages, and tables
// here with one person at them (a Daily Scatter or Daily Solitaire run, or a table hosted and
// started alone). Such a table is counted while its player's page is connected, and for a few
// minutes after the connection closes if the game is not over (a phone that has been turned to
// another tab closes it); a player who leaves the table closes it, and it is not counted at all.
// Nor is a table where nothing has been done for ten minutes, connected or not.
function soloCounts() {
  const now = Date.now(), counts = {};
  for (const [m, x] of solo) {
    if (now >= x.until) { soloDrop(m); continue; }
    counts[x.game] = (counts[x.game] || 0) + 1;
  }
  for (const entry of rooms.values()) {
    const room = entry.room;
    if (!room.state || now - room.touched >= SOLO_IDLE || room.seats.filter((x) => x.kind === 'human').length !== 1) continue;
    if (!entry.open && (!entry.shut || now - entry.shut >= SOLO_AWAY || room.state.phase === 'gameOver')) continue;
    counts[room.gameId] = (counts[room.gameId] || 0) + 1;
  }
  return counts;
}

let listStale = true, listAt = 0, listText = '';
function roomList() {
  const now = Date.now();
  // Kept for five seconds at most: who is playing the computer changes without any table changing.
  if (listText && now - listAt < (listStale ? 500 : 5000)) return listText;
  const list = [];
  for (const { room } of rooms.values()) {
    if (!room.public) continue;
    const sum = room.summary();
    if (sum.here && !sum.idle) list.push(sum);
  }
  list.sort((a, b) => a.started - b.started);
  listStale = false; listAt = now;
  return (listText = JSON.stringify({ rooms: list.slice(0, 50), solo: soloCounts(), soloEvery: SOLO_EVERY, soloIdle: SOLO_IDLE }));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 32768) { reject(new Error('Request Too Large')); req.destroy(); } else chunks.push(c);
    });
    req.on('end', () => {
      let body;
      try { body = JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch (e) { return reject(new Error('Bad JSON')); }
      // Every request is one object: anything else (null, a list, a number) is not one of ours.
      if (!body || typeof body !== 'object' || Array.isArray(body)) return reject(new Error('Bad Request'));
      resolve(body);
    });
    req.on('error', reject);
  });
}

// What went wrong, for whoever asked. The engines say why a move is refused with a plain Error ("It Is
// Not Your Turn", "Wait for Go"), and so does this file ("Bad JSON"): those are meant for players, in
// Title Case as every toast is, and go to them as they are. Anything else (a TypeError, an error from Node with a code) is a fault here:
// it goes in the log, and the player is told only that something went wrong.
function failed(res, e) {
  const meant = e instanceof Error && Object.getPrototypeOf(e) === Error.prototype && !e.code;
  if (!meant) console.error(e && e.stack ? e.stack : e);
  if (!res.headersSent) send(res, meant ? 400 : 500, { error: meant ? e.message : 'Something Went Wrong: try again.' });
}

// Does a request's Origin name this site? Its public address, or (on a home network, or wherever
// PUBLIC_URL is not set) the address the request itself was sent to.
function ownOrigin(req) {
  const origin = String(req.headers.origin);
  if (PUBLIC_URL && origin === PUBLIC_URL) return true;
  try { return new URL(origin).host === String(req.headers.host || '').toLowerCase(); } catch (e) { return false; } // ("null", from a sandboxed frame or a file, is no site's)
}

// Whoever asks for /api/status with STATUS_TOKEN sees the server's numbers.
function statusAllowed(req) {
  const m = /^Bearer (\S+)$/.exec(String(req.headers.authorization || ''));
  return !!(STATUS_KEY && m && crypto.timingSafeEqual(STATUS_KEY, crypto.createHash('sha256').update(m[1]).digest()));
}

const validPid = (pid) => typeof pid === 'string' && /^[\w-]{8,40}$/.test(pid);

// A table by its code. Guessing codes runs the "miss" bucket dry, after which every lookup is refused
// without a look (so that a guess learns nothing), but for one: a player already at the table they
// name is no guesser, and plays on whatever else their address has been up to. (An office, a campus
// or a phone network is one address: a program guessing there must not put its neighbours' games out.)
function findRoom(res, addr, code, pid) {
  if (empty('miss', addr)) {
    const entry = typeof code === 'string' && typeof pid === 'string' ? rooms.get(code.toUpperCase()) : null;
    if (entry && entry.room.members.has(pid)) return entry;
    slowDown(res);
    return null;
  }
  const entry = lookUp(addr, code);
  if (!entry) { send(res, 404, { error: 'There Is No Table With That Code' }); return null; }
  return entry;
}
// The same for a page (an invitation's link, below), which is never refused: a code not found costs
// one from the bucket, and once it is dry the page goes out without looking.
function lookUp(addr, code) {
  if (empty('miss', addr)) return null;
  const entry = typeof code === 'string' ? rooms.get(code.toUpperCase()) : null; // (anything but a word is no table's code)
  if (!entry) allow('miss', addr);
  return entry || null;
}
// What an invitation says about its table: the game, whose table it is, how many are seated of how
// many seats, and whether its game has started or finished. Nothing about anyone but the host's name,
// which anyone with the link sees at the table anyway.
function tableFacts(room) {
  const sum = room.summary();
  return {
    code: room.code, gameId: room.gameId, style: sum.style, host: sum.host, players: sum.players, seats: sum.seats,
    started: sum.started, over: !!room.state && room.state.phase === 'gameOver', public: !!room.public,
  };
}

async function api(req, res, url) {
  const addr = addressOf(req);
  // A page on another site must not be able to make a visitor's browser post here. Browsers say where a
  // request came from; one that says nothing (an old browser, a script, a test) is taken as before.
  const from = req.headers['sec-fetch-site'];
  if (req.method === 'POST') {
    if (from && from !== 'same-origin' && from !== 'none') return send(res, 403, { error: 'Not From This Site' });
    // Older browsers say it in Origin instead (and send that with every post): it must be this site.
    if (req.headers.origin && !ownOrigin(req)) return send(res, 403, { error: 'Not From This Site' });
    // And every post is JSON, said so. A form on another site can post here without asking anyone,
    // but only as a form; JSON from another site needs a browser's permission first, which is never given.
    if (!/^application\/json\s*(?:;|$)/i.test(String(req.headers['content-type'] || ''))) return send(res, 415, { error: 'Send JSON' });
  }
  if (url.pathname === '/api/info') {
    if (!allow('page', addr)) return slowDown(res);
    // On a public site the machine's own network addresses are nobody's business.
    return send(res, 200, { ok: true, port: PORT, addresses: PUBLIC_URL || TRUST_PROXY ? [] : lanAddresses(), tip: TIP_URL || null });
  }

  if (url.pathname === '/api/rooms') { // public tables that still have someone at them
    if (!allow('page', addr)) return slowDown(res);
    return sendText(res, 200, roomList());
  }

  // Whether the server is up, for the check from outside (deploy/terraform/uptime.js, deploy/check.sh),
  // which needs only "ok". How busy it is (a few numbers, nothing about anyone) is for STATUS_TOKEN.
  if (url.pathname === '/api/status') {
    if (!allow('page', addr)) return slowDown(res);
    if (!statusAllowed(req)) return send(res, 200, { ok: true });
    return send(res, 200, { ok: true, tables: rooms.size, room: MAX_ROOMS, connected: streamsOpen, memory: Math.round(process.memoryUsage().rss / 1048576), up: Math.round(process.uptime()) });
  }

  if (url.pathname === '/api/results') { // finished games at public tables, newest first
    if (!allow('page', addr)) return slowDown(res);
    const game = url.searchParams.get('game');
    return send(res, 200, { results: results.latest(GAMES[game] ? game : null, 60) });
  }

  if (url.pathname === '/api/result') { // one finished public game, for a shared link to it
    if (!allow('page', addr)) return slowDown(res);
    const r = results.find(String(url.searchParams.get('id') || ''));
    return r ? send(res, 200, { result: r }) : send(res, 404, { error: 'That Result Is No Longer Kept' });
  }

  if (url.pathname === '/api/daily') { // a day's board: each player's best time for the day's scatter, or with ?game=solitaire the day's deal, ?game=flutter the Flutter, ?game=freecell or ?game=spider theirs
    if (!allow('page', addr)) return slowDown(res);
    const today = GAMES.pickup.today(), day = url.searchParams.get('day');
    const game = ['solitaire', 'flutter', 'pyramid', 'tripeaks', 'freecell', 'spider'].includes(url.searchParams.get('game')) ? url.searchParams.get('game') : 'pickup';
    return send(res, 200, Object.assign({ today, game }, daily[game].top(/^\d{4}-\d\d-\d\d$/.test(day || '') ? day : today, 50)));
  }

  if (url.pathname === '/api/table') { // a table by its code, for an invitation: its game, its host, how many are seated
    if (!allow('page', addr)) return slowDown(res);
    // (Posted, with the secret key the browser joins with: also whether a seat here is kept for that
    // browser, `seat`, for the way back to its table that the site's own pages show. The key is in the
    // post's body, as it is in 'join', never in an address.)
    const body = req.method === 'POST' ? (await readJson(req)) || {} : null;
    const entry = findRoom(res, addr, body ? body.code : url.searchParams.get('code'));
    if (!entry) return;
    return send(res, 200, body ? Object.assign(tableFacts(entry.room), { seat: entry.room.keeps(body.key) }) : tableFacts(entry.room));
  }

  if (url.pathname === '/api/solo' && req.method === 'POST') { // "I am playing this game against the computer" (or, with no game, "I have stopped")
    if (!allow('beat', addr)) return slowDown(res);
    const body = (await readJson(req)) || {};
    if (typeof body.id !== 'string' || !/^[A-Za-z0-9_-]{12,40}$/.test(body.id)) return send(res, 400, { error: 'Bad Mark' });
    if (body.game != null && !(typeof body.game === 'string' && Object.prototype.hasOwnProperty.call(GAMES, body.game))) return send(res, 400, { error: 'No Such Game' });
    soloBeat(body.id, body.game || null, body.away === true, addr);
    return send(res, 200, { ok: true });
  }

  if (url.pathname === '/api/seen' && req.method === 'POST') { // a page shown, or a game begun or finished: counted (stats.js)
    if (!allow('beat', addr)) return slowDown(res);
    return stats.hit(await readJson(req), req.headers.host) ? send(res, 200, { ok: true }) : send(res, 400, { error: 'Not Counted' });
  }

  if (url.pathname === '/api/create' && req.method === 'POST') {
    if (!allow('create', addr)) return slowDown(res);
    const body = await readJson(req);
    // (A game id that names no game is the default game, as an old page may ask for one since
    // renamed; one that is not even a name is a broken or hostile request.)
    if (body.gameId != null && typeof body.gameId !== 'string') return send(res, 400, { error: 'No Such Game' });
    const gives = roomFor(addr);
    if (gives === false) return send(res, 429, { error: 'Too Many Tables Are Open From Your Network: leave one and try again.' });
    // (A table of this address's own making way leaves room on a full server too.)
    if (!gives && !makeRoom()) return send(res, 503, { error: 'Too Many Tables Are Open Right Now: try again in a few minutes.' });
    const entry = newEntry(false, addr);
    const room = new Room(Object.assign({ code: newCode(), gameId: body.gameId, options: body.options, isPublic: body.public === true, quick: body.quick, hosted: true }, hooksFor(entry)));
    if (gives) forget(gives); // only now that the new table is certain
    addRoom(room, entry);
    return send(res, 200, { code: entry.room.code });
  }

  if (url.pathname === '/api/action' && req.method === 'POST') {
    if (!allow('action', addr)) return slowDown(res);
    const body = await readJson(req);
    // (What is not even the right kind of thing is refused before it is looked at any further.)
    if (typeof body.room !== 'string') return send(res, 400, { error: 'Bad Table Code' });
    const entry = findRoom(res, addr, body.room, body.pid);
    if (!entry) return;
    if (!validPid(body.pid)) return send(res, 400, { error: 'Bad Player ID' });
    if (body.action && body.action.type === 'join') cameFrom(entry, body.pid, addr);
    if (dealing(entry.room, body.pid, body.action) && !allow('deal', addr)) return slowDown(res);
    // (A hint at FreeCell is a search for a way through: so many at once from one address, then one a second.)
    if (LIMITS_ON && entry.room.game.searches && body.action && body.action.type === 'game' && body.action.action && body.action.action.type === 'hint' && !allow('hint', addr)) return slowDown(res, 'Too Many Hints at Once: wait a moment and ask again.');
    acting = addr;
    try {
      entry.room.handle(body.pid, body.action);
      return send(res, 200, { ok: true });
    } catch (e) {
      return failed(res, e);
    } finally { acting = null; }
  }

  if (url.pathname === '/api/events') {
    if (!allow('stream', addr)) return slowDown(res);
    const entry = findRoom(res, addr, url.searchParams.get('room'), url.searchParams.get('pid'));
    if (!entry) return;
    const pid = url.searchParams.get('pid');
    // Only someone who has joined the table (a seat, or watching) gets its updates.
    if (!validPid(pid) || !entry.room.members.has(pid)) return send(res, 403, { error: 'Join the Table First' });
    // A player already holding as many streams as they may is far more often a page whose old
    // connections died without a word (a phone that changed network) than one open in that many
    // tabs, so the newest is kept and the player's oldest is closed to make way, never the new one
    // refused: refusing it would leave the player reconnecting to a table they cannot reach.
    // The same for an address at its limit, when it is this player who holds one of its streams;
    // otherwise the address is refused, as somebody else's streams are not this player's to close.
    const mine = streamsFrom.get(addr);
    if (LIMITS_ON) {
      const held = entry.streams.get(pid);
      if (held && held.size >= PID_STREAMS) replaced(held.values().next().value.held);
      if (mine && mine.size >= MAX_STREAMS) {
        let oldest = null;
        for (const st of mine) if (st.pid === pid) { oldest = st; break; }
        if (!oldest) return slowDown(res, 'Too Many Tables Are Open From Your Network: leave one and try again.');
        replaced(oldest);
      }
      if (wideOf(addr) && (streamsNear.get(wideOf(addr)) || 0) >= MAX_STREAMS * WIDE) return slowDown(res, 'Too Many Tables Are Open From Your Network: leave one and try again.');
    }
    const near = wideOf(addr);
    if (near) streamsNear.set(near, (streamsNear.get(near) || 0) + 1);
    res.writeHead(200, Object.assign({
      'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive', 'X-Accel-Buffering': 'no',
    }, SECURE));
    cameFrom(entry, pid, addr);
    entry.used = true; entry.open++; streamsOpen++;
    if (entry.room.public || entry.alone) listStale = true;
    if (!streamsFrom.has(addr)) streamsFrom.set(addr, new Set());
    const from = streamsFrom.get(addr);
    res.write('retry: 1500\n\n');
    if (!entry.streams.has(pid)) entry.streams.set(pid, new Set());
    const set = entry.streams.get(pid);
    const ping = setInterval(() => feed(res, ': ping\n\n'), 15000);
    // Counted off once, whichever comes first: the page going, or the stream closed to make way.
    const st = { pid, res, shut() {
      if (st.done) return;
      st.done = true;
      clearInterval(ping);
      entry.open--; streamsOpen--; entry.quiet = entry.shut = Date.now();
      if (entry.room.public || entry.alone) listStale = true;
      from.delete(st);
      if (!from.size && streamsFrom.get(addr) === from) streamsFrom.delete(addr);
      if (near) { if (streamsNear.get(near) > 1) streamsNear.set(near, streamsNear.get(near) - 1); else streamsNear.delete(near); }
      set.delete(res);
      if (set.size) return;
      if (entry.streams.get(pid) === set) entry.streams.delete(pid); // (or a table would remember every player it ever had)
      entry.room.setConnected(pid, false);
    } };
    res.held = st; // (so the player's oldest can be found from their set at the table)
    from.add(st);
    set.add(res);
    entry.room.setConnected(pid, true);
    if (!res.sent) res.write(res.sent = `data: ${JSON.stringify(entry.room.viewFor(pid))}\n\n`); // (unless connecting has already told it: see push)
    req.on('close', st.shut);
    return;
  }

  send(res, 404, { error: 'Not Found' });
}

// ---------- the site's own files ----------
// A link on a busy front page means thousands of people asking for the same two dozen files in
// the same minute. So each file is read once and kept in memory, already compressed as small as
// it will go, and every visitor is handed the same bytes: nothing is read from disk, squeezed or
// copied per request, however many ask at once. A file that changes on disk is picked up within
// a second (it is looked at again at most that often), so editing one still shows on a reload.
const SQUASH = /\.(?:html|js|css|svg|txt)$/;
const KEEP = /\.(?:png|svg)$/;  // pictures: browsers and link previewers may keep these for a day without asking
const CHECK_MS = 1000;
const files = new Map();    // "/css/style.css" -> { at, mtime, size, type, cache, stamp, body, pages, versions }
const checking = new Map(); // files being looked at right now, so a burst of requests shares one look

// One thing to send, in each form a browser might accept.
function pack(raw, squash) {
  const body = { raw, tag: crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16), gz: null, br: null };
  if (squash && raw.length > 256) {
    // Squeezed twice. At once, quickly, so there is something small to send from the first request
    // (squeezing as hard as it will go takes a second and a half for the whole site, and while the
    // server did that before it listened, every restart was that much longer with nobody answered).
    // Then as small as it will go, off this thread, taking the quick one's place when it is done.
    const hint = { [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length };
    const gz = zlib.gzipSync(raw, { level: 6 });
    const br = zlib.brotliCompressSync(raw, { params: Object.assign({ [zlib.constants.BROTLI_PARAM_QUALITY]: 5 }, hint) });
    if (gz.length < raw.length) body.gz = gz;
    if (br.length < raw.length) body.br = br;
    const smaller = (kind) => (err, best) => { if (!err && best.length < (body[kind] || raw).length) body[kind] = best; };
    zlib.gzip(raw, { level: 9 }, smaller('gz'));
    zlib.brotliCompress(raw, { params: Object.assign({ [zlib.constants.BROTLI_PARAM_QUALITY]: 11 }, hint) }, smaller('br'));
  }
  return body;
}

// The scripts and the style sheet go out without their comments and spare white space (minify.js):
// about a quarter fewer characters, every line where it was. A script that would not parse afterwards
// is sent as it was written, with a line in the log: better large than broken.
function small(rel, raw) {
  const script = rel.endsWith('.js');
  if (!MINIFY || !(script || rel.endsWith('.css'))) return raw;
  try {
    const src = raw.toString('utf8'), out = script ? minify.js(src) : minify.css(src);
    if (script) new vm.Script(out, { filename: rel }); // (only reads it: nothing is run)
    return Buffer.from(out);
  } catch (e) {
    console.error(`not minified, sent as written: ${rel}: ${e.message}`);
    return raw;
  }
}

function keepFile(rel, stat, raw) {
  const f = {
    at: Date.now(), mtime: stat.mtimeMs, size: stat.size, squash: SQUASH.test(rel),
    type: TYPES[path.extname(rel)] || 'application/octet-stream',
    shared: KEEP.test(rel),
    cache: KEEP.test(rel) ? 'public, max-age=86400' : 'no-cache', // the rest: ask each time, download only what changed
    stamp: stat.mtime.toUTCString(), body: null, pages: new Map(),
  };
  f.body = rel === '/index.html' ? { raw } : pack(small(rel, raw), f.squash);
  files.set(rel, f);
  return f;
}

// The file as it is now, or null if there is no such file.
function fileFor(rel) {
  if (rel === BUNDLE) return bundleFile();
  const f = files.get(rel);
  if (f && Date.now() - f.at < CHECK_MS) return Promise.resolve(f);
  let job = checking.get(rel);
  if (job) return job;
  const file = path.join(ROOT, rel);
  // The look is a plain blocking call, on purpose. It takes microseconds, and on Linux the
  // asynchronous kind can cost a thousand times that: libuv hands it to io_uring, whose polling
  // thread then spins for 10 ms. Measured on the live server at a quarter of a core, for nothing.
  let stat;
  try { stat = fs.statSync(file); } catch (e) { files.delete(rel); return Promise.resolve(null); }
  if (!stat.isFile()) return Promise.resolve(null);
  if (f && f.mtime === stat.mtimeMs && f.size === stat.size) { f.at = Date.now(); return Promise.resolve(f); }
  job = fs.promises.readFile(file).then((raw) => keepFile(rel, stat, raw))
    .catch(() => { files.delete(rel); return null; }).finally(() => checking.delete(rel));
  checking.set(rel, job);
  return job;
}

// Read every file the site is made of before the first visitor arrives.
function warmFiles() {
  const names = ['/index.html', '/favicon.svg', '/favicon.ico', '/apple-touch-icon.png', '/icon-192.png', '/icon-512.png', '/manifest.webmanifest', '/og.png', '/robots.txt', '/indexnow.txt'];
  for (const dir of ['css', 'js', 'engine', 'og']) {
    try { for (const name of fs.readdirSync(path.join(ROOT, dir))) names.push(`/${dir}/${name}`); } catch (e) { /* no such folder */ }
  }
  for (const rel of names) {
    if (!STATIC.test(rel) || rel === BUNDLE) continue;
    try { const file = path.join(ROOT, rel), stat = fs.statSync(file); if (stat.isFile()) keepFile(rel, stat, fs.readFileSync(file)); } catch (e) { /* asked for later, answered then */ }
  }
  bundleFile();
}

// The page's scripts as one file. index.html names each in turn, as plain scripts, which is how the
// page works opened straight from disk. Served, the scripts it names in a row (all of them: the long
// words in engine/guidetext.js are not among them, as the app loads those itself) go out as one file,
// js/all.js: each made smaller just as when it is sent alone, in the same order, with a line before
// each naming it.
// One request instead of two dozen, and a sixth fewer bytes on the wire, since one file compresses
// better than many. It runs as the separate files did: each is one function that runs itself and
// leaves its work on window.CT (or CTUI), declaring nothing outside itself (test/scope.js holds them
// to that), so nothing in one can meet another. Should the whole not parse, the page names the files
// one by one instead: better slow than broken. BUNDLE=off does that too, for working on the scripts.
// The files themselves are still served under their own names (a page from before a deployment may ask).
// Deferred scripts are fetched at low priority, so the page asks for this one at high: it is what
// the page waits for.
const BUNDLE = '/js/all.js';
const BUNDLE_ON = process.env.BUNDLE !== 'off';
const RUN = /(?:<script src="(?:js|engine)\/[\w.-]+\.js" defer><\/script>\n){2,}/;
let bundled = { at: 0, key: '', f: null }, bundling = null;
function bundleFile() {
  if (!BUNDLE_ON) return Promise.resolve(null);
  if (Date.now() - bundled.at < CHECK_MS) return Promise.resolve(bundled.f);
  if (bundling) return bundling;
  bundling = (async () => {
    const page = await fileFor('/index.html');
    const run = page && RUN.exec(page.body.raw.toString());
    const names = run ? Array.from(run[0].matchAll(/src="([^"]+)"/g), (m) => m[1]) : [];
    const parts = await Promise.all(names.map((name) => fileFor('/' + name)));
    const key = run && parts.every(Boolean) ? parts.map((p) => p.body.tag).join('.') : '';
    if (key !== bundled.key) {
      let f = null;
      if (key) {
        // (The line break after each file ends a comment it might finish on; the semicolon, a
        // statement the next file's opening bracket would otherwise carry on.)
        const text = names.map((name, i) => `;// ${name}\n${parts[i].body.raw.toString()}\n`).join('');
        try {
          new vm.Script(text, { filename: BUNDLE.slice(1) }); // (only reads it: nothing is run)
          const mtime = Math.max(...parts.map((p) => p.mtime));
          f = { at: 0, mtime, size: text.length, squash: true, type: TYPES['.js'], shared: false, cache: 'no-cache', stamp: new Date(mtime).toUTCString(), body: pack(Buffer.from(text), true), pages: new Map() };
        } catch (e) {
          console.error(`the scripts are sent one by one, as together they do not parse: ${e.message}`);
        }
      }
      bundled = { at: 0, key, f };
    }
    bundled.at = Date.now();
    return bundled.f;
  })().catch(() => null).finally(() => { bundling = null; });
  return bundling;
}

// The page itself. Two things are written into it as it goes out. Link previews want the picture and
// the page as full addresses, so there is one copy per address the site is reached at (one, on a
// public site; a handful at most). And every file it loads is named with that file's fingerprint
// (js/all.js?v=3f2a..., and the long words the app loads itself, in data-words), which is what lets
// sendFile tell browsers to keep those files for a year without asking again: a changed file has a
// new name, and the page, which is always asked for, says so.
const LINKED = /\b(src|href|data-words)="((?:css|js|engine)\/[\w.-]+\.(?:js|css)|favicon\.svg|apple-touch-icon\.png)"/g;
// game: the game or way of playing one whose own page this is (/tripoley, /british-hearts), a page of
// games for a number of players (/card-games-for-two), MISSING for the page that says there is no such
// page, or null for the game list.
async function pageFor(f, origin, game) {
  const key = origin + '/' + (game ? game.path : '');
  // (Looked at again as often as any file is, and no more: in a rush, almost every request stops here.)
  if (Date.now() - (f.linkedAt || 0) < CHECK_MS && f.pages.has(key)) return f.pages.get(key);
  const html = guidePage(await pageHtml(f, origin), origin, game);
  let body = f.pages.get(key);
  if (body && body.html === html) return body;
  const keep = f.pages.size < 8 * (SITE_PAGES().length + 1);
  body = pack(Buffer.from(html), keep);
  body.html = html;
  if (keep) f.pages.set(key, body);
  return body;
}
async function pageHtml(f, origin) {
  if (Date.now() - (f.linkedAt || 0) < CHECK_MS && f.texts && f.texts.has(origin)) return f.texts.get(origin);
  if (!f.texts) f.texts = new Map();
  const all = await bundleFile(), tags = new Map();
  const text = all ? f.body.raw.toString().replace(RUN, `<script src="${BUNDLE.slice(1)}" defer fetchpriority="high"></script>\n`) : f.body.raw.toString();
  for (const m of text.matchAll(LINKED)) {
    if (tags.has(m[2])) continue;
    const linked = await fileFor('/' + m[2]);
    tags.set(m[2], linked ? linked.body.tag : '');
  }
  const versions = Array.from(tags.values()).join('.');
  if (f.versions !== versions) { f.pages.clear(); f.texts.clear(); f.versions = versions; } // a file changed: every copy is stale
  f.linkedAt = Date.now();
  if (f.texts.has(origin)) return f.texts.get(origin);
  const html = text
    .replace(LINKED, (all, attr, name) => (tags.get(name) ? `${attr}="${name}?v=${tags.get(name)}"` : all))
    .replace(/content="og\.png"/g, `content="${origin}/og.png"`)
    .replace('property="og:url" content=""', `property="og:url" content="${origin}/"`)
    .replace('rel="canonical" href=""', `rel="canonical" href="${origin}/"`)
    .replace(/"url": ""/g, `"url": "${origin}/"`)
    .replace(/"logo": "([\w.-]+)"/g, (all, name) => `"logo": "${origin}/${name}"`)
    .replace(/"@id": "#/g, `"@id": "${origin}/#`);
  if (f.texts.size < 8) f.texts.set(origin, html);
  return html;
}

// What a search engine reads without running a script, written into the page where the app will go
// (the app replaces it as it starts). The game list: a link to each game's page and to each way of
// playing one. A game's page (/tripoley), or a way of playing one (/british-hearts): its own title,
// description and address, what it is and how it is played, the rules a host can set, and structured
// data saying it is a game, for how many, and free.
const SUITS = { '♠': 'sS', '♥': 'sH', '♦': 'sD', '♣': 'sC' };
// (Each suit mark is followed by U+FE0E, as the app writes them (SYM in js/ui.js), so that a phone draws
// it as a letter in the page's own type and not as an emoji of another width.)
const suited = (text) => esc(text).replace(/[♠♥♦♣]/g, (x) => `<span class="${SUITS[x]}">${x}\uFE0E</span>`);
// at: what goes before a page's address in a link: nothing on a page at the top of the site, where the
// links are relative like the rest of the page's, and "/" on the page that says there is no such page,
// which can be at any depth (/a/b/c).
const item = (x, at = '') => `<li><a href="${at}${x.path}">${esc(x.name)}</a> <span>${esc(x.blurb)}</span></li>`;
// Every page is written as the app draws it, so that it does not move when the app takes over, and so
// that a page the app never takes over (About and Privacy, a page of games for a number of players)
// looks like the rest: the logo, as a heading (the game list) or small in the bar with the chevron,
// the way back to the game list (every other page); on the game list each game as a tile, with its
// cards (the drawing is beside its name in words, so it is hidden from screen readers, as in the
// app), set out by the style sheet as the app would at each width (.gamegrid.pre); the box for a
// table's code, which only the app can act on; and the same sheets of words and links under them.
// Join With a Code, a button in the app, is a link to that box until then: its address has a hyphen
// in it, so that the app, starting on it, does not take it for a table's code (CODE in js/app.js).
const LOGO = require('./js/logo.js').CT.logo.svg;
const LOGO_SHOWN = LOGO.replace('<svg ', '<svg aria-hidden="true" ');
// bar: the top of every page but the game list. title: the page's name beside the logo, its heading
// (Daily Deals, About and Privacy); a game's page has its heading under the bar.
const bar = (at, title) => `<header class="bar"><a class="icon back homelink" href="${at || './'}" aria-label="All Games: Dealer’s Left" title="All Games"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5 7.5 12l7 7"></path></svg><span class="barlogo">${LOGO_SHOWN}</span></a>${title ? `<h1 class="title">${esc(title)}</h1>` : ''}</header>`;
const CODE_BOX = 'join-with-a-code';
const codeJoin = () => `<form class="codejoin"><span class="flabel">Have a Table Code?</span><div class="row"><input name="code" type="text" maxlength="8" placeholder="Table Code" aria-label="Table Code" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn" type="submit">Join Table</button></div></form>`;
const SYM = { S: '♠\uFE0E', H: '♥\uFE0E', D: '♦\uFE0E', C: '♣\uFE0E' };
const cardTile = (c, i) => (c === 'XX' ? `<div class="card joker l${i + 1}" data-card="XX"><span class="idx"><b>★</b></span><span class="jname">Joker</span><span class="pip">★</span></div>`
  : `<div class="card ${c[1] === 'H' || c[1] === 'D' ? 'red' : 'black'} l${i + 1}" data-card="${c}"><span class="idx"><b>${c[0] === 'T' ? '10' : c[0]}</b><i>${SYM[c[1]]}</i></span><span class="pip">${SYM[c[1]]}</span></div>`);
const gameTile = (g) => `<a class="gamecard g-${g.id}" href="${g.path}"><span class="logo" aria-hidden="true">${g.cards.map(cardTile).join('')}</span><b>${esc(g.name)}</b><small>${esc(g.blurb)}</small></a>`;
const hubItem = (x, at = '') => `<li><a href="${at}${x.path}">${esc(x.name)}</a> <span>${esc(x.lead)}</span></li>`;
// The pages of games for a number of players: all of them, but one (the page they are listed on), or
// those a game or way of playing is on, for as many as can play it (on its page: a daily game, for one
// player, is on the page for one only).
// (None for a game on no such page: the app leaves the heading out then too.)
const HUB_LIST = (at, but, game) => {
  const list = game ? GUIDE.hubsFor(game) : GUIDE.HUBS.filter((x) => x !== but);
  return list.length ? `<h2>Card Games by Number of Players</h2>
<ul class="glist">${list.map((x) => hubItem(x, at)).join('')}</ul>
` : '';
};
// Structured data as a script element (a data block: nothing runs, so the page's rules allow it).
const ldBlock = (data) => `<script type="application/ld+json">\n${JSON.stringify(Object.assign({ '@context': 'https://schema.org' }, data)).replace(/</g, '\\u003c')}\n</script>`;
const LD = /<script type="application\/ld\+json">[\s\S]*?<\/script>/;
// The site, as every page's structured data names it (the game list's, in index.html, says the same).
const siteData = (home) => ({ '@type': 'WebSite', '@id': home + '#site', name: "Dealer’s Left", alternateName: ['Dealers Left', 'dealersleft.com'], url: home });
function gameData(origin, g) {
  const game = GUIDE.byId(g.id), url = `${origin}/${g.path}`, home = `${origin}/`;
  // (A daily game is found from Daily Deals; any other way of playing, from its game.)
  const trail = [[home, "Dealer’s Left"]].concat(g.daily ? [[`${origin}/${DAILY_HUB.path}`, 'Daily Deals']] : game !== g ? [[`${origin}/${game.path}`, game.name]] : [], [[url, g.name]]);
  return {
    '@graph': [
      siteData(home),
      Object.assign({
        // A game, and one played in the browser: a web application too, which is what search engines
        // look for to show a game as an app (its category, what it runs on and that it is free).
        '@type': ['VideoGame', 'WebApplication'], '@id': url + '#game', name: g.name, url, description: g.about,
        genre: 'Card game', gamePlatform: 'Web browser', applicationCategory: 'GameApplication', operatingSystem: 'Any, in a web browser',
        browserRequirements: 'Requires JavaScript',
        // Every game can be played against the computer, alone; all but the daily deal with others too.
        // (schema.org's names for the two ways of playing, written as the full addresses its rules ask for.)
        playMode: g.players[1] > 1 ? ['https://schema.org/SinglePlayer', 'https://schema.org/MultiPlayer'] : 'https://schema.org/SinglePlayer',
        numberOfPlayers: { '@type': 'QuantitativeValue', minValue: g.players[0], maxValue: g.players[1] },
        isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' },
        image: picture(origin, g), inLanguage: 'en', isPartOf: { '@id': home + '#site' },
      }, g.aka ? { alternateName: GUIDE.names(g) } : null),
      { '@type': 'BreadcrumbList', itemListElement: trail.map(([at, name], i) => ({ '@type': 'ListItem', position: i + 1, name, item: at })) },
    ],
  };
}
// The page at /path: a game's, a way of playing one, a page of games for a number of players, or About and Privacy.
const ABOUT_PAGE = { path: 'about' };
// The Daily Deals page (/daily): every daily game on one page, which the app draws at the same address.
const DAILY_HUB = { path: 'daily' };
// Other names people type or link to for a page that is here under its own: sent on to it, for good.
// /results and /privacy have no page of their own to search for, only a place in the app or on /about.
const ALIASES = {
  klondike: 'solitaire', 'klondike-solitaire': 'solitaire', patience: 'solitaire', 'solitaire-online': 'solitaire',
  'free-cell': 'freecell', 'freecell-solitaire': 'freecell', spider: 'spider-solitaire', pyramid: 'pyramid-solitaire',
  'tri-peaks': 'tripeaks', 'tripeaks-solitaire': 'tripeaks', 'daily-klondike': 'daily-solitaire',
  'texas-holdem': 'poker', 'texas-hold-em': 'poker', holdem: 'poker', 'hold-em': 'poker', 'texas-hold-em-poker': 'poker',
  omaha: 'pot-limit-omaha', plo: 'pot-limit-omaha', 'omaha-poker': 'pot-limit-omaha', 'stud-poker': 'seven-card-stud',
  '7-card-stud': 'seven-card-stud', '5-card-draw': 'five-card-draw', 'draw-poker': 'five-card-draw',
  'six-plus-holdem': 'short-deck-poker', 'short-deck': 'short-deck-poker',
  'black-maria': 'british-hearts', 'black-lady': 'hearts', 'hearts-card-game': 'hearts', 'omnibus': 'omnibus-hearts',
  'contract-bridge': 'bridge', minibridge: 'bridge', 'rubber-bridge': 'bridge', 'floating-bridge': 'singapore-bridge',
  shithead: 'shed', 'palace': 'shed', 'karma': 'shed', 'gin': 'gin-rummy', 'rummy-500-card-game': 'rummy-500',
  '500-rum': 'rummy-500', 'rummy-500s': 'rummy-500', 'contract': 'contract-rummy', liverpool: 'liverpool-rummy',
  shanghai: 'shanghai-rummy', kaluki: 'kalooki', 'kalooki-rummy': 'kalooki', michigan: 'tripoley', 'michigan-rummy': 'tripoley',
  '21': 'blackjack', 'twenty-one': 'blackjack', vingt: 'pontoon', 'vingt-et-un': 'pontoon', 'spanish-blackjack': 'spanish-21',
  'pickup-52': '52-pickup', 'fifty-two-pickup': '52-pickup', pickup: '52-pickup', '52pickup': '52-pickup',
  stud: 'seven-card-stud', pineapple: 'pineapple-poker', draw: 'five-card-draw',
  privacy: 'about', 'about-us': 'about', results: '#/results',
};
const aliasOf = (word) => (ALIASES[word] ? '/' + ALIASES[word] : null);
const sitePage = (at) => GUIDE.byPath(at) || GUIDE.hubByPath(at) || (at === ABOUT_PAGE.path ? ABOUT_PAGE : at === DAILY_HUB.path ? DAILY_HUB : null);
// Every page there is for search engines, by address ('' is the game list).
const SITE_PAGES = () => ['', ...GUIDE.GAMES.map((g) => g.path), ...GUIDE.VARIANTS.map((g) => g.path), ...GUIDE.HUBS.map((g) => g.path), DAILY_HUB.path, ABOUT_PAGE.path];
// A page's own link-preview picture (og/tripoley.png, drawn by deploy/og.js), or the site's.
const picture = (origin, g) => (g && fs.existsSync(path.join(ROOT, 'og', g.path + '.png')) ? `${origin}/og/${g.path}.png` : `${origin}/og.png`);
// A page's own title, description and address, in the page's head and its link-preview tags. url: null
// for a page that is not to be found by searching (the page that says there is no such page): no
// address of its own, and a line asking search engines to leave it out.
function retitle(html, origin, title, about, url) {
  html = html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(title)} · Dealer’s Left</title>${url ? '' : '\n<meta name="robots" content="noindex">'}`)
    .replace(/(<meta name="description" content=")[^"]*"/, (all, start) => `${start}${esc(about)}"`)
    .replace(/(<meta property="og:title" content=")[^"]*"/, (all, start) => `${start}${esc(title)} · Dealer’s Left"`)
    .replace(/(<meta property="og:description" content=")[^"]*"/, (all, start) => `${start}${esc(about)}"`);
  return url
    ? html.replace(`property="og:url" content="${origin}/"`, `property="og:url" content="${url}"`).replace(`rel="canonical" href="${origin}/"`, `rel="canonical" href="${url}"`)
    : html.replace(/<meta property="og:url"[^>]*>\n/, '').replace(/<link rel="canonical"[^>]*>\n/, '');
}

// A page with nothing to play on it (About and Privacy, a page of games for a number of players, or
// the page that says there is no such page) goes out without the app: it is only words and links, so
// it has nothing to wait for. It has the same bar as the app's pages, the chevron and the logo leading
// to the game list, and the same foot.
// at: "/" for a page that can be at any depth, so that its style sheet and icon are found from there.
// inside: what goes under the bar. title: the page's name in the bar, where that is its heading.
const MISSING = { path: ':404' };
// The foot of a page goes after main, not in it (it is not the page's own content), and after the
// words for a browser without JavaScript where there are any.
const AFTER_MAIN = /<\/main>\n(?:<noscript>[\s\S]*?<\/noscript>\n)?/;
function plainPage(html, at, inside, here, title) {
  return html
    .replace(/<!-- Plain scripts[^>]*-->\n/, '').replace(/<!-- data-words:[^>]*-->\n/, '').replace(/ data-words="[^"]*"/, '').replace(/<script src="[^"]*"[^>]*><\/script>\n/g, '').replace(/<noscript>[\s\S]*?<\/noscript>\n/, '')
    .replace(/(href=")((?:css|js)\/|favicon\.svg|apple-touch-icon\.png|manifest\.webmanifest)/g, (all, attr, name) => attr + at + name)
    .replace('<main id="app"></main>', () => `<main id="app"><div class="screen home lobby">
${bar(at, title)}
${inside}
</div></main>`)
    .replace(AFTER_MAIN, (all) => all + footer(at, here) + '\n')
    // (No app here to say the page was opened, for the site's numbers: this one line of script does.)
    .replace('</body>', () => `<script src="${at}js/seen.js" defer></script>\n</body>`);
}
// The foot of every page, as the app draws it (siteFoot in js/app.js): About and Privacy (but on that
// page itself), the Results page, and the tip link once there is one.
// at: as for plainPage.
const coffee = (label) => `${label} <span aria-hidden="true">\u2615</span><span class="vh"> (opens in a new tab)</span>`;
const footer = (at, here) => `<footer class="foot sitefoot"><p>${[
  here === ABOUT_PAGE ? null : `<a href="${at}about">About and Privacy</a>`,
  `<a href="${at || './'}#/results">Results</a>`,
].filter(Boolean).join(' · ')}</p>${TIP_URL ? `<a class="tip line" href="${esc(TIP_URL)}" target="_blank" rel="noopener noreferrer">${coffee('Enjoying the Games? Buy Me a Coffee')}</a>` : ''}</footer>`;

// The About and Privacy page (/about): what the site is and exactly what it keeps, in the words of
// engine/guide.js, set out as the app draws it at the same address when it is opened from the game
// list (aboutScreen in js/app.js). A plain page, like the pages of games for a number of players:
// there is nothing on it to play.
function aboutPage(html, origin, own) {
  const A = GUIDE.ABOUT, url = `${origin}/about`, home = `${origin}/`;
  const kept = (list) => `<ul>${list.map(([what, text]) => `<li><b>${esc(what)} </b>${esc(text)}</li>`).join('')}</ul>`;
  const sheet = (title, body) => `<div class="sheet prose"><h2>${esc(title)}</h2>${body}</div>`;
  const data = {
    '@graph': [
      siteData(home),
      { '@type': 'AboutPage', '@id': url + '#page', url, name: 'About and Privacy', inLanguage: 'en', isPartOf: { '@id': home + '#site' } },
    ],
  };
  return plainPage(retitle(html, origin, 'About and Privacy', "What Dealer’s Left is, and exactly what it keeps: no accounts, no cookies, no adverts and no tracking. Free card games in the browser.", url)
    .replace(LD, () => ldBlock(data)), '', `${sheet('About Dealer’s Left', `<p>${esc(A.lead)}</p>${TIP_URL ? `<p>${esc(A.tip)}</p><span class="tipwrap"><a class="tip" href="${esc(TIP_URL)}" target="_blank" rel="noopener noreferrer">${coffee('Buy Me a Coffee')}</a></span>` : ''}`)}
${sheet('What the Site Does Not Do', `<ul>${A.not.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`)}
${sheet('What the Server Keeps', `${kept(A.server)}<p>${esc(A.serverNote)}</p>`)}
${sheet('What Your Browser Keeps', `<p>${esc(A.browserLead)}</p>${kept(A.browser)}<p>${esc(A.browserNote)}</p>`)}${own ? '' : `
<div class="sheet"><h2>Card Games</h2>
<ul class="glist">${GUIDE.GAMES.map((x) => item(x)).join('')}</ul></div>`}`, ABOUT_PAGE, 'About and Privacy');
}

// A page of the games that suit a number of players (/card-games-for-two): how each plays with that
// many, with a link to its page and to the ways of playing it that suit that many too, and links to
// the pages for other numbers and to every game. The page for one links to Daily Deals as well.
// own: as for guidePage. Under each game, the ways of playing it (hubWays) that have no section of their
// own there and suit that many; on the page for one, all of them, since the computer takes the other
// seats, as it does for the game itself.
const hubWays = (hub, g) => (g !== GUIDE.byId(g.id) ? [] : GUIDE.variantsOf(g.id).filter((v) => !hub.games.some(([at]) => at === v.path)
  && (hub.count === 1 || (v.players[0] <= hub.count && v.players[1] >= hub.count))));
function hubPage(html, origin, hub, own) {
  const url = `${origin}/${hub.path}`, home = `${origin}/`;
  const games = hub.games.map(([at, text]) => [GUIDE.byPath(at), text]);
  const data = {
    '@graph': [
      siteData(home),
      {
        '@type': 'CollectionPage', '@id': url + '#page', url, name: hub.name, description: hub.about, inLanguage: 'en', isPartOf: { '@id': home + '#site' },
        mainEntity: { '@type': 'ItemList', itemListElement: games.map(([g], i) => ({ '@type': 'ListItem', position: i + 1, name: g.name, url: `${origin}/${g.path}` })) },
      },
      { '@type': 'BreadcrumbList', itemListElement: [[home, "Dealer’s Left"], [url, hub.name]].map(([at, name], i) => ({ '@type': 'ListItem', position: i + 1, name, item: at })) },
    ],
  };
  return plainPage(retitle(html, origin, hub.title, hub.about, url).replace(LD, () => ldBlock(data)), '', `<article class="guide">
<h1>${esc(hub.name)}</h1>
<p class="lead">${esc(hub.lead)}</p>
<p>${esc(hub.intro)}</p>
${games.map(([g, text]) => { const ways = hubWays(hub, g); return `<h2><a href="${g.path}">${esc(g.name)}</a></h2>
<p>${suited(text)}</p>
<p class="facts">${GUIDE.players(g)} · ${esc(g.blurb)}</p>${ways.length ? `
<h3>More Ways to Play ${esc(g.name)}</h3>
<ul class="glist">${ways.map((x) => item(x)).join('')}</ul>` : ''}`; }).join('\n')}
${hub.count === 1 ? `<h2><a href="${DAILY_HUB.path}">Daily Deals</a></h2>
<p>${esc(GUIDE.DAILY_DEALS.lead)} <a href="${DAILY_HUB.path}">All Daily Deals</a></p>
` : `<h2>Play With Friends</h2>
<p>${esc(GUIDE.FRIENDS)}</p>
`}${HUB_LIST('', hub)}${own ? '' : `<h2>All Card Games</h2>
<ul class="glist">${GUIDE.GAMES.map((x) => item(x)).join('')}</ul>`}
</article>`);
}

// The daily games, by board ('pickup' is the Daily Scatter's): each one's page in engine/guide.js, the
// day it began, what its Play button says, and what its board says with nobody on it.
const dailyWay = (id) => GUIDE.VARIANTS.find((v) => v.daily === id);
const dailyOrder = () => GUIDE.DAILY_DEALS.order.filter(dailyWay).concat(GUIDE.VARIANTS.filter((v) => v.daily && !GUIDE.DAILY_DEALS.order.includes(v.daily)).map((v) => v.daily));
const dailySince = (id) => (id === 'flutter' ? GAMES.pickup.flutterSince : GAMES[dailyWay(id).id].since);
const today = (id) => `Today’s ${dailyWay(id).name.replace(/^Daily /, '')}`, playToday = (id) => `Play ${today(id)}`;
const noneYet = (id) => `Nobody has ${DAY_WORDS[id][0]} yet. Be the first.`;
const howMany = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
// The day's boards for the daily games on a page, as /api/daily gives each one (the ten fastest), in
// a block of data the app reads as it starts (see js/app.js): the page it first draws then has the
// boards the server has just written into it, without asking for them, so nothing moves or is drawn
// twice. (A data block: nothing runs, so the page's rules allow it.)
const boardsBlock = (ids, day) => (ids.length ? `<script type="application/json" id="boards">${JSON.stringify(Object.fromEntries(ids.map((id) => [id, Object.assign({ today: day, game: id }, daily[id].top(day, 10))]))).replace(/</g, '\\u003c')}</script>` : '');

// The Daily Deals page (/daily), written as the app draws it (dailyScreen in js/app.js): a card for
// each daily game, in the app's order, with what it is, the day's fastest and how many have played, a
// link that plays it (#/daily/freecell, which the app acts on as it starts) and a link to its own
// page; under them, for searching, how the daily games work and each one's own sentence. The app adds
// each game's time today and its streak, which only the browser knows. Its scripts stay, as on a
// game's page.
function dailyHubPage(html, origin, own) {
  const url = `${origin}/daily`, home = `${origin}/`, ids = dailyOrder(), days = ids.map(dailyWay), day = GAMES.pickup.today(), D = GUIDE.DAILY_DEALS;
  const data = {
    '@graph': [
      siteData(home),
      {
        '@type': 'CollectionPage', '@id': url + '#page', url, name: 'Daily Deals', description: DAILY_ABOUT, inLanguage: 'en', isPartOf: { '@id': home + '#site' },
        mainEntity: { '@type': 'ItemList', itemListElement: days.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.name, url: `${origin}/${g.path}` })) },
      },
      { '@type': 'BreadcrumbList', itemListElement: [[home, "Dealer’s Left"], [url, 'Daily Deals']].map(([at, name], i) => ({ '@type': 'ListItem', position: i + 1, name, item: at })) },
    ],
  };
  // (own: without the day's times, which change every day.)
  const card = (id) => {
    const g = dailyWay(id), d = own ? null : daily[id].top(day, 10), first = d && d.top[0];
    return `<li class="sheet dcard"><h2 class="dhead">${esc(g.name)}</h2><p class="dstat">Not Played Yet</p><p class="hint">${esc(g.lead)}</p>${own ? '' : `<p class="hint dboard">${first ? `Fastest Today: ${esc(first.name)}, ${DAY_WORDS[id][1](first.ms)} · ${howMany(d.count, 'Player')}` : esc(noneYet(id))}</p>`}<div class="dbtns"><a class="btn primary" href="#/daily/${id}" aria-label="Play: ${esc(today(id))}">Play</a><a class="btn" aria-label="Previous Days: ${esc(g.name)}" href="${g.path}">Previous Days</a></div></li>`;
  };
  return retitle(html, origin, D.title, DAILY_ABOUT, url)
    .replace(LD, () => ldBlock(data))
    .replace('<main id="app"></main>', () => `<main id="app"><div class="screen home lobby wide">
${bar('', 'Daily Deals')}
<p class="hint dlead">${esc(D.lead)}</p>
<ul class="dgrid">
${ids.map(card).join('\n')}
</ul>
<div class="sheet">
<h2>How the Daily Deals Work</h2>
<p class="howto">${esc(D.how)}</p>
<ul class="glist dways">${days.map((g) => `<li><a href="${g.path}">${esc(g.name)}</a> <span>${esc(g.about)}</span></li>`).join('')}</ul>
${own ? '' : `<h2>All Card Games</h2>
<ul class="glist">${GUIDE.GAMES.map((x) => item(x)).join('')}</ul>
`}</div></div>${own ? '' : boardsBlock(ids, day)}</main>`)
    .replace(AFTER_MAIN, (all) => all + footer('') + '\n');
}
const DAILY_ABOUT = 'Free daily card game challenges: a new Solitaire, FreeCell, Spider, Pyramid, TriPeaks and 52 Pickup deal every day, the same for everyone, against the clock.';

// The page that says there is no such page, sent with that status, with a way to every page there is.
function missingPage(html, origin) {
  return plainPage(retitle(html, origin, 'Page Not Found', "There is no page at this address. Every game on Dealer’s Left is listed here.", null).replace(LD, ''), '/', `<article class="guide">
<h1>Page Not Found</h1>
<p>There is no page at this address: the link may be mistyped, or the page may have moved. Every game is still here.</p>
<ul class="glist">${GUIDE.GAMES.map((x) => item(x, '/')).join('')}</ul>
<h2>More Ways to Play</h2>
<ul class="glist">${GUIDE.VARIANTS.map((x) => item(x, '/')).join('')}</ul>
${HUB_LIST('/')}</article>`).replace(/<script src="[^"]*js\/seen\.js"[^>]*><\/script>\n/, ''); // (no page: nothing to count)
}

// A daily game's part of a page, as the app draws it (dailySheet in js/app.js), on its own page
// (/daily-freecell) and on its game's (/freecell): what it is, the button that plays the day's game,
// the day and its fastest times so far (so the page says something new each day), how many days there
// are to play again, and the way to Daily Deals. The day is the server's, UTC, as the board's is; each
// player's own deal arrives at their midnight, and the app draws their own day's.
function dailySheet(id, day) {
  const g = dailyWay(id), d = daily[id].top(day, 10), time = DAY_WORDS[id][1];
  const before = Math.min(3660, Math.max(0, Math.round((Date.parse(day + 'T12:00:00Z') - Date.parse(dailySince(id) + 'T12:00:00Z')) / 86400000)));
  return `<div class="sheet"><h2 class="dhead">${esc(g.name)}</h2>
<p class="hint lead">${esc(g.lead)}</p>
<div class="cta"><a class="btn primary big" href="#/daily/${id}">${esc(playToday(id))}</a></div>
<h3 class="bhead">Today’s Fastest<small>${esc(dateWords(day))}${d.count ? ` · ${howMany(d.count, 'Player')}` : ''}</small></h3>
${d.count ? `<ol class="dboard">${d.top.map((e, i) => `<li><span class="bn">${i + 1}</span><span class="bname">${esc(e.name)}</span><span class="bt">${time(e.ms)}</span></li>`).join('')}</ol>` : `<p class="hint">${esc(noneYet(id))}</p>`}
${before ? `<h3 class="bhead">Previous Days<small>${howMany(before, 'Day')}</small></h3>
<div class="more"><button class="btn small" type="button">Show Previous Days</button></div>
` : ''}<p class="dall"><a class="btn small" href="${DAILY_HUB.path}">All Daily Deals</a></p></div>`;
}
// A day as the app writes it on a board: Thu, 10 Dec 2026.
const dateWords = (day) => new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// The New Game panel on each game's page, as the app first draws it there: the rule sets and the
// players, with Customise the Rules shut beneath them, and what its buttons say. Only the app knows
// how to draw it (the rules are its own, SCHEMA in js/app.js), so it is drawn by the app, once, for
// every page, and kept in panels.json: `node deploy/panels.js` writes that file again, after a change
// to a game's rule sets, its players or the words about them. The server writes it into the page so
// that the Play button is where the app will put it; a page with none kept has the buttons alone.
let PANELS = {};
try { PANELS = JSON.parse(fs.readFileSync(path.join(ROOT, 'panels.json'), 'utf8')).pages || {}; } catch (e) { /* none kept */ }
// What the Play button says, and whether there is a table to host, where no panel is kept (the app's
// own rule: playText in js/app.js).
const alonePatience = (id) => ['solitaire', 'freecell', 'spider'].includes(id) || !!(GAMES[id] && GAMES[id].patience);
function playWords(g) {
  const n = (g.options && g.options.players) || ((GAMES[g.id] && GAMES[g.id].defaults) || {}).players, alone = alonePatience(g.id);
  return { play: alone && n === 1 ? 'Deal the Cards' : alone ? 'Race the Computer' : g.id === 'blackjack' ? 'Play Against the Dealer' : g.id === 'pickup' && n === 1 ? 'Play Against the Clock' : 'Play Against the Computer', host: !(alone && n === 1) };
}

// own: only what is the page's own, for the day its words last changed (see pageDates), and not the
// lists of other games on a game's page, a page of games for a number of players and About and Privacy,
// which change on every page whenever a game is added, nor the day's times. (The game list's own words
// are its list.)
function guidePage(html, origin, g, own) {
  if (g === MISSING) return missingPage(html, origin);
  if (g === ABOUT_PAGE) return aboutPage(html, origin, own);
  if (g === DAILY_HUB) return dailyHubPage(html, origin, own);
  if (g && g.games) return hubPage(html, origin, g, own);
  if (!g) {
    const list = { '@type': 'ItemList', name: 'Card Games', itemListElement: GUIDE.GAMES.concat(GUIDE.VARIANTS).map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, url: `${origin}/${x.path}` })) };
    return html
      .replace(LD, (all) => `${all}\n${ldBlock(list)}`)
      .replace('<main id="app"></main>', () => `<main id="app"><div class="screen home wide">
<div class="brand"><h1>${LOGO_SHOWN}<span class="vh">Dealer’s Left</span></h1>
<p class="tagline">Free Card Games Online, No Sign-Up</p>
<p class="tagline">Play against the computer, or host a table and share its link with friends.</p></div>
<nav class="quick" aria-label="More"><a href="#${CODE_BOX}">Join With a Code</a><a href="daily">Daily Deals</a><a href="#/results">Results</a><a href="about">About and Privacy</a></nav>
<div class="gamegrid pre">${GUIDE.GAMES.map(gameTile).join('')}</div>
<div class="sheet" id="${CODE_BOX}">${codeJoin()}</div>
<div class="sheet">
<h2>More Ways to Play</h2>
<ul class="glist">${GUIDE.VARIANTS.map((x) => item(x)).join('')}</ul>
${HUB_LIST('')}<h2>Play With Friends</h2>
<p class="howto">${esc(GUIDE.FRIENDS)}</p>
</div></div></main>`)
      .replace(AFTER_MAIN, (all) => all + footer('') + '\n');
  }
  // A game's page, or a way of playing one, written as the app draws it (gameScreen in js/app.js), sheet
  // for sheet: the day's game first on a daily game's own page, New Game with the rules as first drawn
  // (PANELS) and its buttons, a deal by number (FreeCell), the game's daily games, Join a Table, how to
  // play, tips, questions, playing with friends and the rules a host can set, and the site's other
  // pages. The buttons are links the app acts on as it starts (#/hearts/new, #/daily/freecell). What
  // only the browser knows (a record, a game in progress, the rules last chosen, the open tables) the
  // app adds.
  const game = GUIDE.byId(g.id), alone = g.players[1] === 1;
  const title = GUIDE.title(g), url = `${origin}/${g.path}`;
  const ways = [game].concat(GUIDE.variantsOf(game.id)).filter((x) => x !== g);
  const others = GUIDE.GAMES.filter((x) => x !== game);
  const tips = g.tips || game.tips || [], faq = g.faq || game.faq || []; // a way of playing without its own has its game's
  // A daily game's page is the day's game: "Play the Daily Spider Online", and its button "Play Today’s
  // Spider", as the app's says.
  const heading = g.daily ? `Play the ${g.name} Online` : `Play ${g.name} Online`;
  const named = g.daily ? `the ${g.name}` : g.name; // as the heading has it, in the headings beneath
  const day = GAMES.pickup.today(), dailies = own ? [] : GUIDE.VARIANTS.filter((v) => v.daily && v.id === game.id).map((v) => v.daily);
  const P = PANELS[g.path] || {}, words = P.play ? P : playWords(g);
  return retitle(html, origin, title, g.about, url)
    .replace(/(property="og:image" content="|name="twitter:image" content=")[^"]*"/g, (all, start) => `${start}${picture(origin, g)}"`)
    .replace(/(<meta property="og:image:alt" content=")[^"]*"/, (all, start) => `${start}${esc(g.name)}: ${esc(g.blurb)}, on a green card table"`)
    .replace(LD, () => ldBlock(gameData(origin, g)) + (faq.length ? '\n' + ldBlock(faqData(faq)) : ''))
    .replace('<main id="app"></main>', () => `<main id="app"><div class="screen home lobby">
${bar('')}
<div class="gtop"><h1>${esc(heading)}</h1>
<p class="lead">${esc(g.blurb)}</p></div>
<p class="facts">${GUIDE.players(g)} · ${alone ? 'Against the Clock' : 'Against the Computer or With Friends'} · Free, No Download, No Account</p>
${g.daily && !own ? dailySheet(g.daily, day) + '\n' : ''}<div class="sheet"><h2>New Game</h2>${P.panel || ''}<div class="cta"><a class="btn ${g.daily ? '' : 'primary '}big" href="#/${g.id}/new">${esc(words.play)}</a>${words.host ? `<a class="btn big" href="#/${g.id}/new">Host a Table for Friends</a>` : ''}</div></div>
${game.id === 'freecell' ? `<form class="sheet codejoin"><h2>Play a Deal by Number</h2><p class="hint lead">Microsoft’s FreeCell deals, 1 to ${GAMES.freecell.DEALS.toLocaleString('en-GB')}, dealt exactly as Windows deals them. All can be won but ${GAMES.freecell.UNSOLVABLE[0]}.</p><div class="row"><input name="deal" type="text" maxlength="5" placeholder="Deal Number" aria-label="Deal Number" autocomplete="off" inputmode="numeric"><button class="btn" type="submit">Play This Deal</button></div></form>
` : ''}${dailies.filter((id) => id !== g.daily).map((id) => dailySheet(id, day) + '\n').join('')}<div class="sheet"><h2>Join a Table</h2><p class="hint">No open ${esc(game.name)} tables right now. ${words.host ? 'Host one above, or join' : 'Join'} a private table with its code below.</p>${codeJoin()}</div>
<div class="sheet">
<h2>How to Play ${esc(named)}</h2>
<p class="leadlabel">${GUIDE.players(g)}. ${esc(g.blurb)}</p>
${g.aka ? `<p class="leadlabel aka">${esc(GUIDE.akaText(g))}</p>\n` : ''}${g.how.map((line) => `<p class="howto">${suited(line)}</p>`).join('\n')}
</div>
${tips.length ? `<div class="sheet">
<h2>Tips for Winning at ${esc(named)}</h2>
<ul class="howto tips">${tips.map((t) => `<li>${suited(t)}</li>`).join('')}</ul>
</div>
` : ''}${faq.length ? `<div class="sheet faq">
<h2>Questions About ${esc(named)}</h2>
${faq.map(([q, a]) => `<h3>${esc(q)}</h3>\n<p class="howto">${suited(a)}</p>`).join('\n')}
</div>
` : ''}${alone ? '' : `<div class="sheet">
<h2>Play With Friends</h2>
<p class="howto">${esc(GUIDE.FRIENDS)}</p>
${game.settings ? `<h2>Set Your Own Rules</h2>
<p class="howto">${suited(game.settings)}</p>
` : ''}</div>
`}<div class="sheet">
${ways.length ? `<h2>More Ways to Play ${esc(game.name)}</h2>
<ul class="glist">${ways.map((x) => item(x)).join('')}</ul>
` : ''}${own ? '' : `<h2>More Card Games</h2>
<ul class="glist">${others.map((x) => item(x)).join('')}</ul>
`}${HUB_LIST('', null, g)}</div>
<div class="more"><a class="btn" href="./#/results">${esc(game.name)} Results</a></div>
</div>${boardsBlock(dailies, day)}</main>`)
    .replace(AFTER_MAIN, (all) => all + footer('') + '\n');
}

// The questions on a game's page, as structured data.
const faqData = (faq) => ({ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

// Each daily game's page (/daily-solitaire, /daily-flutter) has today's game in it: the date and the
// day's fastest times so far, so the page says something new each day (see dailySheet), and so has its
// game's page and Daily Deals. (pageFor writes a page again when what it would say has changed, so a
// new time or a new day shows within a second.)
// DAILY_PAGES: the board each daily game's page shows, by its address.
const DAILY_PAGES = Object.fromEntries(GUIDE.VARIANTS.filter((v) => v.daily).map((v) => [v.path, v.daily]));
const dayTime = (ms) => { const t = Math.max(0, Math.floor(ms / 100)); return `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`; };
const secsTime = (ms) => `${(ms / 1000).toFixed(1)} Seconds`;
// What finishing each one is called, and how its times are written, as the app has them.
const DAY_WORDS = {
  solitaire: ['solved today’s deal', dayTime], pyramid: ['cleared today’s pyramid', dayTime], tripeaks: ['cleared today’s peaks', dayTime],
  freecell: ['solved today’s deal', dayTime], spider: ['solved today’s deal', dayTime],
  pickup: ['cleared today’s scatter', secsTime], flutter: ['cleared today’s Flutter', secsTime],
};

// The day any page's words last changed: the page itself, or engine/guide.js and engine/guidetext.js,
// where the words are. (A deployment rewrites only the files that changed, so their dates are when they
// were changed.) Each page's own day is worked out below; this is where a page with no record starts.
function wordsChanged() {
  let at = 0;
  for (const name of ['index.html', 'engine/guide.js', 'engine/guidetext.js']) { try { at = Math.max(at, fs.statSync(path.join(ROOT, name)).mtimeMs); } catch (e) { /* not there */ } }
  return new Date(at || Date.now()).toISOString().slice(0, 10);
}

// The day each page's own words last changed, for the sitemap. What a page says (its title, its
// description and what is written where the app goes, but not the fingerprints of its files, which
// change with every deployment, nor the lists of the site's other games that many pages share, which
// change on all of them when a game is added) is boiled down to a fingerprint, kept in DATA_DIR with
// the day it was first seen; a page that still says the same keeps its day, and one that says
// something new has today's. The first time, with nothing kept, every page has the day its words'
// files last changed. Worked out when the sitemap is asked for, once for each version of the page.
// (A daily game's page says something new every day, and the sitemap says so: those are left out.)
const DATES_FILE = path.join(DATA_DIR, 'page-dates.json');
let datesFrom = null, datesKept = null; // the version of the page they were worked out from, and { path: day }
function pageDates(f) {
  if (datesKept && datesFrom === f.mtime) return datesKept;
  let kept = null;
  try { const d = JSON.parse(fs.readFileSync(DATES_FILE, 'utf8')); if (d && d.v === 1 && d.pages && typeof d.pages === 'object') kept = d.pages; } catch (e) { /* none kept yet */ }
  const today = new Date().toISOString().slice(0, 10), start = kept ? today : wordsChanged(), raw = f.body.raw.toString();
  const next = {}, days = {};
  let changed = !kept;
  for (const p of SITE_PAGES()) {
    if (DAILY_PAGES[p]) continue;
    const html = guidePage(raw, '', p ? sitePage(p) : null, true);
    const words = [/<title>[^<]*<\/title>/, /<meta name="description" content="[^"]*"/, /<main id="app">[\s\S]*<\/main>/].map((re) => (re.exec(html) || [''])[0]).join('\n');
    const mark = crypto.createHash('sha256').update(words).digest('hex').slice(0, 16), was = kept && kept[p];
    next[p] = was && was.mark === mark && /^\d{4}-\d\d-\d\d$/.test(was.day) ? was : { mark, day: start };
    if (next[p] !== was) changed = true;
    days[p] = next[p].day;
  }
  if (changed && results.saving) {
    try { fs.writeFileSync(DATES_FILE + '.tmp', JSON.stringify({ v: 1, pages: next })); fs.renameSync(DATES_FILE + '.tmp', DATES_FILE); }
    catch (e) { console.error(`Could not keep the pages' dates (${e.code || e.message})`); }
  }
  datesFrom = f.mtime; datesKept = days;
  return days;
}

// A shared result (/?r=id): the same page, with the link preview saying who won and with what, and
// kept out of search engines (a page of other people's names, there for the link, not for searching).
const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
async function resultPage(f, origin, r) {
  const html = await pageHtml(f, origin), about = resultWords(r);
  // (Each is put in by a function, as in tablePage: written in as text, a "$" in a player's name
  // would be read as part of the pattern, "$1" or "$&".)
  return pack(Buffer.from(html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(about.title)} · Dealer’s Left</title>\n<meta name="robots" content="noindex">`)
    .replace(/(<meta name="description" content=")[^"]*"/, (all, start) => `${start}${esc(about.text)}"`)
    .replace(/(<meta property="og:title" content=")[^"]*"/, (all, start) => `${start}${esc(about.title)}"`)
    .replace(/(<meta property="og:description" content=")[^"]*"/, (all, start) => `${start}${esc(about.text)}"`)
    .replace(`property="og:url" content="${origin}/"`, () => `property="og:url" content="${origin}/?r=${esc(r.id)}"`)
    .replace(`rel="canonical" href="${origin}/"`, () => `rel="canonical" href="${origin}/?r=${esc(r.id)}"`)), false); // (as a table's: see tablePage)
}
// An invitation to a table (/?t=CODE, the link a host shares): the same page, with the link preview
// saying whose table it is and at which game, and kept out of search engines; the app opens the table's
// invitation. A code that is no table (or any code, once one address has looked up too many that were
// not: see lookUp) has a preview saying only that it is an invitation, so codes cannot be guessed here.
async function tablePage(f, origin, code, room) {
  const html = await pageHtml(f, origin), t = room && tableFacts(room), game = t && GUIDE.byId(t.gameId);
  const title = t ? `Join ${t.host ? t.host + '’s' : 'a'} ${NAMES[t.gameId] || t.gameId} Table` : 'Join a Table';
  const text = (t ? `${NAMES[t.gameId] || t.gameId} at Dealer’s Left, ${t.players} of ${t.seats} seated${t.over ? ', the game finished' : t.started ? ', in play' : ''}. ` : '')
    + 'Free card games in the browser: nothing to install, no account.';
  return pack(Buffer.from(html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(title)} · Dealer’s Left</title>\n<meta name="robots" content="noindex">`)
    .replace(/(<meta name="description" content=")[^"]*"/, (all, start) => `${start}${esc(text)}"`)
    .replace(/(<meta property="og:title" content=")[^"]*"/, (all, start) => `${start}${esc(t ? title : "Join a Table at Dealer’s Left")}"`)
    .replace(/(<meta property="og:description" content=")[^"]*"/, (all, start) => `${start}${esc(text)}"`)
    .replace(/(property="og:image" content="|name="twitter:image" content=")[^"]*"/g, (all, start) => `${start}${picture(origin, game)}"`)
    .replace(/(<meta property="og:image:alt" content=")[^"]*"/, (all, start) => (game ? `${start}${esc(game.name)}: ${esc(game.blurb)}, on a green card table"` : all))
    // (Its own address as its canonical link too: a browser's own Share button sends that, and a table
    // shared that way must be the table, not the game list.)
    .replace(`property="og:url" content="${origin}/"`, `property="og:url" content="${origin}/?t=${esc(code)}"`)
    .replace(`rel="canonical" href="${origin}/"`, `rel="canonical" href="${origin}/?t=${esc(code)}"`)), false);
}
// What a result says in a link preview: "Bertie Won at Tripoley", and everyone's score.
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
function resultWords(r) {
  const name = NAMES[r.game] || r.game, won = r.players.filter((p) => p.won).map((p) => p.name);
  const who = won.length ? `${won.length > 1 ? won.slice(0, -1).join(', ') + ' and ' : ''}${won[won.length - 1]} Won` : 'A Finished Game';
  const order = r.players.slice().sort((a, b) => (b.won - a.won) || (r.low || r.unit === 'Place' ? a.score - b.score : b.score - a.score));
  // (Blackjack, and Poker bought back into, are scored by how far ahead or behind the stake each player ended.)
  const score = (p) => (r.unit === 'Place' ? (p.score === r.players.length ? 'The Shed' : ordinal(p.score) + ' Out')
    : r.game === 'blackjack' || r.unit === 'Net Chips' ? (p.score > 0 ? `${p.score.toLocaleString('en-GB')} Ahead` : p.score < 0 ? `${(-p.score).toLocaleString('en-GB')} Behind` : 'Level')
    : `${p.score.toLocaleString('en-GB')} ${unitWord(r.unit, p.score)}`);
  return { title: `${who} at ${name}`, text: order.map((p) => `${p.name}: ${score(p)}`).join(' · ') };
}
// What a score is counted in, said for that many: "1 Pt", "2 Pts", "1 Chip". (The page has the same, in js/app.js.)
const unitWord = (unit, n) => { const u = unit || 'Pts'; return Math.abs(n) === 1 && /[^s]s$/.test(u) ? u.slice(0, -1) : u; };
const NAMES = Object.fromEntries(GUIDE.GAMES.map((g) => [g.id, g.name]));

// version: the ?v= the browser asked with, if any (see pageFor). status: 404 for the page that says
// there is no such page (never answered "not changed": that would not carry the status).
function sendFile(req, res, f, body, version, status = 200) {
  const accepts = String(req.headers['accept-encoding'] || '');
  let data = body.raw, coding = '';
  if (body.br && /\bbr\b/.test(accepts)) { data = body.br; coding = 'br'; }
  else if (body.gz && /\bgzip\b/.test(accepts)) { data = body.gz; coding = 'gzip'; }
  const tag = `"${body.tag}${coding ? '-' + coding : ''}"`;
  // Asked for by its fingerprint, and that is still the file: it can never change under that name.
  const fixed = version && version === body.tag;
  const headers = Object.assign({ 'Content-Type': f.type, 'Cache-Control': fixed ? 'public, max-age=31536000, immutable' : f.cache, ETag: tag }, SECURE);
  if (f.squash) headers.Vary = 'Accept-Encoding';
  if (f.shared) headers['Cross-Origin-Resource-Policy'] = 'cross-origin'; // a link preview shows the picture on somebody else's page
  const page = body !== f.body;
  if (!page) headers['Last-Modified'] = f.stamp; // (the page differs by address, so it goes by its tag alone)
  // Browsers ask again each time but only download a file that has changed.
  const had = req.headers['if-none-match'];
  const same = had ? String(had).split(',').some((t) => t.trim().replace(/^W\//, '') === tag) : !page && req.headers['if-modified-since'] === f.stamp;
  if (same && status === 200) { res.writeHead(304, headers); return res.end(); }
  if (coding) headers['Content-Encoding'] = coding;
  headers['Content-Length'] = data.length;
  res.writeHead(status, headers);
  res.end(req.method === 'HEAD' ? undefined : data);
}

// The address people reach the site at, for the link-preview tags (which need absolute addresses).
function originOf(req) {
  if (PUBLIC_URL) return PUBLIC_URL;
  const host = String(req.headers.host || '').replace(/[^\w.:\-\[\]]/g, '');
  const proto = TRUST_PROXY && req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  return host ? `${proto}://${host}` : '';
}

// Nothing at this address. A page (an address with no file ending, or one in .html) is answered with a
// page saying so, with links to every page there is, so a visitor following a mistyped or old link is
// not left at a dead end; a missing file (a script, a picture) with two words. Either way the status
// says there is nothing here, so search engines do not keep the address.
function notFound(req, res, url) {
  const plain = Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, SECURE);
  const page = (req.method === 'GET' || req.method === 'HEAD') && /^[^.]*$|\.html?$/.test(url.pathname.slice(url.pathname.lastIndexOf('/') + 1));
  if (!page) { res.writeHead(404, plain); return res.end('Not Found'); }
  fileFor('/index.html').then((f) => {
    if (!f) { res.writeHead(404, plain); return res.end('Not Found'); }
    return pageFor(f, originOf(req), MISSING).then((body) => sendFile(req, res, f, body, null, 404));
  }).catch(() => { if (!res.headersSent) { res.writeHead(404, plain); res.end('Not Found'); } });
}

const server = http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch (e) { res.writeHead(400, SECURE); return res.end(); }
  if (url.pathname.startsWith('/api/')) {
    api(req, res, url).catch((e) => failed(res, e));
    return;
  }
  const plain = Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, SECURE);
  if (!allow('page', addressOf(req))) { res.writeHead(429, Object.assign({ 'Retry-After': '5' }, plain)); return res.end('Too Many Requests: wait a moment and try again.'); }
  // The site's numbers, for whoever has the key to them (stats.js): a page nothing links to, never
  // kept by a browser or listed by a search engine. A wrong key is a page that is not there, and
  // guessing at keys runs the same bucket dry that guessing at table codes does.
  const numbers = /^\/stats\/([^/]+)$/.exec(url.pathname);
  if (numbers && (req.method === 'GET' || req.method === 'HEAD')) {
    if (empty('miss', addressOf(req))) { res.writeHead(429, Object.assign({ 'Retry-After': '5' }, plain)); return res.end('Too Many Requests: wait a moment and try again.'); }
    if (stats.opens(numbers[1])) {
      const names = {};
      for (const id of Object.keys(GAMES)) names[id] = (GUIDE.byId(id) || {}).name || GAMES[id].name || id;
      const body = Buffer.from(statsPage(stats, url.searchParams.get('days'), names));
      res.writeHead(200, Object.assign({}, SECURE, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': body.length, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' }));
      return res.end(req.method === 'HEAD' ? undefined : body);
    }
    allow('miss', addressOf(req)); // (a wrong key is a guess, and guesses run out)
    return notFound(req, res, url);
  }
  // Each page has one address. /Tripoley, /tripoley/ and /index.html are sent on to /tripoley and /,
  // for good, so that a search engine sees one page where a mistyped or old link might suggest two.
  if (req.method === 'GET' || req.method === 'HEAD') {
    const p = url.pathname, word = /^\/([A-Za-z0-9-]+)\/?$/.exec(p);
    const to = p === '/index.html' ? '/' : word && sitePage(word[1].toLowerCase()) ? '/' + word[1].toLowerCase() : word ? aliasOf(word[1].toLowerCase()) : null;
    if (to && to !== p) { res.writeHead(301, Object.assign({ Location: to.replace(/(?=#|$)/, url.search), 'Cache-Control': 'public, max-age=86400' }, plain)); return res.end(); }
  }
  // A game's own page (/tripoley), or a way of playing one (/british-hearts), is the page itself, with its
  // words written in; a page of games for a number of players (/card-games-for-two) is written from it.
  const game = /^\/[a-z0-9-]+$/.test(url.pathname) ? sitePage(url.pathname.slice(1)) : null;
  const rel = url.pathname === '/' || game ? '/index.html' : url.pathname;
  // For search engines: where the site's pages are (the game list, each game's own page, each way of
  // playing one and each page of games for a number of players), and when their words last changed.
  if ((rel === '/sitemap.xml' || rel === '/robots.txt') && (req.method === 'GET' || req.method === 'HEAD')) {
    const origin = originOf(req);
    return Promise.all([fileFor('/robots.txt'), rel === '/sitemap.xml' ? fileFor('/index.html') : null]).then(([f, page]) => {
      const days = page ? pageDates(page) : {};
      const text = rel === '/robots.txt'
        ? (f ? f.body.raw.toString() : 'User-agent: *\nDisallow: /api/\n').trimEnd() + (origin ? `\n\nSitemap: ${origin}/sitemap.xml\n` : '\n')
        : `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${SITE_PAGES().map((p) => `  <url><loc>${esc(origin)}/${p}</loc><lastmod>${DAILY_PAGES[p] ? GAMES.pickup.today() : days[p] || wordsChanged()}</lastmod>${DAILY_PAGES[p] ? '<changefreq>daily</changefreq>' : ''}</url>\n`).join('')}</urlset>\n`;
      res.writeHead(200, Object.assign({}, plain, { 'Content-Type': rel === '/robots.txt' ? 'text/plain; charset=utf-8' : 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }));
      res.end(req.method === 'HEAD' ? undefined : text);
    }).catch(() => { if (!res.headersSent) { res.writeHead(404, plain); res.end('Not Found'); } });
  }
  if (!STATIC.test(rel) || (req.method !== 'GET' && req.method !== 'HEAD')) return notFound(req, res, url);
  fileFor(rel).then((f) => {
    if (!f) return notFound(req, res, url);
    if (rel !== '/index.html') return sendFile(req, res, f, f.body, url.searchParams.get('v'));
    const shared = !(game && (game.games || game === ABOUT_PAGE || game === DAILY_HUB)) && /^[a-z0-9]{6,40}$/.test(url.searchParams.get('r') || '') ? results.find(url.searchParams.get('r')) : null;
    if (shared) return resultPage(f, originOf(req), shared).then((body) => sendFile(req, res, f, body));
    const invite = !game && /^[A-Za-z]{4,8}$/.test(url.searchParams.get('t') || '') ? url.searchParams.get('t').toUpperCase() : null;
    if (invite) { const entry = lookUp(addressOf(req), invite); return tablePage(f, originOf(req), invite, entry && entry.room).then((body) => sendFile(req, res, f, body)); }
    return pageFor(f, originOf(req), game).then((body) => sendFile(req, res, f, body));
  }).catch(() => { if (!res.headersSent) { res.writeHead(404, plain); res.end('Not Found'); } });
});

// Forget tables nobody has touched for a few hours.
setInterval(() => {
  const now = Date.now();
  for (const entry of rooms.values()) {
    const stale = entry.used ? now - Math.max(entry.room.touched, entry.quiet) > IDLE_MS : now - entry.created > UNUSED_MS;
    if (!entry.open && stale) forget(entry);
  }
  for (const [key, b] of buckets) if (now - b.at > 10 * 60 * 1000) buckets.delete(key);
  // (A day's board takes times for about two days, as the date moves round the world: its count of lines by address is kept for three.)
  const longAgo = new Date(now - 3 * 86400000).toISOString().slice(0, 10);
  for (const key of boardLines.keys()) if (key.split(' ')[1] < longAgo) boardLines.delete(key);
  results.flush(); // anything that could not be written earlier (a full disk, say)
  if (tablesDirty) saveTables(); // so that even a crash loses at most the last minute of play
}, 60 * 1000).unref();

warmFiles();
const restored = loadTables();

// Behind a proxy, connections are the proxy's own and are kept for reuse: this side must not be
// the one to hang up first, or a request sent at the wrong moment is lost (Caddy keeps an idle
// connection for two minutes).
if (TRUST_PROXY) { server.keepAliveTimeout = 130 * 1000; server.headersTimeout = 135 * 1000; }

server.listen(PORT, HOST, () => {
  const port = server.address().port;
  console.log("\n  Dealer’s Left is running\n");
  console.log(`  This computer:   http://localhost:${port}`);
  console.log(`  Results kept in: ${results.saving ? results.file : 'memory only (nowhere to save them)'}`);
  if (restored) console.log(`  Tables restored: ${restored}`);
  if (PUBLIC_URL) console.log(`  Public address:  ${PUBLIC_URL}`);
  else if (HOST !== '127.0.0.1' && HOST !== 'localhost') for (const a of lanAddresses()) console.log(`  On your network: http://${a}:${port}`);
  console.log('\n  Host a table in the browser, then share its link with the other players.\n');
});

// Being stopped (a redeployment, a reboot): results are already on disk; the tables in play are
// saved now, and the next start picks them up.
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { saveTables(); results.flush(); stats.flush(); process.exit(0); });
