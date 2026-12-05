#!/usr/bin/env node
// Card Table server: serves the page and hosts shared tables. No dependencies.
//   node server.js            then open the printed address; share the LAN one with other players.
// Updates go out over Server-Sent Events, moves come in as small JSON POSTs.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { Room } = require('./engine/room.js');

const PORT = Number(process.env.PORT) || 8377;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;
const MAX_ROOMS = 500;
const IDLE_MS = 3 * 60 * 60 * 1000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const STATIC = /^\/(?:index\.html|favicon\.svg|(?:css|js|engine)\/[\w.-]+\.(?:js|css))$/;

const rooms = new Map(); // code -> { room, streams: Map(pid -> Set(res)) }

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

function push(entry) {
  for (const [pid, set] of entry.streams) {
    if (!set.size) continue;
    const data = `data: ${JSON.stringify(entry.room.viewFor(pid))}\n\n`;
    for (const res of set) res.write(data);
  }
}

function send(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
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

async function api(req, res, url) {
  if (url.pathname === '/api/info') {
    return send(res, 200, { ok: true, port: PORT, addresses: lanAddresses() });
  }

  if (url.pathname === '/api/rooms') { // public tables that still have someone at them
    const list = [];
    for (const { room } of rooms.values()) {
      if (!room.public) continue;
      const sum = room.summary();
      if (sum.here) list.push(sum);
    }
    list.sort((a, b) => a.started - b.started);
    return send(res, 200, { rooms: list.slice(0, 50) });
  }

  if (url.pathname === '/api/create' && req.method === 'POST') {
    const body = await readJson(req);
    if (rooms.size >= MAX_ROOMS) return send(res, 503, { error: 'Too many tables are open right now' });
    const entry = { streams: new Map() };
    entry.room = new Room({ code: newCode(), gameId: body.gameId, options: body.options, isPublic: body.public === true, quick: body.quick === true, onUpdate: () => push(entry) });
    rooms.set(entry.room.code, entry);
    return send(res, 200, { code: entry.room.code });
  }

  if (url.pathname === '/api/action' && req.method === 'POST') {
    const body = await readJson(req);
    const entry = rooms.get(String(body.room || '').toUpperCase());
    if (!entry) return send(res, 404, { error: 'That table no longer exists' });
    if (!validPid(body.pid)) return send(res, 400, { error: 'Bad player id' });
    try {
      entry.room.handle(body.pid, body.action);
      return send(res, 200, { ok: true });
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  }

  if (url.pathname === '/api/events') {
    const entry = rooms.get(String(url.searchParams.get('room') || '').toUpperCase());
    const pid = url.searchParams.get('pid');
    if (!entry || !validPid(pid)) return send(res, 404, { error: 'That table no longer exists' });
    res.writeHead(200, {
      'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive', 'X-Accel-Buffering': 'no',
    });
    res.write('retry: 1500\n\n');
    if (!entry.streams.has(pid)) entry.streams.set(pid, new Set());
    const set = entry.streams.get(pid);
    set.add(res);
    entry.room.setConnected(pid, true);
    res.write(`data: ${JSON.stringify(entry.room.viewFor(pid))}\n\n`);
    const ping = setInterval(() => res.write(': ping\n\n'), 15000);
    req.on('close', () => {
      clearInterval(ping);
      set.delete(res);
      if (!set.size) entry.room.setConnected(pid, false);
    });
    return;
  }

  send(res, 404, { error: 'Not found' });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    api(req, res, url).catch((e) => { if (!res.headersSent) send(res, 400, { error: e.message }); });
    return;
  }
  const rel = url.pathname === '/' ? '/index.html' : url.pathname;
  if (!STATIC.test(rel) || (req.method !== 'GET' && req.method !== 'HEAD')) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('Not found');
  }
  fs.readFile(path.join(ROOT, rel), (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(rel)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});

// Forget tables nobody has touched for a few hours.
setInterval(() => {
  const now = Date.now();
  for (const [code, entry] of rooms) {
    const watched = [...entry.streams.values()].some((set) => set.size);
    if (!watched && now - entry.room.touched > IDLE_MS) { clearTimeout(entry.room.timer); rooms.delete(code); }
  }
}, 10 * 60 * 1000).unref();

server.listen(PORT, HOST, () => {
  console.log('\n  Card Table is running\n');
  console.log(`  This computer:   http://localhost:${PORT}`);
  for (const a of lanAddresses()) console.log(`  On your network: http://${a}:${PORT}`);
  console.log('\n  Host a table in the browser, then share its link with the other players.\n');
});
