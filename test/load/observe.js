// Loaded with `node --expose-gc --require test/load/observe.js server.js` (run.sh does this): observes the unmodified server from inside.
// Logs event-loop delay each second, the timing of big synchronous writes, and memory on SIGUSR2.
const fs = require('fs'), { monitorEventLoopDelay } = require('perf_hooks');
const LOG = process.env.OBS_LOG;
if (!LOG) throw new Error('observe.js needs OBS_LOG, the file to write its measurements to');
const out = (o) => { try { fs.appendFileSync(LOG, JSON.stringify(Object.assign({ t: Date.now() }, o)) + '\n'); } catch (e) {} };
const h = monitorEventLoopDelay({ resolution: 5 }); h.enable();
let lastCpu = process.cpuUsage(), lastAt = Date.now();
setInterval(() => {
  const cpu = process.cpuUsage(), now = Date.now();
  const pct = ((cpu.user - lastCpu.user) + (cpu.system - lastCpu.system)) / 1000 / (now - lastAt) * 100;
  out({ k: 'loop', max: +(h.max / 1e6).toFixed(1), p99: +(h.percentile(99) / 1e6).toFixed(1), p50: +(h.percentile(50) / 1e6).toFixed(1), cpu: +pct.toFixed(1), rss: Math.round(process.memoryUsage.rss() / 1048576) });
  h.reset(); lastCpu = cpu; lastAt = now;
}, 1000).unref();
const wrap = (name, min) => { const f = fs[name]; fs[name] = function (...a) { const t0 = process.hrtime.bigint(); const r = f.apply(this, a); const ms = Number(process.hrtime.bigint() - t0) / 1e6; const len = typeof a[1] === 'string' ? a[1].length : 0; if (name !== 'writeSync' || len > min) out({ k: name, ms: +ms.toFixed(2), len }); return r; }; };
wrap('writeSync', 50000); wrap('fsyncSync', 0);
const js = JSON.stringify; // time only very large stringifies (the tables file)
JSON.stringify = function (...a) { const t0 = process.hrtime.bigint(); const r = js.apply(this, a); const ms = Number(process.hrtime.bigint() - t0) / 1e6; if (r && r.length > 500000) out({ k: 'stringify', ms: +ms.toFixed(2), len: r.length }); return r; };
process.on('SIGUSR2', () => { if (global.gc) { global.gc(); global.gc(); } const m = process.memoryUsage(); out({ k: 'mem', rss: +(m.rss / 1048576).toFixed(1), heapUsed: +(m.heapUsed / 1048576).toFixed(1), heapTotal: +(m.heapTotal / 1048576).toFixed(1), external: +(m.external / 1048576).toFixed(1), handles: process._getActiveHandles().length, cpu: process.cpuUsage() }); });
out({ k: 'start', pid: process.pid, node: process.version });
