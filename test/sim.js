// Rule checks and whole-game simulations with the bots. Run: node test/sim.js [games]
'use strict';
const assert = require('assert');
const C = require('../engine/cards.js');
const poker = require('../engine/poker.js');
const hearts = require('../engine/hearts.js');
const bridge = require('../engine/bridge.js');
const pickup = require('../engine/pickup.js');
const tripoley = require('../engine/tripoley.js');
const { Room } = require('../engine/room.js');

const GAMES = Number(process.argv[2]) || 60;
const names = (n) => ['Ann', 'Bob', 'Cy', 'Di', 'Ed', 'Flo', 'Gus', 'Hal'].slice(0, n);

function run(game, s, check) {
  let steps = 0;
  while (s.phase !== 'gameOver') {
    if (++steps > 200000) throw new Error('game did not finish');
    if (s.auto) game.advance(s);
    else if (s.phase === 'handOver') game.next(s);
    else {
      const p = game.pending(s);
      assert(p.length, `nobody to act in phase ${s.phase}`);
      game.act(s, p[0], game.bot(s, p[0]));
    }
    if (check) check(s);
  }
  return steps;
}

// ---------- poker ----------
{
  const ev = (str) => poker.evaluate(str.split(' '));
  const order = [
    'AS KS QS JS TS 2D 3C',   // royal flush
    '9H 8H 7H 6H 5H AD AC',   // straight flush
    '5H 4H 3H 2H AH KD KC',   // steel wheel
    'KS KH KD KC 2S 3D 4C',   // quads
    'QS QH QD 7C 7S 2D 3C',   // full house
    'AH JH 8H 4H 2H KS QD',   // flush
    'TS 9D 8C 7H 6S AD AC',   // straight
    '5S 4D 3C 2H AS KD QC',   // wheel
    '8S 8D 8C AH KS 2D 3C',   // trips
    'JS JD 4C 4H AS 2D 3C',   // two pair
    'TS TD AC KH 7S 2D 3C',   // pair
    'AS QD 9C 7H 5S 3D 2C',   // high card
  ].map(ev);
  for (let i = 1; i < order.length; i++) assert(poker.cmp(order[i - 1], order[i]) > 0, `hand order at ${i}`);
  assert.strictEqual(poker.describe(order[0]), 'Royal Flush');
  assert.strictEqual(poker.describe(ev('5S 4D 3C 2H AS KD QC')), 'Straight, Five High');
  assert.strictEqual(poker.cmp(ev('AS AD KC KH 2S 2D QC'), ev('AC AH KS KD QS 3D 4C')), 0, 'two pair plays the queen kicker');
  assert(poker.cmp(ev('AS AD AC KH KS 2D 2C'), ev('KC KD KH AS AD 2S 2H')) > 0, 'aces full beats kings full');

  // Side pots: 0 all-in for 50, 1 all-in for 200, 2 and 3 in for 500, 4 folded after putting in 100.
  const mk = (total, folded) => ({ total, folded: !!folded, out: false });
  const pots = poker.sidePots({ n: 5, players: [mk(50), mk(200), mk(500), mk(500), mk(100, true)] });
  assert.deepStrictEqual(pots, [
    { amount: 250, eligible: [0, 1, 2, 3] },
    { amount: 500, eligible: [1, 2, 3] },
    { amount: 600, eligible: [2, 3] },
  ]);

  // Omaha: exactly two from the hand. Four spades in hand and one on the board is no flush.
  const omaha = poker.normalise({ style: 'omaha' });
  assert.strictEqual(poker.best(omaha, ['AS', 'KS', 'QS', 'JS'], ['TS', '2D', '3C', '7H', '9D'])[0], 0, 'omaha: A-K-Q-J in hand and one ten on the board is only ace high');
  assert.strictEqual(poker.best(omaha, ['AS', 'AD', '2C', '3H'], ['AC', 'AH', 'KD', '7S', '8D'])[0], 7, 'omaha quads with two aces in hand');
  assert.strictEqual(poker.best(omaha, ['AS', '2C', '3H', '4D'], ['KS', 'KD', 'KH', 'KC', '9D'])[0], 3, 'omaha: four kings on the board only play as three');
  // Short deck: A-6-7-8-9 is a straight and a flush beats a full house.
  const short = poker.normalise({ style: 'shortdeck' });
  assert.strictEqual(poker.describe(poker.best(short, ['AS', '6D'], ['7C', '8H', '9S', 'KD', 'QD']), true), 'Straight, Nine High');
  assert(poker.cmp(poker.best(short, ['AH', '9H'], ['7H', '8H', 'KH', 'KD', 'QS']), poker.best(short, ['KS', 'QD'], ['7H', '8H', 'KH', 'KD', 'QS'])) > 0, 'short-deck flush beats a full house');
  assert(poker.describe(poker.best(short, ['AH', '9H'], ['7H', '8H', 'KH', 'KD', 'QS']), true).startsWith('Flush'));

  let hands = 0, steps = 0;
  for (let g = 0; g < GAMES; g++) {
    const n = 2 + (g % 7);
    const variants = [
      { style: 'holdem' }, { style: 'limit' }, { style: 'omaha' }, { style: 'shortdeck' },
      { style: 'holdem', limit: 'pot', ante: 2 }, { style: 'omaha', hole: 5, limit: 'no' }, { style: 'holdem', hole: 3, limit: 'fixed', deck: 'short' },
    ];
    const opts = Object.assign({ chips: 1000, sb: 10, blindsUp: 8 }, variants[g % variants.length]);
    if (n > poker.seats(opts)) continue;
    const s = poker.create(opts, names(n), C.seeded(1000 + g));
    steps += run(poker, s, (st) => {
      const total = st.players.reduce((t, p) => t + p.chips, 0) + (st.result ? 0 : st.players.reduce((t, p) => t + p.total, 0));
      assert.strictEqual(total, n * 1000, 'chips are conserved');
      for (const p of st.players) assert(p.chips >= 0, 'no negative stacks');
      if (st.turn != null) assert(!st.players[st.turn].folded && !st.players[st.turn].allIn, 'turn is on a live player');
    });
    hands += s.handNo;
    assert.strictEqual(s.players.filter((p) => !p.out).length, 1);
    poker.view(s, 0); poker.view(s, -1);
  }
  console.log(`poker    ok  ${GAMES} games, ${hands} hands, ${steps} steps`);
}

// ---------- hearts ----------
{
  const combos = [
    { style: 'american' },
    { style: 'british' },
    { style: 'american', players: 3 },
    { style: 'british', players: 3 },
    { style: 'american', firstLead: 'dealerLeft', heartsLead: 'anytime', passMode: 'none' },
    { style: 'british', firstLead: 'twoClubs', heartsLead: 'broken', passMode: 'rotate3', passCount: 4, moon: true },
    { style: 'american', passMode: 'across', passCount: 1, safeFirstTrick: false, spades: true, players: 3 },
    { style: 'american', passMode: 'rotate2', passCount: 2, target: 50 },
  ];
  let handsPlayed = 0;
  combos.forEach((opts, ci) => {
    for (let g = 0; g < Math.ceil(GAMES / 4); g++) {
      const o = hearts.normalise(opts);
      const s = hearts.create(opts, names(o.players), C.seeded(ci * 1000 + g));
      const deckPts = o.spades ? 43 : 26;
      let seenHand = 0, leadChecked = -1;
      run(hearts, s, (st) => {
        if (st.phase === 'pass') {
          const want = hearts.PASS_MODES[o.passMode].filter((d) => !(st.n === 3 && d === 'across'));
          assert(want.includes(st.passDir), 'pass direction follows the option');
        }
        if (st.phase === 'play' && st.trickNo === 0 && st.trick.length === 1 && leadChecked !== st.handNo) {
          leadChecked = st.handNo;
          const lead = st.trick[0];
          if (o.firstLead === 'twoClubs') assert.strictEqual(lead.card, '2C', 'two of clubs leads');
          else assert.strictEqual(lead.seat, (st.dealer + 1) % st.n, "dealer's left leads");
        }
        if (st.phase === 'play' && st.trick.length === 1 && o.heartsLead === 'broken') {
          const lead = st.trick[0];
          // A heart lead before hearts were broken is only legal from a hand of nothing but hearts.
          if (lead.card[1] === 'H' && st.heartsLedEarly !== st.handNo) {
            const brokenBefore = st.taken.some((t) => t.some((c) => c[1] === 'H'));
            if (!brokenBefore) assert(st.hands[lead.seat].every((c) => c[1] === 'H'), 'hearts led before being broken');
          }
        }
        if ((st.phase === 'handOver' || st.phase === 'gameOver') && seenHand !== st.handNo) {
          seenHand = st.handNo; handsPlayed++;
          const sum = st.handResult.points.reduce((a, b) => a + b, 0);
          assert.strictEqual(sum, st.handResult.moon == null ? deckPts : deckPts * (st.n - 1), 'hand points add up');
          if (!o.moon) assert.strictEqual(st.handResult.moon, null);
        }
      });
      assert(Math.max(...s.scores) >= o.target);
      hearts.view(s, 0); hearts.view(s, -1);
    }
  });
  console.log(`hearts   ok  ${combos.length} rule sets, ${handsPlayed} hands`);
}

// ---------- bridge ----------
{
  const sc = bridge.contractScore;
  assert.strictEqual(sc(4, 'S', 0, false, 10), 420);
  assert.strictEqual(sc(3, 'N', 0, true, 9), 600);
  assert.strictEqual(sc(6, 'N', 0, false, 12), 990);
  assert.strictEqual(sc(7, 'H', 0, true, 13), 2210);
  assert.strictEqual(sc(2, 'C', 0, false, 10), 130);
  assert.strictEqual(sc(2, 'H', 1, false, 8), 470);
  assert.strictEqual(sc(1, 'N', 2, true, 9), 1560);
  assert.strictEqual(sc(3, 'D', 1, true, 10), 870);
  assert.strictEqual(sc(4, 'H', 0, true, 8), -200);
  assert.strictEqual(sc(4, 'H', 1, false, 6), -800);
  assert.strictEqual(sc(4, 'H', 1, true, 7), -800);
  assert.strictEqual(sc(4, 'H', 2, false, 9), -200);

  for (const cfg of [{ style: 'contract' }, { style: 'singapore' }, { style: 'singapore', players: 3 }]) {
    const style = cfg.style, seats = bridge.seats(cfg);
    let deals = 0, made = 0, played = 0, levels = 0, doubled = 0, passedOut = 0;
    const strains = {};
    for (let g = 0; g < GAMES; g++) {
      const s = bridge.create(Object.assign({ deals: 16 }, cfg), names(seats), C.seeded(5000 + g));
      let seen = 0;
      run(bridge, s, (st) => {
        if (st.phase === 'play') {
          assert(st.hands.reduce((t, h) => t + h.length, 0) + st.played.length === (seats === 3 ? 51 : 52), 'all cards accounted for');
          if (style === 'singapore' && seats === 4) assert(st.partner !== st.declarer && st.partner >= 0, 'partner is someone else');
          if (seats === 3) assert(st.partner == null, 'three-handed: the bidder plays alone');
        }
        if ((st.phase === 'handOver' || st.phase === 'gameOver') && seen !== st.dealNo) {
          seen = st.dealNo; deals++;
          if (st.result.passedOut) { passedOut++; return; }
          played++; levels += st.contract.level; if (st.contract.doubled) doubled++;
          strains[st.contract.strain] = (strains[st.contract.strain] || 0) + 1;
          if (style === 'contract') {
            assert.strictEqual(st.tricks.reduce((a, b) => a + b, 0), 13);
            if (st.result.diff >= 0) made++;
          } else if (st.result.made) made++;
        }
      });
      bridge.view(s, 0); bridge.view(s, -1);
    }
    console.log(`bridge   ok  ${style}${seats === 3 ? ' (3 players)' : ''}: ${deals} deals, ${passedOut} passed out, avg level ${(levels / played).toFixed(2)}, ` +
      `${Math.round((100 * made) / played)}% made, ${doubled} doubled, strains ${JSON.stringify(strains)}`);
  }
}
// ---------- 52 pickup ----------
{
  assert.strictEqual(pickup.value({ scoring: 'rank' }, 'AS'), 1);
  assert.strictEqual(pickup.value({ scoring: 'rank' }, 'KD'), 13);
  assert.strictEqual(pickup.value({ scoring: 'one' }, 'KD'), 1);
  let throws = 0;
  for (const scoring of ['one', 'rank']) {
    for (const players of [1, 2, 4, 6]) {
      for (const rounds of [1, 3]) {
        const s = pickup.create({ scoring, players, rounds, pace: 'fast' }, names(players), C.seeded(players * 10 + rounds));
        assert.throws(() => pickup.act(s, 0, { type: 'grab', card: 'AS' }), 'no grabbing while the cards are in the air');
        while (s.phase !== 'gameOver') {
          assert.strictEqual(s.phase, 'throw');
          assert.strictEqual(new Set(s.cards.map((c) => c.card)).size, 52);
          assert(s.cards.every((c) => c.x >= 0 && c.x <= 100 && c.y >= 0 && c.y <= 100), 'cards land on the table');
          pickup.advance(s);
          const first = s.cards[0].card;
          pickup.act(s, 0, { type: 'grab', card: first });
          pickup.act(s, players - 1, { type: 'grab', card: first }); // too slow: ignored, not an error
          assert.strictEqual(s.left, 51);
          let turn = 0;
          while (s.phase === 'play') { const seat = turn++ % players; pickup.act(s, seat, pickup.bot(s, seat)); }
          assert.strictEqual(s.counts.reduce((a, b) => a + b, 0), 52);
          assert.strictEqual(s.round.reduce((a, b) => a + b, 0), pickup.total(s.opts));
          assert.strictEqual(pickup.view(s, 0).hand.length, s.counts[0]);
          assert.strictEqual(pickup.view(s, -1).cards.length, 0);
          throws++;
          if (s.phase === 'handOver') pickup.next(s);
        }
        assert.strictEqual(s.roundNo, rounds);
        assert.strictEqual(s.scores.reduce((a, b) => a + b, 0), rounds * pickup.total(s.opts));
        assert(s.winners.length >= 1 && s.winners.every((i) => s.scores[i] === Math.max(...s.scores)));
      }
    }
  }
  console.log(`pickup   ok  ${throws} throws`);

  // Mystery cards: ten land face down, and what they are worth is not told until they are picked up.
  for (const scoring of ['one', 'rank']) {
    const s = pickup.create({ scoring, players: 3, mystery: true }, names(3), C.seeded(7));
    const down = s.cards.filter((c) => c.down), times = scoring === 'rank' ? 7 : 1;
    assert.strictEqual(down.length, 10);
    assert.deepStrictEqual(down.map((c) => c.worth / times).sort((a, b) => a - b), pickup.MYSTERY.slice().sort((a, b) => a - b));
    const table = pickup.view(s, 0).cards;
    assert.strictEqual(table.filter((c) => c.down).length, 10);
    assert(table.every((c) => !('worth' in c)), 'the amount is hidden while the card is on the table');
    pickup.advance(s);
    pickup.act(s, 1, { type: 'grab', card: down[0].card });
    assert.strictEqual(s.round[1], down[0].worth);
    assert.strictEqual(s.grabs[0].worth, down[0].worth, 'and shown to everyone once it is picked up');
    assert.deepStrictEqual(pickup.view(s, 1).bonus, { [down[0].card]: down[0].worth });
    assert.deepStrictEqual(pickup.view(s, 0).bonus, {});
    let turn = 0;
    while (s.phase === 'play') { const seat = turn++ % 3; pickup.act(s, seat, pickup.bot(s, seat)); }
    assert.strictEqual(s.round.reduce((a, b) => a + b, 0), s.total);
    assert.strictEqual(s.total, pickup.total(s.opts) + down.reduce((t, c) => t + c.worth - pickup.value(s.opts, c.card), 0));
  }
  console.log('pickup   ok  mystery cards: ten face down, hidden until picked up, scored as shown');

  // The daily scatter: the same for everyone on the day, whatever their own luck, and new each day.
  {
    const lay = (s) => s.cards.map((c) => [c.card, c.x, c.y, c.r, c.mx, c.my].join(' ')).join('|');
    const a = pickup.create({ players: 1, daily: true }, ['A'], C.seeded(1));
    const b = pickup.create({ players: 1, daily: true }, ['B'], C.seeded(2));
    assert.strictEqual(a.day, pickup.today());
    assert.strictEqual(lay(a), lay(b), 'two people get the same scatter');
    assert.notStrictEqual(a.deal, b.deal, 'though each throw is still its own');
    const c = pickup.create({ players: 1 }, ['C'], C.seeded(1));
    assert.notStrictEqual(lay(a), lay(c), 'an ordinary throw is not the daily one');
    const realNow = Date.now;
    try {
      Date.now = () => realNow() + 36 * 3600 * 1000;
      const RealDate = Date;
      const later = new RealDate(realNow() + 36 * 3600 * 1000).toISOString().slice(0, 10);
      global.Date = class extends RealDate { constructor(...args) { if (args.length) super(...args); else super(realNow() + 36 * 3600 * 1000); } };
      const d = pickup.create({ players: 1, daily: true }, ['D'], C.seeded(1));
      global.Date = RealDate;
      assert.strictEqual(d.day, later);
      assert.notStrictEqual(lay(a), lay(d), 'tomorrow brings a different one');
    } finally { Date.now = realNow; }
    const three = pickup.create({ players: 1, rounds: 3, daily: true }, ['E'], C.seeded(1));
    const first = lay(three);
    pickup.advance(three);
    while (three.phase === 'play') pickup.act(three, 0, pickup.bot(three, 0));
    pickup.next(three);
    assert.notStrictEqual(lay(three), first, 'each throw of a longer daily game is laid out afresh');
  }
  console.log('pickup   ok  daily scatter: the same for everyone, new each day');
}

// ---------- tripoley ----------
{
  const T = tripoley;
  // The best five cards of a long hand, whichever five they are.
  assert.strictEqual(T.bestFive(['2C', '9D', 'AS', 'KS', 'QS', 'JS', 'TS', '3H', '3D', '3C', '3S']).sc[0], 8);
  assert.strictEqual(T.bestFive(['2C', '2D', '2H', '9S', '9D', 'KC', '7H', '4S', '5D', 'JC']).sc[0], 6);
  let deals = 0, stopped = 0, shared = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const n = 3 + (seed % 5), start = n * 200;
    const s = T.create({ players: n, deals: 4 }, names(n), C.seeded(seed));
    for (let guard = 0; s.phase !== 'gameOver'; guard++) {
      assert(guard < 5000, 'the game ends');
      const onTable = Object.values(s.layout).reduce((a, x) => a + x, 0) + (s.phase === 'bet' ? s.bet.total : 0);
      assert.strictEqual(s.chips.reduce((a, x) => a + x, 0) + onTable, start, 'no chip is made or lost');
      assert.strictEqual(s.hands.reduce((a, h) => a + h.length, 0) + s.spare.length + s.played.length, 52, 'nor any card');
      if (s.phase === 'handOver') { deals++; T.next(s); continue; }
      const seat = T.pending(s)[0];
      if (seat == null) { assert(s.auto > 0, 'something is always due: ' + s.phase); if (s.stopped) stopped++; T.advance(s); continue; }
      const v = T.view(s, seat), other = T.view(s, (seat + 1) % n);
      assert.strictEqual(v.hand.length, s.hands[seat].length);
      assert(!('hands' in other) && !('spare' in other && Array.isArray(other.spare)), 'no one sees another hand or the spare');
      if (s.phase === 'rummy') {
        assert(v.leads.length >= 1 && other.leads === null);
        // Each lead is the lowest card held in its suit, and after the first run it changes colour.
        for (const c of v.leads) assert(!s.hands[seat].some((x) => x[1] === c[1] && C.rv(x) < C.rv(c)));
        if (s.lastSuit && !v.leadAny) for (const c of v.leads) assert.notStrictEqual('HD'.includes(c[1]), 'HD'.includes(s.lastSuit));
        const high = s.hands[seat].find((c) => !v.leads.includes(c));
        if (high) assert.throws(() => T.act(s, seat, { type: 'lead', card: high }));
      }
      if (s.phase === 'bet') assert.throws(() => T.act(s, (seat + 1) % n, { type: 'check' }), 'out of turn');
      const move = T.bot(s, seat);
      assert(typeof T.say(s, seat, move) === 'string');
      T.act(s, seat, move);
    }
    deals++;
    assert(Object.values(s.layout).every((x) => x === 0), 'the layout is cleared at the end');
    assert.strictEqual(s.chips.reduce((a, x) => a + x, 0), start);
    assert(s.winners.length >= 1 && s.winners.every((i) => s.chips[i] === Math.max(...s.chips)));
    if (s.result.shared) shared++;
  }
  assert(stopped > 100 && shared > 0);

  // The hearts stakes: the holder is paid, an unwon stake stays, and a quiet dealer keeps their hand.
  {
    const s = T.create({ players: 3, deals: 4 }, names(3), C.seeded(5));
    const all = s.hands.flat().concat(s.spare).filter((c) => !['KH', 'QH', 'AH', '8S', '9S', 'TS'].includes(c));
    s.hands = [['KH', 'QH'].concat(all.slice(0, 11)), ['8S', '9S', 'TS'].concat(all.slice(11, 21)), all.slice(21, 34)];
    s.spare = ['AH'].concat(all.slice(34));
    const before = s.chips.slice();
    assert.deepStrictEqual(T.idleMove(s, s.dealer), { type: 'swap', take: false });
    T.act(s, s.dealer, { type: 'swap', take: false });
    assert.strictEqual(s.phase, 'hearts');
    const got = (id) => s.claims.find((c) => c.stake === id);
    assert.deepStrictEqual(got('KH').seats, [0]); assert.deepStrictEqual(got('QH').seats, [0]); assert.deepStrictEqual(got('KQ').seats, [0]);
    assert.deepStrictEqual(got('run').seats, [1]);
    assert.strictEqual(got('AH'), undefined, 'the ace is in the spare hand');
    assert.strictEqual(s.layout.AH, 3, 'so its stake stays for the next deal');
    assert.strictEqual(s.layout.KH, 0);
    assert.strictEqual(s.chips[1] - before[1], 3);
    T.advance(s);
    assert.strictEqual(s.phase, 'bet');
    assert.deepStrictEqual(T.idleMove(s, s.turn), { type: 'check' });
  }
  console.log(`tripoley ok  ${deals} deals: chips and cards always add up, leads follow the rules`);
}

// A room of computer players, each on its own clock, clears the table without anyone taking turns.
const room = new Room({ gameId: 'pickup', options: { players: 4, rounds: 1, pace: 'fast' }, speed: 0.002 });
room.onUpdate = (r) => {
  if (!r.state || r.state.phase !== 'gameOver' || room.done) return;
  room.done = true;
  assert.strictEqual(r.state.left, 0);
  assert(r.state.counts.every((c) => c > 0), `every computer player picked something up: ${r.state.counts}`);
  console.log(`pickup   ok  room of four computer players finished ${r.state.counts.join('/')}`);
  console.log('all good');
};
room.start();
room.changed();
setTimeout(() => { if (!room.done) { console.error('pickup room did not finish'); process.exit(1); } }, 5000).unref();
