// static.js <concurrency> <seconds> [mode=full|304|og]: fetches the page's files as fast as it can, every pass a new
// visitor address, while one table keeps playing so the effect on a game in progress shows (gameActionDuringMs).
// full: whole files. 304: a returning visitor, files unchanged. og: only the link preview picture.
const L = require('./lib.js'); const fs = require('fs');
const C = Number(process.argv[2]) || 50, SECS = Number(process.argv[3]) || 15, MODE = process.argv[4] || 'full';
let files = L.pageFiles();
if (MODE === 'og') files = ['/og.png'];
(async () => {
  const pid = L.serverPid();
  const agent = new L.http.Agent({ keepAlive: true, maxSockets: C });
  // validators for the 304 mode
  const stamps = {};
  for (const f of files) { const r = await L.req('GET', f, null, { 'X-Forwarded-For': '10.250.0.1' }); stamps[f] = r.headers['last-modified']; }
  // a table for the game-traffic probe
  const pa = new L.http.Agent({ keepAlive: true, maxSockets: 2 });
  const ph = { 'X-Forwarded-For': '10.251.0.1' };
  const code = JSON.parse((await L.req('POST', '/api/create', { gameId: 'pickup', options: { players: 1 } }, ph, pa)).text()).code;
  await L.req('POST', '/api/action', { room: code, pid: 'probeplayer01', action: { type: 'join', name: 'Probe' } }, ph, pa);
  const st = await L.stream(`/api/events?room=${code}&pid=probeplayer01`, ph);
  const probe = async (ms, bucket) => { const end = Date.now() + ms; while (Date.now() < end) { const r = await L.req('POST', '/api/action', { room: code, pid: 'probeplayer01', action: { type: 'here' } }, ph, pa); if (r.status === 200) bucket.push(r.ms); else bucket.err = (bucket.err || 0) + 1; await L.sleep(25); } };
  const idle = []; await probe(3000, idle);
  const before = L.ps(pid), t0 = Date.now();
  const lat = [], status = {}; let bytes = 0, visitors = 0, stop = false;
  const worker = async (w) => {
    while (!stop) {
      const xff = L.ip(1 + (visitors++)); // every pass through the file list is a new visitor address
      for (const f of files) {
        if (stop) break;
        const h = { 'X-Forwarded-For': xff };
        if (MODE === '304' && stamps[f]) h['If-Modified-Since'] = stamps[f];
        const r = await L.req('GET', f, null, h, agent);
        status[r.status || r.err] = (status[r.status || r.err] || 0) + 1; bytes += r.bytes || 0;
        if (r.status) lat.push(r.ms);
      }
    }
  };
  const busy = []; const pp = probe(SECS * 1000, busy);
  const ws = []; for (let i = 0; i < C; i++) ws.push(worker(i));
  await L.sleep(SECS * 1000); stop = true; await Promise.all(ws); await pp;
  const secs = (Date.now() - t0) / 1000, after = L.ps(pid);
  console.log(JSON.stringify({ mode: MODE, concurrency: C, secs: +secs.toFixed(1), requests: lat.length, rps: Math.round(lat.length / secs), visitorsPerSec: Math.round(visitors / secs), MBps: +(bytes / secs / 1048576).toFixed(1), status, latencyMs: L.stats(lat),
    serverCpuPct: Math.round((after.cpuSec - before.cpuSec) / secs * 100), serverRssMB: [before.rssMB, after.rssMB], clientCpuPct: Math.round((process.cpuUsage().user + process.cpuUsage().system) / 1e4 / (process.uptime())),
    gameActionIdleMs: L.stats(idle), gameActionDuringMs: L.stats(busy), probeErrors: busy.err || 0 }));
  process.exit(0);
})();
