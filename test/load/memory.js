// memory.js [n]: memory per table. N tables of each kind, each with its people connected and the game under way.
// Needs no server. Run it as: node --expose-gc test/load/memory.js
const { Room } = require(require('path').join(__dirname, '..', '..', 'engine', 'room.js'));
if (!global.gc) { console.error('Run it as: node --expose-gc test/load/memory.js'); process.exit(1); }
const mb = () => { global.gc(); const m = process.memoryUsage(); return { rss: m.rss / 1048576, heap: m.heapUsed / 1048576 }; };
const N = Number(process.argv[2]) || 5000;
const kinds = { 'solo daily scatter': ['pickup', { scoring: 'one', players: 1, rounds: 1, daily: true }, 1], 'hearts, 4 people': ['hearts', {}, 4], 'kalooki, 4 people': ['kalooki', {}, 4], 'lobby, 1 person': ['hearts', {}, 0] };
for (const [label, [game, options, people]] of Object.entries(kinds)) {
  const before = mb(), rooms = [];
  for (let i = 0; i < N; i++) {
    const r = new Room({ code: 'T' + i, gameId: game, options, hosted: true, onUpdate() {}, onResult() {} });
    for (let p = 0; p < Math.max(1, people); p++) { r.handle(`pid-${i}-${p}`, { type: 'join', name: 'P' + p, key: `key-${i}-${p}-abcdefgh` }); r.setConnected(`pid-${i}-${p}`, true); }
    if (people) r.handle(`pid-${i}-0`, { type: 'start' });
    rooms.push(r);
  }
  const after = mb();
  let snap = 0; const t = Date.now();
  for (const r of rooms) snap += JSON.stringify(r.snapshot()).length;
  console.log(`${label}: ${((after.heap - before.heap) * 1024 / N).toFixed(1)} KB heap, ${((after.rss - before.rss) * 1024 / N).toFixed(1)} KB rss per table; saved ${(snap / N / 1024).toFixed(1)} KB each, ${Date.now() - t} ms to save ${N}`);
  for (const r of rooms) r.close();
}
process.exit(0);
