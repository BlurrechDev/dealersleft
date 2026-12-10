// Recording finished games: what a game's record says, which games are listed for everyone, and
// that the server's results file survives restarts, crashes mid-write and changes of version.
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { Room, GAMES, finalResult } = require('../engine/room.js');
const { Results, Daily } = require('../results.js');
const C = require('../engine/cards.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'dealersleft-results-'));
const game = (id, at, extra) => Object.assign({ v: 1, id, game: 'hearts', style: 'american', at, unit: 'Pts', low: true, players: [{ name: 'Ann', score: 12, won: true, bot: false }, { name: 'Bob', score: 104, won: false, bot: false }] }, extra);

// Play a whole game with the computer in every seat.
function playOut(id, opts, names) {
  const g = GAMES[id], s = g.create(Object.assign({}, g.defaults, opts), names);
  for (let i = 0; s.phase !== 'gameOver'; i++) {
    assert(i < 400000, id + ' did not finish');
    if (s.auto) g.advance(s);
    else if (s.phase === 'handOver') g.next(s);
    else { const seat = g.pending(s)[0]; g.act(s, seat, g.bot(s, seat)); }
  }
  return s;
}

function start(port, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(port), HOST: '127.0.0.1', RATE_LIMIT: 'off' }, env) });
    child.out = '';
    child.stdout.on('data', (d) => { child.out += d; if (child.out.includes('share its link')) resolve(child); });
    child.stderr.on('data', (d) => { child.out += d; });
    child.on('exit', (code) => reject(new Error('server exited ' + code)));
  });
}
const stop = (child) => new Promise((resolve) => { child.removeAllListeners('exit'); child.on('exit', resolve); child.kill('SIGTERM'); });

async function main() {
  // ---------- what a record says ----------
  {
    const seats = [{ kind: 'human' }, { kind: 'bot' }, { kind: 'human' }, { kind: 'bot' }];
    let s = playOut('hearts', {}, ['Ann', 'Ada', 'Bob', 'Bertie']);
    let r = finalResult('hearts', s, seats);
    assert.strictEqual(r.game, 'hearts'); assert.strictEqual(r.style, 'american'); assert(r.low, 'lowest score wins at hearts');
    assert.deepStrictEqual(r.players.map((p) => p.bot), [false, true, false, true]);
    const best = Math.min(...r.players.map((p) => p.score));
    assert(r.players.every((p) => p.won === (p.score === best)), 'the winner has the lowest score');
    assert(r.players.some((p) => p.score >= 100));

    s = playOut('poker', {}, ['Ann', 'Bob', 'Cy']);
    r = finalResult('poker', s, seats);
    assert.strictEqual(r.players.filter((p) => p.won).length, 1);
    assert.strictEqual(r.players.find((p) => p.won).score, 3000, 'the winner holds every chip');
    assert.strictEqual(r.unit, 'Chips');
    // Omaha Hi-Lo and Pineapple are recorded by their rule set, with every chip at the end.
    for (const style of ['omahahilo', 'pineapple', 'crazypineapple']) {
      s = playOut('poker', { style, chips: 400, sb: 10 }, ['Ann', 'Bob', 'Cy']);
      r = finalResult('poker', s, seats);
      assert.deepStrictEqual([r.style, r.players.find((p) => p.won).score], [style, 1200], style + ': its rule set, and the winner holds every chip');
    }
    // Five-Card Draw, Seven-Card Stud and Razz are kinds of Poker: the record says which.
    for (const style of ['draw', 'stud', 'razz']) {
      s = playOut('poker', { style, chips: 300 }, ['Ann', 'Bob', 'Cy']);
      r = finalResult('poker', s, seats);
      assert.deepStrictEqual([r.game, r.style, r.unit, r.players.filter((p) => p.won).length, r.players.find((p) => p.won).score], ['poker', style, 'Chips', 1, 900], style + ': the winner holds every chip');
    }

    s = playOut('bridge', { deals: 2 }, ['N', 'E', 'S', 'W']);
    r = finalResult('bridge', s, seats);
    assert.strictEqual(r.players[0].score, r.players[2].score, 'partners share a score in contract bridge');
    assert.strictEqual(r.players[0].won, r.players[2].won);
    assert(r.players.some((p) => p.won));

    s = playOut('bridge', { style: 'singapore', deals: 2 }, ['A', 'B', 'C', 'D']);
    r = finalResult('bridge', s, seats);
    assert.strictEqual(r.players.length, 4); assert(r.players.some((p) => p.won));

    s = playOut('rummy', { players: 3, target: 50 }, ['A', 'B', 'C']);
    r = finalResult('rummy', s, seats);
    assert(!r.low && r.unit === 'Pts' && r.players.some((p) => p.won && p.score >= 50), 'rummy is won on points scored');
    s = playOut('rummy', { players: 3, target: 50, scoring: 'penalty' }, ['A', 'B', 'C']);
    assert(finalResult('rummy', s, seats).low, 'or lost on penalty points');
    s = playOut('kalooki', { players: 3, limit: 100 }, ['A', 'B', 'C']);
    r = finalResult('kalooki', s, seats);
    assert(r.low && r.players.some((p) => p.score > 100) && r.players.every((p) => p.won === (p.score === Math.min(...r.players.map((q) => q.score)))), 'kalooki: the lowest score wins');
    s = playOut('contract', { players: 3 }, ['A', 'B', 'C']);
    r = finalResult('contract', s, seats);
    assert(r.low && r.unit === 'Pts' && s.stage === 6 && r.players.every((p, i) => p.score === s.scores[i] && p.won === (p.score === Math.min(...s.scores))), 'contract rummy: seven deals of Liverpool, and the lowest score wins');
    s = playOut('rummy500', { players: 3 }, ['A', 'B', 'C']);
    r = finalResult('rummy500', s, seats);
    assert(!r.low && r.unit === 'Pts' && r.style === null && r.players.filter((p) => p.won).length === 1 && r.players.find((p) => p.won).score === Math.max(...s.scores) && Math.max(...s.scores) >= 500, 'rummy 500: the highest score, at 500 or more, wins');
    s = playOut('gin', {}, ['A', 'B']);
    r = finalResult('gin', s, seats);
    assert(!r.low && r.unit === 'Pts' && r.players.length === 2 && r.players.filter((p) => p.won).length === 1, 'gin rummy: one winner, on points');
    assert(r.players.find((p) => p.won).score >= 100 + 100 + 25 && r.players.every((p, i) => p.score === s.totals[i]), 'gin rummy: the score is the total with the game and box bonuses');

    s = playOut('blackjack', { players: 3, hands: 5 }, ['A', 'B', 'C']);
    r = finalResult('blackjack', s, seats);
    const ahead = r.players.map((p) => p.score);
    assert(r.unit === 'Chips' && !r.low && r.players.length === 3 && r.players.every((p) => p.won === (p.score === Math.max(...ahead))), 'blackjack: furthest ahead of their stake wins');
    assert.deepStrictEqual(ahead, s.chips.map((c, i) => c - s.opts.chips * (1 + s.rebuys[i])), 'and the score is chips won or lost, new stakes counted against the player');
    s = playOut('blackjack', { style: 'spanish', players: 3, hands: 5 }, ['A', 'B', 'C']);
    r = finalResult('blackjack', s, seats);
    assert(r.style === 'spanish' && r.unit === 'Chips' && r.players.every((p, i) => p.score === s.chips[i] - s.opts.chips * (1 + s.rebuys[i])), 'spanish 21: kept as Blackjack, its rule set named');
    s = playOut('solitaire', {}, ['Solo']);
    r = finalResult('solitaire', s, [{ kind: 'human' }]);
    assert(r.unit === 'Cards' && r.players.length === 1 && r.players[0].score >= 0 && r.players[0].score <= 52, 'solitaire: the cards brought home');
    assert(r.players[0].won === (r.players[0].score === 52) && (r.ms != null) === r.players[0].won, 'and a time only when it came out');
    s = playOut('solitaire', { players: 3 }, ['A', 'B', 'C']);
    r = finalResult('solitaire', s, seats);
    assert(r.players.length === 3 && !r.low && r.players.every((p) => !p.won || p.score >= Math.max(...r.players.filter((q) => !q.won).map((q) => q.score), 0)), 'a solitaire race: nobody beaten has more cards home than a winner');
    assert.strictEqual(new Room({ gameId: 'solitaire', options: { players: 1 }, hosted: true }).seats.length, 2, 'a shared solitaire table is a race, so it has two seats at least');
    { const t = new Room({ gameId: 'hearts', hosted: true }); t.handle('p1', { type: 'join', name: 'Ann', key: 'k' }); t.handle('p1', { type: 'configure', gameId: 'solitaire', options: { players: 1, draw: 3 } }); assert.deepStrictEqual([t.gameId, t.seats.length, t.options.draw], ['solitaire', 2, 3]); t.handle('p1', { type: 'configure', gameId: 'solitaire', options: { players: 4 } }); assert.strictEqual(t.seats.length, 4); t.close(); }
    assert.strictEqual(new Room({ gameId: 'solitaire', options: { players: 1 } }).seats.length, 1, 'on your own device it is a game for one');
    for (const [id, unit, all] of [['freecell', 'Cards', 52], ['spider', 'Suits', 8]]) {
      s = playOut(id, {}, ['Solo']);
      r = finalResult(id, s, [{ kind: 'human' }]);
      assert(r.unit === unit && r.players.length === 1 && r.players[0].score >= 0 && r.players[0].score <= all, `${id}: what was got home, of ${all}`);
      assert(r.players[0].won === (r.players[0].score === all) && (r.ms != null) === r.players[0].won, `${id}: and a time only when it came out`);
      s = playOut(id, { players: 2 }, ['A', 'B']);
      r = finalResult(id, s, seats.slice(0, 2));
      assert(r.players.length === 2 && !r.low && r.players.every((p) => !p.won || p.score >= Math.max(...r.players.filter((q) => !q.won).map((q) => q.score), 0)), `a ${id} race: nobody beaten has more than a winner`);
      assert.deepStrictEqual([new Room({ gameId: id, options: { players: 1 }, hosted: true }).seats.length, new Room({ gameId: id, options: { players: 1 } }).seats.length], [2, 1], `${id}: a shared table is a race; on your own device, a game for one`);
    }
    {
      // A game for one, kept and carried on later in a new room on the same device.
      const play = (room, k) => { for (let i = 0; i < k && room.state.phase === 'play'; i++) room.handle('me', { type: 'game', action: room.game.bot(room.state, 0) }); };
      const a = new Room({ gameId: 'solitaire', options: { players: 1 } }); a.handle('me', { type: 'join', name: 'Ann' }); a.handle('me', { type: 'start' });
      play(a, 12);
      const kept = JSON.parse(JSON.stringify(a.state)), seen = JSON.stringify(a.viewFor('me').game);
      a.close();
      const got = [];
      const b = new Room({ gameId: 'solitaire', options: { players: 1 }, onResult: (x) => got.push(x) }); b.handle('me', { type: 'join', name: 'Ann' });
      assert.strictEqual(b.resume(kept), false, 'there is nothing to carry on before a game is dealt');
      b.handle('me', { type: 'start' });
      assert.strictEqual(b.resume({ game: 'hearts' }), false); assert.strictEqual(b.resume({ game: 'solitaire', boards: 'x' }), false, 'rubbish is refused and the new deal stays');
      assert.strictEqual(b.resume(kept), true);
      assert.strictEqual(JSON.stringify(b.viewFor('me').game), seen, 'the game is exactly as it was left');
      b.handle('me', { type: 'game', action: { type: 'undo' } }); // the moves made before can still be taken back
      play(b, 5000);
      assert(b.state.phase === 'gameOver' && got.length === 1, 'and is played to its end and recorded');
      assert.strictEqual(new Room({ gameId: 'solitaire', hosted: true }).resume(kept), false, 'never at a shared table');
      b.close();
    }

    // Pyramid and TriPeaks: the layout cards cleared, a time only for one cleared, races as Solitaire's.
    for (const id of ['pyramid', 'tripeaks']) {
      s = playOut(id, {}, ['Solo']);
      r = finalResult(id, s, [{ kind: 'human' }]);
      assert(r.unit === 'Cards' && r.players.length === 1 && r.players[0].score >= 0 && r.players[0].score <= 28, id + ': the cards cleared');
      assert(r.players[0].won === (r.players[0].score === 28) && (r.ms != null) === r.players[0].won, id + ': and a time only when it was cleared');
      s = playOut(id, { players: 3 }, ['A', 'B', 'C']);
      r = finalResult(id, s, seats);
      assert(r.players.length === 3 && !r.low && r.players.every((p) => !p.won || p.score >= Math.max(...r.players.filter((q) => !q.won).map((q) => q.score), 0)), id + ' race: nobody beaten cleared more than a winner');
      assert.strictEqual(new Room({ gameId: id, options: { players: 1 }, hosted: true }).seats.length, 2, id + ': a shared table is a race');
    }

    s = playOut('pickup', { players: 3 }, ['A', 'B', 'C']);
    r = finalResult('pickup', s, seats);
    assert.strictEqual(r.players.reduce((n, p) => n + p.score, 0), 52);
    assert.strictEqual(r.ms, null);
    s = playOut('pickup', { players: 1 }, ['Solo']);
    r = finalResult('pickup', s, [{ kind: 'human' }]);
    assert(r.ms >= 0 && r.players[0].score === 52, 'alone, the time is the result');
    assert.doesNotThrow(() => JSON.parse(JSON.stringify(r)));
  }
  console.log('results  ok  a record for each game: players, scores, winners');

  // ---------- the score sheet kept with a result ----------
  {
    const dir = tmp();
    const R = new Results({ dir });
    const sheet = [[13, 0], [0, 26], [5, 21]];
    assert(R.add(game('sheet-1', 1000, { rounds: sheet })));
    assert.deepStrictEqual(R.latest(null, 5)[0].rounds, sheet, 'a line for each hand, a number for each player');
    // A sheet that is not exactly that is dropped, and the game is still kept.
    const bad = [[[13, 0]], [[13, 0], [1]], [[13, 0], [1, 'x']], [[13, 0], [1, null]], 'sheet', Array.from({ length: 41 }, () => [1, 2]), [[13, 0], [1, Infinity]]];
    bad.forEach((rounds, k) => {
      assert(R.add(game('sheet-bad-' + k, 2000 + k, { rounds })));
      assert.strictEqual(R.latest(null, 1)[0].rounds, null, 'not a sheet: ' + JSON.stringify(rounds).slice(0, 40));
    });
    assert.strictEqual(R.latest(null, 50).length, 1 + bad.length);
    // Still there, sheet and all, after a restart.
    const again = new Results({ dir });
    assert.deepStrictEqual(again.latest(null, 50).find((r) => r.id === 'sheet-1').rounds, sheet);
  }
  console.log('results  ok  score sheet: kept with the result and across a restart, a malformed one dropped');

  // ---------- which games are listed ----------
  {
    const got = [];
    const table = (isPublic, hosted = true) => new Room({ gameId: 'pickup', options: { players: 2 }, hosted, isPublic, speed: 0.001, timeScale: 0.001, onResult: (r) => got.push(r) });
    const finish = async (room, pids) => {
      await sleep(30);
      for (let i = 0; room.state && room.state.phase !== 'gameOver'; i++) {
        assert(i < 3000, 'the game did not finish');
        const loose = room.state.cards.find((c) => c.owner == null);
        if (room.state.phase === 'play' && loose) room.handle(pids[i % pids.length], { type: 'game', action: { type: 'grab', card: loose.card } });
        else await sleep(2);
      }
    };
    let r = table(true);
    r.handle('p1', { type: 'join', name: 'Ann', key: 'a' }); r.handle('p2', { type: 'join', name: 'Bob', key: 'b' });
    r.handle('p1', { type: 'start' });
    await finish(r, ['p1', 'p2']);
    assert.strictEqual(got.length, 1, 'recorded once');
    assert(got[0].listed, 'a public table with two people is listed');
    assert.strictEqual(r.viewFor('p1').result.id, got[0].id, 'and the players are shown the same record');
    r.handle('p2', { type: 'leave' }); r.handle('p1', { type: 'here' });
    assert.strictEqual(got.length, 1, 'not recorded again when the table changes afterwards');
    r.handle('p1', { type: 'again' });
    assert.strictEqual(r.viewFor('p1').result, null);
    r.close();

    r = table(false);
    r.handle('p1', { type: 'join', name: 'Ann', key: 'a' }); r.handle('p2', { type: 'join', name: 'Bob', key: 'b' });
    r.handle('p1', { type: 'start' });
    await finish(r, ['p1', 'p2']);
    assert.strictEqual(got[1].listed, false, 'a private table is never listed');
    r.close();

    r = table(true);
    r.handle('p1', { type: 'join', name: 'Ann', key: 'a' });
    r.handle('p1', { type: 'start' });
    await finish(r, ['p1']);
    assert.strictEqual(got[2].listed, false, 'one person against the computer is their own business, even at a public table');
    assert.deepStrictEqual(got[2].players.map((p) => p.bot), [false, true]);
    r.close();

    r = table(false, false); // against the computer, in the browser
    r.handle('me', { type: 'join', name: 'Me' });
    r.handle('me', { type: 'start' });
    await finish(r, ['me']);
    assert.strictEqual(got[3].listed, false);
    assert(got[3].secs >= 0);
    clearTimeout(r.timer); Object.values(r.hands).forEach(clearTimeout);
  }
  console.log('results  ok  listed only for public tables with two or more people');

  // ---------- the file on disk ----------
  {
    const dir = tmp(), file = path.join(dir, 'results.jsonl'), logs = [];
    const open = (keep) => new Results({ dir, keep, games: Object.keys(GAMES), log: (m) => logs.push(m) });
    let R = open(50);
    assert(R.saving);
    assert(R.add(game('g1', 1)) && R.add(game('g2', 2)) && R.add(game('g3', 3, { game: 'poker' })));
    assert(!R.add(game('g2', 2)), 'the same game is not added twice');
    assert(!R.add({ id: 'bad' }) && !R.add(null) && !R.add(game('g9', 9, { game: 'tiddlywinks' })) && !R.add(game('g9', 9, { players: [{ name: '', score: 1 }] })), 'nonsense is refused');
    assert.deepStrictEqual(R.latest(null, 10).map((r) => r.id), ['g3', 'g2', 'g1'], 'newest first');
    assert.deepStrictEqual(R.latest('hearts', 1).map((r) => r.id), ['g2']);
    assert.strictEqual(fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).length, 3, 'on disk at once, one line each');

    // The server is stopped and a new one started (a redeployment): everything is still there.
    R = open(50);
    assert.deepStrictEqual(R.latest(null, 10).map((r) => r.id), ['g3', 'g2', 'g1']);

    // A crash in the middle of a write leaves half a line. A newer version of the code has also
    // written a line this version cannot show. Neither costs us the other results.
    const newer = JSON.stringify({ v: 7, id: 'future', kind: 'tournament', at: 5, rounds: [1, 2] });
    fs.appendFileSync(file, newer + '\n{"v":1,"id":"torn","game":"hear');
    R = open(50);
    assert.deepStrictEqual(R.latest(null, 10).map((r) => r.id), ['g3', 'g2', 'g1']);
    assert(logs.some((m) => /skipped 1 damaged line/.test(m)));
    let text = fs.readFileSync(file, 'utf8');
    assert(text.endsWith('\n') && !text.includes('"torn"'), 'the damaged line is gone');
    assert(text.includes(newer), 'the line from a newer version is kept for when that version runs again');
    assert(R.add(game('g4', 4)));
    R = open(50);
    assert.deepStrictEqual(R.latest(null, 10).map((r) => r.id), ['g4', 'g3', 'g2', 'g1'], 'and writing carries on cleanly after it');
    assert(!fs.existsSync(file + '.tmp'));

    // Only the newest are kept, in memory and (after a tidy) on disk.
    R = open(5);
    for (let i = 10; i < 30; i++) R.add(game('h' + i, i));
    assert.deepStrictEqual(R.latest(null, 99).map((r) => r.id), ['h29', 'h28', 'h27', 'h26', 'h25']);
    assert(fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).length <= 8);
    R = open(5);
    assert.strictEqual(R.latest(null, 99)[0].id, 'h29');

    // An empty file, and a file of rubbish, are both survivable.
    fs.writeFileSync(file, '');
    assert.strictEqual(open(5).latest(null, 9).length, 0);
    fs.writeFileSync(file, 'not json at all\n\n[1,2]\n"text"\n');
    R = open(5);
    assert.strictEqual(R.latest(null, 9).length, 0);
    assert(R.add(game('after', 1)));
    assert.strictEqual(open(5).latest(null, 9)[0].id, 'after');

    // Nowhere to write (a read-only disk, a wrong path): the server must still run.
    const blocked = path.join(dir, 'a-file-not-a-folder');
    fs.writeFileSync(blocked, 'x');
    const M = new Results({ dir: path.join(blocked, 'data'), log: (m) => logs.push(m) });
    assert(!M.saving);
    assert(logs.some((m) => /Results will not be saved/.test(m)), 'and it says so');
    assert(M.add(game('m1', 1)));
    assert.strictEqual(M.latest(null, 9)[0].id, 'm1', 'results are still shown until it restarts');

    // The folder stops being writable while running, then comes back: nothing recorded meanwhile is lost.
    R = open(50);
    const real = R.file;
    R.file = path.join(blocked, 'nope.jsonl');
    assert(R.add(game('w1', 100)) && R.add(game('w2', 101)));
    assert.strictEqual(R.unsaved.length, 2);
    R.file = real;
    R.flush();
    assert.strictEqual(R.unsaved.length, 0);
    assert.deepStrictEqual(open(50).latest(null, 2).map((r) => r.id), ['w2', 'w1']);
  }
  console.log('results  ok  file: restart, torn line, newer-version line, trimming, rubbish, unwritable folder');

  // ---------- the real server, stopped and started again ----------
  {
    const dir = tmp(), U = 'http://127.0.0.1:18380';
    const post = (p, body) => fetch(U + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
    const listed = async (q) => (await (await fetch(U + '/api/results' + (q || ''))).json()).results;
    const cards = []; for (const r of 'A23456789TJQK') for (const s of 'SHDC') cards.push(r + s);
    // Two people play a whole game of 52 Pickup at a table.
    const play = async (isPublic, names) => {
      const { code } = await post('/api/create', { gameId: 'pickup', options: { players: names.length }, public: isPublic });
      const pids = names.map((n) => 'pid-' + n.toLowerCase() + '-' + code);
      for (let i = 0; i < names.length; i++) await post('/api/action', { room: code, pid: pids[i], action: { type: 'join', name: names[i], key: 'key-' + i } });
      // (Each player's page holds its connection open: asking to join is not being at the table.)
      const ctl = new AbortController();
      for (const pid of pids) fetch(`${U}/api/events?room=${code}&pid=${pid}`, { signal: ctl.signal }).then(async (res) => { for (const r = res.body.getReader(); !(await r.read()).done;); }).catch(() => {});
      await sleep(100);
      await post('/api/action', { room: code, pid: pids[0], action: { type: 'start' } });
      await sleep(5600); // the cards are in the air, then 3, 2, 1, Go
      for (let i = 0; i < cards.length; i++) await post('/api/action', { room: code, pid: pids[i % pids.length], action: { type: 'game', action: { type: 'grab', card: cards[i] } } });
      await sleep(100);
      ctl.abort();
    };

    let child = await start(18380, { DATA_DIR: dir });
    try {
      assert(child.out.includes(path.join(dir, 'results.jsonl')), 'the server says where results are kept');
      assert.deepStrictEqual(await listed(), []);
      await Promise.all([play(true, ['Ann', 'Bob']), play(false, ['Cy', 'Di']), play(true, ['Eve'])]);
      const rows = await listed();
      assert.strictEqual(rows.length, 1, 'only the public game between two people is listed: ' + JSON.stringify(rows));
      assert.deepStrictEqual(rows[0].players.map((p) => [p.name, p.score, p.bot]), [['Ann', 26, false], ['Bob', 26, false]]);
      assert.strictEqual(rows[0].game, 'pickup');
      assert(rows[0].players.every((p) => p.won), 'a tie is a win for both');
      assert(!('listed' in rows[0]) && !JSON.stringify(rows).includes('key-'), 'nothing private goes out with it');
      assert.deepStrictEqual(await listed('?game=hearts'), []);
      assert.strictEqual((await listed('?game=pickup')).length, 1);
    } finally { await stop(child); }

    // Redeployed: a new server process, the same data folder.
    child = await start(18380, { DATA_DIR: dir });
    try {
      const rows = await listed();
      assert.strictEqual(rows.length, 1, 'the result is still there after a restart');
      assert.strictEqual(rows[0].players[0].name, 'Ann');
    } finally { child.removeAllListeners('exit'); child.kill('SIGKILL'); await sleep(150); } // this time it is killed outright

    fs.appendFileSync(path.join(dir, 'results.jsonl'), '{"half a li'); // as if it died mid-write
    child = await start(18380, { DATA_DIR: dir });
    try {
      assert.strictEqual((await listed()).length, 1, 'and after a crash that left a damaged line');
    } finally { await stop(child); }

    // With nowhere to save, the server still starts and still serves.
    const blocked = path.join(dir, 'blocked');
    fs.writeFileSync(blocked, 'x');
    child = await start(18380, { DATA_DIR: path.join(blocked, 'data') });
    try {
      assert(/Results will not be saved/.test(child.out) && /memory only/.test(child.out));
      assert.deepStrictEqual(await listed(), []);
      assert.strictEqual((await fetch(U + '/')).status, 200);
    } finally { await stop(child); }

    // Under systemd the folder comes from StateDirectory=.
    const state = tmp();
    child = await start(18380, { DATA_DIR: '', STATE_DIRECTORY: state });
    try { assert(child.out.includes(path.join(state, 'results.jsonl'))); } finally { await stop(child); }
  }
  console.log('results  ok  server: public game listed, private and solo not, kept across restart, kill and damage');
  // The moves that get today's Daily Solitaire out, found by the computer playing copies of the deal.
  const solve = (() => {
    const S = GAMES.solitaire;
    for (let go = 1; go <= 400; go++) {
      const x = S.create({ daily: true }, ['A']), chance = C.seeded(go), moves = []; S.advance(x); // (Go: the day's deal counts down first)
      for (let guard = 0; guard < 3000 && x.phase === 'play'; guard++) { const m = S.bot(x, 0, chance); moves.push(m); S.act(x, 0, m); }
      if (x.boards[0].out === 'won') return moves;
    }
    throw new Error('today\'s deal did not come out');
  })();

  // And today's Daily Pyramid and Daily TriPeaks, the same way.
  const clears = Object.fromEntries(['pyramid', 'tripeaks'].map((id) => {
    const G = GAMES[id];
    for (let go = 1; go <= 400; go++) {
      const x = G.create({ daily: true }, ['A']), chance = C.seeded(go), moves = []; G.advance(x);
      for (let guard = 0; guard < 400 && x.phase === 'play'; guard++) { const m = G.bot(x, 0, chance); moves.push(m); G.act(x, 0, m); }
      if (x.boards[0].out === 'won') return [id, moves];
    }
    throw new Error(`today's ${id} deal did not come out`);
  }));

  // ---------- the Daily Scatter board ----------
  {
    const dir = tmp(), today = GAMES.pickup.today();
    const run = (who, name, ms, extra) => Object.assign({ day: today, who, name, ms, at: Date.now(), id: who + ms }, extra);
    let D = new Daily({ dir });
    assert.deepStrictEqual(D.add(run('a', 'Ann', 30000)), { best: 30000, improved: true, rank: 1, count: 1 });
    assert.deepStrictEqual(D.add(run('b', 'Bob', 20000)), { best: 20000, improved: true, rank: 1, count: 2 });
    assert.deepStrictEqual(D.add(run('a', 'Ann', 40000)), { best: 30000, improved: false, rank: 2, count: 2 }, 'a slower go changes nothing');
    assert.deepStrictEqual(D.add(run('a', 'Annie', 15000)), { best: 15000, improved: true, rank: 1, count: 2 }, 'a faster one replaces it');
    assert.strictEqual(D.add(run('c', 'Cy', 5999)), null, 'too fast to be hands');
    assert.strictEqual(D.add(run('c', 'Cy', 20000, { day: '2020-01-01' })), null, 'a day long gone');
    assert.strictEqual(D.add(run('c', '', 20000)), null);
    let top = D.top(today, 50);
    assert.deepStrictEqual([top.count, top.top.map((e) => [e.name, e.ms])], [2, [['Annie', 15000], ['Bob', 20000]]]);
    assert(!JSON.stringify(top).includes('"who"'), 'the board does not say whose browser a line came from');
    assert.deepStrictEqual(D.top('2020-01-01', 50).top, []);
    // Restarted: the bests are still there. A torn line and old days are dropped, and the file is tidied.
    fs.appendFileSync(D.file, JSON.stringify({ v: 1, day: '2020-01-01', who: 'z', name: 'Zed', ms: 9000, at: 1, id: 'z' }) + '\n{"day":"' + today + '","who":"q","na');
    D = new Daily({ dir });
    assert.deepStrictEqual(D.top(today, 50).top.map((e) => e.name), ['Annie', 'Bob']);
    assert.strictEqual(fs.readFileSync(D.file, 'utf8').trim().split('\n').length, 2, 'one line for each player\'s best');
    assert.deepStrictEqual(D.add(run('b', 'Bob', 10000)).rank, 1);
    assert.deepStrictEqual(new Daily({ dir }).top(today, 1).top[0].name, 'Bob');
    // Nowhere to write: it still works, in memory.
    const mem = new Daily({ dir: path.join(dir, 'missing', 'deeper'), saving: false });
    assert.strictEqual(mem.add(run('a', 'Ann', 30000)).rank, 1);

    // Which runs count: one person, at a table on the server, start to finish.
    const got = [];
    const table = (opts, hosted) => new Room({ gameId: 'pickup', options: Object.assign({ players: 1, daily: true }, opts), hosted, speed: 0.001, timeScale: 0.001, onResult: (r) => got.push(r) });
    const clear = async (room, pid, helpAt) => {
      await sleep(30);
      for (let i = 0; room.state && room.state.phase !== 'gameOver'; i++) {
        assert(i < 5000, 'the scatter was not cleared');
        const loose = room.state.cards.find((c) => c.owner == null);
        // The computer picks one up for them (as it does for a player whose connection has gone).
        if (room.state.left === helpAt) { helpAt = -1; room.playFor(0, room.game.bot(room.state, 0)); continue; }
        if (room.state.phase === 'play' && loose) room.handle(pid, { type: 'game', action: { type: 'grab', card: loose.card } });
        else await sleep(2);
      }
    };
    let r = table({}, true);
    r.handle('p1', { type: 'join', name: 'Ann', key: 'key-ann-1' }); r.handle('p1', { type: 'start' });
    await clear(r, 'p1');
    assert(got[0].daily && got[0].day === today && got[0].ms > 0 && !got[0].listed, 'a daily run at a server table counts');
    r = table({}, false);
    r.handle('p1', { type: 'join', name: 'Ann' }); r.handle('p1', { type: 'start' });
    await clear(r, 'p1');
    assert(!got[1].daily, 'one played in the browser alone does not');
    r = table({ daily: false }, true);
    r.handle('p1', { type: 'join', name: 'Ann', key: 'key-ann-1' }); r.handle('p1', { type: 'start' });
    await clear(r, 'p1');
    assert(!got[2].daily, 'nor an ordinary go against the clock');
    r = table({}, true);
    r.handle('p1', { type: 'join', name: 'Ann', key: 'key-ann-1' }); r.handle('p1', { type: 'start' });
    await clear(r, 'p1', 20);
    assert(got[3] && !got[3].daily, 'nor one the computer helped with');

    // The Daily Solitaire has a board of its own, in a file of its own, with times to suit a game
    // that takes minutes.
    const sol = () => new Daily({ dir, file: 'daily-solitaire.jsonl', minMs: 20000, maxMs: 60 * 60000 });
    let SD = sol();
    assert.strictEqual(path.basename(SD.file), 'daily-solitaire.jsonl');
    assert.strictEqual(SD.add(run('a', 'Ann', 19999)), null, 'a deal got out in under twenty seconds is not a person\'s');
    assert.deepStrictEqual(SD.add(run('a', 'Ann', 45 * 60000)), { best: 2700000, improved: true, rank: 1, count: 1 }, 'three quarters of an hour is');
    assert.strictEqual(SD.add(run('b', 'Bob', 61 * 60000)), null);
    assert.deepStrictEqual(SD.add(run('b', 'Bob', 20000)).rank, 1);
    SD = sol();
    assert.deepStrictEqual(SD.top(today, 50).top.map((e) => [e.name, e.ms]), [['Bob', 20000], ['Ann', 2700000]], 'kept across a restart, slow times and all');
    assert.deepStrictEqual(new Daily({ dir }).top(today, 50).top.map((e) => e.name), ['Bob', 'Annie'], 'and the scatter\'s board is none the wiser');

    // Which Solitaire runs count: the day's deal, got out by one person at a table on the server.
    assert.strictEqual(solve.length > 40, true);
    const deal = (hosted) => { const t = new Room({ gameId: 'solitaire', options: { players: 1, daily: true }, hosted, speed: 0.001, timeScale: 0.001, onResult: (x) => got.push(x) }); t.handle('p1', { type: 'join', name: 'Ann', key: 'key-ann-1' }); t.handle('p1', { type: 'start' }); t.game.advance(t.state); return t; }; // (Go at once: the count down is the table's)
    const play = async (t, moves, helped) => {
      for (let i = 0; i < moves.length; i++) {
        if (i === 1) await sleep(5); // the clock starts with the first move
        if (helped && i === 3) t.playFor(0, moves[i]);
        else t.handle('p1', { type: 'game', action: moves[i] });
      }
    };
    r = deal(true); await play(r, solve);
    assert(got[4].daily && got[4].game === 'solitaire' && got[4].day === today && got[4].ms >= 5 && !got[4].listed, 'the day\'s deal got out at a server table counts');
    r = deal(true); await play(r, solve.slice(0, 10).concat({ type: 'giveUp' }));
    assert(got[5] && !got[5].daily && got[5].ms == null, 'one given up has no time and does not');
    r = deal(false); await play(r, solve);
    assert(got[6] && got[6].day === today && !got[6].daily, 'nor one played in the browser alone');
    r = deal(true); await play(r, solve, true);
    assert(got[7] && got[7].ms > 0 && !got[7].daily, 'nor one the computer helped with');

    // FreeCell and Spider: boards of their own, and the same rules for which runs count. A FreeCell
    // hint is the computer's help, so a deal got out with one stays off the board.
    for (const [id, file, minMs, maxMs] of [['freecell', 'daily-freecell.jsonl', 20000, 60 * 60000], ['spider', 'daily-spider.jsonl', 30000, 2 * 60 * 60000]]) {
      const G = GAMES[id], ways = [];
      for (let go = 1; go <= 40 && !ways.length; go++) {
        const x = G.create({ daily: true }, ['A']), chance = C.seeded(go), moves = []; G.advance(x);
        for (let guard = 0; guard < 3000 && x.phase === 'play'; guard++) { const m = G.bot(x, 0, chance); moves.push(m); G.act(x, 0, m); }
        if (x.boards[0].out === 'won') ways.push(moves);
      }
      assert(ways.length, `today's Daily ${G.name} did not come out`);
      const at = got.length;
      const table = (hosted) => { const t = new Room({ gameId: id, options: { players: 1, daily: true }, hosted, speed: 0.001, timeScale: 0.001, onResult: (x) => got.push(x) }); t.handle('p1', { type: 'join', name: 'Ann', key: 'key-ann-1' }); t.setConnected('p1', true); t.handle('p1', { type: 'start' }); t.game.advance(t.state); return t; }; // (Go at once: the count down is the table's)
      const go = async (t, moves, hint) => {
        for (let i = 0; i < moves.length; i++) {
          if (i === 1) await sleep(5);
          if (hint && i === 2) t.handle('p1', { type: 'game', action: { type: 'hint' } });
          t.handle('p1', { type: 'game', action: moves[i] });
        }
      };
      r = table(true); await go(r, ways[0]);
      assert(got[at] && got[at].daily && got[at].game === id && got[at].day === today && got[at].ms >= 5 && got[at].players[0].won, `the Daily ${G.name} got out at a server table counts`);
      r = table(false); await go(r, ways[0]);
      assert(got[at + 1] && !got[at + 1].daily, 'not one played in the browser alone');
      if (id === 'freecell') {
        r = table(true); await go(r, ways[0], true);
        assert(got[at + 2] && got[at + 2].players[0].won && !got[at + 2].daily, 'nor one got out with a hint');
      }
      const B = new Daily({ dir, file, minMs, maxMs });
      assert.strictEqual(B.add(run('a', 'Ann', minMs - 1)), null, 'too fast to be a person\'s');
      assert.deepStrictEqual(B.add(run('a', 'Ann', minMs)).rank, 1);
      assert.deepStrictEqual(new Daily({ dir }).top(today, 50).top.map((e) => e.name), ['Bob', 'Annie'], 'a board of its own');
    }
  }
  // A previous day's game can be played again, back to the first one: timed, and the day's own
  // cards, but not for that day's board. Never a day to come, nor one before the game began.
  {
    const P = GAMES.pickup, first = P.since, kept = [];
    const at = (hours) => new Date(Date.now() + hours * 3600000).toISOString().slice(0, 10);
    assert.deepStrictEqual([first, GAMES.solitaire.since], ['2026-12-05', '2026-12-06'], 'the days the two daily games began');
    const again = new Room({ gameId: 'pickup', options: { players: 1, daily: true, day: first }, hosted: true, speed: 0.001, timeScale: 0.001, onResult: (x) => kept.push(x) });
    again.handle('p1', { type: 'join', name: 'Ann', key: 'key-ann-1' }); again.handle('p1', { type: 'start' });
    assert.deepStrictEqual([again.state.day, again.state.past, again.viewFor('p1').game.past], [first, true, true], 'the first day\'s scatter, marked as played again');
    const lay = (s) => s.cards.map((c) => [c.card, c.x, c.y].join(':')).join(' ');
    const laid = lay(again.state);
    await sleep(30);
    for (let i = 0; again.state.phase !== 'gameOver'; i++) {
      assert(i < 5000, 'the scatter was not cleared');
      const loose = again.state.cards.find((c) => c.owner == null);
      if (again.state.phase === 'play' && loose) again.handle('p1', { type: 'game', action: { type: 'grab', card: loose.card } }); else await sleep(2);
    }
    assert(kept.length === 1 && !kept[0].daily && kept[0].day === first && kept[0].ms > 0, 'timed, and known by its day, but not a run for the board');
    again.handle('p1', { type: 'again', day: at(0) });
    assert.deepStrictEqual([again.state.day, again.state.past, lay(again.state)], [first, true, laid], 'played again, it is still that day\'s scatter');
    // Today's game asked for as one played again (it is yesterday where the player is, but still today somewhere).
    const asked = P.create({ players: 1, daily: true, day: at(0), past: true }, ['A']);
    assert.deepStrictEqual([asked.day, asked.past], [at(0), true]);
    const day = (d, game) => { const s = (game || P).create({ players: 1, daily: true, day: d }, ['A']); return [s.day, s.past]; };
    assert.deepStrictEqual(day('2026-12-04'), [at(0), false], 'no day before the first');
    assert.deepStrictEqual(day('2026-12-05', GAMES.solitaire), [at(0), false], 'and the Solitaire began a day later');
    assert.deepStrictEqual(day(at(48)), [at(0), false], 'no day to come');
    assert.deepStrictEqual(day('2026-12-32'), [at(0), false], 'and no day that is not one');
    assert.deepStrictEqual(day(at(0)), [at(0), false], 'today is today');
    if (at(-48) >= GAMES.solitaire.since) assert.deepStrictEqual(day(at(-48), GAMES.solitaire), [at(-48), true], 'the day before yesterday\'s deal');
    const C2 = require('../engine/cards.js'), then = Date.UTC(2027, 2, 10, 15);
    assert.deepStrictEqual(['2027-01-31', '2027-02-29', '2027-03-08', '2027-03-10', '2027-03-11', '2027-03-12', '2026-12-05'].map((d) => C2.dayFor(d, then, '2026-12-06')),
      ['2027-01-31', '2027-03-10', '2027-03-08', '2027-03-10', '2027-03-11', '2027-03-10', '2027-03-10'], 'any real day from the first to today, wherever today is');
    assert.deepStrictEqual(['2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11'].map((d) => C2.pastDay(d, then)), [true, true, false, false], 'a day is past once it is over everywhere');
  }
  console.log('daily    ok  board: best per player, ranks, too-fast and old runs refused, restart; which runs count; a second board for the Daily Solitaire; previous days played again, off the board');

  // ---------- the board on the real server ----------
  {
    const dir = tmp(), U = 'http://127.0.0.1:18381';
    const post = (p, body) => fetch(U + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
    const board = async (q) => (await fetch(U + '/api/daily' + (q || ''))).json();
    const cards = []; for (const r of 'A23456789TJQK') for (const s of 'SHDC') cards.push(r + s);
    // A browser at the table: it holds the event stream open and remembers the latest view.
    const watch = (code, pid) => {
      const w = { view: null, ctl: new AbortController() };
      fetch(`${U}/api/events?room=${code}&pid=${pid}`, { signal: w.ctl.signal }).then(async (res) => {
        assert.strictEqual(res.status, 200);
        let buf = '';
        for await (const chunk of res.body) {
          buf += Buffer.from(chunk).toString();
          for (let i; (i = buf.indexOf('\n\n')) >= 0; buf = buf.slice(i + 2)) {
            const m = /^data: (.*)$/m.exec(buf.slice(0, i));
            if (m) w.view = JSON.parse(m[1]);
          }
        }
      }).catch(() => {});
      return w;
    };
    // One person clears today's scatter at a table of their own, taking at least `ms`: a card at a
    // time, evenly, as hands do. burst: as a program might instead, 51 cards the moment the count
    // down ends and the last when the time is up.
    const go = async ([code, pid, w], ms, first, burst) => {
      await post('/api/action', { room: code, pid, action: { type: first ? 'start' : 'again' } });
      await sleep(5600); // the throw and the countdown
      const t0 = Date.now();
      for (let i = 0; i < 52; i++) {
        await sleep(Math.max(0, (burst ? (i < 51 ? 0 : ms) : ((i + 1) * ms) / 52) - (Date.now() - t0)));
        await post('/api/action', { room: code, pid, action: { type: 'game', action: { type: 'grab', card: cards[i] } } });
      }
      for (let i = 0; !(w.view && w.view.result && w.view.game.phase === 'gameOver'); i++) { assert(i < 200, 'no result arrived'); await sleep(20); }
      return w.view.result;
    };
    const seat = async (name, key) => {
      const { code } = await post('/api/create', { gameId: 'pickup', options: { players: 1, rounds: 1, daily: true } });
      const pid = 'pid-daily-' + name.toLowerCase();
      await post('/api/action', { room: code, pid, action: { type: 'join', name, key } });
      return [code, pid, watch(code, pid)];
    };
    let child = await start(18381, { DATA_DIR: dir });
    try {
      const empty = await board();
      assert.deepStrictEqual([empty.day, empty.today, empty.count, empty.top], [GAMES.pickup.today(), GAMES.pickup.today(), 0, []]);
      const [ann, bob, dot, eve] = [await seat('Ann', 'key-ann-daily'), await seat('Bob', 'key-bob-daily'), await seat('Dot', 'key-dot-daily'), await seat('Eve')];
      const [quick, slow, program, keyless] = await Promise.all([go(ann, 0, true), go(bob, 6600, true), go(dot, 6600, true, true), go(eve, 6600, true)]);
      assert(keyless.daily && keyless.board === null && /Stays off the Board/.test(keyless.off), 'nor is a run from a browser with no key to know it by: a line would be anybody\'s who typed the name');
      assert(quick.daily && quick.board === null, 'a time no hands could manage is not put on the board');
      assert(program.daily && program.board === null && program.ms >= 6000 && !program.off, 'nor is a time hands could manage, made of moves they could not: 51 cards at once and a wait');
      assert.deepStrictEqual([slow.board.rank, slow.board.count, slow.board.improved], [1, 1, true]);
      const again = await go(ann, 6100, false);
      assert.deepStrictEqual([again.board.rank, again.board.count], [1, 2], 'playing again at the same table counts too');
      const b = await board();
      assert.deepStrictEqual(b.top.map((e) => e.name), ['Ann', 'Bob']);
      assert(b.top[0].ms >= 6000 && b.top[0].ms < b.top[1].ms, 'timed by the server');
      assert(!JSON.stringify(b).includes('key-') && !('who' in b.top[0]), 'nothing private goes out with it');
      assert.deepStrictEqual((await board('?day=2020-01-01')).top, []);
      assert.deepStrictEqual((await (await fetch(U + '/api/results')).json()).results, [], 'and the runs are not in the list of public games');
      // The Daily Solitaire is asked for by name and has its own board. A deal got out by a script
      // in a moment is timed, told so, and left off it.
      const none = await board('?game=solitaire');
      assert.deepStrictEqual([none.game, none.day, none.today, none.count, none.top], ['solitaire', b.day, b.today, 0, []]);
      assert.strictEqual(b.game, 'pickup');
      const made = await post('/api/create', { gameId: 'solitaire', options: { players: 1, daily: true } });
      await post('/api/action', { room: made.code, pid: 'pid-daily-sol', action: { type: 'join', name: 'Cy', key: 'key-cy-daily' } });
      const cy = watch(made.code, 'pid-daily-sol');
      await post('/api/action', { room: made.code, pid: 'pid-daily-sol', action: { type: 'start' } });
      for (let i = 0; !(cy.view && cy.view.game && cy.view.game.phase === 'play'); i++) { assert(i < 300, 'no Go'); await sleep(20); } // the count down, 3, 2, 1
      for (const m of solve) await post('/api/action', { room: made.code, pid: 'pid-daily-sol', action: { type: 'game', action: m } });
      for (let i = 0; !(cy.view && cy.view.result && cy.view.game.phase === 'gameOver'); i++) { assert(i < 200, 'no Solitaire result arrived'); await sleep(20); }
      assert.deepStrictEqual([cy.view.seats.length, cy.view.game.day, cy.view.game.won], [1, b.today, true], 'a table of one on the server, dealt the day\'s deal');
      assert(cy.view.result.daily && cy.view.result.board === null && cy.view.result.ms > 0, 'too fast to be a person: timed, but not put on the board');
      assert.strictEqual((await board('?game=solitaire')).count, 0);
      assert.strictEqual((await board()).count, 2, 'and the scatter\'s board is as it was');
      cy.ctl.abort();
      // The Daily Pyramid and Daily TriPeaks: boards of their own, dealt and timed at the server the same way.
      for (const id of ['pyramid', 'tripeaks']) {
        const empty = await board('?game=' + id);
        assert.deepStrictEqual([empty.game, empty.day, empty.count], [id, b.day, 0]);
        const t = await post('/api/create', { gameId: id, options: { players: 1, daily: true } }), pid = 'pid-daily-' + id;
        await post('/api/action', { room: t.code, pid, action: { type: 'join', name: 'Eve', key: 'key-eve-' + id } });
        const eve = watch(t.code, pid);
        await post('/api/action', { room: t.code, pid, action: { type: 'start' } });
        for (let i = 0; !(eve.view && eve.view.game && eve.view.game.phase === 'play'); i++) { assert(i < 300, 'no Go'); await sleep(20); } // the count down, 3, 2, 1
        for (const m of clears[id]) await post('/api/action', { room: t.code, pid, action: { type: 'game', action: m } });
        for (let i = 0; !(eve.view && eve.view.result && eve.view.game.phase === 'gameOver'); i++) { assert(i < 200, `no ${id} result arrived`); await sleep(20); }
        assert.deepStrictEqual([eve.view.seats.length, eve.view.game.day, eve.view.game.won], [1, b.today, true], id + ': a table of one, the day\'s deal, cleared');
        assert(eve.view.result.daily && eve.view.result.board === null && eve.view.result.ms > 0, id + ': too fast to be a person, so off the board');
        assert.strictEqual((await board('?game=' + id)).count, 0);
        eve.ctl.abort();
      }
      assert.strictEqual((await board('?game=solitaire')).count, 0, 'and the others\' boards are as they were');
      // The day is the date where the player is: the page gives it, the table deals that day's
      // deal, and that day's board can be asked for. Played again after midnight there, it is the
      // new day's. A date that is today nowhere gets Greenwich's.
      {
        const at = (hours) => new Date(Date.now() + hours * 3600000).toISOString().slice(0, 10);
        const other = at(14) !== at(0) ? at(14) : at(-12), pid = 'pid-daily-far';
        const far = await post('/api/create', { gameId: 'solitaire', options: { players: 1, daily: true, day: other } });
        await post('/api/action', { room: far.code, pid, action: { type: 'join', name: 'Di', key: 'key-di-daily' } });
        const di = watch(far.code, pid);
        await post('/api/action', { room: far.code, pid, action: { type: 'start' } });
        for (let i = 0; !(di.view && di.view.game); i++) { assert(i < 200, 'no deal arrived'); await sleep(20); }
        assert.strictEqual(di.view.game.day, other, 'dealt the day where the player is');
        assert.deepStrictEqual([(await board('?game=solitaire&day=' + other)).day, (await board('?day=' + other)).day], [other, other], 'and that day\'s board is the one given');
        for (let i = 0; di.view.game.phase !== 'play'; i++) { assert(i < 300, 'no Go'); await sleep(20); } // the count down, 3, 2, 1
        await post('/api/action', { room: far.code, pid, action: { type: 'game', action: { type: 'giveUp' } } });
        for (let i = 0; di.view.game.phase !== 'gameOver'; i++) { assert(i < 200, 'the deal was not given up'); await sleep(20); }
        await post('/api/action', { room: far.code, pid, action: { type: 'again', day: at(0) } });
        for (let i = 0; di.view.game.phase === 'gameOver'; i++) { assert(i < 200, 'no new deal arrived'); await sleep(20); }
        assert.strictEqual(di.view.game.day, at(0), 'played again on a new day, it is the new day\'s deal');
        di.ctl.abort();
        const never = await post('/api/create', { gameId: 'solitaire', options: { players: 1, daily: true, day: '2020-01-01' } });
        await post('/api/action', { room: never.code, pid, action: { type: 'join', name: 'Di', key: 'key-di-daily' } });
        const no = watch(never.code, pid);
        await post('/api/action', { room: never.code, pid, action: { type: 'start' } });
        for (let i = 0; !(no.view && no.view.game); i++) { assert(i < 200, 'no deal arrived'); await sleep(20); }
        assert.strictEqual(no.view.game.day, at(0), 'a date that is today nowhere gets the date in Greenwich');
        no.ctl.abort();
      }
      ann[2].ctl.abort(); bob[2].ctl.abort();
    } finally { await stop(child); }
    child = await start(18381, { DATA_DIR: dir });
    try { assert.deepStrictEqual((await board()).top.map((e) => e.name), ['Ann', 'Bob'], 'the board is still there after a restart'); } finally { await stop(child); }
  }
  console.log('daily    ok  server: runs timed by the server, best kept, board listed, kept across a restart; the Daily Solitaire dealt and timed there, with its own board; the day is the player\'s own date');
  console.log('all good');
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
