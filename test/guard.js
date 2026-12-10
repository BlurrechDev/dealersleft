// What one visitor cannot do to the rest: the fixes that followed the fourth audit (December 2026).
// At the table (engine/room.js), in the games, and on a real server with its limits on.
'use strict';
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const { Room } = require('../engine/room.js');
const C = require('../engine/cards.js');
const F = require('../engine/freecell.js');
const R = require('../engine/rummy.js');
const minify = require('../minify.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- at the table ----------
const table = (gameId, extra) => new Room(Object.assign({ gameId, hosted: true, streamed: true, timeScale: 0.001, speed: 0.001, quick: true }, extra));
const join = (room, pid, name) => room.handle(pid, { type: 'join', name, key: 'key-of-' + name.toLowerCase() });
const arrive = (room, pid, name) => { join(room, pid, name); room.setConnected(pid, true); };
async function tables() {
  // ---------- asking to join is not being here ----------
  {
    const r = table('hearts');
    arrive(r, 'h', 'Host');
    join(r, 'g1', 'Ghost1'); join(r, 'g2', 'Ghost2'); join(r, 'g3', 'Ghost3');
    assert.deepStrictEqual(r.seats.map((s) => s.name), ['Host', 'Ghost1', 'Ghost2', 'Ghost3'], 'each holds a seat for the moment');
    assert(!r.isPresent('g1') && r.viewFor('h').seats[1].connected, 'not here yet, and not shown as lost either');
    assert.strictEqual(r.summary().here, 1, 'and not counted as here');
    await sleep(8); // (three seconds, a thousandfold shrunk)
    arrive(r, 'f', 'Friend');
    assert(r.seatOf('f') >= 0 && !r.members.has('g1'), 'a seat held by somebody who never came goes to the next to ask');
    r.setConnected('h', false);
    await sleep(90);
    assert.strictEqual(r.hostPid, 'f', 'and the table is never theirs: it goes to whoever is here');
    assert(!r.members.has('g2') && !r.members.has('g3'), 'in the lobby they are forgotten after the usual time');
  }
  {
    // A table filled by asking makes room for whoever asks next.
    const r = table('hearts');
    arrive(r, 'h', 'Host');
    for (let k = 0; k < 39; k++) join(r, 'w' + k, 'W' + k);
    assert.throws(() => join(r, 'x', 'Newcomer'), /This Table Is Full/, 'full, for the moment');
    await sleep(8);
    arrive(r, 'x', 'Newcomer');
    assert(r.members.has('x') && r.members.size === 40, 'then one of them gives way');
  }
  {
    // Starting at once: somebody whose page is on its way keeps the seat; one who never came does not.
    const r = table('hearts');
    arrive(r, 'h', 'Host'); join(r, 'slow', 'Slow');
    r.handle('h', { type: 'start' });
    assert.strictEqual(r.seats[1].kind, 'human', 'on their way: seated');
    const q = table('hearts');
    arrive(q, 'h', 'Host'); join(q, 'g', 'Ghost');
    await sleep(8);
    q.handle('h', { type: 'start' });
    assert.strictEqual(q.seats[1].kind, 'bot', 'never came: the computer has the seat');
    r.close(); q.close();
  }
  // ---------- the host goes: whoever joined next ----------
  {
    const r = table('hearts');
    arrive(r, 'a', 'Ann'); arrive(r, 'b', 'Bob'); arrive(r, 'c', 'Cat');
    // Bob's browser comes back as a new page: still next in line after Ann.
    r.setConnected('b', false);
    r.handle('b2', { type: 'join', name: 'Bob', key: 'key-of-bob' }); r.setConnected('b2', true);
    assert.strictEqual(r.seatOf('b2'), 1);
    r.handle('a', { type: 'leave' });
    assert.strictEqual(r.hostPid, 'b2', 'the next to have joined, though their page is a newer one than Cat\'s');
    r.close();
  }
  // ---------- the last one at a table is told so (the Leave box says it closes) ----------
  {
    const r = table('hearts');
    arrive(r, 'a', 'Ann');
    r.handle('a', { type: 'start' });
    assert.strictEqual(r.viewFor('a').alone, true, 'nobody else is at the table');
    arrive(r, 'w', 'Wyn');
    assert.deepStrictEqual([r.viewFor('a').alone, r.viewFor('w').alone, r.viewFor('w').you], [false, false, -1], 'somebody watching is somebody');
    r.handle('w', { type: 'leave' });
    assert.strictEqual(r.viewFor('a').alone, true, 'and one who has left is not');
    assert.strictEqual(new Room({ gameId: 'hearts' }).viewFor('me').alone, false, 'a game against the computer is not a table that closes');
    r.close();
  }
  // ---------- "You" ----------
  {
    const r = table('hearts');
    arrive(r, 'a', 'You'); arrive(r, 'b', 'you');
    assert.deepStrictEqual(r.seats.slice(0, 1).map((s) => s.name), ['Player']);
    const solo = new Room({ gameId: 'hearts' });
    solo.handle('me', { type: 'join', name: 'You' });
    assert.strictEqual(solo.seats[0].name, 'You', 'a game against the computer still calls its player You');
    r.close();
  }
  // ---------- a public game is played to its end ----------
  {
    const r = table('hearts', { isPublic: true });
    arrive(r, 'a', 'Ann'); arrive(r, 'b', 'Bob');
    r.handle('a', { type: 'start' });
    assert.throws(() => r.handle('a', { type: 'lobby' }), /The Game Is Still Going/);
    r.handle('a', { type: 'leave' });
    assert.strictEqual(r.hostPid, 'b', 'the host may leave, and the table is the next player\'s');
    const p = table('hearts');
    arrive(p, 'a', 'Ann'); arrive(p, 'b', 'Bob');
    p.handle('a', { type: 'start' }); p.handle('a', { type: 'lobby' });
    assert(!p.state, 'among friends the host may still call a game off');
    r.close(); p.close();
  }
  // ---------- what changes nothing is told to nobody ----------
  {
    let told = 0;
    const r = table('hearts', { onUpdate: () => { told++; } });
    arrive(r, 'a', 'Ann'); arrive(r, 'b', 'Bob');
    const before = told;
    for (let k = 0; k < 50; k++) { r.handle('a', { type: 'here' }); r.handle('b', { type: 'seen' }); r.handle('b', { type: 'here' }); }
    assert.strictEqual(told, before);
    r.close();
  }
  // ---------- nobody playing: the ordinary pace ----------
  {
    const r = table('hearts', { speed: 1, timeScale: 1 });
    arrive(r, 'a', 'Ann'); arrive(r, 'w', 'Watcher');
    r.seats[0] = { kind: 'bot', name: 'Bot Z' }; // (only the computer in the seats, and two people looking on)
    r.handle('a', { type: 'start' });
    let told = 0;
    r.onUpdate = () => { told++; };
    await sleep(600);
    assert(told <= 4, 'Instant is for somebody playing: ' + told + ' moves in 600 ms, where Instant makes fifteen');
    r.close();
  }
  console.log('guard    ok  the table: asking to join is not being here (a seat, a place and the table itself go to those who are); the host gone, whoever joined next; nobody called You; a public game played to its end; nothing told when nothing changed; the ordinary pace with nobody playing');
}

// ---------- in the games ----------
function games() {
  // FreeCell: a hint's way through is found once and kept with the board.
  {
    const s = F.create({ players: 1, number: 1 }, ['Ann'], Math.random);
    let t = Date.now();
    F.act(s, 0, { type: 'hint' });
    const first = Date.now() - t, h1 = s.boards[0].hint;
    assert(h1 && !h1.none);
    t = Date.now();
    for (let k = 0; k < 200; k++) F.act(s, 0, { type: 'hint' });
    const again = Date.now() - t;
    assert.deepStrictEqual(s.boards[0].hint, h1, 'the same answer where nothing has moved');
    assert(again < Math.max(20, first * 3), `asked 200 times more, nothing is searched again (${first} ms the first, ${again} ms the 200)`);
    let followed = 0;
    for (let k = 0; k < 12 && !s.boards[0].out; k++) {
      const h = s.boards[0].hint;
      F.act(s, 0, { type: 'move', from: h.from, to: h.to, count: h.count });
      t = Date.now(); F.act(s, 0, { type: 'hint' });
      if (Date.now() - t <= 3) followed++;
      assert(!s.boards[0].hint.none);
    }
    assert(followed >= 10, 'and following it costs no search: ' + followed);
    assert.strictEqual(s.boards[0].hints, 213, 'each one asked for is still counted');
  }
  // The one deal nobody can win: not raced at, and a hint there says so without a search.
  {
    assert.strictEqual(F.normalise({ players: 4, number: 11982 }).number, undefined);
    assert.strictEqual(F.normalise({ players: 1, number: 11982 }).number, 11982, 'but there to try alone');
    const s = F.create({ players: 1, number: 11982 }, ['Ann'], Math.random);
    const t = Date.now(); F.act(s, 0, { type: 'hint' });
    assert(s.boards[0].hint.none && Date.now() - t < 30);
  }
  // Rummy: a meld is named by its number, and by nothing every list has.
  for (const style of ['rummy', 'rummy500', 'kalooki', 'contract']) {
    let refused = 0;
    for (let g = 0; g < 3; g++) {
      const s = R.create({ style, players: 2 }, ['Ann', 'Bob'], Math.random);
      for (let k = 0; k < 3000 && s.phase !== 'gameOver'; k++) {
        if (s.phase === 'handOver') { R.next(s); continue; }
        const seat = R.pending(s)[0];
        if (seat == null) break;
        if (s.melds && s.melds.length) for (const meld of ['constructor', 'toString', '__proto__', 'length', 1.5, -1, null, {}, [0]]) {
          try { R.act(s, seat, { type: 'layoff', cards: [s.hands[seat][0]], meld }); } catch (e) { assert(!(e instanceof TypeError), `${style}, meld ${String(meld)}: ${e.message}`); if (/No Such Meld/.test(e.message)) refused++; }
        }
        const move = R.bot(s, seat);
        if (move == null) break;
        R.act(s, seat, move);
      }
    }
    assert(refused > 100, style + ': ' + refused);
  }
  // The day's deal: from the date, and from whatever a server adds for the days it says.
  {
    const fresh = () => { delete require.cache[require.resolve('../engine/freecell.js')]; return require('../engine/freecell.js'); }; // (a deal once found is kept)
    const plain = [JSON.stringify(F.dailyDeck('2026-12-07')), JSON.stringify(F.dailyDeck('2026-12-09'))];
    C.dayKeys((d) => (d >= '2026-12-08' ? d + '#something' : d));
    const F2 = fresh(), keyed = [JSON.stringify(F2.dailyDeck('2026-12-07')), JSON.stringify(F2.dailyDeck('2026-12-09'))];
    C.dayKeys(null);
    assert.strictEqual(keyed[0], plain[0], 'a day from before is the deal it was');
    assert.notStrictEqual(keyed[1], plain[1], 'a day since is not the deal the date alone gives');
    assert.strictEqual(JSON.stringify(fresh().dailyDeck('2026-12-09')), plain[1]);
  }
  // The scripts made smaller in a moment (it was most of the five seconds the server took to start).
  {
    const src = fs.readFileSync(path.join(ROOT, 'js', 'ui.js'), 'utf8'), t = Date.now();
    minify.js(src);
    assert(Date.now() - t < 1500, 'js/ui.js made smaller in ' + (Date.now() - t) + ' ms');
  }
  console.log('guard    ok  the games: a FreeCell hint searched for once; the deal nobody can win; a Rummy meld named by its number; the day\'s deal with a server\'s key; the scripts made smaller in a moment');
}

// ---------- on a server ----------
const PORT = 18392, U = `http://127.0.0.1:${PORT}`;
function start(env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT, 'server.js')], { env: Object.assign({}, process.env, { PORT: String(PORT), HOST: '127.0.0.1', TRUST_PROXY: '1', PUBLIC_URL: '', TIP_URL: '', RATE_LIMIT: '' }, env) });
    child.out = '';
    const on = (d) => { child.out += d; if (/is running/.test(child.out)) resolve(child); };
    child.stdout.on('data', on); child.stderr.on('data', on);
    child.on('exit', (c) => reject(new Error('server exited ' + c + '\n' + child.out)));
  });
}
const stopped = (child) => new Promise((r) => { child.removeAllListeners('exit'); child.once('exit', r); child.kill(); });
const post = (p, body, from) => fetch(U + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, from ? { 'X-Forwarded-For': from } : {}), body: JSON.stringify(body) });
// A browser at the table: it holds the event stream open, remembers the latest view and counts what it is sent.
const watch = (code, pid, from) => {
  const w = { view: null, got: 0, ctl: new AbortController() };
  fetch(`${U}/api/events?room=${code}&pid=${pid}`, { signal: w.ctl.signal, headers: from ? { 'X-Forwarded-For': from } : {} }).then(async (res) => {
    let buf = '';
    for await (const chunk of res.body) {
      buf += Buffer.from(chunk).toString();
      for (let i; (i = buf.indexOf('\n\n')) >= 0; buf = buf.slice(i + 2)) { const m = /^data: (.*)$/m.exec(buf.slice(0, i)); if (m) { w.view = JSON.parse(m[1]); w.got++; } }
    }
  }).catch(() => {});
  return w;
};
async function server() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-'));
  // A secret already kept, and begun: today's deals are shuffled with it.
  fs.writeFileSync(path.join(dir, 'daily-secret.json'), JSON.stringify({ v: 1, secret: 'ab'.repeat(32), from: '2026-01-01' }));
  let child = await start({ DATA_DIR: dir });
  try {
    // ---------- IPv6: an address and its neighbours ----------
    {
      const guess = (from, k) => fetch(`${U}/api/table?code=QQQQ${'ABCDEFGHJKMNPQRSTUVWXYZ'[k % 23]}${'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(k / 23)]}`, { headers: { 'X-Forwarded-For': from } }).then((r) => r.status);
      let found = 0;
      for (let net = 0; net < 6; net++) for (let k = 0; k < 20; k++) if ((await guess(`2001:db8:1:${(net + 1).toString(16)}::5`, net * 20 + k)) === 404) found++;
      assert(found <= 84 && found >= 78, 'six addresses of one /56 have four addresses\' guesses between them: ' + found);
      assert.strictEqual(await guess('2001:db8:1:7::5', 3), 429, 'a seventh neighbour is refused at once');
      assert.strictEqual(await guess('2001:db8:1:1ff::5', 3), 404, 'an address elsewhere is nobody\'s neighbour');
      assert.strictEqual(await guess('198.51.100.7', 3), 404, 'nor is an IPv4 address');
    }
    // ---------- "people playing": so many from one address ----------
    {
      for (let k = 0; k < 60; k++) assert.strictEqual((await post('/api/solo', { id: 'markmarkmark' + (1000 + k), game: 'bridge' }, '203.0.113.9')).status, 200);
      for (let k = 0; k < 3; k++) await post('/api/solo', { id: 'othermarkmark' + (1000 + k), game: 'bridge' }, '203.0.113.10');
      const rooms = await (await fetch(U + '/api/rooms')).json();
      assert.strictEqual(rooms.solo.bridge, 43, 'forty from one address, and three from another: ' + JSON.stringify(rooms.solo));
      await post('/api/solo', { id: 'markmarkmark1000', game: null }, '203.0.113.9');
      await post('/api/solo', { id: 'markmarkmark1059', game: 'bridge' }, '203.0.113.9');
      await sleep(5200); // (the list is worked out afresh every five seconds at most)
      assert.strictEqual((await (await fetch(U + '/api/rooms')).json()).solo.bridge, 43, 'one stops, and there is room for another');
    }
    // ---------- what changes nothing is sent to nobody ----------
    {
      const { code } = await (await post('/api/create', { gameId: 'hearts' }, '203.0.113.20')).json();
      await post('/api/action', { room: code, pid: 'quietplayer001', action: { type: 'join', name: 'Ann', key: 'key-quiet-0001' } }, '203.0.113.20');
      const w = watch(code, 'quietplayer001', '203.0.113.20');
      await sleep(300);
      const got = w.got;
      assert(got >= 1 && got <= 2, 'told once on connecting: ' + got);
      for (let k = 0; k < 40; k++) await post('/api/action', { room: code, pid: 'quietplayer001', action: { type: 'here' } }, '203.0.113.20');
      await sleep(200);
      assert.strictEqual(w.got, got, 'forty requests that change nothing: nothing sent');
      // Somebody who asks to join and never connects is not here, and does not keep the seat from the next.
      for (const g of ['ghostplayer001', 'ghostplayer002', 'ghostplayer003']) await post('/api/action', { room: code, pid: g, action: { type: 'join', name: g.slice(-4) } }, '203.0.113.21');
      assert.strictEqual((await (await fetch(`${U}/api/table?code=${code}`, { headers: { 'X-Forwarded-For': '203.0.113.22' } })).json()).players, 4);
      await sleep(3200);
      const res = await post('/api/action', { room: code, pid: 'realfriend0001', action: { type: 'join', name: 'Friend', key: 'key-friend-001' } }, '203.0.113.22');
      assert.strictEqual(res.status, 200);
      const f = watch(code, 'realfriend0001', '203.0.113.22');
      await sleep(300);
      assert(f.view.you >= 0, 'the friend has a seat: ' + f.view.you);
      w.ctl.abort(); f.ctl.abort();
    }
    // ---------- FreeCell: the day's deal, the server's own; hints, so many at once ----------
    let tab;
    {
      const { code } = await (await post('/api/create', { gameId: 'freecell', options: { players: 1, daily: true } }, '203.0.113.30')).json();
      const pid = 'freecellplayer1';
      await post('/api/action', { room: code, pid, action: { type: 'join', name: 'Ann', key: 'key-freecell-01' } }, '203.0.113.30');
      const w = watch(code, pid, '203.0.113.30');
      await sleep(200);
      await post('/api/action', { room: code, pid, action: { type: 'start' } }, '203.0.113.30');
      for (let i = 0; !(w.view && w.view.game && w.view.game.phase === 'play'); i++) { assert(i < 400, 'no Go'); await sleep(20); }
      tab = JSON.stringify(w.view.game.tab);
      const plain = F.create({ players: 1, daily: true, day: w.view.game.day }, ['Ann']);
      assert.notStrictEqual(tab, JSON.stringify(plain.boards[0].tab), 'not the deal the date alone gives');
      const statuses = [];
      for (let k = 0; k < 30; k++) statuses.push((await post('/api/action', { room: code, pid, action: { type: 'game', action: { type: 'hint' } } }, '203.0.113.30')).status);
      assert(statuses.slice(0, 20).every((x) => x === 200) && statuses.filter((x) => x === 429).length >= 8, 'twenty hints, then one a second: ' + statuses);
      assert.strictEqual((await post('/api/action', { room: code, pid, action: { type: 'here' } }, '203.0.113.30')).status, 200, 'and only hints are held back');
      w.ctl.abort();
    }
    // ---------- the Results everybody sees: players from two places ----------
    {
      const cards = []; for (const r of 'A23456789TJQK') for (const s of 'SHDC') cards.push(r + s);
      const play = async (tag, froms) => {
        const { code } = await (await post('/api/create', { gameId: 'pickup', options: { players: 2 }, public: true }, froms[0])).json();
        const pids = ['pid-' + tag + '-one-0001', 'pid-' + tag + '-two-0001'], ws = [];
        for (let i = 0; i < 2; i++) { await post('/api/action', { room: code, pid: pids[i], action: { type: 'join', name: tag + i, key: 'key-' + tag + '-000' + i } }, froms[i]); ws.push(watch(code, pids[i], froms[i])); }
        await sleep(150);
        await post('/api/action', { room: code, pid: pids[0], action: { type: 'start' } }, froms[0]);
        await sleep(5600);
        for (let i = 0; i < cards.length; i++) await post('/api/action', { room: code, pid: pids[i % 2], action: { type: 'game', action: { type: 'grab', card: cards[i] } } }, froms[i % 2]);
        await sleep(150);
        const listed = ws[0].view.result && ws[0].view.result.listed;
        ws.forEach((w) => w.ctl.abort());
        return listed;
      };
      const [same, two, near] = await Promise.all([play('Same', ['203.0.113.40', '203.0.113.40']), play('Two', ['203.0.113.41', '203.0.113.42']), play('Near', ['2001:db8:9:1::1', '2001:db8:9:2::1'])]);
      assert.deepStrictEqual([same, two, near], [false, true, false], 'listed when its players came from two places');
      const rows = (await (await fetch(U + '/api/results')).json()).results;
      assert.deepStrictEqual(rows.map((r) => r.players.map((p) => p.name).join()), ['Two0,Two1']);
    }
    // ---------- the secret is kept: the same deal after a restart ----------
    await stopped(child); child = null;
    child = await start({ DATA_DIR: dir });
    {
      const { code } = await (await post('/api/create', { gameId: 'freecell', options: { players: 1, daily: true } }, '203.0.113.31')).json();
      const pid = 'freecellplayer2';
      await post('/api/action', { room: code, pid, action: { type: 'join', name: 'Bob', key: 'key-freecell-02' } }, '203.0.113.31');
      const w = watch(code, pid, '203.0.113.31');
      await sleep(200);
      await post('/api/action', { room: code, pid, action: { type: 'start' } }, '203.0.113.31');
      for (let i = 0; !(w.view && w.view.game && w.view.game.phase === 'play'); i++) { assert(i < 400, 'no Go'); await sleep(20); }
      assert.strictEqual(JSON.stringify(w.view.game.tab), tab, 'everybody\'s deal, before a restart and after');
      w.ctl.abort();
    }
    // A server starting for the first time makes a secret, for the days from the day after tomorrow.
    await stopped(child); child = null;
    const fresh = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-'));
    child = await start({ DATA_DIR: fresh });
    const kept = JSON.parse(fs.readFileSync(path.join(fresh, 'daily-secret.json'), 'utf8'));
    assert(/^[0-9a-f]{64}$/.test(kept.secret) && kept.from === new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10));
    assert.strictEqual(fs.statSync(path.join(fresh, 'daily-secret.json')).mode & 0o077, 0, 'readable by the server alone');
    console.log('guard    ok  the server: an IPv6 address counted with its neighbours; people playing alone, so many from one address; nothing sent when nothing changed; a seat not kept by asking for it; the day\'s deal the server\'s own, the same after a restart; hints, so many at once; the Results from players in two places');
    console.log('all good');
  } finally { if (child) await stopped(child); }
}

(async () => { await tables(); games(); await server(); })().catch((e) => { console.error(e); process.exit(1); });
