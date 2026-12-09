// Tables that outlive a restart: a table is saved as plain data, read back, and carries on;
// and the real server, stopped and started again mid-game, still has the game.
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { Room } = require('../engine/room.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'dealersleft-restart-'));
const texts = (room) => room.notices.map((n) => n.text);
const viaJson = (x) => JSON.parse(JSON.stringify(x)); // exactly what a trip to disk and back does

// The listed players take their turns (as people at the table would) until the test says stop.
async function drive(room, pids, until, limit = 6000) {
  const t0 = Date.now();
  while (!until()) {
    if (Date.now() - t0 > limit) return false;
    const s = room.state;
    if (s && s.phase === 'handOver' && pids.length) room.handle(pids[0], { type: 'next' });
    for (const pid of pids) {
      const seat = room.seatOf(pid), st = room.state;
      if (st && seat >= 0 && !['handOver', 'gameOver'].includes(st.phase) && !st.auto && room.game.pending(st).includes(seat)) {
        room.handle(pid, { type: 'game', action: room.game.bot(st, seat) });
      }
    }
    await sleep(1);
  }
  return true;
}
const table = (gameId, options, extra) => {
  const r = new Room(Object.assign({ gameId, options, hosted: true, timeScale: 0.001, speed: 0.001, quick: false }, extra));
  r.handle('p1', { type: 'join', name: 'Ann', key: 'key-of-ann' }); r.handle('p2', { type: 'join', name: 'Bob', key: 'key-of-bob' });
  return r;
};

function start(port, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(port), HOST: '127.0.0.1', RATE_LIMIT: 'off' }, env) });
    child.out = '';
    child.stdout.on('data', (d) => { child.out += d; if (child.out.includes('share its link')) resolve(child); });
    child.stderr.on('data', (d) => { child.out += d; });
    child.on('exit', (code) => reject(new Error('server exited ' + code + '\n' + child.out)));
  });
}
const stop = (child, sig) => new Promise((resolve) => { child.removeAllListeners('exit'); child.on('exit', resolve); child.kill(sig || 'SIGTERM'); });

async function main() {
  // ---------- a table saved and read back ----------
  for (const [id, options, ticks] of [['hearts', {}, 60], ['poker', { chips: 5000, sb: 5 }, 3], ['poker', { style: 'stud', chips: 500, sb: 25, blindsUp: 8 }, 3], ['poker', { style: 'draw', chips: 500, sb: 25, blindsUp: 8 }, 3], ['poker', { style: 'razz', chips: 500, sb: 25, blindsUp: 8 }, 3], ['poker', { style: 'crazypineapple', chips: 2000, sb: 5 }, 3], ['poker', { style: 'omahahilo', chips: 600, sb: 10 }, 3], ['bridge', { deals: 4 }, 60], ['bridge', { style: 'singapore', deals: 4 }, 60], ['bridge', { style: 'singapore', players: 3, deals: 4 }, 60], ['pickup', { players: 2, rounds: 3 }, 20], ['tripoley', { players: 4, deals: 4 }, 30], ['tripoley', { players: 4, deals: 4, corners: true }, 30], ['shed', { players: 4 }, 30], ['rummy', { players: 3, target: 250 }, 30], ['kalooki', { players: 3 }, 30], ['contract', { players: 4 }, 30], ['contract', { contracts: 'jamaica', players: 3 }, 30], ['rummy500', { players: 3 }, 30], ['rummy500', { players: 5, jokers: true }, 30], ['gin', {}, 30], ['gin', { oklahoma: true, bigGin: true, target: 150 }, 30], ['blackjack', { players: 3, hands: 40 }, 10], ['blackjack', { style: 'spanish', players: 3, hands: 40 }, 10], ['solitaire', { players: 3 }, 6], ['freecell', { players: 3 }, 6], ['spider', { players: 2, suits: 2 }, 6], ['pyramid', { players: 3 }, 4], ['tripeaks', { players: 3 }, 4]]) {
    const r = table(id, options);
    r.handle('p1', { type: 'configure', turnLimit: 120, cover: true });
    r.handle('p1', { type: 'start' });
    let n = 0;
    assert(await drive(r, ['p1', 'p2'], () => ++n > ticks), id + ' got going');
    assert(r.state && r.state.phase !== 'gameOver', id + ' is mid-game (' + (r.state && r.state.phase) + ')');
    const before = [r.viewFor('p1'), r.viewFor('p2')].map((v) => JSON.stringify(v.game));
    const snap = viaJson(r.snapshot());
    r.close();

    const got = [];
    const r2 = Room.restore(snap, { timeScale: 0.001, onResult: (x) => got.push(x) });
    assert(r2, id + ' restores');
    assert.deepStrictEqual([r2.viewFor('p1'), r2.viewFor('p2')].map((v) => JSON.stringify(v.game)), before, id + ': both players see exactly what they saw');
    assert.strictEqual(r2.code, snap.code); assert.strictEqual(r2.hostPid, 'p1'); assert.strictEqual(r2.turnLimit, 120);
    assert.deepStrictEqual(r2.viewFor('nobody').seats.map((s) => s.status), r.seats.map((s) => (s.kind === 'human' ? 'here' : null)), 'nobody is marked as gone just because the server restarted');
    assert(!texts(r2).some((t) => /Computer Is Playing/.test(t)));
    // Both pages reconnect, and the game is played to its end.
    r2.setConnected('p1', true); r2.setConnected('p2', true);
    assert(await drive(r2, ['p1', 'p2'], () => r2.state && r2.state.phase === 'gameOver', 30000), id + ' plays on to the end after a restore');
    assert.strictEqual(got.length, 1, 'and its result is recorded once');
    assert(!texts(r2).some((t) => /Computer Is Playing|Ran Out/.test(t)), id + ': ' + texts(r2));

    // Restarted again with the finished game on the table: it is not recorded a second time.
    const again = [];
    const r3 = Room.restore(viaJson(r2.snapshot()), { timeScale: 0.001, onResult: (x) => again.push(x) });
    assert.strictEqual(r3.viewFor('p1').result.id, got[0].id);
    assert.strictEqual(again.length, 0);
    r2.close(); r3.close();
  }
  console.log('restart  ok  every game: saved mid-play, restored to the same view, played to the end, recorded once');

  // ---------- a game against the computer, kept in the browser ----------
  // js/app.js keeps a table of one person and the computer as it is played, and reads it back when
  // the player comes back to it (after a phone threw the page away in the background, say). The
  // player is the page itself: never waited for, never covered by the computer. Time away does not
  // count on a race's clock.
  const ME = 'local-player', AWAY = 60000;
  const local = (gameId, options) => {
    const r = new Room({ gameId, options, timeScale: 0.001, speed: 0.001, quick: false });
    r.handle(ME, { type: 'join', name: 'You' });
    if (gameId === 'poker') { r.handle(ME, { type: 'addBot' }); r.handle(ME, { type: 'addBot' }); }
    r.handle(ME, { type: 'start' });
    return r;
  };
  const noClock = (view) => JSON.stringify(view, (k, v) => (k === 't0' ? undefined : v)); // (moved on by the time away)
  for (const [id, options, ticks] of [['hearts', {}, 60], ['hearts', { players: 3, style: 'black' }, 40], ['poker', { chips: 1000, sb: 25, blindsUp: 4 }, 3], ['poker', { style: 'stud', chips: 500, sb: 25, blindsUp: 8 }, 3], ['bridge', { deals: 4 }, 60], ['bridge', { style: 'singapore', deals: 4 }, 60], ['pickup', { players: 2, rounds: 3 }, 20], ['pickup', { players: 1, rounds: 2 }, 10], ['tripoley', { players: 4, deals: 4 }, 30], ['shed', { players: 4 }, 30], ['rummy', { players: 3, target: 250 }, 30], ['kalooki', { players: 3 }, 30], ['contract', { players: 4 }, 30], ['rummy500', { players: 3 }, 30], ['gin', {}, 30], ['blackjack', { players: 3, hands: 6 }, 10], ['solitaire', { players: 3 }, 6], ['freecell', { players: 2 }, 6], ['spider', { players: 2, suits: 1 }, 6], ['pyramid', { players: 3 }, 4], ['tripeaks', { players: 2 }, 4]]) {
    const r = local(id, options);
    let n = 0;
    assert(await drive(r, [ME], () => ++n > ticks), id + ' got going');
    assert(r.state && r.state.phase !== 'gameOver', id + ' is mid-game (' + (r.state && r.state.phase) + ')');
    const before = noClock(r.viewFor(ME).game), t0 = r.state.t0, sheet = JSON.stringify(r.sheet);
    const kept = viaJson(r.snapshot());
    r.close();

    const got = [];
    const r2 = Room.restore(Object.assign({}, kept, { speed: 0.001, quick: false }), { timeScale: 0.001, away: AWAY, onResult: (x) => got.push(x) });
    assert(r2 && !r2.hosted, id + ' is read back');
    assert.strictEqual(noClock(r2.viewFor(ME).game), before, id + ': the player sees exactly what they saw');
    assert.strictEqual(JSON.stringify(r2.sheet), sheet, id + ': with the score sheet so far');
    if (typeof t0 === 'number') assert.strictEqual(r2.state.t0, t0 + AWAY, id + ': the clock stood still while the game was put away');
    assert.strictEqual(r2.state.rng, Math.random);
    await sleep(30); // longer than a player who drops out is waited for (12 "seconds")
    assert(r2.isPresent(ME) && !r2.botControls(0), id + ': the player is here, not covered by the computer');
    assert(await drive(r2, [ME], () => r2.state && r2.state.phase === 'gameOver', 30000), id + ' plays on to the end');
    assert.strictEqual(got.length, 1, id + ': and its result is recorded once');
    assert(!r2.seats[0].helped && !texts(r2).some((t) => /Computer Is Playing|Ran Out|Is Back/.test(t)), id + ': ' + texts(r2));
    r2.close();
  }
  console.log('restart  ok  a game against the computer: kept mid-play, read back as it was with its clock stopped, played on by its player to the end');

  { // players get longer than usual to come back, then are covered as if they had dropped out
    const r = table('hearts', {});
    r.handle('p1', { type: 'start' });
    const r2 = Room.restore(viaJson(r.snapshot()), { timeScale: 0.001 });
    r.close();
    await sleep(25); // past the ordinary 12 "seconds", inside the extra 30
    assert.deepStrictEqual(r2.viewFor('x').seats.slice(0, 2).map((s) => s.status), ['here', 'here'], 'still waited for');
    r2.setConnected('p1', true);
    await sleep(110);
    assert.deepStrictEqual(r2.viewFor('x').seats.slice(0, 2).map((s) => s.status), ['here', 'covered'], 'the one who never came back is covered');
    assert(texts(r2).includes('The Computer Is Playing for Bob'));
    r2.handle('p2again', { type: 'join', name: 'Bob', key: 'key-of-bob' });
    assert.strictEqual(r2.seatOf('p2again'), 1, 'and can still take the seat back by their browser key');
    r2.close();
  }
  { // a table still in the lobby survives too; if nobody returns, it closes
    const r = table('poker', {});
    r.handle('p1', { type: 'configure', public: true, onTimeout: 'leave', turnLimit: 30 });
    const r2 = Room.restore(viaJson(r.snapshot()), { timeScale: 0.001 });
    r.close();
    assert.strictEqual(r2.state, null);
    assert.deepStrictEqual(r2.seats.filter((s) => s.kind === 'human').map((s) => s.name), ['Ann', 'Bob']);
    assert(r2.public && r2.onTimeout === 'leave' && r2.turnLimit === 30, 'with its settings');
    r2.setConnected('p1', true); r2.setConnected('p2', true);
    r2.handle('p1', { type: 'start' });
    assert(r2.state, 'the host can start it');
    r2.close();
    const r3 = Room.restore(viaJson(table('poker', {}).snapshot()), { timeScale: 0.001 });
    await sleep(120);
    assert(r3.closed, 'a restored lobby nobody comes back to is closed');
  }
  { // anything that is not a table we understand is refused, not half-restored
    assert.strictEqual(Room.restore(null, {}), null);
    assert.strictEqual(Room.restore({ v: 2 }, {}), null);
    assert.strictEqual(Room.restore({ v: 1, gameId: 'tiddlywinks', seats: [], members: [] }, {}), null);
    const r = table('hearts', {});
    r.handle('p1', { type: 'start' });
    const bad = viaJson(r.snapshot());
    r.close();
    bad.state = { phase: 'play' };
    assert.throws(() => Room.restore(bad, { timeScale: 0.001 }), 'a damaged game is reported at once');
    assert.strictEqual(table('hearts', {}).snapshot().v, 1);
    const closed = table('hearts', {}); closed.close();
    assert.strictEqual(closed.snapshot(), null);
  }
  console.log('restart  ok  extra time to reconnect, lobbies, settings kept, bad data refused');

  // ---------- the real server, stopped mid-game ----------
  {
    const dir = tmp(), U = 'http://127.0.0.1:18381', file = path.join(dir, 'tables.json');
    const post = async (p, body) => { const r = await fetch(U + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
    const act = (code, pid, action) => post('/api/action', { room: code, pid, action });
    // What a player's page is sent when it (re)connects.
    const view = async (code, pid) => {
      const ctl = new AbortController();
      const res = await fetch(`${U}/api/events?room=${code}&pid=${pid}`, { signal: ctl.signal });
      if (res.status !== 200) return { status: res.status };
      const reader = res.body.getReader(); let text = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += Buffer.from(value).toString();
        const m = /^data: (.*)$/m.exec(text);
        if (m && text.includes('\n\n', m.index)) { ctl.abort(); return JSON.parse(m[1]); }
      }
      return { status: 'closed' };
    };

    let child = await start(18381, { DATA_DIR: dir });
    let code, lobby, before;
    try {
      code = (await post('/api/create', { gameId: 'hearts', options: {}, public: false, quick: true })).body.code;
      await act(code, 'pid-ann-0001', { type: 'join', name: 'Ann', key: 'key-of-ann' });
      await act(code, 'pid-bob-0001', { type: 'join', name: 'Bob', key: 'key-of-bob' });
      await act(code, 'pid-ann-0001', { type: 'configure', gameId: 'hearts', options: {}, turnLimit: 120 });
      await act(code, 'pid-ann-0001', { type: 'start' });
      let v = await view(code, 'pid-ann-0001');
      assert.strictEqual(v.game.phase, 'pass');
      assert.strictEqual((await act(code, 'pid-ann-0001', { type: 'game', action: { type: 'pass', cards: v.game.hand.slice(0, 3) } })).status, 200);
      before = await view(code, 'pid-ann-0001');
      assert(before.game.passed, 'Ann has chosen her three cards to pass');
      // A second table, still in its lobby.
      lobby = (await post('/api/create', { gameId: 'bridge', options: { style: 'singapore' }, public: true })).body.code;
      await act(lobby, 'pid-cy-00001', { type: 'join', name: 'Cy', key: 'key-of-cy1' });
    } finally { await stop(child); } // SIGTERM: what "systemctl restart" sends
    assert(fs.existsSync(file), 'the tables were written on the way down');
    assert(!fs.existsSync(file + '.tmp'));

    child = await start(18381, { DATA_DIR: dir });
    try {
      assert(/Tables restored: 2/.test(child.out), child.out);
      const after = await view(code, 'pid-ann-0001');
      assert.deepStrictEqual(after.game.hand, before.game.hand, 'the same cards');
      assert.deepStrictEqual(after.game.passed, before.game.passed, 'with the pass still made');
      assert.strictEqual(after.game.phase, 'pass');
      assert.strictEqual(after.turnLimit, 120);
      assert(after.host && after.you === 0);
      assert(after.notices.some((n) => n.text === 'The Server Restarted: The Game Carries On'), 'everyone is told what the pause was');
      const bob = await view(code, 'pid-bob-0001');
      assert.strictEqual(bob.game.hand.length, 13);
      assert.strictEqual((await act(code, 'pid-bob-0001', { type: 'game', action: { type: 'pass', cards: bob.game.hand.slice(0, 3) } })).status, 200, 'and the game goes on');
      assert.strictEqual((await view(lobby, 'pid-cy-00001')).seats[0].name, 'Cy', 'the lobby table is there as well');
      // With Cy's page connected again, the public table is back on the list of open tables.
      const ctl = new AbortController();
      const held = await fetch(`${U}/api/events?room=${lobby}&pid=pid-cy-00001`, { signal: ctl.signal });
      await held.body.getReader().read();
      assert.strictEqual((await (await fetch(U + '/api/rooms')).json()).rooms.filter((r) => r.code === lobby).length, 1, 'and listed again');
      ctl.abort();
      assert.strictEqual((await view(code, 'pid-stranger1')).status, 403, 'still only for people who joined');
    } finally { await stop(child, 'SIGKILL'); } // no chance to save: the file from the last save is what is left

    // Killed outright, the server falls back on the copy it saves every minute (here, the one from the stop above).
    child = await start(18381, { DATA_DIR: dir });
    try { assert(/Tables restored: 2/.test(child.out)); } finally { await stop(child); }

    // A saved file from a long outage is ignored: nobody is waiting for those games any more.
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    fs.writeFileSync(file, JSON.stringify(Object.assign({}, saved, { at: Date.now() - 20 * 60 * 1000 })));
    child = await start(18381, { DATA_DIR: dir });
    try {
      assert(!/Tables restored/.test(child.out));
      assert.strictEqual((await act(code, 'pid-ann-0001', { type: 'join', name: 'Ann', key: 'key-of-ann' })).status, 404);
    } finally { await stop(child); }

    // One damaged table does not cost the others; a damaged file does not stop the server.
    const good = saved.tables.find((t) => t.code === lobby), broken = JSON.parse(JSON.stringify(saved.tables.find((t) => t.code === code)));
    broken.state = { phase: 'play', nonsense: true };
    fs.writeFileSync(file, JSON.stringify({ v: 1, at: Date.now(), tables: [broken, { v: 9 }, null, good] }));
    child = await start(18381, { DATA_DIR: dir });
    try {
      assert(/Tables restored: 1/.test(child.out), child.out);
      assert(/Could not restore a table/.test(child.out));
    } finally { await stop(child); }
    fs.writeFileSync(file, '{"v":1,"at":');
    child = await start(18381, { DATA_DIR: dir });
    try { assert.strictEqual((await fetch(U + '/')).status, 200); } finally { await stop(child); }
  }
  console.log('restart  ok  server: game and lobby survive a stop and a kill; stale or damaged files are survivable');
  console.log('all good');
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
