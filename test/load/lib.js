// Shared helpers for the load scripts: plain http, keep-alive agents, percentile maths.
// The scripts talk to a throwaway server on port 8499 (TPORT), started by run.sh: never the one you are playing on.
const http = require('http'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const HOST = '127.0.0.1', PORT = Number(process.env.TPORT) || 8499;
if (PORT === 8377) throw new Error('refusing to load the server on 8377: that is the one people play on');
const agent = new http.Agent({ keepAlive: true, maxSockets: Number(process.env.SOCKS) || 256, keepAliveMsecs: 1000, timeout: Number(process.env.AGENT_IDLE) || undefined });
const errlog = [];
function req(method, path, body, headers, ag) {
  return new Promise((resolve) => {
    const t0 = process.hrtime.bigint();
    const data = body == null ? null : Buffer.from(JSON.stringify(body));
    const h = Object.assign({}, headers);
    if (data) { h['Content-Type'] = 'application/json'; h['Content-Length'] = data.length; }
    const r = http.request({ host: HOST, port: PORT, method, path, headers: h, agent: ag === undefined ? agent : ag }, (res) => {
      let n = 0; const chunks = [];
      res.on('data', (c) => { n += c.length; if (chunks.length < 64) chunks.push(c); });
      res.on('end', () => resolve({ status: res.statusCode, bytes: n, ms: Number(process.hrtime.bigint() - t0) / 1e6, text: () => Buffer.concat(chunks).toString(), headers: res.headers }));
      res.on('error', (e) => resolve({ status: 0, err: e.code || e.message, ms: Number(process.hrtime.bigint() - t0) / 1e6 }));
    });
    r.on('error', (e) => { errlog.push({ at: Date.now(), code: e.code, reused: r.reusedSocket, ms: Math.round(Number(process.hrtime.bigint() - t0) / 1e6) }); resolve({ status: 0, err: e.code || e.message, ms: Number(process.hrtime.bigint() - t0) / 1e6 }); });
    r.end(data || undefined);
  });
}
// An SSE stream on its own socket. onFirst(view) is called with the first data message; later data is only counted.
function stream(path, headers, onData) {
  return new Promise((resolve) => {
    const t0 = process.hrtime.bigint();
    const s = { bytes: 0, msgs: 0, closed: false, req: null, status: 0 };
    const r = http.request({ host: HOST, port: PORT, method: 'GET', path, headers, agent: false }, (res) => {
      s.status = res.statusCode;
      if (res.statusCode !== 200) { res.resume(); s.closed = true; return resolve(s); }
      s.ms = Number(process.hrtime.bigint() - t0) / 1e6;
      res.on('data', (c) => { s.bytes += c.length; if (onData) onData(c, s); });
      res.on('close', () => { s.closed = true; });
      res.on('error', () => { s.closed = true; });
      resolve(s);
    });
    s.req = r;
    r.on('error', (e) => { s.closed = true; s.err = e.code || e.message; resolve(s); });
    r.end();
  });
}
const pct = (arr, p) => { if (!arr.length) return NaN; const a = arr.slice().sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * p / 100))]; };
const stats = (arr) => ({ n: arr.length, p50: +pct(arr, 50).toFixed(2), p90: +pct(arr, 90).toFixed(2), p99: +pct(arr, 99).toFixed(2), max: +arr.reduce((m, x) => (x > m ? x : m), 0).toFixed(2) });
const ip = (i) => `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { execSync } = require('child_process');
function serverPid() { return Number(process.env.SERVER_PID) || Number(execSync(`lsof -nP -iTCP:${PORT} -sTCP:LISTEN -t`).toString().trim().split('\n')[0]); }
function ps(pid) { const [rss, cpu, time] = execSync(`ps -o rss=,%cpu=,time= -p ${pid}`).toString().trim().split(/\s+/); const [m, s] = time.split(':'); return { rssMB: +(rss / 1024).toFixed(1), cpuPct: +cpu, cpuSec: +(Number(m) * 60 + Number(s)).toFixed(2) }; }
// The files a browser new to the site fetches: the page and everything it links to.
function pageFiles() { const html = require('fs').readFileSync(path.join(ROOT, 'index.html'), 'utf8'), files = ['/']; for (const m of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|svg))"/g)) files.push('/' + m[1]); return files; }
module.exports = { ROOT, pageFiles, errlog, req, stream, pct, stats, ip, sleep, serverPid, ps, HOST, PORT, agent, http };
