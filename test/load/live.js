// live.js <https address> [handshake rates, e.g. 25,50,100,200]: measures a deployed site from outside, through
// Caddy and TLS, which the other scripts here never touch. It keeps inside what one address is allowed
// (see LIMITS in server.js), so it cannot show a crowd: it shows what each new visitor costs, which is the
// figure to multiply. Watch the processor on the instance while it runs (README.md says how).
//   node test/load/live.js https://dealersleft.com
// It makes one solo table, which closes by itself a minute after the run. Pick a quiet moment all the same.
const https = require('https'), L = require('./lib.js');
const BASE = new URL(process.argv[2] || '');
if (BASE.protocol !== 'https:') throw new Error('usage: node live.js https://the.site [rates]');
const RATES = (process.argv[3] || '25,50,100,200').split(',').map(Number).filter(Boolean);
const now = () => Number(process.hrtime.bigint()) / 1e6;
const count = (o, k) => { o[k] = (o[k] || 0) + 1; };
const say = (phase, o) => console.log(JSON.stringify(Object.assign({ phase, at: Math.round(Date.now() / 1000) }, o)));

// One request. agent false: its own connection and a full TLS handshake, like a visitor never seen before.
function req(method, path, body, headers, agent) {
  return new Promise((resolve) => {
    const t0 = now(), data = body == null ? null : Buffer.from(JSON.stringify(body));
    const h = Object.assign({ 'Accept-Encoding': 'br' }, headers);
    if (data) { h['Content-Type'] = 'application/json'; h['Content-Length'] = data.length; }
    const r = https.request({ host: BASE.hostname, port: BASE.port || 443, method, path, headers: h, agent: agent || false, timeout: 15000 }, (res) => {
      let n = 0; const chunks = [];
      res.on('data', (c) => { n += c.length; if (chunks.length < 32) chunks.push(c); });
      res.on('end', () => resolve({ status: res.statusCode, bytes: n, ms: now() - t0, text: () => Buffer.concat(chunks).toString() }));
      res.on('error', (e) => resolve({ status: 0, err: e.code || e.message, ms: now() - t0 }));
    });
    r.on('timeout', () => r.destroy(new Error('timeout')));
    r.on('error', (e) => resolve({ status: 0, err: e.code || e.message, ms: now() - t0 }));
    r.end(data || undefined);
  });
}

// New connections at a steady rate, each a full handshake and one small request.
async function handshakes(rate, secs) {
  const lat = [], status = {}, jobs = [], t0 = now(), total = rate * secs;
  for (let i = 0; i < total; i++) {
    const due = t0 + (i * 1000) / rate, wait = due - now();
    if (wait > 0) await L.sleep(wait);
    jobs.push(req('GET', '/api/status', null, { Connection: 'close' }).then((r) => { count(status, r.status || r.err); if (r.status) lat.push(r.ms); }));
  }
  await Promise.all(jobs);
  say('handshakes', { perSecond: rate, seconds: secs, achievedPerSecond: +(total / ((now() - t0) / 1000)).toFixed(1), status, ms: L.stats(lat) });
}

// The page's files over connections kept open, paced to stay inside the allowance: what a file costs to serve.
async function files(perSecond, secs) {
  const list = L.pageFiles(), agent = new https.Agent({ keepAlive: true, maxSockets: 6 });
  const lat = [], status = {}, jobs = []; let bytes = 0; const t0 = now(), total = perSecond * secs;
  for (let i = 0; i < total; i++) {
    const wait = t0 + (i * 1000) / perSecond - now();
    if (wait > 0) await L.sleep(wait);
    jobs.push(req('GET', list[i % list.length], null, null, agent).then((r) => { count(status, r.status || r.err); bytes += r.bytes || 0; if (r.status) lat.push(r.ms); }));
  }
  await Promise.all(jobs); agent.destroy();
  say('files', { perSecond, seconds: secs, status, kbPerSecond: Math.round(bytes / 1024 / secs), ms: L.stats(lat) });
}

// So many people arriving in the same instant, each on a new connection, each fetching the whole page.
async function arrivals(n) {
  const list = L.pageFiles(), status = {}; let bytes = 0;
  const one = async () => {
    const agent = new https.Agent({ keepAlive: true, maxSockets: 6 }), t0 = now();
    const first = await req('GET', '/', null, null, agent); count(status, first.status || first.err); bytes += first.bytes || 0;
    await Promise.all(list.slice(1).map((f) => req('GET', f, null, null, agent).then((r) => { count(status, r.status || r.err); bytes += r.bytes || 0; })));
    agent.destroy();
    return now() - t0;
  };
  const t0 = now(), took = await Promise.all(Array.from({ length: n }, one));
  say('arrivals', { visitorsAtOnce: n, filesEach: list.length, status, kbEach: Math.round(bytes / 1024 / n), wholePageMs: L.stats(took), allDoneMs: Math.round(now() - t0) });
}

// A table of one with its event stream open, and moves sent at a steady rate: what a player feels.
async function play(perSecond, secs) {
  const agent = new https.Agent({ keepAlive: true, maxSockets: 4 }), pid = 'liveprobe' + Date.now();
  const made = await req('POST', '/api/create', { gameId: 'pickup', options: { players: 1 }, public: false }, null, agent);
  if (made.status !== 200) return say('play', { error: 'no table', status: made.status });
  const code = JSON.parse(made.text()).code;
  await req('POST', '/api/action', { room: code, pid, action: { type: 'join', name: 'Probe' } }, null, agent);
  let msgs = 0;
  const stream = https.request({ host: BASE.hostname, port: BASE.port || 443, path: `/api/events?room=${code}&pid=${pid}`, agent: false }, (res) => res.on('data', () => { msgs++; }));
  stream.on('error', () => {}); stream.end();
  await L.sleep(1000);
  const lat = [], status = {}, jobs = [], t0 = now(), total = perSecond * secs;
  for (let i = 0; i < total; i++) {
    const wait = t0 + (i * 1000) / perSecond - now();
    if (wait > 0) await L.sleep(wait);
    jobs.push(req('POST', '/api/action', { room: code, pid, action: { type: 'here' } }, null, agent).then((r) => { count(status, r.status || r.err); if (r.status === 200) lat.push(r.ms); }));
  }
  await Promise.all(jobs);
  await req('POST', '/api/action', { room: code, pid, action: { type: 'leave' } }, null, agent);
  stream.destroy(); agent.destroy();
  say('play', { movesPerSecond: perSecond, seconds: secs, status, streamMessages: msgs, ms: L.stats(lat) });
}

// Can the allowance be dodged by claiming to be somebody else? Every request names a different address in
// X-Forwarded-For. If the limits hold, about 600 are answered and the rest are refused with 429.
async function dodge(n) {
  const agent = new https.Agent({ keepAlive: true, maxSockets: 24 }), status = {};
  await Promise.all(Array.from({ length: n }, (_, i) => req('GET', '/api/status', null, { 'X-Forwarded-For': L.ip(5000 + i) }, agent).then((r) => count(status, r.status || r.err))));
  agent.destroy();
  say('dodge', { requests: n, eachClaimingAnotherAddress: true, status, limitsHold: (status[429] || 0) > 0 });
}

(async () => {
  const first = await req('GET', '/api/status');
  say('start', { site: BASE.origin, status: first.status, server: first.status === 200 ? JSON.parse(first.text()) : null, oneHandshakeMs: Math.round(first.ms) });
  if (first.status !== 200) return;
  await play(40, 10);
  await files(45, 20);
  await L.sleep(12000); // let the allowance fill again
  await arrivals(20);
  await L.sleep(12000);
  for (const rate of RATES) { await handshakes(rate, 10); await L.sleep(3000); }
  await L.sleep(12000);
  await dodge(900);
  await L.sleep(3000);
  const last = await req('GET', '/api/status');
  say('end', { status: last.status, server: last.status === 200 ? JSON.parse(last.text()) : null });
})();
