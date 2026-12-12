// What a shared table does when players leave or go quiet. Every waiting time is shrunk a
// thousandfold (timeScale), so a one-minute turn limit is 60 milliseconds here.
'use strict';
const assert = require('assert');
const { Room, GAMES } = require('../engine/room.js');
const poker = require('../engine/poker.js');
const bridge = require('../engine/bridge.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const table = (gameId, extra) => new Room(Object.assign({ gameId, hosted: true, timeScale: 0.001, speed: 0.001, quick: true }, extra));
const join = (room, pid, name) => room.handle(pid, { type: 'join', name, key: 'key-of-' + name.toLowerCase() });
const texts = (room) => room.notices.map((n) => n.text);
const seatView = (room, i) => room.viewFor('nobody').seats[i];

// Play the listed players' turns for them (as a person at the table would) until the test says stop.
async function drive(room, pids, until, limit = 4000) {
  const t0 = Date.now();
  while (!until()) {
    if (Date.now() - t0 > limit) return false;
    for (const pid of pids) {
      const seat = room.seatOf(pid);
      if (room.state && seat >= 0 && !['handOver', 'gameOver'].includes(room.state.phase) && !room.state.auto && room.game.pending(room.state).includes(seat)) {
        const move = room.game.bot(room.state, seat);
        if (move) room.handle(pid, { type: 'game', action: move }); // (no move: letting a timed window run)
      }
    }
    await sleep(2);
  }
  return true;
}

// How many hands (deals, throws) a table's game has got to.
const roundsOf = (r) => { const s = r.state || {}; return s.handNo != null ? s.handNo : s.dealNo != null ? s.dealNo : s.roundNo || 0; };

async function main() {
  // ---------- leaving the lobby ----------
  {
    const r = table('hearts');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    assert.strictEqual(r.hostPid, 'p1');
    r.handle('p1', { type: 'leave' });
    assert.strictEqual(r.seats[0].kind, 'empty', 'the seat is free at once');
    assert.strictEqual(r.hostPid, 'p2', 'the table passes to someone who is here');
    assert(texts(r).includes('Bob Is Now the Host'));
    r.handle('p2', { type: 'leave' });
    assert(r.closed, 'a table everyone has left is closed');
    assert.throws(() => join(r, 'p3', 'Cy'), /closed/i);
  }
  { // closing the page in the lobby: the seat is kept for a moment, then freed
    const r = table('hearts');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.setConnected('p2', false);
    assert.strictEqual(r.seats[1].kind, 'human', 'a refresh does not lose the seat');
    await sleep(120);
    assert.strictEqual(r.seats[1].kind, 'empty');
    assert(!r.members.has('p2'));
  }
  { // the same browser coming back within that moment keeps the seat; a stranger using the name does not get it
    const r = table('hearts');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    assert(!r.keeps('key-of-bob'), 'a seat whose player is at the table is not one kept for their browser to take back');
    r.setConnected('p2', false);
    // (What the site's own pages ask before they show the way back to a table: see /api/table in server.js.)
    assert(r.keeps('key-of-bob') && !r.keeps('key-of-ann') && !r.keeps('somebody-elses-key') && !r.keeps(null) && !r.keeps({}), 'the seat of a player who has gone is kept for their browser, and for nobody else');
    assert.throws(() => r.handle('p9', { type: 'join', name: 'bob', key: 'somebody-elses-key' }), /already called bob/i, 'a name somebody here has is refused');
    assert(!r.members.has('p9'), 'and the refused player is not at the table');
    r.handle('p9', { type: 'join', name: 'Rob', key: 'somebody-elses-key' });
    assert.strictEqual(r.seatOf('p9'), 2, 'another name, different browser: a seat of their own');
    r.handle('p9', { type: 'join', name: 'Rob', key: 'somebody-elses-key' }); // coming back as yourself is fine
    assert.throws(() => r.handle('p9', { type: 'join', name: 'Ann', key: 'somebody-elses-key' }), /already called Ann/i, 'nor can a seated player change to a taken name');
    join(r, 'p2b', 'Bob');
    assert.strictEqual(r.seatOf('p2b'), 1, 'same browser: the old seat');
    assert(!r.keeps('key-of-bob'), 'and once it is taken back it is no longer waiting');
    await sleep(120);
    assert.strictEqual(r.seats[1].kind, 'human');
  }
  { // starting drops anyone who is not here
    const r = table('hearts');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.setConnected('p2', false);
    r.handle('p1', { type: 'start' });
    assert.strictEqual(r.seats[1].kind, 'bot');
    assert.strictEqual(r.seats.filter((s) => s.kind === 'human').length, 1);
  }
  console.log('room     ok  leaving the lobby: seat freed, host passes, table closes, seat kept by browser key');

  // ---------- fewer seats: the computer's players go before anybody ----------
  {
    const kinds = (r) => r.seats.map((x) => (x.kind === 'human' ? x.name : x.kind === 'bot' ? 'bot' : '-')).join(' ');
    const r = table('hearts');
    join(r, 'p1', 'Ann');
    r.handle('p1', { type: 'addBot' }); r.handle('p1', { type: 'addBot' });
    join(r, 'p2', 'Bob'); // the fourth seat, behind two computer players
    assert.strictEqual(kinds(r), 'Ann bot bot Bob');
    r.handle('p1', { type: 'configure', gameId: 'hearts', options: Object.assign({}, r.options, { players: 3 }) });
    assert.strictEqual(kinds(r), 'Ann bot Bob', 'one seat fewer: a computer player goes, the last of them, and Bob stays');
    assert.strictEqual(r.viewFor('p2').bumped, undefined, 'nobody who kept a seat is told they lost one');
    r.handle('p1', { type: 'configure', gameId: 'solitaire', options: { players: 2 } });
    assert.strictEqual(kinds(r), 'Ann Bob', 'two seats: both people keep theirs and the computer goes');
    join(r, 'p3', 'Cy');
    assert.strictEqual(r.seatOf('p3'), -1, 'a full table: the newcomer watches');
    assert.strictEqual(r.viewFor('p3').bumped, undefined, 'and was never sitting, so lost nothing');
    // More people than seats: the seats stay with those listed first, and whoever loses one is told why.
    r.handle('p1', { type: 'configure', gameId: 'hearts', options: { players: 4 } });
    join(r, 'p3', 'Cy'); r.handle('p1', { type: 'addBot' });
    assert.strictEqual(kinds(r), 'Ann Bob Cy bot');
    r.handle('p1', { type: 'configure', gameId: 'solitaire', options: { players: 2 } });
    assert.strictEqual(kinds(r), 'Ann Bob', 'three people for two seats: the computer goes, then the person listed last');
    assert.deepStrictEqual(r.viewFor('p3').bumped, { seats: 2, people: 3, by: 'Ann' }, 'Cy is told: two seats, three people sitting, and who changed it');
    assert.strictEqual(r.viewFor('p1').bumped, undefined); assert.strictEqual(r.viewFor('p2').bumped, undefined);
    r.handle('p1', { type: 'configure', gameId: 'solitaire', options: { players: 3 } });
    assert.strictEqual(kinds(r), 'Ann Bob -', 'a seat opens: it is not taken for them');
    assert(r.viewFor('p3').bumped, 'and they are still told, until they sit');
    join(r, 'p3', 'Cy');
    assert.strictEqual(kinds(r), 'Ann Bob Cy');
    assert.strictEqual(r.viewFor('p3').bumped, undefined, 'sitting again: nothing more to say');
  }
  console.log('room     ok  fewer seats: computer players go first, then the people listed last, who are told why');

  // ---------- leaving mid-game, replacement on ----------
  {
    const r = table('hearts');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.handle('p1', { type: 'start' });
    r.handle('p2', { type: 'leave' });
    assert.strictEqual(seatView(r, 1).status, 'covered');
    assert(texts(r).includes('The Computer Is Playing for Bob'), 'everyone is told');
    assert(r.state.log.includes('The Computer Is Playing for Bob'), 'and it is in the log');
    assert(await drive(r, ['p1'], () => r.state.phase === 'handOver'), 'the hand is played out with the computer in the empty chair');
    assert.throws(() => r.handle('p8', { type: 'join', name: 'Bob', key: 'not-bobs-key-at-all' }), /already called Bob/i, 'the name of a player who is away is still theirs');
    r.handle('p8', { type: 'join', name: 'Bobby', key: 'not-bobs-key-at-all' });
    assert.strictEqual(r.seatOf('p8'), -1, 'and a stranger does not take the seat');
    join(r, 'p2again', 'Bob');
    assert.strictEqual(r.seatOf('p2again'), 1, 'the browser that held it does');
    assert.strictEqual(seatView(r, 1).status, 'here');
    assert(texts(r).includes('Bob Is Back'));
  }
  { // a dropped connection is waited for, then covered
    const r = table('hearts');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.handle('p1', { type: 'start' });
    r.setConnected('p2', false);
    assert.strictEqual(seatView(r, 1).status, 'here', 'not at once');
    await sleep(120);
    assert.strictEqual(seatView(r, 1).status, 'covered');
    r.setConnected('p2', true);
    assert.strictEqual(seatView(r, 1).status, 'here');
  }
  { // the host leaving mid-game hands the table on
    const r = table('hearts');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.handle('p1', { type: 'start' });
    r.handle('p1', { type: 'leave' });
    assert.strictEqual(r.hostPid, 'p2');
    r.handle('p2', { type: 'leave' });
    assert(r.closed, 'nobody left: the table closes rather than the computer playing itself');
  }
  { // every page closed or lost mid-game: the computer players stop rather than play on to nobody,
    // and pick up again when someone comes back
    const r = table('hearts');
    join(r, 'p1', 'Ann');
    r.handle('p1', { type: 'start' });
    r.setConnected('p1', false);
    await sleep(150); // past the grace: Ann's seat would be covered, and the hand played out
    const frozen = JSON.stringify(r.state);
    await sleep(150);
    assert.strictEqual(JSON.stringify(r.state), frozen, 'nothing is played while nobody is here');
    assert(!r.timer && !Object.values(r.hands).some(Boolean), 'and no computer move is waiting');
    assert(!r.closed, 'the table is kept for whoever comes back');
    r.setConnected('p1', true);
    assert(await drive(r, ['p1'], () => r.state.phase === 'handOver'), 'back: the game goes on');
  }
  { // the same with no turns (52 Pickup): nobody here, nobody picking up
    const r = table('pickup');
    join(r, 'p1', 'Ann');
    r.handle('p1', { type: 'start' });
    r.setConnected('p1', false);
    await sleep(150);
    const frozen = JSON.stringify(r.state);
    await sleep(150);
    assert.strictEqual(JSON.stringify(r.state), frozen, 'the computer players stop picking up');
    const t0 = Date.now();
    while (!r.closed && Date.now() - t0 < 3000) await sleep(10);
    assert(r.closed, 'and nobody coming back, the table closes');
  }
  console.log('room     ok  leaving mid-game with replacement on: computer takes over, notices, return; with nobody left connected it stops');

  // ---------- replacement off ----------
  {
    const r = table('hearts');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.handle('p1', { type: 'configure', cover: false });
    r.handle('p1', { type: 'start' });
    r.handle('p2', { type: 'leave' });
    assert.strictEqual(seatView(r, 1).status, 'away');
    assert(texts(r).includes('Bob Has Left: The Game Is Waiting for Them'));
    assert(!(await drive(r, ['p1'], () => r.state.phase === 'handOver', 150)), 'the game waits');
    assert(r.game.pending(r.state).includes(1));
    assert.throws(() => r.handle('p1', { type: 'remove', seat: 0 }), 'a player who is here cannot be replaced');
    join(r, 'p5', 'Watcher');
    assert.throws(() => r.handle('p5', { type: 'remove', seat: 1 }), /host/i);
    r.handle('p1', { type: 'remove', seat: 1 });
    assert.strictEqual(r.seats[1].kind, 'bot');
    assert(seatView(r, 1).took);
    assert(await drive(r, ['p1'], () => r.state.phase === 'handOver'), 'and then goes on');
  }
  console.log('room     ok  replacement off: the game waits, the host can hand the seat to the computer');

  // ---------- turn time limit ----------
  {
    const r = table('hearts');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.handle('p1', { type: 'configure', turnLimit: 30, onTimeout: 'play' });
    r.handle('p1', { type: 'start' });
    const v = r.viewFor('p1');
    assert(v.clock[0] > 0 && v.clock[0] <= 30 && v.clock[1] > 0, 'both players are on the clock: ' + JSON.stringify(v.clock));
    await sleep(60);
    assert(texts(r).some((t) => t.startsWith('Time Ran Out: The Computer Played for')), 'a move is made for a quiet player');
    assert.strictEqual(seatView(r, 0).status, 'here', 'and they stay in');
    // Bob plays on; Ann never does.
    assert(await drive(r, ['p2'], () => seatView(r, 0).idle), 'three in a row counts as leaving');
    assert.strictEqual(seatView(r, 0).status, 'covered');
    assert(texts(r).includes('Ann Ran Out of Time: The Computer Is Playing for Them'));
    assert.strictEqual(seatView(r, 1).status, 'here', 'the player who kept playing is untouched');
    // Nobody presses Deal Next Hand.
    assert(await drive(r, ['p2'], () => r.state.handNo >= 2, 8000), 'the next hand dealt itself (hand ' + r.state.handNo + ')');
    assert(texts(r).filter((t) => /Ann Ran Out/.test(t)).length === 1, 'said once, not every turn');
    r.handle('p1', { type: 'back' });
    assert.strictEqual(seatView(r, 0).status, 'here', "I'm Back");
    assert.strictEqual(seatView(r, 0).idle, false);
  }
  { // everybody asleep: the computer finishes the hand, then the table stops rather than dealing for ever
    const r = table('hearts');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.handle('p1', { type: 'configure', turnLimit: 30, onTimeout: 'leave' });
    r.handle('p1', { type: 'start' });
    assert(await drive(r, [], () => r.state.phase === 'handOver', 8000));
    await sleep(150);
    assert.strictEqual(r.state.handNo, 1);
    assert.strictEqual(r.viewFor('p1').nextIn, null);
    r.handle('p1', { type: 'back' });
    assert(r.viewFor('p1').nextIn > 0, 'someone waking starts the countdown to the next hand');
  }
  { // "Treat as Left", with replacement off: one time-out and the game waits for them
    const r = table('hearts');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.handle('p1', { type: 'configure', turnLimit: 30, onTimeout: 'leave', cover: false });
    r.handle('p1', { type: 'start' });
    await sleep(80);
    assert.strictEqual(seatView(r, 1).status, 'away');
    assert(!texts(r).some((t) => t.startsWith('Time Ran Out: The Computer Played')), 'nothing is played for them');
    assert(texts(r).some((t) => /Ran Out of Time: The Game Is Waiting for Them/.test(t)));
    r.handle('p2', { type: 'back' });
    assert.strictEqual(seatView(r, 1).status, 'here');
  }
  { // a player who plays in time is never touched, and the clock restarts for each turn
    const r = table('hearts');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.handle('p1', { type: 'configure', turnLimit: 120 });
    r.handle('p1', { type: 'start' });
    assert(await drive(r, ['p1', 'p2'], () => r.state.phase === 'handOver'));
    assert(!texts(r).some((t) => /Ran Out/.test(t)), 'no time-outs: ' + texts(r));
  }
  { // poker: the move made for a quiet player never puts chips in
    const s = poker.create(poker.defaults, ['Ann', 'Bob', 'Cy']);
    for (let i = 0; i < 40 && s.phase !== 'gameOver'; i++) {
      if (s.auto) { poker.advance(s); continue; }
      if (s.phase === 'handOver') { poker.next(s); continue; }
      const seat = poker.pending(s)[0], move = poker.idleMove(s, seat);
      assert(['check', 'fold'].includes(move.type));
      poker.act(s, seat, move);
    }
    const r = table('poker');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.handle('p1', { type: 'configure', turnLimit: 30 });
    r.handle('p1', { type: 'start' });
    await sleep(120);
    assert(texts(r).some((t) => t.startsWith('Time Ran Out')));
    // Draw, Stud and Razz: nothing but the bring-in, which has to be put in; a quiet player stands pat.
    const T = GAMES.poker;
    for (const style of ['draw', 'stud', 'razz']) {
      const t = T.create({ style }, ['Ann', 'Bob', 'Cy']);
      for (let i = 0; i < 200 && t.phase !== 'gameOver'; i++) {
        if (t.auto) { T.advance(t); continue; }
        if (t.phase === 'handOver') { T.next(t); continue; }
        const seat = T.pending(t)[0], move = T.idleMove(t, seat), chips = t.players[seat].chips;
        assert(['check', 'fold', 'bring', 'draw'].includes(move.type), style + ': ' + move.type);
        T.act(t, seat, move);
        if (move.type !== 'bring') assert.strictEqual(t.players[seat].chips, chips, 'no chips put in');
      }
    }
    const d = T.create({ style: 'draw' }, ['Ann', 'Bob', 'Cy']);
    while (d.phase !== 'draw') { if (d.auto) T.advance(d); else T.act(d, T.pending(d)[0], { type: 'call' }); }
    assert.deepStrictEqual(T.idleMove(d, T.pending(d)[0]), { type: 'draw', cards: [] }, 'a quiet player stands pat');
    const r2 = table('poker', { options: { style: 'stud' } });
    join(r2, 'p1', 'Ann'); join(r2, 'p2', 'Bob');
    r2.handle('p1', { type: 'configure', turnLimit: 30 });
    r2.handle('p1', { type: 'start' });
    await sleep(120);
    assert(texts(r2).some((t) => t.startsWith('Time Ran Out')), 'stud: time runs out too');
  }
  { // bridge: a quiet player passes in the auction, so no contract is bid in their name
    for (const style of ['contract', 'singapore']) {
      const s = bridge.create({ style, players: 4, deals: 4 }, ['Ann', 'Bob', 'Cy', 'Di']);
      for (let i = 0; i < 6 && s.phase === 'auction'; i++) {
        const seat = bridge.pending(s)[0];
        if (seat === undefined) { bridge.advance(s); continue; }
        const move = seat === 0 ? bridge.idleMove(s, seat) : bridge.bot(s, seat);
        if (seat === 0) assert.deepStrictEqual(move, { type: 'call', call: 'P' }, style);
        bridge.act(s, seat, move);
      }
    }
  }
  { // a returning player is told what the computer played for them
    const r = table('hearts');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.handle('p1', { type: 'start' });
    r.handle('p2', { type: 'leave' });
    assert(await drive(r, ['p1'], () => (r.seats[1].missedCount || 0) >= 3), 'moves for Bob are kept');
    assert.strictEqual(r.viewFor('p2').missed, null, 'nothing is shown while they are away');
    assert.strictEqual(r.viewFor('p1').missed, null, 'and never to anyone else');
    join(r, 'p2', 'Bob');
    const m = r.viewFor('p2').missed;
    assert(m && m.count >= 3 && m.lines[0] === 'Hand 1:' && m.lines.slice(1).every((t) => /^(Passed|Played) /.test(t)), JSON.stringify(m));
    assert(m.lines.length <= 16);
    r.handle('p2', { type: 'seen' });
    assert.strictEqual(r.viewFor('p2').missed, null, 'gone once read');

    // A player who stayed at the table and only ran out of time is not shown a summary.
    const q = table('hearts');
    join(q, 'p1', 'Ann'); join(q, 'p2', 'Bob');
    q.handle('p1', { type: 'configure', turnLimit: 30, onTimeout: 'play' });
    q.handle('p1', { type: 'start' });
    await sleep(60);
    assert(texts(q).some((t) => t.startsWith('Time Ran Out')));
    assert.strictEqual(q.viewFor('p1').missed, null);
    assert.strictEqual(q.viewFor('p2').missed, null);
  }
  { // slower decisions get twice the limit: a bridge call, a big poker bet
    const r = table('bridge', { options: { style: 'contract', players: 4, deals: 4 } });
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob'); join(r, 'p3', 'Cy'); join(r, 'p4', 'Di');
    r.handle('p1', { type: 'configure', gameId: 'bridge', options: r.options, turnLimit: 30 });
    r.handle('p1', { type: 'start' });
    const left = Object.values(r.viewFor('p1').clock);
    assert(left.length === 1 && left[0] > 30 && left[0] <= 60, 'a call gets double: ' + left);
    assert(await drive(r, ['p1', 'p2', 'p3', 'p4'], () => r.state.phase === 'play' && !r.state.auto && Object.keys(r.clock).length === 1));
    const card = Object.values(r.viewFor('p1').clock);
    assert(card[0] > 0 && card[0] <= 30, 'a card gets the plain limit: ' + card);

    const s = poker.create(Object.assign({}, poker.defaults, { chips: 1000, sb: 5 }), ['Ann', 'Bob']);
    const first = poker.pending(s)[0];
    assert(!poker.slow(s, first), 'completing the small blind is not a big bet');
    const L = poker.view(s, first).actions;
    poker.act(s, first, { type: 'raise', amount: L.maxTo });
    assert(poker.slow(s, poker.pending(s)[0]), 'an all-in to call is');
    const t = poker.create(Object.assign({}, poker.defaults, { chips: 1000, sb: 5 }), ['Ann', 'Bob']);
    poker.act(t, poker.pending(t)[0], { type: 'raise', amount: 20 });
    assert(!poker.slow(t, poker.pending(t)[0]), 'a minimum raise is not');
  }
  { // no clocks in a game without turns, nor against the computer on your own
    const r = table('pickup', { options: { players: 2 } });
    join(r, 'p1', 'Ann');
    r.handle('p1', { type: 'configure', turnLimit: 30 });
    r.handle('p1', { type: 'start' });
    await sleep(60);
    assert.deepStrictEqual(r.viewFor('p1').clock, {});
    await sleep(700);
    assert.strictEqual(r.state, null, 'a finished game goes back to the lobby when left alone');
    const solo = new Room({ gameId: 'hearts', timeScale: 0.001 });
    solo.handle('me', { type: 'join', name: 'Me' });
    solo.handle('me', { type: 'configure', turnLimit: 30 });
    solo.handle('me', { type: 'start' });
    await sleep(80);
    assert.deepStrictEqual(solo.viewFor('me').clock, {});
    assert.strictEqual(solo.notices.length, 0);
    clearTimeout(solo.timer);
  }
  { // playing as "You": the log is kept in the right form ("You Win", not "You Wins")
    const C = require('../engine/cards.js');
    for (const [from, to] of [['You Wins the Pot', 'You Win the Pot'], ['Bob Is You\'s Partner', 'Bob Is Your Partner'],
      ['You Bet 4 and Is All-In', 'You Bet 4 and Are All-In'], ['Nobody Bid: You Keep or Swaps', 'Nobody Bid: You Keep or Swap'],
      ['You Play the J♥: Takes the Jack of Hearts (4 Chips)', 'You Play the J♥: Take the Jack of Hearts (4 Chips)'],
      ['You Pass', 'You Pass'], ['You Miss a Go', 'You Miss a Go'], ['You Win 8 With Two Pair, Aces and Eights', 'You Win 8 With Two Pair, Aces and Eights']]) {
      assert.strictEqual(C.youLine(from), to);
      assert.strictEqual(C.youLine(to), to, 'a line put right stays right');
    }
    const r = new Room({ gameId: 'poker', timeScale: 0.001, speed: 0.001 });
    r.handle('me', { type: 'join', name: 'You' });
    r.handle('me', { type: 'addBot' }); r.handle('me', { type: 'addBot' });
    r.handle('me', { type: 'start' });
    for (let i = 0; i < 400 && r.state.phase !== 'gameOver'; i++) {
      const s = r.state;
      const p = r.game.pending(s);
      if (p.includes(0)) r.handle('me', { type: 'game', action: r.game.bot(s, 0) });
      await sleep(5);
    }
    const mine = r.state.log.filter((l) => /\bYou\b/.test(l));
    assert(mine.length, 'the log names You');
    for (const l of mine) assert.strictEqual(C.youLine(l), l, `kept as written: ${l}`);
    r.close();
  }
  { // the default limit follows public or private until the host picks one
    const r = table('hearts', { isPublic: true });
    join(r, 'p1', 'Ann');
    assert.strictEqual(r.turnLimit, 60);
    r.handle('p1', { type: 'configure', public: false });
    assert.strictEqual(r.turnLimit, 0);
    r.handle('p1', { type: 'configure', turnLimit: 30 });
    r.handle('p1', { type: 'configure', public: true });
    assert.strictEqual(r.turnLimit, 30);
  }
  { // at a public table the game is settled once somebody else sits down; its rules are not
    const r = table('hearts', { isPublic: true });
    join(r, 'p1', 'Ann');
    r.handle('p1', { type: 'configure', gameId: 'rummy', options: {} });
    assert.strictEqual(r.gameId, 'rummy', 'alone at the table the host may change the game');
    r.handle('p1', { type: 'configure', gameId: 'hearts', options: {} });
    join(r, 'p2', 'Bob');
    assert.throws(() => r.handle('p1', { type: 'configure', gameId: 'rummy', options: {} }), /cannot be changed now: other players have joined this public table/i);
    assert.strictEqual(r.gameId, 'hearts');
    const before = JSON.stringify(r.options);
    r.handle('p1', { type: 'configure', gameId: 'hearts', options: Object.assign({}, r.options, { style: r.options.style === 'british' ? 'american' : 'british' }) });
    assert.notStrictEqual(JSON.stringify(r.options), before, 'the rules of the same game may still change');
    assert.strictEqual(r.viewFor('p2').options.style, r.options.style, 'and the other player is sent them');
    r.handle('p1', { type: 'addBot' });
    r.handle('p2', { type: 'leave' });
    r.handle('p1', { type: 'configure', gameId: 'rummy', options: {} });
    assert.strictEqual(r.gameId, 'rummy', 'with only the host and the computer left the game may change again');
  }
  { // among friends at a private table the game may change with everyone seated
    const r = table('hearts', { isPublic: false });
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    assert.strictEqual(r.public, false);
    r.handle('p1', { type: 'configure', gameId: 'rummy', options: {} });
    assert.strictEqual(r.gameId, 'rummy');
    assert.strictEqual(r.viewFor('p2').gameId, 'rummy', 'and the other player is sent it');
    assert(r.seatOf('p2') >= 0, 'still seated');
  }
  console.log('room     ok  turn limits: play for them, three strikes, treat as left, poker folds, next hand deals itself');

  // ---------- a window the game opens for a set time ----------
  { // Shed: a missed go may be challenged for ten seconds, and the table does the timing
    const r = table('shed', { timeScale: 0.02 }); // ten seconds pass in 200 milliseconds
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.handle('p1', { type: 'configure', gameId: 'shed', options: { players: 2, swap: false } });
    r.handle('p1', { type: 'start' });
    const s = r.state;
    const set = (mine, theirs) => { s.grace = null; s.turn = 0; s.pile = ['4C']; s.hands[0] = mine; s.hands[1] = theirs; r.changed(); };
    set(['8S', 'KD', 'KH'], ['5C', '6C', '7C']);
    r.handle('p1', { type: 'game', action: { type: 'play', cards: ['8S'] } });
    assert(s.grace && s.turn === null);
    let v = r.viewFor('p2');
    assert(v.windowIn > 100 && v.windowIn <= 200, 'everyone is told how long is left: ' + v.windowIn);
    assert.deepStrictEqual(v.game.challenge.can, []);
    assert.throws(() => r.handle('p1', { type: 'game', action: { type: 'play', cards: ['KD'] } }), /not your turn/i);
    await sleep(100);
    assert(s.grace, 'the window is still open');
    await sleep(180);
    assert(!s.grace && s.turn === 0, 'time ran out: the miss stands and play goes on');
    assert.strictEqual(r.viewFor('p2').windowIn, null);

    // Answered in time: the next window gets its own ten seconds, and the old timer leaves it alone.
    set(['8H', 'KD', 'KH'], ['8C', '6C', '7C']);
    r.handle('p1', { type: 'game', action: { type: 'play', cards: ['8H'] } });
    await sleep(120);
    r.handle('p2', { type: 'game', action: { type: 'play', cards: ['8C'] } });
    assert.deepStrictEqual(r.game.pending(s), [0], 'the miss comes back to Ann');
    await sleep(120); // the first window would have closed by now
    v = r.viewFor('p1');
    assert(s.grace && v.windowIn > 20 && v.windowIn <= 100, 'a fresh window: ' + v.windowIn);
    r.handle('p1', { type: 'game', action: { type: 'pass' } });
    assert(!s.grace && s.turn === 1);
    assert.strictEqual(r.viewFor('p1').windowIn, null);
    await sleep(250);
    assert.strictEqual(s.turn, 1, 'no stale timer moves the game on');
    r.close();
  }
  { // Shed, jumping in: a few seconds for whoever holds the same rank, and the computer player whose turn it is waits them out
    const r = table('shed', { timeScale: 0.02 }); // four seconds pass in 80 milliseconds
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.handle('p1', { type: 'configure', gameId: 'shed', options: { players: 3, swap: false, jump: 'same', challenge: false } });
    r.handle('p1', { type: 'start' });
    const s = r.state, bot = [0, 1, 2].find((i) => r.seats[i].kind === 'bot'), ann = r.seatOf('p1'), bob = r.seatOf('p2');
    // Play goes from Ann to the computer player, then Bob.
    const set = () => { s.jump = null; s.turn = ann; s.dir = (bot - ann + 3) % 3 === 1 ? 1 : -1; s.pile = ['4C']; s.stock = []; s.hands[ann] = ['6S', 'KD', 'KH']; s.hands[bot] = ['9C', 'QC', 'KC']; s.hands[bob] = ['6H', '5H', 'QH']; r.changed(); };
    set();
    r.handle('p1', { type: 'game', action: { type: 'play', cards: ['6S'] } });
    assert(s.jump && s.turn === bot, 'a chance to jump in');
    assert.deepStrictEqual(r.viewFor('p2').game.jumpIn.can, ['6H']);
    assert.strictEqual(r.viewFor('p1').game.jumpIn, null);
    await sleep(50);
    assert.strictEqual(s.turn, bot, 'the computer player waits');
    r.handle('p2', { type: 'game', action: { type: 'play', cards: ['6H'] } });
    assert.deepStrictEqual([s.jump, s.turn, s.pile.slice(-1)], [null, ann, ['6H']], 'Bob jumped in: the computer player lost its go');
    set();
    r.handle('p1', { type: 'game', action: { type: 'play', cards: ['6S'] } });
    await sleep(250);
    assert(!s.jump && s.turn !== bot, 'time ran out, and then the computer player played');
    r.close();
  }
  console.log('room     ok  timed window: Shed\'s ten seconds to challenge a missed go, and a few seconds to jump in');
  { // Tripoley's rummy, played by hand: ten seconds a card, timed by the table; too slow is a miss.
    // Anyone can jump in: no turn clock and no name says whose card is wanted. In turn: both do.
    for (const order of ['open', 'turns']) {
      const r = table('tripoley', { timeScale: 0.02 });
      join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob'); join(r, 'p3', 'Cat');
      r.handle('p1', { type: 'configure', gameId: 'tripoley', options: { players: 3, order }, turnLimit: 30 });
      r.handle('p1', { type: 'start' });
      const s = r.state;
      clearTimeout(r.timer); r.timer = null;
      s.phase = 'rummy'; s.auto = 0; s.claims = []; s.by = {}; s.missed = null;
      s.hands = [['9H', '2D'], ['TH', 'JH', '5C'], ['AH', '9S', '4D']]; s.spare = [];
      s.pile = []; s.lastSuit = null; s.stopped = false; s.turn = 0; s.next = null; s.playNo = 1;
      r.changed();
      r.handle('p1', { type: 'game', action: { type: 'lead', cards: ['9H'] } });
      const v = r.viewFor('p3');
      assert.strictEqual(v.game.turn, order === 'open' ? null : 1, order + ': who is waited on');
      assert.strictEqual(v.game.wanted, order === 'open' ? 'TH' : null);
      assert.strictEqual(v.clock[1] != null, order === 'turns', order + ': a turn clock ' + JSON.stringify(v.clock));
      assert(v.windowIn > 100 && v.windowIn <= 200, 'the ten seconds, for everyone to see: ' + v.windowIn);
      if (order === 'open') {
        r.handle('p2', { type: 'game', action: { type: 'play', cards: ['TH', 'JH'] } });
        assert.deepStrictEqual(s.pile.map((x) => x.card), ['9H', 'TH', 'JH'], 'jumped in with two at once');
      } else {
        await sleep(260);
        assert(s.hands[1].includes('TH') && s.missed.seat === 1 && s.log.includes('Bob Missed the 10♥: The Run Stops'), 'too slow: missed, and the run stops');
      }
      r.close();
    }
  }
  console.log('room     ok  Tripoley\'s rummy by hand: ten seconds a card; anyone can jump in, with no turn clock to give the holder away');
  { // Tripoley's open bidding for the spare hand: fifteen seconds, afresh with each bid, timed by the
    // table, with no turn clock; anyone but the dealer may bid at any moment.
    const r = table('tripoley', { timeScale: 0.02 }); // fifteen seconds in 300 milliseconds
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob'); join(r, 'p3', 'Cat');
    r.handle('p1', { type: 'configure', gameId: 'tripoley', options: { players: 3, spare: 'bid' }, turnLimit: 30 });
    r.handle('p1', { type: 'start' });
    const s = r.state, d = s.dealer, pid = (i) => ['p1', 'p2', 'p3'][i], a = (d + 1) % 3, b = (d + 2) % 3;
    r.handle(pid(d), { type: 'game', action: { type: 'swap', take: false } });
    assert.strictEqual(s.phase, 'bidding');
    let v = r.viewFor(pid(a));
    assert(v.windowIn > 200 && v.windowIn <= 300, 'everyone is told how long is left: ' + v.windowIn);
    assert.deepStrictEqual(v.clock, {}, 'no turn clock: anyone may bid');
    assert.deepStrictEqual(v.game.mayBid, { min: 1, max: s.chips[a] });
    assert.throws(() => r.handle(pid(d), { type: 'game', action: { type: 'bid', amount: 3 } }), /not your turn/i);
    await sleep(200);
    r.handle(pid(b), { type: 'game', action: { type: 'bid', amount: 3 } });
    v = r.viewFor(pid(d));
    assert(v.windowIn > 250, 'a bid starts the fifteen seconds again: ' + v.windowIn);
    assert.strictEqual(v.game.sale.bidder, b);
    await sleep(200); // past the end of the first window
    assert.strictEqual(s.phase, 'bidding', 'the old window closes nothing');
    r.handle(pid(a), { type: 'game', action: { type: 'bid', amount: 5 } });
    const before = s.chips.slice(), spare = s.spare.slice();
    await sleep(380);
    assert(s.phase !== 'bidding' && s.sale.buyer === a, 'time ran out: the highest bid takes it');
    assert.strictEqual(s.chips[a], before[a] - 5); assert.strictEqual(s.chips[d], before[d] + 5);
    assert.deepStrictEqual(s.hands[a], spare);
    assert.strictEqual(r.viewFor(pid(a)).windowIn, null);
    r.close();
  }
  { // With the computer bidding: it is asked once a window, may let it go, and the bidding ends when
    // the time runs out (or at once, played out by the computer).
    let bids = 0, asked = 0;
    const bot = GAMES.tripoley.bot;
    GAMES.tripoley.bot = (st, i) => { if (st.phase === 'bidding') asked++; return bot(st, i); };
    const tables = 12;
    for (let seed = 1; seed <= tables; seed++) {
      const r = table('tripoley', { timeScale: 0.01, quick: true });
      join(r, 'p1', 'Ann');
      r.handle('p1', { type: 'configure', gameId: 'tripoley', options: { players: 4, spare: 'bid' } });
      r.handle('p1', { type: 'start' });
      const s = r.state;
      clearTimeout(r.timer); r.timer = null;
      s.dealer = (seed % 2) ? 0 : 1; // Ann deals, or bids with the computer
      for (const id of ['AH', 'KH', 'QH', 'JH', 'TH']) s.layout[id] = 0;
      s.layout.pot = 60; // the spare worth a bid to a hand without much of a poker hand
      s.phase = 'swap'; s.turn = s.dealer; s.auto = 0;
      r.changed();
      if (s.dealer === 0) r.handle('p1', { type: 'game', action: { type: 'swap', take: false } });
      else { await sleep(100); if (s.phase === 'swap') r.handle('p1', { type: 'game', action: { type: 'swap', take: false } }); } // (or the computer dealt)
      const ok = await drive(r, [], () => s.phase !== 'bidding' && s.phase !== 'swap', 3000);
      assert(ok, 'the bidding ends: ' + s.phase);
      assert(s.sale === null || s.sale.buyer != null || s.sale.unsold);
      bids += s.log.filter((x) => / Bids \d+ Chips? for the Spare Hand$/.test(x)).length;
      r.close();
    }
    GAMES.tripoley.bot = bot;
    assert(bids >= 1 && asked <= (bids + tables) * 3, `the computer bid ${bids} times, asked ${asked} times: once a window each, at most`);
  }
  console.log('room     ok  Tripoley\'s open bidding for the spare hand: fifteen seconds afresh with each bid, no turn clock, the computer bidding or letting it go');

  // ---------- a host who has wandered off in the lobby ----------
  {
    const r = table('hearts', { isPublic: true });
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    await sleep(700);
    assert.strictEqual(r.hostPid, 'p2', 'the table passes on');
    const alone = table('hearts', { isPublic: true });
    join(alone, 'p1', 'Ann');
    await sleep(700);
    assert(alone.summary().idle, 'with nobody to pass it to, it stops being listed');
    alone.handle('p1', { type: 'here' });
    assert(!alone.summary().idle, 'until the host stirs');
    alone.close(); r.close();
  }
  console.log('room     ok  idle host: table passes on, or is unlisted');

  // ---------- a table of one, walked away from ----------
  // Every Daily Scatter run is a table of one on the server. Closing the page must not leave the
  // table standing: thousands of them would fill the server.
  {
    const solo = () => { const r = table('pickup', { options: { scoring: 'one', players: 1, rounds: 1, daily: true, junk: { deep: true }, long: 'x'.repeat(100) } }); join(r, 'p1', 'Ann'); r.setConnected('p1', true); r.handle('p1', { type: 'start' }); return r; };
    const done = (r) => () => !r.state || r.state.phase === 'gameOver';
    const stayed = solo();
    assert.deepStrictEqual(stayed.options, { scoring: 'one', players: 1, rounds: 1, daily: true }, 'only plain settings are kept');
    assert(await drive(stayed, ['p1'], done(stayed)), 'the scatter is cleared');
    await sleep(150);
    assert(!stayed.closed && stayed.state, 'the result stays up while its player is looking at it');
    stayed.setConnected('p1', false); // the page is closed on the result
    await sleep(150);
    assert(stayed.closed, 'and the table closes soon after they go, well before the usual wait');

    const quit = solo();
    await sleep(5);
    quit.setConnected('p1', false); // the page is closed mid-run
    const t0 = Date.now();
    while (!quit.closed && Date.now() - t0 < 3000) await sleep(10);
    assert(quit.closed, 'left mid-run: nothing more is played, and the table closes');

    // A watcher whose page closed mid-game does not hold a finished table open either.
    const r = table('hearts', { options: { target: 5 } });
    join(r, 'p1', 'Ann'); r.setConnected('p1', true);
    r.handle('p1', { type: 'start' });
    join(r, 'w1', 'Wes'); r.setConnected('w1', true); r.setConnected('w1', false);
    r.setConnected('p1', false);
    const t1 = Date.now();
    while (!r.closed && Date.now() - t1 < 4000) { if (r.state && r.state.phase === 'handOver') r.game.next(r.state), r.changed(); await sleep(10); }
    assert(r.closed, 'a finished game nobody came back to closes');

    // The log of a long game does not grow without end, whoever writes to it.
    const long = table('pickup', { options: { players: 2 } });
    join(long, 'p1', 'Ann'); long.setConnected('p1', true);
    long.handle('p1', { type: 'start' });
    for (let i = 0; i < 300; i++) long.notice('Something Happened ' + i);
    assert(long.state.log.length <= 80, 'the log is capped: ' + long.state.log.length);
    long.close();
  }
  console.log('room     ok  deserted tables: a table of one closes behind its player, logs and options stay small');

  // ---------- Solitaire for one is waited for ----------
  // The Daily Solitaire is a table of one whose game takes minutes. A phone that locks, or a
  // glance at another app, must not hand the game to the computer after the usual twelve seconds:
  // nobody else is waiting. Nor does the computer play it out when they are gone for good: the game stands still,
  // and after ten minutes with nobody back the table clears itself up.
  {
    const r = table('solitaire', { options: { players: 1, daily: true } });
    join(r, 'p1', 'Ann'); r.setConnected('p1', true); r.handle('p1', { type: 'start' });
    assert.deepStrictEqual([r.seats.length, r.state.n, r.state.day], [1, 1, GAMES.solitaire.today()], 'a table of one on the server, for the day\'s deal');
    r.setConnected('p1', false);
    await sleep(80); // over a minute of the table's time
    assert(!r.isAway('p1') && (r.seats[0].status || 'here') === 'here', 'still theirs after a minute away');
    assert(r.state.phase === 'play' && r.state.boards[0].moves === 0 && !r.seats[0].helped, 'and the computer has not touched their cards');
    r.setConnected('p1', true);
    r.handle('p1', { type: 'game', action: { type: 'draw' } });
    assert.strictEqual(r.state.boards[0].moves, 1, 'they carry on where they left off');
    r.setConnected('p1', false);
    const t0 = Date.now();
    while (!r.closed && Date.now() - t0 < 5000) await sleep(10);
    assert(r.closed && Date.now() - t0 >= 300, 'gone for good: the table closes after ten minutes');
    assert.strictEqual(r.seats[0].helped, undefined, 'and the computer never played their cards');
    // In a race the others are waiting, so the usual wait stands.
    const race = table('solitaire', { options: { players: 2 } });
    join(race, 'p1', 'Ann'); join(race, 'p2', 'Bob'); race.setConnected('p1', true); race.setConnected('p2', true);
    race.handle('p1', { type: 'start' });
    race.setConnected('p2', false);
    await sleep(40);
    assert(race.isAway('p2'), 'a racer who drops out is covered after the usual wait');
    race.close && race.close();
    // FreeCell and Spider alone are waited for in the same way.
    for (const id of ['freecell', 'spider']) {
      const t = table(id, { options: { players: 1, daily: true } });
      join(t, 'p1', 'Ann'); t.setConnected('p1', true); t.handle('p1', { type: 'start' });
      assert.deepStrictEqual([t.seats.length, t.state.n, t.state.day], [1, 1, GAMES[id].today()], `a table of one for the Daily ${GAMES[id].name}`);
      t.setConnected('p1', false);
      await sleep(80);
      assert(!t.isAway('p1') && t.state.boards[0].moves === 0 && !t.seats[0].helped, `${GAMES[id].name}: still theirs after a minute away, their cards untouched`);
      t.close && t.close();
    }
  }
  console.log('room     ok  Solitaire, FreeCell and Spider for one: a lone player is waited for, and a game left for good is closed, never played out');

  // ---------- the score sheet ----------
  // Games scored a hand at a time have each hand written down as it ends: a line for each hand, a
  // number for each seat. It is shown at the table as the game goes and goes with the result, and
  // it must add up to the scores the result gives.
  {
    const results = [];
    const play = async (gameId, options, bots) => {
      // (Contract Rummy's seven deals run to a thousand moves or more: at quick play's fixed 40ms a
      // move that is most of a minute, so its computer players move at the scaled pace instead.)
      const r = table(gameId, Object.assign({ options, onResult: (x) => results.push(x) }, gameId === 'contract' ? { quick: 'fast' } : null));
      join(r, 'p1', 'Ann'); r.setConnected('p1', true);
      for (let i = 0; i < bots; i++) r.handle('p1', { type: 'addBot' });
      r.handle('p1', { type: 'start' });
      const seen = [];
      const done = await drive(r, ['p1'], () => {
        if (r.state && r.state.phase === 'handOver') {
          const lines = r.viewFor('p1').rounds;
          if (lines && lines.length !== seen[seen.length - 1]) seen.push(lines.length);
          r.handle('p1', { type: 'next' });
        }
        return !r.state || r.state.phase === 'gameOver';
      }, 30000);
      assert(done, `${gameId} was played out`);
      return { r, seen, result: results[results.length - 1] };
    };
    const adds = (x, from) => x.players.forEach((p, i) => assert.strictEqual(x.rounds.reduce((t, line) => t + line[i], from), p.score, `${x.game}: the sheet adds up to ${p.name}'s score`));

    const hearts = await play('hearts', { target: 30 }, 3);
    assert(hearts.result.rounds.length >= 2 && hearts.result.rounds.length === hearts.r.state.handNo, 'a line for each hand of Hearts');
    assert(hearts.result.rounds.every((line) => line.length === 4 && line.reduce((t, x) => t + x, 0) % 26 === 0), 'each hand shares out the 26 points (or 78 for a moon)');
    adds(hearts.result, 0);
    assert.deepStrictEqual(hearts.seen, hearts.seen.map((_, k) => k + 1), 'the table shows the sheet growing a hand at a time');
    assert.deepStrictEqual(hearts.r.viewFor('p1').rounds, hearts.result.rounds, 'and the finished sheet matches the result');
    // Carried across a restart of the server, and wiped by a new game.
    const back = Room.restore(JSON.parse(JSON.stringify(hearts.r.snapshot())), {});
    assert.deepStrictEqual(back.viewFor('p1').rounds, hearts.result.rounds, 'the sheet survives a restart');
    back.close();
    hearts.r.handle('p1', { type: 'again' });
    assert.deepStrictEqual(hearts.r.viewFor('p1').rounds, null, 'a new game starts a new sheet');

    const trip = await play('tripoley', { deals: 4 }, 3);
    // (Four deals, or fewer when everyone else's chips run out first: a line for each deal played.)
    // (Once in a long while one deal takes everyone else's chips: a result keeps a sheet only from two
    // lines up, so that game has none. Seen 11 December 2026, when this read the length of nothing.)
    if (trip.r.state.dealNo < 2) assert.strictEqual(trip.result.rounds, null, 'a game over in one deal keeps no sheet');
    else assert.strictEqual(trip.result.rounds.length, trip.r.state.dealNo, 'a line for each deal of Tripoley');
    assert(trip.r.state.dealNo === 4 || (trip.r.state.out || trip.r.state.names.map(() => false)).filter((x) => !x).length <= 1, 'Tripoley ends early only with one player left with chips');
    if (trip.result.rounds) adds(trip.result, trip.r.state.opts.chips); // chips won and lost, from the stake everyone started with
    const bridge = await play('bridge', { deals: 4 }, 3);
    assert.strictEqual(bridge.result.rounds.length, 4);
    adds(bridge.result, 0);
    assert(bridge.result.rounds.every((line) => line[0] === line[2] && line[1] === line[3]), 'bridge partners score together');
    for (const [id, opts, bots] of [['rummy', {}, 2], ['kalooki', {}, 2], ['contract', { players: 3 }, 2], ['rummy500', { players: 3, target: 250 }, 2], ['gin', {}, 1], ['blackjack', { players: 2, hands: 5 }, 1], ['pickup', { players: 2, rounds: 3, pace: 'fast' }, 1]]) {
      const g = await play(id, opts, bots);
      if (g.result.rounds) adds(g.result, 0); else assert(roundsOf(g.r) < 2, `${id}: only a game of one hand goes without a sheet`);
    }
    // One round, or dozens of hands of chips: no sheet.
    const shed = await play('shed', {}, 2);
    assert.strictEqual(shed.result.rounds, null);
    assert.strictEqual(shed.r.viewFor('p1').rounds, null);
    const poker = await play('poker', { chips: 200 }, 2);
    assert.strictEqual(poker.result.rounds, null, 'Poker is recorded without one');
  }
  console.log('room     ok  score sheet: a line for each hand, adds up to the result, shown as the game goes, kept across a restart, none for Shed or Poker');

  // ---------- how fast the computer plays ----------
  {
    const r = new Room({ gameId: 'hearts', hosted: true, quick: 'fast' });
    join(r, 'p1', 'Ann');
    const speed = () => r.viewFor('p1').quick;
    assert.strictEqual(speed(), 'fast');
    r.handle('p1', { type: 'configure', quick: false });
    assert.strictEqual(speed(), false, 'Normal');
    r.handle('p1', { type: 'configure', quick: true });
    assert.strictEqual(speed(), true, 'Instant');
    r.handle('p1', { type: 'configure', quick: 'ludicrous' });
    assert.strictEqual(speed(), true, 'anything else is ignored');
    r.handle('p1', { type: 'configure', quick: 'fast' });
    assert.strictEqual(Room.restore(JSON.parse(JSON.stringify(r.snapshot())), {}).quick, 'fast', 'and it survives a restart');
    r.close();
  }
  console.log('room     ok  computer speed: Normal, Fast and Instant');

  // ---------- taking back Ready (Shed) and the cards passed (Hearts) ----------
  {
    // Two people and a computer player: the first to be ready may change their mind until the other is.
    const r = table('shed', { quick: false, speed: 1000 });
    join(r, 'a', 'Ann'); join(r, 'b', 'Bob');
    r.handle('a', { type: 'configure', options: { players: 3 } });
    r.handle('a', { type: 'start' });
    const s = r.state, act = (pid, action) => r.handle(pid, { type: 'game', action });
    assert.strictEqual(s.phase, 'swap');
    assert.throws(() => act('a', { type: 'unready' }), /not ready/i);
    act('a', { type: 'ready' });
    assert.strictEqual(s.ready[0], true);
    assert.throws(() => act('a', { type: 'ready' }), /not your turn/i, 'a player the table is not waiting on may only take Ready back');
    assert.throws(() => act('a', { type: 'swap', hand: s.hands[0][0], up: s.up[0][0] }), /not your turn/i);
    act('a', { type: 'unready' });
    assert.deepStrictEqual([s.ready[0], s.phase, r.game.pending(s).includes(0)], [false, 'swap', true]);
    act('a', { type: 'swap', hand: s.hands[0][0], up: s.up[0][0] });
    act('a', { type: 'ready' }); act('b', { type: 'ready' });
    if (!s.ready[2]) GAMES.shed.act(s, 2, GAMES.shed.bot(s, 2));
    assert.strictEqual(s.phase, 'play');
    assert.throws(() => act(s.turn === 0 ? 'b' : 'a', { type: 'unready' }), /not your turn/i, 'not once the game has begun');

    const h = table('hearts', { quick: false, speed: 1000 });
    join(h, 'a', 'Ann'); join(h, 'b', 'Bob');
    h.handle('a', { type: 'start' });
    const hs = h.state, hact = (pid, action) => h.handle(pid, { type: 'game', action });
    assert.strictEqual(hs.phase, 'pass');
    const mine = hs.hands[0].slice(0, 3), others = hs.hands[0].slice(3, 6);
    hact('a', { type: 'pass', cards: mine });
    assert.deepStrictEqual(h.viewFor('a').game.passing, mine);
    assert.throws(() => hact('a', { type: 'pass', cards: others }), /not your turn/i);
    hact('a', { type: 'unpass' });
    assert.strictEqual(h.viewFor('a').game.passed, false);
    assert.throws(() => hact('a', { type: 'unpass' }), /no cards to take back/i);
    hact('a', { type: 'pass', cards: others });
    assert.deepStrictEqual(hs.passSel[0], others);
  }
  console.log('room     ok  Ready in Shed and the cards passed in Hearts can be taken back while others choose');

  // ---------- finishing Shed at once ----------
  {
    // Against the computer: once out, the rest of the game is played straight away.
    const r = new Room({ gameId: 'shed', hosted: false, speed: 1, quick: false });
    join(r, 'me', 'Ann');
    r.handle('me', { type: 'configure', options: { players: 4 } });
    r.handle('me', { type: 'start' });
    assert(!r.viewFor('me').canFinish, 'not while still playing');
    assert.throws(() => r.handle('me', { type: 'finish' }), /only be finished/i);
    // Put the player out by hand, as if their last card had gone.
    const s = r.state;
    if (s.phase === 'swap') for (let i = 0; i < 4; i++) if (!s.ready[i]) GAMES.shed.act(s, i, GAMES.shed.bot(s, i));
    s.hands[0] = []; s.up[0] = []; s.down[0] = []; s.out.push(0);
    if (s.turn === 0) s.turn = 1;
    r.changed();
    assert(r.viewFor('me').canFinish, 'out, with only the computer left: the game can be finished');
    const t0 = Date.now();
    r.handle('me', { type: 'finish' });
    assert.strictEqual(r.state.phase, 'gameOver', 'every remaining turn is played at once');
    assert(Date.now() - t0 < 2000);
    assert.strictEqual(r.state.out[0], 0, 'and the player stays first out');
    assert.strictEqual(r.state.out.length, 3);
    assert(!r.viewFor('me').canFinish);
    clearTimeout(r.timer); r.close && r.close();
  }
  {
    // A shared table: not while another person is still playing.
    const r = table('shed');
    join(r, 'p1', 'Ann'); join(r, 'p2', 'Bob');
    r.handle('p1', { type: 'configure', options: { players: 3 } });
    r.handle('p1', { type: 'start' });
    const s = r.state;
    if (s.phase === 'swap') for (let i = 0; i < 3; i++) if (!s.ready[i]) GAMES.shed.act(s, i, GAMES.shed.bot(s, i));
    s.hands[0] = []; s.up[0] = []; s.down[0] = []; s.out.push(0);
    if (s.turn === 0) s.turn = 1;
    r.changed();
    assert(!r.viewFor('p1').canFinish, 'Bob is still playing');
    assert.throws(() => r.handle('p1', { type: 'finish' }), /only be finished/i);
    r.handle('p1', { type: 'leave' }); r.handle('p2', { type: 'leave' });
  }
  assert.strictEqual(Room.prototype.canFinish.call({ state: { phase: 'play' }, game: GAMES.hearts }), false, 'only a game that says who is still in it');
  console.log('room     ok  Shed: a player who is out can finish a game of computer players at once, but not while a person is still playing');

  // ---------- a game played to its end, and the pace of its moves ----------
  {
    // A table of one, its game finished: it goes back to its lobby after a while (five minutes,
    // 300 ms here) with the page still open, and is still known to have been played to the end.
    const r = table('pickup', { options: { players: 1, rounds: 1 } });
    join(r, 'p1', 'Ann');
    assert.strictEqual(r.endedAt, null, 'nothing played yet');
    const play = async (gap) => {
      r.handle('p1', { type: 'start' });
      for (let i = 0; r.state.phase !== 'play'; i++) { assert(i < 500, 'no Go'); await sleep(2); }
      for (const c of r.state.cards.slice()) { r.handle('p1', { type: 'game', action: { type: 'grab', card: c.card } }); if (gap) await sleep(gap); }
      assert.strictEqual(r.state.phase, 'gameOver');
    };
    await play(0);
    assert(r.endedAt > 0 && r.snapshot().endedAt === r.endedAt, 'played to its end: the table says when, and keeps it across a restart');
    // Every card at once: the pace kept with the seat says so (the least time twelve in a row took).
    assert.deepStrictEqual([r.seats[0].pace.n, r.seats[0].pace.at.length], [52, 12]);
    assert(r.seats[0].pace.run < 50, 'all 52 at once: ' + r.seats[0].pace.run);
    assert(r.viewFor('p1').seats.every((x) => !('pace' in x)), 'the pace is the table\'s own, not sent out');
    await sleep(420);
    assert(!r.state && !r.closed && r.endedAt > 0, 'back in its lobby, and still a table whose game is done');
    await play(4);
    assert(r.seats[0].pace.n === 52 && r.seats[0].pace.run >= 40, 'a new game is paced afresh, and twelve cards a few milliseconds apart took eleven times that: ' + r.seats[0].pace.run);
    r.handle('p1', { type: 'again' });
    assert(r.endedAt === null && !r.seats[0].pace, 'a new game started: no longer finished');
    r.handle('p1', { type: 'lobby' });
    assert(!r.state && r.endedAt === null, 'nor is a game the host stopped part-way');
    r.handle('p1', { type: 'leave' });
    // Turning the stock is not a move for the pace: only cards moved are.
    const sol = table('solitaire', { options: { players: 1, daily: true } });
    join(sol, 'p1', 'Ann');
    sol.handle('p1', { type: 'start' });
    for (let i = 0; sol.state.phase !== 'play'; i++) { assert(i < 500, 'no Go'); await sleep(2); }
    for (let i = 0; i < 3; i++) sol.handle('p1', { type: 'game', action: { type: 'draw' } });
    assert(!sol.seats[0].pace, 'three turns of the stock');
    for (let i = 0; i < 200 && !sol.seats[0].pace; i++) sol.handle('p1', { type: 'game', action: GAMES.solitaire.bot(sol.state, 0) });
    assert.strictEqual(sol.seats[0].pace.n, 1, 'and then a card moved');
    sol.handle('p1', { type: 'leave' });
    // A game in the player's own browser keeps no pace: nobody is asking.
    const own = new Room({ gameId: 'pickup', options: { players: 1 }, speed: 0.001, timeScale: 0.001 });
    own.handle('me', { type: 'join', name: 'Ann' }); own.handle('me', { type: 'start' });
    for (let i = 0; own.state.phase !== 'play'; i++) { assert(i < 500, 'no Go'); await sleep(2); }
    own.handle('me', { type: 'game', action: { type: 'grab', card: own.state.cards[0].card } });
    assert(own.state.left === 51 && !own.seats[0].pace);
    clearTimeout(own.timer);
  }
  console.log('room     ok  finished: a game played to its end is remembered in the lobby until another starts; the pace of a player\'s moves, cards only');

  // ---------- a day's deal still to be found ----------
  {
    // Finding a day's deal is real work, so the table can say beforehand whether a start would mean
    // finding one (the server counts those: see dealing in server.js).
    const day = '2026-12-07', other = '2026-12-08';
    const r = table('solitaire', { options: { players: 1, daily: true, day, past: true } });
    join(r, 'p1', 'Ann');
    assert.strictEqual(r.dealToFind({ type: 'start' }), true, 'not found yet');
    for (const a of [{ type: 'join' }, { type: 'game', action: { type: 'draw' } }, null, 'start', {}]) assert.strictEqual(r.dealToFind(a), false, JSON.stringify(a));
    r.handle('p1', { type: 'start' });
    assert.strictEqual(r.state.day, day);
    assert.strictEqual(r.dealToFind({ type: 'start' }), false, 'found once, it is kept');
    r.handle('p1', { type: 'lobby' });
    r.handle('p1', { type: 'configure', options: { players: 1, daily: true, day: other, past: true } });
    assert.strictEqual(r.dealToFind({ type: 'start' }), true, 'another day');
    r.handle('p1', { type: 'configure', options: { players: 1, daily: true, day, past: true } });
    assert.strictEqual(r.dealToFind({ type: 'start' }), false, 'the first again: still kept');
    r.handle('p1', { type: 'leave' });
    for (const id of ['hearts', 'pickup', 'poker']) assert.strictEqual(table(id, { options: { daily: true, players: 1 } }).dealToFind({ type: 'start' }), false, id + ' has no deal to look for');
    for (const id of ['solitaire', 'freecell', 'spider', 'pyramid', 'tripeaks']) {
      assert.strictEqual(table(id, { options: { players: 2 } }).dealToFind({ type: 'start' }), false, id + ': a race is shuffled, not found');
      assert.strictEqual(typeof GAMES[id].dealToFind, 'function');
    }
  }
  console.log('room     ok  a day\'s deal: a table says whether starting would mean finding one');

  // ---------- requests that are not the right kind of thing ----------
  {
    // A page only ever sends words, numbers, switches and lists of those. Whatever else arrives is
    // refused in plain words (the server answers 400), never a fault (a TypeError, which it would
    // answer 500 and put in its log). The strange things are ones JSON can carry.
    const told = (e) => e instanceof Error && Object.getPrototypeOf(e) === Error.prototype && !e.code; // (as server.js tells them apart)
    const odd = () => [JSON.parse('{"toString":1,"valueOf":1}'), JSON.parse('['.repeat(3000) + ']'.repeat(3000)), [[]], [{}], [['AS']], { length: 3 }, { card: 'AS' }];
    const scalars = [true, 1.5, -1, 1e308, '', 'x', '__proto__', null, [], ['AS'], [null], [0, 0]];
    const tried = (room, pid, a, what) => { try { room.handle(pid, a); } catch (e) { assert(told(e), `${what}: ${e && e.stack}`); return e.message; } return null; };
    const FIELDS = ['amount', 'card', 'cards', 'call', 'level', 'seat', 'take', 'sc', 'suit', 'at', 'hand', 'i', 'jump', 'up', 'upAt', 'from', 'key', 'kind', 'lo', 'meld', 'min', 'pass', 'short', 'big', 'melds', 'give', 'side', 'back', 'count', 'to'];
    const TYPES = {
      poker: ['call', 'check', 'discard', 'undiscard', 'fold', 'raise', 'bring', 'draw'], hearts: ['pass', 'unpass', 'play', 'claim'], bridge: ['call', 'play', 'contract', 'partner', 'swap'], pickup: ['grab'],
      tripoley: ['bid', 'raise', 'play', 'lead', 'sell', 'corner', 'uncorner'], shed: ['play', 'swap', 'ready', 'unready', 'flip', 'pickup'], rummy: ['draw', 'meld', 'layoff', 'discard', 'buy', 'undo'], kalooki: ['draw', 'meld', 'layoff', 'discard'],
      contract: ['draw', 'meld', 'layoff', 'discard', 'buy'], rummy500: ['draw', 'meld', 'layoff', 'discard'], gin: ['draw', 'discard', 'knock', 'pass'], blackjack: ['bet', 'unbet', 'hit', 'double', 'insure'],
      solitaire: ['move', 'draw', 'undo'], pyramid: ['move', 'draw', 'undo'], tripeaks: ['move', 'draw', 'undo'], freecell: ['move', 'undo'], spider: ['move', 'deal', 'undo'],
    };
    assert.deepStrictEqual(Object.keys(TYPES).sort(), Object.keys(GAMES).sort(), 'every game is tried');
    for (const id of Object.keys(GAMES)) {
      const r = table(id, { quick: false, speed: 1000 }); // (computer players too slow to get a move in)
      join(r, 'p1', 'Ann');
      // In the lobby: a name, a seat, a game, a key, rules and anything else that is not what it should be.
      for (const v of odd().concat(scalars)) {
        for (const a of [{ type: 'join', name: v, key: v }, { type: 'removeBot', seat: v }, { type: 'remove', seat: v }, { type: 'configure', gameId: v, options: v, public: v, quick: v, cover: v, turnLimit: v, onTimeout: v },
          { type: v }, { type: 'again', day: v }, { type: 'game', action: v }, v]) tried(r, 'p1', a, `${id} lobby ${JSON.stringify(a).slice(0, 80)}`);
      }
      assert.strictEqual(tried(r, 'p1', { type: 'join', name: odd()[0] }, 'name'), 'Unknown Move', 'an object for a name');
      assert.strictEqual(r.seats[0].name, 'Player', 'and a name that is no word is no name: the last one sent was a list');
      join(r, 'p1', 'Ann');
      if (id === 'poker') r.handle('p1', { type: 'addBot' });
      r.handle('p1', { type: 'start' });
      const s = r.state, G = r.game;
      for (let i = 0; i < 50 && s.auto; i++) { s.auto = 0; G.advance(s); }
      for (const type of TYPES[id]) {
        for (const v of odd()) {
          // Something strange in any field is refused before the game sees it, whoever's turn it is.
          for (const f of FIELDS) assert.strictEqual(tried(r, 'p1', { type: 'game', action: { type, [f]: v } }, `${id} ${type} ${f}`), 'Unknown Move', `${id} ${type} ${f}=${JSON.stringify(v).slice(0, 30)}`);
        }
        // And the wrong plain thing (a number for a card, a word for a list) is the game's to refuse, in its own words.
        for (const v of scalars) {
          const all = { type };
          for (const f of FIELDS) { all[f] = v; tried(r, 'p1', { type: 'game', action: { type, [f]: v } }, `${id} ${type} ${f}=${JSON.stringify(v)}`); }
          tried(r, 'p1', { type: 'game', action: all }, `${id} ${type} all=${JSON.stringify(v)}`);
        }
      }
      for (const v of odd()) assert.strictEqual(tried(r, 'p1', { type: 'game', action: { type: v } }, `${id} move`), 'Unknown Move');
      for (const v of odd().filter(Array.isArray).concat('grab', 7, true)) assert.strictEqual(tried(r, 'p1', { type: 'game', action: v }, `${id} move`), 'Unknown Move', 'a move is a thing with fields');
      assert.strictEqual(Object.keys(Object.prototype).length, 0, 'and nothing was left on every object');
      r.state && JSON.stringify(r.viewFor('p1')); // the table can still be shown
      clearTimeout(r.timer); clearTimeout(r.afk); for (const k in r.hands) clearTimeout(r.hands[k]);
      r.onUpdate = () => {}; r.close();
    }
    // Hearts' pass, which every seat makes at once, so it is always this player's to make: cards that are no list.
    const h = table('hearts', { quick: false, speed: 1000 });
    join(h, 'p1', 'Ann'); h.handle('p1', { type: 'start' });
    for (let i = 0; i < 50 && h.state.auto; i++) { h.state.auto = 0; GAMES.hearts.advance(h.state); }
    assert.strictEqual(h.state.phase, 'pass');
    for (const cards of [1, true, 'ASKS2C', -0.5]) assert.throws(() => h.handle('p1', { type: 'game', action: { type: 'pass', cards } }), (e) => told(e) && /Choose 3 Cards to Pass/.test(e.message), JSON.stringify(cards));
    h.handle('p1', { type: 'game', action: { type: 'pass', cards: h.state.hands[0].slice(0, 3) } });
    assert(h.state.passSel[0], 'and three of the hand are passed as ever');
    clearTimeout(h.timer); clearTimeout(h.afk); h.onUpdate = () => {}; h.close();
  }
  console.log('room     ok  wrong kinds of thing: an object, a list within a list or a deep one, anywhere in a request, is refused in plain words in every game, never a fault');
  { // a player's last card is played for them, at the computer's pace, unless the table turns that off
    for (const [id, autoLast] of [['hearts', true], ['hearts', false], ['bridge', true]]) {
      const r = table(id, { quick: true });
      join(r, 'p1', 'Ann'); r.handle('p1', { type: 'configure', gameId: id, options: { autoLast } }); r.handle('p1', { type: 'start' });
      const me = r.seatOf('p1');
      let waited = false;
      const t0 = Date.now();
      // Play Ann's turns (and dummy's, where she declares) as she would, all but a last card.
      while (r.state && !['handOver', 'gameOver'].includes(r.state.phase) && Date.now() - t0 < 4000) {
        const s = r.state, g = r.game;
        if (!s.auto && g.pending(s).includes(me)) {
          const hand = s.hands[id === 'bridge' && s.turn != null ? s.turn : me];
          if (s.phase === 'play' && hand.length === 1) {
            if (!autoLast) { await sleep(60); waited = g.pending(r.state).includes(me) && r.state.hands[me].length === 1; r.handle('p1', { type: 'game', action: { type: 'play', card: hand[0] } }); }
          } else { const move = g.bot(s, me); if (move) r.handle('p1', { type: 'game', action: move }); }
        }
        await sleep(2);
      }
      assert(r.state && r.state.phase === 'handOver', `${id}: the hand is played out (autoLast ${autoLast})`);
      if (!autoLast) assert(waited, `${id}: with the option off, the last card waits for the player`);
      assert(!r.seats[me].helped && !r.seats[me].missed, `${id}: a last card played for the player is not a move made in their name`);
      assert.strictEqual(r.state.trickList.length, 13, `${id}: every trick of the hand is kept`);
      clearTimeout(r.timer); clearTimeout(r.afk); r.onUpdate = () => {}; r.close();
    }
  }
  console.log('room     ok  a player\u2019s last card is played for them where the table plays it so (Hearts, Bridge), and waits for them where it does not; every trick of a hand kept');
  console.log('all good');
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
