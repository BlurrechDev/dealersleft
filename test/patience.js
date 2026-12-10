// Pyramid and TriPeaks (engine/patience.js, engine/pyramid.js, engine/tripeaks.js): the layouts, the
// moves, taking them back, the No More Moves notice checked against a search of every way on, the
// computer's game, races, the day's deal, and a table of one at the Room.
// Run: node test/patience.js (npm test runs it against the minified engines, in test/minify.js).
'use strict';
const assert = require('assert');
const C = require('../engine/cards.js');
const P = require('../engine/patience.js');
const pyramid = require('../engine/pyramid.js');
const tripeaks = require('../engine/tripeaks.js');
const { Room, finalResult, GAMES } = require('../engine/room.js');

const mark = (x) => require('crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
const cardsOf = (b) => [].concat(b.lay.filter(Boolean), b.stock, b.waste, b.turned ? [b.turned] : []);
const whole = (b, gone) => { const all = cardsOf(b); assert.strictEqual(all.length + (gone || 0), 52); assert.strictEqual(new Set(all).size, all.length); };
const shape = (b) => JSON.stringify([b.lay, b.stock, b.waste, b.turned || null, b.passes, b.points || 0, b.streak || 0]);
// A game played by the computer to its end; returns the state.
function playOut(G, opts, names, seed) {
  const s = G.create(opts, names || ['A'], C.seeded(seed || 1)), chance = C.seeded((seed || 1) + 1000);
  for (let guard = 0; guard < 3000 && s.phase === 'play'; guard++) {
    const seat = G.pending(s)[0];
    G.view(s, seat); JSON.stringify(G.view(s, -1));
    G.act(s, seat, G.bot(s, seat, chance));
  }
  assert.strictEqual(s.phase, 'gameOver', 'the game came to an end');
  return s;
}

// ---------- the layouts ----------
{
  // Pyramid: seven rows, each card held down by the two below it, the bottom row free.
  assert.deepStrictEqual(pyramid.ROW.reduce((n, r) => { n[r] = (n[r] || 0) + 1; return n; }, []), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepStrictEqual(pyramid.OVER[0], [1, 2]);
  assert.deepStrictEqual(pyramid.OVER[27], []);
  assert(pyramid.OVER.every((o, i) => (pyramid.ROW[i] === 6 ? o.length === 0 : o.length === 2)));
  // TriPeaks: three peaks of 3, 6 and 9 face down over a row of 10, each held down by two.
  assert.deepStrictEqual([0, 1, 2, 3].map((r) => tripeaks.ROW.filter((x) => x === r).length), [3, 6, 9, 10]);
  assert(tripeaks.OVER.every((o, i) => (tripeaks.ROW[i] === 3 ? o.length === 0 : o.length === 2)), 'every card but the bottom row lies under two');
  assert.deepStrictEqual(tripeaks.OVER[0], [3, 4]); assert.deepStrictEqual(tripeaks.OVER[1], [5, 6]); assert.deepStrictEqual(tripeaks.OVER[2], [7, 8]);
  assert.deepStrictEqual(tripeaks.OVER[3], [9, 10]); assert.deepStrictEqual(tripeaks.OVER[9], [18, 19]); assert.deepStrictEqual(tripeaks.OVER[17], [26, 27]);
  // The three peaks share nothing above the bottom two rows.
  const cone = (i) => [i].concat(...tripeaks.OVER[i].map(cone));
  const top3 = [0, 1, 2].map((p) => new Set(cone(p).filter((j) => tripeaks.ROW[j] <= 1)));
  assert.deepStrictEqual(top3.map((x) => x.size), [3, 3, 3]);
  assert.strictEqual(new Set([].concat(...[0, 1, 2].map(cone))).size, 28, 'clearing the three peak cards clears all 28');
  console.log('patience ok  the layouts: a pyramid of seven rows; three peaks of 3, 6 and 9 over a row of 10');
}

// ---------- Pyramid ----------
{
  const G = pyramid;
  let s = G.create({}, ['Ann'], C.seeded(3)), b = s.boards[0];
  whole(b);
  assert.deepStrictEqual([b.lay.length, b.stock.length, b.waste.length, b.turned], [28, 24, 0, null]);
  assert.deepStrictEqual(G.normalise({}).passes, 3, 'three times through the stock unless the table says otherwise');
  assert.deepStrictEqual([1, 2, 3, 4, 'x'].map((p) => G.normalise({ passes: p }).passes), [1, 2, 3, 3, 3]);
  assert.strictEqual(G.normalise({ daily: true, passes: 1, players: 3, stuck: false }).passes, 3, 'the day\'s deal is always three times through');
  assert.strictEqual(s.t0, null, 'alone, the clock waits for the first move');

  // A deal made to order: the bottom row 6 7 K 5 8 Q A, the stock ending ...J 2.
  const deal = (lay, stock) => { const st = G.create({}, ['A'], C.seeded(1)); const x = st.boards[0]; x.lay = lay.slice(); x.stock = stock.slice(); x.waste = []; x.turned = null; return st; };
  const rest = C.deck().filter((c) => !['6S', '7H', 'KD', '5C', '8D', 'QS', 'AH', 'JC', '2D'].includes(c));
  const lay = rest.slice(0, 21).concat(['6S', '7H', 'KD', '5C', '8D', 'QS', 'AH']);
  s = deal(lay, rest.slice(21).concat(['JC', '2D'])); b = s.boards[0];
  const no = (a, re) => assert.throws(() => G.act(s, 0, a), re);
  no({ type: 'move', cards: ['21', '23'] }, /do not make 13/i);   // 6 and 5
  no({ type: 'move', cards: ['21'] }, /Only a King/i);
  no({ type: 'move', cards: ['15', '21'] }, /covered/i);          // a card in row 6 is held down
  no({ type: 'move', cards: ['t'] }, /covered/i);                  // nothing turned yet
  no({ type: 'move', cards: ['21', '21'] }, /two cards that make 13/i);
  G.act(s, 0, { type: 'move', cards: ['21', '22'] });              // 6 and 7
  assert.deepStrictEqual([b.lay[21], b.lay[22], G.cleared(b)], [null, null, 2]);
  assert.notStrictEqual(s.t0, null, 'the clock starts with the first move');
  G.act(s, 0, { type: 'move', cards: ['23'] });                     // the King alone
  G.act(s, 0, { type: 'move', cards: ['24', '25'] });               // 5 and 8
  G.act(s, 0, { type: 'move', cards: ['26', '27'] });               // Q and A
  assert.strictEqual(G.cleared(b), 7);
  assert(G.view(s, 0).lay[15] && G.OVER[15].every((j) => b.lay[j] == null), 'a card with both below it gone is uncovered');
  // The stock: the card just turned and the top of the waste may pair with each other.
  G.act(s, 0, { type: 'draw' }); G.act(s, 0, { type: 'draw' });
  assert.deepStrictEqual([b.turned, P.top(b.waste)], ['JC', '2D'], 'the card turned last is beside the stock, the one before on the waste');
  G.act(s, 0, { type: 'move', cards: ['t', 'w'] });
  assert.strictEqual(b.turned, null);
  whole(b, 9);
  // Undo puts everything back, a move at a time, and back to the last card taken.
  const before = shape(b);
  G.act(s, 0, { type: 'draw' }); G.act(s, 0, { type: 'draw' });
  G.act(s, 0, { type: 'undo' }); G.act(s, 0, { type: 'undo' });
  assert.strictEqual(shape(b), before);
  G.act(s, 0, { type: 'draw' }); G.act(s, 0, { type: 'draw' });
  G.act(s, 0, { type: 'undo', back: 'move' });
  assert.deepStrictEqual([b.turned, P.top(b.waste), G.cleared(b)], ['JC', '2D', 7], 'back to before the last pair, the stock as it was then');

  // Times through the stock: once, twice, three times.
  for (const passes of [1, 2, 3]) {
    const x = G.create({ passes }, ['A'], C.seeded(9)), y = x.boards[0];
    let turns = 0;
    while (G.view(x, 0).canDraw) { G.act(x, 0, { type: 'draw' }); turns++; }
    assert.strictEqual(turns, 24 * passes + (passes - 1), `${passes}: every card turned ${passes} times, with ${passes - 1} turn${passes === 2 ? '' : 's'} of the waste`);
    assert.throws(() => G.act(x, 0, { type: 'draw' }), /last time through the stock|no cards left/i);
    whole(y);
    while (y.undo.length) G.act(x, 0, { type: 'undo' });
    assert.deepStrictEqual([y.stock.length, y.waste.length, y.turned, y.passes], [24, 0, null, 1], 'and all of it taken back');
  }

  // Random games, taken back to the start move by move, end where they began.
  for (let seed = 1; seed <= 40; seed++) {
    const x = G.create({ passes: 1 + (seed % 3) }, ['A'], C.seeded(seed)), y = x.boards[0], start = shape(y), chance = C.seeded(seed + 7);
    const seen = [];
    for (let k = 0; k < 60 && x.phase === 'play'; k++) { const m = G.bot(x, 0, chance); if (m.type === 'giveUp') break; seen.push(shape(y)); G.act(x, 0, m); whole(y, 52 - cardsOf(y).length); }
    while (seen.length && x.phase === 'play') { G.act(x, 0, { type: 'undo' }); assert.strictEqual(shape(y), seen.pop()); }
    if (x.phase === 'play') assert.strictEqual(shape(y), start);
  }
  console.log('patience ok  Pyramid: pairs making 13, Kings alone, only uncovered cards, the card turned and the waste, one to three times through the stock, Undo');
}

// ---------- TriPeaks ----------
{
  const G = tripeaks, DOWN = P.DOWN;
  let s = G.create({}, ['Ann'], C.seeded(5)), b = s.boards[0];
  whole(b);
  assert.deepStrictEqual([b.lay.length, b.stock.length, b.waste.length], [28, 23, 1], 'one card from the stock starts the waste');
  let v = G.view(s, 0);
  assert.deepStrictEqual(v.lay.map((c) => c === DOWN), G.ROW.map((r) => r < 3), 'the three peaks face down, the bottom row face up');
  assert(!JSON.stringify(v).includes(JSON.stringify(b.lay.slice(0, 18)).slice(1, -1)), 'face-down cards are not sent');
  assert.deepStrictEqual([G.normalise({}).wrap, G.normalise({}).scoring], [true, 'none']);
  assert.deepStrictEqual([G.normalise({ scoring: 'streaks', players: 2 }).scoring, G.normalise({ daily: true, wrap: false, scoring: 'streaks' })].map((x) => (typeof x === 'string' ? x : [x.wrap, x.scoring])), ['none', [true, 'none']], 'races and the day\'s deal: no score, King and Ace together');
  // One higher or lower; King and Ace together unless the table says not.
  assert(G.fits('7H', '8S', true) && G.fits('9H', '8S', false) && !G.fits('9H', '7S', true) && !G.fits('8H', '8S', true));
  assert(G.fits('KH', 'AS', true) && G.fits('AH', 'KS', true) && !G.fits('KH', 'AS', false) && !G.fits('AH', 'KS', false) && G.fits('2H', 'AS', false));

  // Made to order: the bottom row 5 6 7 8 9 T J Q K A, the waste a 4.
  const fix = (opts) => {
    const st = G.create(opts || {}, ['A'], C.seeded(1)), x = st.boards[0];
    const row = ['5S', '6S', '7S', '8S', '9S', 'TS', 'JS', 'QS', 'KS', 'AS'];
    const rest = C.deck().filter((c) => !row.includes(c) && c !== '4H');
    x.lay = rest.slice(0, 18).concat(row); x.stock = rest.slice(18); x.waste = ['4H'];
    return st;
  };
  s = fix({ scoring: 'streaks', undoTurn: true }); b = s.boards[0];
  assert.throws(() => G.act(s, 0, { type: 'move', at: 20 }), /one higher or one lower/i);
  assert.throws(() => G.act(s, 0, { type: 'move', at: 5 }), /covered/i);
  G.act(s, 0, { type: 'move', at: 18 }); G.act(s, 0, { type: 'move', at: 19 }); G.act(s, 0, { type: 'move', at: 20 });
  assert.deepStrictEqual([b.streak, b.points], [3, 6], 'a run scores 1, 2, 3');
  assert.notStrictEqual(G.view(s, 0).lay[9], DOWN, 'a face-down card with nothing over it turns up');
  assert.strictEqual(G.view(s, 0).lay[11], DOWN, 'one still half covered stays down');
  G.act(s, 0, { type: 'draw' });
  assert.deepStrictEqual([b.streak, b.points], [0, 1], 'a card from the stock costs 5 and ends the run');
  G.act(s, 0, { type: 'undo' });
  assert.deepStrictEqual([b.streak, b.points, b.waste.length], [3, 6, 4], 'Undo puts the score back too');
  // Undo a Stock Turn: not allowed unless the table allows it, and never on the day's deal. The turn
  // stays, and the moves before it can no longer be taken back either.
  assert.deepStrictEqual([G.normalise({}).undoTurn, G.normalise({ undoTurn: true }).undoTurn, G.normalise({ undoTurn: true, daily: true }).undoTurn], [false, true, false]);
  const nt = fix({ scoring: 'streaks' }), nb = nt.boards[0];
  G.act(nt, 0, { type: 'move', at: 18 }); G.act(nt, 0, { type: 'move', at: 19 });
  assert.strictEqual(G.view(nt, 0).canUndo, true);
  G.act(nt, 0, { type: 'draw' });
  assert.deepStrictEqual([G.view(nt, 0).canUndo, G.view(nt, 0).canUndoMove, nb.points, nb.streak], [false, false, 3 - 5, 0], 'the turn stays, its cost too');
  assert.throws(() => G.act(nt, 0, { type: 'undo' }), /nothing to take back/i);
  // A King on an Ace and on round the corner, where the table allows it.
  const k = fix({ scoring: 'streaks' }); k.boards[0].waste = ['QH'];
  G.act(k, 0, { type: 'move', at: 26 }); G.act(k, 0, { type: 'move', at: 27 });
  assert.strictEqual(k.boards[0].waste.length, 3, 'Q, K, A');
  const k2 = fix({ wrap: false }); k2.boards[0].waste = ['QH'];
  G.act(k2, 0, { type: 'move', at: 26 });
  assert.throws(() => G.act(k2, 0, { type: 'move', at: 27 }), /one higher or one lower/i, 'Ace low only: no Ace on a King');
  // Peak bonuses: 15 for each of the first two, 30 for the last.
  const pk = fix({ scoring: 'streaks' }), y = pk.boards[0];
  y.lay = y.lay.map((c, i) => (i <= 2 ? c : null)); y.lay[0] = '5C'; y.lay[1] = '6C'; y.lay[2] = '7C'; y.streak = 0; y.points = 0;
  G.act(pk, 0, { type: 'move', at: 0 }); assert.strictEqual(y.points, 1 + 15);
  G.act(pk, 0, { type: 'move', at: 1 }); assert.strictEqual(y.points, 16 + 2 + 15);
  G.act(pk, 0, { type: 'move', at: 2 }); assert.strictEqual(y.points, 33 + 3 + 30);
  assert.strictEqual(pk.boards[0].out, 'won', 'all three peaks cleared');
  // The stock is gone through once.
  s = G.create({}, ['A'], C.seeded(8)); b = s.boards[0];
  for (let n = 0; n < 23; n++) G.act(s, 0, { type: 'draw' });
  assert.throws(() => G.act(s, 0, { type: 'draw' }), /no cards left/i);
  assert.strictEqual(G.view(s, 0).canDraw, false);
  // Random games taken back move by move.
  for (let seed = 1; seed <= 40; seed++) {
    const x = G.create({ scoring: seed % 2 ? 'streaks' : 'none', wrap: seed % 3 > 0, undoTurn: true }, ['A'], C.seeded(seed)), z = x.boards[0], chance = C.seeded(seed + 3), seen = [];
    for (let n = 0; n < 50 && x.phase === 'play'; n++) { const m = G.bot(x, 0, chance); if (m.type === 'giveUp') break; seen.push(shape(z)); G.act(x, 0, m); whole(z); }
    while (seen.length && x.phase === 'play') { G.act(x, 0, { type: 'undo' }); assert.strictEqual(shape(z), seen.pop()); }
  }
  console.log('patience ok  TriPeaks: one higher or lower, King and Ace together or not, face-down cards turned up, the stock once, streak scoring and peak bonuses, Undo');
}

// ---------- No More Moves: never said with a way on, always said without one ----------
// Every position the computer reaches, alone and with every setting, is checked against a search
// of every way on: every move that can be made, after turning the stock any number of times.
{
  const anyMove = (G, s) => {
    const b = s.boards[0], places = G === pyramid ? b.lay.map((_, i) => String(i)).concat('t', 'w') : null;
    // (A move that is refused changes nothing, and the first one allowed ends the search: no copy needed.)
    const tryMove = (a) => { const was = Error.stackTraceLimit; Error.stackTraceLimit = 0; try { G.act(s, 0, a); return true; } catch (e) { return false; } finally { Error.stackTraceLimit = was; } }; // (thousands refused: no stacks)
    if (G === tripeaks) { if (b.lay.some((c, i) => tryMove({ type: 'move', at: i }))) return true; }
    else for (let i = 0; i < places.length; i++) { if (tryMove({ type: 'move', cards: [places[i]] })) return true; for (let j = i + 1; j < places.length; j++) if (tryMove({ type: 'move', cards: [places[i], places[j]] })) return true; }
    return false;
  };
  // A way on: a move now, or after turning the stock (as often as it may be turned).
  const wayOn = (G, s) => {
    const x = JSON.parse(JSON.stringify(s));
    for (let guard = 0; guard < 120; guard++) {
      if (anyMove(G, x)) return true;
      if (!G.view(x, 0).canDraw) return false;
      G.act(x, 0, { type: 'draw' });
    }
    return true;
  };
  for (const [G, sets] of [[pyramid, [{ passes: 1 }, { passes: 2 }, { passes: 3 }]], [tripeaks, [{ wrap: true }, { wrap: false }]]]) {
    let said = 0, checked = 0;
    for (const opts of sets) {
      for (let seed = 1; seed <= 60; seed++) {
        const s = G.create(opts, ['A'], C.seeded(seed * 31)), chance = C.seeded(seed);
        for (let guard = 0; guard < 400 && s.phase === 'play'; guard++) {
          const v = G.view(s, 0);
          if (guard % 3 === 0 || v.stuck) { checked++; assert.strictEqual(v.stuck, !wayOn(G, s), `${G.id} ${JSON.stringify(opts)} seed ${seed}: No More Moves ${v.stuck ? 'said with a way on' : 'not said with none'}`); }
          if (v.stuck) said++;
          G.act(s, 0, G.bot(s, 0, chance));
        }
      }
    }
    // Turned off, it is never said; the day's deal always says it.
    const off = G.create({ stuck: false }, ['A'], C.seeded(2)), chance = C.seeded(2);
    while (off.phase === 'play') { assert(!G.view(off, 0).stuck); G.act(off, 0, G.bot(off, 0, chance)); }
    assert.strictEqual(G.normalise({ daily: true, stuck: false }).stuck, true);
    console.log(`patience ok  ${G.name}: No More Moves checked against a search of every way on at ${checked} positions, said ${said} times, never wrongly; off when turned off, always on for the day's deal`);
  }
  // The notice offers taking back to before the last card moved.
  const s = playOut(pyramid, {}, ['A'], 4);
  assert(s.boards[0].undo.length === 0, 'a finished game keeps no moves to take back');
}

// ---------- the computer's game ----------
{
  for (const [G, sets] of [[pyramid, [{}, { passes: 1 }, { passes: 2 }]], [tripeaks, [{}, { wrap: false }, { scoring: 'streaks' }]]]) {
    const tally = [];
    for (const opts of sets) {
      let won = 0;
      for (let seed = 1; seed <= 100; seed++) {
        const s = playOut(G, opts, ['A'], seed);
        if (s.boards[0].out === 'won') { won++; assert.strictEqual(G.cleared(s.boards[0]), 28); assert(s.boards[0].ms >= 0); }
        else assert.strictEqual(s.boards[0].out, 'gaveUp');
      }
      tally.push(`${JSON.stringify(opts)} ${won}%`);
    }
    // It plays only on what a player can see: the same move from the view as from the game.
    for (let seed = 1; seed <= 20; seed++) {
      const s = G.create({}, ['A'], C.seeded(seed));
      for (let k = 0; k < 30 && s.phase === 'play'; k++) {
        const v = JSON.parse(JSON.stringify(G.view(s, 0)));
        const a = G.choose(v, s.opts, C.seeded(k)), b2 = G.bot(s, 0, C.seeded(k));
        if (a) assert.deepStrictEqual(b2, a);
        G.act(s, 0, b2);
      }
    }
    console.log(`patience ok  ${G.name}: the computer's game, from what a player sees (cleared: ${tally.join(', ')})`);
  }
}

// ---------- races ----------
{
  for (const G of [pyramid, tripeaks]) {
    let races = 0, cleared = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const n = 2 + (seed % 3), s = G.create({ players: n, scoring: 'streaks' }, ['A', 'B', 'C', 'D'], C.seeded(seed));
      if (G === tripeaks) assert.strictEqual(s.opts.scoring, 'none', 'a race goes by cards cleared, not points');
      assert.strictEqual(new Set(s.boards.map((b) => JSON.stringify(b.lay) + b.stock.join(''))).size, 1, 'the same deal for everyone');
      assert.notStrictEqual(s.t0, null, 'a race starts with the deal');
      const v = G.view(s, 0);
      assert.strictEqual(G.view(s, -1).lay, null, 'somebody watching sees the bars only');
      assert(!('boards' in v) && v.race.length === n);
      const chance = C.seeded(seed);
      for (let guard = 0; guard < 6000 && s.phase === 'play'; guard++) { const pend = G.pending(s), seat = pend[Math.floor(chance() * pend.length)]; G.act(s, seat, G.bot(s, seat, chance)); }
      assert.strictEqual(s.phase, 'gameOver');
      races++;
      const counts = s.boards.map(G.cleared), w = s.winners;
      const done = s.boards.findIndex((b) => b.out === 'won');
      if (done >= 0) { cleared++; assert.deepStrictEqual(w, [done], 'the first to clear wins'); }
      else if (w.length) {
        assert(w.every((i) => counts[i] === Math.max(...counts)), 'else the most cleared');
        const best = Math.max(...counts), first = Math.min(...s.boards.filter((b, i) => counts[i] === best && b.out).map((b) => b.at));
        assert(w.every((i) => s.boards[i].at === first || !s.boards.every((b) => b.out)), 'level, whoever got there first');
      }
      const r = finalResult(G.id, s, s.names.map(() => ({ kind: 'bot' })));
      assert.strictEqual(r.unit, 'Cards'); assert.deepStrictEqual(r.players.map((p) => p.score), counts);
    }
    // Settled at once when the one still playing is ahead of everyone stopped.
    const s = G.create({ players: 2 }, ['A', 'B'], C.seeded(77));
    G.act(s, 1, { type: 'giveUp' });
    assert.strictEqual(s.phase, 'play', 'level at nothing: the race goes on');
    const chance = C.seeded(1);
    while (s.phase === 'play' && G.cleared(s.boards[0]) === 0) G.act(s, 0, G.bot(s, 0, chance));
    if (G.cleared(s.boards[0]) > 0) assert.deepStrictEqual([s.phase, s.winners], ['gameOver', [0]], 'ahead of all who have stopped: won');
    assert.strictEqual(G.shared({ players: 1 }).players, 2, 'a shared table is a race');
    assert.strictEqual(G.shared({ daily: true }).daily, true, 'but the day\'s deal is played alone');
    console.log(`patience ok  ${G.name} races: the same deal for all, first to clear wins, else the most cleared (level, whoever got there first); ${races} raced by the computer, ${cleared} cleared`);
  }
}

// ---------- the day's deal ----------
{
  for (const G of [pyramid, tripeaks]) {
    // On a given day, as the clock sees it (the day's deal is only dealt on its own day, or after).
    const RealDate = Date;
    const on = (day, f) => {
      global.Date = class extends RealDate { constructor(...args) { if (args.length) super(...args); else super(day + 'T12:00:00Z'); } static now() { return RealDate.parse(day + 'T12:00:00Z'); } };
      try { return f(); } finally { global.Date = RealDate; }
    };
    const out = (day) => {
      const deck = G.dailyDeck(day);
      assert.strictEqual(new Set(deck).size, 52);
      assert.deepStrictEqual(G.dailyDeck(day), deck, 'the same however often it is asked for');
      const s = on(day, () => G.create({ daily: true, day, players: 3, passes: 1, wrap: false }, ['A']));
      assert.deepStrictEqual([s.day, s.n, s.boards[0].lay.join('')], [day, 1, deck.slice(0, 28).join('')], 'one player, that day\'s cards');
      // It comes out: the computer clears it with one of the goes it was given.
      for (let go = 0; go < 8; go++) {
        const x = on(day, () => G.create({ daily: true, day }, ['A'])), chance = C.seeded(P.hash(`${day}/${G.id}/0/${go}`));
        if (JSON.stringify(x.boards[0].lay) !== JSON.stringify(deck.slice(0, 28))) break;
        G.advance(x); for (let guard = 0; guard < 400 && x.phase === 'play'; guard++) G.act(x, 0, G.bot(x, 0, chance));
        if (x.boards[0].out === 'won') return deck;
      }
      // (It may have been a later shuffle of the day's that came out; any go of the computer's then.)
      for (let go = 1; go <= 400; go++) {
        const x = on(day, () => G.create({ daily: true, day }, ['A'])), chance = C.seeded(go);
        G.advance(x); for (let guard = 0; guard < 400 && x.phase === 'play'; guard++) G.act(x, 0, G.bot(x, 0, chance));
        if (x.boards[0].out === 'won') return deck;
      }
      return assert.fail(`${G.id}: the deal for ${day} did not come out`);
    };
    // While it counts down the view sends no card face up: each goes face down in its own place,
    // so the table is drawn the same; at Go the same places hold the cards.
    {
      const faces = (x) => JSON.stringify(x).match(/"[2-9TJQKA][SHDC]"/g) || [];
      const covered = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x).replace(/"[2-9TJQKA][SHDC]"/g, `"${P.DOWN}"`)));
      const s = G.create({ daily: true }, ['A']);
      assert.strictEqual(s.phase, 'count');
      const before = G.view(s, 0);
      assert.deepStrictEqual(faces(before), [], `${G.id}: not a card face up during the count down`);
      assert.strictEqual(before.lay.filter((c) => c === P.DOWN).length, 28, `${G.id}: every card of the layout there, face down`);
      G.advance(s);
      const after = G.view(s, 0);
      assert(s.phase === 'play' && faces(after.lay).length >= (G === pyramid ? 28 : 10), `${G.id}: at Go the cards are face up`);
      for (const k of ['lay', 'waste', 'turned', 'stock', 'wasteCount']) assert.deepStrictEqual(before[k], covered(after[k]), `${G.id}: ${k} in the same shape before Go as after`);
      assert(faces(G.view(G.create({}, ['A'], C.seeded(1)), 0).lay).length >= 10, `${G.id}: a practice game shows its cards at once`);
    }
    const days = ['2026-12-08', '2026-12-09', '2026-12-31', '2027-01-01', '2028-02-29'];
    assert.strictEqual(new Set(days.map((d) => out(d).join(''))).size, days.length, 'a different deal each day');
    assert.notStrictEqual(pyramid.dailyDeck('2026-12-08').join(''), tripeaks.dailyDeck('2026-12-08').join(''), 'and different for each game');
    assert(G.dailyBoard && G.lone && G.since === '2026-12-08');
  }
  // Pinned: the days' deals are made from the date by this code, so a change to it that changes
  // them gives people different cards on the same day. If this fails, put the change right, or
  // (knowing every day's deal changes, past ones too) work the marks out again.
  const pins = { pyramid: { '2026-12-08': 'b82ac91ded78453c', '2027-06-15': '0ca0d8a04e7589e5' }, tripeaks: { '2026-12-08': '970f4a6ccd1fc793', '2027-06-15': '7c6b40a5124cbbf5' } };
  const got = {};
  for (const id of Object.keys(pins)) { got[id] = {}; for (const day of Object.keys(pins[id])) got[id][day] = mark((id === 'pyramid' ? pyramid : tripeaks).dailyDeck(day)); }
  if (process.env.PIN) console.log(JSON.stringify(got));
  for (const id of Object.keys(pins)) for (const day of Object.keys(pins[id])) if (pins[id][day]) assert.strictEqual(got[id][day], pins[id][day], `the Daily ${id} for ${day} is no longer the deal it was`);
  console.log('patience ok  the day\'s deal: the same for everyone, new each day, different for each game, always one the computer clears, pinned, hidden until Go');

  // A deal once found is kept: the days asked for most lately, the one longest unasked for going
  // first, and never all of them at once (finding one is the heaviest thing the server is asked for).
  const kept = C.dealsKept(3);
  for (const d of ['a', 'b', 'c']) kept.set(d, [d]);
  assert.deepStrictEqual(kept.get('a'), ['a']);
  kept.set('d', ['d']);
  assert.deepStrictEqual(['a', 'b', 'c', 'd'].map((d) => kept.has(d)), [true, false, true, true], 'the one asked for longest ago made way, and only that one');
  assert.strictEqual(kept.get('b'), null);
  assert.strictEqual(kept.size, 3);
  // A game the computer can never clear: every day's deal is then the first shuffle, unchecked, and
  // whoever is listening hears which game and day, once for each day, however often it is dealt.
  const never = P.make({
    id: 'never', name: 'Never', since: '2026-12-08', defaults: {}, fit() {}, deal: (deck) => ({ lay: deck.slice(0, 28), stock: deck.slice(28), waste: [] }),
    act() {}, undo() {}, canDraw: () => false, stuck: () => true, seen: (s, b) => ({ lay: b.lay }), choose: () => null, score: () => null, words: { cleared: 'Cleared' },
  });
  const heard = [], week = ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
  assert.deepStrictEqual(never.dailyDeck(week[0]), C.shuffle(C.deck(), C.seeded(P.hash(`${week[0]}/never/0`))), 'with nobody listening, the first shuffle and not a word');
  C.onUnchecked((game, day) => heard.push(game + ' ' + day));
  try {
    const decks = week.map((day) => never.dailyDeck(day));
    assert.deepStrictEqual(heard, week.slice(1).map((day) => 'never ' + day), 'said for each day as it is first dealt');
    assert.deepStrictEqual(week.map((day) => never.dailyDeck(day)), decks);
    assert.strictEqual(heard.length, 5, 'six days and more are kept: none is looked for twice');
    assert.strictEqual(never.dealToFind({ daily: true, day: C.dayFor() }), !week.includes(C.dayFor()), 'and the game can say whether a day\'s deal is still to find');
    // The real games' deals come out, so nothing is said of them.
    pyramid.dailyDeck('2026-12-08'); tripeaks.dailyDeck('2027-06-15');
    assert.strictEqual(heard.length, 5);
  } finally { C.onUnchecked(null); }
  console.log('patience ok  deals kept: each day\'s found once, the longest unasked for making way; a day with no deal the computer clears is said to whoever listens');
}

// ---------- at the table ----------
{
  // A table of one for the day's deal is waited for, like Solitaire's.
  for (const id of ['pyramid', 'tripeaks']) {
    assert.strictEqual(GAMES[id], id === 'pyramid' ? pyramid : tripeaks);
    // Played to the end by the player (the computer's moves, sent as theirs), until one is cleared and one is not.
    const kinds = new Set();
    for (let seed = 1; seed <= 60 && kinds.size < 2; seed++) {
      const got = [];
      const r = new Room({ gameId: id, options: { players: 1, daily: true }, hosted: true, speed: 0.001, timeScale: 0.001, onResult: (x) => got.push(x) });
      r.handle('p1', { type: 'join', name: 'Ann', key: 'k1' });
      r.handle('p1', { type: 'start' });
      r.game.advance(r.state); // Go: the day's deal counts down first
      assert.deepStrictEqual([r.seats.length, r.state.n, r.state.day], [1, 1, GAMES[id].today()]);
      assert.strictEqual(r.grace(), 5 * 60000 * 0.001, 'a lone player is waited for as long as at Solitaire');
      const chance = C.seeded(seed);
      for (let guard = 0; guard < 400 && r.state.phase === 'play'; guard++) {
        r.handle('p1', { type: 'game', action: seed % 2 === 0 && guard === 5 ? { type: 'giveUp' } : GAMES[id].bot(r.state, 0, chance) });
        if (guard === 0) r.state.t0 -= 60000; // a minute's play, not a millisecond's
      }
      r.close();
      const res = got[0];
      assert(res && res.game === id && res.unit === 'Cards' && res.day === GAMES[id].today());
      if (res.players[0].won) assert(res.daily && res.ms >= 60000 && res.players[0].score === 28, 'cleared at the server: it counts for the day\'s board');
      else assert(!res.daily && res.ms == null, 'given up: no time, off the board');
      kinds.add(res.players[0].won);
    }
    assert.strictEqual(kinds.size, 2, 'both a clear and a game given up were seen');
    // At a shared table it is a race of two at least; on your own device, a game for one.
    assert.strictEqual(new Room({ gameId: id, options: { players: 1 }, hosted: true }).seats.length, 2);
    assert.strictEqual(new Room({ gameId: id, options: { players: 1 } }).seats.length, 1);
  }
  console.log('patience ok  at the table: the day\'s deal at a table of one, waited for, its result for the board; a shared table is a race');
}

console.log('all good');
