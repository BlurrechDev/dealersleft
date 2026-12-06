// rooms.js <N> <grabIntervalMs> : N solo Daily Scatter tables, one joined player each holding an event stream,
// measured idle and while every table is being played. Each player has its own address (X-Forwarded-For), as behind Caddy.
const L = require('./lib.js'); const fs = require('fs'); const { execSync } = require('child_process');
const N = Number(process.argv[2]) || 2000, GRAB = Number(process.argv[3]) || 400, SKIP_PLAY = process.argv[4] === 'noplay';
const OBS = process.env.OBS_LOG;
if (!OBS) throw new Error('rooms.js reads the measurements observe.js writes: run it through run.sh, or set OBS_LOG');
const spid = L.serverPid();
const mem = async (label) => { execSync(`kill -USR2 ${spid}`); await L.sleep(400); const line = fs.readFileSync(OBS, 'utf8').trim().split('\n').filter((l) => l.includes('"k":"mem"')).pop(); const m = JSON.parse(line); console.log('MEM', label, JSON.stringify({ rss: m.rss, heapUsed: m.heapUsed, heapTotal: m.heapTotal, external: m.external, handles: m.handles })); return m; };
const cpuOver = async (ms) => { const a = L.ps(spid); const t = Date.now(); await L.sleep(ms); const b = L.ps(spid); return +(((b.cpuSec - a.cpuSec) / ((Date.now() - t) / 1000)) * 100).toFixed(1); };
const opts = { scoring: 'one', players: 1, rounds: 1, daily: true };
const T = { create: [], join: [], stream: [], start: [], grab: [] }; const errs = {};
const bad = (what, r) => { const k = `${what}:${r.status || r.err}`; errs[k] = (errs[k] || 0) + 1; };
const rooms = []; let cards = null, sseBytes = 0;
async function visitor(i, full) {
  const h = { 'X-Forwarded-For': L.ip(100000 + i) }, pid = 'p' + String(i).padStart(11, '0'), t0 = process.hrtime.bigint();
  if (full) { // the page's files first, as a browser new to the site would fetch them
    for (const f of full) { const r = await L.req('GET', f, null, h); if (r.status !== 200) bad('static', r); }
    await L.req('GET', '/api/info', null, h); await L.req('GET', '/api/daily', null, h);
  }
  let r = await L.req('POST', '/api/create', { gameId: 'pickup', options: opts, public: false }, h);
  if (r.status !== 200) { bad('create', r); return { fail: r }; } T.create.push(r.ms);
  const code = JSON.parse(r.text()).code;
  r = await L.req('POST', '/api/action', { room: code, pid, action: { type: 'join', name: 'P' + i, key: 'key-' + String(i).padStart(12, '0') } }, h);
  if (r.status !== 200) { bad('join', r); return { fail: r }; } T.join.push(r.ms);
  let first = null, buf = '';
  const want = i === 0 || full;
  const st = await L.stream(`/api/events?room=${code}&pid=${pid}`, h, (c, s) => {
    sseBytes += c.length;
    if (i === 0 && !cards) { buf += c.toString(); let k; while ((k = buf.indexOf('\n\n')) >= 0) { const m = buf.slice(0, k); buf = buf.slice(k + 2); if (m.startsWith('data: ')) { const v = JSON.parse(m.slice(6)); if (v.game && v.game.cards.length === 52) cards = v.game.cards.map((x) => x.card); } } }
    if (!first) { first = true; s.firstAt = process.hrtime.bigint(); }
  });
  if (st.status !== 200) { bad('stream', st); return { fail: st }; } T.stream.push(st.ms);
  r = await L.req('POST', '/api/action', { room: code, pid, action: { type: 'start' } }, h);
  if (r.status !== 200) bad('start', r); else T.start.push(r.ms);
  return { code, pid, h, st, ms: Number(process.hrtime.bigint() - t0) / 1e6 };
}
(async () => {
  const files = L.pageFiles();
  const m0 = await mem('before'); const p0 = L.ps(spid);
  // ---- build N tables, 64 visitors arriving at a time
  let next = 0; const tb = Date.now();
  await Promise.all(Array.from({ length: 64 }, async () => { while (next < N) { const i = next++; const v = await visitor(i); if (!v.fail) rooms.push(v); } }));
  const buildSecs = (Date.now() - tb) / 1000;
  console.log('BUILD', JSON.stringify({ rooms: rooms.length, secs: +buildSecs.toFixed(1), perSec: Math.round(rooms.length / buildSecs), create: L.stats(T.create), join: L.stats(T.join), streamOpen: L.stats(T.stream), start: L.stats(T.start), errs }));
  await L.sleep(3500); // the cards land 2.4 s after start
  const m1 = await mem('after build (gc)'); const p1 = L.ps(spid);
  console.log('PER_ROOM', JSON.stringify({ rssKB: +((m1.rss - m0.rss) * 1024 / rooms.length).toFixed(1), heapKB: +((m1.heapUsed - m0.heapUsed) * 1024 / rooms.length).toFixed(1), psRssMB: [p0.rssMB, p1.rssMB] }));
  // ---- idle: streams open, nobody moving
  const b0 = sseBytes; const idleCpu = await cpuOver(12000);
  console.log('IDLE', JSON.stringify({ serverCpuPct: idleCpu, sseBytesPerSec: Math.round((sseBytes - b0) / 12), openStreams: rooms.filter((r) => !r.st.closed).length }));
  // ---- a new visitor arriving while these streams are open: page files + info + daily + create + join + stream + start
  const jt = [];
  for (let k = 0; k < 20; k++) { const v = await visitor(N + 100 + k, files); if (v.fail) { console.log('JOURNEY FAIL', JSON.stringify({ status: v.fail.status, body: v.fail.text ? v.fail.text() : v.fail.err })); break; } jt.push(v.ms); await L.req('POST', '/api/action', { room: v.code, pid: v.pid, action: { type: 'leave' } }, v.h); v.st.req.destroy(); }
  if (jt.length) console.log('JOURNEY idle', JSON.stringify(L.stats(jt)));
  if (!SKIP_PLAY) {
    // ---- play: every table grabs a card every GRAB ms (52 cards)
    if (!cards) throw new Error('no card list');
    const g0 = L.ps(spid), tg = Date.now(), bs = sseBytes; let sent = 0; const jt2 = [];
    const playing = Promise.all(rooms.map(async (r, idx) => {
      await L.sleep(Math.random() * GRAB);
      for (const card of cards) { const t = Date.now(); const a = await L.req('POST', '/api/action', { room: r.code, pid: r.pid, action: { type: 'game', action: { type: 'grab', card } } }, r.h); sent++; if (a.status === 200) T.grab.push(a.ms); else bad('grab', a); const w = GRAB - (Date.now() - t); if (w > 0) await L.sleep(w); }
    }));
    const journeys = (async () => { await L.sleep(4000); for (let k = 0; k < 20; k++) { const v = await visitor(N + 200 + k, files); if (v.fail) { console.log('JOURNEY FAIL', v.fail.status); break; } jt2.push(v.ms); await L.req('POST', '/api/action', { room: v.code, pid: v.pid, action: { type: 'leave' } }, v.h); v.st.req.destroy(); await L.sleep(300); } })();
    await playing; await journeys;
    const secs = (Date.now() - tg) / 1000, g1 = L.ps(spid);
    console.log('PLAY', JSON.stringify({ grabIntervalMs: GRAB, secs: +secs.toFixed(1), grabs: sent, grabsPerSec: Math.round(sent / secs), grabLatencyMs: L.stats(T.grab), serverCpuPct: Math.round((g1.cpuSec - g0.cpuSec) / secs * 100), serverCpuMsPerGrab: +(((g1.cpuSec - g0.cpuSec) * 1000) / sent).toFixed(3), sseMBps: +((sseBytes - bs) / secs / 1048576).toFixed(1), sseKBPerGame: Math.round((sseBytes - bs) / rooms.length / 1024), clientCpuPct: Math.round((process.cpuUsage().user + process.cpuUsage().system) / 1e4 / process.uptime()), errs }));
    console.log('JOURNEY during play', JSON.stringify(L.stats(jt2)));
    { const by = {}; for (const e of L.errlog) { const k = `${e.code} reused=${e.reused} t+${Math.floor((e.at - tg) / 1000)}s`; by[k] = (by[k] || 0) + 1; } console.log('ERRLOG', JSON.stringify(by), 'sockets now', Object.values(L.agent.sockets).reduce((a, x) => a + x.length, 0), 'free', Object.values(L.agent.freeSockets).reduce((a, x) => a + x.length, 0)); }
    await mem('after play (gc)');
    const d = JSON.parse((await L.req('GET', '/api/daily', null, { 'X-Forwarded-For': '10.248.0.1' })).text()); console.log('DAILY board count', d.count);
  }
  // ---- the cap: keep creating until refused
  let made = 0, refusal = null; const extra = [];
  for (let k = 0; k < 200; k++) { const h = { 'X-Forwarded-For': L.ip(300000 + k) }; const r = await L.req('POST', '/api/create', { gameId: 'pickup', options: opts, public: false }, h); if (r.status !== 200) { refusal = { status: r.status, body: r.text(), retryAfter: r.headers['retry-after'] || null }; break; } made++; }
  console.log('CAP', JSON.stringify({ roomsHeld: rooms.length, extraCreated: made, refusal }));
  // ---- hold the streams until the once-a-minute save has run, then report what it cost
  const hold = Number(process.env.HOLD_MS) || 0; if (hold) await L.sleep(hold);
  const lines = fs.readFileSync(OBS, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  console.log('SAVES', JSON.stringify(lines.filter((l) => ['stringify', 'writeSync', 'fsyncSync'].includes(l.k)).slice(-9).map((l) => ({ k: l.k, ms: l.ms, len: l.len, t: l.t }))));
  const loops = lines.filter((l) => l.k === 'loop'); console.log('LOOP max ms by second (last 100):', loops.slice(-100).map((l) => l.max).join(' '));
  console.log('CPU pct by second (last 100):', loops.slice(-100).map((l) => l.cpu).join(' '));
  if (process.env.KEEP_MS) await L.sleep(Number(process.env.KEEP_MS));
  process.exit(0);
})();
