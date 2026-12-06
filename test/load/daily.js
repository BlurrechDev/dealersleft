// Cost of the Daily Scatter board as the day's entries grow: add() (called when a run finishes) and top() (every GET /api/daily).
// Needs no server: it uses the board's own code on a throwaway folder.
const fs = require('fs'), os = require('os'), path = require('path');
const { Daily } = require(path.join(__dirname, '..', '..', 'results.js'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dealersleft-daily.'));
const d = new Daily({ dir }); const day = new Date().toISOString().slice(0, 10);
let n = 0; const time = (f, reps) => { const t = process.hrtime.bigint(); for (let i = 0; i < reps; i++) f(); return Number(process.hrtime.bigint() - t) / 1e6 / reps; };
for (const target of [1000, 5000, 20000, 50000]) {
  while (n < target) { d.keep({ day, who: 'w' + n, name: 'Player ' + n, ms: 6000 + Math.floor(Math.random() * 60000), at: Date.now(), id: 'id' + n }); n++; }
  const top = time(() => d.top(day, 50), 20);
  const add = time(() => { d.add({ day, who: 'x' + (n++), name: 'New', ms: 20000 + n, at: Date.now(), id: 'n' + n }); }, 20);
  console.log(`entries ${target}: top() ${top.toFixed(2)} ms, add() ${add.toFixed(2)} ms (incl. append to file), JSON of top 50: ${JSON.stringify(d.top(day, 50)).length} bytes`);
}
fs.rmSync(dir, { recursive: true });
