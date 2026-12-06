// fill.js <n> <offset>: create up to n tables from distinct addresses; report how many were accepted and the first refusal.
const L = require('./lib.js');
(async () => { let ok = 0, ref = null; const n = Number(process.argv[2]), off = Number(process.argv[3]) || 0;
  for (let k = 0; k < n; k++) { const r = await L.req('POST', '/api/create', { gameId: 'pickup', options: { players: 1, daily: true } }, { 'X-Forwarded-For': L.ip(9000000 + off + k) }); if (r.status === 200) ok++; else { ref = r.status + ' ' + r.text(); break; } }
  console.log(new Date().toISOString(), 'accepted', ok, 'refusal', ref); process.exit(0); })();
