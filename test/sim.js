// Rule checks and whole-game simulations with the bots. Run: node test/sim.js [games]
'use strict';
const assert = require('assert');
const C = require('../engine/cards.js');
const poker = require('../engine/poker.js');
const hearts = require('../engine/hearts.js');
const bridge = require('../engine/bridge.js');
const pickup = require('../engine/pickup.js');
const tripoley = require('../engine/tripoley.js');
const shed = require('../engine/shed.js');
const rummy = require('../engine/rummy.js');
const kalooki = require('../engine/kalooki.js');
const contract = require('../engine/contract.js');
const rummy500 = require('../engine/rummy500.js');
const gin = require('../engine/gin.js');
const blackjack = require('../engine/blackjack.js');
const solitaire = require('../engine/solitaire.js');
const freecell = require('../engine/freecell.js');
const spider = require('../engine/spider.js');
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
  // Hands of one name at a showdown are told apart by the card that settles them; hands that tie, or
  // that no other hand shares a name with, are named as they were.
  {
    const board = ' 5D 4H TC KD 5S';
    assert.deepStrictEqual(poker.describeAll({ 0: ev('9C 2D' + board), 1: ev('QD 3H' + board), 2: ev('9H 7S' + board), 3: ev('QC 6H' + board) }),
      { 0: 'Pair of Fives, Ten Kicker', 1: 'Pair of Fives, Queen Kicker', 2: 'Pair of Fives, Ten Kicker', 3: 'Pair of Fives, Queen Kicker' });
    assert.deepStrictEqual(poker.describeAll({ 0: ev('AS QD 5D 5H 3C 8S 2D'), 1: ev('AC QH 5S 5C 2C 7D 4H'), 2: ev('AD TH 5D 5H 9C 8S 2D') }),
      { 0: 'Pair of Fives, Queen and Eight Kickers', 1: 'Pair of Fives, Queen and Seven Kickers', 2: 'Pair of Fives, Ten Kicker' });
    assert.deepStrictEqual(poker.describeAll({ 0: ev('AS QS 5S 9S 3S 8D 2D'), 1: ev('AH JH 5H 9H 3H 8D 2D'), 2: ev('KD KH 5D 5H 9C 8S 2D') }),
      { 0: 'Flush, Ace High, Then Queen', 1: 'Flush, Ace High, Then Jack', 2: 'Two Pair, Kings and Fives' });
    assert.deepStrictEqual(poker.describeAll({ 0: ev('AS AD 5D 5S 3S 8D KD'), 1: ev('AH AC 5H 5C 3D 8D QS') }), { 0: 'Two Pair, Aces and Fives, King Kicker', 1: 'Two Pair, Aces and Fives, Queen Kicker' });
    assert.deepStrictEqual(poker.describeAll({ 0: ev('AS AD 5D 5S 3S 8D KD'), 1: ev('AH AC 5H 5C 3D 8D KS') }), { 0: 'Two Pair, Aces and Fives', 1: 'Two Pair, Aces and Fives' });
    assert.deepStrictEqual(poker.describeAll({ 4: ev('AS KS 5D 9S 3S 8D 2D') }), { 4: 'Ace High' });
  }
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
      const total = st.players.reduce((t, p) => t + p.chips, 0) + (st.result ? 0 : st.players.reduce((t, p) => t + p.total, 0) + (st.bbAnte || 0));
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
    { style: 'american', passMode: 'rotate3h', target: 50 },
    { style: 'british', spades: true },
    { style: 'american', showTaken: true },
    { style: 'american', moonEnds: false },
    { style: 'british', spades: true, showTaken: true, players: 3 },
    // The house rules added in December 2026, and five players.
    { style: 'american', players: 5 },
    { style: 'british', players: 5 },
    { style: 'american', players: 5, passMode: 'rotate8', moonScore: 'best', showTaken: true },
    { style: 'american', players: 5, passMode: 'rotate3', exact: 'zero', moonEnds: false, sun: true },
    { style: 'american', spot: true, target: 500 },
    { style: 'british', spot: true, spades: true, ten: true, showTaken: true, players: 3, target: 250 },
    { style: 'american', moonScore: 'best', sun: true, ten: true },
    { style: 'american', heartsLead: 'queen', safeFirstTrick: false, tie: 'play', exact: 'half', target: 50 },
    { style: 'american', spot: true, sun: true, moonScore: 'self', jack: true, tie: 'play', target: 250 },
  ];
  // The Queen of Spades is the only spade penalty unless a table asks for more.
  assert.strictEqual(hearts.PRESETS.american.spades, false); assert.strictEqual(hearts.PRESETS.british.spades, false);
  assert.strictEqual(hearts.normalise({ style: 'british' }).spades, false);
  // Left, Right, Hold is a pattern of its own, and with three players nothing passes across.
  assert.deepStrictEqual(hearts.PASS_MODES.rotate3h, ['left', 'right', 'hold']);
  assert.strictEqual(hearts.normalise({ players: 3, passMode: 'across' }).passMode, 'none');
  assert.strictEqual(hearts.normalise({ players: 3, passMode: 'rotate3' }).passMode, 'rotate2');
  assert.strictEqual(hearts.normalise({ players: 3, passMode: 'rotate3h' }).passMode, 'rotate4');
  assert.strictEqual(hearts.normalise({ players: 4, passMode: 'rotate3h' }).passMode, 'rotate3h');
  let handsPlayed = 0, earlyEnds = 0;
  // Shooting the moon ends the hand at once: the last penalty card is taken with tricks still to play.
  for (const [moonEnds, moon] of [[true, true], [false, true], [true, false]]) {
    const s = hearts.create({ style: 'american', passMode: 'none', moonEnds, moon }, names(4), C.seeded(3));
    assert.strictEqual(s.phase, 'play');
    const pen = s.hands.flat().filter((c) => c[1] === 'H' || c === 'QS');
    const rest = s.hands.flat().filter((c) => !pen.includes(c));
    // Bob has taken everything but the A♥, which is in the trick he is about to win; three tricks are left.
    s.taken = [[], pen.filter((c) => c !== 'AH').concat(rest.slice(16, 24)), rest.slice(24), []];
    s.hands = [rest.slice(0, 3), rest.slice(3, 6), rest.slice(6, 9), rest.slice(9, 12)];
    s.trick = [{ seat: 1, card: 'AH' }, { seat: 2, card: rest[12] }, { seat: 3, card: rest[13] }, { seat: 0, card: rest[14] }];
    s.trickWinner = 1; s.turn = null; s.auto = 1300; s.trickNo = 9;
    hearts.advance(s);
    if (moonEnds && moon) {
      assert.strictEqual(s.phase, 'handOver', 'the hand ends at once');
      assert.strictEqual(s.handResult.moon, 1); assert.strictEqual(s.handResult.early, 3);
      assert.deepStrictEqual(s.handResult.points, [26, 0, 26, 26]);
      assert(s.log.includes('Bob Has Every Penalty Card: The Hand Ends There') || s.log.some((l) => /Has Every Penalty Card: The Hand Ends There$/.test(l)));
      assert.strictEqual(hearts.view(s, 0).handResult.early, 3);
      hearts.next(s); assert.strictEqual(s.hands[0].length, 13, 'and the next hand is dealt in full');
    } else {
      assert.strictEqual(s.phase, 'play', 'the hand is played out'); assert.strictEqual(s.turn, 1);
    }
  }
  assert.strictEqual(hearts.normalise({}).moonEnds, true); assert.strictEqual(hearts.normalise({ moonEnds: false }).moonEnds, false);
  combos.forEach((opts, ci) => {
    for (let g = 0; g < Math.ceil(GAMES / 4); g++) {
      const o = hearts.normalise(opts);
      const s = hearts.create(opts, names(o.players), C.seeded(ci * 1000 + g));
      const deckPts = hearts.allPen({ opts: o });
      let seenHand = 0, leadChecked = -1;
      run(hearts, s, (st) => {
        // Penalty cards taken are only on show where the table asks for it, and then they are
        // exactly the cards that make up each player's points for the hand.
        const seen = hearts.view(st, 0).takenPen;
        if (!o.showTaken) assert.strictEqual(seen, null);
        else {
          const worth = (c) => (c[1] === 'H' ? (o.spot ? C.rv(c) : 1) : c === 'QS' ? (o.spot ? 25 : 13) : o.spades && c === 'KS' ? 10 : o.spades && c === 'AS' ? 7 : 0);
          seen.forEach((cards, i) => {
            assert(cards.every((c) => worth(c) > 0 || (o.ten && c === 'TC')) && cards.every((c) => st.taken[i].includes(c)));
            assert.strictEqual(cards.reduce((t, c) => t + worth(c), 0), st.taken[i].reduce((t, c) => t + worth(c), 0));
          });
          assert.deepStrictEqual(hearts.view(st, 1).takenPen, seen, 'everyone sees the same');
        }
        if (st.phase === 'pass') {
          const want = hearts.PASS_MODES[o.passMode].filter((d) => !(st.n === 3 && d === 'across')).flatMap((d) => (st.n === 5 && d === 'across' ? ['left2', 'right2'] : [d]));
          assert(want.includes(st.passDir), 'pass direction follows the option');
        }
        if (st.phase === 'play' && st.trickNo === 0 && st.trick.length === 1 && leadChecked !== st.handNo) {
          leadChecked = st.handNo;
          const lead = st.trick[0];
          if (o.firstLead === 'twoClubs') assert.strictEqual(lead.card, st.n === 5 ? '3C' : '2C', 'two of clubs leads (the three with five players)');
          else assert.strictEqual(lead.seat, (st.dealer + 1) % st.n, "dealer's left leads");
        }
        if (st.phase === 'play' && st.trick.length === 1 && (o.heartsLead === 'broken' || o.heartsLead === 'queen')) {
          const lead = st.trick[0];
          // A heart lead before hearts were broken is only legal from a hand of nothing but hearts.
          if (lead.card[1] === 'H' && st.heartsLedEarly !== st.handNo) {
            const brokenBefore = st.taken.some((t) => t.some((c) => c[1] === 'H' || (o.heartsLead === 'queen' && c === 'QS')));
            if (!brokenBefore) assert(st.hands[lead.seat].every((c) => c[1] === 'H'), 'hearts led before being broken');
          }
        }
        if ((st.phase === 'handOver' || st.phase === 'gameOver') && seenHand !== st.handNo) {
          seenHand = st.handNo; handsPlayed++;
          const sum = st.handResult.points.reduce((a, b) => a + b, 0), r = st.handResult, worth = deckPts * (r.sun ? 2 : 1);
          const jd = o.jack && st.taken.some((t) => t.includes('JD')) ? -10 : 0;
          if (!o.ten) assert.strictEqual(sum, jd + (r.moon == null ? deckPts : r.how === 'self' ? -worth : worth * (st.n - 1)), 'hand points add up');
          assert(!r.sun || (o.sun && r.moon != null), 'the sun only where it counts, and only with the moon');
          if (o.moonScore !== 'best' && r.moon != null) assert.strictEqual(r.how, o.moonScore);
          if (r.tie) assert(o.tie === 'play' && st.phase === 'handOver');
          if (st.phase === 'gameOver' && o.tie === 'play') assert.strictEqual(st.winners.length, 1, 'a tie for lowest plays on');
          if (r.exact) assert(o.exact !== 'none' && r.exact.every((i) => st.scores[i] === (o.exact === 'half' ? Math.floor(o.target / 2) : 0)));
          if (o.exact !== 'none') assert(!st.scores.includes(o.target), 'nobody is left on the target exactly');
          if (!o.moon) assert.strictEqual(st.handResult.moon, null);
          // A hand only stops short when the moon has been shot, and only where the table plays it so.
          const left = st.hands[0].length;
          assert(st.hands.every((h) => h.length === left));
          if (left) { earlyEnds++; assert(o.moon && o.moonEnds && st.handResult.moon != null && st.handResult.early === left, 'only a moon ends a hand early'); }
          else assert(!st.handResult.early);
        }
      });
      assert(Math.max(...s.scores) >= o.target);
      hearts.view(s, 0); hearts.view(s, -1);
    }
  });
  // The Jack of Diamonds takes 10 off and is no part of the moon; the moon scored either way.
  {
    const hearts13 = '23456789TJQKA'.split('').map((r) => r + 'H');
    const finish = (opts, taken) => {
      const s = hearts.create(Object.assign({ players: 4 }, opts), names(4), C.seeded(2));
      s.phase = 'play'; s.hands = [[], [], [], []]; s.taken = taken.map((t) => t.slice());
      s.trick = [{ seat: 0, card: '2C' }, { seat: 1, card: '3C' }, { seat: 2, card: '4C' }, { seat: 3, card: '5C' }];
      s.trickWinner = 2; s.auto = 1;
      hearts.advance(s);
      return s.handResult;
    };
    const moonTaken = [hearts13.concat('QS'), ['JD'], [], []];
    assert.deepStrictEqual(finish({ jack: true, moon: true }, moonTaken).points, [0, 16, 26, 26], 'the moon is shot without the J♦; its taker still has 10 off');
    assert.deepStrictEqual(finish({ jack: true, moon: true, moonScore: 'self' }, moonTaken).points, [-26, -10, 0, 0], 'or the shooter takes 26 off');
    assert.deepStrictEqual(finish({ moon: true, moonScore: 'self' }, moonTaken).points, [-26, 0, 0, 0]);
    assert.deepStrictEqual(finish({ jack: false, moon: true }, moonTaken).points, [0, 26, 26, 26], 'without the setting the J♦ is an ordinary card');
    const split = [hearts13.slice(0, 6), hearts13.slice(6).concat('QS'), ['JD'], []];
    assert.deepStrictEqual(finish({ jack: true }, split).points, [6, 20, -10, 0]);
    const s = hearts.create({ players: 4, jack: true, safeFirstTrick: true }, names(4), C.seeded(2));
    assert.strictEqual(hearts.points(s, 'JD'), -10);
  }
  // The house rules of December 2026, each on its own.
  {
    const hearts13 = '23456789TJQKA'.split('').map((r) => r + 'H');
    const others = C.deck().filter((c) => !hearts13.includes(c) && c !== 'QS' && !['2C', '3C', '4C', '5C'].includes(c));
    const finish = (opts, taken, scores, winner) => {
      const s = hearts.create(Object.assign({ players: 4 }, opts), names(4), C.seeded(2));
      s.phase = 'play'; s.hands = [[], [], [], []]; s.taken = taken.map((t) => t.slice());
      if (scores) s.scores = scores.slice();
      s.trick = [{ seat: 0, card: '2C' }, { seat: 1, card: '3C' }, { seat: 2, card: '4C' }, { seat: 3, card: '5C' }];
      s.trickWinner = winner == null ? 2 : winner; s.auto = 1;
      hearts.advance(s);
      return s;
    };
    // Play a hand on to its end, the computer in every seat.
    const playOut = (s) => {
      for (let k = 0; k < 500 && s.phase === 'play'; k++) {
        if (s.auto) hearts.advance(s); else hearts.act(s, s.turn, hearts.bot(s, s.turn));
      }
      return s;
    };
    const moonTaken = [hearts13.concat('QS'), [], [], []];
    // A game saved before these rules has none of them in its options, and plays exactly as before.
    for (const opts of [{}, { style: 'british', players: 3 }, { style: 'american', target: 50, spades: true }]) {
      const a = hearts.create(opts, names(hearts.normalise(opts).players), C.seeded(77));
      const b = hearts.create(opts, names(hearts.normalise(opts).players), C.seeded(77));
      for (const k of ['spot', 'sun', 'ten', 'tie', 'exact']) delete b.opts[k];
      run(hearts, a, () => {}); run(hearts, b, () => {});
      assert.deepStrictEqual(b.scores, a.scores, 'a game saved before the new rules plays as before');
      assert.deepStrictEqual(b.log, a.log);
      assert.deepStrictEqual(b.winners, a.winners);
    }
    for (const k of ['spot', 'sun', 'ten', 'tie', 'exact']) {
      assert.strictEqual(hearts.PRESETS.american[k], hearts.normalise({})[k], 'the new rules start as the game always played');
      assert.strictEqual(hearts.PRESETS.british[k], hearts.PRESETS.american[k]);
    }
    assert.deepStrictEqual([hearts.normalise({}).moonScore, hearts.normalise({}).heartsLead, hearts.normalise({}).target, hearts.normalise({}).players], ['others', 'broken', 100, 4]);

    // Moon Scoring, Whichever Is Better for the Shooter: the others take 26 unless that makes one of them the winner.
    let s = finish({ moonScore: 'best' }, moonTaken, [80, 90, 95, 70]);
    assert.deepStrictEqual([s.handResult.points, s.handResult.how, s.phase, s.winners], [[0, 26, 26, 26], 'others', 'gameOver', [0]], 'the others take it, and the shooter wins');
    s = finish({ moonScore: 'best' }, moonTaken, [90, 60, 85, 99]);
    assert.deepStrictEqual([s.handResult.points, s.handResult.how, s.scores, s.phase], [[-26, 0, 0, 0], 'self', [64, 60, 85, 99], 'handOver'], 'the others taking it would make Bob the winner: 26 off instead');
    assert(s.log.includes('Ann Shoots the Moon! 26 Off Their Score'));
    s = finish({ moonScore: 'best' }, moonTaken, [10, 20, 30, 40]);
    assert.deepStrictEqual([s.handResult.points, s.handResult.how], [[0, 26, 26, 26], 'others'], 'nobody would reach the target: the others take it');
    s = finish({ moonScore: 'best' }, moonTaken, [60, 60, 80, 34]);
    assert.strictEqual(s.handResult.how, 'self', 'a shared win would make one of the others a winner too');

    // Leading Hearts, Once a Heart or the Q♠ Has Been Played.
    for (const lead of ['queen', 'broken']) {
      const t = hearts.create({ players: 4, passMode: 'none', heartsLead: lead, safeFirstTrick: false }, names(4), C.seeded(5));
      t.hands = [['AD', '3H', '4S'], ['QS', '5H', '6S'], ['KD', '7H', '8S'], ['2D', '9H', 'TS']];
      t.trick = []; t.trickNo = 1; t.leader = t.turn = 0; t.heartsBroken = false;
      hearts.act(t, 0, { type: 'play', card: 'AD' }); hearts.act(t, 1, { type: 'play', card: 'QS' });
      assert.strictEqual(t.heartsBroken, lead === 'queen', 'the Q♠ breaks hearts only where the table plays it');
      if (lead === 'queen') assert(t.log.includes('The Q♠ Breaks Hearts'));
      hearts.act(t, 2, { type: 'play', card: 'KD' }); hearts.act(t, 3, { type: 'play', card: '2D' });
      hearts.advance(t);
      assert.deepStrictEqual(hearts.legal(t, 0), lead === 'queen' ? ['3H', '4S'] : ['4S']);
    }

    // A Tie for Lowest: a shared win, or another hand.
    const split = [[], [], hearts13, ['QS']];
    s = finish({ tie: 'play' }, split, [80, 80, 90, 95]);
    assert.deepStrictEqual([s.phase, s.handResult.tie, s.scores], ['handOver', true, [80, 80, 103, 108]]);
    assert(s.log.includes('Ann and Bob Tie for the Lowest Score: Another Hand'));
    s = finish({}, split, [80, 80, 90, 95]);
    assert.deepStrictEqual([s.phase, s.winners, s.handResult.tie], ['gameOver', [0, 1], false], 'a shared win, as always');
    s = finish({ tie: 'play' }, split, [80, 81, 90, 95]);
    assert.deepStrictEqual([s.phase, s.winners], ['gameOver', [0]], 'no tie: the game ends');

    // Reaching the Target Exactly: no effect, halved, or back to nothing.
    const exactly = [hearts13.slice(0, 6).concat('QS'), hearts13.slice(6), [], []]; // Ann 19, Bob 7
    for (const [exact, want, phase] of [['none', 100, 'gameOver'], ['half', 50, 'handOver'], ['zero', 0, 'handOver']]) {
      s = finish({ exact }, exactly, [81, 50, 60, 60]);
      assert.deepStrictEqual([s.scores[0], s.phase, s.handResult.points[0]], [want, phase, 19], 'landing on 100 exactly: ' + exact);
      if (exact !== 'none') { assert.deepStrictEqual(s.handResult.exact, [0]); assert(s.log.includes(`Ann Lands on 100 Exactly: Back to ${want}`)); } else assert.strictEqual(s.handResult.exact, null);
    }
    s = finish({ exact: 'half', target: 50 }, exactly, [31, 0, 0, 0]);
    assert.strictEqual(s.scores[0], 25, 'half of whatever the target is');
    s = finish({ exact: 'zero' }, exactly, [81, 95, 60, 60]);
    assert.deepStrictEqual([s.scores, s.phase, s.winners], [[0, 102, 60, 60], 'gameOver', [0]], 'back to nothing as Bob goes over: Ann wins');

    // Heart Values, Face Value (Spot Hearts): 2 to 14 a heart, the Q♠ 25; the moon is all of it.
    s = finish({ spot: true }, exactly, null);
    assert.deepStrictEqual(s.handResult.points, [2 + 3 + 4 + 5 + 6 + 7 + 25, 8 + 9 + 10 + 11 + 12 + 13 + 14, 0, 0]);
    assert.strictEqual(hearts.allPen(s), 129);
    assert.strictEqual(hearts.allPen({ opts: hearts.normalise({ spot: true, spades: true }) }), 146);
    assert.strictEqual(hearts.allPen({ opts: hearts.normalise({}) }), 26);
    assert.deepStrictEqual(finish({ spot: true }, moonTaken).handResult.points, [0, 129, 129, 129]);
    assert.deepStrictEqual(finish({ spot: true, moonScore: 'self' }, moonTaken).handResult.points, [-129, 0, 0, 0]);
    // The hand ends at once when every penalty card is taken, at face value too. With the sun, not
    // while the shooter has taken every trick.
    for (const [opts, everyTrick, ends] of [[{ spot: true }, false, true], [{ sun: true }, true, false], [{ sun: true }, false, true], [{}, true, true]]) {
      const t = hearts.create(Object.assign({ style: 'american', passMode: 'none' }, opts), names(4), C.seeded(3));
      const pen = t.hands.flat().filter((c) => c[1] === 'H' || c === 'QS'), rest = t.hands.flat().filter((c) => !pen.includes(c));
      t.taken = everyTrick ? [[], pen.filter((c) => c !== 'AH').concat(rest.slice(12, 35)), [], []]
        : [[], pen.filter((c) => c !== 'AH').concat(rest.slice(16, 35)), rest.slice(12, 16), []];
      t.hands = [rest.slice(0, 3), rest.slice(3, 6), rest.slice(6, 9), [rest[9], rest[10], rest[11]]];
      t.trick = [{ seat: 1, card: 'AH' }, { seat: 2, card: rest[35] }, { seat: 3, card: rest[36] }, { seat: 0, card: rest[37] }];
      t.trickWinner = 1; t.turn = null; t.auto = 1300; t.trickNo = 9;
      hearts.advance(t);
      assert.strictEqual(t.phase !== 'play', ends, `${JSON.stringify(opts)}, every trick ${everyTrick}`);
      if (ends) { assert.strictEqual(t.handResult.early, 3); assert.strictEqual(t.handResult.points[0], hearts.allPen(t)); }
      else {
        playOut(t);
        assert.strictEqual(t.handResult.moon, 1, 'the moon is shot whatever happens');
        assert.strictEqual(t.handResult.points[0], t.handResult.sun ? 52 : 26);
      }
    }

    // Shooting the Sun: every trick scores the moon twice over.
    const all = [hearts13.concat('QS', others), [], [], []];
    assert.deepStrictEqual(finish({ sun: true }, all, null, 0).handResult.points, [0, 52, 52, 52]);
    assert(finish({ sun: true }, all, null, 0).log.includes('Ann Shoots the Sun!'));
    assert.deepStrictEqual(finish({ sun: true, moonScore: 'self' }, all, null, 0).handResult.points, [-52, 0, 0, 0]);
    assert.deepStrictEqual(finish({}, all, null, 0).handResult.points, [0, 26, 26, 26], 'off: only a moon');
    assert.strictEqual(finish({}, all, null, 0).handResult.sun, false);
    const lost = finish({ sun: true }, all, null, 2).handResult;
    assert.deepStrictEqual([lost.points, lost.sun], [[0, 26, 26, 26], false], 'one trick lost: a moon');

    // Ten of Clubs, Doubles the Taker's Points.
    const tens = [hearts13.slice(0, 6).concat('QS'), hearts13.slice(6).concat('TC'), ['JD'], []];
    assert.deepStrictEqual(finish({ ten: true }, tens).handResult.points, [19, 14, 0, 0]);
    assert.deepStrictEqual(finish({ ten: true, jack: true }, tens).handResult.points, [19, 14, -10, 0]);
    assert.deepStrictEqual(finish({}, tens).handResult.points, [19, 7, 0, 0], 'ordinary unless the table plays it');
    assert.deepStrictEqual(finish({ ten: true }, [hearts13.concat('QS'), [], ['TC'], []]).handResult.points, [0, 26, 52, 26], 'the moon: whoever took the 10♣ takes 52');
    assert.deepStrictEqual(finish({ ten: true }, [['TC'], hearts13, ['QS'], []]).handResult.points, [0, 13, 13, 0], 'nothing doubled is nothing');
    assert.strictEqual(hearts.points(finish({ ten: true }, tens), 'TC'), 0, 'not a penalty card: no part of the moon');
    assert.deepStrictEqual(hearts.view(finish({ ten: true, showTaken: true }, tens), 0).takenPen[1].slice(-1), ['TC'], 'shown with the penalty cards taken');

    // Five players: the 2♣ and 2♦ out, ten cards each, the 3♣ leads; passing two places left and right.
    assert.strictEqual(hearts.normalise({ players: 5 }).players, 5);
    assert.strictEqual(hearts.normalise({ players: 6 }).players, 4);
    assert.strictEqual(hearts.normalise({ players: 5, passMode: 'across' }).passMode, 'none');
    assert.strictEqual(hearts.normalise({ players: 5, passMode: 'rotate8' }).passMode, 'rotate8');
    assert.strictEqual(hearts.normalise({ players: 4, passMode: 'rotate8' }).passMode, 'rotate4');
    assert.strictEqual(hearts.normalise({ players: 3, passMode: 'rotate8' }).passMode, 'rotate4');
    const five = hearts.create({ players: 5 }, names(5), C.seeded(9));
    assert(five.hands.every((h) => h.length === 10) && !five.hands.flat().includes('2C') && !five.hands.flat().includes('2D'));
    const dirs = [];
    for (let k = 0; k < 5; k++) {
      dirs.push(five.passDir);
      if (five.phase === 'pass') {
        const sent = five.hands.map((h) => h.slice(0, 3));
        // Cards passed can be taken back, and others chosen, while anyone is still choosing.
        if (k === 0) {
          const before = five.hands[0].slice();
          assert(!hearts.mayAlso(five, 0, { type: 'unpass' }), 'nothing passed: nothing to take back');
          assert.throws(() => hearts.act(five, 0, { type: 'unpass' }), /no cards to take back/i);
          hearts.act(five, 0, { type: 'pass', cards: before.slice(-3) });
          assert.deepStrictEqual([hearts.view(five, 0).passed, hearts.view(five, 0).passing, hearts.view(five, 1).passing], [true, before.slice(-3), null]);
          assert(hearts.mayAlso(five, 0, { type: 'unpass' }) && !hearts.mayAlso(five, 0, { type: 'pass' }) && !hearts.mayAlso(five, 1, { type: 'unpass' }));
          assert(!hearts.pending(five).includes(0));
          hearts.act(five, 0, { type: 'unpass' });
          assert.deepStrictEqual([hearts.pending(five), five.hands[0], hearts.view(five, 0).passed], [[0, 1, 2, 3, 4], before, false]);
        }
        sent.forEach((cards, i) => hearts.act(five, i, { type: 'pass', cards }));
        const off = hearts.passOff(dirs[k], 5);
        sent.forEach((cards, i) => assert(cards.every((c) => five.hands[(i + off) % 5].includes(c)), 'passed to the right player'));
      }
      assert.deepStrictEqual(hearts.legal(five, five.turn), ['3C'], 'the 3♣ leads');
      assert.strictEqual(hearts.view(five, five.turn).opening, '3C');
      five.phase = 'handOver'; hearts.next(five);
    }
    assert.deepStrictEqual(dirs, ['left', 'right', 'left2', 'right2', 'hold']);
    assert.deepStrictEqual([hearts.passOff('left2', 5), hearts.passOff('right2', 5), hearts.passOff('right', 5), hearts.passOff('across', 4)], [2, 3, 4, 2]);
    assert(five.log.includes('Hand 3: Pass 3 Two Places Left'));
    const eight = hearts.create({ players: 5, passMode: 'rotate8' }, names(5), C.seeded(9)), seq = [];
    for (let k = 0; k < 8; k++) { seq.push(eight.passDir); eight.phase = 'handOver'; hearts.next(eight); }
    assert.deepStrictEqual(seq, ['left', 'right', 'left2', 'hold', 'left', 'right', 'right2', 'hold']);
    console.log('hearts   ok  house rules: moon for the shooter, the Q♠ breaking hearts, ties, the target exactly, Spot Hearts, the sun, the 10♣, five players');
  }
  // The computer players stop a moon: a player who tries to win every trick (highest card always,
  // never giving a penalty card away) shot it in about a third of hands against the old computer
  // players, and should seldom manage it now. They also go for the moon themselves with the hand for it.
  let tries = 0, shot = 0, botShot = 0;
  for (let g = 0; g < 100; g++) {
    const s = hearts.create({ style: 'american', target: 100 }, names(4), C.seeded(700 + g));
    let seen = 0;
    for (;;) {
      if (s.handResult && seen !== s.handNo) { seen = s.handNo; tries++; if (s.handResult.moon === 0) shot++; else if (s.handResult.moon != null) botShot++; }
      if (s.phase === 'gameOver') break;
      if (s.auto) { hearts.advance(s); continue; }
      if (s.phase === 'handOver') { hearts.next(s); continue; }
      const seat = hearts.pending(s)[0];
      if (seat === 0 && s.phase === 'play') {
        const cards = hearts.legal(s, 0), suit = s.trick.length ? s.trick[0].card[1] : null;
        const card = !suit || cards[0][1] === suit ? cards.slice().sort((a, b) => C.rv(b) - C.rv(a))[0]
          : (cards.filter((c) => hearts.points(s, c) <= 0).length ? cards.filter((c) => hearts.points(s, c) <= 0) : cards).sort((a, b) => C.rv(a) - C.rv(b))[0];
        hearts.act(s, 0, { type: 'play', card });
      } else hearts.act(s, seat, hearts.bot(s, seat));
    }
  }
  assert(shot / tries < 0.1, `a player going for every trick shot the moon in ${shot} of ${tries} hands`);
  console.log(`hearts   ok  the computer stops a moon: a player taking every trick they could shot it in ${shot} of ${tries} hands`);
  console.log(`hearts   ok  ${combos.length} rule sets, ${handsPlayed} hands, ${earlyEnds} ended early by a moon`);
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
  // Rubber scoring: contracted tricks below the line, the rest above; no game or part-score bonus.
  const rs = (...a) => { const r = bridge.rubberScore(...a); return [r.below, r.above]; };
  assert.deepStrictEqual(rs(4, 'S', 0, false, 10), [120, 0]);
  assert.deepStrictEqual(rs(3, 'N', 0, true, 10), [100, 30]);
  assert.deepStrictEqual(rs(2, 'H', 1, false, 8), [120, 50]);
  assert.deepStrictEqual(rs(1, 'N', 2, true, 9), [160, 900]);
  assert.deepStrictEqual(rs(6, 'N', 0, false, 12), [190, 500]);
  assert.deepStrictEqual(rs(7, 'C', 0, true, 13), [140, 1500]);
  assert.deepStrictEqual(rs(4, 'H', 0, true, 8), [0, 200], 'undertricks go above the line, to the defenders');
  assert.deepStrictEqual(rs(4, 'H', 1, false, 6), [0, 800]);
  assert.strictEqual(bridge.normalise({ style: 'singapore', scoring: 'rubber' }).scoring, 'chicago', 'rubber scoring is for contract bridge');
  assert.strictEqual(bridge.normalise({ style: 'contract', scoring: 'nonsense' }).scoring, 'chicago', 'an unknown method is the first one');
  for (const m of ['chicago', 'duplicate', 'four', 'rubber']) assert.strictEqual(bridge.normalise({ scoring: m }).scoring, m);

  // The scoring tables (Laws of Duplicate Bridge 2017, Law 77; the Laws of Rubber Bridge agree on
  // every figure but the game and part-score bonuses), pinned figure by figure.
  { // trick scores, by strain and level, undoubled, doubled and redoubled
    const trick = (level, strain, x) => bridge.scoreParts(level, strain, x, false, 6 + level).trick;
    for (let lv = 1; lv <= 7; lv++) {
      for (const [st, first, rest] of [['C', 20, 20], ['D', 20, 20], ['H', 30, 30], ['S', 30, 30], ['N', 40, 30]]) {
        const base = first + rest * (lv - 1);
        assert.deepStrictEqual([0, 1, 2].map((x) => trick(lv, st, x)), [base, base * 2, base * 4], `trick score ${lv}${st}`);
      }
    }
  }
  { // undertricks, one to seven down: the totals as the tables print them
    const down = {
      'nv 0': [50, 100, 150, 200, 250, 300, 350], 'v 0': [100, 200, 300, 400, 500, 600, 700],
      'nv 1': [100, 300, 500, 800, 1100, 1400, 1700], 'v 1': [200, 500, 800, 1100, 1400, 1700, 2000],
      'nv 2': [200, 600, 1000, 1600, 2200, 2800, 3400], 'v 2': [400, 1000, 1600, 2200, 2800, 3400, 4000],
    };
    for (const [key, list] of Object.entries(down)) {
      const [v, x] = key.split(' ');
      list.forEach((pts, i) => {
        assert.strictEqual(bridge.undertricks(i + 1, Number(x), v === 'v'), pts, `${i + 1} down, ${key}`);
        assert.strictEqual(bridge.contractScore(7, 'N', Number(x), v === 'v', 12 - i), -pts, `7NT ${i + 1} down, ${key}`);
      });
    }
  }
  { // overtricks: the trick's value undoubled; 100 or 200 each doubled, twice that redoubled
    const over = (st, x, vul) => bridge.scoreParts(1, st, x, vul, 8).over;
    for (const vul of [false, true]) {
      assert.deepStrictEqual(['C', 'D', 'H', 'S', 'N'].map((st) => over(st, 0, vul)), [20, 20, 30, 30, 30], 'undoubled overtricks');
      for (const st of ['C', 'H', 'N']) { assert.strictEqual(over(st, 1, vul), vul ? 200 : 100); assert.strictEqual(over(st, 2, vul), vul ? 400 : 200); }
    }
    // for making a doubled contract (the "insult"): 50, or 100 redoubled
    assert.deepStrictEqual([0, 1, 2].map((x) => bridge.scoreParts(1, 'C', x, false, 7).insult), [0, 50, 100]);
    // slams: small 500 or 750, grand 1000 or 1500; nothing below six
    assert.deepStrictEqual([5, 6, 7].map((lv) => bridge.scoreParts(lv, 'S', 0, false, 6 + lv).slam), [0, 500, 1000]);
    assert.deepStrictEqual([5, 6, 7].map((lv) => bridge.scoreParts(lv, 'S', 0, true, 6 + lv).slam), [0, 750, 1500]);
    assert.strictEqual(bridge.scoreParts(6, 'S', 0, false, 11).slam, 0, 'a slam bonus only for a slam made');
  }
  { // whole duplicate scores, as printed in the usual tables (not vulnerable, vulnerable)
    const both = (lv, st, x, tricks) => [bridge.contractScore(lv, st, x, false, tricks), bridge.contractScore(lv, st, x, true, tricks)];
    assert.deepStrictEqual(both(1, 'C', 0, 7), [70, 70], 'a part score: 50');
    assert.deepStrictEqual(both(1, 'N', 0, 7), [90, 90]);
    assert.deepStrictEqual(both(2, 'S', 0, 8), [110, 110]);
    assert.deepStrictEqual(both(3, 'N', 0, 9), [400, 600], 'a game: 300 or 500');
    assert.deepStrictEqual(both(4, 'H', 0, 10), [420, 620]);
    assert.deepStrictEqual(both(4, 'S', 0, 12), [480, 680]);
    assert.deepStrictEqual(both(5, 'C', 0, 11), [400, 600]);
    assert.deepStrictEqual(both(4, 'C', 0, 10), [130, 130], 'four of a minor is a part score');
    assert.deepStrictEqual(both(6, 'S', 0, 12), [980, 1430]);
    assert.deepStrictEqual(both(6, 'N', 0, 13), [1020, 1470]);
    assert.deepStrictEqual(both(7, 'N', 0, 13), [1520, 2220]);
    assert.deepStrictEqual(both(7, 'C', 0, 13), [1440, 2140]);
    assert.deepStrictEqual(both(1, 'N', 1, 7), [180, 180], 'doubled into a part score');
    assert.deepStrictEqual(both(1, 'C', 1, 8), [240, 340]);
    assert.deepStrictEqual(both(2, 'H', 1, 8), [470, 670], 'doubled into game');
    assert.deepStrictEqual(both(1, 'N', 2, 7), [560, 760], 'redoubled into game');
    assert.deepStrictEqual(both(4, 'H', 1, 11), [690, 990]);
    assert.deepStrictEqual(both(4, 'H', 2, 11), [1080, 1480]);
    assert.deepStrictEqual(both(7, 'N', 2, 13), [2280, 2980]);
  }
  // Rubber scoring: the trick score below the line, the rest above.
  assert.deepStrictEqual(rs(4, 'C', 2, true, 10), [320, 100], 'redoubled: four times the trick score below, 100 above for making it');

  { // Duplicate boards: dealer and vulnerability as printed on boards 1 to 16, then round again
    const table = '- N E B N E B - E B - N B - N E'.split(' ');
    for (let b = 1; b <= 32; b++) {
      const x = table[(b - 1) % 16];
      assert.deepStrictEqual(bridge.boardVul(b), [x === 'N' || x === 'B', x === 'E' || x === 'B'], 'board ' + b);
    }
    const s = bridge.create({ scoring: 'duplicate', deals: 0 }, names(4), C.seeded(4));
    for (let b = 1; b <= 20; b++) {
      assert.strictEqual(s.board, (b - 1) % 16 + 1);
      assert.strictEqual(s.dealer, [2, 3, 0, 1][(b - 1) % 4], 'board ' + b + ' is dealt by North, East, South, West in turn');
      assert.deepStrictEqual(s.vul, bridge.boardVul(s.board));
      while (s.phase !== 'handOver') { if (s.auto) bridge.advance(s); else bridge.act(s, bridge.pending(s)[0], { type: 'call', call: 'P' }); }
      assert.deepStrictEqual(s.result.passedOut && s.history[s.history.length - 1].score, [0, 0], 'a board passed out counts, and scores nothing');
      bridge.next(s);
    }
  }

  { // The computer's bidding: two of a suit over partner's 1NT is a sign-off, and the opener passes it
    const s = bridge.create({ deals: 0 }, names(4), C.seeded(1));
    s.hands = ['JS TS 9S 7S 4S 3S 9H 4C 3C 8D 5D 3D 2D', 'KS QS 8S 8H 6H 5H 3H 2H JC 7C 5C QD 4D', 'AS 5S KH QH TH KC 9C 8C 2C KD TD 7D 6D', '6S 2S AH JH 7H 4H AC QC TC 6C AD JD 9D'].map((x) => x.split(' '));
    s.dealer = 2; s.turn = 2; s.auction = [];
    const calls = [];
    for (let k = 0; k < 5; k++) { const p = bridge.pending(s)[0], a = bridge.bot(s, p); calls.push(a.call); bridge.act(s, p, a); }
    assert.deepStrictEqual(calls, ['1N', 'P', '2S', 'P', 'P'], '1NT, 2♠ on a one-point hand with six spades, and the opener passes');
  }
  { // Three-handed Singapore: a player who swapped never calls a card from the face-down hand, their old one
    let checked = 0;
    for (let g = 1; g <= 120; g++) {
      const s = bridge.create({ style: 'singapore', players: 3, deals: 8 }, names(3), C.seeded(g));
      while (s.phase !== 'gameOver') {
        if (s.phase === 'partner') {
          const card = bridge.bot(s, s.declarer).card;
          if (s.swapped === s.declarer) { checked++; assert(!s.spare.includes(card), 'called ' + card + ' from the face-down hand'); }
          bridge.act(s, s.declarer, { type: 'partner', card }); continue;
        }
        if (s.phase === 'handOver') { bridge.next(s); continue; }
        if (s.auto) { bridge.advance(s); continue; }
        const p = bridge.pending(s)[0]; bridge.act(s, p, bridge.bot(s, p));
      }
    }
    assert(checked > 20, 'enough swappers declared to test: ' + checked);
  }
  { // Minibridge: a minor fit without the points for five plays 3NT with game points, not a part score
    const s = { hands: [], opts: {} };
    s.hands[0] = 'AS KS 2S AH KH 3H AD 9D 8D 7D 6D 3C 2C'.split(' ');
    s.hands[2] = 'QS 3S QH 4H 2H KD QD 5D 4D 9C 8C 7C 6C'.split(' ');
    assert.strictEqual(bridge.botContract(s, 0), '3N');
  }

  // A deal brought to its end with the declaring side taking so many tricks (no honours unless given).
  const finish = (s, seat, call, doubled, tricks, dealt) => {
    s.phase = 'play'; s.auction = [{ seat, call }];
    s.contract = { level: Number(call[0]), strain: call[1], doubled }; s.trump = call[1] === 'N' ? null : call[1];
    s.declarer = seat; s.dummy = (seat + 2) % 4; s.hands = [[], [], [], []]; s.trick = [];
    s.dealt = dealt || [[], [], [], []];
    s.tricks = [0, 0, 0, 0];
    if (tricks === 13) { s.tricks[seat] = 12; s.trickWinner = seat; } else { s.tricks[seat] = tricks; s.tricks[(seat + 1) % 4] = 12 - tricks; s.trickWinner = (seat + 1) % 4; }
    s.auto = 1300; bridge.advance(s);
    assert(s.phase === 'handOver' || s.phase === 'gameOver');
    return s.result;
  };
  const passOut = (s) => { for (let k = 0; k < 4; k++) bridge.act(s, s.turn, { type: 'call', call: 'P' }); };
  const fresh = (opts, seed) => { const s = bridge.create(opts, names(4), C.seeded(seed || 1)); s.dealer = 0; return s; };

  { // Rubber: part scores wiped by a game, vulnerability from games, 700 and 500, honours either side
    let s = fresh({ scoring: 'rubber', rubbers: 2 });
    let r = finish(s, 0, '2S', 0, 8); // N-S 60 below
    assert.deepStrictEqual([r.got, s.rubber.below, s.rubber.games], [[60, 0], [60, 0], [0, 0]]);
    bridge.next(s);
    assert.deepStrictEqual(s.vul, [false, false]);
    r = finish(s, 1, '3N', 0, 10); // E-W game: 100 below, 30 above, and N-S's 60 no longer counts towards game
    assert.deepStrictEqual([r.got, r.game, s.rubber.below, s.rubber.games], [[0, 130], 1, [0, 0], [0, 1]]);
    bridge.next(s);
    assert.deepStrictEqual(s.vul, [false, true], 'a side with a game is vulnerable');
    r = finish(s, 1, '4H', 1, 8); // E-W vulnerable, doubled, two down: 500 above to N-S
    assert.deepStrictEqual(r.got, [500, 0]);
    bridge.next(s);
    const aces = [['AS', 'AH', 'AD', 'AC'], [], [], []];
    r = finish(s, 1, '1N', 0, 7, aces); // E-W part score; N-S hold all four aces: 150 to N-S
    assert.deepStrictEqual([r.got, r.honours.team, r.honours.points], [[150, 40], 0, 150], 'honours go to whoever holds them, defenders too');
    bridge.next(s);
    r = finish(s, 1, '2S', 0, 9); // 60 more makes 100: the second game, and the rubber 2-0
    assert.deepStrictEqual([r.game, r.rubberWon, r.bonus, r.got], [1, 1, 700, [0, 60 + 30 + 700]]);
    assert.strictEqual(s.phase, 'handOver');
    bridge.next(s);
    assert.deepStrictEqual([s.rubber.no, s.rubber.games, s.vul], [2, [0, 0], [false, false]], 'the next rubber starts afresh');
    const five = [['AH', 'KH', 'QH', 'JH', 'TH'], [], [], []];
    r = finish(s, 0, '4H', 0, 10, five); // N-S game, and 150 for all five honours
    assert.deepStrictEqual(r.got, [120 + 150, 0]);
    bridge.next(s);
    r = finish(s, 1, '6C', 0, 12, [[], ['AC', 'KC', 'QC', 'JC'], [], []]); // E-W slam: 120 below, 500 above, 100 honours
    assert.deepStrictEqual(r.got, [0, 120 + 500 + 100]);
    bridge.next(s);
    r = finish(s, 2, '7N', 0, 13); // N-S vulnerable grand slam, the rubber 2-1
    assert.deepStrictEqual([r.rubberWon, r.bonus, r.got], [0, 500, [220 + 1500 + 500, 0]]);
    assert.strictEqual(s.phase, 'gameOver');
    assert.deepStrictEqual(s.history.map((e) => e.score), [[60, 0], [0, 130], [500, 0], [150, 40], [0, 790], [270, 0], [0, 720], [2220, 0]]);
    assert.deepStrictEqual(s.history.map((e) => e.gameNo), [1, 1, 2, 2, 2, 1, 2, 3], 'each deal knows which game of its rubber it was towards');
    assert.deepStrictEqual(s.history[0].items, [{ team: 0, line: 'below', what: 'contract', pts: 60 }]);
    assert.deepStrictEqual(s.scores, s.history.reduce((t, e) => [t[0] + e.score[0], t[1] + e.score[1]], [0, 0]));

    s = fresh({ scoring: 'rubber', honours: false });
    r = finish(s, 0, '4H', 0, 10, five);
    assert.deepStrictEqual([r.got, r.honours], [[120, 0], null], 'honours can be left out');
  }

  { // Chicago: four deals, part scores carried within them, 300 or 500 a game, 100 for a part score on the fourth
    const s = fresh({ scoring: 'four', deals: 8 });
    const vulOf = (k) => [k === 3 || ((k === 1 || k === 2) && s.dealer % 2 === 0), k === 3 || ((k === 1 || k === 2) && s.dealer % 2 === 1)];
    assert.deepStrictEqual([s.chicago.no, s.vul], [1, [false, false]]);
    let r = finish(s, 0, '2S', 0, 8);
    assert.deepStrictEqual([r.got, s.chicago.below], [[60, 0], [60, 0]], 'no bonus for a part score before the fourth deal');
    bridge.next(s);
    const d2 = s.dealer;
    passOut(s);
    assert.deepStrictEqual([s.dealNo, s.dealer, s.phase], [2, d2, 'auction'], 'a deal passed out does not count: the same dealer deals again');
    assert.deepStrictEqual(s.vul, vulOf(1), 'second deal: the dealer’s side vulnerable');
    r = finish(s, 1, '2H', 0, 8);
    assert.deepStrictEqual([r.got, s.chicago.below], [[0, 60], [60, 60]]);
    bridge.next(s);
    assert.deepStrictEqual(s.vul, vulOf(2));
    r = finish(s, 2, '2C', 0, 8); // 40 on top of 60 is a game
    const v3 = s.vul[0];
    assert.deepStrictEqual([r.game, r.got, s.chicago.below], [0, [40 + (v3 ? 500 : 300), 0], [0, 0]], 'a game made of part scores: the bonus as vulnerable when it is made');
    bridge.next(s);
    assert.deepStrictEqual(s.vul, [true, true], 'fourth deal: everybody vulnerable');
    r = finish(s, 1, '1N', 0, 8);
    assert.deepStrictEqual([r.game, r.partBonus, r.got], [null, 100, [0, 40 + 30 + 100]], 'a part score on the fourth deal: 100');
    bridge.next(s);
    assert.deepStrictEqual([s.chicago.no, s.chicago.below, s.vul], [2, [0, 0], [false, false]], 'the next four deals start with no part scores');
    finish(s, 0, '3D', 0, 9);
    bridge.next(s);
    finish(s, 0, '1S', 0, 7); // 60 + 30: still short of game
    bridge.next(s);
    finish(s, 0, '1C', 0, 7); // and 20 more: still short
    bridge.next(s);
    r = finish(s, 1, '3N', 1, 8); // doubled and one down, vulnerable: no bonus for anybody
    assert.deepStrictEqual([r.partBonus, r.got], [0, [200, 0]]);
    assert.strictEqual(s.phase, 'gameOver');
    assert.deepStrictEqual(s.history.map((e) => e.chicagoNo), [1, 1, 1, 1, 2, 2, 2, 2]);
    const t = fresh({ scoring: 'four', deals: 4 });
    for (let k = 0; k < 3; k++) { finish(t, 0, '2C', 0, 8); bridge.next(t); }
    // 40 a deal: a game on the third (120), and 40 on the fourth with nothing carried
    assert.deepStrictEqual(t.history.map((e) => e.score[0]), [40, 40, 40 + (t.history[2].vul[0] ? 500 : 300)]);
    r = finish(t, 0, '1N', 0, 7);
    assert.deepStrictEqual(r.got, [140, 0]);
    const u = fresh({ scoring: 'four', deals: 4 });
    for (let k = 0; k < 3; k++) { finish(u, 0, '1C', 0, 7); bridge.next(u); } // 60 carried
    r = finish(u, 0, '2D', 0, 8); // and 40 more on the fourth deal: a game, not a part score
    assert.deepStrictEqual([r.game, r.partBonus, r.got], [0, 0, [40 + 500, 0]]);
  }

  { // Duplicate: every deal on its own, the part score bonus each time and nothing carried
    const s = fresh({ scoring: 'duplicate' });
    finish(s, 0, '2S', 0, 8);
    assert.deepStrictEqual(s.history[0].score, [110, 0]);
    bridge.next(s);
    const r = finish(s, 0, '2S', 0, 8);
    assert.deepStrictEqual([r.score, s.history[1].score], [110, [110, 0]], 'two part scores do not make a game');
  }

  { // A game saved before the scoring methods were added loads and plays on exactly as before.
    for (const opts of [{}, { scoring: 'rubber', rubbers: 2 }]) {
      const a = bridge.create(opts, names(4), C.seeded(77)), b = bridge.create(opts, names(4), C.seeded(77));
      delete b.history; delete b.board; delete b.opts.honours; // what such a game lacks
      run(bridge, a); run(bridge, b);
      assert.deepStrictEqual(b.scores, a.scores); assert.deepStrictEqual(b.log, a.log);
      assert(b.history.length && bridge.view(b, 0).history.length, 'and keeps its score sheet from then on');
    }
  }

  { // three-handed Singapore: one chance each to swap for the face-down hand, and only one swap in a deal
    const fresh = (seed) => {
      for (;; seed++) { // a deal with no weak hand, so nothing is dealt again
        const s = bridge.create({ style: 'singapore', players: 3 }, names(3), C.seeded(seed));
        if (s.hands.every((h) => !bridge.weak(h)) && !bridge.weak(s.spare)) return s;
      }
    };
    let s = fresh(1);
    const d = s.dealer, before = s.hands.map((h) => h.slice()), spare = s.spare.slice();
    assert.strictEqual(s.phase, 'swap'); assert.deepStrictEqual(bridge.pending(s), [d]);
    assert.strictEqual(bridge.view(s, d).maySwap, true); assert.strictEqual(bridge.view(s, (d + 1) % 3).maySwap, false);
    assert.throws(() => bridge.act(s, (d + 1) % 3, { type: 'swap', take: true }), 'only in turn');
    assert.throws(() => bridge.act(s, d, { type: 'call', call: '1S' }), 'no bidding until the swapping is done');
    bridge.act(s, d, { type: 'swap', take: false });
    assert.deepStrictEqual(bridge.pending(s), [(d + 1) % 3]);
    bridge.act(s, (d + 1) % 3, { type: 'swap', take: true });
    assert.deepStrictEqual(s.hands[(d + 1) % 3], spare, 'the swapper holds what was the face-down hand');
    assert.deepStrictEqual(s.spare, before[(d + 1) % 3], 'and their old hand now lies face down');
    assert.strictEqual(s.phase, 'auction', 'one swap ends the offer: the third player is not asked');
    assert(s.auto && s.turn === null && !bridge.pending(s).length && bridge.view(s, d).swapShow, 'the swap is shown to the table for a moment before anybody bids');
    bridge.advance(s);
    assert(!s.auto && !bridge.view(s, d).swapShow);
    assert.strictEqual(s.turn, d); assert.strictEqual(s.swapped, (d + 1) % 3);
    assert.throws(() => bridge.act(s, (d + 2) % 3, { type: 'swap', take: true }));
    assert.strictEqual(bridge.view(s, (d + 2) % 3).swapped, (d + 1) % 3, 'everyone is told who swapped');

    s = fresh(50);
    const kept = s.hands.map((h) => h.slice());
    for (let k = 0; k < 3; k++) bridge.act(s, (s.dealer + k) % 3, { type: 'swap', take: false });
    assert.strictEqual(s.phase, 'auction'); assert.deepStrictEqual(s.hands, kept, 'everyone may keep their hand');
    assert(s.auto && s.turn === null && s.swapped == null && bridge.view(s, s.dealer).swapShow, 'nobody swapping is shown to the table for a moment too');
    bridge.advance(s);
    assert(!s.auto && s.turn === s.dealer && !bridge.view(s, s.dealer).swapShow);
    assert.deepStrictEqual(bridge.idleMove(fresh(9), 0), { type: 'swap', take: false }, 'a quiet player keeps the hand dealt');

    // the called card lying face down: the bidder is alone, and nobody is told until the deal ends
    const b = s.dealer;
    bridge.act(s, b, { type: 'call', call: '1S' });
    bridge.act(s, (b + 1) % 3, { type: 'call', call: 'P' }); bridge.act(s, (b + 2) % 3, { type: 'call', call: 'P' });
    assert.strictEqual(s.phase, 'partner');
    bridge.act(s, b, { type: 'partner', card: s.spare[0] });
    assert.strictEqual(s.partner, null); assert.strictEqual(s.phase, 'play');
    for (let i = -1; i < 3; i++) assert.strictEqual(bridge.view(s, i).partner, null);
    assert(s.auto && s.turn === null && bridge.view(s, 0).calling && !bridge.pending(s).length, 'the called card is shown to the table for a moment before anybody leads');
    bridge.advance(s);
    assert(!s.auto && !bridge.view(s, 0).calling);
    assert.strictEqual(s.turn, (b + 1) % 3, "the bidder's left leads to a suit contract");
  }

  let weakPlayed = 0, secrets = 0;
  assert.strictEqual(bridge.normalise({ style: 'singapore' }).wash, false, 'weak hands are played as dealt unless the table says otherwise');
  assert.strictEqual(bridge.normalise({ style: 'contract', wash: true }).wash, false);
  let rubbers = 0, games2 = 0, honoured = 0;
  let chicagoGames = 0, partBonuses = 0;
  for (const cfg of [{ style: 'contract' }, { style: 'contract', scoring: 'rubber', rubbers: 2 }, { style: 'contract', scoring: 'four' }, { style: 'contract', scoring: 'duplicate' }, { style: 'singapore' }, { style: 'singapore', players: 3 }, { style: 'singapore', wash: true }, { style: 'singapore', players: 3, wash: true }]) {
    const style = cfg.style, seats = bridge.seats(cfg);
    let deals = 0, made = 0, played = 0, levels = 0, doubled = 0, passedOut = 0, alone = 0;
    const strains = {};
    for (let g = 0; g < GAMES; g++) {
      const s = bridge.create(Object.assign({ deals: 16 }, cfg), names(seats), C.seeded(5000 + g));
      let seen = 0;
      const sum = [0, 0];
      run(bridge, s, (st) => {
        if (st.phase === 'swap') assert(seats === 3 && st.swapped == null && !st.auction.length, 'swapping comes before the bidding, and stops at the first swap');
        if (st.phase === 'auction' && cfg.wash) assert(st.hands.every((h) => !bridge.weak(h)), 'dealt again: no hand under four points is bid on');
        if (st.phase === 'auction' && style === 'singapore' && !cfg.wash && st.hands.some(bridge.weak)) weakPlayed++;
        if (st.phase === 'play') {
          assert(st.hands.reduce((t, h) => t + h.length, 0) + st.played.length + (st.spare ? st.spare.length : 0) === 52, 'all cards accounted for');
          if (style === 'singapore' && seats === 4) assert(st.partner !== st.declarer && st.partner >= 0, 'partner is someone else');
          // The partner is a secret: put the called card in somebody else's hand, and nobody but
          // the two whose hands changed is shown anything different, the bidder included.
          if (style === 'singapore' && st.partner != null && !st.partnerRevealed && st.played.length % 16 === 0) {
            const holder = st.partner, other = st.hands.findIndex((hand, i) => i !== holder && i !== st.declarer && hand.length);
            assert.strictEqual(bridge.view(st, holder).partner, holder, 'the holder of the called card knows it');
            if (other >= 0) {
              const alt = JSON.parse(JSON.stringify(st)), given = alt.hands[other][0];
              alt.hands[holder][alt.hands[holder].indexOf(st.partnerCard)] = given; alt.hands[other][0] = st.partnerCard; alt.partner = other;
              for (let i = -1; i < seats; i++) if (i !== holder && i !== other) assert.strictEqual(JSON.stringify(bridge.view(alt, i)), JSON.stringify(bridge.view(st, i)), 'who holds the called card cannot be told from what anybody else is shown');
              secrets++;
            }
          }
          if (seats === 3) {
            assert.strictEqual(st.spare.length, 13, 'three-handed: a fourth hand lies face down all through the deal');
            assert.strictEqual(st.partner == null, st.spare.includes(st.partnerCard), 'alone exactly when the called card is face down');
            if (st.partner != null) assert(st.partner !== st.declarer && st.hands[st.partner].concat(st.played).includes(st.partnerCard));
            for (let i = -1; i < 3; i++) {
              const w = bridge.view(st, i);
              assert(w.spare === 13 && w.spareHand === null, 'nobody sees the face-down hand during play');
              if (!st.partnerRevealed && i !== st.partner) assert.strictEqual(w.partner, null, 'nobody else knows who the partner is, or whether there is one');
            }
          }
        }
        if (st.chicago && st.phase === 'auction' && !st.auction.length) {
          const k = (st.dealNo - 1) % 4, ds = st.dealer % 2;
          assert.deepStrictEqual(st.vul, [k === 3 || ((k === 1 || k === 2) && ds === 0), k === 3 || ((k === 1 || k === 2) && ds === 1)], 'Chicago: none, dealer\u2019s side, dealer\u2019s side, both');
          assert(st.chicago.below.every((x) => x < 100), 'a game is won at 100');
          if (k === 0) assert.deepStrictEqual(st.chicago.below, [0, 0], 'each set of four starts with no part scores');
          assert.strictEqual(st.chicago.no, Math.floor((st.dealNo - 1) / 4) + 1);
        }
        if (st.board && st.phase === 'auction' && !st.auction.length) assert.deepStrictEqual(st.vul, bridge.boardVul(st.board));
        if (st.rubber && st.phase === 'auction' && !st.auction.length) {
          const R = st.rubber;
          assert.deepStrictEqual(st.vul, R.games.map((x) => x > 0), 'rubber: a side with a game is vulnerable');
          assert(R.games.every((x) => x < 2) && R.below.every((x) => x < 100), 'a game is won at 100 below the line');
          assert.strictEqual(st.dealt.length, 4);
        }
        if ((st.phase === 'handOver' || st.phase === 'gameOver') && seen !== st.dealNo) {
          seen = st.dealNo; deals++;
          if (style === 'contract') {
            assert.deepStrictEqual(st.scores, st.history.reduce((t, e) => [t[0] + e.score[0], t[1] + e.score[1]], [0, 0]), 'the score sheet adds up to the scores');
            assert.strictEqual(st.history[st.history.length - 1].no, st.dealNo);
          }
          if (st.chicago && st.result.game != null) chicagoGames++;
          if (st.chicago && st.result.partBonus) { partBonuses++; assert.strictEqual((st.dealNo - 1) % 4, 3); }
          if (st.rubber && !st.result.passedOut) {
            const r = st.result, R = st.rubber, c = st.contract;
            sum[0] += r.got[0]; sum[1] += r.got[1];
            assert.deepStrictEqual(st.scores, sum, 'scores add up, deal by deal');
            assert(r.got[r.team] >= r.points, 'the side that scores gets the points');
            if (r.game != null) { games2++; assert.deepStrictEqual(R.below, [0, 0], 'a game wipes the part scores'); }
            if (r.rubberWon != null) { rubbers++; assert.strictEqual(R.games[r.rubberWon], 2); assert.strictEqual(r.bonus, R.games[1 - r.rubberWon] ? 500 : 700); }
            if (r.honours) {
              honoured++;
              const hand = st.dealt[r.honours.seat];
              const k = c.strain === 'N' ? hand.filter((x) => x[0] === 'A').length : hand.filter((x) => x[1] === c.strain && 'AKQJT'.includes(x[0])).length;
              assert(c.strain === 'N' ? k === 4 && r.honours.points === 150 : k >= 4 && r.honours.points === (k === 5 ? 150 : 100), 'honours as dealt');
            }
          }
          if (st.phase === 'gameOver' && st.rubber) assert.strictEqual(st.rubbersDone, 2, 'the game ends with the rubbers played');
          if (st.result.passedOut) { passedOut++; return; }
          played++; levels += st.contract.level; if (st.contract.doubled) doubled++;
          strains[st.contract.strain] = (strains[st.contract.strain] || 0) + 1;
          if (style === 'contract') {
            assert.strictEqual(st.tricks.reduce((a, b) => a + b, 0), 13);
            if (st.result.diff >= 0) made++;
          } else if (st.result.made) made++;
          if (seats === 3) {
            if (st.result.alone) alone++;
            assert.deepStrictEqual(bridge.view(st, -1).spareHand, st.spare, 'the face-down hand is shown when the deal is over');
            assert.strictEqual(st.result.winners.length, st.result.made ? (st.result.alone ? 1 : 2) : (st.result.alone ? 2 : 1));
          }
        }
      });
      bridge.view(s, 0); bridge.view(s, -1);
    }
    console.log(`bridge   ok  ${style}${cfg.scoring && cfg.scoring !== 'chicago' ? ` (${{ rubber: 'rubber', four: 'Chicago', duplicate: 'duplicate by board' }[cfg.scoring]} scoring)` : ''}${seats === 3 ? ' (3 players)' : ''}${cfg.wash ? ' (weak hands dealt again)' : ''}: ${deals} deals, ${passedOut} passed out, avg level ${(levels / played).toFixed(2)}, ` +
      `${Math.round((100 * made) / played)}% made, ${doubled} doubled, strains ${JSON.stringify(strains)}` +
      (seats === 3 ? `, bidder alone in ${Math.round((100 * alone) / played)}%` : ''));
  }
  assert(weakPlayed > 0, 'played as dealt: weak hands do come up and are bid on');
  assert(rubbers >= GAMES * 2 && games2 > rubbers && honoured > 10, `rubbers played through: ${rubbers} rubbers, ${games2} games, ${honoured} with honours`);
  console.log(`bridge   ok  rubber scoring: ${rubbers} rubbers, ${games2} games, honours ${honoured} times`);
  assert(chicagoGames > GAMES && partBonuses > GAMES / 4, `Chicago played through: ${chicagoGames} games, ${partBonuses} fourth-deal part scores`);
  console.log(`bridge   ok  Chicago scoring: ${chicagoGames} games, ${partBonuses} part scores on a fourth deal`);
  assert(secrets > 100, 'the secrecy of the partner was looked at in many deals: ' + secrets);
}

// Bridge house rules of 7 December 2026. Singapore: calling your own card to play alone, and trumps
// led at any time; Minibridge, with no auction. Each missing (a game saved before) plays as before.
{
  const B = bridge, N = B.normalise;
  assert.deepStrictEqual([N({}).self, N({}).trumps, N({}).mini, N({}).style], [false, 'broken', false, 'contract'], 'the defaults are as they were');
  assert.deepStrictEqual([N({ style: 'singapore', self: true, trumps: 'any' }).self, N({ style: 'singapore', trumps: 'any' }).trumps], [true, 'any']);
  assert.deepStrictEqual([N({ self: true, trumps: 'any' }).self, N({ self: true, trumps: 'any' }).trumps], [false, 'broken'], 'Singapore only');
  assert.deepStrictEqual([N({ style: 'mini', scoring: 'rubber' }).style, N({ style: 'mini' }).mini, N({ style: 'mini', scoring: 'rubber' }).scoring], ['mini', true, 'chicago'], 'Minibridge keeps its name and is scored deal by deal');
  // A Singapore deal at the opening lead, set by hand: South (0) bid 2♠.
  const sing = (opts) => {
    const s = B.create(Object.assign({ style: 'singapore', deals: 4 }, opts), names(4), C.seeded(4));
    s.hands = [['AS', 'KS', 'QS', 'JS', 'TS', '9S', 'AH', 'KH', 'QH', 'AD', 'KD', 'AC', 'KC'], ['8S', '7S', 'JH', 'TH', '9H', 'QD', 'JD', 'TD', 'QC', 'JC', 'TC', '9C', '8C'], ['6S', '5S', '8H', '7H', '6H', '9D', '8D', '7D', '6D', '7C', '6C', '5C', '4C'], ['4S', '3S', '2S', '5H', '4H', '3H', '2H', '5D', '4D', '3D', '2D', '3C', '2C']];
    s.phase = 'partner'; s.auction = [{ seat: 0, call: '2S' }, { seat: 1, call: 'P' }, { seat: 2, call: 'P' }, { seat: 3, call: 'P' }];
    s.contract = { level: 2, strain: 'S', doubled: 0 }; s.trump = 'S'; s.declarer = 0; s.turn = 0;
    return s;
  };
  // Calling your own card: not allowed unless the table says.
  let s = sing({});
  assert.throws(() => B.act(s, 0, { type: 'partner', card: 'AS' }), /do not hold/i, 'not allowed: a card you do not hold');
  s = sing({ self: true });
  assert.deepStrictEqual(B.bot(s, 0), { type: 'partner', card: 'AS' }, 'the computer, with tricks enough on its own, calls its own Ace');
  B.act(s, 0, { type: 'partner', card: 'AS' });
  assert(s.partner === null && s.selfCall, 'alone');
  assert.strictEqual(B.view(s, 0).alone, true, 'the bidder knows');
  assert.deepStrictEqual([1, 2, 3].map((i) => B.view(s, i).alone), [false, false, false], 'nobody else does');
  B.advance(s); // the called card has been shown: West leads
  for (let guard = 0; s.phase === 'play' && !s.partnerRevealed; guard++) {
    assert(guard < 60);
    if (s.auto) { B.advance(s); continue; }
    B.act(s, s.turn, s.turn === 0 && s.hands[0].includes('AS') && B.legalPlays(s).includes('AS') ? { type: 'play', card: 'AS' } : B.bot(s, s.turn));
  }
  assert(s.log.includes('Ann Called Their Own Card: They Play Alone') && B.view(s, 2).alone, 'told to everyone when it is played');
  for (let guard = 0; s.phase === 'play'; guard++) { assert(guard < 80); if (s.auto) { B.advance(s); continue; } B.act(s, s.turn, B.bot(s, s.turn)); }
  assert(s.result.alone && s.result.self && s.log.includes('The A♠ Was Ann’s Own Card'), 'scored as alone');
  assert.deepStrictEqual(s.result.winners, s.result.made ? [0] : [1, 2, 3]);
  // A weak bidder still calls a partner.
  s = sing({ self: true });
  s.hands[0] = ['AS', 'KS', '7H', '6H', '5H', '4H', '3H', '9C', '8C', '7C', '6C', '5C', '4C'];
  assert(!s.hands[0].includes(B.bot(s, 0).card), 'a weak hand calls a partner');
  // Leading trumps: once broken unless the table says; any time where it does; a game saved before: once broken.
  const lead = (opts, strip) => {
    const t = sing(opts); B.act(t, 0, { type: 'partner', card: 'QD' }); B.advance(t);
    t.turn = 2; if (strip) delete t.opts.trumps;
    return B.legalPlays(t).some((c) => c[1] === 'S');
  };
  assert.deepStrictEqual([lead({}), lead({ trumps: 'any' }), lead({ trumps: 'any' }, true)], [false, true, false]);
  // Stopping a hand early (10 December 2026). While the partner is a secret the hand is not stopped on
  // the strength of who it is; a table can choose the old way, and a game saved before plays that way.
  assert.deepStrictEqual([N({ style: 'singapore' }).finish, N({ style: 'singapore', finish: 'settled' }).finish, N({ finish: 'settled' }).finish], ['known', 'settled', 'known'], 'Singapore only');
  const stop = (opts, tricks, winner, shown, strip) => { // 2♠ needs 8; West (1) holds the called Q♦. Null: played on.
    const t = sing(opts); B.act(t, 0, { type: 'partner', card: 'QD' }); B.advance(t);
    t.tricks = tricks.slice(); t.trick = [0, 1, 2, 3].map((seat) => ({ seat, card: t.hands[seat].pop() })); t.trickWinner = winner; t.partnerRevealed = !!shown;
    if (strip) delete t.opts.finish;
    B.advance(t);
    return t.phase === 'play' ? null : t.result.made;
  };
  assert.deepStrictEqual([stop({}, [4, 3, 0, 0], 1), stop({}, [4, 3, 0, 0], 1, true), stop({ finish: 'settled' }, [4, 3, 0, 0], 1), stop({}, [4, 3, 0, 0], 1, false, true)], [null, true, true, true], 'made with the partner\u2019s tricks: played on while the partner is a secret');
  assert.strictEqual(stop({}, [7, 0, 0, 0], 0), true, 'made with the bidder\u2019s own tricks: over, whoever the partner is');
  assert.deepStrictEqual([stop({}, [1, 0, 3, 2], 2), stop({}, [1, 0, 3, 2], 2, true), stop({ finish: 'settled' }, [1, 0, 3, 2], 2)], [null, false, false], 'defeated only if North or East is not the partner: played on');
  assert.strictEqual(stop({}, [0, 3, 3, 3], 1), false, 'defeated whoever the partner is: over');
  // Minibridge: points announced, the side with more declares, dummy down, declarer chooses.
  let mini = 0, made = 0, redeals = 0, firstSaid = 0;
  const levels = { 1: 0, game: 0, slam: 0 };
  const scored = (m) => {
    const r = m.result, c = m.contract;
    assert.deepStrictEqual(m.vul, [false, false], 'nobody vulnerable');
    assert.strictEqual(r.score, B.contractScore(c.level, c.strain, 0, false, r.tricks), 'scored deal by deal');
    if (r.diff >= 0) made++;
  };
  for (let seed = 1; seed <= 60; seed++) {
    const m = B.create({ style: 'mini', deals: 4 }, names(4), C.seeded(seed));
    for (let guard = 0; m.phase !== 'gameOver'; guard++) {
      assert(guard < 4000);
      if (m.phase === 'handOver') { scored(m); B.next(m); continue; }
      if (m.auto) { B.advance(m); continue; }
      if (m.phase === 'contract') {
        mini++;
        const p = m.points, side = [p[0] + p[2], p[1] + p[3]], t = m.declarer % 2;
        assert.deepStrictEqual(p, m.hands.map(B.hcp), 'everyone\u2019s points');
        assert(side[t] > side[1 - t], 'the side with more points declares');
        assert(p[m.declarer] >= p[m.dummy], 'its stronger player');
        if (p[m.declarer] === p[m.dummy]) { firstSaid++; assert(((m.declarer - m.dealer + 4) % 4) < ((m.dummy - m.dealer + 4) % 4), 'level: the first to say'); }
        assert(m.auction.length === 0 && m.contract === null && B.pending(m)[0] === m.declarer);
        for (let i = 0; i < 4; i++) assert.deepStrictEqual(B.view(m, i).dummyHand, m.hands[m.dummy], 'dummy face up for everyone before the contract');
        assert.throws(() => B.act(m, m.dummy, { type: 'contract', call: '3N' }), /Only the declarer/i);
        assert.throws(() => B.act(m, m.declarer, { type: 'contract', call: '8N' }), /Choose a contract/i);
        const call = B.bot(m, m.declarer).call;
        assert(B.isBid(call));
        const lv = Number(call[0]);
        if (lv === 1) levels[1]++; else if (lv >= 6) levels.slam++; else { assert.strictEqual(lv, B.GAME[call[1]], 'a game is 3NT, 4 of a major or 5 of a minor'); levels.game++; }
        assert.strictEqual(B.say(m, m.declarer, { type: 'contract', call }), 'Chose ' + B.callText(call));
        B.act(m, m.declarer, { type: 'contract', call });
        assert(m.phase === 'play' && m.turn === (m.declarer + 1) % 4 && m.contract.level === lv, 'the player on declarer\u2019s left leads');
        continue;
      }
      const p = B.pending(m)[0];
      B.act(m, p, B.bot(m, p));
    }
    scored(m);
    redeals += m.log.filter((l) => l === '20 Points Each: Dealing Again').length;
  }
  assert(mini >= 200 && made / mini > 0.6 && levels[1] && levels.game, `Minibridge: ${mini} deals, ${made} made`);
  assert(redeals >= 1, '20 points each comes up and is dealt again: ' + redeals);
  // A game saved before: not Minibridge.
  const old = B.create({ deals: 4 }, names(4), C.seeded(2));
  delete old.opts.mini; assert.strictEqual(old.phase, 'auction');
  console.log(`bridge   ok  Singapore: calling your own card to play alone (secret until played), trumps led at any time; Minibridge: ${mini} deals with no auction (${made} made; ${levels[1]} part scores, ${levels.game} games, ${levels.slam} slams; ${redeals} dealt again at 20 each, ${firstSaid} declarers level with dummy)`);
}

// ---------- claims (Hearts and Bridge) ----------
// A claim is offered only when it cannot fail. Each one offered is played out many times, the
// claimer leading drawn trumps first and then from the top of a suit, everyone else playing anything
// they may: the claimer must take every trick. Then the claim itself: it ends the deal and scores it.
{
  const clone = (s) => Object.assign(JSON.parse(JSON.stringify(Object.assign({}, s, { rng: null }))), { rng: Math.random });
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function playOut(G, s0, side) {
    const s = clone(s0);
    while (s.phase === 'play') {
      if (s.turn == null) { G.advance(s); if (s.phase === 'play' && s.turn != null && s.turn !== side) return false; continue; }
      const hand = s.hands[s.turn];
      let card;
      if (s.turn === side) {
        // Trumps are drawn while anyone else still holds one (the face-down hand of three-handed
        // Singapore may keep some, but nobody can play them).
        const t = s.trump;
        const out = t && hand.some((c) => c[1] !== t) && s.hands.some((h, i) => i !== side && h.some((c) => c[1] === t));
        let legal = s.game === 'hearts' ? G.view(s, side).legal
          : hand.filter((c) => !(s.style === 'singapore' && t && !s.trumpBroken && c[1] === t)).concat(hand.every((c) => c[1] === t) ? hand : []);
        if (out) legal = legal.filter((c) => c[1] === t);
        const su = pick(legal)[1];
        card = C.highest(legal.filter((c) => c[1] === su));
      } else {
        const follow = hand.filter((c) => c[1] === s.trick[0].card[1]);
        card = pick(follow.length ? follow : hand);
      }
      G.act(s, G.pending(s)[0], { type: 'play', card });
    }
    return true;
  }
  const tables = [['hearts', hearts, {}], ['hearts', hearts, { players: 3 }], ['bridge', bridge, {}], ['bridge', bridge, { style: 'singapore' }], ['bridge', bridge, { style: 'singapore', players: 3 }]];
  for (const [id, G, opts] of tables) {
    let offered = 0, claimed = 0;
    for (let g = 0; g < Math.max(400, GAMES * 6); g++) {
      const n = opts.players || 4;
      const s = G.create(Object.assign({ deals: 1, target: 30 }, opts), Array.from({ length: n }, (_, i) => 'P' + i));
      for (let steps = 0; s.phase !== 'gameOver' && s.phase !== 'handOver' && steps < 3000; steps++) {
        if (s.auto || !G.pending(s).length) { G.advance(s); continue; }
        const seat = G.pending(s)[0], v = G.view(s, seat);
        for (let i = 0; i < n; i++) if (i !== seat) assert(!G.view(s, i).mayClaim, `${id}: only the player on lead may claim`);
        if (v.mayClaim) {
          offered++;
          for (let k = 0; k < 25; k++) assert(playOut(G, s, s.turn), `${id} ${JSON.stringify(opts)}: a claim offered could have failed`);
          if (g % 2) {
            const who = s.turn, before = s.game === 'hearts' ? s.taken[who].length : s.tricks[who], left = s.hands[who].length;
            G.act(s, seat, { type: 'claim' });
            assert(s.claim && s.claim.tricks === left && s.claim.hand.length === left, 'the claim shows the hand it was made with');
            assert(s.hands.every((h) => !h.length), 'a claim ends the play');
            if (s.game === 'hearts') assert.strictEqual(s.taken[who].length, before + left * n);
            else assert.strictEqual(s.tricks[who], before + left);
            assert(s.phase === 'handOver' || s.phase === 'gameOver', 'and the deal is scored');
            claimed++;
            break;
          }
        } else if (s.phase === 'play' && s.turn != null) {
          assert.throws(() => G.act(clone(s), seat, { type: 'claim' }), /claim/i);
        }
        G.act(s, seat, G.bot(s, seat));
      }
    }
    assert(offered > 4 && claimed > 1, `${id}: claims came up (${offered} offered, ${claimed} made)`);
    console.log(`claim    ok  ${id}${opts.style ? ' ' + opts.style : ''}${opts.players ? ` (${opts.players} players)` : ''}: ${offered} offered, every one sure; ${claimed} made`);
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
          assert.strictEqual(s.phase, 'count', 'the cards land, then the count: 3, 2, 1, Go');
          assert.strictEqual(s.auto, pickup.COUNT_MS);
          assert.throws(() => pickup.act(s, 0, { type: 'grab', card: s.cards[0].card }), /Wait for Go/i);
          assert.strictEqual(s.t0, null, 'the clock waits for Go');
          pickup.advance(s);
          assert(s.phase === 'play' && s.t0 > 0);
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
        // (Alone it is one throw against the clock, whatever Length says: its time is the result.)
        const played = players === 1 ? 1 : rounds;
        assert.strictEqual(s.opts.rounds, played, 'alone: one throw');
        assert.strictEqual(s.roundNo, played);
        assert.strictEqual(s.scores.reduce((a, b) => a + b, 0), played * pickup.total(s.opts));
        assert(s.winners.length >= 1 && s.winners.every((i) => s.scores[i] === Math.max(...s.scores)));
      }
    }
  }
  console.log(`pickup   ok  ${throws} throws`);

  // Alone, Length is not offered and is one throw, so the time kept is the whole game's (8 Dec 2026);
  // a game of several throws is won in all their times together, not the last throw's.
  {
    const realNow = Date.now;
    let t = 1000;
    Date.now = () => t;
    try {
      const solo = pickup.create({ players: 1, rounds: 3 }, ['Me'], C.seeded(1));
      pickup.advance(solo); pickup.advance(solo);
      while (solo.phase === 'play') { t += 100; pickup.act(solo, 0, pickup.bot(solo, 0)); }
      assert.deepStrictEqual([solo.phase, solo.ms, pickup.view(solo, 0).allMs], ['gameOver', 5200, 5200], 'alone: one throw, and its time is the result');
      const s = pickup.create({ players: 2, rounds: 3 }, names(2), C.seeded(2));
      const times = [];
      while (s.phase !== 'gameOver') {
        if (s.phase === 'handOver') { pickup.next(s); continue; }
        pickup.advance(s); pickup.advance(s);
        const start = t, step = 100 * (times.length + 1);
        let k = 0;
        while (s.phase === 'play') { t += step; pickup.act(s, k++ % 2, pickup.bot(s, k % 2)); }
        times.push(t - start);
      }
      assert.deepStrictEqual([s.ms, pickup.view(s, 0).allMs], [times[2], times[0] + times[1] + times[2]], 'every throw counted in the time the game was won in');
    } finally { Date.now = realNow; }
  }

  // The Daily Flutter: alone; the same layout for everyone on the day, different from the Scatter's;
  // spread so every card shows, falling Kings first so the low cards lie on top; and picked up with
  // each suit in order, Ace to King, all four suits at once, nothing else taken.
  {
    assert.strictEqual(pickup.normalise({ flutter: true, players: 3 }).flutter, false, 'alone only');
    const opts = { players: 1, daily: true, flutter: true, day: '2026-12-07' };
    const a = pickup.create(opts, ['A'], C.seeded(1)), b = pickup.create(opts, ['B'], C.seeded(2));
    const sc = pickup.create({ players: 1, daily: true, day: '2026-12-07' }, ['C'], C.seeded(3));
    const lay = (x) => JSON.stringify(x.cards.map((c) => [c.card, c.x, c.y]));
    assert.strictEqual(lay(a), lay(b), 'the same for everyone');
    assert.notStrictEqual(lay(a), lay(sc), 'not the Scatter');
    assert.strictEqual(new Set(a.cards.map((c) => c.card)).size, 52);
    const rank = (c) => 'A23456789TJQK'.indexOf(c[0]);
    for (let i = 1; i < 52; i++) assert(rank(a.cards[i - 1].card) >= rank(a.cards[i].card), 'Kings fall first, Aces last (on top)');
    assert(a.cards.every((c) => c.x > 4 && c.x < 96 && c.y > 14 && c.y < 90));
    for (let i = 0; i < 52; i++) for (let j = i + 1; j < 52; j++) {
      const p = a.cards[i], q = a.cards[j];
      assert(Math.abs(p.x - q.x) > 4 || Math.abs(p.y - q.y) > 4, 'no card lies right on top of another');
    }
    assert(pickup.view(a, 0).flutter);
    pickup.advance(a); pickup.advance(a);
    assert.deepStrictEqual(pickup.flutterNext(a, 0).sort(), ['AC', 'AD', 'AH', 'AS']);
    assert.throws(() => pickup.act(a, 0, { type: 'grab', card: '2S' }), /Not That One/i);
    pickup.act(a, 0, { type: 'grab', card: 'AH' });
    assert.deepStrictEqual(pickup.flutterNext(a, 0).sort(), ['2H', 'AC', 'AD', 'AS'], 'every suit open at once');
    assert.throws(() => pickup.act(a, 0, { type: 'grab', card: '3H' }), /Not That One/i, 'but each in order');
    pickup.act(a, 0, { type: 'grab', card: 'AS' });
    pickup.act(a, 0, { type: 'grab', card: '2H' });
    pickup.act(a, 0, { type: 'grab', card: '2S' });
    assert.deepStrictEqual(pickup.flutterNext(a, 0).sort(), ['3H', '3S', 'AC', 'AD'], 'the suits go along together, in any mix');
    assert.throws(() => pickup.act(a, 0, { type: 'grab', card: '2C' }), /Not That One/i, 'no 2 before its Ace');
    for (const r of '3456789TJQK') pickup.act(a, 0, { type: 'grab', card: r + 'H' });
    assert.deepStrictEqual(pickup.flutterNext(a, 0).sort(), ['3S', 'AC', 'AD'], 'a suit done is out of it');
    while (a.phase === 'play') pickup.act(a, 0, pickup.bot(a, 0));
    assert(a.phase === 'gameOver' && a.counts[0] === 52 && a.ms >= 0);
  }

  // Mystery cards: ten land face down, and what they are worth is not told until they are picked up.
  for (const scoring of ['one', 'rank']) {
    const s = pickup.create({ scoring, players: 3, mystery: true }, names(3), C.seeded(7));
    const down = s.cards.filter((c) => c.down), times = scoring === 'rank' ? 7 : 1;
    assert.strictEqual(down.length, 10);
    assert.deepStrictEqual(down.map((c) => c.worth / times).sort((a, b) => a - b), pickup.MYSTERY.slice().sort((a, b) => a - b));
    const table = pickup.view(s, 0).cards;
    assert.strictEqual(table.filter((c) => c.down).length, 10);
    assert(table.every((c) => !('worth' in c)), 'the amount is hidden while the card is on the table');
    pickup.advance(s); pickup.advance(s);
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
    // The day's scatter is one throw, even asked for more by hand (8 Dec 2026): its time is the day's result.
    for (const rounds of [3, 5]) assert.strictEqual(pickup.create({ players: 1, rounds, daily: true }, ['E'], C.seeded(1)).opts.rounds, 1, 'a daily scatter is one throw');
    assert.strictEqual(pickup.normalise({ players: 2, rounds: 5, daily: true }).rounds, 1);
  }
  console.log('pickup   ok  daily scatter: the same for everyone, new each day');
}

// ---------- tripoley ----------
{
  const T = tripoley;
  // The best five cards of a long hand, whichever five they are.
  assert.strictEqual(T.bestFive(['2C', '9D', 'AS', 'KS', 'QS', 'JS', 'TS', '3H', '3D', '3C', '3S']).sc[0], 8);
  assert.strictEqual(T.bestFive(['2C', '2D', '2H', '9S', '9D', 'KC', '7H', '4S', '5D', 'JC']).sc[0], 6);
  let manual = 0, missed = 0, opened = 0, chains = 0, spareWaits = 0, rummyPaid = 0, deals = 0, stopped = 0, shared = 0, blockedDeals = 0, ties = 0, cornerBets = 0, cornerWins = 0, cornerStays = 0, sales = 0, sold = 0, unsold = 0, limitBets = 0, noLimitBets = 0, noLimitAllIn = 0, anyLeads = 0, passes = 0, passedOut = 0, autoPassed = 0, sameSuitLeads = 0, playedStops = 0, openBids = 0, openSold = 0, openUnsold = 0, openFolds = 0, openClosedByFolds = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const n = 3 + (seed % 5), start = n * 200;
    const s = T.create({ players: n, deals: 4, corners: seed % 2 === 0, spare: ['swap', 'auction', 'bid'][(seed >> 1) % 3], betting: ['limit', 'fixed', 'nolimit'][(seed >> 2) % 3], limit: [5, 10, 20][seed % 3],
      hearts: seed % 5 === 1 ? 'held' : undefined, play: seed % 3 === 1 ? 'auto' : undefined, order: seed % 4 === 3 ? 'turns' : undefined, lead: seed % 7 < 3 ? 'any' : undefined, newSuit: seed % 11 < 4 ? 'other' : undefined }, names(n), C.seeded(seed));
    assert.strictEqual(s.opts.newSuit, seed % 11 < 4 ? 'other' : 'any', 'any suit may start the next run, unless set otherwise');
    assert.deepStrictEqual([s.opts.hearts, s.opts.play, s.opts.order], [seed % 5 === 1 ? 'held' : 'rummy', seed % 3 === 1 ? 'auto' : 'manual', seed % 4 === 3 ? 'turns' : 'open'], 'paid in the rummy, played by hand, anyone jumping in, unless set otherwise');
    assert.strictEqual(T.view(s, 0).corners === null, seed % 2 !== 0, 'the corners are only on the table when the setting is on');
    for (let guard = 0; s.phase !== 'gameOver'; guard++) {
      assert(guard < 5000, 'the game ends');
      const onTable = Object.values(s.layout).reduce((a, x) => a + x, 0) + Object.values(s.corners).reduce((a, x) => a + x, 0) + (s.phase === 'bet' ? s.bet.total : 0);
      assert.strictEqual(s.chips.reduce((a, x) => a + x, 0) + onTable, start, 'no chip is made or lost');
      // The corners are bet on before any card is dealt.
      assert.strictEqual(s.hands.reduce((a, h) => a + h.length, 0) + s.spare.length + s.played.length, s.phase === 'corner' ? 0 : 52, 'nor any card');
      if (s.phase === 'corner') assert(s.opts.corners && T.view(s, T.pending(s)[0]).hand.length === 0, 'a corner bet is blind');
      // What a deal won or lost a player is reckoned from their chips before the ante.
      if (s.phase === 'corner' || (s.phase === 'swap' && !s.opts.corners)) s.chips.forEach((x, i) => assert.strictEqual(T.view(s, 0).dealFrom[i] - x - (s.corner && s.corner.amounts ? s.corner.amounts[i] : 0), s.out[i] ? 0 : Math.min(9, T.view(s, 0).dealFrom[i]), 'the deal starts from the chips before the ante (and any corner bet; a player short antes what they have)'));
      // The corners wait for the rummy: nothing is settled while the Aces are still in the hands.
      if (s.corner && s.corner.won && s.phase !== 'rummy' && !s.result) assert.deepStrictEqual(s.corner.won, {}, 'no corner is settled before the rummy');
      // A corner is taken only by a bettor on it who has played its Ace; at the end of the deal every corner bet on is settled.
      if (s.corner && s.corner.won) for (const [su, w] of Object.entries(s.corner.won)) {
        if (w.seat != null) assert(s.corner.bets[w.seat] === su && w.played === 'A' + su && s.played.includes('A' + su), 'a corner goes to a bettor who played its Ace');
        else if (!s.played.includes('A' + su)) assert(s.result, 'an Ace not yet played leaves its corner open until the deal ends');
      }
      if (s.result && s.corner && s.corner.won && !s.corner.counted) {
        s.corner.counted = true;
        for (const su of C.SUITS) {
          const bettors = s.corner.bets.map((b, i) => (b === su ? i : -1)).filter((i) => i >= 0);
          if (!bettors.length) { assert(!s.corner.won[su], 'only a corner bet on this deal is settled'); continue; }
          cornerBets++;
          assert(s.corner.won[su], 'every corner bet on is settled by the end of the deal');
          if (s.corner.won[su].seat != null) cornerWins++; else cornerStays++;
        }
      }
      if (s.phase === 'showdown' && !s.poker.checked) {
        // Tied winners in order from the dealer's left: the first of them starts the rummy.
        s.poker.checked = true;
        const from = (i) => (i - s.dealer - 1 + n) % n;
        for (let k = 1; k < s.poker.winners.length; k++) assert(from(s.poker.winners[k - 1]) < from(s.poker.winners[k]));
        if (s.poker.winners.length > 1) ties++;
      }
      if ((s.phase === 'hearts') && s.sale && !s.sale.counted) {
        s.sale.counted = true;
        if (s.sale.open) { if (s.sale.buyer != null) openSold++; else if (s.sale.unsold) openUnsold++; } else if (s.sale.buyer != null) sold++; else if (s.sale.unsold) unsold++;
      }
      // Paid in the rummy: each stake taken in the rummy goes to the player who has played all its cards.
      if (s.phase === 'hearts') assert(s.opts.hearts === 'held' || !s.claims.length, 'nothing is paid before the rummy');
      for (const c of s.claims) {
        if (s.opts.hearts === 'held' || c.checked) continue;
        c.checked = true; rummyPaid++;
        assert(c.played && c.seats.length === 1 && c.cards.every((x) => s.by[x] === c.seats[0]), 'paid to whoever played its cards');
      }
      if (s.phase === 'handOver') { deals++; if (s.result.blocked) blockedDeals++; T.next(s); continue; }
      // Now and then a player played by hand is too slow, and misses the card or the lead.
      if (T.timed(s) && s.turn != null && guard % 9 === 4) {
        const who = s.turn, held = s.hands[who].length;
        T.timeUp(s);
        assert.strictEqual(s.hands[who].length, held, 'a missed card stays in the hand');
        assert(s.missed && s.missed.seat === who);
        missed++;
        continue;
      }
      if (s.phase === 'bidding') {
        // Bidding in the open: anyone but the dealer and the high bidder, at any moment, with no turn
        // clock; each bid opens a fresh window, and the computer may let one go (no move).
        const pend = T.pending(s);
        assert(s.opts.spare === 'bid' && s.swapped === false && T.open(s) && s.turn === null);
        assert(!pend.includes(s.dealer) && !pend.includes(s.sale.bidder) && pend.every((i) => s.chips[i] > s.sale.high));
        assert.strictEqual(T.view(s, s.dealer).mayBid, null, 'the dealer kept their hand: no bid');
        for (const i of pend) assert.deepStrictEqual(T.view(s, i).mayBid, { min: s.sale.high + 1, max: s.chips[i] });
        assert.strictEqual(T.idleMove(s, pend[0] == null ? (s.dealer + 1) % n : pend[0]), null);
        // One that has not bid and does not want the spare folds; once nobody may bid, it closes at once.
        let bidder = null, m = null;
        for (const i of pend) {
          const x = T.bot(s, i);
          if (!x) continue;
          if (x.type === 'fold') {
            T.act(s, i, x); openFolds++;
            assert(!T.pending(s).includes(i) && s.sale.folded.includes(i));
            if (s.phase !== 'bidding') break;
            continue;
          }
          bidder = i; m = x; break;
        }
        if (s.phase !== 'bidding') { openClosedByFolds++; continue; }
        if (bidder == null) { T.timeUp(s); continue; }
        const id = T.timed(s).id;
        assert(m.type === 'bid' && Number.isInteger(m.amount) && m.amount > s.sale.high && m.amount <= s.chips[bidder]);
        assert.strictEqual(T.say(s, bidder, m), `Bid ${m.amount} for the Spare Hand`);
        T.act(s, bidder, m);
        assert(s.phase !== 'bidding' || (T.timed(s).id !== id && s.sale.bidder === bidder), 'a bid opens a fresh window');
        openBids++;
        continue;
      }
      let seat = T.pending(s)[0];
      if (s.phase === 'rummy' && T.open(s)) {
        // Jumping in, anyone may answer: whoever lacks the card may pass (nobody else is told), and
        // its holder plays it. When everyone has passed it is missed at once.
        const pend = T.pending(s), others = pend.filter((i) => i !== s.turn);
        assert.deepStrictEqual(pend, s.names.map((_, i) => i).filter((i) => !s.passes.includes(i)), 'all who have not passed may answer');
        assert(s.leader === s.turn || s.passes.includes(s.leader), 'whoever played last, without the next card, has passed already');
        if (s.leader !== s.turn) { assert(T.view(s, s.leader).passed && !T.view(s, s.leader).mayPass); autoPassed++; }
        for (const i of others) { assert(T.view(s, i).mayPass && !T.view(s, i).passed); assert.deepStrictEqual(T.bot(s, i), { type: 'pass' }, 'the computer passes on a card it lacks'); }
        if (s.turn != null) assert(!T.view(s, s.turn).mayPass, 'its holder plays it');
        if (s.turn == null && (spareWaits + passedOut) % 2) {
          // A card in the spare hand: everyone passes, and it is missed without waiting.
          for (const i of others) T.act(s, i, { type: 'pass' });
          assert(s.stopped && s.log[s.log.length - 1].startsWith('Everyone Passed on the ') && s.missed.passed);
          passedOut++;
          continue;
        }
        // (Not the last to pass on a card in the spare: a player out of the game has passed already.)
        if (others.length > (s.turn == null ? 1 : 0) && manual % 3 === 0) {
          const p = others[0];
          T.act(s, p, { type: 'pass' });
          assert(T.view(s, p).passed && !T.view(s, p).mayPass && !T.pending(s).includes(p));
          const other = T.view(s, (p + 1) % n);
          assert(!('passes' in other) && other.passed === s.passes.includes((p + 1) % n), 'nobody else is told who passed');
          assert.throws(() => T.act(s, p, { type: 'pass' }), /already passed/i);
          manual++; passes++;
          continue;
        }
        seat = s.turn;
      }
      if (seat == null && T.timed(s)) {
        // Jumping in, a card in the spare hand is asked for like any other, and times out like a miss.
        assert(s.next.spare && s.opts.order === 'open' && s.spare.includes(s.next.card), JSON.stringify([s.next, s.opts.order, s.phase, s.turn, s.spare]));
        assert.strictEqual(T.view(s, 0).wanted, s.next.card);
        T.timeUp(s);
        assert(s.stopped && s.log[s.log.length - 1].startsWith('Nobody Played the '));
        spareWaits++;
        continue;
      }
      if (seat == null) { assert(s.auto > 0, 'something is always due: ' + s.phase);
        if (s.phase === 'rummy') assert(s.opts.play === 'auto' || s.stopped, 'played by hand, a card in sequence waits for its player');
        // Stopped at once only by an ace, or, in turn or played automatically, by a card in the spare hand.
        if (s.phase === 'rummy' && s.stopped && !s.missed) assert(['ace', 'played'].includes(s.stopWhy) || s.opts.order === 'turns' || s.opts.play === 'auto', 'jumping in, the spare hand is never named: ' + s.stopWhy); if (s.stopped) stopped++;
        // A run stopped by a card played in an earlier run says so, naming the card.
        if (s.phase === 'rummy' && s.stopped && s.stopWhy === 'played' && !s.missed) {
          assert.strictEqual(s.log[s.log.length - 1], `The ${C.label(T.view(s, 0).stopCard)} Has Already Been Played: The Run Stops`);
          playedStops++;
        }
        T.advance(s); continue; }
      const v = T.view(s, seat), other = T.view(s, (seat + 1) % n);
      assert.strictEqual(v.hand.length, s.hands[seat].length);
      assert(!('hands' in other) && !('spare' in other && Array.isArray(other.spare)), 'no one sees another hand or the spare');
      if (s.phase === 'rummy') {
        assert(v.leads.length >= 1 && other.leads === null);
        if (v.leading) {
          // Each lead is the lowest card held in its suit (or, where the table allows it, any card of
          // it), and after the first run any suit, or where the table says, any but the one just played.
          const barred = s.opts.newSuit === 'other' ? s.lastSuit : null;
          assert.strictEqual(v.notSuit, barred);
          if (s.opts.lead === 'any') { assert.deepStrictEqual(v.leads.slice().sort(), s.hands[seat].filter((x) => x[1] !== barred).sort()); anyLeads++; }
          else for (const c of v.leads) assert(!s.hands[seat].some((x) => x[1] === c[1] && C.rv(x) < C.rv(c)));
          if (barred) for (const c of v.leads) assert.notStrictEqual(c[1], barred);
          else if (s.lastSuit && v.leads.some((c) => c[1] === s.lastSuit)) sameSuitLeads++;
        } else {
          // Played by hand: the card that comes next in the sequence, and only that card.
          const top = s.pile[s.pile.length - 1].card;
          assert.strictEqual(v.mustPlay, C.RANKS[C.RANKS.indexOf(top[0]) + 1] + top[1]);
          assert.deepStrictEqual(v.leads, [v.mustPlay]);
          manual++;
        }
        assert.strictEqual(!!T.timed(s), s.opts.play === 'manual', 'a card played by hand is timed');
        // Jumping in, only the holder is told the card is theirs; everyone is told which card is wanted.
        if (T.open(s)) { assert(other.turn === null && other.open && other.wanted === v.mustPlay && v.turn === seat); opened++; }
        else assert.strictEqual(other.turn, seat);
        const high = s.hands[seat].find((c) => !v.leads.includes(c));
        if (high) assert.throws(() => T.act(s, seat, { type: 'lead', card: high }));
      }
      if (s.phase === 'bet') assert.throws(() => T.act(s, (seat + 1) % n, { type: 'check' }), 'out of turn');
      if (s.phase === 'auction') {
        assert(seat !== s.dealer && !s.sale.out.includes(seat) && seat !== s.sale.bidder, 'the dealer, those who passed and the high bidder are not asked');
        assert.deepStrictEqual(v.mayBid, { min: s.sale.high + 1, max: s.chips[seat] });
        assert.throws(() => T.act(s, seat, { type: 'bid', amount: s.sale.high }), /Bid more/i);
      }
      if (s.phase === 'swap') assert.strictEqual(v.maySell, s.opts.spare === 'auction' && !s.sale);
      const move = T.bot(s, seat);
      if (move.cards && move.cards.length > 1) chains++;
      if (move.type === 'sell') sales++;
      if (s.phase === 'bet' && move.type === 'raise' && s.opts.betting === 'limit') {
        limitBets++;
        assert(move.amount >= 1 && move.amount <= s.opts.limit);
        assert.throws(() => T.act(JSON.parse(JSON.stringify(Object.assign({}, s, { rng: null }))), seat, { type: 'raise', amount: s.opts.limit + 1 }), /1 to/i);
      }
      if (s.phase === 'bet' && move.type === 'raise' && s.opts.betting === 'nolimit') {
        // No limit: up to the shortest stack still in, and never more.
        const b = s.bet, cap = Math.min(...b.live.map((x, i) => (x ? b.paid[i] + s.chips[i] : Infinity))) - b.current;
        noLimitBets++;
        assert(move.amount >= 1 && move.amount <= cap, `a bet of ${move.amount} within ${cap}`);
        if (move.amount === cap) noLimitAllIn++;
        assert.throws(() => T.act(JSON.parse(JSON.stringify(Object.assign({}, s, { rng: null }))), seat, { type: 'raise', amount: cap + 1 }), /1 to/i);
      }
      assert(typeof T.say(s, seat, move) === 'string');
      T.act(s, seat, move);
    }
    deals++;
    assert(Object.values(s.layout).every((x) => x === 0) && Object.values(s.corners).every((x) => x === 0), 'the layout and the corners are cleared at the end');
    assert.strictEqual(s.chips.reduce((a, x) => a + x, 0), start);
    assert(s.winners.length >= 1 && s.winners.every((i) => s.chips[i] === Math.max(...s.chips)));
    if (s.result.shared) shared++;
  }
  assert(stopped > 100 && shared > 0 && manual > 1000 && missed > 100 && rummyPaid > 100 && opened > 500 && chains > 300 && spareWaits > 100, `${manual} cards played by hand, ${missed} missed, ${rummyPaid} stakes paid in the rummy`);
  assert(sales > 30 && sold > 10 && unsold > 0 && limitBets > 30 && noLimitBets > 30, `spare hand sold ${sold} of ${sales} times (${unsold} unsold), ${limitBets} bets to a limit, ${noLimitBets} with no limit`);
  assert(anyLeads > 50, `${anyLeads} leads where any card may lead`);
  assert(autoPassed > 50, `whoever played last was passed for ${autoPassed} times`);
  assert(sameSuitLeads > 20, `the suit just played could start the next run ${sameSuitLeads} times`);
  assert(passes > 50 && passedOut > 50 && playedStops > 50, `${passes} passes on a card wanted, ${passedOut} cards in the spare passed on by everyone, ${playedStops} runs stopped by a card already played`);
  assert(openBids > 20 && openSold > 10 && openUnsold > 10, `open bidding: ${openBids} bids, sold ${openSold} times, ${openUnsold} with no bid`);
  assert(openFolds > 20, `open bidding: ${openFolds} folds`);

  // Selling the spare: bids go round from the dealer's left; a pass is final; the buyer pays the dealer.
  {
    const s = T.create({ players: 4, deals: 4, spare: 'auction' }, names(4), C.seeded(21));
    const d = s.dealer, at = (k) => (d + k) % 4;
    assert.throws(() => T.act(s, at(1), { type: 'sell' }), /Only the dealer/i);
    assert.strictEqual(T.say(s, d, { type: 'sell' }), 'Put the Spare Hand Up for Sale');
    T.act(s, d, { type: 'sell' });
    assert.strictEqual(s.phase, 'auction'); assert.deepStrictEqual(T.pending(s), [at(1)]);
    assert.deepStrictEqual(T.idleMove(s, at(1)), { type: 'pass' });
    T.act(s, at(1), { type: 'bid', amount: 3 });
    assert.throws(() => T.act(s, at(2), { type: 'bid', amount: 3 }), /Bid more than 3/i);
    assert.throws(() => T.act(s, at(2), { type: 'bid', amount: 9999 }), /that many chips/i);
    T.act(s, at(2), { type: 'pass' });
    T.act(s, at(3), { type: 'bid', amount: 5 });
    assert.deepStrictEqual(T.pending(s), [at(1)], 'round again to the first bidder, skipping the one who passed');
    const spare = s.spare.slice(), old = s.hands[at(3)].slice(), before = s.chips.slice();
    T.act(s, at(1), { type: 'pass' });
    assert.strictEqual(s.phase, 'hearts', 'everyone else has passed: sold');
    assert.deepStrictEqual(s.hands[at(3)], spare); assert.deepStrictEqual(s.spare, old);
    assert.strictEqual(s.chips[at(3)] - before[at(3)] + (s.claims.filter((c) => c.seats.includes(at(3))).reduce((t, c) => t + c.amount, 0)), -5);
    assert.strictEqual(s.chips[d] - before[d] - s.claims.filter((c) => c.seats.includes(d)).reduce((t, c) => t + c.amount, 0), 5, 'the dealer is paid');
    assert.strictEqual(T.view(s, 0).sale.buyer, at(3));
    assert.throws(() => T.act(s, d, { type: 'sell' }));
  }
  {
    const s = T.create({ players: 3, deals: 4, spare: 'auction' }, names(3), C.seeded(22));
    const d = s.dealer;
    T.act(s, d, { type: 'sell' });
    T.act(s, (d + 1) % 3, { type: 'pass' }); T.act(s, (d + 2) % 3, { type: 'pass' });
    assert.strictEqual(s.phase, 'swap', 'nobody bid: back to the dealer');
    assert(s.sale.unsold && !T.view(s, d).maySell, 'who may keep or swap, but not sell again');
    assert.throws(() => T.act(s, d, { type: 'sell' }), /cannot be sold/i);
    T.act(s, d, { type: 'swap', take: true });
    assert.strictEqual(s.phase, 'hearts');
    assert.throws(() => T.act(T.create({ players: 3, deals: 4 }, names(3), C.seeded(22)), 0, { type: 'sell' }), 'not unless the table plays it');
  }
  {
    // A game saved when the dealer could sell the spare (bids in turn) plays on that way; the open
    // bidding is 'bid'; anything else is a plain swap.
    assert.deepStrictEqual(['auction', 'bid', 'sell', undefined].map((x) => T.normalise({ spare: x }).spare), ['auction', 'bid', 'swap', 'swap']);
    const s = T.create({ players: 4, deals: 4, spare: 'auction' }, names(4), C.seeded(21));
    const back = Object.assign(JSON.parse(JSON.stringify(Object.assign({}, s, { rng: null }))), { rng: Math.random });
    T.act(back, back.dealer, { type: 'sell' });
    assert.strictEqual(back.phase, 'auction', 'sold in turn, as it was');
    assert.deepStrictEqual(T.pending(back), [(back.dealer + 1) % 4]);
    assert.strictEqual(T.timed(back), null, 'with no window');
  }
  {
    // Bidding in the open: the dealer keeps their hand, and the others bid for the spare, unseen,
    // at any moment and in any order. Each bid opens a fresh fifteen seconds; when they run out the
    // highest bidder pays the dealer and swaps for the spare.
    const s = T.create({ players: 4, deals: 4, spare: 'bid' }, names(4), C.seeded(24));
    const d = s.dealer, at = (k) => (d + k) % 4;
    assert.strictEqual(T.view(s, d).maySell, false, 'nothing to sell: the dealer keeps or swaps');
    assert.throws(() => T.act(s, d, { type: 'sell' }), /cannot be sold/i);
    T.act(s, d, { type: 'swap', take: false });
    assert.strictEqual(s.phase, 'bidding');
    assert(T.open(s) && s.turn === null && T.view(s, at(1)).open === false, 'anyone may bid: no turn, so no turn clock');
    assert.deepStrictEqual(T.pending(s).sort(), [at(1), at(2), at(3)].sort(), 'everyone but the dealer');
    const w0 = T.timed(s);
    assert.strictEqual(w0.ms, 15000);
    assert.deepStrictEqual(T.view(s, at(2)).mayBid, { min: 1, max: s.chips[at(2)] });
    assert.strictEqual(T.view(s, d).mayBid, null);
    assert.throws(() => T.act(s, d, { type: 'bid', amount: 2 }), /dealer/i);
    assert.throws(() => T.act(s, at(2), { type: 'pass' }), /Bid/i);
    assert.throws(() => T.act(s, at(2), { type: 'bid', amount: 0 }), /Bid more than 0/i);
    T.act(s, at(2), { type: 'bid', amount: 2 });
    const w1 = T.timed(s);
    assert(w1.id !== w0.id && w1.ms === 15000, 'a bid opens a fresh window');
    assert(!T.pending(s).includes(at(2)) && T.view(s, at(2)).mayBid === null, 'the high bidder does not bid against themself');
    assert.throws(() => T.act(s, at(2), { type: 'bid', amount: 5 }), /already the highest/i);
    assert.throws(() => T.act(s, at(3), { type: 'bid', amount: 2 }), /Bid more than 2/i);
    assert.throws(() => T.act(s, at(3), { type: 'bid', amount: 9999 }), /that many chips/i);
    assert.throws(() => T.act(s, at(3), { type: 'bid', amount: 2.5 }), /Bid more/i);
    T.act(s, at(3), { type: 'bid', amount: 4 });
    T.act(s, at(1), { type: 'bid', amount: 6 });
    T.act(s, at(3), { type: 'bid', amount: 7 });
    assert.strictEqual(new Set([w0.id, w1.id, T.timed(s).id]).size, 3);
    assert.strictEqual(s.log[s.log.length - 1], `${s.names[at(3)]} Bids 7 Chips for the Spare Hand`);
    assert.deepStrictEqual(T.view(s, at(2)).mayBid, { min: 8, max: s.chips[at(2)] });
    assert.strictEqual(T.bot(s, d), null, 'the dealer bids nothing'); assert.strictEqual(T.bot(s, at(3)), null, 'nor the high bidder');
    const spare = s.spare.slice(), old = s.hands[at(3)].slice(), before = s.chips.slice();
    T.timeUp(s);
    assert.strictEqual(s.phase, 'hearts', 'time ran out: sold to the highest bid');
    assert.deepStrictEqual(s.hands[at(3)], spare); assert.deepStrictEqual(s.spare, old);
    assert.strictEqual(s.chips[at(3)] - before[at(3)], -7); assert.strictEqual(s.chips[d] - before[d], 7, 'the dealer is paid');
    assert.strictEqual(s.chips[at(1)], before[at(1)], 'an outbid bid costs nothing');
    assert.strictEqual(s.log[s.log.length - 2], `${s.names[at(3)]} Buys the Spare Hand for 7 Chips, Paid to ${s.names[d]}`);
    assert.strictEqual(T.view(s, 0).sale.buyer, at(3)); assert.strictEqual(s.swapped, false);
    assert.strictEqual(T.timed(s), null); assert.deepStrictEqual(T.pending(s), []);
  }
  {
    // Nobody bids in the fifteen seconds: nobody buys it. A swap has no bidding; nor does a keep when
    // nobody else has a chip to bid.
    const s = T.create({ players: 3, deals: 4, spare: 'bid' }, names(3), C.seeded(25));
    const hands = JSON.stringify(s.hands), spare = s.spare.slice(), chips = s.chips.slice();
    T.act(s, s.dealer, { type: 'swap', take: false });
    T.timeUp(s);
    assert.strictEqual(s.phase, 'hearts');
    assert(s.sale.unsold && s.sale.buyer === null);
    assert.strictEqual(JSON.stringify(s.hands), hands); assert.deepStrictEqual(s.spare, spare); assert.deepStrictEqual(s.chips, chips);
    assert.strictEqual(s.log[s.log.length - 2], 'Nobody Bid for the Spare Hand: It Stays Face Down');
    const t = T.create({ players: 3, deals: 4, spare: 'bid' }, names(3), C.seeded(26));
    T.act(t, t.dealer, { type: 'swap', take: true });
    assert(t.phase === 'hearts' && !t.sale, 'swapped: no bidding');
    const u = T.create({ players: 3, deals: 4, spare: 'bid' }, names(3), C.seeded(27));
    u.chips = u.chips.map((x, i) => (i === u.dealer ? x : 0));
    T.act(u, u.dealer, { type: 'swap', take: false });
    assert.strictEqual(u.phase, 'hearts', 'nobody can bid: play goes on');
  }
  {
    // Folding: a player not wanting the spare folds and is out of this bidding. When nobody is left
    // who may bid, it closes at once: sold to the high bid, or, with none, the spare stays face down.
    const s = T.create({ players: 4, deals: 4, spare: 'bid' }, names(4), C.seeded(29));
    const d = s.dealer, at = (k) => (d + k) % 4;
    T.act(s, d, { type: 'swap', take: false });
    assert.throws(() => T.act(s, d, { type: 'fold' }), /dealer/i);
    T.act(s, at(1), { type: 'bid', amount: 3 });
    assert.throws(() => T.act(s, at(1), { type: 'fold' }), /already the highest/i);
    const id = T.timed(s).id;
    T.act(s, at(2), { type: 'fold' });
    assert.strictEqual(s.log[s.log.length - 1], `${s.names[at(2)]} Folds`);
    assert.strictEqual(T.say(s, at(2), { type: 'fold' }), 'Folded on the Spare Hand');
    assert(!T.pending(s).includes(at(2)) && T.view(s, at(2)).mayBid === null, 'folded: no more bids');
    assert.throws(() => T.act(s, at(2), { type: 'bid', amount: 5 }), /folded/i);
    assert.strictEqual(T.timed(s).id, id, 'a fold does not start the time again');
    const before = s.chips.slice();
    T.act(s, at(3), { type: 'fold' });
    assert.strictEqual(s.phase, 'hearts', 'nobody left to bid: sold at once');
    assert.strictEqual(s.sale.buyer, at(1)); assert.strictEqual(s.chips[at(1)] - before[at(1)], -3);
    // Everyone folds with no bid: nobody buys it.
    const t = T.create({ players: 3, deals: 4, spare: 'bid' }, names(3), C.seeded(30));
    const chips = t.chips.slice(), spare = t.spare.slice();
    T.act(t, t.dealer, { type: 'swap', take: false });
    T.act(t, (t.dealer + 1) % 3, { type: 'fold' });
    assert.strictEqual(t.phase, 'bidding');
    T.act(t, (t.dealer + 2) % 3, { type: 'fold' });
    assert(t.phase === 'hearts' && t.sale.unsold && t.sale.buyer === null);
    assert.deepStrictEqual(t.chips, chips); assert.deepStrictEqual(t.spare, spare);
    assert.strictEqual(t.log[t.log.length - 2], 'Everyone Folded: The Spare Hand Stays Face Down');
    // A bid that leaves nobody able to go higher closes it at once too.
    const u = T.create({ players: 3, deals: 4, spare: 'bid' }, names(3), C.seeded(31));
    T.act(u, u.dealer, { type: 'swap', take: false });
    const a1 = (u.dealer + 1) % 3, a2 = (u.dealer + 2) % 3;
    u.chips[a2] = 5;
    T.act(u, a1, { type: 'bid', amount: 5 });
    assert.strictEqual(u.phase, 'hearts', 'the other has no more than the high bid'); assert.strictEqual(u.sale.buyer, a1);
    // A game saved before folding (no folded or bid lists) bids and folds as before.
    const o = T.create({ players: 4, deals: 4, spare: 'bid' }, names(4), C.seeded(32));
    T.act(o, o.dealer, { type: 'swap', take: false });
    delete o.sale.folded;
    const back = JSON.parse(JSON.stringify(o));
    assert.strictEqual(T.pending(back).length, 3);
    T.act(back, (back.dealer + 1) % 4, { type: 'fold' });
    T.act(back, (back.dealer + 2) % 4, { type: 'bid', amount: 2 });
    assert.deepStrictEqual(back.sale.folded, [(back.dealer + 1) % 4]);
    assert.deepStrictEqual(T.pending(back), [(back.dealer + 3) % 4]);
  }
  {
    // The computer bids for a spare worth more than its own hand, up to what that difference is
    // worth to it and never more than it has; sometimes it lets a window go.
    const s = T.create({ players: 4, deals: 4, spare: 'bid' }, names(4), C.seeded(28));
    T.act(s, s.dealer, { type: 'swap', take: false });
    for (const id of ['AH', 'KH', 'QH', 'JH', 'TH']) s.layout[id] = 60;
    const seat = (s.dealer + 1) % 4;
    s.hands[seat] = ['2C', '3D', '4S', '6C', '7D', '9S', 'JC', '2D', '5S', '8C', 'TD', '3S', '4C'].slice(0, s.hands[seat].length);
    const moves = Array.from({ length: 200 }, () => T.bot(s, seat));
    const bids = moves.filter(Boolean);
    assert(bids.length > 100 && bids.length < 200, 'bids, mostly: ' + bids.length);
    assert(bids.every((m) => m.type === 'bid' && m.amount >= 1 && m.amount <= 4), 'a step or a small jump above the high bid');
    s.sale.high = 50;
    assert(Array.from({ length: 50 }, () => T.bot(s, seat)).every((m) => m && m.type === 'fold'), 'not past what it is worth: it folds');
    s.sale.high = 2; s.chips[seat] = 2;
    assert(Array.from({ length: 50 }, () => T.bot(s, seat)).every((m) => m && m.type === 'fold'), 'nor past its chips');
  }
  {
    // Bets to a limit: any amount from 1 to the limit, at most two raises.
    const s = T.create({ players: 3, deals: 4, betting: 'limit', limit: 10 }, names(3), C.seeded(23));
    T.act(s, s.dealer, { type: 'swap', take: false }); T.advance(s);
    const a = s.turn, b = (a + 1) % 3, c = (a + 2) % 3;
    assert.throws(() => T.act(s, a, { type: 'raise', amount: 11 }), /1 to 10/i);
    assert.throws(() => T.act(s, a, { type: 'raise', amount: 0 }), /1 to 10/i);
    assert.strictEqual(T.say(s, a, { type: 'raise', amount: 7 }), 'Bet 7');
    T.act(s, a, { type: 'raise', amount: 7 });
    assert.strictEqual(s.bet.current, 7);
    assert.strictEqual(T.say(s, b, { type: 'raise', amount: 10 }), 'Raised to 17');
    T.act(s, b, { type: 'raise', amount: 10 });
    T.act(s, c, { type: 'raise', amount: 1 });
    assert.strictEqual(s.bet.current, 18);
    assert(!T.view(s, a).actions.canRaise, 'two raises at most');
    assert.throws(() => T.act(s, a, { type: 'raise', amount: 1 }), /capped/i);
  }

  // After a stop the lead passes left to someone holding another suit; if nobody does, nobody goes
  // out and each player puts a chip in the Kitty for every card they hold.
  {
    const rig = () => {
      const s = T.create({ players: 3, deals: 4, newSuit: 'other' }, names(3), C.seeded(5));
      for (let guard = 0; s.phase !== 'rummy'; guard++) {
        assert(guard < 500);
        const seat = T.pending(s)[0];
        if (seat == null) T.advance(s); else T.act(s, seat, T.bot(s, seat));
      }
      s.turn = null; s.next = null; s.stopped = true; s.auto = 1000; s.lastSuit = 'S'; s.leader = 0;
      return s;
    };
    let s = rig();
    s.hands = [['2S'], ['3H', '4S'], ['9S']];
    T.advance(s);
    assert(s.phase === 'rummy' && s.next && s.next.seat === 1 && s.next.card === '3H', 'no other suit: the lead passes to the left');
    s = rig();
    s.hands = [['2S', '3S'], ['5S'], ['9S', 'TS']];
    const chips = s.chips.slice(), kitty = s.layout.kitty;
    T.advance(s);
    assert.strictEqual(s.phase, 'handOver');
    assert(s.result.blocked && s.result.winner === null, 'nobody goes out');
    assert.strictEqual(s.layout.kitty, kitty + 5, 'a chip in the Kitty for each card left');
    assert.deepStrictEqual(s.chips, [chips[0] - 2, chips[1] - 1, chips[2] - 2]);
    assert(T.view(s, 0).result.blocked);
    // Any Suit, the default: whoever played last may start the suit just played again.
    const t = rig(); t.opts.newSuit = 'any';
    t.hands = [['2S'], ['3H', '4S'], ['9S']];
    T.advance(t);
    assert(t.phase === 'rummy' && t.next && t.next.seat === 0 && t.next.card === '2S', 'any suit: the suit just played may start the next run');
    // A game saved before the setting keeps to a different suit.
    const u = rig(); delete u.opts.newSuit;
    u.hands = [['2S'], ['3H', '4S'], ['9S']];
    T.advance(u);
    assert(u.next && u.next.seat === 1, 'saved before the setting: a different suit');
  }
  assert(cornerBets > 40 && cornerWins > 5 && cornerStays > 5, `corner bets ${cornerBets}, won ${cornerWins}, left ${cornerStays}`);

  // The corner Aces: bet blind before the deal, everyone at once, a chip on any one corner or none;
  // a bettor who plays that Ace in the rummy takes the corner.
  {
    const s = T.create({ players: 4, deals: 4, corners: true }, names(4), C.seeded(9));
    const d = s.dealer, at = (k) => (d + k) % 4;
    assert.strictEqual(s.phase, 'corner'); assert.deepStrictEqual(T.pending(s), [0, 1, 2, 3], 'everyone is asked at once');
    assert([0, 1, 2, 3].every((i) => T.view(s, i).mayCorner) && !T.view(s, -1).mayCorner);
    assert.deepStrictEqual(T.idleMove(s, at(1)), { type: 'corner', suit: null }, 'a quiet player makes no bet');
    assert.throws(() => T.act(s, at(1), { type: 'swap', take: false }), 'nothing else can be done yet');
    assert.throws(() => T.act(s, at(1), { type: 'corner', suit: 'X' }));
    assert.deepStrictEqual(T.pending(s), [0, 1, 2, 3], 'a corner that is not one is no answer');
    assert.strictEqual(T.view(s, at(1)).hand.length, 0, 'blind: no cards yet');
    s.corners.S = 3; s.chips[0] -= 3; // chips left on the corner by earlier deals
    const before = s.chips.slice();
    assert.strictEqual(T.say(s, at(1), { type: 'corner', suit: 'S' }), 'Put a Chip on the A♠ Corner');
    T.act(s, d, { type: 'corner', suit: 'S' }); // the dealer first: no order
    assert.throws(() => T.act(s, d, { type: 'corner', suit: 'D' }), /already answered/i);
    assert(!T.view(s, d).mayCorner && T.view(s, at(1)).mayCorner);
    T.act(s, at(2), { type: 'corner', suit: 'D' });
    T.act(s, at(3), { type: 'corner', suit: null });
    assert.strictEqual(s.phase, 'corner', 'no card until everyone has answered');
    assert.deepStrictEqual(T.pending(s), [at(1)]);
    // Saved and loaded again (as the server does after a restart), the answers so far hold.
    const again = JSON.parse(JSON.stringify(Object.assign({}, s, { rng: null })));
    assert.deepStrictEqual(T.pending(again), [at(1)]);
    T.act(s, at(1), { type: 'corner', suit: 'S' });
    assert.strictEqual(s.phase, 'swap');
    assert.strictEqual(s.corners.S, 5); assert.strictEqual(s.corners.D, 1);
    assert.strictEqual(s.chips[at(1)], before[at(1)] - 1); assert.strictEqual(s.chips[at(3)], before[at(3)]);
    assert.deepStrictEqual(s.corner.bets.map((b, i) => [i, b]).sort((x, y) => x[0] - y[0]).map((x) => x[1]),
      [0, 1, 2, 3].map((i) => (i === at(1) || i === d ? 'S' : i === at(2) ? 'D' : null)));
    // Dealt the Aces, nothing is paid: the corners wait for the rummy.
    const all = s.hands.flat().concat(s.spare).filter((c) => c !== 'AS' && c !== 'AD');
    const hands = [0, 1, 2, 3].map((i) => all.slice(i * 10, i * 10 + 10));
    s.spare = all.slice(40);
    hands[at(2)].push('AS', 'AD');
    s.hands = hands;
    T.act(s, d, { type: 'swap', take: false });
    assert.deepStrictEqual(s.corner.won, {}); assert.strictEqual(s.corners.S, 5); assert.strictEqual(s.corners.D, 1);
    assert(s.log.includes('The Corners Wait for the Rummy: A Bettor Who Plays Their Ace Takes Its Corner'));
    // In the rummy: the A♠ played by a player who did not bet on it (the D bettor): its chips stay.
    // The A♦ played by its bettor: paid.
    const play = (seat, card) => { s.phase = 'rummy'; s.turn = seat; s.next = { seat, card }; s.pile = s.pile || []; T.act(s, seat, { type: 'play', cards: [card] }); };
    const mid = s.chips.slice();
    play(at(2), 'AS');
    assert.deepStrictEqual(s.corner.won.S, { seat: null, amount: 5 }); assert.strictEqual(s.corners.S, 5);
    assert(s.log.includes(`${s.names[at(2)]} Plays the A♠ Without a Chip on Its Corner: 5 Chips Stay There`));
    play(at(2), 'AD');
    assert.deepStrictEqual(s.corner.won.D, { seat: at(2), amount: 1, played: 'AD' }); assert.strictEqual(s.corners.D, 0);
    assert.strictEqual(s.chips[at(2)] - mid[at(2)], 1);
    assert(s.log.includes(`${s.names[at(2)]} Plays the A♦: Takes the Corner (1 Chip)`));
    assert.strictEqual(T.view(s, at(3)).corner.bets[at(1)], 'S');
  }
  {
    // Corner Bets: Any Amount, the default, up to all a player has; One Chip, one each; a game saved
    // before the setting bets one chip.
    const s = T.create({ players: 4, deals: 4, corners: true }, names(4), C.seeded(9));
    assert.strictEqual(s.opts.cornerBet, 'any');
    assert.strictEqual(T.normalise({ corners: true, cornerBet: 'one' }).cornerBet, 'one');
    const a = 0, b = 1, c = 2, d = 3, start = s.chips.slice();
    assert.deepStrictEqual(T.view(s, a).mayCorner, { min: 1, max: s.chips[a] });
    assert.throws(() => T.act(s, a, { type: 'corner', suit: 'H', amount: s.chips[a] + 1 }), /Bet 1 to/i);
    assert.throws(() => T.act(s, a, { type: 'corner', suit: 'H', amount: 0 }), /Bet 1 to/i);
    assert.throws(() => T.act(s, a, { type: 'corner', suit: 'H', amount: 2.5 }), /Bet 1 to/i);
    assert.deepStrictEqual(T.pending(s), [0, 1, 2, 3], 'a bet refused is no answer');
    assert.strictEqual(T.say(s, a, { type: 'corner', suit: 'H', amount: 7 }), 'Put 7 Chips on the A♥ Corner');
    T.act(s, a, { type: 'corner', suit: 'H', amount: 7 });
    T.act(s, b, { type: 'corner', suit: 'H', amount: s.chips[b] }); // all in on a corner
    T.act(s, c, { type: 'corner', suit: 'C' }); // no amount: one chip
    T.act(s, d, { type: 'corner', suit: null });
    assert.strictEqual(s.corners.H, 7 + start[b]); assert.strictEqual(s.corners.C, 1);
    assert.deepStrictEqual([s.chips[a], s.chips[b], s.chips[c], s.chips[d]], [start[a] - 7, 0, start[c] - 1, start[d]]);
    assert.deepStrictEqual(s.corner.amounts, [7, start[b], 1, 0]);
    assert(s.log.includes(`${s.names[a]} Puts 7 Chips on the A♥ Corner`) && s.log.includes(`${s.names[c]} Puts a Chip on the A♣ Corner`));
    for (const opts of [{ cornerBet: 'one' }, null]) {
      const t = T.create(Object.assign({ players: 4, deals: 4, corners: true }, opts), names(4), C.seeded(9));
      if (!opts) delete t.opts.cornerBet; // saved before the setting
      assert.deepStrictEqual(T.view(t, 0).mayCorner, { min: 1, max: 1 });
      assert.throws(() => T.act(t, 0, { type: 'corner', suit: 'S', amount: 2 }), /one chip/i);
      T.act(t, 0, { type: 'corner', suit: 'S', amount: 1 });
      assert.strictEqual(t.corners.S, 1);
      for (let k = 0; k < 20; k++) { const m = T.bot(t, 1); assert(!m.suit || m.amount === 1, 'the computer bets one chip too'); }
    }
    let many = 0;
    const u = T.create({ players: 4, deals: 4, corners: true }, names(4), C.seeded(9));
    for (let k = 0; k < 200; k++) { const m = T.bot(u, 0); if (m.suit) { assert(m.amount >= 1 && m.amount <= u.chips[0]); if (m.amount > 1) many++; } }
    assert(many > 10, 'at any amount the computer sometimes bets more than a chip');
  }
  {
    // A game saved while the corners were bet on in turn (before 7 Dec 2026): those before the
    // player whose turn it was have answered, and the rest are asked together.
    const s = T.create({ players: 4, deals: 4, corners: true }, names(4), C.seeded(9));
    const d = s.dealer, at = (k) => (d + k) % 4;
    delete s.corner.answered; s.corner.bets = [null, null, null, null]; s.turn = at(2);
    assert.deepStrictEqual(T.pending(s), [at(2), at(3), d].sort());
    assert.strictEqual(s.turn, null);
    T.act(s, at(2), { type: 'corner', suit: null }); T.act(s, d, { type: 'corner', suit: null }); T.act(s, at(3), { type: 'corner', suit: 'H' });
    assert.strictEqual(s.phase, 'swap');
  }
  for (const where of ['dealer', 'bettor', 'spare']) {
    const s = T.create({ players: 4, deals: 4, corners: true }, names(4), C.seeded(11));
    const d = s.dealer, m = (d + 1) % 4;
    T.act(s, m, { type: 'corner', suit: 'D' });
    T.act(s, (d + 2) % 4, { type: 'corner', suit: null }); T.act(s, (d + 3) % 4, { type: 'corner', suit: null });
    T.act(s, d, { type: 'corner', suit: 'D' });
    const all = s.hands.flat().concat(s.spare).filter((c) => c !== 'AD');
    s.hands = [0, 1, 2, 3].map((i) => all.slice(i * 10, i * 10 + 10)); s.spare = all.slice(40);
    // A dealer who swaps for the spare hand plays that hand, so its Ace can win for them. An Ace
    // left in the spare is never played, and its corner keeps its chips when the deal ends.
    if (where === 'bettor') s.hands[m].push('AD'); else s.spare.push('AD');
    const before = s.chips.slice();
    T.act(s, d, { type: 'swap', take: where === 'dealer' });
    assert.deepStrictEqual(s.corner.won, {}, where);
    const winner = where === 'dealer' ? d : where === 'bettor' ? m : null;
    s.phase = 'rummy'; s.pile = s.pile || [];
    if (winner != null) { s.turn = winner; s.next = { seat: winner, card: 'AD' }; T.act(s, winner, { type: 'play', cards: ['AD'] }); }
    else { const last = s.hands[m][0]; s.hands[m] = [last]; s.turn = m; s.next = { seat: m, card: last }; T.act(s, m, { type: 'play', cards: [last] }); } // m goes out: the deal ends
    assert.strictEqual(s.corner.won.D.seat, winner, where);
    assert.strictEqual(s.corners.D, winner == null ? 2 : 0);
    if (winner != null) assert.strictEqual(s.chips[winner] - before[winner], 2);
    else assert(s.log.includes('Nobody Who Bet on It Played the A♦: 2 Chips Stay on the Corner'));
  }
  {
    // Nobody bets: the cards are dealt once the dealer has answered, and nothing is settled.
    const s = T.create({ players: 3, deals: 4, corners: true }, names(3), C.seeded(4));
    for (let k = 1; k <= 3; k++) T.act(s, (s.dealer + k) % 3, { type: 'corner', suit: null });
    assert.strictEqual(s.phase, 'swap'); assert.deepStrictEqual(s.corner.won, {});
    assert.strictEqual(s.hands.reduce((a, h) => a + h.length, 0) + s.spare.length, 52);
  }

  // The hearts stakes, paid to whoever holds them: the holder is paid, an unwon stake stays, and a quiet dealer keeps their hand.
  {
    const s = T.create({ players: 3, deals: 4, hearts: 'held' }, names(3), C.seeded(5));
    assert.strictEqual(s.phase, 'swap', 'with the corners off the deal starts as it always did');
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
  // Paid in the rummy (the usual rule): nothing is paid when the cards are dealt; a stake goes to
  // whoever plays its card, the King and Queen to whoever plays both, and a card that is never
  // played wins nothing. Played by hand: the card that comes next waits for its holder, ten seconds;
  // too slow and they miss it: it stays in their hand and the run stops, and a lead missed passes left.
  {
    const s = T.create({ players: 3, deals: 4, order: 'turns' }, names(3), C.seeded(5));
    const d = s.dealer, p = (k) => (d + k) % 3;
    T.act(s, d, { type: 'swap', take: false });
    assert.strictEqual(s.phase, 'hearts');
    assert.strictEqual(s.claims.length, 0, 'nothing is paid yet');
    assert(s.log.includes('The Hearts Stakes Wait for the Rummy: Whoever Plays a Paying Card Takes Its Stake'));
    const stakes = Object.assign({}, s.layout);
    T.advance(s);
    for (let guard = 0; s.phase !== 'showdown'; guard++) { assert(guard < 50); T.act(s, s.turn, { type: 'fold' }); if (s.phase === 'bet' && guard > 10) break; }
    T.advance(s);
    assert.strictEqual(s.phase, 'rummy');
    // A rigged rummy: p(1) leads the J♥ and holds the Q♥ and K♥; p(2) holds the A♥; the 10♥ is in the spare.
    s.hands[p(0)] = ['2C', '3C'];
    s.hands[p(1)] = ['JH', 'QH', 'KH', '5D'];
    s.hands[p(2)] = ['AH', '9S', '4D'];
    s.spare = ['TH'];
    s.lastSuit = null; s.next = null; s.stopped = false; s.claims = [];
    s.opts.newSuit = 'other'; // (a different suit: so the lead below has one choice)
    s.turn = p(1); s.next = null; s.playNo = 99;
    assert.deepStrictEqual(T.timed(s), { id: 99, ms: 10000 }, 'a lead by hand is timed too');
    assert.strictEqual(T.say(s, p(1), { type: 'lead', card: 'JH' }), 'Led J♥');
    T.act(s, p(1), { type: 'lead', card: 'JH' });
    assert.strictEqual(s.claims[0].stake, 'JH'); assert.deepStrictEqual(s.claims[0].seats, [p(1)]);
    assert(s.log.includes(`${s.names[p(1)]} Plays the J♥: Takes the Jack of Hearts (${stakes.JH} Chips)`), s.log.slice(-2).join(' / '));
    assert.deepStrictEqual([s.turn, s.next.card], [p(1), 'QH'], 'the next card waits for its holder');
    assert.strictEqual(T.view(s, p(1)).mustPlay, 'QH');
    assert.throws(() => T.act(s, p(1), { type: 'play', card: 'KH' }), /Play the Q♥/i);
    assert.throws(() => T.act(s, p(2), { type: 'play', card: 'AH' }), /not your turn/i);
    const id = T.timed(s).id;
    assert.strictEqual(T.say(s, p(1), { type: 'play', card: 'QH' }), 'Played Q♥');
    T.act(s, p(1), { type: 'play', card: 'QH' });
    assert.deepStrictEqual([s.turn, s.next.card], [p(1), 'KH']);
    assert.notStrictEqual(T.timed(s).id, id, 'a new card, a new ten seconds');
    T.timeUp(s); // too slow: the King is missed
    const took = (id) => s.claims.filter((c) => c.stake === id).map((c) => c.seats[0]);
    assert(s.hands[p(1)].includes('KH') && !s.played.includes('KH'), 'the missed card stays in the hand');
    assert(s.stopped && s.turn === null && !T.timed(s), 'and the run stops there');
    assert(s.log.includes(`${s.names[p(1)]} Missed the K♥: The Run Stops`));
    assert.deepStrictEqual(T.view(s, p(0)).missed, { seat: p(1), card: 'KH', lead: false });
    assert.deepStrictEqual([took('QH'), took('KH'), took('KQ')], [[p(1)], [], []], 'the Queen paid; the King and the pair not');
    assert.strictEqual(s.layout.KH, stakes.KH);
    // Whoever played last starts again: p(1), whose only lead (not hearts, just played) is the 5♦.
    T.advance(s);
    assert.deepStrictEqual([s.turn, s.next], [p(1), { seat: p(1), card: '5D', lead: true }]);
    T.timeUp(s); // the lead missed too: it passes to the left
    assert(s.log.includes(`${s.names[p(1)]} Missed Their Lead: It Passes to the Left`));
    assert.strictEqual(s.turn, p(2)); assert.deepStrictEqual(T.view(s, p(2)).leads.sort(), ['4D', '9S']);
    assert(s.hands[p(1)].includes('5D'));
    T.act(s, p(2), { type: 'lead', card: '4D' });
    assert.strictEqual(T.view(s, p(0)).missed, null, 'forgotten once a card is played');
    assert.deepStrictEqual(took('TH'), [], 'the 10♥ never played: its stake stays');
    assert.strictEqual(s.layout.TH, stakes.TH);
  }
  {
    // Anyone can jump in (the usual order): the table says which card is wanted, not who holds it,
    // runs no turn clock, and a miss names nobody. Several cards that follow on go at once.
    const s = T.create({ players: 3, deals: 4 }, names(3), C.seeded(8));
    s.phase = 'rummy'; s.claims = []; s.by = {}; s.layout.KQ = 6; s.layout.QH = 3; s.layout.KH = 3; s.layout.JH = 3;
    s.hands = [['9H', '2D'], ['TH', 'JH', 'QH', 'KH', '5C'], ['AH', '9S', '4D']]; s.spare = [];
    s.turn = 0; s.next = null; s.lastSuit = null; s.playNo = 1;
    assert(!T.open(s), 'a lead is in turn, by name');
    T.act(s, 0, { type: 'lead', cards: ['9H'] });
    assert(T.open(s) && s.turn === 1);
    const v0 = T.view(s, 0), v1 = T.view(s, 1);
    assert.deepStrictEqual([v0.turn, v0.wanted, v0.mustPlay, v0.leads], [null, 'TH', null, null], 'the others see only which card is wanted');
    assert.deepStrictEqual([v1.turn, v1.mustPlay, v1.leads], [1, 'TH', ['TH']]);
    assert.throws(() => T.act(s, 1, { type: 'play', cards: ['TH', 'QH'] }), /follow on/i, 'in sequence, nothing skipped');
    assert.throws(() => T.act(s, 1, { type: 'play', cards: ['JH', 'QH'] }), /Play the 10♥/i);
    assert.deepStrictEqual(T.bot(s, 1), { type: 'play', cards: ['TH', 'JH', 'QH', 'KH'] }, 'the computer plays all it can');
    assert.strictEqual(T.say(s, 1, { type: 'play', cards: ['TH', 'JH', 'QH'] }), 'Played 10♥ J♥ Q♥');
    T.act(s, 1, { type: 'play', cards: ['TH', 'JH', 'QH'] });
    assert.deepStrictEqual(s.pile.map((x) => x.card), ['9H', 'TH', 'JH', 'QH']);
    assert.deepStrictEqual(s.claims.map((c) => c.stake), ['TH', 'JH', 'QH'], 'each paying card as it goes');
    assert.deepStrictEqual([s.turn, s.next.card], [1, 'KH'], 'the K♥ still theirs to play');
    T.timeUp(s);
    assert(s.log.includes('Nobody Played the K♥ in Time: The Run Stops'), 'a miss names nobody');
    assert.strictEqual(T.view(s, 0).missed.seat, null); assert.strictEqual(T.view(s, 1).missed.seat, 1, 'but its holder is told');
    assert(!s.claims.some((c) => c.stake === 'KQ'), 'the pair needs both played');
  }
  {
    // The King and Queen together: to whoever plays both.
    const s = T.create({ players: 3, deals: 4, play: 'auto' }, names(3), C.seeded(7));
    s.phase = 'rummy'; s.claims = []; s.by = {}; s.layout.KQ = 6; s.layout.QH = 3; s.layout.KH = 3;
    s.hands = [['QH', 'KH', '2D'], ['AH', '3D'], ['5C', '4D']]; s.spare = [];
    s.turn = 0; s.next = null; s.lastSuit = null;
    T.act(s, 0, { type: 'lead', card: 'QH' });
    for (let guard = 0; s.next; guard++) { assert(guard < 10); T.advance(s); }
    assert.deepStrictEqual(s.claims.map((c) => [c.stake, c.seats[0]]), [['QH', 0], ['KH', 0], ['KQ', 0], ['AH', 1]]);
  }
  {
    // The 8, 9 and 10 of one suit: whoever plays all three; split between players, it pays nobody.
    const s = T.create({ players: 3, deals: 4, play: 'auto' }, names(3), C.seeded(6));
    s.phase = 'rummy'; s.claims = []; s.by = {}; s.layout.run = 9;
    s.hands = [['8S', '9S', 'TS', '2D'], ['8C', '3D'], ['9C', 'TC', '4D']];
    s.spare = [];
    s.turn = 0; s.next = null; s.lastSuit = null;
    T.act(s, 0, { type: 'lead', card: '8S' });
    for (let guard = 0; s.next; guard++) { assert(guard < 10); T.advance(s); }
    assert.deepStrictEqual(s.claims.map((c) => [c.stake, c.seats[0], c.amount]), [['run', 0, 9]]);
    assert(!T.timed(s), 'played automatically, nothing is timed');
    const t2 = T.create({ players: 3, deals: 4, play: 'auto' }, names(3), C.seeded(6));
    t2.phase = 'rummy'; t2.claims = []; t2.by = {}; t2.layout.run = 9;
    t2.hands = [['8C', '2D'], ['9C', 'TC', '3D'], ['5H', '4D']];
    t2.spare = []; t2.turn = 0; t2.next = null; t2.lastSuit = null;
    T.act(t2, 0, { type: 'lead', card: '8C' });
    for (let guard = 0; t2.next; guard++) { assert(guard < 10); T.advance(t2); }
    assert.deepStrictEqual(t2.claims, [], 'two players between them: nobody');
  }
  {
    // House rules of 7 December 2026: the layout, the sequence stake, nobody swapping, and a last
    // poker hand at the end. Each missing (a game saved before) plays as it always did.
    const N = T.normalise;
    assert.deepStrictEqual([N({}).layout, N({}).run, N({}).end, N({}).spare], ['tripoley', 8, 'share', 'swap'], 'the defaults are as they were');
    assert.deepStrictEqual([N({ layout: 'rummoli' }).run, N({ layout: 'rummoli', run: 8 }).run, N({ run: 6 }).run, N({ run: 9 }).run], [7, 8, 6, 8], 'Rummoli’s board has the 7, 8 and 9 unless set');
    assert.strictEqual(N({ spare: 'none' }).spare, 'none');
    // The sequence stake 7, 8 and 9: whoever plays all three takes it; the 8, 9 and 10 pay nothing then.
    const seq = (opts, hands, lead) => {
      const s = T.create(Object.assign({ players: 3, deals: 4, play: 'auto' }, opts), names(3), C.seeded(6));
      s.phase = 'rummy'; s.claims = []; s.by = {}; s.layout.run = 9;
      s.hands = hands; s.spare = []; s.turn = 0; s.next = null; s.lastSuit = null;
      T.act(s, 0, { type: 'lead', card: lead });
      for (let guard = 0; s.next; guard++) { assert(guard < 10); T.advance(s); }
      return s;
    };
    let s = seq({ run: 7 }, [['7S', '8S', '9S', 'TS', '2D'], ['8C', '3D'], ['9C', 'TC', '4D']], '7S');
    assert.deepStrictEqual(s.claims.map((c) => [c.stake, c.seats[0], c.amount]), [['run', 0, 9]], 'the 7, 8 and 9');
    assert(s.log.includes('Ann Plays the 9♠: Takes the 7, 8 and 9 of One Suit (9 Chips)'), 'named for what it is');
    s = seq({ run: 7 }, [['8S', '9S', 'TS', '2D'], ['8C', '3D'], ['9C', 'TC', '4D']], '8S');
    assert.deepStrictEqual(s.claims, [], 'the 8, 9 and 10 are nothing then');
    s = seq({ run: 6 }, [['6H', '7H', '8H', '2D'], ['8C', '3D'], ['9C', 'TC', '4D']], '6H');
    assert.deepStrictEqual(s.claims.map((c) => c.stake), ['run'], 'the 6, 7 and 8');
    s = seq({}, [['8S', '9S', 'TS', '2D'], ['8C', '3D'], ['9C', 'TC', '4D']], '8S');
    assert.deepStrictEqual(s.claims.map((c) => c.stake), ['run'], 'the 8, 9 and 10 by default');
    const old = T.create({ players: 3, deals: 4, play: 'auto' }, names(3), C.seeded(6));
    delete old.opts.run; delete old.opts.layout; delete old.opts.end;
    old.phase = 'rummy'; old.claims = []; old.by = {}; old.layout.run = 9;
    old.hands = [['8S', '9S', 'TS', '2D'], ['8C', '3D'], ['9C', 'TC', '4D']]; old.spare = []; old.turn = 0; old.next = null; old.lastSuit = null;
    T.act(old, 0, { type: 'lead', card: '8S' });
    for (let guard = 0; old.next; guard++) { assert(guard < 10); T.advance(old); }
    assert.deepStrictEqual(old.claims.map((c) => c.stake), ['run'], 'a game saved before: the 8, 9 and 10');
    // Held: the sequence stake paid to whoever holds the three.
    const held = T.create({ players: 3, deals: 4, hearts: 'held', run: 6, spare: 'none' }, names(3), C.seeded(3));
    assert.strictEqual(held.phase, 'hearts', 'nobody swaps: straight on from the deal');
    // Rummoli: its own nine places, anted and paid like Tripoley's.
    const r = T.create({ players: 4, deals: 4, layout: 'rummoli', newSuit: 'any' }, names(4), C.seeded(9)); // (any suit next: hearts after diamonds below)
    assert.deepStrictEqual(Object.keys(r.layout).sort(), ['AKD', 'AS', 'JD', 'KH', 'QC', 'TS', 'kitty', 'pot', 'run'], 'Rummoli’s places');
    assert(Object.values(r.layout).every((x) => x === 4) && r.chips.every((x) => x === 191), 'a chip on each from everyone');
    assert.deepStrictEqual(T.view(r, 0).stakes.map((x) => x.name), ['Ten of Spades', 'Jack of Diamonds', 'Queen of Clubs', 'King of Hearts', 'Ace of Spades', 'Ace and King of Diamonds', '7, 8 and 9 of One Suit', 'Rummoli Pot', 'Poker Pot']);
    r.phase = 'rummy'; r.claims = []; r.by = {}; r.opts.play = 'auto';
    r.hands = [['QD', 'KD', 'AD', '3C'], ['TH', 'JH', '2S'], ['TS', '4C'], ['QH', '5C']]; r.spare = []; r.turn = 0; r.next = null; r.lastSuit = null;
    T.act(r, 0, { type: 'lead', card: 'QD' });
    for (let guard = 0; r.next; guard++) { assert(guard < 10); T.advance(r); }
    assert.deepStrictEqual(r.claims.map((c) => [c.stake, c.seats[0]]), [['AKD', 0]], 'the A♦ and K♦ to whoever plays both');
    r.turn = 1; r.next = null; r.stopped = false;
    T.act(r, 1, { type: 'lead', card: 'TH' });
    for (let guard = 0; r.next; guard++) { assert(guard < 10); T.advance(r); }
    assert(!r.claims.some((c) => c.stake === 'TH' || c.stake === 'JH'), 'the hearts pay nothing on Rummoli’s board');
    // A whole game on each board, every new rule at once: no chip is made or lost, and the last
    // poker hand goes to the best five cards dealt for it.
    let lastHands = 0, noSwap = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const n = 3 + (seed % 5), opts = { players: n, deals: 4, layout: seed % 2 ? 'rummoli' : 'tripoley', run: [8, 7, 6][seed % 3], spare: seed % 4 < 2 ? 'none' : 'bid', end: seed % 3 ? 'poker' : 'share', corners: seed % 5 === 0, hearts: seed % 6 === 1 ? 'held' : 'rummy' };
      const g = T.create(opts, names(n), C.seeded(seed));
      for (let guard = 0; g.phase !== 'gameOver'; guard++) {
        assert(guard < 5000, 'the game ends');
        const on = Object.values(g.layout).reduce((a, x) => a + x, 0) + Object.values(g.corners).reduce((a, x) => a + x, 0) + (g.phase === 'bet' ? g.bet.total : 0);
        assert.strictEqual(g.chips.reduce((a, x) => a + x, 0) + on, n * 200, 'no chip is made or lost');
        if (g.phase === 'swap') assert.notStrictEqual(opts.spare, 'none', 'nobody swaps: no choice is offered');
        if (g.phase === 'hearts' && opts.spare === 'none' && !g.noted) { g.noted = true; noSwap++; assert.strictEqual(g.swapped, null); }
        if (g.phase === 'handOver') { T.next(g); continue; }
        if (g.auto) { T.advance(g); continue; }
        const pend = T.pending(g);
        if (!pend.length) { T.timeUp(g); continue; }
        const m = T.bot(g, pend[0]);
        if (m == null) { T.timeUp(g); continue; }
        T.act(g, pend[0], m);
      }
      assert(Object.values(g.layout).every((x) => x === 0), 'nothing left on the layout');
      const L = g.result.last;
      if (opts.end === 'poker' && L) {
        lastHands++;
        assert.strictEqual(g.result.shared, null, 'played for, not shared');
        // (Only those still in the game are dealt a last hand: null for a player out of it.)
        const dealt = L.hands.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
        assert(L.hands.length === n && dealt.length >= 2 && L.hands.every((x, i) => (x ? !g.out[i] : g.out[i])), 'everyone still in, and only they');
        assert(dealt.every((i) => L.hands[i].cards.length === 5) && new Set(dealt.flatMap((i) => L.hands[i].cards)).size === 5 * dealt.length, 'five different cards each');
        const sc = L.hands.map((x) => (x ? poker.evaluate(x.cards) : null)), top = dealt.map((i) => sc[i]).reduce((a, x) => (poker.cmp(x, a) > 0 ? x : a));
        assert.deepStrictEqual(L.winners.slice().sort(), dealt.filter((i) => poker.cmp(sc[i], top) === 0), 'the best hand wins it');
        assert.strictEqual(L.amount, Math.floor(L.rest / L.winners.length));
        assert(g.log.some((l) => l.startsWith('A Last Poker Hand for the ')));
      } else assert.strictEqual(L, undefined, 'shared out, as it always was');
    }
    assert(lastHands >= 8 && noSwap >= 6, `the new rules came up: ${lastHands} last hands, ${noSwap} deals nobody swapped`);
    console.log(`tripoley ok  the Rummoli board, the sequence stake 7-8-9 and 6-7-8, nobody swapping (${noSwap} deals), the leftover layout played for with a last poker hand (${lastHands} games)`);
  }
  console.log(`tripoley ok  ${deals} deals (${blockedDeals} with nobody out, ${ties} tied poker hands): chips and cards always add up, leads follow the rules, ${manual} cards played by hand (${missed} missed, ${chains} runs of several, ${opened} open to anyone, ${spareWaits} cards in the spare left to time out), ${rummyPaid} stakes paid in the rummy, ${cornerBets} corner bets (${cornerWins} won), the spare sold ${sold} times in turn and ${openSold} in the open (${openBids} open bids, ${openFolds} folds, ${openUnsold} times none, ${openClosedByFolds} closed early), ${limitBets} bets to a limit, ${noLimitBets} with no limit (${noLimitAllIn} as high as the shortest stack)`);
}

// Tripoley, after review (8 Dec 2026): nobody goes below nought, and Running Out of Chips is a
// setting, as in Poker (Out of the Game, the default, or Buy Back In); a card's holder cannot pass on
// it; and Rummoli's next suit, one of the other colour.
{
  const T = tripoley;
  const { finalResult } = require('../engine/room.js');
  const toPhase = (s, phase) => {
    for (let guard = 0; s.phase !== phase; guard++) {
      assert(guard < 3000 && s.phase !== 'handOver' && s.phase !== 'gameOver', 'reached ' + phase);
      if (s.auto) { T.advance(s); continue; }
      const p = T.pending(s);
      if (!p.length) { T.timeUp(s); continue; }
      const m = T.bot(s, p[0]);
      if (m == null) T.timeUp(s); else T.act(s, p[0], m);
    }
  };
  const toEnd = (s) => { for (let guard = 0; s.phase !== 'handOver' && s.phase !== 'gameOver'; guard++) { assert(guard < 3000); if (s.auto) { T.advance(s); continue; } const p = T.pending(s); if (!p.length) { T.timeUp(s); continue; } const m = T.bot(s, p[0]); if (m == null) T.timeUp(s); else T.act(s, p[0], m); } };
  const sum = (s) => s.chips.reduce((a, b) => a + b, 0) + Object.values(s.layout).reduce((a, b) => a + b, 0) + Object.values(s.corners).reduce((a, b) => a + b, 0) + (s.phase === 'bet' ? s.bet.total : 0);

  // The setting: Out of the Game unless Buy Back In is chosen, and nothing else accepted.
  assert.deepStrictEqual(['out', 'buy', 'x', undefined].map((rebuy) => T.normalise({ rebuy }).rebuy), ['out', 'buy', 'out', 'out']);
  // Rummy Next Suit: the other colour is a third choice, and Rummoli's unless set.
  assert.deepStrictEqual([{}, { layout: 'rummoli' }, { layout: 'rummoli', newSuit: 'any' }, { newSuit: 'colour' }, { newSuit: 'x' }, { layout: 'rummoli', newSuit: 'other' }].map((o) => T.normalise(o).newSuit), ['any', 'colour', 'any', 'colour', 'any', 'other']);

  // Fixed bets: a bet is no bigger than the shortest stack still in can match.
  let s = T.create({ players: 4, betting: 'fixed', bet: 5, spare: 'none' }, names(4), C.seeded(3));
  toPhase(s, 'bet');
  let seat = s.turn;
  s.chips[0] += s.chips[seat] - 1; s.chips[seat] = 1;
  assert.deepStrictEqual([T.view(s, seat).actions.max, T.view(s, seat).actions.raiseTo], [1, 1]);
  T.act(s, seat, { type: 'raise' });
  assert.deepStrictEqual([s.chips[seat], s.bet.current], [0, 1], 'a fixed bet of 5 with 1 chip bets the 1');
  assert(T.view(s, s.turn).actions.max === 0 && !T.view(s, s.turn).actions.canRaise, 'and nobody can raise past what the all-in player has');
  // To a limit: likewise.
  s = T.create({ players: 4, betting: 'limit', limit: 10, spare: 'none' }, names(4), C.seeded(4));
  toPhase(s, 'bet');
  seat = s.turn;
  const short = (seat + 1) % 4;
  s.chips[0 === short ? 1 : 0] += s.chips[short] - 4; s.chips[short] = 4;
  assert.strictEqual(T.view(s, seat).actions.max, 4);
  assert.throws(() => T.act(s, seat, { type: 'raise', amount: 10 }), /1 to 4/i);
  T.act(s, seat, { type: 'raise', amount: 4 }); T.act(s, short, { type: 'call' });
  assert.strictEqual(s.chips[short], 0, 'a call never takes a player below nought');
  // No limit: a player with no chips at the start of the betting sits it out, and the others still bet.
  s = T.create({ players: 4, betting: 'nolimit', spare: 'none' }, names(4), C.seeded(5));
  toPhase(s, 'hearts');
  const broke = (s.dealer + 2) % 4;
  s.chips[(broke + 1) % 4] += s.chips[broke]; s.chips[broke] = 0;
  T.advance(s);
  assert(s.phase === 'bet' && !s.bet.live[broke] && s.bet.sitOut[broke] && T.view(s, 0).bet.sitOut[broke], 'no chips: sits out the poker');
  assert(T.view(s, s.turn).actions.max > 0, 'and the betting is not frozen for everyone else');
  assert(s.log.includes(`${s.names[broke]} Has No Chips: Sits Out the Poker`));
  // Fewer than two with chips: no betting, the best hand takes the Pot.
  s = T.create({ players: 3, spare: 'none' }, names(3), C.seeded(6));
  toPhase(s, 'hearts');
  s.chips[0] += s.chips[1] + s.chips[2]; s.chips[1] = 0; s.chips[2] = 0;
  T.advance(s);
  assert(s.phase === 'showdown' && s.poker.shown.length === 3 && s.log.includes('Too Few Players Have Chips to Bet: The Best Hand Takes the Pot'));
  // A corner: never bet with no chips.
  s = T.create({ players: 3, corners: true, chips: 100 }, names(3), C.seeded(7));
  s.chips[1] += s.chips[0]; s.chips[0] = 0;
  assert.strictEqual(T.view(s, 0).mayCorner, null);
  assert.throws(() => T.act(s, 0, { type: 'corner', suit: 'S', amount: 1 }), /no chips/i);
  // The ante, and the cards left in the rummy: a player short pays what they have.
  s = T.create({ players: 3, deals: 4, play: 'auto', spare: 'none' }, names(3), C.seeded(8));
  toEnd(s);
  if (s.phase === 'handOver') {
    const total = sum(s), poor = s.result.winner === 1 ? 2 : 1;
    s.chips[0 === poor ? 2 : 0] += s.chips[poor] - 3; s.chips[poor] = 3;
    T.next(s);
    assert.deepStrictEqual([s.chips[poor], sum(s)], [0, total], 'antes the 3 it has, and is at nought');
    assert(s.log.includes(`${s.names[poor]} Is Short: Puts 3 Chips on the Layout`));
    toEnd(s);
    assert(s.chips.every((x) => x >= 0) && sum(s) === total, 'never below nought, and no chip made or lost');
  }

  // Out of the Game: a player with no chips at the end of a deal is dealt no more; once only one has
  // chips the game is over, and they take what is left on the layout.
  const broken = (opts, who, seed) => {
    const g = T.create(Object.assign({ players: 3, deals: 4, play: 'auto', spare: 'none', chips: 100 }, opts), names(3), C.seeded(seed));
    toPhase(g, 'showdown');
    for (const i of who) { g.chips[0] += g.chips[i]; g.chips[i] = 0; g.spare.push(...g.hands[i]); g.hands[i] = []; } // (nothing to win in the rummy either)
    toEnd(g);
    return g;
  };
  s = broken({}, [1], 11);
  assert(s.phase === 'handOver' && s.out[1] && !s.out[0] && !s.out[2] && s.log.includes('Bob Has No Chips Left: Out of the Game'));
  const before = sum(s);
  T.next(s);
  assert(s.hands[1].length === 0 && s.dealer !== 1 && s.hands[0].length + s.hands[2].length + s.spare.length === 52, 'dealt nothing');
  assert(T.view(s, 0).out[1] && s.chips[1] === 0 && sum(s) === before, 'and pays no ante');
  toEnd(s);
  s = broken({}, [1, 2], 12);
  assert.strictEqual(s.phase, 'gameOver', 'only one player has chips: the game is over before its last deal');
  assert(s.dealNo === 1 && s.chips[0] === 300 && s.winners.join() === '0' && s.log.includes('Ann Is the Only Player With Chips Left'));
  assert.deepStrictEqual(s.result.sharedTo, [0], 'what was left on the layout went to them');
  // Buy Back In: nobody goes out; a player with no chips is given the starting chips again, counted against them.
  s = broken({ rebuy: 'buy' }, [1], 11);
  assert(s.phase === 'handOver' && !s.out[1] && s.chips[1] === 0);
  T.next(s);
  assert(s.rebuys[1] === 1 && s.dealFrom[1] === 100 && s.chips[1] === 91 && s.hands[1].length > 0 && s.log.includes('Bob Ran Out of Chips and Bought Back In'));
  assert.strictEqual(T.score(s, 1), -9, 'its score is its chips less the chips it was given again');
  while (s.phase !== 'gameOver') { toEnd(s); if (s.phase === 'handOver') T.next(s); }
  const top = Math.max(...[0, 1, 2].map((i) => T.score(s, i)));
  assert.deepStrictEqual(s.winners, [0, 1, 2].filter((i) => T.score(s, i) === top), 'won on chips less buy-backs');
  const rec = finalResult('tripoley', s, []);
  assert.deepStrictEqual([rec.unit, rec.players.map((p) => p.score)], ['Net Chips', [0, 1, 2].map((i) => s.chips[i] - (1 + s.rebuys[i]) * 100)], 'recorded as chips ahead or behind');
  assert.deepStrictEqual(T.view(s, 0).rebuys, s.rebuys);
  // A game saved before 8 Dec 2026 (no setting, nobody out yet, chips perhaps below nought) plays Out of the Game.
  s = broken({}, [], 13);
  delete s.opts.rebuy; delete s.out; delete s.rebuys;
  s.chips[0] += s.chips[2] + 5; s.chips[2] = -5;
  T.next(s);
  assert(s.chips[2] === -5 && !s.out[2], 'below nought in an old game: no ante taken');
  toEnd(s);
  assert.strictEqual(s.out[2], s.chips[2] <= 0, 'and out of the game at the end of the deal, unless it won chips back');
  assert.strictEqual(finalResult('tripoley', Object.assign({}, s, { winners: [0] }), []).unit, 'Chips');

  // Four computer players, 12 deals, the default rules: nobody below nought, and the betting never frozen.
  let frozen = 0, rounds = 0, ended = 0;
  for (let g = 0; g < 60; g++) {
    const t = T.create({ players: 4, deals: 12, chips: 100, play: 'auto' }, names(4), C.seeded(1000 + g));
    while (t.phase !== 'gameOver') {
      if (t.phase === 'handOver') { T.next(t); continue; }
      if (t.phase === 'bet' && t.bet.total === 0 && t.bet.acted.every((x) => !x)) { rounds++; if (!T.view(t, t.turn).actions.canRaise) frozen++; }
      if (t.auto) T.advance(t);
      else { const p = T.pending(t); if (!p.length) T.timeUp(t); else { const m = T.bot(t, p[0]); if (m == null) T.timeUp(t); else T.act(t, p[0], m); } }
      assert(t.chips.every((x) => x >= 0), 'never below nought');
    }
    if (t.dealNo < 12) ended++;
  }
  assert.strictEqual(frozen, 0, 'a bet can always be made');
  console.log(`tripoley ok  running out of chips: never below nought, bets capped at the shortest stack, out of the game or buying back in (${ended} of 60 games over early), ${rounds} betting rounds none frozen`);

  // Jumping in, the holder of the card wanted cannot pass on it: playing it is compulsory.
  let tried = 0;
  for (let seed = 1; seed < 200 && !tried; seed++) {
    const tr = T.create({ players: 3, spare: 'none' }, names(3), C.seeded(seed));
    for (let k = 0; k < 300 && !(tr.phase === 'rummy' && T.open(tr) && tr.turn != null); k++) {
      if (tr.phase === 'handOver' || tr.phase === 'gameOver') break;
      if (tr.auto) { T.advance(tr); continue; }
      const p = T.pending(tr); if (!p.length) { T.timeUp(tr); continue; }
      const m = T.bot(tr, p[0]); if (m == null) T.timeUp(tr); else T.act(tr, p[0], m);
    }
    if (!(tr.phase === 'rummy' && T.open(tr) && tr.turn != null)) continue;
    const holder = tr.turn, passes = tr.passes.slice();
    assert.throws(() => T.act(tr, holder, { type: 'pass' }), /play it/i);
    assert.deepStrictEqual(tr.passes, passes, 'the run goes on');
    tried++;
  }
  assert(tried, 'a card wanted with its holder found');

  // The Other Colour: after a black suit, a red one leads, and the other way round; with none, the lead passes left.
  s = T.create({ players: 3, layout: 'rummoli', play: 'auto', spare: 'none' }, names(3), C.seeded(14));
  assert.strictEqual(s.opts.newSuit, 'colour');
  s.phase = 'rummy'; s.claims = []; s.by = {}; s.pile = [];
  s.hands = [['2S', '5H', '3D', '4C'], ['2H', '6S'], ['7D', '8C']]; s.spare = []; s.lastSuit = 'S';
  assert.deepStrictEqual(T.leadsFor(s, 0).sort(), ['3D', '5H'], 'after spades: hearts or diamonds');
  s.lastSuit = 'D';
  assert.deepStrictEqual(T.leadsFor(s, 0).sort(), ['2S', '4C'], 'after diamonds: spades or clubs');
  assert.strictEqual(T.view(s, 0).leadColour, 'black');
  s.hands[0] = ['5H', '3D']; s.lastSuit = 'H'; s.leader = 0; s.stopped = true; s.turn = null;
  T.advance(s);
  assert.strictEqual(s.turn != null ? s.turn : s.next.seat, 1, 'no black card: the lead passes to the left');
  assert(s.log.includes('Ann Has No Card of the Other Colour to Lead: Bob Leads'));
  console.log('tripoley ok  the holder of the card wanted cannot pass; the other colour leads next');
}

// With more than one pot to win, each is named in the result and in the log (12 December 2026: "Bertie
// Wins 600" and "Bertie Wins 750" did not say which was which); a hand with one pot is told as it was.
{
  const play = (stack) => {
    const s = poker.create({ style: 'holdem', sb: 10, chips: 1000 }, names(3), C.seeded(7));
    const short = s.turn;
    if (stack) s.players[short].chips = stack;
    poker.act(s, short, { type: 'raise', amount: 100 });
    poker.act(s, s.turn, { type: 'raise', amount: 300 }); poker.act(s, s.turn, { type: 'call' });
    if (!stack) poker.act(s, short, { type: 'call' });
    while (s.phase !== 'handOver' && s.phase !== 'gameOver') { if (s.auto) poker.advance(s); else poker.act(s, s.turn, { type: 'check' }); }
    return s;
  };
  const two = play(100), won = two.result.pots.filter((x) => !x.returned);
  assert.deepStrictEqual(Array.from(new Set(won.map((x) => [x.pot, x.of, x.pot ? 400 : 300].join()))), ['0,2,300', '1,2,400'], 'a main pot of 300 and a side pot of 400');
  assert.strictEqual(won.filter((x) => x.pot === 0).reduce((a, x) => a + x.amount, 0), 300);
  assert.strictEqual(won.filter((x) => x.pot === 1).reduce((a, x) => a + x.amount, 0), 400);
  assert(two.log.some((l) => /^.+ (Wins|Split) the Main Pot, \d+ With /.test(l)) && two.log.some((l) => /^.+ (Wins|Split) the Side Pot, \d+ With /.test(l)), 'each named in the log');
  const one = play(0);
  assert(one.result.pots.every((x) => x.pot === undefined) && one.log.some((l) => /^.+ (Wins|Split) 900 With /.test(l)) && !one.log.some((l) => / Pot, /.test(l)), 'one pot is not named');
  console.log('poker    ok  with a side pot each pot is named in the result and the log; one pot alone is not');
}

// An all-in that nobody can match in full: the unmatched part goes back, and the log says so.
{
  let found = 0;
  for (let seed = 1; seed <= 400 && found < 5; seed++) {
    const s = poker.create({ players: 3, chips: 500, sb: 25 }, names(3), C.seeded(seed));
    for (let guard = 0; s.phase !== 'gameOver' && guard < 4000; guard++) {
      if (s.phase === 'handOver') {
        const back = s.result.pots.filter((p) => p.returned);
        if (back.length) {
          found++;
          assert(s.log.some((l) => l === `${s.names[back[0].winners[0]]} Gets ${back[0].amount} Back: Nobody Could Match the Bet`), 'the returned bet is announced');
          assert.strictEqual(s.players.reduce((a, p) => a + p.chips, 0), 1500, 'and no chip is lost');
        }
        poker.next(s); continue;
      }
      if (s.auto) { poker.advance(s); continue; }
      const seat = poker.pending(s)[0];
      // Shove now and then, so stacks of different sizes meet.
      const L = poker.view(s, seat).actions;
      poker.act(s, seat, L && L.canRaise && guard % 7 === 0 ? { type: 'raise', amount: L.maxTo } : poker.bot(s, seat));
    }
  }
  assert(found >= 5, `unmatched all-ins turned up: ${found}`);
  console.log(`poker    ok  an unmatched all-in bet goes back and is announced (${found} cases)`);
}

// Fixed after review (8 December 2026), as Robert's Rules have them.
{
  const lim = (n) => poker.create({ style: 'limit', chips: 1000, sb: 10 }, names(n), C.seeded(5));
  // A short all-in raise in fixed-limit does not reopen the betting for a player who has acted, nor count to the cap.
  {
    const s = lim(3), utg = s.turn;
    poker.act(s, utg, { type: 'call' }); poker.act(s, s.turn, { type: 'call' });
    s.players[s.bbSeat].chips = 5;
    poker.act(s, s.bbSeat, { type: 'raise', amount: 25 });
    assert.strictEqual(s.turn, utg);
    assert(!poker.limits(s, utg).canRaise && s.raises === 1, 'fixed-limit: a short all-in raise only asks the others to call');
  }
  // A short all-in bet (5 into a 20 bet) may be completed; one of half a bet or more counts as a whole one.
  {
    const s = lim(3);
    while (s.phase === 'preflop' && s.turn != null) poker.act(s, s.turn, { type: 'call' });
    poker.advance(s);
    s.players[s.turn].chips = 5;
    poker.act(s, s.turn, { type: 'raise', amount: 5 });
    const L = poker.limits(s, s.turn);
    assert.deepStrictEqual([L.toCall, L.minTo, L.complete, s.raises], [5, 20, true, 0], 'complete a short all-in bet to the whole bet');
    poker.act(s, s.turn, { type: 'raise', amount: 20 });
    assert(/Completes to 20$/.test(s.log[s.log.length - 1]) && s.raises === 1 && poker.limits(s, s.turn).minTo === 40);
    const t = lim(3);
    while (t.phase === 'preflop' && t.turn != null) poker.act(t, t.turn, { type: 'call' });
    poker.advance(t);
    const a = t.turn;
    poker.act(t, a, { type: 'raise', amount: 20 });
    t.players[t.turn].chips = 30;
    poker.act(t, t.turn, { type: 'raise', amount: 30 });
    assert.deepStrictEqual([t.raises, poker.limits(t, t.turn).minTo], [2, 60], 'an all-in raise of half a bet counts as a whole raise');
    poker.act(t, t.turn, { type: 'call' });
    assert(poker.limits(t, a).canRaise, 'and reopens the betting');
  }
  // A bet and three raises, except heads-up before the cap: then no limit. A cap reached three-handed stays.
  for (const n of [2, 3]) {
    const s = lim(n);
    let k = 0;
    while (k < 30 && poker.limits(s, s.turn).canRaise) { poker.act(s, s.turn, { type: 'raise', amount: poker.limits(s, s.turn).minTo }); k++; }
    assert.strictEqual(k, n === 2 ? 30 : 3, `raises with ${n} players`);
  }
  {
    const s = lim(3);
    while (s.raises < 4) poker.act(s, s.turn, { type: 'raise', amount: poker.limits(s, s.turn).minTo });
    poker.act(s, s.turn, { type: 'fold' });
    assert(!poker.limits(s, s.turn).canRaise, 'the cap stays once reached');
  }
  // Short deck, three hole cards used as Any: a flush and a full house together is the flush; two flushes, the better.
  const sd = poker.normalise({ style: 'custom', hole: 3, exactlyTwo: false, deck: 'short', limit: 'no', discard: 'none' });
  const both = poker.best(sd, ['AH', 'AS', 'KH'], ['AD', 'KS', '9H', '8H', '7H']);
  assert.strictEqual(poker.describe(both, true), 'Flush, Ace High');
  assert(poker.cmp(both, poker.best(sd, ['QH', '6H', '6C'], ['AD', 'KS', '9H', '8H', '7H'])) > 0);
  const six = poker.normalise({ style: 'custom', hole: 6, exactlyTwo: false, deck: 'full', limit: 'no' });
  assert.strictEqual(poker.describe(poker.best(six, ['AH', 'KH', 'QH', '2S', '3S', '4S'], ['JH', '9H', '7S', '8S', '5D'])), 'Flush, Ace High', 'two flushes: the better');
  assert.strictEqual(poker.describe(poker.best(six, ['9H', 'TH', 'JH', 'AS', 'KS', 'QS'], ['QH', 'KH', '2S', '3S', '8D'])), 'Straight Flush, King High', 'a straight flush in either suit');
  // A folded player's chips in the last side pot are won; only the part above everyone else's goes back.
  {
    const s = poker.create({ style: 'holdem', sb: 10, chips: 2000 }, names(4), C.seeded(4));
    while (s.phase === 'preflop' && s.turn != null) poker.act(s, s.turn, { type: 'call' });
    poker.advance(s);
    const [X, Y, Z, W] = [0, 1, 2, 3].map((k) => (s.turn + k) % 4);
    s.players[Y].chips = 200;
    poker.act(s, X, { type: 'raise', amount: 500 }); poker.act(s, Y, { type: 'call' });
    poker.act(s, Z, { type: 'raise', amount: 1500 }); poker.act(s, W, { type: 'fold' }); poker.act(s, X, { type: 'fold' });
    assert.strictEqual(poker.shownPot(s), 1280, 'the pot shown keeps the dead money');
    while (s.phase !== 'handOver') { if (s.auto) poker.advance(s); else poker.act(s, s.turn, { type: 'check' }); }
    // (The log's last lines: the bet given back, and then whoever lost their last chip written down as out.)
    assert.strictEqual(s.log.filter((l) => !/ Is Out$/.test(l)).pop(), `${s.names[Z]} Gets 1000 Back: Nobody Could Match the Bet`);
    assert.strictEqual(s.log[s.log.length - 1], `${s.names[Y]} Is Out`, 'the player who lost their last chip is written down as out');
    assert(s.log.some((l) => /^Flop: (\S+[♠♥♦♣] ){2}\S+[♠♥♦♣]$/.test(l)) && s.log.some((l) => /^Turn: \S+[♠♥♦♣]$/.test(l)) && s.log.some((l) => /^River: \S+[♠♥♦♣]$/.test(l)), 'the cards that came are in the log');
    assert(s.log.some((l) => l.startsWith(`${s.names[Z]} Shows `)) && s.log.some((l) => l.startsWith(`${s.names[Y]} Shows `)), 'and the cards shown');
    assert.strictEqual(s.result.pots.filter((p) => !p.returned).reduce((a, p) => a + p.amount, 0), 1280);
  }
  // Buying back in, the blinds stop doubling once the big blind is a quarter of the starting chips.
  for (const [rebuy, want] of [['out', '20 40 80 160 320 640'], ['buy', '20 40 80 160 320 320']]) {
    const o = poker.normalise({ chips: 1000, sb: 10, blindsUp: 8, rebuy });
    assert.strictEqual([1, 9, 17, 25, 33, 41].map((h) => 2 * o.sb * poker.blindMult(o, h)).join(' '), want);
  }
  const g = poker.create({ chips: 1000, sb: 10, blindsUp: 1, rebuy: 'buy' }, names(2), C.seeded(1));
  g.handNo = 20; g.phase = 'handOver'; g.players.forEach((p) => { p.chips = 1000; }); poker.next(g);
  assert.strictEqual(g.bb, 320);
  // Two short all-ins in a row: the bettor, who faced only their own bet, may raise once the two add up to a
  // full raise; a player who called the first faces only the second, short, and may not.
  {
    const s = poker.create({ style: 'holdem', chips: 1000, sb: 10 }, names(5), C.seeded(3));
    while (s.phase === 'preflop' && s.turn != null) poker.act(s, s.turn, { type: 'call' });
    poker.advance(s);
    const a = s.turn, b = poker.nextSeat(s, a, poker.canAct), c = poker.nextSeat(s, b, poker.canAct), d = poker.nextSeat(s, c, poker.canAct);
    s.players[b].chips = 150; s.players[d].chips = 210;
    poker.act(s, a, { type: 'raise', amount: 100 }); poker.act(s, b, { type: 'raise', amount: 150 });
    poker.act(s, c, { type: 'call' }); poker.act(s, d, { type: 'raise', amount: 210 }); poker.act(s, s.turn, { type: 'call' });
    assert(s.turn === a && poker.limits(s, a).canRaise, 'two short all-ins adding up to a full raise reopen it for the bettor');
    poker.act(s, a, { type: 'call' });
    assert(s.turn === c && !poker.limits(s, c).canRaise, 'but not for a player who called the first');
  }
  console.log('poker    ok  fixed-limit short all-ins (completed, half a bet), no cap heads-up, Short-Deck flush over full house, two flushes, dead money in an unmatched bet, blinds with buy-back');
}

// A table may keep each player's own poker hand to themselves (Your Own Hand: Not Named), and turn
// off the list of poker hands (Poker Hands Guide: Hidden); a game saved before has both on.
{
  const play = (opts, seed) => {
    const s = poker.create(Object.assign({ players: 3 }, opts), names(3), C.seeded(seed));
    for (let guard = 0; s.board.length < 3 && guard < 200; guard++) { if (s.auto) { poker.advance(s); continue; } const seat = poker.pending(s)[0]; poker.act(s, seat, { type: 'call' }); }
    return s;
  };
  const told = play({}, 3), quiet = play({ tellHand: false }, 3);
  assert(told.board.length >= 3 && poker.view(told, 0).myHand, 'named, as it always was');
  assert.strictEqual(poker.view(quiet, 0).myHand, null, 'not named: the table does not say');
  assert.deepStrictEqual([poker.normalise({}).guide, poker.normalise({}).tellHand], [true, true], 'both on, unless a table turns them off');
  assert.deepStrictEqual([poker.normalise({ guide: false }).guide, poker.normalise({ style: 'omaha', tellHand: false }).tellHand], [false, false]);
  const t = tripoley.create({ players: 3, deals: 4, tellHand: false }, names(3), C.seeded(5));
  for (let guard = 0; t.phase !== 'bet' && guard < 500; guard++) { if (t.auto) { tripoley.advance(t); continue; } const seat = tripoley.pending(t)[0]; tripoley.act(t, seat, tripoley.bot(t, seat)); }
  assert.strictEqual(t.phase, 'bet', 'played to the poker');
  assert.strictEqual(tripoley.view(t, 0).myBest, null, 'Tripoley: nor its poker hand, nor its cards marked');
  t.opts.tellHand = true;
  assert(tripoley.view(t, 0).myBest && tripoley.view(t, 0).myBest.text, 'named when the table names it');
  delete t.opts.tellHand;
  assert(tripoley.view(t, 0).myBest, 'and in a game saved before');
  assert.deepStrictEqual([tripoley.normalise({}).guide, tripoley.normalise({ guide: false }).guide], [true, false]);
  console.log('poker    ok  your own hand named or not, the poker hands guide shown or not (Tripoley too)');
}

// Three things done by everyone at once can be taken back while the table still waits on somebody else
// (12 December 2026): a bet at Blackjack, the card thrown away at Pineapple, a stake on a corner at Tripoley.
{
  // Blackjack: the bet and the side bet come back, and another can be placed.
  let s = blackjack.create({ players: 3, side: 'pairs' }, names(3), C.seeded(3));
  const had = s.chips[0];
  assert.strictEqual(s.phase, 'bet');
  assert(!blackjack.mayAlso(s, 0, { type: 'unbet' }), 'no bet down: nothing to take back');
  assert.throws(() => blackjack.act(s, 0, { type: 'unbet' }), /no bet to take back/i);
  blackjack.act(s, 0, { type: 'bet', amount: 50, side: 10 });
  assert.deepStrictEqual([s.chips[0], blackjack.pending(s)], [had - 60, [1, 2]]);
  assert(blackjack.mayAlso(s, 0, { type: 'unbet' }) && !blackjack.mayAlso(s, 0, { type: 'bet' }) && !blackjack.mayAlso(s, 1, { type: 'unbet' }), 'only the take-back, and only by the player whose bet is down');
  blackjack.act(s, 0, { type: 'unbet' });
  assert.deepStrictEqual([s.chips[0], s.bets[0], s.sides[0], blackjack.pending(s)], [had, null, null, [0, 1, 2]], 'the chips are back and the table waits on them again');
  blackjack.act(s, 0, { type: 'bet', amount: 20 });
  assert.deepStrictEqual([s.chips[0], s.bets[0], blackjack.view(s, 0).sides[0]], [had - 20, 20, null], 'another bet, with no side bet this time');
  blackjack.act(s, 1, { type: 'bet', amount: 10 }); blackjack.act(s, 2, { type: 'bet', amount: 10 });
  assert.notStrictEqual(s.phase, 'bet');
  assert(!blackjack.mayAlso(s, 0, { type: 'unbet' }), 'not once the cards are dealt');
  assert.throws(() => blackjack.act(s, 0, { type: 'unbet' }), /no bet to take back/i);

  // Pineapple: the card goes back where it was in the hand, unseen by anyone else throughout.
  s = poker.create({ style: 'pineapple', sb: 10 }, names(4), C.seeded(11));
  assert.strictEqual(s.phase, 'discard');
  const hole = s.players[1].hole.slice(), gone = hole[1];
  assert(!poker.mayAlso(s, 1, { type: 'undiscard' }), 'nothing thrown away: nothing to take back');
  assert.throws(() => poker.act(s, 1, { type: 'undiscard' }), /no card to take back/i);
  poker.act(s, 1, { type: 'discard', card: gone });
  assert.deepStrictEqual([poker.pending(s), poker.view(s, 1).players[1].tossed, poker.view(s, 0).players[1].tossed, poker.view(s, 0).players[1].hole], [[0, 2, 3], gone, undefined, null], 'their own card is shown to them alone');
  assert(poker.mayAlso(s, 1, { type: 'undiscard' }) && !poker.mayAlso(s, 1, { type: 'discard' }) && !poker.mayAlso(s, 0, { type: 'undiscard' }));
  poker.act(s, 1, { type: 'undiscard' });
  assert.deepStrictEqual([s.players[1].hole, poker.pending(s), poker.view(s, 1).players[1].tossed], [hole, [0, 1, 2, 3], undefined], 'back in its place, and a card is to be thrown again');
  poker.act(s, 1, { type: 'discard', card: hole[0] });
  for (const i of [0, 2, 3]) poker.act(s, i, poker.bot(s, i));
  assert.notStrictEqual(s.phase, 'discard');
  assert.deepStrictEqual(s.players[1].hole, hole.slice(1), 'the second choice stands');
  assert(s.players.every((p) => !p.tossed) && !poker.mayAlso(s, 1, { type: 'undiscard' }), 'not once everyone has chosen');
  assert.throws(() => poker.act(s, 1, { type: 'undiscard' }), /no card to take back/i);

  // Tripoley: the chips come back off the corner, the table is told, and the corners are answered again.
  s = tripoley.create({ players: 4, deals: 4, corners: true }, names(4), C.seeded(9));
  assert.strictEqual(s.phase, 'corner');
  const chips = s.chips[2];
  assert(!tripoley.mayAlso(s, 2, { type: 'uncorner' }), 'no stake: nothing to take back');
  assert.throws(() => tripoley.act(s, 2, { type: 'uncorner' }), /no corner bet to take back/i);
  tripoley.act(s, 2, { type: 'corner', suit: 'H', amount: 5 });
  assert.deepStrictEqual([s.chips[2], s.corners.H, tripoley.pending(s)], [chips - 5, 5, [0, 1, 3]]);
  assert(tripoley.mayAlso(s, 2, { type: 'uncorner' }) && !tripoley.mayAlso(s, 2, { type: 'corner' }) && !tripoley.mayAlso(s, 0, { type: 'uncorner' }));
  tripoley.act(s, 2, { type: 'uncorner' });
  assert.deepStrictEqual([s.chips[2], s.corners.H, s.corner.bets[2], s.corner.amounts[2], tripoley.pending(s)], [chips, 0, null, 0, [0, 1, 2, 3]]);
  assert.strictEqual(s.log[s.log.length - 1], `${s.names[2]} Takes 5 Chips Back From the A♥ Corner`);
  assert(tripoley.view(s, 2).mayCorner, 'and they are asked again');
  tripoley.act(s, 1, { type: 'corner', suit: null });
  assert(!tripoley.mayAlso(s, 1, { type: 'uncorner' }), 'an answer of no bet is not a stake');
  tripoley.act(s, 2, { type: 'corner', suit: 'S', amount: 1 });
  tripoley.act(s, 0, { type: 'corner', suit: null }); tripoley.act(s, 3, { type: 'corner', suit: null });
  assert.notStrictEqual(s.phase, 'corner');
  assert.deepStrictEqual([s.corners.S, s.corners.H, s.chips[2]], [1, 0, chips - 1], 'the second stake stands');
  assert(!tripoley.mayAlso(s, 2, { type: 'uncorner' }), 'not once the cards are dealt');
  assert.throws(() => tripoley.act(s, 2, { type: 'uncorner' }), /no corner bet to take back/i);
  console.log('takeback ok  a bet at Blackjack, the card thrown away at Pineapple and a stake on a corner at Tripoley are taken back while the table waits on others, and not after');
}

// Poker's house rules (7 December 2026): 5- and 6-Card Omaha, the straddle, bomb pots, the big blind
// ante, running it twice and buying back in. A game saved before them (none of their options) plays
// exactly as it did: these marks were taken from the engine before any of them was added.
{
  const mark = (x) => require('crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
  const playOut = (opts, n, seed, move) => {
    const s = poker.create(opts, names(n), C.seeded(seed)), chips = [];
    for (let g = 0; s.phase !== 'gameOver' && g < 100000; g++) {
      if (s.auto) poker.advance(s); else if (s.phase === 'handOver') { chips.push(s.players.map((p) => p.chips).join()); poker.next(s); }
      else { const p = poker.pending(s)[0]; poker.act(s, p, move ? move(s, p) : poker.bot(s, p)); }
    }
    return { s, chips };
  };
  // (10 December 2026: the marks taken again for the wording of a winning hand, "With a Pair of Jacks"; with
  // the article taken out of those lines, each game's mark was the one it had before.)
  // (11 December 2026: taken again for Hold’em and Short-Deck, where one winning hand each is now named with its
  // kicker, "With Two Pair, Kings and Sevens, Ten Kicker"; with the kicker taken out of that line, each mark was the one before.)
  // (12 December 2026: taken again for the log, which now has the cards that came ("Flop: 9♥ 3♠ K♣"), the cards
  // shown, who went out, and which pot was won where a hand has more than one, and keeps 120 lines where it kept 80.
  // Each game was played by the engine as it was and as it is: the chips after every hand, the number of hands and
  // the winner were the same, and with the new lines and the pots' names taken out the log's lines were the ones before.)
  const was = { holdem: '143bc99416743a81 29', limit: '1fd32696c3e6273e 14', omaha: 'ee126e62c643a462 61', shortdeck: '0a631a2fad168088 39', custom: '1a0ce40adda2383d 18' };
  const sets = { holdem: { style: 'holdem' }, limit: { style: 'limit' }, omaha: { style: 'omaha' }, shortdeck: { style: 'shortdeck' }, custom: { style: 'custom', hole: 5, ante: 1, limit: 'no', blindsUp: 8 } };
  for (const k of Object.keys(was)) {
    const { s, chips } = playOut(Object.assign({ chips: 500, sb: 25 }, sets[k]), 4, 77);
    assert.strictEqual(mark([chips, s.log, s.handNo, s.winner]) + ' ' + s.handNo, was[k], `poker: a ${k} game saved before the house rules plays as it always did`);
    // ...and with every new rule set to its default, the same game.
    const same = playOut(Object.assign({ chips: 500, sb: 25, straddle: 'off', bomb: 0, runout: 'once', rebuy: 'out', hands: 60 }, sets[k]), 4, 77);
    assert.deepStrictEqual(same.s.log, s.log, `poker: the new rules at their defaults change nothing (${k})`);
  }
  const d = poker.normalise({});
  assert.deepStrictEqual([d.straddle, d.bomb, d.runout, d.rebuy, d.ante], ['off', 0, 'once', 'out', 0], 'poker: none of the house rules unless chosen');
  // (split and discard came later, at what every rule set before them did.)
  assert.deepStrictEqual(poker.PRESETS.holdem, { hole: 2, exactlyTwo: false, limit: 'no', deck: 'full', ante: 0, split: 'hi', discard: 'none' }, 'the presets as they were');

  // 5-Card and 6-Card Omaha: pot-limit, exactly two of your own; six hole cards seat seven at most.
  const o5 = poker.normalise({ style: 'omaha5' }), o6 = poker.normalise({ style: 'omaha6' });
  assert.deepStrictEqual([o5.hole, o5.exactlyTwo, o5.limit, o6.hole, o6.exactlyTwo, o6.limit], [5, true, 'pot', 6, true, 'pot']);
  assert.deepStrictEqual([poker.seats(o5), poker.seats(o6), poker.normalise({ hole: 9 }).hole], [8, 7, 6]);
  assert.strictEqual(poker.best(o6, ['AS', 'KS', 'QS', 'JS', '2D', '3C'], ['TS', '9S', '2S', '7H', '8D'])[0], 5, 'six-card omaha: two spades from the hand and three on the board is a flush');
  assert.notStrictEqual(poker.best(o6, ['AS', 'KS', 'QS', 'JS', '9S', '3C'], ['TS', '2D', '4C', '7H', '8D'])[0], 5, 'but five spades in hand and one on the board is not');

  // Every rule played to the end by the computer: the chips always add up (with buying back in, the
  // stakes bought add to them), and the turn is always on a live player.
  const RULES = [
    { style: 'omaha5' }, { style: 'omaha6' }, { straddle: 'utg' }, { bomb: 10 }, { bomb: 'orbit', style: 'omaha' }, { ante: 'bb' },
    { runout: 'twice' }, { runout: 'twice', style: 'omaha6' }, { runout: 'twice', style: 'shortdeck', hole: 4 }, { rebuy: 'buy', hands: 30 },
    { straddle: 'utg', bomb: 'orbit', ante: 'bb', runout: 'twice', rebuy: 'buy', hands: 30, limit: 'fixed' },
  ];
  let games = 0, twice = 0, bombs = 0, straddles = 0, rebought = 0;
  for (let g = 0; g < Math.max(RULES.length * 3, GAMES / 2); g++) {
    const rules = RULES[g % RULES.length], n = Math.min(poker.seats(rules), 2 + (g % 7));
    const opts = Object.assign({ chips: 1000, sb: 10, blindsUp: 8 }, rules);
    const s = poker.create(opts, names(n), C.seeded(5000 + g));
    // Shove now and then, so that boards are run twice and stacks of every size meet.
    let k = 0;
    for (let guard = 0; s.phase !== 'gameOver'; guard++) {
      assert(guard < 200000, 'poker: the game finishes');
      if (s.auto) poker.advance(s);
      else if (s.phase === 'handOver') {
        if (s.result.hands2) twice++;
        poker.next(s);
        if (s.bomb) bombs++;
        if (s.straddleSeat != null) straddles++;
      } else {
        const seat = poker.pending(s)[0], L = poker.view(s, seat).actions;
        poker.act(s, seat, L && L.canRaise && ++k % 9 === 0 ? { type: 'raise', amount: L.maxTo } : poker.bot(s, seat));
      }
      const staked = (n + s.rebuys.reduce((a, b) => a + b, 0)) * 1000;
      const total = s.players.reduce((t, p) => t + p.chips, 0) + (s.result ? 0 : s.players.reduce((t, p) => t + p.total, 0) + (s.bbAnte || 0));
      assert.strictEqual(total, staked, `poker: chips add up (${JSON.stringify(rules)})`);
      if (s.turn != null) assert(!s.players[s.turn].folded && !s.players[s.turn].allIn && !s.players[s.turn].out, 'poker: the turn is on a live player');
      if (s.board2) assert.deepStrictEqual(s.board2.slice(0, s.shared), s.board.slice(0, s.shared), 'poker: the two boards share what was dealt before the all-in');
    }
    if (opts.rebuy === 'buy') {
      assert.strictEqual(s.handNo, opts.hands, 'poker: buying back in, the game runs its length');
      assert(s.players.every((p) => !p.out), 'and nobody goes out');
      rebought += s.rebuys.reduce((a, b) => a + b, 0);
      const top = Math.max(...s.players.map((p, i) => poker.score(s, i)));
      assert.deepStrictEqual(s.winners, s.players.map((p, i) => i).filter((i) => poker.score(s, i) === top), 'whoever is furthest ahead wins');
    } else assert.strictEqual(s.players.filter((p) => !p.out).length, 1);
    poker.view(s, 0); poker.view(s, -1);
    games++;
  }
  assert(twice > 10 && bombs > 10 && straddles > 50 && rebought > 3, `poker: the house rules came up (${twice} boards run twice, ${bombs} bomb pots, ${straddles} straddles, ${rebought} buy-backs)`);

  // The straddle: under the gun puts in two big blinds, the first to act is the next player, and if
  // everyone calls, the straddler acts last. Heads-up there is none.
  {
    const s = poker.create({ straddle: 'utg', sb: 10 }, names(5), C.seeded(9));
    const utg = s.straddleSeat;
    assert(utg != null && s.players[utg].bet === 40 && s.currentBet === 40 && s.minRaise === 40, 'the straddle is two big blinds, and a raise goes to 80 at least');
    assert.strictEqual(utg, (s.bbSeat + 1) % 5, 'under the gun, after the big blind');
    assert.strictEqual(s.turn, (utg + 1) % 5, 'the player after the straddler acts first');
    assert(s.log[s.log.length - 1].includes(`${s.names[utg]} Straddles 40`), 'and the table is told');
    const order = [];
    while (s.phase === 'preflop' && s.turn != null) { order.push(s.turn); poker.act(s, s.turn, { type: 'call' }); }
    assert.strictEqual(order[order.length - 1], utg, 'the straddler acts last before the flop');
    assert.strictEqual(poker.view(s, utg).actions, null);
    const heads = poker.create({ straddle: 'utg' }, names(2), C.seeded(9));
    assert.strictEqual(heads.straddleSeat, null, 'no straddle heads-up');
    assert.strictEqual(heads.currentBet, heads.bb);
    const three = poker.create({ straddle: 'utg' }, names(3), C.seeded(9));
    assert.strictEqual(three.straddleSeat, three.button, 'three-handed, the button is under the gun');
  }

  // Bomb pots: every tenth hand, or once round the table (every fourth hand at four players).
  {
    const s = poker.create({ bomb: 10, chips: 100000 }, names(4), C.seeded(3)), at = [];
    const orbit = poker.create({ bomb: 'orbit', chips: 100000 }, names(4), C.seeded(3)), atO = [];
    for (const [t, list] of [[s, at], [orbit, atO]]) {
      for (let guard = 0; t.handNo <= 20; guard++) {
        if (t.phase === 'preflop' && t.bomb && t.board.length === 0 && t.turn == null && !list.includes(t.handNo)) {
          list.push(t.handNo);
          assert(t.players.every((p) => p.total === 2 * t.bb && p.bet === 0), 'everyone antes two big blinds, and nobody bets before the flop');
          assert.deepStrictEqual([t.sbSeat, t.bbSeat, t.auto > 0], [null, null, true], 'no blinds: straight to the flop');
          poker.advance(t);
          assert.strictEqual(t.phase, 'flop');
          assert.strictEqual(t.turn, poker.view(t, 0).turn);
          continue;
        }
        if (t.auto) poker.advance(t); else if (t.phase === 'handOver') poker.next(t); else poker.act(t, t.turn, { type: t.board.length ? 'check' : 'call' });
      }
    }
    assert.deepStrictEqual(at, [10, 20], 'every tenth hand');
    assert.deepStrictEqual(atO, [4, 8, 12, 16, 20], 'once round the table');
  }

  // The big blind antes for everyone: one big blind more from the big blind, dead.
  {
    const s = poker.create({ ante: 'bb', sb: 10 }, names(4), C.seeded(4));
    assert.deepStrictEqual([s.players[s.bbSeat].bet, s.players[s.bbSeat].total, s.players[s.bbSeat].chips, s.bbAnte, s.currentBet, s.ante], [20, 20, 960, 20, 20, 0]);
    assert.strictEqual(s.players.reduce((t, p) => t + p.total, 0) + s.bbAnte, 50, 'the blinds and one ante');
    assert(s.log[s.log.length - 1].includes('Blinds 10/20, Big Blind Ante 20'));
    // Everyone calls and checks to the end: the ante is won with the pot, not handed back as a bet nobody matched.
    for (let k = 0; k < 80 && !s.result; k++) if (s.turn != null) poker.act(s, s.turn, { type: 'call' }); else poker.advance(s);
    assert(s.result && !s.log.some((l) => /Nobody Could Match/.test(l)), 'the ante goes with the pot');
    assert.strictEqual(s.result.pots.reduce((t, p) => t + p.amount, 0), 100);
  }
  // Fixed limit with a straddle: a raise before the flop is one big blind, and it reopens the betting.
  {
    const s = poker.create({ limit: 'fixed', straddle: 'utg', sb: 10 }, names(5), C.seeded(5));
    const first = s.turn; poker.act(s, first, { type: 'call' });
    const raiser = s.turn; poker.act(s, raiser, { type: 'raise', amount: 60 });
    while (s.turn !== first) poker.act(s, s.turn, { type: 'call' });
    assert.strictEqual(poker.view(s, first).actions.canRaise, true, 'the caller may raise again');
  }

  // Run it twice: two players all-in before the flop, the first board to one and the second to the
  // other, each takes half the pot.
  {
    const s = poker.create({ runout: 'twice', chips: 1000, sb: 10 }, names(2), C.seeded(6));
    const [a, b] = [s.sbSeat, s.bbSeat];
    s.players[a].hole = ['AS', 'AH']; s.players[b].hole = ['KS', 'KH'];
    poker.act(s, s.turn, { type: 'raise', amount: 1000 });
    poker.act(s, s.turn, { type: 'call' });
    // Popped from the end: each street of the first board, then the same street of the second.
    s.deck = ['QD', 'QC'].concat(['2C', '7D', '9S', 'KD', '3C', '8H', '4H', '5S', '6C', '2D'].reverse());
    while (s.phase !== 'handOver') poker.advance(s);
    assert.deepStrictEqual([s.board, s.board2], [['2C', '7D', '9S', '4H', '6C'], ['KD', '3C', '8H', '5S', '2D']], 'two whole boards');
    assert.deepStrictEqual(s.result.pots.map((p) => [p.amount, p.winners, p.board]), [[1000, [a], 1], [1000, [b], 2]], 'half the pot on each board');
    assert.deepStrictEqual([s.players[a].chips, s.players[b].chips], [1000, 1000]);
    assert.deepStrictEqual([s.result.hands[a], s.result.hands2[b]], ['Pair of Aces', 'Three Kings']);
    assert(s.log.includes('All-In: The Board Is Run Twice') && s.log.some((l) => l === `${s.names[b]} Wins 1000 on the Second Board With Three Kings`));
  }

  // Side pots across two boards: three stacks all-in before the flop; every pot two players or more
  // can win is halved between the boards, the bet nobody matched goes back whole, and not a chip is lost.
  let backs = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = poker.create({ runout: 'twice', chips: 1000, sb: 5 }, names(3), C.seeded(seed));
    [200, 600, 1000].forEach((c, i) => { s.players[i].chips = c; });
    s.phase = 'handOver'; poker.next(s); // a new hand from these stacks
    while (s.turn != null) { const L = poker.view(s, s.turn).actions; poker.act(s, s.turn, L.canRaise ? { type: 'raise', amount: L.maxTo } : { type: 'call' }); }
    while (s.auto) poker.advance(s); // (to the end of the hand, or of the game)
    assert(s.board2 && s.board2.length === 5, 'run twice');
    const want = [];
    poker.sidePots(s).forEach((pot, idx, all) => {
      if (pot.eligible.length === 1 && idx > 0) { want.push([pot.amount, null]); backs++; } else { const half = Math.floor(pot.amount / 2); want.push([pot.amount - half, 1], [half, 2]); }
    });
    assert.deepStrictEqual(s.result.pots.map((p) => [p.amount, p.returned ? null : p.board]), want, 'each pot halved between the boards (the odd chip to the first), a bet nobody matched back whole');
    assert(want.length >= 4, 'a main pot and a side pot');
    for (const p of s.result.pots.filter((x) => x.board)) {
      const b = p.board === 1 ? s.board : s.board2;
      const sc = (i) => poker.best(s.opts, s.players[i].hole, b);
      const all = s.players.map((q, i) => i).filter((i) => !s.players[i].folded);
      assert(p.winners.every((w) => all.every((i) => poker.cmp(sc(w), sc(i)) >= 0 || s.players[i].total < s.players[w].total)), 'each half to the best hand on its own board');
    }
    assert.strictEqual(s.players.reduce((t, p) => t + p.chips, 0), 1800, 'every chip accounted for');
  }
  assert(backs > 5, `a bet nobody could match, run twice (${backs})`);

  // Buying back in: a player out of chips is staked again at the next hand, and what each has come to
  // is their chips less the stakes bought back in with.
  {
    const s = poker.create({ rebuy: 'buy', hands: 30, chips: 500 }, names(3), C.seeded(8));
    s.players[1].chips += s.players[0].chips + s.players[0].total; s.players[0].chips = 0; s.players[0].total = 0;
    s.phase = 'handOver'; poker.next(s);
    assert.deepStrictEqual([s.rebuys[0], s.players[0].out, s.players[0].chips + s.players[0].total], [1, false, 500], 'bought back in for the starting chips');
    assert(s.log.includes(`${s.names[0]} Ran Out of Chips and Bought Back In`));
    s.rebuys = [2, 0, 1]; s.players.forEach((p, i) => { p.chips = [900, 400, 200][i]; });
    assert.deepStrictEqual([0, 1, 2].map((i) => poker.score(s, i)), [-100, 400, -300]);
    const old = poker.create({ chips: 500 }, names(3), C.seeded(8));
    delete old.rebuys;
    assert.strictEqual(poker.score(old, 0), old.players[0].chips, 'a game saved before: its chips');
  }
  console.log(`poker    ok  house rules: games saved before play as they did; 5- and 6-Card Omaha, straddle, bomb pots, big blind ante, run it twice (${twice} boards, side pots across both), buy back in (${rebought} buy-backs), ${games} games`);
}

// Omaha Hi-Lo, Pineapple and Crazy Pineapple (8 December 2026): the pot split high and low, eight or
// better, and a hole card thrown away before any betting, before the flop or before the turn.
{
  const hl = poker.normalise({ style: 'omahahilo' });
  assert.deepStrictEqual([hl.hole, hl.exactlyTwo, hl.limit, hl.split, hl.discard], [4, true, 'pot', 'hilo', 'none'], 'Omaha Hi-Lo: four cards, exactly two, pot-limit');
  const pine = poker.normalise({ style: 'pineapple' }), crazy = poker.normalise({ style: 'crazypineapple' });
  assert.deepStrictEqual([pine.hole, pine.exactlyTwo, pine.limit, pine.discard, crazy.hole, crazy.discard], [3, false, 'no', 'deal', 3, 'flop']);
  // A game saved before (no split, no discard) and the rules that cannot have them: the game as it was.
  const old = poker.normalise({ style: 'custom', hole: 4 });
  assert.deepStrictEqual([old.split, old.discard], ['hi', 'none'], 'a game saved before splits nothing and throws nothing away');
  assert.deepStrictEqual([poker.normalise({ hole: 2, discard: 'deal' }).discard, poker.normalise({ deck: 'short', split: 'hilo' }).split, poker.normalise({ discard: 'later' , hole: 3 }).discard], ['none', 'hi', 'none'], 'no throwing away from two cards, no low in the short deck');

  // The low: five different ranks, eight or lower, aces low; straights and flushes do not spoil it.
  const low = (o, hole, board) => { const l = poker.lowOf(o, hole, board); return l ? poker.describeLow(l) : null; };
  assert.strictEqual(low(hl, ['AS', '3D', 'KH', 'KD'], ['4C', '6H', '8D', '2C', 'QS']), '6-4-3-2-A Low', 'the three lowest other ranks on the board with two of your own');
  assert.strictEqual(low(hl, ['AS', '2D', 'KH', 'KD'], ['3C', '5H', '8D', 'JC', 'QS']), '8-5-3-2-A Low');
  assert.strictEqual(low(hl, ['AS', 'AD', 'KH', 'KD'], ['3C', '5H', '8D', '2C', 'QS']), null, 'two low cards of one rank are no low');
  assert.strictEqual(low(hl, ['AS', '2D', '3H', '4D'], ['5C', '5H', 'KD', 'KC', '9S']), null, 'the board needs three different low ranks');
  assert.strictEqual(low(hl, ['AS', '2D', '3H', '4D'], ['5C', '6H', '7D', 'KC', '9S']), '7-6-5-2-A Low', 'exactly two of your own, even with four low ones, and all three of the board');
  assert.strictEqual(low(hl, ['2H', '3H', 'KD', 'QC'], ['AH', '4H', '5H', '9S', 'TD']), '5-4-3-2-A Low', 'a wheel that is also a straight flush is still the best low');
  assert.strictEqual(poker.describe(poker.best(hl, ['2H', '3H', 'KD', 'QC'], ['AH', '4H', '5H', '9S', 'TD'])), 'Straight Flush, Five High', '...and the high hand too');
  assert.strictEqual(low(hl, ['9S', 'TD', 'KH', 'KD'], ['AC', '2H', '3D', '4C', '5S']), null, 'no low without two low cards of your own');
  const any = poker.normalise({ split: 'hilo' });
  assert.strictEqual(low(any, ['AS', '7D'], ['2C', '3H', '8D', '6C', 'KS']), '7-6-3-2-A Low', "Hold'em Hi-Lo: any five of the seven");
  assert(poker.cmpLow([7, 5, 4, 2, 1], [7, 6, 3, 2, 1]) > 0 && poker.cmpLow([8, 4, 3, 2, 1], [7, 6, 5, 4, 3]) < 0, 'lows compared from the top card down');

  // Showdowns, set by hand: everyone checks to the end on a board and with cards of our choosing.
  const showdown = (n, holes, board, stacks, o) => {
    const s = poker.create(Object.assign({ style: 'omahahilo', chips: 1000, sb: 5 }, o), names(n), C.seeded(2));
    if (stacks) { stacks.forEach((c, i) => { s.players[i].chips = c; }); s.phase = 'handOver'; poker.next(s); }
    holes.forEach((h, i) => { s.players[i].hole = h.slice(); });
    s.deck = [board[4], 'XX', board[3], 'XX', board[2], board[1], board[0], 'XX']; // dealt from the end, a burn before each street
    for (let k = 0; k < 200 && s.phase !== 'handOver' && s.phase !== 'gameOver'; k++) {
      if (s.auto) poker.advance(s);
      else { const L = poker.view(s, s.turn).actions; poker.act(s, s.turn, stacks && L.canRaise ? { type: 'raise', amount: L.maxTo } : { type: 'call' }); }
    }
    assert.deepStrictEqual(s.board, board, 'the board as set');
    return s;
  };
  const total = (s) => s.players.reduce((t, p) => t + p.chips, 0);
  // High to one, low to another: half each.
  {
    const s = showdown(2, [['KS', 'KD', 'QH', 'JC'], ['AS', '2D', '9H', '9C']], ['KH', '3C', '7D', '8S', 'TD']);
    assert.deepStrictEqual(s.result.pots.map((p) => [p.amount, p.winners, p.half]), [[10, [0], 'high'], [10, [1], 'low']], 'half to the high hand, half to the low');
    assert.deepStrictEqual([s.result.hands[0], s.result.lows[1], s.result.lows[0]], ['Three Kings', '8-7-3-2-A Low', null]);
    assert(s.log.includes(`${s.names[0]} Wins 10 With Three Kings`) && s.log.includes(`${s.names[1]} Wins 10 With 8-7-3-2-A Low`));
  }
  // No low on the board: the high hand takes it all.
  {
    const s = showdown(2, [['KS', 'KD', 'QH', 'JC'], ['AS', '2D', '9H', '9C']], ['KH', '3C', 'JD', 'QS', 'TD']);
    assert.deepStrictEqual(s.result.pots.map((p) => [p.amount, p.winners, !!p.noLow]), [[20, [0], true]], 'no low: the high hand scoops');
    assert(s.log.some((l) => /Wins 20 With .*: No Low Hand$/.test(l)));
  }
  // One player best both ways scoops; a tie for low quarters the pot; the odd chip goes high.
  {
    const s = showdown(2, [['AS', '2S', 'KS', '9D'], ['KD', 'QH', 'JC', 'TC']], ['3S', '4S', '8S', 'KH', 'QD']);
    assert.deepStrictEqual(s.result.pots.map((p) => [p.amount, p.winners, !!p.scoop]), [[20, [0], true]], 'the nut flush and the low: a scoop');
    assert(s.log.includes(`${s.names[0]} Scoops 20 With a Flush, Ace High and 8-4-3-2-A Low`));
    const q = showdown(3, [['KS', 'KD', 'QH', 'JC'], ['AS', '2D', '9H', '9C'], ['AH', '2C', 'TH', 'TS']], ['KH', '3C', '7D', '8S', 'JD']);
    assert.deepStrictEqual(q.result.pots.map((p) => [p.amount, p.winners, p.half]), [[15, [0], 'high'], [15, [1, 2], 'low']], 'two equal lows share the low half');
    assert.strictEqual(total(q), 3000);
    const lows = [1, 2].map((i) => q.players[i].chips - (1000 - q.players[i].total)).sort();
    assert.deepStrictEqual([lows[0] + lows[1], Math.abs(lows[0] - lows[1]) <= 1], [15, true], 'a quarter each, the odd chip to one of them');
    // With antes of 5 the pot is 45: 23 to the high half, 22 to the low, 11 to each low.
    const odd = showdown(3, [['KS', 'KD', 'QH', 'JC'], ['AS', '2D', '9H', '9C'], ['AH', '2C', 'TH', 'TS']], ['KH', '3C', '7D', '8S', 'JD'], null, { ante: 1 });
    assert.deepStrictEqual(odd.result.pots.map((p) => [p.amount, p.winners, p.half]), [[23, [0], 'high'], [22, [1, 2], 'low']], 'the odd chip goes to the high half');
    assert.strictEqual(total(odd), 3000);
  }
  // Side pots are each split high and low: three stacks all-in.
  {
    const s = showdown(3, [['KS', 'KD', 'QH', 'JC'], ['AS', '2D', '9H', '9C'], ['AH', '3D', 'QS', 'QC']], ['KH', '4C', '7D', '8S', 'JD'], [300, 600, 1000]);
    const pots = poker.sidePots(s);
    assert(s.result.pots.length >= 3, 'a main pot and a side pot, each in halves');
    assert.strictEqual(total(s), 1900);
    // The main pot (all three): high to seat 0, low to seat 1 (8-7-4-2-A beats 8-7-4-3-A).
    assert.deepStrictEqual(s.result.pots.slice(0, 2).map((p) => [p.amount, p.winners, p.half]), [[450, [0], 'high'], [450, [1], 'low']], 'the main pot split high and low');
    assert.deepStrictEqual(s.result.pots.slice(2, 4).map((p) => [p.amount, p.winners, p.half]), [[300, [2], 'high'], [300, [1], 'low']], 'the side pot split high and low between the two in it');
    assert(pots.length >= 2);
  }
  // Run twice in Hi-Lo: each board's half split high and low again; not a chip lost.
  for (let seed = 1; seed <= 12; seed++) {
    const s = poker.create({ style: 'omahahilo', runout: 'twice', chips: 1000, sb: 5 }, names(3), C.seeded(seed));
    [200, 600, 1000].forEach((c, i) => { s.players[i].chips = c; });
    s.phase = 'handOver'; poker.next(s);
    while (s.turn != null) { const L = poker.view(s, s.turn).actions; poker.act(s, s.turn, L.canRaise ? { type: 'raise', amount: L.maxTo } : { type: 'call' }); }
    while (s.auto) poker.advance(s);
    assert.strictEqual(total(s), 1800, 'run twice in Hi-Lo: every chip accounted for');
    if (s.result.lows2) assert(Object.keys(s.result.lows2).length === 3);
  }
  // What the table is shown: your own low as it is made.
  {
    const s = poker.create({ style: 'omahahilo' }, names(2), C.seeded(3));
    s.players[0].hole = ['AS', '2D', 'KH', 'KD']; s.board = ['3C', '5H', '8D'];
    assert.strictEqual(poker.view(s, 0).myLow, '8-5-3-2-A Low');
    assert.strictEqual(poker.view(poker.create({}, names(2), C.seeded(3)), 0).myLow, null, 'none without Hi-Lo');
  }
  // The computer values a low: A-2-3-K is worth more split, K-Q-J-T less.
  {
    const hiO = poker.normalise({ style: 'omaha' });
    const e = (o, h) => poker.equity(o, h, [], 1, 1500, C.seeded(1));
    assert(e(hl, ['AS', '2D', '3H', 'KC']) > e(hiO, ['AS', '2D', '3H', 'KC']) + 0.05, 'an ace-two is worth more at Hi-Lo');
    assert(e(hl, ['KS', 'QD', 'JH', 'TC']) < e(hiO, ['KS', 'QD', 'JH', 'TC']) - 0.03, 'and four high cards less');
  }

  // Pineapple: the cards are dealt, the blinds go in, and everyone throws one away before any betting.
  {
    const s = poker.create({ style: 'pineapple', sb: 10 }, names(4), C.seeded(11));
    assert.strictEqual(s.phase, 'discard');
    assert.deepStrictEqual(poker.pending(s), [0, 1, 2, 3], 'everyone at once');
    assert(s.players.every((p) => p.hole.length === 3) && s.currentBet === 20 && s.turn == null, 'three cards each, the blinds in, nobody to bet yet');
    const v = poker.view(s, 1);
    assert(v.players[1].toss && v.players[0].hole === null && v.actions === null, 'each sees only their own cards, and has a card to throw');
    assert.throws(() => poker.act(s, 1, { type: 'discard', card: s.players[0].hole[0] }), /Choose one of your cards/i);
    assert.throws(() => poker.act(s, 1, { type: 'call' }), /Choose one of your cards/i);
    const gone = s.players[1].hole[2];
    poker.act(s, 1, { type: 'discard', card: gone });
    assert.throws(() => poker.act(s, 1, { type: 'discard', card: s.players[1].hole[0] }), /already thrown/i);
    assert.deepStrictEqual([s.players[1].hole.length, s.players[1].hole.includes(gone), poker.pending(s)], [2, false, [0, 2, 3]]);
    for (const i of [0, 2, 3]) poker.act(s, i, poker.bot(s, i));
    assert.strictEqual(s.phase, 'preflop');
    assert.strictEqual(s.turn, (s.bbSeat + 1) % 4, 'then the betting, from under the gun');
    assert(s.log.includes('Everyone Has Thrown Away a Card'));
    assert.strictEqual(poker.say(s, 0, { type: 'discard', card: 'TH' }), 'Threw Away the 10♥');
  }
  // Before the flop (after the first betting), and Crazy Pineapple's after the betting on the flop.
  for (const [discard, at] of [['preflop', 0], ['flop', 3]]) {
    const s = poker.create({ style: 'pineapple', discard }, names(3), C.seeded(12));
    assert.strictEqual(s.phase, 'preflop');
    let tossed = false;
    for (let k = 0; k < 100 && s.phase !== 'handOver'; k++) {
      if (s.phase === 'discard') {
        assert.strictEqual(s.board.length, at, `thrown away with ${at} cards on the board (${discard})`);
        assert(s.players.every((p) => p.bet === s.currentBet), 'once the betting is done');
        for (const i of poker.pending(s)) poker.act(s, i, poker.bot(s, i));
        tossed = true;
        assert.strictEqual(s.board.length, at, 'and the next cards only after');
      } else if (s.auto) poker.advance(s);
      else poker.act(s, s.turn, { type: 'call' });
    }
    assert(tossed && s.result.showdown && s.players.every((p) => p.hole.length === 2), 'two cards each at the showdown');
  }
  assert.strictEqual(poker.create({ style: 'crazypineapple' }, names(3), C.seeded(1)).opts.discard, 'flop');
  // A quiet player's card is thrown for them (never a fold); a bomb pot throws before the flop too.
  {
    const s = poker.create({ style: 'pineapple' }, names(2), C.seeded(13));
    const m = poker.idleMove(s, 0);
    assert(m.type === 'discard' && s.players[0].hole.includes(m.card));
    assert.strictEqual(poker.slow(s, 0), false);
    const b = poker.create({ style: 'pineapple', bomb: 'orbit' }, names(2), C.seeded(13));
    for (let k = 0; k < 6; k++) { while (b.phase !== 'handOver') { if (b.auto) poker.advance(b); else if (b.phase === 'discard') { assert.strictEqual(b.board.length, 0); for (const i of poker.pending(b)) poker.act(b, i, poker.bot(b, i)); } else poker.act(b, b.turn, { type: 'call' }); } poker.next(b); }
  }
  // The computer throws away the card that fits least.
  {
    const s = poker.create({ style: 'pineapple' }, names(4), C.seeded(3));
    s.players[0].hole = ['AS', 'AH', '7C'];
    assert.strictEqual(poker.bot(s, 0).card, '7C', 'keeps the aces');
    s.players[0].hole = ['KS', 'QS', '2D'];
    assert.strictEqual(poker.bot(s, 0).card, '2D');
  }
  // A game saved before the throw existed (no discard, no split in its rules; no `discarded`) plays
  // exactly as one with them at their defaults.
  {
    const play = (strip) => {
      const s = poker.create({ chips: 500, sb: 25 }, names(4), C.seeded(77));
      if (strip) { delete s.opts.split; delete s.opts.discard; delete s.discarded; }
      for (let g = 0; s.phase !== 'gameOver' && g < 100000; g++) {
        if (s.auto) poker.advance(s); else if (s.phase === 'handOver') { poker.next(s); if (strip) delete s.discarded; } else { const p = poker.pending(s)[0]; poker.act(s, p, poker.bot(s, p)); }
      }
      return s.log;
    };
    assert.deepStrictEqual(play(true), play(false), 'a game saved before plays as it did');
  }
  // Whole games: chips always add up, and every card is thrown away by the turn.
  let hands = 0, halves = 0, scoops = 0, noLows = 0;
  const NEW = [{ style: 'omahahilo' }, { style: 'pineapple' }, { style: 'crazypineapple' }, { style: 'pineapple', discard: 'preflop', runout: 'twice' },
    { style: 'omahahilo', runout: 'twice', bomb: 'orbit' }, { style: 'crazypineapple', split: 'hilo', limit: 'fixed' }, { style: 'omaha5', discard: 'flop', split: 'hilo' }];
  for (let g = 0; g < NEW.length * 2; g++) {
    const rules = NEW[g % NEW.length], n = Math.min(poker.seats(rules), 2 + (g % 6));
    const s = poker.create(Object.assign({ chips: 600, sb: 10, blindsUp: 6 }, rules), names(n), C.seeded(900 + g));
    for (let guard = 0; s.phase !== 'gameOver'; guard++) {
      assert(guard < 100000, 'the game finishes');
      if (s.auto) poker.advance(s);
      else if (s.phase === 'handOver') {
        hands++; for (const p of s.result.pots) { if (p.half === 'low') halves++; if (p.scoop) scoops++; if (p.noLow) noLows++; }
        poker.next(s);
      } else { const pend = poker.pending(s); assert(pend.length, 'somebody to move'); poker.act(s, pend[0], poker.bot(s, pend[0])); }
      const sum = total(s) + (s.result ? 0 : s.players.reduce((t, p) => t + p.total, 0) + (s.bbAnte || 0));
      assert.strictEqual(sum, n * 600, `chips add up (${JSON.stringify(rules)})`);
      if (s.opts.discard !== 'none' && (s.phase === 'turn' || s.phase === 'river')) assert(s.players.every((p) => p.out || p.folded || p.hole.length === s.opts.hole - 1), 'everyone has thrown a card away by the turn');
    }
  }
  assert(halves > 10 && scoops > 3 && noLows > 3, `Hi-Lo came up (${halves} low halves, ${scoops} scoops, ${noLows} pots with no low)`);
  console.log(`poker    ok  Omaha Hi-Lo (lows, halves, quarters, the odd chip, side pots, scoops), Pineapple and Crazy Pineapple (the throw at each time), ${hands} hands`);
}

// ---------- shed ----------
{
  const S = shed;
  // A table set by hand: seat 0 to play, with the given hand and pile.
  const table = (opts, hand, pile, n) => {
    const s = S.create(Object.assign({ players: n || 3, swap: false, challenge: false }, opts), names(n || 3), C.seeded(7));
    s.turn = 0; s.dir = 1; s.pile = pile.slice(); s.stock = [];
    s.hands = s.names.map((_, i) => (i === 0 ? hand.slice() : ['4C', '5C', '6C'].map((c) => c[0] + 'CDHS'[i])));
    s.up = s.names.map(() => []); s.down = s.names.map((_, i) => ['9C', '9D', '9H', '9S'].slice(i, i + 1));
    return s;
  };
  const play = (s, ...cards) => S.act(s, s.turn, { type: 'play', cards });
  let s;

  // Equal or higher; a 2 and a 10 go on anything; a 2 lets anything follow.
  s = table({}, ['5S', 'KS', '2S', 'TS'], ['9C']);
  assert.throws(() => play(s, '5S'), /too low/i);
  assert.throws(() => S.act(s, 0, { type: 'pickup' }), /can play/i, 'a player who can play has to');
  play(s, '2S'); assert.strictEqual(s.turn, 1); assert(S.canPlay(s, '4D'), 'anything follows a 2');
  s = table({}, ['TS', '4S'], ['AC', 'KC']);
  play(s, 'TS');
  assert.deepStrictEqual([s.pile.length, s.burnt, s.turn], [0, 3, 0], 'a 10 burns the pile and the same player goes again');
  s = table({ burnAgain: false }, ['TS', '4S'], ['AC']);
  play(s, 'TS'); assert.strictEqual(s.turn, 1);

  // Four of a kind burns, whoever laid them.
  s = table({}, ['9S', '9H', 'KD'], ['4C', '9C', '9D']);
  play(s, '9S', '9H'); assert.deepStrictEqual([s.pile.length, s.turn], [0, 0]);
  assert.throws(() => play(table({}, ['9S', 'KH'], ['4C']), '9S', 'KH'), /same rank/i);

  // House rules. 8: the next player misses a go, one for each 8.
  s = table({}, ['8S', '8H', 'KD'], ['4C'], 4);
  play(s, '8S'); assert.strictEqual(s.turn, 2);
  s = table({}, ['8S', '8H', 'KD'], ['4C'], 4);
  play(s, '8S', '8H'); assert.strictEqual(s.turn, 3);
  s = table({ stack: false }, ['8S', '8H', 'KD'], ['4C'], 4);
  play(s, '8S', '8H'); assert.strictEqual(s.turn, 2);
  s = table({}, ['8S', 'KD'], ['4C'], 2);
  play(s, '8S'); assert.strictEqual(s.turn, 0, 'with two players an 8 is another go');
  // Jack: play changes direction; two together change it back.
  s = table({}, ['JS', 'JH', 'KD'], ['4C'], 4);
  play(s, 'JS'); assert.deepStrictEqual([s.dir, s.turn], [-1, 3]);
  s = table({}, ['JS', 'JH', 'KD'], ['4C'], 4);
  play(s, 'JS', 'JH'); assert.deepStrictEqual([s.dir, s.turn], [1, 1]);
  s = table({}, ['JS', 'KD'], ['4C'], 2);
  play(s, 'JS'); assert.strictEqual(s.turn, 1, 'with two players a Jack is just a Jack');
  // 7: the next player goes lower.
  s = table({}, ['7S', 'KD'], ['4C']);
  play(s, '7S');
  assert(S.canPlay(s, '6D') && S.canPlay(s, '7D') && !S.canPlay(s, '8D') && S.canPlay(s, 'TD') && S.canPlay(s, '2D') && S.canPlay(s, '3D'));
  // 3: copies the card beneath, and what it does.
  s = table({}, ['3S', 'KD'], ['4C', '8C'], 4);
  play(s, '3S'); assert.strictEqual(s.turn, 2, 'a 3 on an 8 is miss a go');
  assert(!S.canPlay(s, '7D') && S.canPlay(s, '8D'));
  s = table({}, ['3S', 'KD'], ['4C', 'JC'], 4);
  play(s, '3S'); assert.strictEqual(s.turn, 3, 'a 3 on a Jack changes direction');
  s = table({}, ['3S', 'KD'], ['4C', '7C']);
  play(s, '3S'); assert(!S.canPlay(s, '9D') && S.canPlay(s, '5D'), 'a 3 on a 7 still asks for lower');
  s = table({ three: 'value' }, ['3S', 'KD'], ['4C', '8C'], 4);
  play(s, '3S'); assert.strictEqual(s.turn, 1, 'copying the card only: nobody misses a go');
  assert(!S.canPlay(s, '7D'));
  s = table({ three: 'value' }, ['3S', 'KD'], ['4C', '7C']);
  play(s, '3S'); assert(S.canPlay(s, '9D') && !S.canPlay(s, '5D'));
  s = table({}, ['3S', 'KD'], []);
  play(s, '3S'); assert(S.canPlay(s, '4D'), 'a 3 on an empty pile asks for nothing');
  // 3s and four of a kind.
  s = table({}, ['3S', 'KD'], ['9C', '9D', '9H']);
  play(s, '3S'); assert.strictEqual(s.pile.length, 4, 'a 3 is not the fourth 9');
  s = table({}, ['9S', 'KD'], ['9C', '9D', '3H', '9H']);
  play(s, '9S'); assert.strictEqual(s.pile.length, 5, 'and a 3 in the middle breaks up four 9s: a burn needs four in a row');
  s = table({}, ['9S', '9H', 'KD'], ['9C', '9D', '3H']);
  play(s, '9S', '9H'); assert.strictEqual(s.pile.length, 5, 'however the four are laid');
  s = table({}, ['9S', 'KD'], ['3H', '9C', '9D', '9H']);
  play(s, '9S'); assert.strictEqual(s.pile.length, 0, 'four 9s in a row burn, whatever lies under them');
  s = table({ threeBurn: true }, ['3S', 'KD'], ['9C', '9D', '9H']);
  play(s, '3S'); assert.strictEqual(s.pile.length, 0, 'the other setting: a 3 counts as the card it copies');
  s = table({ threeBurn: true }, ['9S', 'KD'], ['KC', '9C', '3D', '9H']);
  play(s, '9S'); assert.strictEqual(s.pile.length, 0);
  s = table({ threeBurn: true }, ['9S', 'KD'], ['KC', '9C', '3D']);
  play(s, '9S'); assert.strictEqual(s.pile.length, 4, 'three is not four');
  s = table({}, ['3S', '3D', 'KD'], ['9C', '3C', '3H']);
  play(s, '3S', '3D'); assert.strictEqual(s.pile.length, 0, 'four 3s burn');
  // Standard rules: none of those cards do anything, and the pile may be picked up by choice.
  s = table({ style: 'standard' }, ['8S', 'JS', '7S', '3S'], ['4C'], 4);
  play(s, '8S'); assert.strictEqual(s.turn, 1);
  assert.throws(() => S.act(table({ style: 'standard' }, ['3S', 'KD'], ['4C']), 0, { type: 'play', cards: ['3S'] }), /too low/i);
  s = table({ style: 'standard' }, ['KS', 'AS'], ['4C', '5C']);
  assert(S.view(s, 0).my.mayTake);
  S.act(s, 0, { type: 'pickup' }); assert.deepStrictEqual([s.hands[0].length, s.turn], [4, 1]);
  s = table({ style: 'standard' }, ['KS', 'AS'], []);
  assert.throws(() => S.act(s, 0, { type: 'pickup' }), /nothing to pick up/i);
  s = table({ mustPlay: false }, [], ['4C']); s.up[0] = ['5S', '9H'];
  S.act(s, 0, { type: 'pickup' }); assert.deepStrictEqual([s.hands[0], s.up[0].length], [['4C'], 2], 'picking up by choice takes the pile alone');

  // Picking up, and the turn passing on.
  s = table({}, ['5S', '6S'], ['4C', 'KC']);
  S.act(s, 0, { type: 'pickup' });
  assert.deepStrictEqual([s.hands[0].length, s.pile.length, s.turn], [4, 0, 1]);
  // The hand is topped up to three from the stock.
  s = table({}, ['5S', '5H', '6S'], ['4C']); s.stock = ['AC', 'AD', 'AH'];
  play(s, '5S', '5H'); assert.deepStrictEqual([s.hands[0].length, s.stock.length], [3, 1]);
  // Face-up cards: played once the hand is gone; stuck, the cards tried come up with the pile.
  s = table({}, [], ['KC']); s.up[0] = ['5S', '5H', '6S'];
  assert.throws(() => S.act(s, 0, { type: 'pickup' }), /Choose a card/i);
  assert.throws(() => S.act(s, 0, { type: 'pickup', cards: ['5S', '6S'] }), /same rank/i);
  S.act(s, 0, { type: 'pickup', cards: ['5S', '5H'] });
  assert.deepStrictEqual([s.hands[0].sort(), s.up[0], s.turn], [['5H', '5S', 'KC'], ['6S'], 1]);
  s = table({ takeUp: false }, [], ['KC']); s.up[0] = ['5S', '5H', '6S'];
  S.act(s, 0, { type: 'pickup' }); assert.deepStrictEqual([s.hands[0], s.up[0].length], [['KC'], 3]);
  s = table({}, [], ['6C']); s.up[0] = ['5S', '9H'];
  assert.throws(() => S.act(s, 0, { type: 'pickup', cards: ['5S'] }), /can play/i);
  // Face-down cards: turned over unseen; one that will not go comes up with the pile.
  s = table({}, [], ['KC']); s.down[0] = ['5S', 'AS'];
  assert.throws(() => S.act(s, 0, { type: 'play', cards: ['AS'] }), /face-down/i);
  S.act(s, 0, { type: 'flip', i: 0 });
  assert.deepStrictEqual([s.hands[0].sort(), s.down[0], s.turn], [['5S', 'KC'], ['AS'], 1]);
  s = table({}, [], ['KC']); s.down[0] = ['5S', 'AS'];
  S.act(s, 0, { type: 'flip', i: 1 });
  assert.deepStrictEqual([s.pile, s.down[0], s.turn], [['KC', 'AS'], ['5S'], 1]);
  assert.strictEqual(S.view(s, 1).down[0], 1, 'face-down cards are only ever counted');
  assert(!JSON.stringify(S.view(s, 1)).includes('5S'), 'and never sent');
  // Going out on any card, and the last player left is the Shed.
  s = table({}, ['TS'], ['KC'], 2); s.down[0] = [];
  play(s, 'TS');
  assert.deepStrictEqual([s.phase, s.out, s.shed, s.winners], ['gameOver', [0], 1, [0]]);
  assert.deepStrictEqual(S.view(s, 0).left.down, s.down[1], 'at the end the Shed\'s face-down cards are turned up for everyone');
  assert.strictEqual(S.view(table({}, ['4S'], []), 1).left, null, 'and not before');
  s = table({}, ['8S'], ['4C'], 3); s.down[0] = [];
  play(s, '8S');
  assert.deepStrictEqual([s.out, s.turn], [[0], 2], 'an 8 played as a last card still makes the next player miss a go');

  // Before play: swapping, then the player on the dealer's left starts (or the lowest card).
  s = S.create({ players: 3 }, names(3), C.seeded(3));
  assert.deepStrictEqual([s.phase, S.pending(s)], ['swap', [0, 1, 2]]);
  const [h, u] = [s.hands[0][0], s.up[0][1]];
  S.act(s, 0, { type: 'swap', hand: h, up: u });
  assert(s.hands[0].includes(u) && s.up[0].includes(h));
  // Ready can be taken back while someone else is still choosing, and the cards swapped again.
  assert(!S.mayAlso(s, 0, { type: 'unready' }), 'not ready: nothing to take back');
  assert.throws(() => S.act(s, 0, { type: 'unready' }), /not ready/i);
  S.act(s, 0, { type: 'ready' });
  assert.deepStrictEqual(S.pending(s), [1, 2]);
  assert(S.mayAlso(s, 0, { type: 'unready' }) && !S.mayAlso(s, 0, { type: 'swap' }) && !S.mayAlso(s, 1, { type: 'unready' }), 'only Ready, and only by the player who is');
  assert.throws(() => S.act(s, 0, { type: 'swap', hand: s.hands[0][0], up: s.up[0][0] }), /you are ready/i);
  S.act(s, 0, { type: 'unready' });
  assert.deepStrictEqual([s.phase, S.pending(s), s.ready], ['swap', [0, 1, 2], [false, false, false]]);
  S.act(s, 0, { type: 'swap', hand: u, up: h });
  assert(s.hands[0].includes(h) && s.up[0].includes(u), 'swapped back after taking Ready back');
  for (const i of [0, 1, 2]) S.act(s, i, i ? S.bot(s, i) : { type: 'ready' });
  assert.deepStrictEqual([s.phase, s.turn], ['play', (s.dealer + 1) % 3]);
  assert(!S.mayAlso(s, 0, { type: 'unready' }), 'not once the game has begun');
  s = S.create({ players: 3, style: 'standard', swap: false }, names(3), C.seeded(3));
  const low = (seat) => Math.min(99, ...s.hands[seat].concat(s.up[seat]).filter((c) => !'2T'.includes(c[0])).map((c) => C.rv(c)));
  assert(low(s.turn) <= Math.min(low(0), low(1), low(2)), 'the lowest card starts');
  s = S.create({ players: 3, style: 'standard' }, names(3), C.seeded(5));
  s.up = [['KC', 'KD', 'KH'], ['QC', '4D', 'QH'], ['JC', 'JD', 'JH']]; s.hands = [['3C', 'AC', 'AD'], ['9C', '9D', '9H'], ['8C', '8D', '8H']];
  for (const i of [0, 1, 2]) S.act(s, i, { type: 'ready' });
  assert.strictEqual(s.turn, 0, 'a 3 in a hand comes before a 4 showing');

  // Challenging a missed go (on in House Rules): the players an 8 skips get a window in which one
  // of them may play an 8, or a 3 that copies it, and pass the miss on.
  assert.strictEqual(S.normalise({}).challenge, true, 'on in House Rules');
  assert.strictEqual(S.normalise({ style: 'standard' }).challenge, false);
  assert.strictEqual(S.normalise({ eight: false }).challenge, false, 'nothing to challenge when 8s are ordinary');
  const ch = (opts, hand, n) => table(Object.assign({ challenge: true }, opts), hand, ['4C'], n || 4);
  s = ch({}, ['8S', 'KD', 'KH']);
  play(s, '8S');
  assert.deepStrictEqual([s.turn, S.pending(s), s.grace.missed, s.grace.next], [null, [1], [1], 2], 'nobody plays while the miss can be challenged');
  assert.deepStrictEqual(S.timed(s), { id: 1, ms: 10000 }, 'ten seconds, timed by the table');
  assert.deepStrictEqual(S.view(s, 1).challenge, { can: [], from: 'hand' });
  assert.strictEqual(S.view(s, 2).challenge, null); assert.deepStrictEqual(S.view(s, 2).grace.waiting, [1]);
  assert.throws(() => S.act(s, 2, { type: 'play', cards: ['4H'] }), /not your turn/i, 'the next player waits');
  assert.throws(() => S.act(s, 0, { type: 'pass' }), /not your turn/i);
  assert.throws(() => S.act(s, 1, { type: 'play', cards: ['4D'] }), /challenge/i, 'nothing to challenge with');
  assert.deepStrictEqual(S.idleMove(s, 1), { type: 'pass' });
  S.act(s, 1, { type: 'pass' });
  assert.deepStrictEqual([s.turn, s.grace, S.timed(s)], [2, null, null], 'let go: the miss stands');
  s = ch({}, ['8S', 'KD', 'KH']); play(s, '8S'); S.timeUp(s);
  assert.deepStrictEqual([s.turn, s.grace], [2, null], 'time up: the miss stands');

  s = ch({}, ['8S', 'KD', 'KH']); s.hands[1] = ['8D', '5D', '3D'];
  play(s, '8S');
  assert.deepStrictEqual(S.view(s, 1).challenge.can, ['8D', '3D']);
  assert.throws(() => S.act(s, 1, { type: 'play', cards: ['5D'] }), /Only an 8 or a 3/i);
  S.act(s, 1, { type: 'play', cards: ['8D'] });
  assert.deepStrictEqual(s.pile.slice(-2), ['8S', '8D']);
  assert(/Bob Challenges With 8♦: .* Misses a Go/.test(s.log[s.log.length - 1]), s.log[s.log.length - 1]);
  assert.deepStrictEqual([s.turn, S.pending(s), s.grace.next, S.timed(s).id], [null, [2], 3, 2], 'the miss passes to the next player, who may challenge in turn');
  assert.strictEqual(s.last.challenge, true);
  S.act(s, 2, { type: 'pass' }); assert.strictEqual(s.turn, 3);

  s = ch({}, ['8S', 'KD', 'KH']); s.hands[1] = ['3D', '5D', '6D'];
  play(s, '8S'); S.act(s, 1, { type: 'play', cards: ['3D'] });
  assert.deepStrictEqual([s.pile.slice(-2), S.pending(s)], [['8S', '3D'], [2]], 'a 3 copies the 8 and what it does');
  s = ch({ three: 'value' }, ['8S', 'KD', 'KH']); s.hands[1] = ['3D', '5D', '6D'];
  play(s, '8S');
  assert.deepStrictEqual(S.view(s, 1).challenge.can, [], 'a 3 that copies the value only does not challenge');
  assert.throws(() => S.act(s, 1, { type: 'play', cards: ['3D'] }), /Play an 8 to challenge/i);

  // Two 8s skip two players, and either may challenge; play carries on from the challenger.
  s = ch({}, ['8S', '8H', 'KD']); s.hands[2] = ['8D', '5H', '6H'];
  play(s, '8S', '8H');
  assert.deepStrictEqual([S.pending(s), s.grace.next], [[1, 2], 3]);
  S.act(s, 1, { type: 'pass' }); assert.deepStrictEqual(S.pending(s), [2], 'one letting it go does not close it for the other');
  S.act(s, 2, { type: 'play', cards: ['8D'] });
  assert.deepStrictEqual([S.pending(s), s.grace.next], [[3], 0]);
  S.timeUp(s); assert.strictEqual(s.turn, 0);

  // With two players the 8 is another go, unless the other player turns it round.
  s = ch({}, ['8S', 'KD', 'KH'], 2); s.hands[1] = ['8D', '5D', '6D'];
  play(s, '8S'); assert.deepStrictEqual(S.pending(s), [1]);
  S.act(s, 1, { type: 'play', cards: ['8D'] });
  assert.deepStrictEqual([S.pending(s), s.grace.next], [[0], 1]);
  S.act(s, 0, { type: 'pass' }); assert.strictEqual(s.turn, 1);

  // A fourth 8 played as a challenge burns the pile, and the challenger goes again.
  s = ch({}, ['8S', '8H', '8C', 'KD']); s.hands[1] = ['8D', '5D', '6D'];
  play(s, '8S', '8H', '8C');
  assert.deepStrictEqual(S.pending(s), [1, 2, 3]);
  S.act(s, 1, { type: 'play', cards: ['8D'] });
  assert.deepStrictEqual([s.pile.length, s.turn, s.grace], [0, 1, null]);

  // Face-up cards are no secret: a player down to those with no 8 or 3 showing is not waited for.
  s = ch({}, ['8S', 'KD', 'KH']); s.hands[1] = []; s.up[1] = ['5D', '6D'];
  play(s, '8S'); assert.deepStrictEqual([s.turn, s.grace], [2, null]);
  s = ch({}, ['8S', 'KD', 'KH']); s.hands[1] = []; s.up[1] = ['8D', '6D'];
  play(s, '8S'); assert.deepStrictEqual(S.view(s, 1).challenge, { can: ['8D'], from: 'up' });
  S.act(s, 1, { type: 'play', cards: ['8D'] }); assert.deepStrictEqual(s.up[1], ['6D']);
  // A challenge can be a player's last card.
  s = ch({}, ['8S', 'KD', 'KH']); s.hands[1] = ['8D']; s.down[1] = [];
  play(s, '8S'); S.act(s, 1, { type: 'play', cards: ['8D'] });
  assert.deepStrictEqual(s.out, [1]);
  // Off: the 8 takes effect at once.
  s = ch({ challenge: false }, ['8S', 'KD', 'KH']); play(s, '8S'); assert.deepStrictEqual([s.turn, s.grace], [2, null]);

  // Whole games between computer players: no card is made or lost, every move is legal, and
  // everyone but the Shed gets out.
  let games = 0, turns = 0, windows = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const n = 2 + (seed % 4);
    const opts = seed % 3 === 0 ? { style: 'standard' } : seed % 3 === 1 ? {} : { three: 'value', stack: false, burnAgain: false, threeBurn: true, first: 'lowest', takeUp: false };
    s = S.create(Object.assign({ players: n }, opts), names(n), C.seeded(seed));
    for (let guard = 0; s.phase !== 'gameOver'; guard++) {
      assert(guard < 20000, 'the game ends');
      const held = s.hands.concat(s.up, s.down).reduce((a, x) => a + x.length, 0);
      assert.strictEqual(held + s.stock.length + s.pile.length + s.burnt, 52, 'every card is somewhere');
      const seat = S.pending(s)[0];
      if (s.phase === 'play') {
        assert(!s.out.includes(seat), 'a player who is out is not asked to play');
        assert(s.hands[seat].length >= 3 || !s.stock.length, 'hands are topped up while the stock lasts');
      }
      if (s.grace) {
        windows++;
        assert(s.turn === null && S.pending(s).every((i) => s.grace.missed.includes(i) && i !== s.grace.by));
        if ((seed + guard) % 3 === 0) { S.timeUp(s); assert(!s.grace && s.turn != null); continue; } // nobody answered in time
      } else if (s.phase === 'play') assert(s.turn === seat);
      S.act(s, seat, S.bot(s, seat));
      JSON.stringify(S.view(s, seat));
      turns++;
    }
    assert.strictEqual(s.out.length, n - 1);
    assert(!s.out.includes(s.shed) && S.source(s, s.shed), 'the Shed is the one still holding cards');
    games++;
  }
  assert(windows > 100, 'missed goes were challenged, let go and timed out in the simulated games');
  console.log(`shed     ok  ${games} games, ${turns} turns: the power cards, burns, picking up and the three stages`);
  console.log(`shed     ok  challenging a missed go: ${windows} windows in those games, and the rules for who may answer and with what`);
}

// ---------- shed: the newer house rules ----------
{
  const S = shed;
  const { deckChoice } = require('../engine/room.js');
  const table = (opts, hand, pile, n) => {
    const s = S.create(Object.assign({ players: n || 3, swap: false, challenge: false }, opts), names(n || 3), C.seeded(7));
    s.turn = 0; s.dir = 1; s.pile = pile.slice(); s.stock = [];
    s.hands = s.names.map((_, i) => (i === 0 ? hand.slice() : ['4C', '5C', '6C'].map((c) => c[0] + 'CDHS'[i])));
    s.up = s.names.map(() => []); s.down = s.names.map((_, i) => ['9C', '9D', '9H', '9S'].slice(i, i + 1));
    return s;
  };
  const play = (s, ...cards) => S.act(s, s.turn, { type: 'play', cards });
  const lastLog = (s) => s.log[s.log.length - 1];
  let s;

  // A game saved before these settings has none of them, and plays exactly as it did: the same
  // moves made on it and on a new game with the defaults leave the two the same at every step.
  const NEW = ['ten', 'jokers', 'dealt', 'jump'];
  for (const style of ['house', 'standard']) {
    const o = S.normalise({ style });
    assert.deepStrictEqual(NEW.map((k) => o[k]), ['any', 'none', 3, false], `${style}: the new settings default to the game as it was`);
    assert.deepStrictEqual(['seven', 'eight', 'jack'].map((k) => o[k]), style === 'house' ? [true, true, true] : [false, false, false], 'and true is what it always was');
  }
  assert.deepStrictEqual([S.normalise({ seven: 'under' }).seven, S.normalise({ eight: 'see' }).eight, S.normalise({ jack: '9' }).jack, S.normalise({ jack: 'x' }).jack], ['under', 'see', '9', false]);
  let twins = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const n = 2 + (seed % 7), opts = { players: n, style: seed % 2 ? 'house' : 'standard' };
    const a = S.create(opts, names(n), C.seeded(seed)), b = S.create(opts, names(n), C.seeded(seed));
    for (const k of NEW) delete b.opts[k];
    delete b.jump; delete b.jumpNo;
    const strip = (x) => JSON.stringify(Object.keys(x).filter((k) => !['opts', 'rng', 'jump', 'jumpNo'].includes(k)).sort().map((k) => [k, x[k]]));
    for (let guard = 0; a.phase !== 'gameOver'; guard++) {
      assert(guard < 20000, 'the game ends');
      if (a.grace && guard % 4 === 0) { S.timeUp(a); S.timeUp(b); continue; }
      const seat = S.pending(a)[0];
      assert.deepStrictEqual(S.pending(b), S.pending(a));
      const move = S.bot(a, seat);
      S.act(a, seat, move); S.act(b, seat, JSON.parse(JSON.stringify(move)));
      assert.strictEqual(strip(b), strip(a), 'the saved game and the new one stay the same');
      assert.deepStrictEqual(S.view(b, seat).my, S.view(a, seat).my);
      twins++;
    }
  }

  // Eights, see-through: an 8 goes on anything and the next player plays on the card beneath it.
  assert.strictEqual(S.normalise({ eight: 'see', challenge: true }).challenge, false, 'nothing to challenge when 8s do not skip');
  s = table({ eight: 'see' }, ['8S', 'KD'], ['4C', 'KC'], 4);
  assert(S.canPlay(s, '8S'), 'an 8 goes on a King');
  play(s, '8S');
  assert.deepStrictEqual([s.turn, s.grace], [1, null], 'nobody misses a go');
  assert(S.canPlay(s, 'KD') && S.canPlay(s, 'AD') && !S.canPlay(s, 'QD'), 'the King beneath is what to beat');
  s = table({ eight: 'see' }, ['8S', 'KD'], ['4C', '7C']);
  play(s, '8S'); assert(S.canPlay(s, '5D') && !S.canPlay(s, '9D'), 'a 7 beneath an 8 still sends the next player lower');
  s = table({ eight: 'see', three: 'value' }, ['3S', 'KD'], ['4C', '7C', '8D']);
  play(s, '3S'); assert(S.canPlay(s, '9D'), 'a 3 that copies the value only takes the 7 away, through the 8');
  s = table({ eight: 'see' }, ['3S', 'KD'], ['4C', 'JC', '8D'], 4);
  play(s, '3S'); assert.deepStrictEqual([s.dir, s.turn], [-1, 3], 'a 3 copies the Jack through the 8');
  s = table({ eight: 'see' }, ['8S', 'KD'], []);
  play(s, '8S'); assert(S.canPlay(s, '4D'), 'an 8 on an empty pile asks for nothing');
  s = table({ eight: 'see' }, ['8S', '8H', 'KD'], ['4C', '8C', '8D']);
  play(s, '8S', '8H'); assert.deepStrictEqual([s.pile.length, s.turn], [0, 0], 'four 8s burn');
  s = table({ eight: false }, ['8S', 'KD'], ['4C', 'KC']);
  assert.throws(() => play(s, '8S'), /too low/i, 'Ordinary: just an 8');

  // Sevens, lower than 7.
  s = table({ seven: 'under' }, ['7S', 'KD'], ['4C']);
  play(s, '7S');
  assert(S.canPlay(s, '6D') && !S.canPlay(s, '7D') && !S.canPlay(s, '8D') && S.canPlay(s, 'TD') && S.canPlay(s, '2D'));
  s.turn = 1; s.hands[1] = ['7D', 'KD'];
  assert.throws(() => S.act(s, 1, { type: 'play', cards: ['7D'] }), /lower than a 7/i);
  assert.strictEqual(S.view(s, 1).lower, true);

  // Change direction on nines, or not at all.
  s = table({ jack: '9' }, ['9S', 'JS', 'KD'], ['4C'], 4);
  play(s, '9S'); assert.deepStrictEqual([s.dir, s.turn], [-1, 3], 'a 9 changes direction');
  assert(/Play Changes Direction/.test(lastLog(s)));
  s = table({ jack: '9' }, ['JS', 'KD'], ['4C'], 4);
  play(s, 'JS'); assert.deepStrictEqual([s.dir, s.turn], [1, 1], 'and a Jack is just a Jack');
  s = table({ jack: '9' }, ['9S', '9H', 'KD'], ['4C'], 4);
  play(s, '9S', '9H'); assert.deepStrictEqual([s.dir, s.turn], [1, 1], 'two together change it back');
  s = table({ jack: false }, ['JS', 'KD'], ['4C'], 4);
  play(s, 'JS'); assert.deepStrictEqual([s.dir, s.turn], [1, 1], 'Off');
  s = table({ jack: '9' }, ['3S', 'KD'], ['4C', '9C'], 4);
  play(s, '3S'); assert.strictEqual(s.dir, -1, 'a 3 copies a 9 that changes direction');

  // Tens, not on a picture card.
  for (const [pile, ok] of [[['KC'], false], [['QC'], false], [['JC'], false], [['AC'], true], [['9C'], true], [['7C'], true], [['KC', '3D'], false], [['2C'], true]]) {
    s = table({ ten: 'notFace' }, ['TS', '4S'], pile);
    assert.strictEqual(S.canPlay(s, 'TS'), ok, `a 10 on ${pile.join(' ')}`);
  }
  s = table({ ten: 'notFace' }, ['TS', '4S'], ['KC']);
  assert.throws(() => play(s, 'TS'), /picture card/i);
  assert.deepStrictEqual(S.view(s, 0).my.can, [], 'so nothing will go');
  s = table({ ten: 'notFace' }, ['TS', '4S'], ['9C', 'AC']);
  play(s, 'TS'); assert.deepStrictEqual([s.pile.length, s.turn], [0, 0], 'on an Ace it still burns');
  s = table({ ten: 'notFace' }, [], ['KC']); s.down[0] = ['TS'];
  S.act(s, 0, { type: 'flip', i: 0 }); assert.deepStrictEqual(s.hands[0].sort(), ['KC', 'TS'], 'turned over on a King, a 10 comes up with the pile');

  // Jokers: two to a deck.
  const all = (x) => x.hands.concat(x.up, x.down, [x.stock]).flat();
  s = S.create({ players: 3, jokers: 'reverse' }, names(3), C.seeded(2));
  assert.deepStrictEqual([all(s).length, all(s).filter((c) => c === S.JOKER).length], [54, 2]);
  s = S.create({ players: 7, jokers: 'take' }, names(7), C.seeded(2));
  assert.deepStrictEqual([all(s).length, all(s).filter((c) => c === S.JOKER).length], [108, 4], 'two decks, four Jokers');
  assert.strictEqual(S.normalise({ players: 6, jokers: 'reverse' }).decks, 2, 'Jokers do not stretch one deck to six');
  // Change direction: on anything, and the next player plays on the card beneath.
  s = table({ jokers: 'reverse' }, ['XX', '4S'], ['4C', 'KC'], 4);
  assert(S.canPlay(s, 'XX'));
  play(s, 'XX');
  assert.deepStrictEqual([s.dir, s.turn], [-1, 3]);
  assert(S.canPlay(s, 'AD') && !S.canPlay(s, 'QD'), 'the King beneath is what to beat');
  assert(/Ann Plays Joker: Play Changes Direction/.test(lastLog(s)), lastLog(s));
  s = table({ jokers: 'reverse', jack: false }, ['XX', 'XX', '4S'], ['4C'], 4);
  play(s, 'XX', 'XX'); assert.deepStrictEqual([s.dir, s.turn], [1, 1], 'two together change it back, with the Jacks off');
  // Next player takes the pile and misses their go; the Joker is out of the game.
  s = table({ jokers: 'take' }, ['XX', '4S'], ['4C', 'KC'], 4);
  play(s, 'XX');
  assert.deepStrictEqual([s.pile, s.hands[1].length, s.turn, s.dir, s.burnt], [[], 5, 2, 1, 1]);
  assert(!s.hands[1].includes('XX'), 'the Joker is not handed on');
  assert.strictEqual(lastLog(s), 'Ann Plays Joker: Bob Takes the Pile (2 Cards)');
  assert.deepStrictEqual([s.picked.seat, s.picked.from], [1, 'joker']);
  s = table({ jokers: 'take' }, ['XX', '4S'], [], 4);
  play(s, 'XX'); assert.deepStrictEqual([s.turn, lastLog(s)], [2, 'Ann Plays Joker: Bob Misses a Go'], 'on an empty pile there is nothing to take');
  s = table({ jokers: 'take' }, ['XX', '4S'], ['4C'], 2);
  play(s, 'XX'); assert.deepStrictEqual([s.hands[1].length, s.turn], [4, 0], 'with two players it comes back round');
  s = table({ jokers: 'take' }, ['XX'], ['4C'], 3); s.down[0] = [];
  play(s, 'XX'); assert.deepStrictEqual([s.out, s.hands[1].length, s.turn], [[0], 4, 2], 'a Joker played as a last card still hands over the pile');

  // Cards dealt: four each, and two decks for five or more.
  s = S.create({ players: 4, dealt: 4 }, names(4), C.seeded(3));
  assert.deepStrictEqual([s.hands[0].length, s.up[0].length, s.down[0].length, s.stock.length], [4, 4, 4, 4]);
  assert.deepStrictEqual([4, 5, 8].map((n) => S.normalise({ players: n, dealt: 4 }).decks), [1, 2, 2]);
  assert.deepStrictEqual([S.decksFor(5, { dealt: 4 }), S.decksFor(5, { dealt: 3 }), S.decksFor(5)], [2, 1, 1]);
  let o = Object.assign({}, S.defaults, { players: 5 });
  o = deckChoice('shed', Object.assign(o, { dealt: 4 }), 'dealt'); assert.strictEqual(o.decks, 2, 'four each at five players: Decks turns to Two');
  o = deckChoice('shed', Object.assign(o, { dealt: 3 }), 'dealt'); assert.strictEqual(o.decks, 1, 'and back');
  s = S.create({ players: 8, dealt: 4 }, names(8), C.seeded(3));
  assert.deepStrictEqual([all(s).length, s.stock.length], [104, 8]);
  s = S.create({ players: 4, dealt: 4, swap: true }, names(4), C.seeded(3));
  assert.throws(() => S.act(s, 0, { type: 'ready', up: s.hands[0].slice(0, 3) }), /four of your cards/i);
  S.act(s, 0, { type: 'ready', up: s.hands[0].slice() });
  assert.strictEqual(S.bot(s, 1).up.length, 4);
  s = table({ dealt: 4 }, ['5S', '6S'], ['4C']); s.stock = ['AC', 'AD', 'AH', 'KC'];
  play(s, '5S'); assert.deepStrictEqual([s.hands[0].length, s.stock.length], [4, 1], 'the hand is topped up to four');

  // Jumping in with the same rank.
  const jt = (hand, pile, n, opts) => {
    const x = table(Object.assign({ jump: 'same' }, opts), hand, pile, n || 4);
    x.hands = x.hands.map((h, i) => (i ? ['4', '5', 'Q'].map((r) => r + 'CDHS'[i]) : h)); // nobody else holds a 6 or a 7
    return x;
  };
  s = jt(['6S', 'KD'], ['4C']); s.hands[2] = ['6H', '9H', 'KH'];
  play(s, '6S');
  assert.deepStrictEqual([s.turn, S.pending(s), s.jump.can], [1, [1, 2], [2]], 'the next player may play; Cy may jump in');
  assert.deepStrictEqual(S.timed(s), { id: 'j1', ms: 4000 });
  assert.deepStrictEqual(S.view(s, 2).jumpIn, { id: 'j1', rank: '6', can: ['6H'], from: 'hand' });
  assert.strictEqual(S.view(s, 1).jumpIn, null); assert.strictEqual(S.view(s, 3).jumpIn, null, 'nobody else is told');
  assert.strictEqual(S.bot(s, 1), null, 'a computer player whose turn it is waits for the time to run');
  assert.strictEqual(S.idleMove(s, 1).type, 'play', 'but a move played for a player out of time is made');
  assert.deepStrictEqual(S.idleMove(s, 2), { type: 'pass' });
  assert.throws(() => S.act(s, 3, { type: 'play', cards: ['6D'] }), /not your turn/i);
  assert.throws(() => S.act(s, 2, { type: 'play', cards: ['9H'] }), /Only a 6/i);
  assert.throws(() => S.act(s, 2, { type: 'pickup' }), /Jump in with a 6/i);
  assert.strictEqual(S.say(s, 2, { type: 'play', cards: ['6H'] }), 'Jumped In With 6♥');
  S.act(s, 2, { type: 'play', cards: ['6H'] });
  assert.deepStrictEqual([s.turn, s.jump, s.last.jump, s.pile], [3, null, true, ['4C', '6S', '6H']], 'play carries on from Cy: Bob loses his go');
  assert.strictEqual(lastLog(s), 'Cy Jumps In With 6♥');
  s = jt(['6S', 'KD'], ['4C']); s.hands[2] = ['6H', '9H', 'KH'];
  s.hands[1] = ['6D', '9D']; play(s, '6S'); S.act(s, 1, { type: 'play', cards: ['6D'] });
  assert.deepStrictEqual([s.turn, s.jump && s.jump.can], [2, null], 'the next player played first: too late (and a 6 on Cy\'s turn is just a 6)');
  s = jt(['6S', 'KD'], ['4C']); s.hands[2] = ['6H', '9H', 'KH'];
  play(s, '6S'); S.act(s, 2, { type: 'pass' }); assert.deepStrictEqual([s.jump, s.turn], [null, 1], 'let go');
  s = jt(['6S', 'KD'], ['4C']); s.hands[2] = ['6H', '9H', 'KH'];
  play(s, '6S'); S.timeUp(s); assert.deepStrictEqual([s.jump, s.turn, S.timed(s)], [null, 1, null], 'time up');
  // A move refused for the player whose turn it is leaves the chance open; no turn clock runs meanwhile.
  s = jt(['6S', 'KD'], ['4C']); s.hands[2] = ['6H', '9H', 'KH']; s.hands[1] = ['4D', '9D'];
  play(s, '6S'); assert.strictEqual(S.open(s), true, 'no clock on a plate to say who holds a 6');
  assert.throws(() => S.act(s, 1, { type: 'play', cards: ['4D'] }), /too low/i);
  assert.deepStrictEqual(s.jump && s.jump.can, [2], 'a refused move closes nothing');
  // A jump that arrives after its chance is refused, never played as the player's turn.
  assert.throws(() => S.act(s, 2, { type: 'play', cards: ['6H'], jump: 'j0' }), /Too Late/i);
  S.act(s, 1, { type: 'play', cards: ['9D'] }); assert.strictEqual(S.open(s), false);
  assert.throws(() => S.act(s, 2, { type: 'play', cards: ['6H'], jump: 'j1' }), /Too Late/i);
  assert.deepStrictEqual(s.hands[2], ['6H', '9H', 'KH']);
  s = jt(['9S', 'KD'], ['4C']); play(s, '9S'); assert.strictEqual(s.jump, null, 'nobody holding a 9: no wait at all');
  s = jt(['6S', 'KD'], ['4C']); s.hands[1] = ['6D', '9D']; play(s, '6S');
  assert.strictEqual(s.jump, null, 'the player whose turn it is just plays');
  // Two 6s jumped in on two make four, which burn; the jumper goes again.
  s = jt(['6S', '6C', 'KD'], ['4C']); s.hands[3] = ['6H', '6D', 'KH'];
  play(s, '6S', '6C');
  assert.deepStrictEqual(S.bot(s, 3), { type: 'play', cards: ['6H', '6D'] }, 'the computer never misses four of a kind');
  S.act(s, 3, { type: 'play', cards: ['6H', '6D'] });
  assert.deepStrictEqual([s.pile.length, s.turn, s.jump], [0, 3, null]);
  // From the face-up cards, with the hand gone; not with a 7 on a 7 when 7s ask for lower.
  s = jt(['6S', 'KD'], ['4C']); s.hands[2] = []; s.up[2] = ['6H', 'QH'];
  play(s, '6S'); assert.deepStrictEqual(S.view(s, 2).jumpIn.can, ['6H']);
  S.act(s, 2, { type: 'play', cards: ['6H'] }); assert.deepStrictEqual(s.up[2], ['QH']);
  s = jt(['7S', 'KD'], ['4C'], 4, { seven: 'under' }); s.hands[2] = ['7H', '9H'];
  play(s, '7S'); assert.strictEqual(s.jump, null, 'a 7 is not lower than 7');
  s = jt(['TS', 'KD'], ['4C']); s.hands[2] = ['TH', '9H'];
  play(s, 'TS'); assert.strictEqual(s.jump, null, 'nothing to jump in on once the pile has burned');
  s = jt(['8S', 'KD'], ['4C'], 4, { challenge: true }); s.hands[1] = ['8H', '9H'];
  play(s, '8S'); assert(s.grace && !s.jump, 'a missed go is challenged, not jumped in on');

  // Whole games with every new rule in the mix: no card is made or lost, every move is legal,
  // and everyone but the Shed gets out.
  let games = 0, turns = 0, jumps = 0, windows = 0, taken = 0;
  const pick = (list, k) => list[k % list.length];
  for (let seed = 1; seed <= 240; seed++) {
    const n = 2 + (seed % 7);
    const opts = {
      players: n, seven: pick([true, 'under', false], seed), eight: pick([true, 'see', false], seed >> 1), jack: pick([true, '9', false], seed >> 2),
      ten: pick(['any', 'notFace'], seed >> 3), jokers: pick(['none', 'reverse', 'take'], seed >> 4), dealt: pick([3, 4], seed >> 5), jump: pick([false, 'same', 'same'], seed),
      three: pick(['power', 'value', 'none'], seed >> 6),
    };
    s = S.create(opts, names(n), C.seeded(seed));
    const size = s.opts.decks * 52 + (s.opts.jokers === 'none' ? 0 : 2 * s.opts.decks);
    for (let guard = 0; s.phase !== 'gameOver'; guard++) {
      assert(guard < 30000, 'the game ends');
      const held = s.hands.concat(s.up, s.down).reduce((a, x) => a + x.length, 0);
      assert.strictEqual(held + s.stock.length + s.pile.length + s.burnt, size, 'every card is somewhere');
      if (s.jump) {
        windows++;
        assert(!s.grace && s.turn != null && !s.jump.can.includes(s.turn) && !s.jump.can.includes(s.jump.by));
        if ((seed + guard) % 5 === 0) { S.timeUp(s); continue; }
      }
      if (s.grace && (seed + guard) % 3 === 0) { S.timeUp(s); continue; }
      const pend = S.pending(s);
      let seat = pend[(seed + guard) % pend.length], move = S.bot(s, seat);
      if (move == null) { seat = pend.find((i) => i !== s.turn); move = S.bot(s, seat); }
      if (s.jump && seat !== s.turn && move.type === 'play') jumps++;
      if (s.phase === 'play' && seat === s.turn && !s.grace) assert(s.hands[seat].length >= s.opts.dealt || !s.stock.length, 'hands are topped up while the stock lasts');
      const before = s.picked && s.picked.no;
      S.act(s, seat, move);
      if (s.picked && s.picked.no !== before && s.picked.from === 'joker') taken++;
      JSON.stringify(S.view(s, seat));
      turns++;
    }
    assert.strictEqual(s.out.length, n - 1);
    assert(!s.out.includes(s.shed) && S.source(s, s.shed), 'the Shed is the one still holding cards');
    games++;
  }
  assert(jumps > 100 && windows > jumps && taken > 20, `jumping in and Jokers came up in the games (${jumps} jumps, ${windows} windows, ${taken} piles handed over)`);
  console.log(`shed     ok  a game saved before the new rules plays as it did: ${twins} moves made on both, the same at every step`);
  console.log('shed     ok  see-through 8s, 7s lower than 7, change direction on 9s, 10s not on a picture card, Jokers, four cards each');
  console.log(`shed     ok  jumping in: ${games} games with the new rules mixed, ${turns} moves, ${jumps} jumps in from ${windows} chances, ${taken} piles handed over by a Joker`);
}

// ---------- rummy and kalooki ----------
{
  const R = rummy, K = kalooki, J = R.JOKER;
  const low = R.normalise({}), both = R.normalise({ ace: 'both' }), high = K.normalise({});
  const kinds = (cards, o) => R.shapes(cards, o).map((m) => (m.kind === 'set' ? 'set' : 'run' + m.lo));
  // Sets and runs.
  assert.deepStrictEqual(kinds(['7H', '7S', '7D'], low), ['set']);
  assert.deepStrictEqual(kinds(['7H', '7S', '7D', '7C'], low), ['set']);
  assert.deepStrictEqual(kinds(['7H', '7H', '7D'], high), [], 'a set is of different suits');
  assert.deepStrictEqual(kinds(['7H', '7S'], low), [], 'two cards are not a meld');
  assert.deepStrictEqual(kinds(['4C', '6C', '5C'], low), ['run4']);
  assert.deepStrictEqual(kinds(['4C', '5C', '6D'], low), [], 'a run is in one suit');
  assert.deepStrictEqual(kinds(['AH', '2H', '3H'], low), ['run1']);
  assert.deepStrictEqual(kinds(['QH', 'KH', 'AH'], low), [], 'the ace is low in Rummy');
  assert.deepStrictEqual(kinds(['QH', 'KH', 'AH'], both), ['run12']);
  assert.deepStrictEqual(kinds(['QH', 'KH', 'AH'], high), ['run12']);
  assert.deepStrictEqual(kinds(['AH', '2H', '3H'], high), [], 'and high in Kalooki');
  assert.deepStrictEqual(kinds(['KH', 'AH', '2H'], both), [], 'never round the corner');
  // Jokers.
  assert.deepStrictEqual(kinds(['5H', J, '7H'], high), ['run5']);
  assert.deepStrictEqual(kinds(['5H', '6H', J], high), ['run5', 'run4'], 'a Joker at either end, the higher first');
  assert.deepStrictEqual(kinds(['KH', 'AH', J], high), ['run12'], 'nothing above the ace');
  assert.deepStrictEqual(kinds(['7H', J, J], high), ['run7', 'run6', 'run5', 'set']);
  assert.deepStrictEqual(kinds([J, J, J], high), [], 'a meld needs a real card');
  assert.deepStrictEqual(R.shapes(['5H', J, '7H'], high)[0].cards, ['5H', J, '7H']);
  assert.strictEqual(R.meldPts(R.shapes(['QH', 'KH', 'AH'], high)[0]), 31);
  assert.strictEqual(R.meldPts(R.shapes(['QH', 'KH', J], high)[0]), 31, 'a Joker counts as the card it stands for');
  assert.strictEqual(R.meldPts(R.shapes(['7H', '7S', J], high).pop()), 21);
  assert.strictEqual(R.meldPts(R.shapes(['AH', '2H', '3H'], both)[0]), 6, 'a low ace counts 1 in a meld');
  // Laying off and swapping.
  const set7 = R.shapes(['7H', '7S', '7D'], high)[0], jrun = R.shapes(['5H', J, '7H'], high)[0], jset = R.shapes(['9H', '9S', J], high).pop();
  assert.strictEqual(R.place(set7, ['7C'], high).how, 'layoff');
  assert.strictEqual(R.place(set7, ['7H'], high), null, 'not a second 7 of hearts');
  assert.strictEqual(R.place(R.place(set7, ['7C'], high).meld, [J], high), null, 'a set of four is full');
  assert.deepStrictEqual(R.place(jrun, ['8H'], high).meld.cards, ['5H', J, '7H', '8H']);
  assert.deepStrictEqual(R.place(jrun, ['4H'], high).meld, Object.assign({}, jrun, { lo: 4, cards: ['4H', '5H', J, '7H'] }));
  assert.strictEqual(R.place(jrun, ['9H'], high), null);
  assert.deepStrictEqual(R.place(jrun, ['6H'], high), { how: 'swap', meld: Object.assign({}, jrun, { cards: ['5H', '6H', '7H'] }) });
  assert.strictEqual(R.place(jset, ['9D'], high).how, 'layoff', 'one card only fills the set: the Joker stays');
  assert.deepStrictEqual(R.place(jset, ['9D', '9C'], high).meld.cards, ['9H', '9S', '9D', '9C'], 'both missing suits free the Joker');
  assert.strictEqual(R.place(jset, ['9D', '9D'], high), null);

  // A hand set up by hand: whose turn it is, what they hold, what is on the pile.
  const setup = (G, opts, hands, top, stock) => {
    const s = G.create(opts, names(hands.length), C.seeded(5));
    s.hands = hands.map((h) => h.slice()); s.discard = [top]; if (stock) s.stock = stock.slice();
    s.turn = 0; s.phase = 'draw';
    return s;
  };
  { // Rummy: the turn, the card taken, going out and the score
    const s = setup(R, { players: 3 }, [['4C', '5C', '9D', 'KS'], ['2H', 'KH', 'QD'], ['AS', '3S', '8D']], '6C', ['2D', '9S', 'JH']);
    assert.throws(() => R.act(s, 1, { type: 'draw', from: 'stock' }), /not your turn/i);
    assert.throws(() => R.act(s, 0, { type: 'discard', card: 'KS' }), /Draw a card first/i);
    R.act(s, 0, { type: 'draw', from: 'discard' });
    assert.throws(() => R.act(s, 0, { type: 'draw', from: 'stock' }), /already drawn/i);
    assert.throws(() => R.act(s, 0, { type: 'discard', card: '6C' }), /just taken/i);
    assert.throws(() => R.act(s, 0, { type: 'meld', cards: ['4C', '5C', '9D'] }), /do not make/i);
    assert.throws(() => R.act(s, 0, { type: 'meld', cards: ['4C', '5C', '7C'] }), /do not hold/i);
    R.act(s, 0, { type: 'meld', cards: ['4C', '5C', '6C'] });
    assert(R.view(s, 0).canUndo && !R.view(s, 1).canUndo);
    R.act(s, 0, { type: 'undo' });
    assert.deepStrictEqual([s.melds.length, s.hands[0].length], [0, 5], 'cards laid this turn can be taken back');
    R.act(s, 0, { type: 'meld', cards: ['6C', '5C', '4C'] });
    R.act(s, 0, { type: 'discard', card: 'KS' });
    assert.deepStrictEqual([s.turn, s.phase, s.hands[0]], [1, 'draw', ['9D']]);
    assert.deepStrictEqual(R.view(s, 1).hand, ['2H', 'KH', 'QD']);
    assert.strictEqual(JSON.stringify(R.view(s, 1)).includes('9D'), false, 'nobody else sees a hand');
    R.act(s, 1, { type: 'draw', from: 'stock' });
    assert.strictEqual(R.view(s, 1).drew, 'JH'); assert.strictEqual(R.view(s, 0).drew, null);
    assert.throws(() => R.act(s, 1, { type: 'layoff', cards: ['KH'], meld: 0 }), /does not go there/i);
    R.act(s, 1, { type: 'discard', card: 'KH' });
    R.act(s, 2, { type: 'draw', from: 'stock' });
    assert.throws(() => R.act(s, 2, { type: 'layoff', cards: ['3S'], meld: 0 }), /does not go there/i);
  }
  { // the same, cleanly: laying off, going out, and what the winner scores
    const s = setup(R, { players: 3 }, [['4C', '5C', '6C', '9D'], ['2H', 'KH', 'QD'], ['AS', '3C', '7C']], 'JD', ['2D', '9S', '8H']);
    R.act(s, 0, { type: 'draw', from: 'stock' });
    R.act(s, 0, { type: 'meld', cards: ['4C', '5C', '6C'] });
    R.act(s, 0, { type: 'discard', card: '9D' });
    R.act(s, 1, { type: 'draw', from: 'stock' }); R.act(s, 1, { type: 'discard', card: '9S' });
    R.act(s, 2, { type: 'draw', from: 'stock' });
    assert.throws(() => R.act(s, 2, { type: 'layoff', cards: ['AS'], meld: 0 }), /does not go there/i);
    R.act(s, 2, { type: 'layoff', cards: ['3C'], meld: 0 });
    R.act(s, 2, { type: 'layoff', cards: ['7C'], meld: 0 });
    assert.deepStrictEqual(s.melds[0].cards, ['3C', '4C', '5C', '6C', '7C']);
    R.act(s, 2, { type: 'discard', card: '2D' });
    R.act(s, 0, { type: 'draw', from: 'discard' });
    assert.throws(() => R.act(s, 0, { type: 'discard', card: '2D' }), /just taken/i);
    assert.throws(() => R.act(s, 0, { type: 'layoff', cards: ['2D'], meld: 0 }), /does not go there/i);
  }
  { // going out on a lay-off or a discard; rummy doubles; first to the target
    const s = setup(R, { players: 2, target: 50 }, [['4C', '5C', '6C', '7C'], ['2H', 'KH', 'QD', 'AS']], 'JD', ['2D', '9S', '9H']);
    R.act(s, 0, { type: 'draw', from: 'stock' });
    R.act(s, 0, { type: 'meld', cards: ['4C', '5C', '6C'] });
    R.act(s, 0, { type: 'discard', card: '9H' });
    R.act(s, 1, { type: 'draw', from: 'stock' }); R.act(s, 1, { type: 'discard', card: '9S' });
    R.act(s, 0, { type: 'draw', from: 'stock' }); R.act(s, 0, { type: 'layoff', cards: ['7C'], meld: 0 }); R.act(s, 0, { type: 'discard', card: '2D' });
    assert.deepStrictEqual([s.phase, s.handResult.winner, s.handResult.clean, s.scores], ['handOver', 0, false, [23, 0]], 'the winner scores what the other holds: 2 + 10 + 10 + 1');
    const t = setup(R, { players: 2, target: 50 }, [['4C', '5C', '6C', '9D', '9S', '9H'], ['2H', 'KH', 'QD', 'AS']], 'JD', ['2D', '7C']);
    R.act(t, 0, { type: 'draw', from: 'stock' });
    R.act(t, 0, { type: 'meld', cards: ['4C', '5C', '6C', '7C'] });
    R.act(t, 0, { type: 'meld', cards: ['9D', '9S', '9H'] });
    assert.deepStrictEqual([t.phase, t.handResult.clean, t.handResult.double, t.scores, t.winners], ['handOver', true, true, [46, 0], null], 'out in one go counts double');
    const u = setup(R, { players: 2, target: 50, double: false, lastDiscard: true }, [['4C', '5C', '6C', '9D', '9S', '9H'], ['2H', 'KH', 'QD', 'AS']], 'JD', ['2D', '7C']);
    R.act(u, 0, { type: 'draw', from: 'stock' });
    R.act(u, 0, { type: 'meld', cards: ['4C', '5C', '6C', '7C'] });
    assert.throws(() => R.act(u, 0, { type: 'meld', cards: ['9D', '9S', '9H'] }), /Keep one card back/i);
    const p = setup(R, { players: 3, scoring: 'penalty', target: 50, ace: 'both' }, [['9D'], ['AH', 'KH'], ['2S']], 'JD', ['3D']);
    p.scores = [0, 30, 49]; p.down = [true, true, true];
    R.act(p, 0, { type: 'draw', from: 'stock' }); R.act(p, 0, { type: 'discard', card: '3D' }); // not out: 9D is left
    p.hands[1] = ['AH']; R.act(p, 1, { type: 'draw', from: 'discard' }); R.act(p, 1, { type: 'discard', card: 'AH' });
    R.act(p, 2, { type: 'draw', from: 'discard' }); R.act(p, 2, { type: 'discard', card: '2S' });
    R.act(p, 0, { type: 'draw', from: 'discard' }); p.hands[0] = ['9D']; R.act(p, 0, { type: 'discard', card: '9D' });
    assert.deepStrictEqual([p.phase, p.scores, p.winners], ['gameOver', [0, 33, 64], [0]], 'penalty scoring: each keeps their own cards, the lowest wins');
  }
  { // the stock running out: shuffled once, and the second time the lowest hand wins
    const s = setup(R, { players: 2 }, [['9D', '2C'], ['KH', 'QD']], 'JD', ['3D']);
    s.discard = ['5S', '6H', 'JD'];
    R.act(s, 0, { type: 'draw', from: 'stock' }); R.act(s, 0, { type: 'discard', card: '9D' });
    R.act(s, 1, { type: 'draw', from: 'stock' });
    assert.deepStrictEqual([s.reused, s.stock.length, s.discard], [1, 2, ['9D']], 'the pile under the top card becomes the stock');
    R.act(s, 1, { type: 'discard', card: 'KH' });
    R.act(s, 0, { type: 'draw', from: 'stock' }); R.act(s, 0, { type: 'discard', card: s.hands[0].find((c) => c !== '2C' && c !== '3D') });
    R.act(s, 1, { type: 'draw', from: 'stock' }); R.act(s, 1, { type: 'discard', card: 'QD' });
    s.hands = [['2C', '3D'], ['KH', '4S']];
    R.act(s, 0, { type: 'draw', from: 'stock' });
    assert.deepStrictEqual([s.phase, s.handResult.winner, s.handResult.lowest, s.scores], ['handOver', null, [0], [9, 0]], 'nobody out: the lowest scores the difference');
  }
  { // Kalooki: the first meld of 40, the top discard before it, taking cards back
    const hand = ['QH', 'KH', 'AH', '7S', '7D', '7C', '2C', '3C', '4C', '9S', '9D', J, '5H'];
    const s = setup(K, { players: 2 }, [hand, ['2H', '3H', '8D']], '4S', ['2D', '6H', '5C']);
    assert.deepStrictEqual([s.opts.lastDiscard, s.opts.scoring, s.opts.open], [true, 'penalty', 40]);
    K.act(s, 0, { type: 'draw', from: 'discard' });
    assert.throws(() => K.act(s, 0, { type: 'discard', card: '5H' }), /only be taken to meld it at once/i);
    assert(K.view(s, 0).canUndo);
    K.act(s, 0, { type: 'undo' });
    assert.deepStrictEqual([s.phase, s.discard, s.hands[0].length], ['draw', ['4S'], 13], 'the discard goes back');
    K.act(s, 0, { type: 'draw', from: 'stock' });
    K.act(s, 0, { type: 'meld', cards: ['2C', '3C', '4C', '5C'] });
    assert.strictEqual(s.turnPts, 14);
    assert.throws(() => K.act(s, 0, { type: 'discard', card: '5H' }), /must come to 40 or more: these come to 14/i);
    assert.throws(() => K.act(s, 0, { type: 'layoff', cards: ['5H'], meld: 0 }), /worth 40 or more first/i);
    K.act(s, 0, { type: 'meld', cards: ['7S', '7D', '7C'] });
    assert.strictEqual(K.view(s, 0).open, false);
    K.act(s, 0, { type: 'undo' });
    assert.deepStrictEqual([s.melds.length, s.turnPts, s.hands[0].length], [0, 0, 14]);
    K.act(s, 0, { type: 'meld', cards: ['QH', 'KH', 'AH'] });
    K.act(s, 0, { type: 'meld', cards: ['9S', '9D', J] });
    assert.deepStrictEqual([s.turnPts, K.view(s, 0).open, s.opened[0]], [58, true, false]);
    K.act(s, 0, { type: 'discard', card: '5H' });
    assert.deepStrictEqual([s.opened[0], s.down[0], s.turn], [true, true, 1]);
    // The other player has not melded: they may not lay off, and may hold the natural card for the Joker in vain.
    s.hands[1] = ['9C', '9H']; s.opened[1] = true;
    K.act(s, 1, { type: 'draw', from: 'stock' });
    K.act(s, 1, { type: 'layoff', cards: ['9C', '9H'], meld: 1 });
    assert.deepStrictEqual([s.melds[1].cards, s.loose, s.hands[1].includes(J)], [['9S', '9D', '9C', '9H'], 1, true]);
    assert.throws(() => K.act(s, 1, { type: 'discard', card: '6H' }), /Joker you took/i);
    K.act(s, 1, { type: 'layoff', cards: [J], meld: 0 });
    assert.strictEqual(s.loose, 0);
    assert.deepStrictEqual(s.melds[0], { kind: 'run', suit: 'H', lo: 11, cards: [J, 'QH', 'KH', 'AH'], by: 0 }, 'nothing above the ace, so the Joker goes below');
    assert.throws(() => K.act(s, 1, { type: 'layoff', cards: ['6H'], meld: 0 }), /does not go there/i);
    assert.throws(() => K.act(s, 1, { type: 'meld', cards: [] }), /do not hold/i);
    // Going out is on a discard, and everyone else takes what they hold as penalty points.
    assert.throws(() => K.act(s, 1, { type: 'layoff', cards: ['6H'], meld: 1 }), /does not go there/i);
    K.act(s, 1, { type: 'discard', card: '6H' });
    assert.deepStrictEqual([s.phase, s.handResult.winner, s.handResult.clean], ['handOver', 1, true], 'nothing down before this turn: a Kalooki');
    assert.deepStrictEqual(s.scores, [2 * (7 + 7 + 7 + 2 + 3 + 4 + 5), 0], 'and it counts double');
  }
  { // Rummy's Jokers: two in the pack when the table plays them, none otherwise
    const cards = (st) => st.hands.flat().length + st.stock.length + st.discard.length;
    const off = R.create({ players: 4 }, names(4), C.seeded(3)), on = R.create({ players: 4, jokers: true }, names(4), C.seeded(3));
    assert.strictEqual(cards(off), 52); assert.strictEqual(cards(on), 54);
    assert.strictEqual(on.hands.flat().concat(on.stock, on.discard).filter((c) => c === J).length, 2);
    const s = setup(R, { players: 2, jokers: true }, [['5H', J, '9C', 'KS'], ['2C', '3D']], '7H', ['4S', '8D']);
    R.act(s, 0, { type: 'draw', from: 'discard' });
    R.act(s, 0, { type: 'meld', cards: ['5H', J, '7H'] });
    assert.deepStrictEqual(s.melds[0].cards, ['5H', J, '7H'], 'the Joker stands for the 6');
    assert.strictEqual(R.worth(J, s.opts), 15);
  }
  { // Kalooki buying: a discard passed over is offered in turn to whoever could use it (not the one who threw it)
    const hands = [['2C', '3C', '4C', 'KD'], ['9C', '9S', '5H'], ['9H', '9S', 'QD'], ['JD', 'QS', 'AC']];
    const s = setup(K, { players: 4, buying: true }, hands, '9D', ['2D', '6H', 'TH', '3S']);
    s.discarder = 3; // seat 3 threw the 9♦
    const off = setup(K, { players: 4 }, hands, '9D', ['2D', '6H', 'TH', '3S']);
    K.act(off, 0, { type: 'draw', from: 'stock' });
    assert.strictEqual(off.phase, 'play', 'with buying off the draw is as it always was');
    K.act(s, 0, { type: 'draw', from: 'stock' });
    assert.deepStrictEqual([s.phase, s.turn], ['buy', 1], 'the player on the drawer\'s left who can use it is asked first');
    assert(K.view(s, 1).mayBuy && !K.view(s, 0).mayBuy && K.view(s, 0).buy.card === '9D');
    assert.throws(() => K.act(s, 0, { type: 'draw', from: 'stock' }), /not your turn/i);
    assert.throws(() => K.act(s, 1, { type: 'discard', card: '5H' }), /Buy the discard or let it go/i);
    assert.strictEqual(K.idleMove(s, 1).take, false, 'a quiet player does not buy');
    K.act(s, 1, { type: 'buy', take: false });
    assert.deepStrictEqual([s.phase, s.turn], ['buy', 2], 'then the next who can use it');
    K.act(s, 2, { type: 'buy', take: true });
    assert(s.hands[2].includes('9D') && s.hands[2].includes('3S') && s.hands[2].length === 5, 'the buyer takes it and the top of the stock');
    assert.deepStrictEqual([s.phase, s.turn, s.hands[0].includes('TH'), s.buys[2]], ['play', 0, true, 1], 'and the drawer then draws as they asked');
    assert.strictEqual(s.discard.length, 0);
    assert(s.log.includes('Seat 3 Buys the 9♦, With a Penalty Card From the Stock') || s.log.some((l) => / Buys the 9♦, With a Penalty Card From the Stock$/.test(l)));
    // Nobody who could use it: no one is asked.
    const t = setup(K, { players: 3, buying: true }, [['2C', '3C', '4C'], ['5H', '8S', 'KD'], ['JD', 'QS', 'AC']], '9D', ['2D', '6H', 'TH']);
    t.discarder = 2;
    K.act(t, 0, { type: 'draw', from: 'stock' });
    assert.strictEqual(t.phase, 'play');
    // Taking the discard itself is never offered round.
    const u = setup(K, { players: 4, buying: true }, hands.map((x) => x.slice()), '9D', ['2D', '6H', 'TH', '3S']);
    u.discarder = 3; u.opened[0] = true;
    K.act(u, 0, { type: 'draw', from: 'discard' });
    assert.strictEqual(u.phase, 'play');
  }
  { // a card kept back for the discard; Joker and ace penalties; the limit
    const s = setup(K, { players: 3, double: false, limit: 100 }, [['QH', 'KH', 'AH', 'JH'], [J, 'AS', '5D'], ['2C']], '4S', ['2D', '6H', 'TH']);
    s.opened = [true, true, true]; s.down = [true, true, true]; s.scores = [0, 80, 100];
    K.act(s, 0, { type: 'draw', from: 'stock' });
    K.act(s, 0, { type: 'meld', cards: ['QH', 'KH', 'AH'] });
    assert.throws(() => K.act(s, 0, { type: 'meld', cards: ['TH', 'JH'] }), /do not make/i);
    assert.throws(() => K.act(s, 0, { type: 'layoff', cards: ['JH'], meld: 0 }) || K.act(s, 0, { type: 'layoff', cards: ['TH'], meld: 0 }), /Keep one card back/i);
    K.act(s, 0, { type: 'discard', card: 'TH' });
    assert.deepStrictEqual([s.phase, s.scores, s.winners], ['gameOver', [0, 111, 102], [0]], 'Joker 15, ace 11; 100 itself is not past the limit, 111 is');
    const t = setup(K, { players: 3, ending: 'last', limit: 100 }, [['QH', 'KH', 'AH', 'JH'], [J, 'AS', '5D'], ['2C']], '4S', ['2D', '6H', 'TH']);
    t.opened = [true, true, true]; t.down = [true, true, true]; t.scores = [0, 80, 90]; t.dealer = 0;
    K.act(t, 0, { type: 'draw', from: 'stock' }); K.act(t, 0, { type: 'meld', cards: ['QH', 'KH', 'AH'] });
    K.act(t, 0, { type: 'layoff', cards: ['JH'], meld: 0 }); K.act(t, 0, { type: 'discard', card: 'TH' });
    assert.deepStrictEqual([t.phase, t.gone, t.handResult.out], ['handOver', [false, true, false], [1]], 'played to the last player: one goes out, the game goes on');
    K.next(t);
    assert.deepStrictEqual([t.hands.map((h) => h.length), t.dealer, t.turn], [[13, 0, 13], 2, 0], 'and is dealt out of the next hand');
    t.scores = [0, 111, 95]; t.hands = [['2C', '3C'], [], ['KS', 'KD']]; t.opened = [true, true, true];
    K.act(t, 0, { type: 'draw', from: 'stock' }); t.hands[0] = ['2C']; K.act(t, 0, { type: 'discard', card: '2C' });
    assert.deepStrictEqual([t.phase, t.winners, t.scores[2] > 100], ['gameOver', [0], true]);
  }
  { // Kalooki: the stock running out twice voids the hand, and the same dealer deals again
    const s = setup(K, { players: 2 }, [['9D', '2C'], ['KH', 'QD']], 'JD', []);
    s.reused = 1; s.scores = [10, 20];
    const dealer = s.dealer;
    K.act(s, 0, { type: 'draw', from: 'stock' });
    assert.deepStrictEqual([s.phase, s.handResult.void, s.scores], ['handOver', true, [10, 20]]);
    K.next(s);
    assert.deepStrictEqual([s.dealer, s.hands[0].length, s.stock.length], [dealer, 13, 106 - 27]);
  }
  { // what is played for a player who runs out of time always ends the turn
    const s = setup(K, { players: 2 }, [['QH', 'KH', '2C', '3C', '4C', '9S'], ['2H', '3H', '8D']], '4S', ['2D', '6H', '5C']);
    K.act(s, 0, K.idleMove(s, 0));
    K.act(s, 0, { type: 'meld', cards: ['2C', '3C', '4C', '5C'] }); // a first meld that falls short
    assert.deepStrictEqual(K.idleMove(s, 0), { type: 'undo', idle: true });
    K.act(s, 0, K.idleMove(s, 0)); // (8 December 2026: the cards go back and the turn ends in the one move, one strike)
    assert.deepStrictEqual([s.turn, s.phase, s.hands[0].length, s.melds.length, s.discard[s.discard.length - 1]], [1, 'draw', 6, 0, 'QH']);
  }
  { // 8 December 2026: a quiet turn with cards down costs one strike, whatever went down
    // Kalooki, 21 of the 40 laid from a stock draw: back, and the dearest card thrown.
    const s = setup(K, { players: 2 }, [['7S', '7H', '7D', '2C', '5D', '9H', 'JC', 'KD', '3S', '4H', '8C', 'QS', '6D'], ['2H', '3H', '8D']], '4S', ['2D', '6H', '5C']);
    K.act(s, 0, { type: 'draw', from: 'stock' });
    K.act(s, 0, { type: 'meld', cards: ['7S', '7H', '7D'] });
    K.act(s, 0, K.idleMove(s, 0));
    assert.deepStrictEqual([s.turn, s.phase, s.hands[0].length, s.melds.length], [1, 'draw', 13, 0]);
    // Kalooki with buying: the discard taken and put back is not offered round, and the turn still ends.
    const b = setup(K, { players: 3, buying: true }, [['9H', '9D', '2C', '5D', '4H', 'JC', 'KD', '3S', '4H', '8C', 'QS', '6D', '7C'], ['9C', '9H', '2D', '5S', '3H', 'JD', 'KC', '3D', '4S', '8D', 'QH', '6C', '7D'], ['2S']], '9S', ['2D', '6H', '5C']);
    K.act(b, 0, { type: 'draw', from: 'discard' });
    K.act(b, 0, K.idleMove(b, 0));
    assert.deepStrictEqual([b.phase, b.turn, b.buy, b.hands[0].length, b.discard.includes('9S')], ['draw', 1, null, 13, true]);
    // The dearest card goes, but not a Joker while anything else can.
    const j = setup(K, { players: 2 }, [[J, '2C', '5D'], ['2H', '3H', '8D']], '4S', ['2D', '6H', '3C']);
    j.opened = [true, true];
    K.act(j, 0, { type: 'draw', from: 'stock' });
    assert.deepStrictEqual(K.idleMove(j, 0), { type: 'discard', card: '5D' });
  }

  // Whole games with the computer players, checking after every move that no card has gone missing.
  const count = (s) => s.hands.reduce((t, h) => t + h.length, 0) + s.stock.length + s.discard.length + s.melds.reduce((t, m) => t + m.cards.length, 0);
  for (const [G, sets] of [[R, [{}, { players: 2, scoring: 'penalty', ace: 'both', lastDiscard: true }, { players: 6, double: false }, { players: 3, target: 250 }, { players: 4, jokers: true }, { players: 2, jokers: true, ace: 'both' }]],
    [K, [{}, { players: 2, ending: 'last', ace: 'both' }, { players: 5, ending: 'last', open: 51, limit: 100 }, { players: 3, limit: 300, double: false }, { players: 4, buying: true }, { players: 5, buying: true, ending: 'last' }]]]) {
    let games = 0, hands = 0, out = 0, clean = 0, voids = 0, swaps = 0, took = 0, buys = 0, offers = 0;
    for (const opts of sets) {
      for (let seed = 1; seed <= Math.max(4, Math.ceil(GAMES / 4)); seed++) {
        const o = G.normalise(opts), s = G.create(opts, names(o.players), C.seeded(seed * 7 + games));
        const total = G === K ? 106 : o.jokers ? 54 : 52;
        let was = 0;
        run(G, s, (st) => {
          assert.strictEqual(count(st), total, 'every card is somewhere');
          if (st.phase === 'buy') {
            assert(o.buying && st.turn !== st.buy.drawer && st.turn !== st.discarder && !st.gone[st.turn], 'only another player may buy, never the one who threw it');
            assert(G.view(st, st.turn).mayBuy && !G.view(st, st.buy.drawer).mayBuy);
            if (!st.buy.counted) { st.buy.counted = true; offers++; }
          }
          if (st.buys) { // bought this hand so far
            const nb = st.buys.reduce((a, x) => a + x, 0), seen = st.seenBuys && st.seenBuys.hand === st.handNo ? st.seenBuys.n : 0;
            buys += Math.max(0, nb - seen); st.seenBuys = { hand: st.handNo, n: nb };
          }
          for (const m of st.melds) assert(G.shapes(m.cards, st.opts).some((w) => w.kind === m.kind && (w.kind === 'set' || w.lo === m.lo)), `a meld on the table is a meld: ${m.cards}`);
          if (st.phase === 'draw' || st.phase === 'play') {
            assert(!st.gone[st.turn], 'a player who is out has no turn');
            JSON.stringify(G.view(st, st.turn));
            if (st.took && st.phase === 'play' && !st.dirty) took++;
          }
          if (st.log.length && / for a Joker$/.test(st.log[st.log.length - 1]) && st.loose) swaps++;
          if ((st.phase === 'handOver' || st.phase === 'gameOver') && st.handNo !== was) {
            was = st.handNo; hands++;
            const r = st.handResult;
            if (r.winner != null) { out++; assert.strictEqual(r.left[r.winner], 0); }
            if (r.clean) clean++;
            if (r.void) { voids++; assert(r.gained.every((g) => g === 0)); }
          }
        });
        assert(s.winners && s.winners.length >= 1 && s.winners.every((i) => !s.gone[i] || o.ending !== 'last'));
        if (G === K && o.ending === 'first') assert(s.scores.some((x) => x > o.limit) && s.winners.every((i) => s.scores[i] === Math.min(...s.scores)));
        if (G === R && o.scoring === 'winner') assert(s.winners.every((i) => s.scores[i] >= o.target));
        games++;
      }
    }
    assert(out > hands * 0.6, `most hands end with someone going out: ${out} of ${hands}`);
    if (G === K) assert(offers > 50 && buys > 10, `discards offered for buying ${offers}, bought ${buys}`);
    console.log(`${(G.id + '   ').slice(0, 8)} ok  ${games} games, ${hands} hands (${out} won by going out, ${clean} in one go${G === K ? `, ${voids} void, ${swaps} Jokers swapped, ${offers} discards offered for buying, ${buys} bought` : ''}), ${took} discards taken`);
  }
  console.log('rummy    ok  sets, runs and the ace; laying off; the card just taken; going out, doubling and both ways of scoring');
  console.log('kalooki  ok  Jokers and swapping them; the first meld of 40; taking cards back; penalties, the limit and the void hand');
}

// ---------- house rules for Rummy and Kalooki (7 December 2026) ----------
{
  const R = rummy, K = kalooki, J = R.JOKER;
  const setup = (G, opts, hands, top, stock) => {
    const s = G.create(opts, names(hands.length), C.seeded(5));
    s.hands = hands.map((h) => h.slice()); s.discard = [top]; if (stock) s.stock = stock.slice();
    s.turn = 0; s.phase = 'draw';
    return s;
  };
  // The defaults are as they were, and a game saved before the settings (none in its rules) plays as before.
  assert.deepStrictEqual([R.defaults.layoff, R.defaults.reshuffle, K.defaults.reshuffle, K.defaults.buyBack, K.defaults.twoEnds, K.defaults.call], ['any', 'once', 'once', false, false, false]);
  assert.deepStrictEqual([R.normalise({ ace: 'round' }).ace, R.normalise({ ace: 'nonsense' }).ace, K.normalise({ ace: 'round' }).ace], ['round', 'low', 'high'], 'round the corner is Rummy’s');

  // Aces round the corner: Q K A 2 is a run, as is K A 2 3; a run still has each rank once.
  const rc = R.normalise({ ace: 'round' }), both = R.normalise({ ace: 'both' });
  const kinds = (cards, o) => R.shapes(cards, o).map((m) => (m.kind === 'set' ? 'set' : 'run' + m.lo));
  assert.deepStrictEqual(kinds(['KH', 'AH', '2H'], both), [], 'high or low: never round the corner');
  assert.deepStrictEqual(kinds(['KH', 'AH', '2H'], rc), ['run13']);
  assert.deepStrictEqual(R.shapes(['2H', 'QH', 'AH', 'KH'], rc)[0].cards, ['QH', 'KH', 'AH', '2H'], 'in order, the 2 after the ace');
  assert.deepStrictEqual(kinds(['AH', '2H', '3H'], rc), ['run1']);
  assert.deepStrictEqual(kinds(['QH', 'KH', 'AH'], rc), ['run12']);
  assert.deepStrictEqual(kinds(['4H', '5H', '6H'], rc), ['run4'], 'an ordinary run is as it was');
  assert.deepStrictEqual(kinds(['KH', J, '2H'], rc), ['run13'], 'a Joker for the ace');
  assert.deepStrictEqual(kinds(['7S', '7H', '7D'], rc), ['set']);
  const thirteen = C.RANKS.split('').map((r) => r + 'C');
  assert.deepStrictEqual(kinds(thirteen, rc).length > 0, true, 'all thirteen of a suit');
  assert.deepStrictEqual(kinds(thirteen.concat(J), rc), [], 'but never fourteen: a rank twice');
  const kA2 = R.shapes(['KH', 'AH', '2H'], rc)[0];
  assert.deepStrictEqual(R.place(kA2, ['3H'], rc).meld.cards, ['KH', 'AH', '2H', '3H']);
  assert.deepStrictEqual(R.place(kA2, ['QH'], rc).meld, Object.assign({}, kA2, { lo: 12, cards: ['QH', 'KH', 'AH', '2H'] }));
  const a23 = R.shapes(['AH', '2H', '3H'], rc)[0];
  assert.deepStrictEqual(R.place(a23, ['KH'], rc).meld, Object.assign({}, a23, { lo: 13, cards: ['KH', 'AH', '2H', '3H'] }), 'a King goes below a low ace');
  assert.strictEqual(R.place(a23, ['KH'], both), null);
  const jrun = R.shapes(['KH', J, '2H'], rc)[0];
  assert.deepStrictEqual(R.place(jrun, ['AH'], rc).how, 'swap', 'the ace takes the Joker’s place');
  const qk = R.shapes(thirteen.slice(0, 12), rc)[0]; // 2 to K
  assert.deepStrictEqual([R.place(qk, ['AC'], rc).meld.cards.length, R.place(R.place(qk, ['AC'], rc).meld, [J], rc)], [13, null], 'a run of thirteen is full');
  assert.strictEqual(R.worth('AS', rc), 15, 'an ace left counts 15, as where it can be high');
  { // a whole turn: K A 2 melded, Q laid off below
    const s = setup(R, { players: 2, ace: 'round' }, [['KH', 'AH', '2H', 'QH', '9C'], ['5S', '6S', '8D']], 'TD', ['4C', '7D']);
    R.act(s, 0, { type: 'draw', from: 'stock' });
    R.act(s, 0, { type: 'meld', cards: ['KH', 'AH', '2H'] });
    R.act(s, 0, { type: 'layoff', cards: ['QH'], meld: 0 });
    assert.deepStrictEqual(s.melds[0].cards, ['QH', 'KH', 'AH', '2H']);
    const plan = R.bestMelds(['QH', 'KH', 'AH', '2H', '3H', '9C'], s.opts, 0);
    assert.deepStrictEqual(plan.melds.map((m) => m.cards), [['QH', 'KH', 'AH', '2H', '3H']], 'the computer finds a run round the corner');
  }

  // Laying off only once you have melded: not before a meld of your own, but in the same turn after one.
  {
    const s = setup(R, { players: 2, layoff: 'melded' }, [['7C', '8D', '8S', '8H', 'KD'], ['2H', 'KH', 'QD']], '2D', ['3S', '9D', '4H']);
    s.melds = [{ kind: 'run', suit: 'C', lo: 4, cards: ['4C', '5C', '6C'], by: 1 }];
    R.act(s, 0, { type: 'draw', from: 'stock' });
    assert.strictEqual(R.view(s, 0).open, false);
    assert.throws(() => R.act(s, 0, { type: 'layoff', cards: ['7C'], meld: 0 }), /meld of your own first/i);
    R.act(s, 0, { type: 'meld', cards: ['8D', '8S', '8H'] });
    R.act(s, 0, { type: 'layoff', cards: ['7C'], meld: 0 });
    assert.deepStrictEqual(s.melds[0].cards, ['4C', '5C', '6C', '7C'], 'after a meld of your own, in the same turn');
    R.act(s, 0, { type: 'undo' });
    assert.throws(() => R.act(s, 0, { type: 'layoff', cards: ['7C'], meld: 0 }), /meld of your own first/i, 'taken back, the meld does not count');
    const t = setup(R, { players: 2 }, [['7C', 'KD'], ['2H', 'KH', 'QD']], '2D', ['3S', '9D']);
    t.melds = [{ kind: 'run', suit: 'C', lo: 4, cards: ['4C', '5C', '6C'], by: 1 }];
    R.act(t, 0, { type: 'draw', from: 'stock' }); R.act(t, 0, { type: 'layoff', cards: ['7C'], meld: 0 });
    assert.strictEqual(t.melds[0].cards.length, 4, 'at any time, as before');
  }

  // When the stock runs out: once, as before, or every time (up to ten times in a hand).
  for (const G of [R, K]) {
    const s = setup(G, { players: 2, reshuffle: 'always' }, [['9D', '2C'], ['KH', 'QD']], 'JD', []);
    s.discard = ['5S', '6H', 'JD']; s.reused = 1; s.opened = [true, true];
    G.act(s, 0, { type: 'draw', from: 'stock' });
    assert.deepStrictEqual([s.phase, s.reused, s.discard], ['play', 2, ['JD']], `${G.id}: remade a second time`);
    const t = setup(G, { players: 2, reshuffle: 'always' }, [['9D', '2C'], ['KH', 'QD']], 'JD', []);
    t.discard = ['5S', '6H', 'JD']; t.reused = 10;
    G.act(t, 0, { type: 'draw', from: 'stock' });
    assert.strictEqual(t.phase, 'handOver', `${G.id}: but not an eleventh time`);
    const u = setup(G, { players: 2 }, [['9D', '2C'], ['KH', 'QD']], 'JD', []);
    u.discard = ['5S', '6H', 'JD']; u.reused = 1;
    G.act(u, 0, { type: 'draw', from: 'stock' });
    assert.strictEqual(u.phase, 'handOver', `${G.id}: once, as before`);
  }

  // Kalooki, going past the limit at a table played to the last player: back in once, on the highest
  // score of those still within the limit; out the second time.
  {
    const s = setup(K, { players: 3, ending: 'last', limit: 100, buyBack: true }, [['QH', 'KH', 'AH', 'JH'], [J, 'AS', '5D'], ['2C']], '4S', ['2D', '6H', 'TH']);
    s.opened = [true, true, true]; s.down = [true, true, true]; s.scores = [0, 80, 90];
    K.act(s, 0, { type: 'draw', from: 'stock' }); K.act(s, 0, { type: 'meld', cards: ['QH', 'KH', 'AH'] });
    K.act(s, 0, { type: 'layoff', cards: ['JH'], meld: 0 }); K.act(s, 0, { type: 'discard', card: 'TH' });
    assert.deepStrictEqual([s.phase, s.gone, s.scores, s.handResult.back, s.handResult.out], ['handOver', [false, false, false], [0, 92, 92], [1], []], 'past 100 on 111: back in on 92, the highest within the limit');
    assert(s.log.some((l) => / Is Past 100 and Buys Back In on 92$/.test(l)));
    K.next(s);
    s.turn = 0; s.phase = 'draw'; s.hands = [['2C', '3C'], ['KS', 'KD', 'QS'], ['4C']]; s.scores = [0, 95, 50]; s.opened = [true, true, true];
    K.act(s, 0, { type: 'draw', from: 'stock' }); s.hands[0] = ['2C']; K.act(s, 0, { type: 'discard', card: '2C' });
    assert.deepStrictEqual([s.gone, s.handResult.out, s.phase], [[false, true, false], [1], 'handOver'], 'the second time, out');
    const old = setup(K, { players: 3, ending: 'last', limit: 100 }, [['QH', 'KH', 'AH', 'JH'], [J, 'AS', '5D'], ['2C']], '4S', ['2D', '6H', 'TH']);
    delete old.opts.buyBack; // saved before the setting
    old.opened = [true, true, true]; old.down = [true, true, true]; old.scores = [0, 80, 90];
    K.act(old, 0, { type: 'draw', from: 'stock' }); K.act(old, 0, { type: 'meld', cards: ['QH', 'KH', 'AH'] });
    K.act(old, 0, { type: 'layoff', cards: ['JH'], meld: 0 }); K.act(old, 0, { type: 'discard', card: 'TH' });
    assert.deepStrictEqual(old.gone, [false, true, false], 'without the setting, out at once');
  }

  // Kalooki, two cards at most on one end of a run in a turn.
  {
    const hands = [['8H', '9H', 'TH', '4H', 'KD', '3C'], ['2C', '5S', '6D']];
    const s = setup(K, { players: 2, twoEnds: true }, hands, '2D', ['3S', '9D']);
    s.opened = [true, true]; s.melds = [{ kind: 'run', suit: 'H', lo: 5, cards: ['5H', '6H', '7H'], by: 1 }];
    K.act(s, 0, { type: 'draw', from: 'stock' });
    K.act(s, 0, { type: 'layoff', cards: ['8H'], meld: 0 });
    K.act(s, 0, { type: 'layoff', cards: ['9H'], meld: 0 });
    assert.throws(() => K.act(s, 0, { type: 'layoff', cards: ['TH'], meld: 0 }), /Two cards at most/i);
    K.act(s, 0, { type: 'layoff', cards: ['4H'], meld: 0 });
    assert.deepStrictEqual([s.melds[0].cards, K.view(s, 0).ends], [['4H', '5H', '6H', '7H', '8H', '9H'], { '0hi': 2, '0lo': 1 }], 'the other end is open');
    K.act(s, 0, { type: 'undo' });
    K.act(s, 0, { type: 'layoff', cards: ['8H'], meld: 0 }); K.act(s, 0, { type: 'layoff', cards: ['9H'], meld: 0 });
    assert.strictEqual(s.melds[0].cards.length, 5, 'taking cards back starts the count again');
    K.act(s, 0, { type: 'discard', card: 'KD' });
    s.hands[0] = ['TH', 'JH', '3C']; s.turn = 0; s.phase = 'draw';
    K.act(s, 0, { type: 'draw', from: 'stock' });
    K.act(s, 0, { type: 'layoff', cards: ['TH'], meld: 0 }); K.act(s, 0, { type: 'layoff', cards: ['JH'], meld: 0 });
    assert.strictEqual(s.melds[0].cards.length, 7, 'and so does a new turn');
    const free = setup(K, { players: 2 }, hands, '2D', ['3S', '9D']);
    free.opened = [true, true]; free.melds = [{ kind: 'run', suit: 'H', lo: 5, cards: ['5H', '6H', '7H'], by: 1 }];
    K.act(free, 0, { type: 'draw', from: 'stock' });
    for (const c of ['8H', '9H', 'TH']) K.act(free, 0, { type: 'layoff', cards: [c], meld: 0 });
    assert.strictEqual(free.melds[0].cards.length, 6, 'without the setting, as many as you like');
  }

  // Kalooki, calling three cards or fewer: the discard says so; one that does not bars going out next turn.
  {
    const s = setup(K, { players: 2, call: true }, [['5C', '9D', 'KS', '4H'], ['2C', '5S', '6D', '8H', 'TD']], '2D', ['3S', '9H', 'QC', '7C']);
    s.opened = [true, true];
    K.act(s, 0, { type: 'draw', from: 'stock' });
    K.act(s, 0, { type: 'discard', card: 'KS', call: true });
    assert.deepStrictEqual([s.uncalled[0], s.log[s.log.length - 1].endsWith('Discards the K♠')], [false, true], 'four left: nothing to call');
    K.act(s, 1, { type: 'draw', from: 'stock' }); K.act(s, 1, { type: 'discard', card: 'TD' });
    s.hands[0] = ['5C', '9D', '4H'];
    K.act(s, 0, { type: 'draw', from: 'stock' });
    K.act(s, 0, { type: 'discard', card: '9D' }); // three left, not called
    assert.deepStrictEqual([s.uncalled[0], /Did Not Call/.test(s.log[s.log.length - 1])], [true, true]);
    assert.strictEqual(K.view(s, 0).barred, true);
    K.act(s, 1, { type: 'draw', from: 'stock' }); K.act(s, 1, { type: 'discard', card: '8H' });
    K.act(s, 0, { type: 'draw', from: 'stock' });
    s.hands[0] = ['5C']; // as if the rest had been laid off
    assert.throws(() => K.act(s, 0, { type: 'discard', card: '5C' }), /did not call/i, 'barred from going out');
    assert.deepStrictEqual(K.idleMove(s, 0), { type: 'undo', idle: true });
    s.hands[0] = ['5C', 'QC'];
    assert.strictEqual(K.bot(s, 0).type, 'discard');
    K.act(s, 0, { type: 'discard', card: 'QC', call: true });
    assert.deepStrictEqual([s.uncalled[0], s.phase], [false, 'draw'], 'and free again once that turn is over');
    const t = setup(K, { players: 2 }, [['5C', '9D', 'KS', '4H'], ['2C', '5S', '6D']], '2D', ['3S']);
    t.opened = [true, true];
    K.act(t, 0, { type: 'draw', from: 'stock' }); K.act(t, 0, { type: 'discard', card: 'KS' });
    assert.deepStrictEqual(t.uncalled, [false, false], 'nothing to call without the setting');
  }

  // A game saved before these settings has none of them in its rules: it plays move for move as a
  // game with the defaults does.
  for (const [G, opts, keys] of [[R, { players: 3 }, ['layoff', 'reshuffle']], [K, { players: 4, buying: true, ending: 'last', limit: 100 }, ['reshuffle', 'buyBack', 'twoEnds', 'call']], [R, { players: 2, ace: 'both', jokers: true }, ['layoff', 'reshuffle']]]) {
    const a = G.create(opts, names(G.normalise(opts).players), C.seeded(31));
    const b = JSON.parse(JSON.stringify(Object.assign({}, a, { rng: undefined })));
    keys.forEach((k) => { assert(k in b.opts); delete b.opts[k]; });
    delete b.uncalled;
    a.rng = C.seeded(32); b.rng = C.seeded(32);
    run(G, a); run(G, b);
    assert.deepStrictEqual([b.scores, b.handNo, b.log], [a.scores, a.handNo, a.log], `${G.id}: a game saved before the new settings plays as before`);
  }

  // Whole games with every new rule: no card lost, every meld a meld, and the game always ends.
  const count = (s) => s.hands.reduce((t, h) => t + h.length, 0) + s.stock.length + s.discard.length + s.melds.reduce((t, m) => t + m.cards.length, 0);
  let games = 0, hands = 0, corners = 0, backs = 0, remade = 0, calls = 0, barredTurns = 0;
  for (const [G, sets] of [[R, [{ ace: 'round' }, { ace: 'round', jokers: true, players: 3 }, { layoff: 'melded', players: 5 }, { reshuffle: 'always', players: 2 }, { ace: 'round', layoff: 'melded', reshuffle: 'always', players: 8 }]],
    [K, [{ ending: 'last', buyBack: true, limit: 100 }, { twoEnds: true, players: 3 }, { call: true, players: 2 }, { reshuffle: 'always', buying: true }, { ending: 'last', buyBack: true, twoEnds: true, call: true, reshuffle: 'always', players: 5, limit: 100 }]]]) {
    for (const opts of sets) {
      for (let seed = 1; seed <= Math.max(3, Math.ceil(GAMES / 10)); seed++) {
        const o = G.normalise(opts), s = G.create(opts, names(o.players), C.seeded(seed * 13 + games));
        const total = G === K ? 106 : 52 * o.decks + (o.jokers ? 2 : 0);
        let was = 0;
        run(G, s, (st) => {
          assert.strictEqual(count(st), total, 'every card is somewhere');
          for (const m of st.melds) {
            assert(G.shapes(m.cards, st.opts).some((w) => w.kind === m.kind && (w.kind === 'set' || w.lo === m.lo)), `a meld on the table is a meld: ${m.cards}`);
            if (m.kind === 'run' && m.lo + m.cards.length - 1 > 14) corners++;
          }
          if (st.reused > 1) remade++;
          if (st.log.length && /Calls: /.test(st.log[st.log.length - 1])) calls++;
          if (st.uncalled && st.uncalled.some(Boolean)) barredTurns++;
          if ((st.phase === 'handOver' || st.phase === 'gameOver') && st.handNo !== was) {
            was = st.handNo; hands++;
            backs += (st.handResult.back || []).length;
          }
        });
        if (o.ending === 'last') assert(s.winners.every((i) => !s.gone[i]));
        games++;
      }
    }
  }
  assert(corners > 0 && backs > 0 && calls > 0 && remade > 0, `runs round the corner ${corners}, bought back in ${backs}, calls ${calls}, stocks remade again ${remade}`);
  console.log(`rules    ok  Rummy and Kalooki house rules: ${games} games, ${hands} hands, runs round the corner, laying off once melded, the stock remade every time, buying back in (${backs}), two cards an end, calling (${calls} calls)`);
}

// ---------- contract rummy (7 December 2026) ----------
{
  const K = contract, J = K.JOKER;
  const opts = (contracts, players) => K.normalise({ contracts, players: players || 3 });
  const setup = (contracts, stage, hands, top, stock) => {
    const s = K.create({ contracts, players: hands.length }, names(hands.length), C.seeded(7));
    s.stage = stage; s.hands = hands.map((h) => h.slice()); s.discard = [top]; s.stock = (stock || ['2C', '3D', '4S', '5H', '6C', '7D']).slice();
    s.turn = 0; s.phase = 'draw'; s.discarder = hands.length - 1; s.bought = true; // (no offer to buy, unless a test asks for one)
    return s;
  };
  // The ways of playing, and what each sets for itself.
  assert.deepStrictEqual([K.defaults.contracts, K.defaults.players, K.minPlayers, K.maxPlayers], ['liverpool', 4, 3, 8]);
  assert.strictEqual(K.normalise({ contracts: 'nonsense' }).contracts, 'liverpool');
  assert.deepStrictEqual(['liverpool', 'shanghai', 'jamaica'].map((c) => { const o = opts(c); return [o.ace, o.reshuffle, o.double, o.scoring, o.buying, o.lastDiscard]; }),
    [['both', 'always', false, 'penalty', true, false], ['high', 'always', false, 'penalty', true, false], ['both', 'once', true, 'penalty', true, false]]);
  const words = (c) => K.CONTRACTS[c].deals.map(K.contractText);
  assert.deepStrictEqual(words('liverpool'), ['Two Sets', 'A Set and a Run', 'Two Runs', 'Three Sets', 'Two Sets and a Run', 'A Set and Two Runs', 'Three Runs']);
  assert.deepStrictEqual(words('shanghai').slice(7), ['A Set and a Run of Ten', 'Three Sets and a Run of Five', 'Three Runs of Five']);
  assert.deepStrictEqual(words('jamaica'), ['Three Sets', 'Two Sets and a Run', 'A Set and Two Runs', 'Three Runs', 'Four Sets', 'Three Sets and a Run', 'Two Sets and Two Runs', 'A Set and Three Runs', 'Four Runs']);
  // Cards dealt, and packs for the players: two packs and four Jokers up to four, three for five or six, four for seven or eight.
  for (const [c, players, size, total] of [['liverpool', 4, 10, 108], ['liverpool', 5, 10, 162], ['shanghai', 8, 11, 216], ['jamaica', 3, 9, 108]]) {
    const s = K.create({ contracts: c, players }, names(players), C.seeded(3));
    const all = s.hands.flat().concat(s.stock, s.discard);
    assert.deepStrictEqual([s.stage, s.hands[0].length, all.length, all.filter((x) => x === J).length * 27], [0, size, total, total], `${c} for ${players}`);
  }
  // What the cards count, the way of playing's own.
  assert.deepStrictEqual(['AS', J, 'KD', '5H'].map((c) => K.worth(c, opts('liverpool'))), [15, 15, 10, 5]);
  assert.deepStrictEqual(['AS', J, 'KD', '5H', '9C'].map((c) => K.worth(c, opts('shanghai'))), [15, 50, 10, 5, 5]);
  assert.deepStrictEqual(['AS', 'AH', J, 'QD', '4C'].map((c) => K.worth(c, opts('jamaica'))), [15, 1, 50, 10, 4], 'Jamaican Kalooki: black aces 15, red aces 1');

  // Melds: a run is four or more; the Joker rules of each way of playing.
  const kinds = (cards, c) => K.shapes(cards, opts(c)).map((m) => m.kind);
  assert.deepStrictEqual(kinds(['4H', '5H', '6H'], 'liverpool'), [], 'a run of three is not a run here');
  assert.deepStrictEqual(kinds(['4H', '5H', '6H', '7H'], 'liverpool'), ['run']);
  assert.deepStrictEqual(kinds(['8S', '8S', '8H'], 'liverpool'), ['set'], 'a set may hold one card twice, from two packs');
  assert.deepStrictEqual(kinds(['AH', '2H', '3H', '4H'], 'liverpool'), ['run']);
  assert.deepStrictEqual(kinds(['AH', '2H', '3H', '4H'], 'shanghai'), [], 'Shanghai: the ace is high only');
  assert.deepStrictEqual([kinds(['8S', J, J], 'liverpool').length > 0, kinds(['8S', J, J], 'shanghai'), kinds(['8S', J, J], 'jamaica')], [true, [], []], 'one Joker a meld in Shanghai; two real cards a set in Jamaica');
  assert.deepStrictEqual([kinds(['4H', J, J, '7H'], 'liverpool'), kinds(['4H', J, J, '7H'], 'jamaica')], [['run'], []], 'Jamaica: no two Jokers side by side');

  // The contract: exactly its melds, laid in one turn, the sets of different ranks.
  {
    const s = setup('liverpool', 0, [['7C', '7D', '7S', '9H', '9S', '9D', '4H', '5H', '6H', '7H', 'KC'], ['2H', '3S', 'QD', 'JC'], ['2S', '3C', 'QH', 'JD']], 'KS');
    K.act(s, 0, { type: 'draw', from: 'stock' });
    assert.throws(() => K.act(s, 0, { type: 'meld', cards: ['4H', '5H', '6H', '7H'] }), /two sets: there is no run in it/i);
    K.act(s, 0, { type: 'meld', cards: ['7C', '7D', '7S'] });
    assert.deepStrictEqual([K.view(s, 0).fresh, K.view(s, 0).met], [1, false]);
    assert.throws(() => K.act(s, 0, { type: 'discard', card: 'KC' }), /lay all of it, or take your cards back/i);
    assert.throws(() => K.act(s, 0, { type: 'layoff', cards: ['7H'], meld: 0 }), /Lay down your contract first: two sets/i);
    K.act(s, 0, { type: 'meld', cards: ['9H', '9S', '9D'] });
    assert.strictEqual(K.view(s, 0).met, true);
    assert.throws(() => K.act(s, 0, { type: 'meld', cards: ['4H', '5H', '6H', '7H'] }), /only lay off/i, 'no more melds once the contract is down');
    K.act(s, 0, { type: 'layoff', cards: ['7H'], meld: 0 });
    assert.strictEqual(s.melds[0].cards.length, 4, 'laying off in the same turn');
    K.act(s, 0, { type: 'undo' });
    assert.deepStrictEqual([s.melds.length, K.view(s, 0).met, s.hands[0].length], [0, false, 12], 'taken back, the contract is not met');
    K.act(s, 0, { type: 'meld', cards: ['7C', '7D', '7S'] }); K.act(s, 0, { type: 'meld', cards: ['9H', '9S', '9D'] });
    K.act(s, 0, { type: 'discard', card: 'KC' });
    assert.strictEqual(s.opened[0], true, 'down, once the turn ends');

    const t = setup('liverpool', 0, [['7C', '7D', '7S', '7H', '7C', '7D', 'KC'], ['2H', '3S'], ['2S', '3C']], 'KS');
    K.act(t, 0, { type: 'draw', from: 'stock' });
    K.act(t, 0, { type: 'meld', cards: ['7C', '7D', '7S'] });
    assert.throws(() => K.act(t, 0, { type: 'meld', cards: ['7H', '7C', '7D'] }), /different ranks/i);

    const u = setup('shanghai', 7, [['3C', '3D', '3S', '2H', '3H', '4H', '5H', '6H', '7H', '8H', '9H', 'TH', 'JH', 'KC'], ['2S', '4D'], ['2D', '4C']], 'KS');
    K.act(u, 0, { type: 'draw', from: 'stock' });
    assert.throws(() => K.act(u, 0, { type: 'meld', cards: ['2H', '3H', '4H', '5H', '6H', '7H', '8H', '9H'] }), /10 cards or more/i);
    K.act(u, 0, { type: 'meld', cards: ['2H', '3H', '4H', '5H', '6H', '7H', '8H', '9H', 'TH', 'JH'] });
    K.act(u, 0, { type: 'meld', cards: ['3C', '3D', '3S'] });
    assert.strictEqual(K.view(u, 0).met, true, 'Shanghai: a set and a run of ten');
  }

  // Liverpool's last deal: three runs, going out with every card at once and no discard.
  {
    const hand = ['4H', '5H', '6H', '7H', '8C', '9C', 'TC', 'JC', 'QC', '2S', '3S', '4S', '5S'];
    const s = setup('liverpool', 6, [hand.slice(0, 12), ['2H', '3D'], ['2D', '3C']], 'KS', ['5S']);
    assert.strictEqual(K.view(s, 0).last, true);
    K.act(s, 0, { type: 'draw', from: 'stock' }); // the 5♠: thirteen cards, three runs
    K.act(s, 0, { type: 'meld', cards: ['4H', '5H', '6H', '7H'] });
    K.act(s, 0, { type: 'meld', cards: ['8C', '9C', 'TC', 'JC'] });
    assert.throws(() => K.act(s, 0, { type: 'discard', card: 'QC' }), /lay all of it/i);
    K.act(s, 0, { type: 'meld', cards: ['2S', '3S', '4S', '5S'] });
    assert.throws(() => K.act(s, 0, { type: 'discard', card: 'QC' }), /go out all at once in the last deal: lay down every card, with no discard/i, 'the contract down, but a card left over');
    K.act(s, 0, { type: 'layoff', cards: ['QC'], meld: 1 });
    assert.deepStrictEqual([s.phase, s.handResult.winner, s.handResult.gained[0]], ['gameOver', 0, 0], 'out with every card, and the last deal ends the game');
    assert.deepStrictEqual(s.handResult.gained.slice(1), [5, 5], 'the others count their cards');
  }
  { // 8 December 2026: out of time with part of a contract down, it all goes back and the turn ends, one strike
    const s = setup('liverpool', 0, [['7S', '7H', '7D', '2C', '5D', '9H', 'JC', 'KD', '3S', '4H'], ['2H', '3D'], ['2D', '3C']], 'KS', ['5S']);
    K.act(s, 0, { type: 'draw', from: 'stock' });
    K.act(s, 0, { type: 'meld', cards: ['7S', '7H', '7D'] });
    assert.deepStrictEqual(K.idleMove(s, 0), { type: 'undo', idle: true });
    K.act(s, 0, K.idleMove(s, 0));
    assert.deepStrictEqual([s.turn, s.phase, s.hands[0].length, s.melds.length], [1, 'draw', 10, 0]);
  }

  // Jamaican Kalooki: runs of a contract in different suits, more melds after the contract, Jokers
  // never thrown away, and once down, the stock only.
  {
    const s = setup('jamaica', 2, [['8D', '8S', '8C', '4H', '5H', '6H', '7H', '9H', 'TH', 'JH', 'QH', '2C', '3C', '4C', '5C', '9S', '9D', J, 'KD'], ['2H', '3D'], ['2D', '3S']], 'KS', ['5S', '4D', '3H', '6D']);
    K.act(s, 0, { type: 'draw', from: 'stock' });
    K.act(s, 0, { type: 'meld', cards: ['8D', '8S', '8C'] });
    K.act(s, 0, { type: 'meld', cards: ['4H', '5H', '6H', '7H'] });
    assert.throws(() => K.act(s, 0, { type: 'meld', cards: ['9H', 'TH', 'JH', 'QH'] }), /runs of one contract must be in different suits/i);
    K.act(s, 0, { type: 'meld', cards: ['2C', '3C', '4C', '5C'] });
    K.act(s, 0, { type: 'meld', cards: ['9H', 'TH', 'JH', 'QH'] });
    assert.strictEqual(s.melds.length, 4, 'Jamaica: more melds once the contract is down');
    assert.throws(() => K.act(s, 0, { type: 'discard', card: J }), /A Joker cannot be discarded/i);
    K.act(s, 0, { type: 'discard', card: 'KD' });
    s.bought = true; K.act(s, 1, { type: 'draw', from: 'stock' }); K.act(s, 1, { type: 'discard', card: '2H' });
    s.bought = true; K.act(s, 2, { type: 'draw', from: 'stock' }); K.act(s, 2, { type: 'discard', card: '2D' });
    assert.throws(() => K.act(s, 0, { type: 'draw', from: 'discard' }), /draw from the stock/i);
    assert.strictEqual(K.view(s, 0).open, true);
  }

  // Buying: three times a deal, a penalty card each time, and none once down.
  {
    const offer = (buys, opened) => {
      const s = setup('liverpool', 0, [['2C', '5D', 'KS', 'QS'], ['7C', '7D', '9S', '9H', 'TD'], ['3H', '4S', 'JD', 'AC']], '7H', ['5C', '6D', '8S', '2D']);
      s.bought = false; s.buys[1] = buys; s.opened[1] = opened;
      K.act(s, 0, { type: 'draw', from: 'stock' });
      return s;
    };
    const s = offer(0, false);
    assert.deepStrictEqual([s.phase, s.turn], ['buy', 1], 'the 7♥ is offered to the player it helps');
    K.act(s, 1, { type: 'buy', take: true });
    assert.deepStrictEqual([s.hands[1].length, s.buys[1], s.stock.length, s.hands[0].length, s.phase], [7, 1, 2, 5, 'play'], 'the discard and a penalty card, and the drawer draws');
    assert.strictEqual(offer(2, false).phase, 'buy');
    assert.strictEqual(offer(3, false).phase, 'play', 'three buys at most');
    assert.strictEqual(offer(0, true).phase, 'play', 'none once your contract is down');
  }

  // Whole games of each way of playing, by the computer: every card somewhere, every meld one the
  // game allows, every contract laid as the deal asks, and the lowest total wins after the last deal.
  const count = (s) => s.hands.reduce((t, h) => t + h.length, 0) + s.stock.length + s.discard.length + s.melds.reduce((t, m) => t + m.cards.length, 0);
  let games = 0, deals = 0, outs = 0, bought = 0, laid = 0, voids = 0;
  for (const c of ['liverpool', 'shanghai', 'jamaica']) {
    for (const players of [3, 4, 6, 8]) {
      for (let seed = 1; seed <= Math.max(1, Math.ceil(GAMES / 60)); seed++) {
        const s = K.create({ contracts: c, players }, names(players), C.seeded(seed * 101 + players));
        const total = 54 * (players <= 4 ? 2 : players <= 6 ? 3 : 4), cr = K.CONTRACTS[c];
        let was = s.opened.slice(), stage = 0;
        run(K, s, (st) => {
          assert.strictEqual(count(st), total, 'every card is somewhere');
          for (const m of st.melds) assert(K.shapes(m.cards, st.opts).some((w) => w.kind === m.kind), `a meld on the table is a meld: ${m.cards}`);
          if (st.phase === 'draw' || st.phase === 'play' || st.phase === 'buy') {
            st.opened.forEach((o, i) => {
              if (o && !was[i]) {
                const mine = st.melds.filter((m) => m.by === i), want = cr.deals[st.stage];
                const sets = mine.filter((m) => m.kind === 'set').length, runs = mine.filter((m) => m.kind === 'run').length;
                const wantSets = want.filter((r) => r.kind === 'set').length, wantRuns = want.length - wantSets;
                assert(cr.more ? sets >= wantSets && runs >= wantRuns : sets === wantSets && runs === wantRuns, `${c}: the contract laid as the deal asks`);
                laid++;
              }
            });
            was = st.opened.slice();
          }
          if (st.phase === 'handOver' || st.phase === 'gameOver') {
            if (st.handResult.void) voids++; else { assert.strictEqual(st.stage, stage, 'one deal for each contract, in order'); stage++; }
            if (st.handResult.winner != null) outs++;
            bought += st.buys.reduce((t, x) => t + x, 0);
            deals++;
            was = st.names.map(() => false);
          }
        });
        assert.deepStrictEqual([s.stage, stage], [cr.deals.length - 1, cr.deals.length], `${c}: every deal played`);
        assert.deepStrictEqual(s.winners, s.scores.map((x, i) => i).filter((i) => s.scores[i] === Math.min(...s.scores)), `${c}: the lowest total wins`);
        games++;
      }
    }
  }
  assert(bought > 0 && outs > deals * 0.7, `buys ${bought}, deals ended by someone going out ${outs} of ${deals}`);
  console.log(`contract ok  Contract Rummy: contracts, runs of four, the sets of different ranks, Liverpool's last deal all at once, Shanghai's run of ten and one Joker a meld, Jamaica's rules, three buys a deal; ${games} games by the computer, ${deals} deals (${outs} gone out, ${voids} void), ${laid} contracts laid, ${bought} buys`);
}

// ---------- rummy 500 (8 December 2026) ----------
{
  const R = rummy500, J = R.JOKER;
  const setup = (hands, pile, opts, stock) => {
    const s = R.create(Object.assign({ players: hands.length }, opts || {}), names(hands.length), C.seeded(5));
    s.hands = hands.map((h) => h.slice()); s.discard = pile.slice(); s.stock = (stock || ['2C', '3D', '4S', '5H', '6C', '7D']).slice();
    s.melds = []; s.turn = 0; s.phase = 'draw';
    return s;
  };
  // The game and what it sets for itself: the ace high or low, no bonus for going out in one go, decks by players.
  assert.deepStrictEqual([R.name, R.minPlayers, R.maxPlayers, R.defaults.target, R.defaults.players], ['Rummy 500', 2, 8, 500, 4]);
  assert.deepStrictEqual([3, 4, 5, 8].map((n) => R.normalise({ players: n }).decks), [1, 1, 2, 2], 'one deck up to four, two for five or more');
  const o = R.normalise({ ace: 'low', double: true, target: 77, topCard: 'x' });
  assert.deepStrictEqual([o.ace, o.double, o.scoring, o.target, o.topCard, o.lastDiscard, o.jokers], ['both', false, 'melds', 500, 'use', false, false]);
  assert.strictEqual(R.decksFor, null, 'no Decks setting: the table sets them');
  // Cards dealt: thirteen each for two, seven for more, from one deck or two (and two Jokers where chosen).
  for (const [players, jokers, size, total] of [[2, false, 13, 52], [3, true, 7, 54], [4, false, 7, 52], [5, false, 7, 104], [8, true, 7, 106]]) {
    const s = R.create({ players, jokers }, names(players), C.seeded(players));
    const all = s.hands.flat().concat(s.stock, s.discard);
    assert.deepStrictEqual([s.hands[0].length, all.length, s.discard.length], [size, total, 1], `${players} players`);
  }
  // What cards score: melded, an ace 15 but 1 low in A 2 3; a Joker 15; held, the same against you.
  assert.deepStrictEqual(['AS', 'KD', 'TC', '9H', '2S', J].map((c) => R.worth(c, o)), [15, 10, 10, 9, 2, 15]);
  const meld = (cards, kind) => R.shapes(cards, o).find((m) => !kind || m.kind === kind);
  assert.deepStrictEqual([R.meldPts(meld(['AH', '2H', '3H']), o), R.meldPts(meld(['QH', 'KH', 'AH']), o), R.meldPts(meld(['AH', 'AS', 'AD']), o), R.meldPts(meld(['4C', J, '6C']), o)],
    [6, 35, 45, 25], 'A 2 3 is 6, Q K A 35, three aces 45, a Joker 15');
  assert.deepStrictEqual(R.shapes(['KH', 'AH', '2H'], o), [], 'never round the corner');

  // Taking from deep in the pile: the card and every card above it, the deepest to be used at once.
  {
    const s = setup([['7H', '8H', 'KC', '2D'], ['3C', '4C', '5C']], ['9S', '6H', 'QD', 'JS', '4D']);
    assert.throws(() => R.act(s, 0, { type: 'draw', from: 'discard', at: 0 }), /cannot take the 9♠: it has to go straight into a meld/i, 'a card that would go nowhere cannot be taken');
    assert.throws(() => R.act(s, 0, { type: 'draw', from: 'discard', at: 7 }), /no such card/i);
    assert.deepStrictEqual(R.view(s, 0).pileCards, ['9S', '6H', 'QD', 'JS', '4D'], 'the whole pile can be seen, oldest first');
    assert.strictEqual(R.canTake(s.hands[0], s.discard, 1, s.melds, s.opts), true);
    assert.strictEqual(R.canTake(s.hands[0], s.discard, 4, s.melds, s.opts), false, 'the 4♦ alone would go nowhere');
    R.act(s, 0, { type: 'draw', from: 'discard', at: 1 });
    assert.deepStrictEqual([s.discard, s.hands[0].length, s.took, s.owe, R.view(s, 0).taken, R.view(s, 0).canUndo], [['9S'], 8, '6H', true, 4, true]);
    assert.match(s.log[s.log.length - 1], /Takes the 6♥ and the 3 Cards Above It/);
    assert.throws(() => R.act(s, 0, { type: 'discard', card: 'KC' }), /meld the 6♥ first: a card taken from the discard pile is used at once/i);
    assert.throws(() => R.act(s, 0, { type: 'meld', cards: ['QD', 'JS', 'KC'] }), /Those cards do not make/i);
    // Put back: the cards go back where they were, in order.
    R.act(s, 0, { type: 'undo' });
    assert.deepStrictEqual([s.discard, s.hands[0], s.phase], [['9S', '6H', 'QD', 'JS', '4D'], ['7H', '8H', 'KC', '2D'], 'draw']);
    R.act(s, 0, { type: 'draw', from: 'discard', at: 1 });
    R.act(s, 0, { type: 'meld', cards: ['6H', '7H', '8H'] });
    assert.deepStrictEqual([s.owe, s.melds[0].own], [false, [0, 0, 0]]);
    // Taken back, the deepest is owed again.
    R.act(s, 0, { type: 'undo' });
    assert.strictEqual(s.owe, true, 'taking cards back owes the deepest again');
    R.act(s, 0, { type: 'meld', cards: ['6H', '7H', '8H'] });
    // More than one card taken: the old top card may be thrown straight back.
    R.act(s, 0, { type: 'discard', card: '4D' });
    assert.deepStrictEqual([s.discard, s.turn], [['9S', '4D'], 1]);
  }
  // A meld first that leaves out the card owed is refused; the card laid off on a meld counts as used.
  {
    const s = setup([['5S', '5D', 'QC', '2H'], ['3C']], ['9C', '7S', 'KD']);
    s.melds = [{ kind: 'run', suit: 'S', lo: 8, cards: ['8S', '9S', 'TS'], by: 1, own: [1, 1, 1] }];
    s.hands[0].push('5H');
    R.act(s, 0, { type: 'draw', from: 'discard', at: 1 }); // the 7♠ goes on the 8 9 10 of spades
    assert.throws(() => R.act(s, 0, { type: 'meld', cards: ['5S', '5D', '5H'] }), /Meld the 7♠ first/i);
    assert.throws(() => R.act(s, 0, { type: 'layoff', cards: ['KD'], meld: 0 }), /Use the 7♠ first/i);
    R.act(s, 0, { type: 'layoff', cards: ['7S'], meld: 0 });
    assert.deepStrictEqual([s.melds[0].cards, s.melds[0].own, R.view(s, 1).melded], [['7S', '8S', '9S', 'TS'], [0, 1, 1, 1], [7, 27]], 'the card laid off scores for whoever laid it off');
    R.act(s, 0, { type: 'meld', cards: ['5S', '5D', '5H'] });
    assert.deepStrictEqual(R.view(s, 0).melded, [22, 27]);
  }
  // The top card alone: under the default it must be used at once too; where it may be kept, it may not be thrown back.
  {
    const s = setup([['7H', '9C', 'KC'], ['3C']], ['2S', 'QD']);
    assert.throws(() => R.act(s, 0, { type: 'draw', from: 'discard' }), /cannot take the Q♦: it has to go straight into a meld/i);
    const t = setup([['7H', '9C', 'KC'], ['3C']], ['2S', 'QD'], { topCard: 'free' });
    R.act(t, 0, { type: 'draw', from: 'discard' });
    assert.deepStrictEqual([t.owe, R.view(t, 0).canUndo], [false, false]);
    assert.throws(() => R.act(t, 0, { type: 'discard', card: 'QD' }), /cannot discard the card you have just taken/i);
    R.act(t, 0, { type: 'discard', card: 'KC' });
    assert.throws(() => R.act(t, 1, { type: 'draw', from: 'discard', at: 0 }), /cannot take the 2♠: it has to go straight/i, 'deeper than the top, the card must be used, whatever the setting');
  }
  // A Joker once melded stays: no swapping it out.
  {
    const s = setup([['5C', 'KD', '2H'], ['3D']], ['8S'], { jokers: true });
    s.melds = [{ kind: 'run', suit: 'C', lo: 4, cards: ['4C', J, '6C'], by: 1, own: [1, 1, 1] }];
    assert.strictEqual(R.place(s.melds[0], ['5C'], s.opts), null, 'the 5♣ does not take the Joker’s place');
    assert.strictEqual(rummy.place(s.melds[0], ['5C'], rummy.normalise({ jokers: true })).how, 'swap', '(as it still does in Rummy)');
  }
  // Going out: the last card melded or laid off ends the hand (or, where chosen, only a discard does).
  {
    const s = setup([['7H', '8H', '9H'], ['KC', 'KD', '2S'], ['3C']], ['4D']);
    s.melds = [{ kind: 'set', rank: 'Q', cards: ['QC', 'QD', 'QS'], by: 1, own: [1, 1, 1] }];
    R.act(s, 0, { type: 'draw', from: 'stock' }); // the 7♦
    R.act(s, 0, { type: 'discard', card: '7D' });
    R.act(s, 1, { type: 'draw', from: 'stock' });
    R.act(s, 1, { type: 'discard', card: '6C' });
    R.act(s, 2, { type: 'draw', from: 'stock' });
    R.act(s, 2, { type: 'discard', card: '5H' });
    R.act(s, 0, { type: 'draw', from: 'stock' }); // the 4♠
    s.hands[0] = ['7H', '8H', '9H', 'QH'];
    R.act(s, 0, { type: 'layoff', cards: ['QH'], meld: 0 });
    R.act(s, 0, { type: 'meld', cards: ['7H', '8H', '9H'] });
    const r = s.handResult;
    assert.deepStrictEqual([s.phase, r.winner, r.melded, r.left, r.gained, s.scores], ['handOver', 0, [34, 30, 0], [0, 22, 3], [34, 8, -3], [34, 8, -3]], 'melds less cards held, below nought too');
    assert.strictEqual(r.clean, false, 'no bonus for going out in one go');
    const t = setup([['7H', '8H', '9H'], ['KC']], ['4D'], { lastDiscard: true });
    R.act(t, 0, { type: 'draw', from: 'stock' });
    t.hands[0] = ['7H', '8H', '9H'];
    assert.throws(() => R.act(t, 0, { type: 'meld', cards: ['7H', '8H', '9H'] }), /Keep one card back/i);
    // (8 December 2026) So a discard that could only go down with the last cards held is not on offer.
    const u = setup([['5S', '6S'], ['KC', 'KD'], ['3C', '9H']], ['2D', '7S'], { lastDiscard: true });
    assert.deepStrictEqual([R.canTake(u.hands[0], u.discard, 1, u.melds, u.opts), R.bot(u, 0)], [false, { type: 'draw', from: 'stock' }]);
    assert.throws(() => R.act(u, 0, { type: 'draw', from: 'discard' }), /a card kept back for your discard/i);
    u.hands[0].push('9D');
    assert.strictEqual(R.canTake(u.hands[0], u.discard, 1, u.melds, u.opts), true, 'with a card to spare it is');
  }
  // The stock gone: it is not remade; the player to draw may still take from the pile, or end the hand.
  {
    const s = setup([['7H', '8H', 'KC'], ['3C', 'QS']], ['9H', '2D'], {}, []);
    assert.strictEqual(R.bot(s, 0).from, 'discard', 'the computer takes what it can use before the hand ends');
    R.act(s, 0, { type: 'draw', from: 'stock' });
    assert.deepStrictEqual([s.phase, s.handResult.winner, s.handResult.gained, s.reused], ['handOver', null, [-25, -13], 0]);
  }
  // The game: to 500 or more, the highest wins; tied for highest, another hand.
  {
    const s = setup([['7H', '8H', '9H'], ['KC']], ['4D']);
    s.scores = [480, 520];
    R.act(s, 0, { type: 'draw', from: 'stock' });
    s.hands[0] = ['7H', '8H', '9H'];
    R.act(s, 0, { type: 'meld', cards: ['7H', '8H', '9H'] });
    assert.deepStrictEqual([s.scores, s.phase, s.handResult.tie], [[504, 510], 'gameOver', false]);
    assert.deepStrictEqual(s.winners, [1], 'the highest wins, not whoever went out');
    const t = setup([['7H', '8H', '9H'], ['KC']], ['4D']);
    t.scores = [486, 520];
    R.act(t, 0, { type: 'draw', from: 'stock' });
    t.hands[0] = ['7H', '8H', '9H'];
    R.act(t, 0, { type: 'meld', cards: ['7H', '8H', '9H'] });
    assert.deepStrictEqual([t.scores, t.phase, t.handResult.tie, t.winners], [[510, 510], 'handOver', true, null], 'tied for highest at 510: another hand');
  }
  // The computer: it takes from deep in the pile when the melds are worth it, and not for a scrap.
  {
    const s = setup([['QH', 'KH', '5C', '9D', '2S', '3D', '8C'], ['3C', '4C', '5D', '6S', '7S', '8D', 'JC']], ['AH', '4S', '6H', '7C', 'JS']);
    assert.deepStrictEqual(R.bot(s, 0), { type: 'draw', from: 'discard', at: 0 }, 'the A♥ with Q K: worth the four cards above it, early in a hand');
    const t = setup([['QH', '5C', '9D', '2S', '3D', '8C', 'JD'], ['3C', '4C']], ['TD', 'KS', 'KC', '9H', 'AS', '7C']);
    assert.deepStrictEqual(R.bot(t, 0), { type: 'draw', from: 'stock' }, 'not 9 10 J for five dear cards, with a player two cards from going out');
  }
  // Whole games by the computer, at every size of table and every setting.
  let games = 0, hands = 0, outs = 0, deep = 0, takes = 0, putBack = 0;
  for (let k = 0; k < Math.max(12, Math.ceil(GAMES / 5)); k++) {
    const players = [2, 3, 4, 5, 6, 8][k % 6];
    const opts = { players, jokers: k % 3 === 0, lastDiscard: k % 4 === 1, topCard: k % 5 === 2 ? 'free' : 'use', target: k % 7 === 3 ? 250 : 500 };
    const s = R.create(opts, names(players), C.seeded(k * 31 + 7));
    const total = (players >= 5 ? 104 : 52) + (opts.jokers ? 2 : 0);
    let n = 0;
    while (s.phase !== 'gameOver') {
      if (++n > 100000) throw new Error('rummy 500: the game did not finish');
      if (s.phase === 'handOver') {
        hands++; if (s.handResult.winner != null) outs++;
        assert.deepStrictEqual(s.handResult.gained, s.handResult.melded.map((m, i) => m - s.handResult.left[i]));
        R.next(s); continue;
      }
      const p = R.pending(s)[0], a = R.bot(s, p);
      if (a.type === 'draw' && a.from === 'discard') { takes++; if (a.at < s.discard.length - 1) deep++; }
      if (a.type === 'undo' && !s.dirty) putBack++;
      R.act(s, p, a);
      const count = s.hands.reduce((t, h) => t + h.length, 0) + s.stock.length + s.discard.length + s.melds.reduce((t, m) => t + m.cards.length, 0);
      assert.strictEqual(count, total, 'every card is somewhere');
      for (const m of s.melds) {
        assert(m.own.length === m.cards.length && R.shapes(m.cards, s.opts).some((w) => w.kind === m.kind), 'a meld is a meld, and every card in it has its owner');
      }
    }
    hands++; if (s.handResult.winner != null) outs++;
    const top = Math.max(...s.scores);
    assert(top >= s.opts.target && s.winners.length === 1 && s.scores[s.winners[0]] === top, 'one winner, the highest, at the target or past it');
    games++;
  }
  assert(deep > hands && outs > hands * 0.8, `deep takes ${deep}, hands gone out ${outs} of ${hands}`);
  // Rummy, Kalooki and Contract Rummy are untouched: their melds carry no owners, their views no pile.
  {
    const s = rummy.create({}, names(3), C.seeded(2));
    run(rummy, s);
    assert(s.melds.every((m) => !m.own) && rummy.view(s, 0).pileCards === null && rummy.view(s, 0).melded === null);
  }
  console.log(`rummy500 ok  Rummy 500: taking from deep in the pile, the deepest card used at once, melds and lay-offs scoring for whoever lays them, aces 15 or 1 low, the stock not remade, to 500 with ties played off; ${games} games by the computer, ${hands} hands (${outs} gone out), ${takes} takes from the pile (${deep} from deep in it), ${putBack} put back`);
}

// ---------- two decks (Shed and Rummy) ----------
{
  const S = shed, R = rummy, K = kalooki;
  const { deckChoice } = require('../engine/room.js');
  const count = (list, c) => list.filter((x) => x === c).length;

  // How many decks: enough for the players, or two by choice; a game saved before has none, and is one.
  assert.deepStrictEqual([4, 5, 6, 8].map((n) => S.normalise({ players: n }).decks), [1, 1, 2, 2], 'Shed: six or more need two');
  assert.deepStrictEqual([6, 7, 8].map((n) => R.normalise({ players: n }).decks), [1, 2, 2], 'Rummy: seven or more need two');
  assert.strictEqual(S.normalise({ players: 3, decks: 2 }).decks, 2, 'two by choice');
  assert.strictEqual(S.normalise({ players: 7, decks: 1 }).decks, 2, 'one cannot deal to seven');
  assert.strictEqual(S.normalise({ style: 'house', players: 4 }).decks, 1, 'old rules: one deck');
  assert.strictEqual(R.normalise({ players: 4 }).decks, 1);
  assert.strictEqual(S.normalise({ players: 9 }).players, 8, 'eight at most');
  assert.strictEqual(R.normalise({ players: 12 }).players, 8);
  assert.strictEqual(K.normalise({}).decks, undefined, 'Kalooki has no choice: always two');
  assert.strictEqual(S.normalise({ decksChosen: 2 }).decksChosen, 2, 'the player’s own choice is kept with the rules');
  assert.strictEqual(S.normalise({ decksChosen: 'x' }).decksChosen, undefined);
  assert.strictEqual(S.decksFor(5), 1); assert.strictEqual(R.decksFor(7), 2); assert.strictEqual(K.decksFor, null);
  // The setting on the new-game page: two by itself when the players need it, back to one when
  // they do not, unless the player chose the decks themselves.
  const page = (id, steps) => {
    let o = Object.assign({}, (id === 'shed' ? S : R).defaults);
    return steps.map(([key, value]) => { o = deckChoice(id, Object.assign({}, o, { [key]: value }), key); return `${o.players}/${o.decks}`; });
  };
  assert.deepStrictEqual(page('shed', [['players', 7], ['players', 3], ['decks', 2], ['players', 8], ['players', 2], ['decks', 1], ['players', 6], ['decks', 1], ['players', 4]]),
    ['7/2', '3/1', '3/2', '8/2', '2/2', '2/1', '6/2', '6/2', '4/1'], 'Shed: auto, back, chosen Two kept, chosen One restored, One refused at six');
  assert.deepStrictEqual(page('rummy', [['players', 6], ['players', 7], ['players', 6], ['decks', 2], ['players', 8], ['players', 5]]),
    ['6/1', '7/2', '6/1', '6/2', '8/2', '5/2'], 'Rummy: the same at seven');
  assert.deepStrictEqual(page('shed', [['three', 'none'], ['players', 6]]), ['4/1', '6/2'], 'other settings leave the decks alone');
  assert.deepStrictEqual(page('shed', [['players', 7], ['decks', 2], ['players', 3]]), ['7/2', '7/2', '3/1'], 'Two tapped when two are needed anyway is no choice');
  assert.deepStrictEqual(deckChoice('hearts', { players: 4 }, 'players'), { players: 4 }, 'a game with no choice of decks is untouched');
  assert.deepStrictEqual(deckChoice('kalooki', { players: 5 }, 'players'), { players: 5 });

  // ---- Shed with two decks ----
  const table = (opts, hand, pile, n) => {
    const s = S.create(Object.assign({ players: n || 3, decks: 2, swap: false, challenge: false }, opts), names(n || 3), C.seeded(11));
    s.turn = 0; s.dir = 1; s.pile = pile.slice(); s.stock = [];
    s.hands = s.names.map((_, i) => (i === 0 ? hand.slice() : ['4C', '5C', '6C'].map((c) => c[0] + 'CDHS'[i])));
    s.up = s.names.map(() => []); s.down = s.names.map(() => ['9C']);
    s.laid = s.up.map((u) => u.slice()); s.under = s.down.map((d) => d.slice());
    return s;
  };
  const play = (s, cards, at) => S.act(s, s.turn, Object.assign({ type: 'play', cards }, at ? { at } : null));
  let s = S.create({ players: 8 }, names(8), C.seeded(4));
  assert.strictEqual(s.opts.decks, 2);
  const all = s.hands.concat(s.up, s.down, [s.stock]).flat();
  assert.strictEqual(all.length, 104, 'eight players: nine each from 104 cards, 32 left in the stock');
  assert(C.deck().every((c) => count(all, c) === 2), 'every card twice');
  // Two of the same card go together, and must both be held.
  s = table({}, ['7H', '7H', 'KD'], ['4C']);
  play(s, ['7H', '7H']); assert.deepStrictEqual([s.hands[0], s.pile.slice(-2)], [['KD'], ['7H', '7H']]);
  s = table({}, ['7H', 'KD'], ['4C']);
  assert.throws(() => play(s, ['7H', '7H']), /do not hold/i, 'one 7♥ cannot be played twice');
  // Four of a kind is any four of a rank in a row, the same card twice included; and with eight of a rank, more.
  s = table({}, ['9H', '9H', 'KD'], ['4C', '9C', '9C']);
  play(s, ['9H', '9H']); assert.deepStrictEqual([s.pile.length, s.turn], [0, 0], 'four 9s burn, two of them the same card');
  s = table({}, ['5S', '5S', '5H', '5H', '5D', 'KD'], ['4C']);
  play(s, ['5S', '5S', '5H', '5H', '5D']); assert.deepStrictEqual([s.pile.length, s.hands[0]], [0, ['KD']], 'five of a rank at once burn too');
  s = table({}, ['8S', '8S', 'KD'], ['4C'], 5);
  play(s, ['8S', '8S']); assert.strictEqual(s.turn, 3, 'two 8s, the same card twice, still miss two goes');
  // Of two of the same face-up card, the one tapped is the one played; the other keeps its place.
  s = table({}, [], ['4C']); s.up[0] = ['5S', '9H', '5S']; s.laid[0] = ['5S', '9H', '5S'];
  play(s, ['5S'], [2]);
  assert.deepStrictEqual([s.up[0], S.view(s, 0).upAt[0]], [['5S', '9H'], [0, 1]], 'the right-hand 5♠ went');
  s = table({}, [], ['4C']); s.up[0] = ['5S', '9H', '5S']; s.laid[0] = ['5S', '9H', '5S'];
  play(s, ['5S']);
  assert.deepStrictEqual(S.view(s, 0).upAt[0], [1, 2], 'without saying which, the first');
  s = table({}, [], ['4C']); s.up[0] = ['5S', '9H', '5S']; s.laid[0] = ['5S', '9H', '5S'];
  play(s, ['5S'], [1]);
  assert.deepStrictEqual(S.view(s, 0).upAt[0], [1, 2], 'a place that does not hold the card is not believed');
  s = table({}, [], ['4C']); s.up[0] = ['5S', '9H', '5S']; s.laid[0] = ['5S', '9H', '5S'];
  play(s, ['5S', '5S']); assert.deepStrictEqual(S.view(s, 0).upAt[0], [1], 'both');
  s = table({}, [], ['KC']); s.up[0] = ['5S', '5S', '6S']; s.laid[0] = s.up[0].slice();
  S.act(s, 0, { type: 'pickup', cards: ['5S'], at: [1] });
  assert.deepStrictEqual([s.hands[0].sort(), S.view(s, 0).upAt[0]], [['5S', 'KC'], [0, 2]], 'stuck: the 5♠ tried is the one tapped');
  // Face-down: the place turned over is the one that empties.
  s = table({}, [], ['2C']); s.down[0] = ['5S', '5S', 'AS']; s.under[0] = s.down[0].slice();
  S.act(s, 0, { type: 'flip', i: 0 });
  assert.deepStrictEqual(S.view(s, 0).downAt[0], [1, 2], 'the first 5♠ turned over, the second keeps its place');
  s = table({}, [], ['2C']); s.down[0] = ['5S', '5S', 'AS']; s.under[0] = s.down[0].slice();
  S.act(s, 0, { type: 'flip', i: 1 });
  assert.deepStrictEqual(S.view(s, 0).downAt[0], [0, 2]);
  // A game saved before places were marked: the played cards are still in them, and with one deck it reads as before.
  s = table({ decks: 1 }, [], ['4C']); s.up[0] = ['5S', '6S', '7S']; s.laid[0] = ['5S', '6S', '7S'];
  s.up[0] = ['7S']; // as an old save leaves it: played cards gone from up, still in laid
  assert.deepStrictEqual(S.view(s, 0).upAt[0], [2]);
  // Before play: three face-up cards set at once from six that hold a card twice; and a swap by place.
  s = S.create({ players: 3, decks: 2 }, names(3), C.seeded(9));
  s.hands[0] = ['TS', 'TS', '2C']; s.up[0] = ['3C', '4C', 'TS'];
  S.act(s, 0, { type: 'ready', up: ['TS', 'TS', 'TS'] });
  assert.deepStrictEqual([s.up[0], s.hands[0].sort()], [['TS', 'TS', 'TS'], ['2C', '3C', '4C']], 'three of the same card face up');
  s = S.create({ players: 3, decks: 2 }, names(3), C.seeded(9));
  s.hands[1] = ['TS', '2C', '3C']; s.up[1] = ['TS', '4C', 'TS'];
  assert.throws(() => S.act(s, 1, { type: 'ready', up: ['2C', '2C', '3C'] }), /three of your cards/i, 'a card held once cannot be chosen twice');
  S.act(s, 1, { type: 'swap', hand: '2C', up: 'TS', upAt: 2 });
  assert.deepStrictEqual([s.up[1], s.hands[1]], [['TS', '4C', '2C'], ['TS', 'TS', '3C']], 'the face-up card tapped is the one swapped');

  // Whole games, two to eight players, one deck or two: no card made or lost, the places on the
  // table always one card each, and everyone but the Shed gets out.
  let games = 0, turns = 0;
  for (let seed = 1; seed <= 140; seed++) {
    const n = 2 + (seed % 7), opts = { players: n, decks: seed % 3 ? 2 : 1 };
    if (seed % 4 === 0) Object.assign(opts, { style: 'standard' });
    s = S.create(opts, names(n), C.seeded(500 + seed));
    const total = 52 * s.opts.decks;
    assert.strictEqual(s.opts.decks, n > 5 || opts.decks === 2 ? 2 : 1);
    for (let guard = 0; s.phase !== 'gameOver'; guard++) {
      assert(guard < 30000, 'the game ends');
      const held = s.hands.concat(s.up, s.down).reduce((a, x) => a + x.length, 0);
      assert.strictEqual(held + s.stock.length + s.pile.length + s.burnt, total, 'every card is somewhere');
      const pend = S.pending(s);
      if (!pend.length) { S.timeUp(s); continue; }
      const seat = pend[0];
      S.act(s, seat, S.bot(s, seat));
      const v = S.view(s, seat);
      for (const [cards, at] of [[s.up, v.upAt], [s.down, v.downAt]]) {
        cards.forEach((c, i) => assert(at[i].length === c.length && at[i].every((k) => k >= 0) && new Set(at[i]).size === at[i].length, 'each card on the table in a place of its own'));
      }
      turns++;
    }
    assert.strictEqual(s.out.length, n - 1);
    games++;
  }
  console.log(`twodecks ok  Shed: ${games} games of two to eight with one deck or two, ${turns} turns; the same card twice, played together, burning, and keeping its place on the table`);

  // ---- Rummy with two decks ----
  s = R.create({ players: 8 }, names(8), C.seeded(3));
  assert.deepStrictEqual([s.opts.decks, s.hands.map((x) => x.length)], [2, [6, 6, 6, 6, 6, 6, 6, 6]], 'eight players, six cards each');
  assert.strictEqual(s.hands.flat().length + s.stock.length + s.discard.length, 104);
  s = R.create({ players: 3, decks: 2, jokers: true }, names(3), C.seeded(3));
  assert.strictEqual(s.hands.flat().length + s.stock.length + s.discard.length, 106, 'two decks and two Jokers');
  // The card just taken never goes straight back, nor its twin from the other deck: that would be a
  // turn where nothing changed.
  const turn = (hand, top) => {
    const t = R.create({ players: 3, decks: 2 }, names(3), C.seeded(5));
    t.turn = 0; t.hands[0] = hand.slice(); t.discard = [top]; t.phase = 'draw';
    R.act(t, 0, { type: 'draw', from: 'discard' });
    return t;
  };
  let t = turn(['7H', '2C', 'KD'], '7H');
  assert.throws(() => R.act(t, 0, { type: 'discard', card: '7H' }), /just taken/i, 'not even holding another');
  t = turn(['2C', 'KD', '4S'], '7H');
  assert.throws(() => R.act(t, 0, { type: 'discard', card: '7H' }), /just taken/i);
  // Unless the hand is nothing but that card and its twin: there is no other way out of the turn.
  t = turn(['7H'], '7H');
  R.act(t, 0, { type: 'discard', card: '7H' }); assert.deepStrictEqual([t.hands[0], t.turn], [['7H'], 1], 'a hand of the card alone may throw it back');
  // Two of the same card never make a set, but can each be in a run; and laying off counts them.
  assert.deepStrictEqual(R.shapes(['7H', '7H', '7S'], R.normalise({ decks: 2 })), [], 'not a set');
  t = turn(['5H', '6H', '7H', '6H', '8H', '9C'], '4C');
  R.act(t, 0, { type: 'meld', cards: ['5H', '6H', '7H'] });
  R.act(t, 0, { type: 'layoff', cards: ['8H'], meld: 0 });
  assert.throws(() => R.act(t, 0, { type: 'layoff', cards: ['6H', '6H'], meld: 0 }), /do not hold|do not go/i, 'the 6♥ held once is not two');
  assert.deepStrictEqual(t.hands[0].sort(), ['4C', '6H', '9C']);

  let rg = 0, rh = 0;
  for (let seed = 1; seed <= 36; seed++) {
    const n = 2 + (seed % 7);
    s = R.create({ players: n, decks: seed % 2 ? 2 : 1, jokers: seed % 3 === 0, scoring: seed % 4 ? 'winner' : 'penalty', target: 50 }, names(n), C.seeded(900 + seed));
    const total = 52 * s.opts.decks + (s.opts.jokers ? 2 : 0);
    let hand = 0;
    run(R, s, (st) => {
      if (st.phase === 'draw' || st.phase === 'play') {
        assert.strictEqual(st.hands.flat().length + st.stock.length + st.discard.length + st.melds.reduce((a, m) => a + m.cards.length, 0), total, 'every card is somewhere');
      }
      if (st.handNo !== hand) { hand = st.handNo; rh++; }
    });
    rg++;
  }
  console.log(`twodecks ok  Rummy: ${rg} games of two to eight with one deck or two, ${rh} hands; the card just taken, sets of different suits, laying off a card held once`);
  // A game saved before Decks was a setting: its rules have none, and it plays on as one deck,
  // Rummy's next hands included; through the table, as a server restart brings it back, too.
  for (const G of [S, R]) {
    const st = G.create({ players: 4 }, names(4), C.seeded(77));
    for (let k = 0; k < 6 && G.pending(st).length; k++) G.act(st, G.pending(st)[0], G.bot(st, G.pending(st)[0]));
    delete st.opts.decks;
    const old = JSON.parse(JSON.stringify(Object.assign({}, st, { rng: undefined })));
    old.rng = C.seeded(78);
    let hands = 0;
    run(G, old, (x) => { if (x.phase === 'handOver') hands++; if (G === R && x.phase === 'draw') assert(x.hands.flat().length + x.stock.length + x.discard.length + x.melds.reduce((a, m) => a + m.cards.length, 0) === 52, 'one deck, hand after hand'); });
    assert.strictEqual(G.normalise(old.opts).decks, 1);
    const room = Room.restore({ v: 1, code: 'OLD' + G.id, gameId: G.id, options: { players: 4 }, seats: names(4).map((name) => ({ kind: 'bot', name })), members: [], state: JSON.parse(JSON.stringify(Object.assign({}, st, { rng: undefined }))) }, { grace: 0 });
    assert(room && room.viewFor('nobody').options.decks === 1, 'a table restored from before shows one deck');
    room.close && room.close();
  }
  console.log('twodecks ok  the Decks setting follows the player count unless the player chose it, and saved games without it are one deck');
}

// ---------- gin rummy ----------
{
  const G = gin;
  // A card that fits two of the knocker's melds goes where more can follow it: the 3♣ on the run
  // 4♣ 5♣ 6♣ (not the threes), so the 2♣ goes after it and the defender is left with nothing.
  assert.deepStrictEqual(G.layOff([['3S', '3H', '3D'], ['4C', '5C', '6C']], ['2C', '3C']).left, [], 'the 3♣ on the run, then the 2♣');
  assert.strictEqual(G.defend('2C 3C 9S 9H 9D TS TH TD JS JH'.split(' '), [['3S', '3H', '3D'], ['4C', '5C', '6C']], false).points, 19);
  const dw = (str) => G.deadwood(str.split(' '));
  const melds = (str) => G.arrange(str.split(' ')).melds.map((m) => m.join(' '));
  // Melds, the ace low only, and the least deadwood.
  assert.strictEqual(dw('AH 2H 3H'), 0, 'A 2 3 is a run');
  assert.strictEqual(dw('QH KH AH'), 21, 'Q K A is not: the ace is low only');
  assert.strictEqual(dw('7H 7S 7D 7C'), 0);
  assert.strictEqual(dw('7H 7S 8D'), 22, 'a set is of one rank');
  assert.strictEqual(dw('4C 5C 6D'), 15, 'a run is of one suit');
  assert.strictEqual(dw('KS QD JC TH AS'), 41, 'picture cards and tens 10, the ace 1');
  assert.strictEqual(dw('7H 7S 7D 8H 9H'), 14, 'the 7♥ in the run leaves 7♠ 7♦ (14), better than the set leaving 8♥ 9♥ (17)');
  assert.deepStrictEqual(melds('7H 7S 7D 7C 8H 9H'), ['7S 7D 7C', '7H 8H 9H'], 'a four split to make a run as well');
  assert.strictEqual(dw('2S 3S 4S 5S 5H 5D 9C TC JC QC'), 0, 'gin: a run of four, a set of three and a run of four');

  // Laying off: on the end of a run (and on from there), or as a set's fourth card.
  const off = G.layOff([['4H', '5H', '6H'], ['9S', '9D', '9C']], ['2H', '3H', '7H', '9H', 'KD', '8C']);
  assert.deepStrictEqual(off.laid.map((x) => x.card).sort(), ['2H', '3H', '7H', '9H'], 'down the run in two steps, up one, and the fourth nine');
  assert.deepStrictEqual(off.left.sort(), ['8C', 'KD']);
  assert.deepStrictEqual(G.layOff([['9S', '9D', '9C', '9H']], ['9H']).laid, [], 'not on a set of four');
  // The defender may do better breaking up a meld of their own to lay off: here 8♥ 9♥ T♥ would be
  // their own run, but laid on the knocker's 5♥-7♥ they and the J♥ all go.
  const d = G.defend(['8H', '9H', 'TH', 'JH', 'KS'], [['5H', '6H', '7H']], false);
  assert.deepStrictEqual([d.points, d.deadwood], [10, ['KS']]);
  assert.deepStrictEqual(G.defend(['8H', '9H', 'KS'], [['5H', '6H', '7H']], true).points, 27, 'after gin nothing is laid off');

  // A hand set up by hand. Seat 0 deals, so seat 1 is offered the upcard first.
  const setup = (opts, hands, up, stock) => {
    const s = G.create(opts, names(2), C.seeded(3));
    s.dealer = 0; s.turn = 1; s.phase = 'offer'; s.passes = 0;
    s.hands = hands.map((x) => x.split(' ')); s.upcard = up; s.discard = [up];
    s.limit = G.knockLimit(up, s.opts); s.double = s.opts.oklahoma && up[1] === 'S';
    const used = new Set(s.hands[0].concat(s.hands[1], up));
    s.stock = stock ? stock.split(' ').reverse() : C.deck().filter((c) => !used.has(c));
    return s;
  };
  const H0 = '2S 3S 4S 5H 5D 5C 9C TC JC KD', H1 = 'AH 2H 3H 7S 7D 8H 9D QS KH KS';
  { // The upcard: the non-dealer, then the dealer, then the non-dealer draws from the stock.
    const s = setup({}, [H0, H1], '6D');
    assert.throws(() => G.act(s, 0, { type: 'pass' }), /not your turn/i);
    assert.throws(() => G.act(s, 1, { type: 'draw', from: 'stock' }), /Take the upcard or pass/i);
    G.act(s, 1, { type: 'pass' });
    assert.deepStrictEqual([s.phase, s.turn], ['offer', 0], 'then the dealer is offered it');
    G.act(s, 0, { type: 'pass' });
    assert.deepStrictEqual([s.phase, s.turn, s.firstDraw], ['draw', 1, true]);
    assert.throws(() => G.act(s, 1, { type: 'draw', from: 'discard' }), /draw from the stock/i);
    G.act(s, 1, { type: 'draw', from: 'stock' });
    assert.strictEqual(s.hands[1].length, 11);
    assert.strictEqual(G.view(s, 1).drew, s.drew); assert.strictEqual(G.view(s, 0).drew, null);
    assert.strictEqual(JSON.stringify(G.view(s, 0)).includes('QS'), false, 'nobody sees the other hand');
    G.act(s, 1, { type: 'discard', card: 'QS' });
    assert.deepStrictEqual([s.turn, s.phase, s.discard.slice(-1)], [0, 'draw', ['QS']]);
    // The dealer takes it after the non-dealer passes; the card taken cannot go straight back.
    const t = setup({}, [H0, H1], '6D');
    G.act(t, 1, { type: 'pass' });
    G.act(t, 0, { type: 'draw', from: 'discard' });
    assert.throws(() => G.act(t, 0, { type: 'discard', card: '6D' }), /just taken/i);
    assert.throws(() => G.act(t, 0, { type: 'draw', from: 'stock' }), /already drawn/i);
    G.act(t, 0, { type: 'discard', card: 'KD' });
    assert.deepStrictEqual([t.turn, t.phase, t.taken[0]], [1, 'draw', ['6D']], 'and the non-dealer plays on');
  }
  // Seat 0 holds eleven cards and is to discard.
  const playing = (opts, hands, up) => { const s = setup(opts, hands, up || '6D'); s.phase = 'play'; s.turn = 0; return s; };
  { // A knock: the knocker scores the difference, once the defender has laid off.
    const s = setup({}, ['2S 3S 4S 5H 5D 5C 9C TC JC 2D', 'AH 2H 3H 7S 7D 8H 5S QS KH KS'], '4D');
    G.act(s, 1, { type: 'pass' });
    G.act(s, 0, { type: 'draw', from: 'discard' });
    assert.throws(() => G.act(s, 0, { type: 'knock', card: '4D' }), /just taken/i);
    assert.throws(() => G.act(s, 0, { type: 'knock', card: '9C' }), /would come to 26, and you can knock with 10 or less/i);
    G.act(s, 0, { type: 'knock', card: '2D' });
    const r = s.handResult;
    assert.deepStrictEqual([s.phase, r.kind, r.counts, r.laid.map((x) => x.card), r.winner, r.points, s.scores, s.won],
      ['handOver', 'knock', [4, 52], ['5S'], 0, 48, [48, 0], [1, 0]], '61 less the 5♠ laid off is 52, less the knocker’s 4');
    assert.strictEqual(s.discard[s.discard.length - 1], '2D', 'the knocker’s discard goes on the pile');
    G.next(s);
    assert.deepStrictEqual([s.dealer, s.turn, s.phase, s.handNo], [0, 1, 'offer', 2], 'the winner deals the next hand');
  }
  { // An undercut: the defender as low or lower scores the difference and the bonus (25, or 10).
    for (const [opts, bonus] of [[{}, 25], [{ undercut: 10 }, 10]]) {
      const s = playing(opts, ['2S 3S 4S 5H 5D 5C 9C TC JC 8D 2D', 'AH 2H 3H 6C 7C 8C KS KD KC 3D']);
      G.act(s, 0, { type: 'knock', card: '2D' });
      const r = s.handResult;
      assert.deepStrictEqual([r.undercut, r.counts, r.winner, r.points, s.won], [true, [8, 3], 1, 5 + bonus, [0, 1]]);
      G.next(s);
      assert.strictEqual(s.dealer, 1, 'the defender won, and deals');
    }
    const s = playing({}, ['2S 3S 4S 5H 5D 5C 9C TC JC 3C 2D', 'AH 2H 3H 6C 7C 8C KS KD KC 3D']);
    G.act(s, 0, { type: 'knock', card: '2D' });
    assert.deepStrictEqual([s.handResult.undercut, s.handResult.winner, s.handResult.points], [true, 1, 25], 'level is an undercut too');
  }
  { // Gin: 25 and the defender's whole count, no laying off, never undercut.
    const s = playing({}, ['2S 3S 4S 5H 5D 5C 9C TC JC QC 8D', 'AH 2H 3H 7S 7D 8H 9D KC KH KS']);
    G.act(s, 0, { type: 'knock', card: '8D' });
    const r = s.handResult;
    assert.deepStrictEqual([r.kind, r.counts, r.laid, r.bonus, r.points], ['gin', [0, 31], [], 25, 56], 'the 7♠ 7♦ 8♥ 9♦ count: nothing goes on the clubs');
    assert.throws(() => G.act(playing({}, ['2S 3S 4S 5H 5D 5C 9C TC JC QC KC', H1]), 0, { type: 'knock', big: true }), /does not play Big Gin/i);
    const b = playing({ bigGin: true }, ['2S 3S 4S 5H 5D 5C 9C TC JC QC KC', 'AH 2H 3H 7S 7D 8H 9D KD KH KS']);
    assert.deepStrictEqual(G.bot(b, 0), { type: 'knock', big: true }, 'the computer goes Big Gin when it can');
    G.act(b, 0, { type: 'knock', big: true });
    assert.deepStrictEqual([b.handResult.kind, b.handResult.points, b.hands[0].length], ['bigGin', 31 + 31, 11]);
    assert.throws(() => G.act(playing({ bigGin: true }, ['2S 3S 4S 5H 5D 5C 9C TC JC QC 2D', H1]), 0, { type: 'knock', big: true }), /all eleven/i);
  }
  { // Oklahoma: the upcard sets the knock, an ace means gin only, and a spade doubles the hand.
    const hand = '2S 3S 4S 5H 5D 5C 9C TC JC 7C 2D'; // discarding the 2♦ leaves 7, the 7♣ leaves 2
    assert.throws(() => G.act(playing({ oklahoma: true }, [hand, H1], '6H'), 0, { type: 'knock', card: '2D' }), /knock with 6 or less/i);
    const s = playing({ oklahoma: true }, [hand, H1], '7S');
    assert.deepStrictEqual([s.limit, s.double], [7, true]);
    G.act(s, 0, { type: 'knock', card: '2D' });
    assert.deepStrictEqual([s.handResult.points, s.handResult.double], [(G.deadwood(H1.split(' ')) - 7) * 2, true], 'doubled for the spade');
    assert.strictEqual(playing({ oklahoma: true }, [hand, H1], 'KH').limit, 10, 'a picture card: 10');
    assert.strictEqual(playing({}, [hand, H1], '2C').limit, 10, 'and without Oklahoma always 10');
    assert.throws(() => G.act(playing({ oklahoma: true }, [hand, H1], 'AD'), 0, { type: 'knock', card: '7C' }), /gin only/i);
    const g = G.create({ oklahoma: true }, names(2), C.seeded(11));
    assert.strictEqual(g.limit, G.knockLimit(g.upcard, g.opts), 'a dealt hand takes its limit from its upcard');
  }
  { // Two cards left in the stock and no knock: the hand is drawn, and the same dealer deals again.
    const s = setup({}, [H0, H1], '6D', '8C 9H 4C');
    s.phase = 'draw'; s.turn = 0;
    G.act(s, 0, { type: 'draw', from: 'stock' });
    assert.strictEqual(s.stock.length, 2);
    G.act(s, 0, { type: 'discard', card: 'KD' });
    assert.deepStrictEqual([s.phase, s.handResult.kind, s.handResult.gained, s.scores], ['handOver', 'draw', [0, 0], [0, 0]]);
    G.next(s);
    assert.deepStrictEqual([s.dealer, s.handNo, s.stock.length], [0, 2, 31]);
  }
  { // The game: first to the target, the bonuses, and a shutout doubling the winner's total.
    const s = playing({}, ['2S 3S 4S 5H 5D 5C 9C TC JC 8D 2D', H1]);
    s.scores = [90, 0]; s.won = [3, 0];
    G.act(s, 0, { type: 'knock', card: '2D' });
    const left = G.deadwood(H1.split(' ')) - 8;
    assert.deepStrictEqual([s.phase, s.winners, s.final.points, s.final.box, s.final.game, s.final.shutout],
      ['gameOver', [0], [90 + left, 0], [100, 0], [100, 0], true]);
    assert.deepStrictEqual(s.totals, [(90 + left + 200) * 2, 0]);
    const t = playing({ target: 150 }, ['2S 3S 4S 5H 5D 5C 9C TC JC 8D 2D', H1]);
    t.scores = [90, 15]; t.won = [3, 1];
    G.act(t, 0, { type: 'knock', card: '2D' });
    assert.deepStrictEqual([t.phase, t.scores], ['handOver', [90 + left, 15]], 'not yet at 150');
    t.scores[0] = 140; t.phase = 'play'; t.turn = 0; t.hands = ['2S 3S 4S 5H 5D 5C 9C TC JC 8D 2D'.split(' '), H1.split(' ')];
    G.act(t, 0, { type: 'knock', card: '2D' });
    assert.deepStrictEqual([t.phase, t.final.shutout, t.totals], ['gameOver', false, [140 + left + 5 * 25 + 100, 15 + 25]]);
    const r = require('../engine/room.js').finalResult('gin', t, [{ kind: 'human' }, { kind: 'bot' }]);
    assert.deepStrictEqual(r.players.map((p) => [p.score, p.won]), [[t.totals[0], true], [40, false]], 'the result carries the totals');
    // 8 December 2026: as Pagat scores it, the higher total after the bonuses wins, even over the
    // player who reached the target; equal totals are a draw.
    const u = playing({}, ['2S 3S 4S 5H 5D 5C 9C TC JC 8D 2D', H1]);
    u.scores = [60, 95]; u.won = [2, 20];
    G.act(u, 0, { type: 'knock', card: '2D' });
    assert.deepStrictEqual([u.phase, u.final.reached, u.totals, u.winners, u.final.margin], ['gameOver', 0, [60 + left + 75 + 100, 95 + 500], [1], 595 - (235 + left)]);
    assert(/Wins the Game by \d+, 595 to \d+$/.test(u.log[u.log.length - 1]), u.log[u.log.length - 1]);
    const ur = require('../engine/room.js').finalResult('gin', u, [{ kind: 'human' }, { kind: 'bot' }]);
    assert.deepStrictEqual(ur.players.map((p) => [p.score, p.won]), [[u.totals[0], false], [595, true]], 'the result names the higher total');
    const e = playing({}, ['2S 3S 4S 5H 5D 5C 9C TC JC 8D 2D', H1]);
    e.scores = [90, 15 + left]; e.won = [0, 8]; // 90 + left + 25 + 100 against 15 + left + 200
    G.act(e, 0, { type: 'knock', card: '2D' });
    assert.deepStrictEqual([e.totals[0] === e.totals[1], e.winners], [true, [0, 1]], 'a draw');
  }
  { // What is played for someone out of time: pass, draw from the stock, discard, never a knock.
    const s = setup({}, [H0, H1], '6D');
    assert.deepStrictEqual(G.idleMove(s, 1), { type: 'pass' });
    G.act(s, 1, { type: 'pass' }); G.act(s, 0, { type: 'pass' });
    assert.deepStrictEqual(G.idleMove(s, 1), { type: 'draw', from: 'stock' });
    G.act(s, 1, G.idleMove(s, 1));
    const m = G.idleMove(s, 1);
    assert.strictEqual(m.type, 'discard');
    G.act(s, 1, m);
    assert.strictEqual(s.turn, 0);
  }

  // Whole games with the computer on both sides, checking after every move that no card has gone
  // missing, that every knock was within the limit and every hand adds up.
  let games = 0, hands = 0, kinds = { knock: 0, gin: 0, bigGin: 0, draw: 0 }, undercuts = 0, took = 0, shutouts = 0;
  for (const opts of [{}, { bigGin: true }, { oklahoma: true }, { target: 250, undercut: 10 }, { target: 150, bigGin: true, oklahoma: true }]) {
    for (let seed = 1; seed <= Math.max(4, Math.ceil(GAMES / 5)); seed++) {
      const s = G.create(opts, names(2), C.seeded(seed * 13 + games));
      let was = 0;
      run(G, s, (st) => {
        assert.strictEqual(st.hands[0].length + st.hands[1].length + st.stock.length + st.discard.length, 52, 'every card is somewhere');
        if (st.phase === 'play' && st.took && st.hands[st.turn].length === 11) took++;
        if ((st.phase === 'handOver' || st.phase === 'gameOver') && st.handNo !== was) {
          was = st.handNo; hands++;
          const r = st.handResult;
          kinds[r.kind]++;
          if (r.undercut) undercuts++;
          if (r.kind === 'draw') { assert.deepStrictEqual(r.gained, [0, 0]); return; }
          assert(r.counts[r.knocker] <= st.limit, 'a knock within the limit');
          assert.strictEqual(r.gained[r.winner], r.points);
          for (const i of [0, 1]) for (const m of r.melds[i]) assert(G.isMeld(m), 'a meld shown is a meld: ' + m);
          if (r.kind !== 'knock') assert.deepStrictEqual(r.laid, [], 'nothing laid off on gin');
        }
      });
      assert(s.scores[s.final.reached] >= s.opts.target, 'someone reached the target');
      assert(s.winners.every((w) => s.totals[w] === Math.max(...s.totals)), 'the higher total wins');
      if (s.final.shutout) shutouts++;
      JSON.parse(JSON.stringify(s.final));
      games++;
    }
  }
  assert(kinds.knock > hands * 0.4 && kinds.gin > 0 && undercuts > 0 && took > 0, JSON.stringify({ kinds, undercuts, took }));
  console.log(`gin      ok  ${games} games, ${hands} hands (${kinds.knock} knocks, ${undercuts} undercut, ${kinds.gin} gin, ${kinds.bigGin} big gin, ${kinds.draw} drawn, ${shutouts} shutouts), ${took} discards taken`);
  console.log('gin      ok  the upcard offer, the least deadwood, laying off, knocking, undercuts, gin and Big Gin, Oklahoma, the drawn hand and the bonuses');
}

// ---------- blackjack ----------
{
  const B = blackjack;
  assert.deepStrictEqual(B.total(['AS', 'KD']), { total: 21, soft: true });
  assert.deepStrictEqual(B.total(['AS', '9D', '5C']), { total: 15, soft: false });
  assert.deepStrictEqual(B.total(['AS', 'AD']), { total: 12, soft: true });
  assert.deepStrictEqual(B.total(['TS', '6D', '9C']), { total: 25, soft: false });

  // One player, with the cards to come laid out in the order they will be dealt:
  // player, dealer, player, dealer (the hidden card), then whatever is drawn.
  const hand = (opts, bet, ...cards) => {
    const s = B.create(Object.assign({ players: 1 }, opts), ['Ann'], C.seeded(1));
    s.shoe = s.shoe.filter((c) => !cards.includes(c)).concat(cards.slice().reverse());
    B.act(s, 0, { type: 'bet', amount: bet });
    return s;
  };
  const finish = (s) => { while (s.auto) B.advance(s); return s; };
  const go = (s, ...moves) => { for (const type of moves) B.act(s, 0, { type }); return finish(s); };

  let s = finish(hand({}, 100, 'AS', '9H', 'KD', '7C'));
  assert.strictEqual(s.phase, 'handOver');
  assert.strictEqual(s.chips[0], 1150, 'a blackjack pays three to two');
  assert.strictEqual(s.table[0][0].result, 'blackjack');
  assert.strictEqual(s.dealer.cards.length, 2, 'the dealer does not draw against a blackjack alone');
  assert.strictEqual(finish(hand({ pays: '6:5' }, 100, 'AS', '9H', 'KD', '7C')).chips[0], 1120, 'or six to five');

  s = hand({}, 100, 'TS', 'AH', '9D', 'KC');
  assert.strictEqual(s.phase, 'dealer', 'a dealer blackjack ends the hand before anyone plays');
  assert.strictEqual(B.view(s, 0).dealer.cards[1], null, 'the hidden card stays hidden until it is turned');
  assert.strictEqual(B.view(s, 0).dealer.total, 11);
  assert.strictEqual(finish(s).chips[0], 900);
  assert.strictEqual(finish(hand({}, 100, 'AS', 'AH', 'KD', 'KC')).chips[0], 1000, 'blackjack against blackjack is a push');

  s = go(hand({}, 100, 'TS', '5H', '6D', '5C', 'TD'), 'hit');
  assert(s.table[0][0].bust && s.chips[0] === 900);
  assert.strictEqual(s.dealer.cards.length, 2, 'the dealer does not draw when everyone is bust');

  s = go(hand({}, 100, '5S', 'TH', '6D', '7C', 'TD'), 'double');
  assert.strictEqual(s.chips[0], 1200, 'a double wins twice the bet');
  assert.strictEqual(s.table[0][0].cards.length, 3);
  assert.throws(() => go(hand({ double: '9-11' }, 100, '5S', 'TH', '3D', '7C'), 'double'), /cannot double/i);
  s = hand({}, 100, '5S', 'TH', '6D', '7C', '2D');
  B.act(s, 0, { type: 'hit' });
  assert.throws(() => B.act(s, 0, { type: 'double' }), /cannot double/i, 'only on the first two cards');

  // A pair of eights split against a six: 18 and 18, and the dealer makes 21.
  s = hand({}, 100, '8S', '6H', '8D', 'TC', 'TS', 'TD', '5C');
  assert(B.view(s, 0).can.split);
  B.act(s, 0, { type: 'split' });
  assert.strictEqual(s.table[0].length, 2);
  assert.deepStrictEqual(s.table[0][0].cards, ['8S', 'TS']);
  assert(!B.view(s, 0).can.split, 'a pair is split once');
  B.act(s, 0, { type: 'stand' });
  assert.deepStrictEqual([s.turn, s.hi, s.table[0][1].cards.join()], [0, 1, '8D,TD'], 'the second hand gets its card when its turn comes');
  B.act(s, 0, { type: 'stand' });
  finish(s);
  assert.strictEqual(s.chips[0], 800);
  assert.deepStrictEqual(s.table[0].map((x) => x.result), ['lose', 'lose']);

  // Split Aces get one card each, and 21 on them is not a blackjack.
  s = hand({}, 100, 'AS', 'TH', 'AD', '7C', 'KS', '9D');
  B.act(s, 0, { type: 'split' });
  finish(s);
  assert.strictEqual(s.phase, 'handOver');
  assert.deepStrictEqual(s.table[0].map((x) => [x.cards.length, x.result]), [[2, 'win'], [2, 'win']]);
  assert.strictEqual(s.chips[0], 1200, 'paid at evens');

  assert.strictEqual(go(hand({ soft17: 'stand' }, 100, 'TS', 'AH', '8D', '6C', '5H'), 'stand').dealer.cards.length, 2, 'the dealer stands on a soft 17');
  assert.strictEqual(go(hand({ soft17: 'hit' }, 100, 'TS', 'AH', '8D', '6C', 'TD'), 'stand').dealer.cards.length, 3, 'or hits it');
  assert.strictEqual(go(hand({ surrender: true }, 100, 'TS', 'TH', '6D', '7C'), 'surrender').chips[0], 950);
  assert.throws(() => go(hand({}, 100, 'TS', 'TH', '6D', '7C'), 'surrender'), /cannot surrender/i);
  assert.strictEqual(go(hand({}, 100, 'TS', 'TH', '8D', '8C'), 'stand').chips[0], 1000, 'equal totals push');

  s = B.create({ players: 1 }, ['Ann'], C.seeded(2));
  for (const amount of [5, 15, 510, 1.5, 'x']) assert.throws(() => B.act(s, 0, { type: 'bet', amount }), /Bets are/i);
  s.chips[0] = 40;
  assert.throws(() => B.act(s, 0, { type: 'bet', amount: 50 }), /that many chips/i);
  assert.throws(() => B.act(s, 0, { type: 'hit' }), /bet first/i);
  B.act(s, 0, { type: 'bet', amount: 40 });
  assert.throws(() => B.act(s, 0, { type: 'bet', amount: 10 }), /not your turn|already down|bet first/i);
  // Out of chips: staked again for the next hand, and the new stake counts against them.
  s = go(hand({}, 100, 'TS', 'TH', '6D', 'TC', '9D'), 'hit');
  s.chips[0] = 0;
  B.next(s);
  assert.deepStrictEqual([s.chips[0], s.rebuys[0], B.net(s, 0)], [1000, 1, -1000]);

  // Insurance: offered when the dealer shows an Ace, half the bet, paid 2 to 1 on a dealer blackjack.
  s = hand({ insurance: true }, 100, 'TS', 'AH', '9D', 'KC');
  assert.strictEqual(s.phase, 'insure', 'an Ace on show stops for insurance before the dealer looks');
  assert.deepStrictEqual(B.pending(s), [0]);
  assert.throws(() => B.act(s, 0, { type: 'hit' }), /insurance/i);
  B.act(s, 0, { type: 'insure', take: true });
  assert.strictEqual(s.chips[0], 850, 'insurance costs half the bet');
  assert.strictEqual(s.phase, 'dealer', 'then the dealer looks, and a blackjack ends the hand');
  finish(s);
  assert.deepStrictEqual([s.chips[0], s.round[0]], [1000, 0], 'the insurance pays for the lost bet');
  s = hand({ insurance: true }, 100, 'TS', 'AH', '9D', '7C');
  B.act(s, 0, { type: 'insure', take: true });
  assert.strictEqual(s.phase, 'play', 'no dealer blackjack: play on');
  assert(s.log.includes('The Dealer Looked: No Blackjack'));
  go(s, 'stand');
  assert.deepStrictEqual([s.chips[0], s.round[0]], [1050, 50], 'the insurance is lost, the hand still wins');
  assert.strictEqual(hand({ insurance: true }, 100, 'TS', 'KH', '9D', '7C').phase, 'play', 'not offered against a ten');
  assert.strictEqual(hand({}, 100, 'TS', 'AH', '9D', '7C').phase, 'play', 'nor with insurance off');
  // Even money for a blackjack against an Ace: paid 1 to 1 whatever the dealer has.
  s = hand({ insurance: true }, 100, 'AS', 'AH', 'KD', 'KC');
  B.act(s, 0, { type: 'insure', take: true });
  finish(s);
  assert.deepStrictEqual([s.chips[0], s.table[0][0].result], [1100, 'even']);
  s = hand({ insurance: true }, 100, 'AS', 'AH', 'KD', '7C');
  B.act(s, 0, { type: 'insure', take: false });
  assert.strictEqual(finish(s).chips[0], 1150, 'turned down, the blackjack pays in full when the dealer has none');
  // Two players: both are asked, the answers in any order.
  s = B.create({ players: 2, insurance: true }, ['Ann', 'Bob'], C.seeded(3));
  s.shoe = s.shoe.filter((c) => !['TS', '9S', 'AH', '8D', '7S', '7C'].includes(c)).concat(['TS', '9S', 'AH', '8D', '7S', '7C'].reverse());
  B.act(s, 0, { type: 'bet', amount: 50 }); B.act(s, 1, { type: 'bet', amount: 50 });
  assert.deepStrictEqual(B.pending(s), [0, 1]);
  B.act(s, 1, { type: 'insure', take: false });
  assert.throws(() => B.act(s, 1, { type: 'insure', take: true }), /already answered/i);
  B.act(s, 0, { type: 'insure', take: true });
  assert.strictEqual(s.phase, 'play');

  // No hole card: the dealer's second card comes after everyone has played, and a blackjack takes doubles too.
  s = hand({ holeCard: 'none' }, 100, '5S', 'TH', '6D', '9C', 'AC');
  assert.strictEqual(s.phase, 'play', 'no early look under a ten');
  assert.deepStrictEqual(s.dealer.cards, ['TH'], 'the dealer has one card');
  go(s, 'double');
  assert.deepStrictEqual([s.dealer.cards.join(), s.chips[0], s.table[0][0].result], ['TH,AC', 800, 'lose'], 'the doubled bet goes to the dealer blackjack');
  s = go(hand({ holeCard: 'none' }, 100, 'TS', '9H', '9D', '7C', '2C'), 'stand');
  assert.deepStrictEqual([s.dealer.cards.join(), s.chips[0]], ['9H,7C,2C', 1100], 'drawn to 17 as usual');
  s = go(hand({ holeCard: 'none' }, 100, 'TS', '9H', '6D', 'TC', '9D'), 'hit');
  assert.strictEqual(s.dealer.cards.length, 2, 'the second card is dealt even with everyone bust');
  s = hand({ holeCard: 'none', insurance: true }, 100, 'TS', 'AH', '9D', 'KC');
  assert.strictEqual(s.phase, 'insure');
  B.act(s, 0, { type: 'insure', take: true });
  assert.strictEqual(s.phase, 'play', 'insured, then play on: the dealer cannot know yet');
  go(s, 'stand');
  assert.deepStrictEqual([s.chips[0], s.round[0]], [1000, 0], 'settled when the second card comes');
  assert.strictEqual(B.view(hand({ holeCard: 'none' }, 100, 'TS', '9H', '8D', '7C'), 0).dealer.cards.length, 1);

  // Basic strategy, spot checks.
  const all = { hit: true, stand: true, double: true, split: true, surrender: false };
  const noSplit = Object.assign({}, all, { split: false });
  assert.strictEqual(B.advise(['8S', '8D'], 'TH', all), 'split');
  assert.strictEqual(B.advise(['TS', 'TD'], '6H', all), 'stand');
  assert.strictEqual(B.advise(['5S', '6D'], '9H', noSplit), 'double');
  assert.strictEqual(B.advise(['TS', '6D'], 'TH', noSplit), 'hit');
  assert.strictEqual(B.advise(['TS', '6D'], '6H', noSplit), 'stand');
  assert.strictEqual(B.advise(['AS', '7D'], '9H', noSplit), 'hit');
  assert.strictEqual(B.advise(['AS', '7D'], '4H', noSplit), 'double');
  assert.strictEqual(B.advise(['TS', '6D'], 'TH', Object.assign({}, noSplit, { surrender: true })), 'surrender');
  assert.strictEqual(B.advise(['5S', '6D'], 'TH', noSplit, true), 'hit', 'no hole card: no double against a ten');
  assert.strictEqual(B.advise(['8S', '8D'], 'AH', all, true), 'hit', 'nor a split against an Ace');
  assert.strictEqual(B.advise(['AS', 'AD'], 'TH', all, true), 'split', 'except Aces against a ten');
  assert.strictEqual(B.advise(['8S', '8D'], '9H', all, true), 'split');
  // The charts' changes for the rules (8 December 2026): 11 against an Ace hits from four decks up where the dealer stands on soft 17.
  const chart = (cards, up, o, can) => B.advise(cards, up, Object.assign({}, all, { surrender: true }, can), false, B.normalise(o));
  assert.deepStrictEqual([chart(['5S', '6D'], 'AH', {}), chart(['5S', '6D'], 'AH', { soft17: 'hit' }), chart(['5S', '6D'], 'AH', { decks: 2 }), chart(['5S', '6D'], 'AH', { decks: 1 })],
    ['hit', 'double', 'double', 'double'], '11 against an Ace: hit with 4+ decks, S17; double H17 or with one or two decks');
  assert.strictEqual(B.advise(['5S', '6D'], 'AH', noSplit), 'hit', 'a bare call takes the default table: six decks, S17');
  assert.deepStrictEqual([chart(['2S', '2D'], '3H', { das: false }), chart(['2S', '2D'], '4H', { das: false }), chart(['3S', '3D'], '2H', { das: false }), chart(['2S', '2D'], '3H', {})],
    ['hit', 'split', 'hit', 'split'], 'no doubling after a split: 2s and 3s not split against a 2 or 3');
  assert.deepStrictEqual([chart(['4S', '4D'], '5H', { das: false }), chart(['4S', '4D'], '5H', {}), chart(['6S', '6D'], '2H', { das: false }), chart(['6S', '6D'], '3H', { das: false }), chart(['6S', '6D'], '2H', {})],
    ['hit', 'split', 'hit', 'split', 'split'], '4s never, 6s not against a 2');
  assert.deepStrictEqual([chart(['AS', '8D'], '6H', { soft17: 'hit' }, { split: false }), chart(['AS', '8D'], '6H', {}, { split: false }), chart(['AS', '7D'], '2H', { soft17: 'hit' }, { split: false }), chart(['AS', '7D'], '2H', {}, { split: false })],
    ['double', 'stand', 'double', 'stand'], 'H17: double soft 19 against a 6 and soft 18 against a 2');
  assert.deepStrictEqual([chart(['TS', '5D'], 'AH', { soft17: 'hit' }), chart(['TS', '5D'], 'AH', {}), chart(['TS', '7D'], 'AH', { soft17: 'hit' }), chart(['TS', '7D'], 'AH', {}), chart(['TS', '7D'], 'AH', { soft17: 'hit' }, { surrender: false })],
    ['surrender', 'hit', 'surrender', 'stand', 'stand'], 'H17: surrender 15 and 17 against an Ace, where surrender is allowed');

  // A shoe that runs dry in the middle of a hand is the discards shuffled: no card on the table comes round again.
  s = hand({ decks: 1 }, 100, '2S', '3H', '4D', '5C');
  s.shoe = [];
  B.act(s, 0, { type: 'hit' });
  assert.strictEqual(s.shoe.length, 52 - 5, 'the new shoe is the deck without the cards on the table');
  assert(!s.shoe.some((c) => ['2S', '3H', '4D', '5C'].includes(c)) && !['2S', '3H', '4D', '5C'].includes(s.table[0][0].cards[2]), 'none of them dealt again');
  for (let g = 0; g < 40; g++) {
    Math.random = C.seeded(g + 7);
    s = B.create({ decks: 1, players: 5, hands: 40 }, names(5), C.seeded(g + 1));
    run(B, s, (st) => { if (st.phase === 'handOver' || st.phase === 'gameOver') { const seen = st.table.flat().flatMap((x) => x.cards).concat(st.dealer.cards); assert.strictEqual(new Set(seen).size, seen.length, `one deck, five players: no card twice on the table: ${seen}`); } });
  }
  // Free Bet: a dealer's 22 is told as a push, not a bust.
  s = finish(go(hand({ style: 'freebet' }, 100, 'TS', '6H', '8D', 'TC', '6C'), 'stand'));
  assert.deepStrictEqual([s.log.includes('The Dealer Made 22: Every Hand Still In Pushes'), s.log.some((x) => /Bust on 22/.test(x)), s.table[0][0].result], [true, false, 'push'], 'a dealer\'s 22 at Free Bet');

  // Rules saved before there were rule sets, or a game saved part-way with none of the new options:
  // everything plays as it did. The same seeded games, once with today's defaults and once with the
  // options as they were saved then, must come out card for card the same.
  assert.deepStrictEqual(B.normalise({}), B.defaults);
  assert.deepStrictEqual(B.normalise({ surrender: true, decks: 2 }), Object.assign({}, B.defaults, { surrender: true, decks: 2, style: 'custom' }), 'old options keep the casino rules for everything they do not mention (and are Custom: not Casino Blackjack)');
  assert.strictEqual(B.normalise({ decks: 2 }).style, 'casino', 'and Casino Blackjack when they are its rules');
  for (const old of [{}, { surrender: true, insurance: true }, { holeCard: 'none', double: '9-11', soft17: 'hit' }]) {
    const play = (strip) => {
      Math.random = C.seeded(31);
      const st = B.create(Object.assign({ players: 3, hands: 10 }, old), names(3), C.seeded(32));
      if (strip) st.opts = Object.fromEntries(['players', 'hands', 'decks', 'soft17', 'pays', 'double', 'surrender', 'insurance', 'holeCard', 'chips'].map((k) => [k, st.opts[k]]));
      run(B, st);
      return JSON.stringify([st.log, st.chips]);
    };
    const random = Math.random;
    assert.strictEqual(play(true), play(false), `a game saved with the old options plays as before: ${JSON.stringify(old)}`);
    Math.random = random;
  }

  // Eight decks.
  assert.strictEqual(B.create({ players: 1, decks: 8 }, ['Ann'], C.seeded(4)).shoe.length, 8 * 52);

  // Doubling after a split, allowed or not.
  s = hand({}, 100, '8S', '6H', '8D', 'TC', '3S');
  B.act(s, 0, { type: 'split' });
  assert(B.view(s, 0).can.double, 'a split 8 and a 3 may double');
  s = hand({ das: false }, 100, '8S', '6H', '8D', 'TC', '3S');
  B.act(s, 0, { type: 'split' });
  assert(!B.view(s, 0).can.double, 'not where doubling after a split is not allowed');
  assert.throws(() => B.act(s, 0, { type: 'double' }), /cannot double/i);

  // Splitting up to four hands: each new hand is played straight after the one it came from, and
  // the hands are named in order.
  s = hand({ splitTo: 4 }, 100, '8S', '6H', '8D', 'TC', '8C', '8H', '2S', 'TS', '3D', 'TD', '9C');
  B.act(s, 0, { type: 'split' });
  assert.deepStrictEqual(s.table[0][0].cards, ['8S', '8C']);
  assert(B.view(s, 0).can.split, 'a pair again: split again');
  B.act(s, 0, { type: 'split' });
  assert.deepStrictEqual(s.table[0].map((x) => x.cards.join()), ['8S,8H', '8C', '8D']);
  B.act(s, 0, { type: 'split' });
  assert.strictEqual(s.table[0].length, 4);
  assert.deepStrictEqual(s.table[0][0].cards, ['8S', '2S']);
  assert(!B.view(s, 0).can.split, 'four hands at most');
  B.act(s, 0, { type: 'stand' });
  assert.strictEqual(s.hi, 1);
  B.act(s, 0, { type: 'stand' });
  B.act(s, 0, { type: 'hit' });
  assert(s.log.some((l) => / on the Third Hand: /.test(l)), 'the third hand is called the third');
  assert.strictEqual(s.chips[0], 600, 'four bets down');
  s = hand({}, 100, '8S', '6H', '8D', 'TC', '8C');
  B.act(s, 0, { type: 'split' });
  assert(!B.view(s, 0).can.split, 'split once, by default');

  // Split Aces: one card each, one card each but split again, or played as normal hands.
  s = hand({ splitTo: 4, splitAces: 'resplit' }, 100, 'AS', '6H', 'AD', 'TC', 'AC', '9S', '8D', '7C');
  B.act(s, 0, { type: 'split' });
  assert.deepStrictEqual([s.phase, s.hi, B.view(s, 0).can.split, B.view(s, 0).can.hit], ['play', 0, true, false], 'another Ace: split again, or keep it, but no more cards');
  assert.throws(() => B.act(s, 0, { type: 'hit' }), /no more cards/i);
  B.act(s, 0, { type: 'split' });
  finish(s);
  assert.deepStrictEqual(s.table[0].map((x) => x.cards.join()), ['AS,9S', 'AC,8D', 'AD,7C'], 'three hands of an Ace and one card');
  s = hand({ splitTo: 4 }, 100, 'AS', '6H', 'AD', 'TC', 'AC', '9S');
  B.act(s, 0, { type: 'split' });
  assert.strictEqual(s.table[0][0].done, true, 'one card each: another Ace is not split again');
  s = hand({ splitAces: 'normal' }, 100, 'AS', '6H', 'AD', 'TC', '5C');
  B.act(s, 0, { type: 'split' });
  assert.deepStrictEqual([s.hi, B.view(s, 0).can.hit, B.view(s, 0).can.double], [0, true, true], 'played as normal hands: hit or double a split Ace');

  // Splitting tens: any two, or the same rank only.
  assert(B.view(hand({}, 100, 'KS', '6H', 'QD', 'TC'), 0).can.split);
  assert(!B.view(hand({ splitTens: 'same' }, 100, 'KS', '6H', 'QD', 'TC'), 0).can.split, 'a King and a Queen are not a pair');
  assert(B.view(hand({ splitTens: 'same' }, 100, 'KS', '6H', 'KD', 'TC'), 0).can.split, 'two Kings are');

  // Five-card charlie: five cards without going over win at once, and the dealer does not draw against them.
  s = hand({ charlie: true }, 100, '2S', 'TH', '3D', '7C', '2C', '4H', '5D', '4C');
  go(s, 'hit', 'hit');
  assert.strictEqual(s.phase, 'play');
  go(s, 'hit');
  assert.deepStrictEqual([s.table[0][0].charlie, s.table[0][0].result, s.chips[0]], [true, 'charlie', 1100], 'paid at evens; the dealer does not draw');
  assert.strictEqual(s.dealer.cards.length, 2);
  s = go(hand({ charlie: '2:1' }, 100, '2S', 'TH', '3D', '7C', '2C', '4H', '5D'), 'hit', 'hit', 'hit');
  assert.strictEqual(s.chips[0], 1200, 'or 2 to 1');
  s = go(hand({}, 100, '2S', 'TH', '3D', '7C', '2C', '4H', '5D', '2H'), 'hit', 'hit', 'hit', 'stand');
  assert.deepStrictEqual([s.table[0][0].charlie, s.chips[0]], [undefined, 900], 'off: five cards is just 16');
  s = go(hand({ charlie: true, holeCard: 'none' }, 100, '2S', 'AH', '3D', '2C', '4H', '5D', 'KC'), 'hit', 'hit', 'hit');
  assert.deepStrictEqual([s.table[0][0].result, s.chips[0]], ['lose', 900], 'a dealer blackjack still beats it');

  // Side bets: Perfect Pairs and 21+3, placed with the bet and settled at the deal.
  assert.deepStrictEqual(['8S 8S', '8H 8D', '8H 8C', '8H 9H'].map((x) => B.pairBet(x.split(' ')).pays), [25, 12, 6, 0]);
  assert.deepStrictEqual(['7H 7H 7H', '7H 8H 9H', '7H 7D 7C', '2C 3H AD', 'QC KH AD', 'KC AH 2D', '2H 9H KH', '2H 9D KH'].map((x) => B.threeBet(x.split(' ')).pays), [100, 40, 30, 10, 10, 0, 5, 0]);
  assert.throws(() => B.act(B.create({ players: 1 }, ['Ann'], C.seeded(5)), 0, { type: 'bet', amount: 50, side: 10 }), /no side bets/i);
  assert.throws(() => B.act(B.create({ players: 1, side: 'pairs' }, ['Ann'], C.seeded(5)), 0, { type: 'bet', amount: 50, side: 15 }), /Side bets/i);
  s = B.create({ players: 1, side: 'pairs' }, ['Ann'], C.seeded(5));
  s.shoe = s.shoe.filter((c) => !['8S', '9H', 'TC'].includes(c)).concat(['8S', '9H', '8S', 'TC'].reverse());
  B.act(s, 0, { type: 'bet', amount: 100, side: 10 });
  assert.deepStrictEqual([s.chips[0], s.sides[0].what, s.sides[0].won], [1150, 'Perfect Pair', 250], 'a perfect pair pays 25 to 1 at once');
  go(s, 'stand');
  assert.deepStrictEqual([s.round[0], s.chips[0]], [150, 1150], 'the side bet counts in the hand’s result');
  s = B.create({ players: 1, side: '21+3' }, ['Ann'], C.seeded(5));
  s.shoe = s.shoe.filter((c) => !['7H', '9H', '8H', 'TC'].includes(c)).concat(['7H', '9H', '8H', 'TC'].reverse());
  B.act(s, 0, { type: 'bet', amount: 100, side: 20 });
  assert.deepStrictEqual([s.sides[0].what, s.sides[0].won], ['Straight Flush', 800], 'the two cards and the dealer’s card');
  s = B.create({ players: 1, side: '21+3', holeCard: 'both' }, ['Ann'], C.seeded(5));
  s.shoe = s.shoe.filter((c) => !['7H', '9H', '8H', 'TC'].includes(c)).concat(['7H', '9H', '8H', 'TC'].reverse());
  B.act(s, 0, { type: 'bet', amount: 100, side: 20 });
  assert.strictEqual(s.sides[0].won, undefined, 'with both the dealer’s cards face down, it waits for them');
  go(s, 'stand');
  assert.strictEqual(s.sides[0].won, 800);

  // Early surrender: before the dealer looks, so half comes back even against a blackjack.
  s = hand({ surrender: 'early' }, 100, 'TS', 'AH', '6D', 'KC');
  assert.deepStrictEqual([s.phase, B.pending(s)], ['early', [0]]);
  assert.throws(() => B.act(s, 0, { type: 'hit' }), /surrender/i);
  B.act(s, 0, { type: 'early', give: true });
  finish(s);
  assert.deepStrictEqual([s.chips[0], s.table[0][0].result], [950, 'surrender']);
  s = hand({ surrender: 'early' }, 100, 'TS', 'AH', '6D', 'KC');
  B.act(s, 0, { type: 'early', give: false });
  assert.strictEqual(finish(s).chips[0], 900, 'turned down, the blackjack takes the bet');
  assert.strictEqual(hand({ surrender: 'early' }, 100, 'TS', '6H', '6D', 'KC').phase, 'play', 'nothing to ask against a 6');
  assert.strictEqual(hand({ surrender: true }, 100, 'TS', 'AH', '6D', 'KC').phase, 'dealer', 'late surrender comes too late against a blackjack');
  s = hand({ surrender: 'early', insurance: true }, 100, 'TS', 'AH', '6D', '7C');
  B.act(s, 0, { type: 'early', give: false });
  assert.strictEqual(s.phase, 'insure', 'then insurance');
  B.act(s, 0, { type: 'insure', take: false });
  assert(B.view(s, 0).can.surrender, 'and still late surrender once the dealer has looked');
  assert.strictEqual(B.bot(hand({ surrender: 'early' }, 100, 'TS', 'AH', '6D', 'KC'), 0).give, true, 'the computer gives up 16 against an Ace');
  assert.strictEqual(B.bot(hand({ surrender: 'early' }, 100, 'TS', 'AH', '9D', 'KC'), 0).give, false, 'but plays 19');

  // Free Bet Blackjack: free doubles on a hard 9 to 11, free splits but for tens, and a dealer's 22 pushes.
  s = hand({ style: 'freebet' }, 100, '6S', '9H', '4D', '8C', '9D');
  assert(B.view(s, 0).can.freeDouble);
  go(s, 'double');
  assert.deepStrictEqual([s.table[0][0].bet, s.table[0][0].free, s.chips[0]], [100, 100, 1200], 'the free double wins as if paid for');
  s = go(hand({ style: 'freebet' }, 100, '6S', '9H', '4D', 'TC', '2D'), 'double');
  assert.strictEqual(s.chips[0], 900, 'and a lost free double costs only the bet');
  s = hand({ style: 'freebet' }, 100, '8S', '6H', '8D', 'TC', 'TS', 'TD', '6C');
  assert(B.view(s, 0).can.freeSplit);
  B.act(s, 0, { type: 'split' });
  assert.deepStrictEqual([s.chips[0], s.table[0][1].bet, s.table[0][1].free], [900, 0, 100], 'a free split costs nothing');
  go(s, 'stand', 'stand');
  assert.deepStrictEqual([B.total(s.dealer.cards).total, s.table[0].map((x) => x.result), s.chips[0]], [22, ['push', 'push'], 1000], 'the dealer’s 22 pushes');
  s = hand({ style: 'freebet' }, 100, 'KS', '6H', 'QD', 'TC');
  assert(B.view(s, 0).can.split && !B.view(s, 0).can.freeSplit, 'tens are split at the player’s own cost');
  assert(!B.view(hand({ style: 'freebet' }, 100, 'AS', '6H', '8D', 'TC'), 0).can.freeDouble, 'a soft 19 is no free double');
  assert.strictEqual(B.advise(['8S', '8D'], 'TH', B.legal(hand({ style: 'freebet' }, 100, '8S', 'TH', '8D', '7C'))), 'split', 'the computer takes free splits');
  assert.strictEqual(B.advise(['5S', '5D'], 'TH', B.legal(hand({ style: 'freebet' }, 100, '5S', 'TH', '5D', '7C'))), 'double', 'and doubles fives');

  // Pontoon: the banker's cards both face down, sticking on 15 or more, buying, a pontoon and a
  // five-card trick paid 2 to 1, and the banker winning ties.
  const pon = (bet, ...cards) => hand({ style: 'pontoon' }, bet, ...cards);
  assert.deepStrictEqual([B.normalise({ style: 'pontoon' }).ties, B.normalise({ style: 'pontoon' }).holeCard, B.normalise({ style: 'pontoon' }).double], ['dealer', 'both', 'buy']);
  s = pon(100, 'TS', '7H', '3D', '9C', '5C', '4C');
  assert.deepStrictEqual(B.view(s, 0).dealer.cards, [null, null], 'neither of the banker’s cards is seen');
  assert.strictEqual(B.view(s, 0).dealer.total, 0);
  assert.throws(() => B.act(s, 0, { type: 'stand' }), /only stick on 15/i, 'no sticking on 13');
  assert.deepStrictEqual(B.idleMove(s), { type: 'hit' });
  B.act(s, 0, { type: 'hit' });
  assert(s.log.includes('Ann Twisted and Drew 5♣: 18'), s.log.slice(-1));
  assert(!B.view(s, 0).can.buy, 'no buying after a twist');
  go(s, 'stand');
  assert(s.log.includes('Ann Stuck on 18') && s.log.includes('The Banker Turned Over 7♥ and 9♣: 16'), s.log.slice(-6).join(' / '));
  assert.deepStrictEqual([B.total(s.dealer.cards).total, s.chips[0]], [20, 900], 'the banker drew to 20');
  s = go(pon(100, 'TS', '8H', '8D', 'KC'), 'stand');
  assert.deepStrictEqual([s.table[0][0].result, s.chips[0]], ['lose', 900], 'the banker wins a tie');
  s = finish(pon(100, 'AS', '7H', 'KD', '9C'));
  assert.deepStrictEqual([s.table[0][0].result, s.chips[0]], ['blackjack', 1200], 'a pontoon pays 2 to 1');
  assert(s.log.includes('Ann Has Pontoon'));
  s = pon(100, 'TS', 'AH', '9D', 'KC');
  assert.strictEqual(s.phase, 'dealer', 'a banker’s pontoon ends the hand at once');
  finish(s);
  assert.deepStrictEqual([s.chips[0], s.log.includes('The Banker Has Pontoon')], [900, true], 'and takes the stake');
  assert.strictEqual(finish(pon(100, 'AS', 'AH', 'KD', 'KC')).chips[0], 900, 'even from a pontoon');
  s = pon(100, '2S', 'TH', '3D', '8C', '4C', '2H', '5D');
  assert.strictEqual(B.view(s, 0).can.buy, 100, 'a card bought for the first bet again');
  B.act(s, 0, { type: 'buy' });
  assert.deepStrictEqual([s.table[0][0].bet, s.chips[0]], [200, 800]);
  B.act(s, 0, { type: 'buy' });
  assert(!B.view(s, 0).can.buy, 'four cards on 11: the fifth cannot bust, so it is twisted, not bought');
  B.act(s, 0, { type: 'hit' });
  finish(s);
  assert.deepStrictEqual([s.table[0][0].result, s.chips[0]], ['charlie', 1600], 'a five-card trick pays 2 to 1 on everything staked');
  assert(s.log.includes('Ann Has a Five-Card Trick'));
  assert(!B.view(pon(100, 'KS', '7H', 'QD', '9C'), 0).can.split, 'only cards of the same rank split');
  s = pon(100, '8S', '7H', '8D', '9C', '8C');
  B.act(s, 0, { type: 'split' });
  assert(B.view(s, 0).can.split, 'and split again, up to four hands');
  assert.strictEqual(B.bot(pon(100, '6S', '7H', '4D', '9C'), 0).type, 'buy', 'the computer buys on 10');
  assert.strictEqual(B.bot(pon(100, 'TS', '7H', '4D', '9C'), 0).type, 'hit', 'and never sticks below 15');
  assert.strictEqual(B.bot(pon(100, 'TS', '7H', '6D', '9C'), 0).type, 'stand', 'but stands on 16');
  assert.strictEqual(B.say(pon(100, 'TS', '7H', '6D', '9C'), 0, { type: 'stand' }), 'Stuck on 16');

  // Spanish 21: 48-card decks, a 21 that always wins, doubling on any number of cards, the
  // double-down rescue, and bonuses on five-card and longer 21s, 6-7-8 and 7-7-7.
  const sp = (bet, ...cards) => hand({ style: 'spanish' }, bet, ...cards);
  const SO = B.normalise({ style: 'spanish' });
  assert.deepStrictEqual([SO.deck, SO.decks, SO.soft17, SO.double, SO.surrender, SO.splitTo, SO.splitAces, SO.always21, SO.rescue, SO.bonuses], ['spanish', 6, 'hit', 'cards', true, 4, 'normal', true, true, true]);
  s = B.create({ style: 'spanish', players: 1 }, ['Ann'], C.seeded(5));
  assert(s.shoe.length === 6 * 48 && !s.shoe.some((c) => c[0] === 'T') && s.shoe.filter((c) => c[0] === 'K').length === 24, 'six Spanish decks: no 10s, the picture cards kept');
  assert.strictEqual(B.create({ style: 'spanish', players: 1, decks: 8 }, ['Ann'], C.seeded(5)).shoe.length, 8 * 48);
  for (const k of ['casino', 'pontoon', 'freebet']) assert.deepStrictEqual([B.PRESETS[k].deck, B.PRESETS[k].always21, B.PRESETS[k].rescue, B.PRESETS[k].bonuses], ['standard', false, false, false], `${k} has none of Spanish 21's rules`);
  // Two players: Ann's 21 against the dealer's 21, which Bob's 17 makes the dealer draw to.
  const two = (opts, ...cards) => {
    const st = B.create(Object.assign({ players: 2 }, opts), ['Ann', 'Bob'], C.seeded(1));
    st.shoe = st.shoe.filter((c) => !cards.includes(c)).concat(cards.slice().reverse());
    B.act(st, 0, { type: 'bet', amount: 100 }); B.act(st, 1, { type: 'bet', amount: 100 });
    return st;
  };
  s = two({ style: 'spanish' }, '5S', 'KS', '9H', '6D', '7H', '2C', 'KD', 'QC');
  B.act(s, 0, { type: 'hit' }); B.act(s, 1, { type: 'stand' }); finish(s);
  assert.deepStrictEqual([B.total(s.dealer.cards).total, s.table[0][0].result, s.chips[0], s.chips[1]], [21, 'win', 1100, 900], 'your 21 beats the dealer’s 21');
  s = two({ style: 'custom', deck: 'spanish' }, '5S', 'KS', '9H', '6D', '7H', '2C', 'KD', 'QC');
  B.act(s, 0, { type: 'hit' }); B.act(s, 1, { type: 'stand' }); finish(s);
  assert.deepStrictEqual([s.table[0][0].result, s.chips[0]], ['push', 1000], 'not without the rule');
  s = go(sp(100, '5S', '9H', '6D', '2C', 'KD'), 'hit');
  assert.deepStrictEqual([s.table[0][0].result, s.dealer.cards.length], ['win', 2], 'a 21 alone at the table: the dealer does not draw');
  assert.strictEqual(finish(sp(100, 'AS', 'AH', 'KD', 'KC')).chips[0], 1150, 'a blackjack beats the dealer’s blackjack, at 3 to 2');
  assert.strictEqual(finish(sp(100, '9S', 'AH', '8D', 'KC')).chips[0], 900, 'the dealer’s blackjack still takes anything else');
  // Doubling after taking cards, and the rescue.
  s = sp(100, '2S', '9H', '3D', '7C', '4H', '2C');
  assert(!B.view(s, 0).can.rescue);
  B.act(s, 0, { type: 'hit' });
  assert(B.view(s, 0).can.double, 'a double on three cards');
  B.act(s, 0, { type: 'double' });
  assert.deepStrictEqual([s.phase, B.view(s, 0).can.hit, B.view(s, 0).can.stand, B.view(s, 0).can.rescue, B.view(s, 0).can.rescueBack], ['play', false, true, true, 100], 'a doubled 11: stand or rescue');
  assert.strictEqual(B.bot(s, 0).type, 'stand', 'the computer keeps a doubled 11');
  B.act(s, 0, { type: 'stand' });
  assert.strictEqual(s.phase, 'dealer');
  s = sp(100, 'KS', '9H', '4D', '7C', '2S');
  B.act(s, 0, { type: 'double' });
  assert.strictEqual(B.bot(s, 0).type, 'rescue', 'and rescues a doubled 16 against a 9');
  assert.strictEqual(B.say(s, 0, { type: 'rescue' }), 'Rescued the Double on 16');
  B.act(s, 0, { type: 'rescue' });
  finish(s);
  assert.deepStrictEqual([s.table[0][0].result, s.table[0][0].won, s.chips[0], s.dealer.cards.length], ['rescue', -100, 900, 2], 'the first bet lost and the double taken back; the dealer does not draw');
  assert(s.log.includes('Ann Rescued the Double: Lost 100, Took Back 100'));
  assert.throws(() => B.act(sp(100, 'KS', '9H', '4D', '7C'), 0, { type: 'rescue' }), /Only a doubled hand/i);
  s = sp(100, 'KS', '9H', '4D', '7C', 'QS');
  B.act(s, 0, { type: 'double' });
  assert.strictEqual(s.phase, 'dealer', 'a doubled hand gone bust is not rescued');
  // The bonuses.
  const paid = (...cards) => { const moves = cards.pop(); const st = sp(100, ...cards); for (const m of moves) B.act(st, 0, { type: m }); return finish(st); };
  s = paid('2S', '9H', '3D', '7C', '4H', '5C', '7D', ['hit', 'hit', 'hit']);
  assert.deepStrictEqual([s.table[0][0].bonus, s.table[0][0].result, s.chips[0]], ['Five-Card 21', 'bonus', 1150], 'a five-card 21 pays 3 to 2');
  assert(s.log.includes('Ann Has a Five-Card 21, Paid 3 to 2'));
  assert.strictEqual(paid('2S', '9H', '3D', '7C', 'AH', '4H', '5C', '6D', ['hit', 'hit', 'hit', 'hit']).chips[0], 1200, 'six cards 2 to 1');
  assert.deepStrictEqual(B.bonusOf({ cards: ['2S', '3D', 'AH', 'AC', '4H', '5C', '5D'] }), { what: 'Seven-Card 21', pays: 3, odds: '3 to 1' }, 'seven 3 to 1');
  assert.strictEqual(paid('6S', '9H', '7S', '7C', '8S', ['hit']).chips[0], 1300, '6-7-8 in spades 3 to 1');
  assert.strictEqual(paid('6H', '9C', '7H', '7C', '8H', ['hit']).chips[0], 1200, 'in one suit 2 to 1');
  assert.strictEqual(paid('6S', '9H', '7D', '7C', '8S', ['hit']).chips[0], 1150, 'mixed 3 to 2');
  assert.deepStrictEqual(B.bonusOf({ cards: ['7H', '7H', '7H'] }).what, '7-7-7 in One Suit');
  assert.strictEqual(paid('6S', '9H', '7S', '7C', '8S', ['double']).chips[0], 1200, 'no bonus on a doubled hand');
  assert.strictEqual(B.bonusOf({ cards: ['6S', '7S', '8S'], split: true }), null, 'nor on a split one');
  assert.strictEqual(B.bonusOf({ cards: ['6S', '7S', '8S', 'KD'] }), null);
  s = hand({ style: 'custom', bonuses: true, always21: false }, 100, '2S', '9H', '3D', '7C', '4H', '5C', '7D', 'KS');
  go(s, 'hit', 'hit', 'hit');
  assert.strictEqual(s.chips[0], 1150, 'the bonuses on their own: a five-card 21 beating the dealer’s 19');
  // Spanish 21's rules mixed with others: the bonus said as paid only where it is sure to be; a dealer 21 pushes it.
  s = hand({ style: 'custom', bonuses: true }, 100, '2S', '9H', '3D', '7C', '4D', '5H', '7S', '5C');
  go(s, 'hit', 'hit', 'hit');
  assert.deepStrictEqual([s.table[0][0].result, s.chips[0]], ['push', 1000], 'a five-card 21 against the dealer’s 21 pushes');
  assert(s.log.includes('Ann Has a Five-Card 21, Paying 3 to 2 if It Wins'), 'and was not said to be paid');
  s = hand({ bonuses: true }, 100, '2S', '9H', '2D', '7C', '2C', '3S', '3D', '3C', 'AS', '5S');
  for (let k = 0; k < 6; k++) B.act(s, 0, { type: 'hit' });
  assert(s.log.includes('Ann Has an Eight-Card 21, Paying 3 to 1 if It Wins'), 'an Eight-Card 21');
  // With a Five-Card Charlie at evens, a five-card 21 is paid the bonus, the more of the two.
  s = hand({ style: 'custom', bonuses: true, charlie: true }, 100, '2S', '9H', '3D', '7C', '4H', '5C', '7D', 'KS');
  go(s, 'hit', 'hit', 'hit');
  assert.deepStrictEqual([s.table[0][0].result, s.chips[0]], ['bonus', 1150], 'a five-card 21 that is also a charlie');
  // Doubling into a fifth card makes a Five-Card Charlie.
  s = hand({ style: 'custom', double: 'cards', charlie: true }, 100, '2S', '9H', '3D', 'KC', '2C', '3C', '5H');
  go(s, 'hit', 'hit', 'double');
  assert.deepStrictEqual([s.table[0][0].charlie, s.table[0][0].result, s.chips[0]], [true, 'charlie', 1200], 'a doubled fifth card is a charlie');
  // No even money where a blackjack always wins (it is paid 3 to 2 whatever the dealer has).
  s = hand({ style: 'custom', always21: true, insurance: true }, 100, 'AS', 'AH', 'KD', '7C');
  assert.notStrictEqual(s.phase, 'insure', 'a blackjack is not offered even money');
  assert.strictEqual(finish(s).chips[0], 1150);
  // Free Bet with the rescue: a free double has nothing to take back, so it is not offered; a paid double after a free
  // split gives back what was paid, the house's free bet lost.
  s = hand({ style: 'freebet', rescue: true }, 100, '5S', '9H', '4D', '7C', '6C');
  B.act(s, 0, { type: 'double' });
  assert(s.table[0][0].free === 100 && s.phase !== 'play', 'a free-doubled hand stands without waiting for a rescue');
  s = hand({ style: 'custom', free: true, rescue: true, double: 'any', das: true, splitTo: 4 }, 100, '6S', '9H', '6D', '8C', '5C', 'KD', '2C');
  B.act(s, 0, { type: 'split' });
  B.act(s, 0, { type: 'stand' });
  B.act(s, 0, { type: 'double' });
  assert.deepStrictEqual([B.view(s, 0).can.rescue, B.view(s, 0).can.rescueBack], [true, 100], 'a paid double after a free split');
  B.act(s, 0, { type: 'rescue' });
  assert(s.log.includes('Ann Rescued the Double on the Second Hand: Lost 0, Took Back 100'));
  // Split Aces hit, double and split again, up to four hands.
  s = sp(100, 'AS', '9H', 'AD', '7C', 'AC', '5S', 'AH', '3D');
  B.act(s, 0, { type: 'split' });
  assert(B.view(s, 0).can.split && B.view(s, 0).can.hit, 'split Aces split again, or take cards');
  B.act(s, 0, { type: 'split' });
  B.act(s, 0, { type: 'hit' });
  assert.deepStrictEqual(s.table[0][0].cards, ['AS', '5S', 'AH'], 'a split Ace takes as many cards as it likes');
  assert(B.view(s, 0).can.surrender === false && B.view(sp(100, 'KS', '9H', '6D', '7C'), 0).can.surrender, 'late surrender, on the first two cards');
  // Spanish 21's basic strategy (the Wizard of Odds charts).
  const every = { hit: true, stand: true, double: true, split: true, surrender: true };
  const adv = (cards, up, o, can, split) => B.advise(cards, up, Object.assign({}, every, cards.length > 2 ? { split: false, surrender: false } : null, can), false, B.normalise(Object.assign({ style: 'spanish' }, o)), split);
  assert.strictEqual(adv(['KS', '6D'], 'AH'), 'surrender', 'H17: surrender 16 against an Ace');
  assert.strictEqual(adv(['KS', '6D'], 'AH', { soft17: 'stand' }), 'hit', 'S17: hit it');
  assert.strictEqual(adv(['KS', '6D'], 'AH', {}, { surrender: false }), 'hit');
  assert.strictEqual(adv(['KS', '7D'], 'AH', { soft17: 'stand' }), 'surrender', 'surrender 17 against an Ace');
  assert.strictEqual(adv(['KS', '4D', '3C'], 'AH', {}, { surrender: false }), 'hit', 'and hit it with three cards');
  assert.strictEqual(adv(['KS', '2D', '4C'], '6H'), 'stand', 'stand on 16 against a 6');
  assert.strictEqual(adv(['2S', '2D', '3C', '4C', '5H'], '2H'), 'stand', 'H17: five cards of 16 stand against a 2');
  assert.strictEqual(adv(['2S', '2D', '3C', '4C', '3H', '2H'], '2H'), 'hit', 'six hit, for the bonus');
  assert.strictEqual(adv(['2S', '2D', '3C', '4C', '5H'], '2H', { soft17: 'stand' }), 'hit', 'S17: five cards hit');
  assert.strictEqual(adv(['7S', '8D'], '4H'), 'stand');
  assert.strictEqual(adv(['7S', '8D'], '2H'), 'hit', 'a 7 and an 8 hit towards 6-7-8 against a 2');
  assert.strictEqual(adv(['7S', '8D'], '2H', {}, {}, true), 'stand', 'but not on a split hand, where it pays nothing');
  assert.strictEqual(adv(['7S', '8D'], '3H'), 'stand', 'H17 against a 3: only in one suit');
  assert.strictEqual(adv(['7S', '8S'], '3H'), 'hit');
  assert.strictEqual(adv(['6H', '8H'], '6H'), 'stand', 'H17 14 against a 6: only in spades');
  assert.strictEqual(adv(['6S', '8S'], '6H'), 'hit');
  assert.strictEqual(adv(['6H', '8D'], '6H', { soft17: 'stand' }), 'hit', 'S17: any 6-7-8');
  assert.strictEqual(adv(['5S', '6D'], 'AH'), 'double', 'double 11 against an Ace');
  assert.strictEqual(adv(['5S', '4D', '2C'], 'AH'), 'hit', 'but not with three cards');
  assert.strictEqual(adv(['2S', '4D', '2C', '3C'], '5H'), 'double', 'D5: double 11 on four cards against a 5');
  assert.strictEqual(adv(['4S', '6D'], '9H'), 'hit', 'hit 10 against a 9');
  assert.strictEqual(adv(['3S', '6D'], '6H'), 'double', 'H17: double 9 against a 6');
  assert.strictEqual(adv(['3S', '2D', '4C'], '6H', { soft17: 'stand' }), 'double', 'S17: on two or three cards');
  assert.strictEqual(adv(['2S', '2D', '2C', '3H'], '6H', { soft17: 'stand' }), 'hit', 'not four');
  assert.strictEqual(adv(['KS', '2D'], '4H'), 'hit', 'hit 12 against a 4');
  assert.strictEqual(adv(['AS', '7D'], '6H'), 'double', 'double soft 18 against a 6');
  assert.strictEqual(adv(['AS', '7D'], '6H', {}, { double: false }), 'stand', 'stand where it cannot');
  assert.strictEqual(adv(['AS', '7D'], '2H'), 'stand');
  assert.strictEqual(adv(['AS', '2D', '2C', '3C'], '2H'), 'hit', 'soft 18 on four cards hits against a 2');
  assert.strictEqual(adv(['AS', '8D'], 'KH'), 'stand');
  assert.strictEqual(adv(['AS', '2D', '2C', '2H', 'AH', 'AD'], 'KH'), 'hit', 'six cards of soft 19 hit against a picture card');
  assert.strictEqual(adv(['8S', '8D'], 'AH'), 'surrender', 'H17: surrender 8s against an Ace');
  assert.strictEqual(adv(['8S', '8D'], 'AH', { soft17: 'stand' }), 'split');
  assert.strictEqual(adv(['7S', '7D'], '7H'), 'split', 'split 7s against a 7 (no super bonus here)');
  assert.strictEqual(adv(['7S', '7D'], '8H'), 'hit');
  assert.strictEqual(adv(['9S', '9D'], '7H'), 'stand');
  assert.strictEqual(adv(['9S', '9D'], '8H'), 'split');
  assert.strictEqual(adv(['5S', '5D'], '6H'), 'double', 'never split 5s');
  assert.strictEqual(adv(['QS', 'KD'], '6H'), 'stand', 'nor picture cards');
  assert.strictEqual(adv(['6S', '6D'], '3H'), 'hit');
  const rescue = (cards, up) => B.advise(cards, up, { hit: false, stand: true, rescue: true }, false, SO);
  assert.deepStrictEqual([rescue(['5S', '4D', '5C'], '9H'), rescue(['5S', '4D', '5C'], '7H'), rescue(['5S', '6D', '6C'], 'AH'), rescue(['5S', '6D', '7C'], 'AH'), rescue(['5S', '6D', '6C'], 'KH')],
    ['rescue', 'stand', 'rescue', 'stand', 'stand'], 'rescue 12 to 16 against an 8 or more, and 17 against an Ace');
  // A game saved before Spanish 21 (its options without the four new rules) plays as one with them off.
  for (const style of ['casino', 'pontoon', 'freebet']) {
    const play = (strip) => {
      Math.random = C.seeded(41);
      const st = B.create({ style, players: 3, hands: 20 }, names(3), C.seeded(42));
      if (strip) for (const k of ['deck', 'always21', 'rescue', 'bonuses']) delete st.opts[k];
      run(B, st);
      return JSON.stringify([st.log, st.chips]);
    };
    const random = Math.random;
    assert.strictEqual(play(true), play(false), `a ${style} game saved before Spanish 21 plays as before`);
    Math.random = random;
  }

  let games = 0, hands = 0, insured = 0, evens = 0, sided = 0, charlies = 0, frees = 0, bought = 0, rescued = 0, bonuses = 0;
  // What the computer players staked and got back, by rule set (custom mixes kept apart).
  const back = { casino: [0, 0], pontoon: [0, 0], freebet: [0, 0], spanish: [0, 0], mix: [0, 0] };
  // The computer never insures or makes a side bet; here it does both at random, to play the rules through.
  const coin = C.seeded(77);
  const BI = Object.assign({}, B, { bot: (st, i) => (st.phase === 'insure' ? { type: 'insure', take: coin() < 0.5 }
    : st.phase === 'bet' && st.opts.side !== 'off' && coin() < 0.4 ? Object.assign(B.bot(st, i), { side: 10 }) : B.bot(st, i)) });
  for (let players = 1; players <= 5; players++) {
    for (const o of [{}, { decks: 1, hands: 20 }, { soft17: 'hit', pays: '6:5', double: '9-11', surrender: true, hands: 40, chips: 500 },
      { insurance: true, hands: 40 }, { insurance: true, holeCard: 'none', surrender: true, hands: 40 },
      { style: 'pontoon', hands: 40 }, { style: 'freebet', hands: 40 }, { style: 'spanish', hands: 40 },
      { style: 'custom', deck: 'spanish', always21: true, rescue: true, bonuses: true, double: 'cards', soft17: 'stand', decks: 8, insurance: true, side: '21+3', holeCard: 'none', charlie: true, hands: 20 },
      { style: 'custom', charlie: true, splitTo: 4, splitAces: 'resplit', das: false, surrender: 'early', insurance: true, side: 'pairs', decks: 8, hands: 20 },
      { style: 'custom', splitTo: 4, splitAces: 'normal', splitTens: 'same', side: '21+3', holeCard: 'both', double: 'buy', ties: 'dealer', hands: 20 }]) {
      const kind = back[o.style] ? o.style : o.style ? 'mix' : 'casino', many = o.style === 'pontoon' || o.style === 'freebet' || o.style === 'spanish';
      for (let k = 0; k < Math.max(2, GAMES / (many ? 5 : 10)); k++) {
        s = B.create(Object.assign({ players }, o), names(players), C.seeded(players * 1000 + k));
        run(o.insurance || o.side ? BI : B, s, (st) => {
          assert(st.chips.every((c) => c >= 0 && Number.isInteger(c)), `chips stay whole and never go below nought: ${st.chips}`);
          if (st.phase === 'handOver' || st.phase === 'gameOver') {
            hands++;
            for (const seat of st.table) {
              for (const x of seat) {
                back[kind][0] += x.bet; back[kind][1] += x.won; assert(x.result, 'every hand is settled');
                if (x.even) evens++;
                if (x.charlie) charlies++;
                if (x.free) frees++;
                if (x.bought) bought++;
                if (x.rescued) rescued++;
                if (x.result === 'bonus') { bonuses++; assert(x.bonus && st.opts.bonuses && !x.doubled && !x.split, 'a bonus only where it pays'); }
                assert(st.opts.deck !== 'spanish' || !x.cards.some((c) => c[0] === 'T'), 'no 10s in a Spanish shoe');
                assert(x.cards.length <= 5 || !st.opts.charlie, 'five cards end a hand where they count as a charlie');
                assert(!x.bought || st.opts.double === 'buy');
              }
              assert(seat.length <= st.opts.splitTo, 'no more hands than splitting allows');
            }
            for (const sb of st.sides) if (sb) { sided++; assert(Number.isInteger(sb.won), 'side bets are settled by the end'); }
            insured += st.insured.filter((x) => x).length;
            assert.strictEqual(st.dealer.cards.length >= 2, true, 'the dealer always has two cards by the end');
            const d = B.total(st.dealer.cards).total;
            assert(d >= 17 || !st.table.some((seat) => seat.some((x) => ['win', 'lose', 'push'].includes(x.result) && !(st.dealer.cards.length === 2 && d === 21) && !(st.opts.always21 && B.total(x.cards).total === 21))) || d > 21, `the dealer draws to 17: ${st.dealer.cards}`);
          }
          const v = B.view(st, 0);
          if (v.dealer.hidden && v.dealer.cards.length > 1) assert.strictEqual(v.dealer.cards[1], null);
          assert(st.phase !== 'insure' || st.dealer.cards[0][0] === 'A', 'insurance only against an Ace');
        });
        assert.strictEqual(s.handNo, s.opts.hands);
        const best = Math.max(...s.names.map((_, i) => B.net(s, i)));
        assert.deepStrictEqual(s.winners, s.names.map((_, i) => i).filter((i) => B.net(s, i) === best));
        games++;
      }
    }
  }
  assert(insured > 20 && evens > 0, `insurance was played through: ${insured} insured, ${evens} even money`);
  assert(sided > 50 && charlies > 10 && frees > 50 && bought > 50 && rescued > 20 && bonuses > 10, `the new rules were played through: ${sided} side bets, ${charlies} charlies, ${frees} free bets, ${bought} hands bought, ${rescued} doubles rescued, ${bonuses} bonuses`);
  const pct = ([staked, won]) => `${(100 + (100 * won) / staked).toFixed(1)}%`;
  console.log(`blackjack ok  naturals, the dealer's hidden card, doubling, splitting, surrender, soft 17, bets and buying in again, insurance, even money, no hole card`);
  console.log(`blackjack ok  rules saved before rule sets, eight decks, doubling after a split, four hands, split Aces, tens, five-card charlie, side bets, early surrender, Free Bet, Pontoon, Spanish 21`);
  console.log(`blackjack ok  ${games} games, ${hands} hands; the computer players got back ${pct(back.casino)} of what they staked (${pct(back.pontoon)} at Pontoon, ${pct(back.freebet)} at Free Bet Blackjack, ${pct(back.spanish)} at Spanish 21)`);
}

// ---------- solitaire ----------
{
  const S = solitaire;
  const cardsOf = (b) => [].concat(b.stock, b.waste, ...S.SUITS.map((x) => b.found[x]), ...b.tab.map((c) => c.down.concat(c.up)));
  const whole = (s) => { for (const b of s.boards) { const all = cardsOf(b); assert.strictEqual(all.length, 52); assert.strictEqual(new Set(all).size, 52); } };
  const shape = (b) => JSON.stringify([b.stock, b.waste, b.found, b.tab, b.passes]);

  let s = S.create({}, ['Ann'], C.seeded(7)), b = s.boards[0];
  whole(s);
  assert.strictEqual(s.boards.length, 1);
  assert.deepStrictEqual(b.tab.map((c) => [c.down.length, c.up.length]), [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1]]);
  assert.strictEqual(b.stock.length, 24);
  assert.deepStrictEqual(S.view(s, 0).tab.map((c) => c.down), [0, 1, 2, 3, 4, 5, 6], 'face-down cards are only counted');
  assert.strictEqual(s.t0, null, 'alone, the clock waits for the first move');

  // A position laid out by hand, for every player at the table.
  const lay = (opts, tab, extra) => {
    const st = S.create(opts || {}, ['Ann', 'Bob', 'Cy', 'Di'], C.seeded(1));
    for (const x of st.boards) {
      x.tab = tab.map(([down, up]) => ({ down: down.slice(), up: up.slice() }));
      while (x.tab.length < 7) x.tab.push({ down: [], up: [] });
      x.found = { S: [], H: [], D: [], C: [] }; x.stock = []; x.waste = [];
      Object.assign(x, JSON.parse(JSON.stringify(extra || {})));
    }
    return st;
  };
  const move = (st, from, to, count, seat) => S.act(st, seat || 0, { type: 'move', from, to, count: count || 1 });
  s = lay({}, [[[], ['7S']], [[], ['6H']], [[], ['6C']], [['2D'], ['KH']], [[], []]]); b = s.boards[0];
  assert.throws(() => move(s, 't2', 't0'), /cannot go there/i, 'black does not go on black');
  move(s, 't1', 't0');
  assert.deepStrictEqual(b.tab[0].up, ['7S', '6H']);
  assert.throws(() => move(s, 't2', 't4'), /cannot go there/i, 'only a King fills an empty column');
  move(s, 't3', 't4');
  assert.deepStrictEqual([b.tab[4].up, b.tab[3].up, b.tab[3].down], [['KH'], ['2D'], []], 'the card left on top is turned over');
  assert.throws(() => move(s, 't3', 'f'), /cannot go there/i, 'a foundation starts with its Ace');
  s = lay({}, [[[], ['AD']], [[], ['2D']], [[], ['2H']], [['9C'], ['8H', '7S', '6D']], [[], ['9S']], [[], ['3S']]]); b = s.boards[0];
  move(s, 't0', 'f'); move(s, 't1', 'f');
  assert.throws(() => move(s, 't2', 'f'), /cannot go there/i, 'a foundation takes one suit');
  assert.deepStrictEqual(S.view(s, 0).found.map((f) => f.n), [0, 0, 2, 0]);
  assert.throws(() => move(s, 't3', 't4', 2), /cannot go there/i);
  const before = shape(b);
  move(s, 't3', 't4', 3);
  assert.deepStrictEqual([b.tab[4].up, b.tab[3].up], [['9S', '8H', '7S', '6D'], ['9C']]);
  move(s, 'fD', 't5'); // a card may come back off a foundation
  assert.deepStrictEqual(b.tab[5].up, ['3S', '2D']);
  S.act(s, 0, { type: 'undo' }); S.act(s, 0, { type: 'undo' });
  assert.strictEqual(shape(b), before, 'taking moves back puts everything where it was, face-down card included');

  // The stock: one card or three at a time, and round again.
  s = lay({ draw: 3 }, [], { stock: ['2C', '3C', '4C', '5C'] }); b = s.boards[0];
  S.act(s, 0, { type: 'draw' });
  assert.deepStrictEqual([b.stock, b.waste], [['2C'], ['5C', '4C', '3C']]);
  S.act(s, 0, { type: 'draw' }); S.act(s, 0, { type: 'draw' });
  assert.deepStrictEqual([b.stock, b.waste, b.passes], [['2C', '3C', '4C', '5C'], [], 2], 'the waste turned over is the stock again, in the same order');
  for (let k = 0; k < 3; k++) S.act(s, 0, { type: 'undo' });
  assert.deepStrictEqual([b.stock, b.waste, b.passes], [['2C', '3C', '4C', '5C'], [], 1]);
  s = lay({ passes: 1 }, [], { stock: ['2C'] });
  S.act(s, 0, { type: 'draw' });
  assert.throws(() => S.act(s, 0, { type: 'draw' }), /last time through/i);
  assert(!S.view(s, 0).canDraw);

  // Everything face up and nothing in the stock: the game finishes itself.
  const run13 = (suit) => 'KQJT98765432A'.split('').map((r) => r + suit);
  const solvable = [[[], run13('S')], [[], run13('H')], [[], run13('D')], [[], run13('C')]];
  s = lay({}, solvable); b = s.boards[0];
  assert(S.canFinish(b));
  S.act(s, 0, { type: 'finish' });
  assert.deepStrictEqual([s.phase, b.out, s.winners, b.moves, S.view(s, 0).won], ['gameOver', 'won', [0], 52, true]);
  assert.throws(() => S.act(s, 0, { type: 'draw' }), /over/i);
  s = lay({}, solvable);
  S.act(s, 0, { type: 'giveUp' });
  assert.deepStrictEqual([s.phase, s.winners], ['gameOver', []], 'alone, giving up ends the game with nobody the winner');

  // Any run of moves can be taken back to the deal.
  for (let k = 0; k < 20; k++) {
    s = S.create({ draw: k % 2 ? 3 : 1 }, ['Ann'], C.seeded(100 + k)); b = s.boards[0];
    const start = shape(b), rnd = C.seeded(k);
    let made = 0;
    for (let i = 0; i < 150 && s.phase === 'play'; i++) {
      const sources = ['waste'].concat(b.tab.flatMap((col, c) => col.up.map((_, j) => ['t' + c, col.up.length - j])), S.SUITS.map((x) => 'f' + x));
      const options = [{ type: 'draw' }];
      for (const src of sources) {
        const [from, count] = Array.isArray(src) ? src : [src, 1];
        for (const to of S.targets(b, from, count)) options.push({ type: 'move', from, to, count });
      }
      const a = options[Math.floor(rnd() * options.length)];
      try { S.act(s, 0, a); made++; } catch (e) { assert(/no cards left/i.test(e.message), e.message); }
      whole(s);
    }
    if (s.phase === 'play') {
      for (let i = 0; i < made; i++) S.act(s, 0, { type: 'undo' });
      assert.strictEqual(shape(b), start);
      assert.throws(() => S.act(s, 0, { type: 'undo' }), /nothing to take back/i);
    }
  }

  const tally = {};
  for (const draw of [1, 3]) {
    let wins = 0, home = 0;
    const deals = Math.max(40, GAMES * 2);
    for (let k = 0; k < deals; k++) {
      s = S.create({ draw }, ['Ann'], C.seeded(5000 + k));
      run(S, s, whole);
      const v = S.view(s, 0);
      assert.strictEqual(v.won, v.home === 52);
      assert.deepStrictEqual(s.winners, v.won ? [0] : []);
      if (v.won) wins++;
      home += v.home;
    }
    if (draw === 1) assert(wins > 0, 'the computer wins some deals'); // turning three it wins too few to count on, now that its choices vary
    tally[draw] = `${wins} of ${deals} solved, ${(home / deals).toFixed(1)} cards home on average`;
  }

  // ----- a race: the same deal for everyone, each on a board of their own -----
  assert.strictEqual(S.seats({ players: 3 }), 3); assert.strictEqual(S.seats({ players: 9 }), 4); assert.strictEqual(S.seats({}), 1);
  assert.strictEqual(S.shared({ players: 1, draw: 3 }).players, 2, 'a shared table is a race');
  assert.strictEqual(S.shared({ players: 4 }).players, 4);
  s = S.create({ players: 3 }, ['Ann', 'Bob', 'Cy'], C.seeded(11));
  assert.strictEqual(new Set(s.boards.map(shape)).size, 1, 'everyone is dealt the same cards');
  assert.notStrictEqual(s.boards[0].stock, s.boards[1].stock, 'but each has their own');
  assert(s.t0 > 0, 'a race is timed from the deal');
  assert.deepStrictEqual(S.pending(s), [0, 1, 2], 'nobody waits for a turn');
  S.act(s, 1, { type: 'draw' });
  assert.deepStrictEqual(s.boards.map((x) => x.waste.length), [0, 1, 0], 'a move touches only the mover\'s cards');
  let v = S.view(s, 0);
  assert.deepStrictEqual(v.race.map((r) => [r.home, r.moves, r.out, r.down]), [[0, 0, null, 21], [0, 1, null, 21], [0, 0, null, 21]], 'everyone sees how far each player has got');
  assert(!JSON.stringify(v.race).match(/[2-9TJQKA][SHDC]"/), 'and none of their cards');
  v = S.view(s, -1);
  assert(v.tab === null && v.race.length === 3 && v.stock === undefined, 'somebody watching sees the progress and no cards');

  // The first to get every card home wins, whatever the others have.
  const aces = [[[], ['AS']], [[], ['AH']], [[], ['2S']], [['9C'], ['KD']]];
  s = lay({ players: 3 }, solvable);
  move(s, 't0', 'f', 1, 1); move(s, 't0', 'f', 1, 1);
  S.act(s, 2, { type: 'finish' });
  assert.deepStrictEqual([s.phase, s.winners, s.boards.map((x) => x.out)], ['gameOver', [2], [null, null, 'won']]);
  assert.deepStrictEqual(S.view(s, 0).race.map((r) => r.home), [0, 2, 52]);
  assert(s.boards[2].ms >= 0 && s.ms >= 0);
  assert.throws(() => S.act(s, 0, { type: 'draw' }), /over/i);

  // Nobody finishing: the most cards home wins, as soon as it is settled.
  s = lay({ players: 3 }, aces);
  move(s, 't0', 'f', 1, 0);
  S.act(s, 1, { type: 'giveUp' });
  assert.deepStrictEqual([s.phase, S.pending(s)], ['play', [0, 2]], 'one player stopping leaves the others racing');
  assert.throws(() => S.act(s, 1, { type: 'draw' }), /stopped playing/i);
  S.act(s, 2, { type: 'giveUp' });
  assert.deepStrictEqual([s.phase, s.winners], ['gameOver', [0]], 'the last one going, already ahead, has won');
  s = lay({ players: 3 }, aces);
  move(s, 't0', 'f', 1, 1); move(s, 't1', 'f', 1, 1);
  S.act(s, 1, { type: 'giveUp' }); S.act(s, 2, { type: 'giveUp' });
  assert.strictEqual(s.phase, 'play', 'the last one going, behind, plays on');
  move(s, 't0', 'f', 1, 0); move(s, 't1', 'f', 1, 0);
  assert.strictEqual(s.phase, 'play', 'level is not ahead');
  move(s, 't2', 'f', 1, 0);
  assert.deepStrictEqual([s.phase, s.winners], ['gameOver', [0]], 'and wins on passing the best of those who stopped');
  s = lay({ players: 3 }, aces);
  move(s, 't0', 'f', 1, 1); move(s, 't1', 'f', 1, 2);
  s.boards[1].homeAt = 9000; s.boards[2].homeAt = 4000;
  for (const i of [1, 2, 0]) S.act(s, i, { type: 'giveUp' });
  assert.deepStrictEqual([s.phase, s.winners], ['gameOver', [2]], 'level on cards home, whoever got there first wins');
  s = lay({ players: 3 }, aces);
  move(s, 't0', 'f', 1, 1); move(s, 't1', 'f', 1, 2);
  s.boards[1].homeAt = s.boards[2].homeAt = 4000;
  for (const i of [1, 2, 0]) S.act(s, i, { type: 'giveUp' });
  assert.deepStrictEqual(s.winners, [1, 2], 'and level on that too, the race is shared');
  s = lay({ players: 2 }, aces);
  move(s, 't0', 'f', 1, 0);
  const reached = (s.boards[0].homeAt = 1234);
  S.act(s, 0, { type: 'undo' });
  assert(s.boards[0].homeAt !== reached || S.homeCount(s.boards[0]) === 0, 'a card taken back off a foundation resets when the count was reached');
  s = lay({ players: 2 }, aces);
  S.act(s, 0, { type: 'giveUp' });
  assert.strictEqual(s.phase, 'play'); // the other has nothing home yet either
  S.act(s, 1, { type: 'giveUp' });
  assert.deepStrictEqual([s.phase, s.winners], ['gameOver', []], 'nobody wins with no cards home');

  // Races between computer players, moving in no particular order.
  let races = 0, solved = 0;
  for (let k = 0; k < Math.max(30, GAMES); k++) {
    const n = 2 + (k % 3), rnd = C.seeded(900 + k);
    s = S.create({ players: n, draw: k % 2 ? 3 : 1 }, ['Ann', 'Bob', 'Cy', 'Di'].slice(0, n), C.seeded(7000 + k));
    for (let i = 0; s.phase !== 'gameOver'; i++) {
      assert(i < 100000, 'the race did not finish');
      const p = S.pending(s);
      assert(p.length, 'somebody is always still going');
      const seat = p[Math.floor(rnd() * p.length)];
      S.act(s, seat, S.bot(s, seat));
    }
    whole(s);
    const homes = s.boards.map(S.homeCount), winner = s.boards.findIndex((x) => x.out === 'won');
    if (winner >= 0) { assert.deepStrictEqual(s.winners, [winner]); solved++; }
    else {
      const stopped = s.boards.map((x, i) => (x.out ? homes[i] : -1));
      for (const w of s.winners) assert(homes[w] >= Math.max(...stopped), 'nobody who stopped has more cards home than a winner');
      assert(s.boards.filter((x) => !x.out).length <= 1, 'at most the winner was still going');
    }
    assert.strictEqual(S.pending(s).length, 0);
    races++;
  }
  console.log('solitaire ok  building down in alternating colours, Kings to empty columns, the foundations, the stock, taking moves back, finishing');
  console.log(`solitaire ok  the computer's game, draw one: ${tally[1]}; draw three: ${tally[3]}`);
  console.log(`solitaire ok  races: the same deal for all, first home wins, else most cards home (level, whoever got there first) once it is settled; ${races} raced by the computer, ${solved} solved`);

  // No more moves: on unless turned off, always on for the daily deal; said only once the stock has
  // been gone through with nothing moved; never while there is a way on (searched for, every card
  // move and turn of the stock, until a card goes home or one is turned over); and the last move
  // can be taken back, turning the stock back with it.
  {
    assert.strictEqual(S.normalise({}).stuck, true);
    assert.strictEqual(S.normalise({ stuck: false }).stuck, false);
    assert.strictEqual(S.normalise({ daily: true, stuck: false }).stuck, true, 'always on for the daily deal');
    const progress = (b) => S.homeCount(b) * 100 - b.tab.reduce((t, c) => t + c.down.length, 0);
    const movesOf = (x) => {
      const b = x.boards[0], out = [{ type: 'draw' }];
      for (const f of ['waste', ...b.tab.map((_, c) => 't' + c), ...S.SUITS.map((su) => 'f' + su)]) {
        const most = f[0] === 't' ? b.tab[Number(f[1])].up.length : 1;
        for (let k = 1; k <= most; k++) for (const t of ['f', ...b.tab.map((_, c) => 't' + c)]) if (S.canMove(b, f, t, k)) out.push({ type: 'move', from: f, to: t, count: k });
      }
      return out;
    };
    // true: a way on found; false: none; null: too many to look through.
    const wayOn = (x0, limit) => {
      const p0 = progress(x0.boards[0]), seen = new Set(), todo = [x0];
      for (let looked = 0; todo.length; looked++) {
        if (looked >= limit) return null;
        const x = todo.pop();
        for (const m of movesOf(x)) {
          const y = JSON.parse(JSON.stringify(x)); y.boards[0].undo = []; y.log = [];
          try { S.act(y, 0, m); } catch (e) { continue; }
          const b = y.boards[0];
          if (progress(b) > p0) return true;
          const key = JSON.stringify([b.tab, b.found, b.stock, b.waste, b.passes]);
          if (!seen.has(key)) { seen.add(key); todo.push(y); }
        }
      }
      return false;
    };
    let said = 0, searched = 0, quiet = 0;
    for (let g = 0; g < 120; g++) {
      const off = g % 10 === 9;
      const s = S.create({ draw: g % 2 ? 3 : 1, passes: [0, 0, 3, 1][g % 4], stuck: !off }, ['A'], C.seeded(500 + g));
      for (let k = 0; k < 3000 && s.phase === 'play'; k++) {
        const v = S.view(s, 0), b = s.boards[0];
        if (off) { assert(!v.stuck); if (S.stuck(s, b) && b.idle > 60) { quiet++; break; } }
        else if (v.stuck) {
          said++;
          const canDraw = b.stock.length || (b.waste.length && !(s.opts.passes && b.passes >= s.opts.passes));
          assert(!canDraw || b.idle >= Math.ceil((b.stock.length + b.waste.length) / s.opts.draw) + 1, 'only once the stock has been gone through');
          const m = S.bot(s, 0, () => 0.5);
          assert(m.type === 'draw' || m.type === 'giveUp', 'the computer has nothing to play either');
          const found = wayOn(JSON.parse(JSON.stringify(s)), 4000);
          assert.notStrictEqual(found, true, 'no way on when it says there is none');
          if (found === false) searched++;
          if (v.canUndoMove) {
            S.act(s, 0, { type: 'undo', back: 'move' });
            assert(!S.view(s, 0).stuck, 'not said again straight away');
            assert.strictEqual(b.idle, 0, 'a new line of play: not called stuck again until the stock is gone through');
          }
          break;
        }
        S.act(s, 0, S.bot(s, 0));
      }
    }
    assert(said > 20 && searched > 5, `no more moves said ${said} times (${searched} searched to the end)`);
    // Taking back the last move turns the stock back as it was before that move, and the move with it.
    {
      const s = S.create({ draw: 1 }, ['A'], C.seeded(3)), b = s.boards[0];
      assert.throws(() => S.act(s, 0, { type: 'undo', back: 'move' }), /no move to take back/i);
      let moved = null;
      for (let k = 0; k < 200 && !moved; k++) { const m = S.bot(s, 0, () => 0.5); if (m.type === 'move') moved = JSON.stringify([b.tab, b.found, b.stock, b.waste]); S.act(s, 0, m); }
      const before = JSON.stringify([b.tab, b.found, b.stock, b.waste]);
      for (let k = 0; k < 5 && b.stock.length; k++) S.act(s, 0, { type: 'draw' });
      S.act(s, 0, { type: 'undo', back: 'move' });
      assert.strictEqual(JSON.stringify([b.tab, b.found, b.stock, b.waste]), moved, 'back to just before the last card moved');
      assert.notStrictEqual(before, moved);
    }
    // Empty Columns: Any Card (a setting). Any card or run may fill an empty column; the computer and
    // the No More Moves check follow it. Kings only by default, always for the daily deal, and on a
    // board saved before.
    {
      assert.deepStrictEqual([S.normalise({}).empty, S.normalise({ empty: 'any' }).empty, S.normalise({ empty: 'any', daily: true }).empty], ['king', 'any', 'king']);
      let st = lay({ empty: 'any' }, [[[], []], [['AS'], ['5H']]]);
      assert(st.boards.every((x) => x.anyCard) && S.canMove(st.boards[0], 't1', 't0', 1), 'any card to an empty column');
      assert.deepStrictEqual(S.targets(st.boards[0], 't1', 1), ['t0', 't2', 't3', 't4', 't5', 't6']);
      assert(!S.stuck(st, st.boards[0]), 'a way on: the 5♥ to the empty column turns a card over');
      assert.deepStrictEqual(S.bot(st, 0, () => 0).type, 'move', 'and the computer takes it');
      const kings = lay({}, [[[], []], [['AS'], ['5H']]]);
      assert(!S.canMove(kings.boards[0], 't1', 't0', 1) && S.stuck(kings, kings.boards[0]), 'Kings only: no way on');
      delete st.boards[0].anyCard;
      assert(!S.canMove(st.boards[0], 't1', 't0', 1), 'a board saved before: Kings only');
      { // Kings only, found in play: the 4♦ brought down, the lone 2♠ onto it, a King into the emptied column: a way on through a card brought down from the foundations
        const b = { anyCard: false, passes: 3, found: { S: [], H: ['AH', '2H', '3H'], D: ['AD', '2D', '3D', '4D'], C: ['AC', '2C'] },
          stock: ['JC', '5H', '4C', 'TS', 'KC', 'TH'], waste: ['JS', '9S', '8S', '7C', '3S', 'JH'],
          tab: [{ down: [], up: ['KH', 'QC', 'JD', 'TC', '9D', '8C', '7D', '6S', '5D', '4S'] }, { down: ['TD'], up: ['9C', '8H', '7S', '6H', '5C'] }, { down: [], up: ['KS'] },
            { down: ['6C'], up: ['6D', '5S'] }, { down: [], up: ['2S'] }, { down: ['9H', '8D', 'QH'], up: ['7H'] }, { down: ['QS', '3C', '4H', 'AS', 'QD'], up: ['KD'] }] };
        assert(!S.stuck({ opts: { draw: 1, passes: 3, stuck: true } }, b), 'a way on through a card brought down from the foundations');
      }
      // The UI asks the same question of the table as it sees it (no face-down cards, the flag from the rules).
      const seen = (x) => { const v = S.view(x, 0); return { tab: v.tab.map((c) => ({ down: Array(c.down).fill(null), up: c.up })), found: { S: [], H: [], D: [], C: [] }, waste: v.waste, stock: [], anyCard: v.opts.empty === 'any' }; };
      st = lay({ empty: 'any' }, [[[], []], [['AS'], ['5H']]]);
      assert.deepStrictEqual(S.targets(seen(st), 't1', 1)[0], 't0', 'drawn on the page as the rules play it');
      let anySaid = 0, anyWon = 0, anySearched = 0;
      for (let g = 0; g < 60; g++) {
        // (The computer's choices seeded too: left to chance it solved none of the 60 now and then.)
        const x = S.create({ draw: g % 2 ? 3 : 1, passes: [0, 3, 1][g % 3], empty: 'any' }, ['A'], C.seeded(900 + g)), chance = C.seeded(1900 + g);
        for (let k = 0; k < 3000 && x.phase === 'play'; k++) {
          const v = S.view(x, 0);
          if (v.stuck) {
            anySaid++;
            const found = wayOn(JSON.parse(JSON.stringify(x)), 4000);
            assert.notStrictEqual(found, true, 'any card: no way on when it says there is none');
            if (found === false) anySearched++;
            break;
          }
          S.act(x, 0, S.bot(x, 0, chance));
          whole(x);
        }
        if (x.boards[0].out === 'won') anyWon++;
      }
      assert(anySaid > 5 && anyWon > 0, `any card in an empty column: ${anyWon} solved, no more moves said ${anySaid} times`);
      console.log(`solitaire ok  empty columns: any card where the table allows it (${anyWon} of 60 solved by the computer, no more moves said ${anySaid} times, ${anySearched} searched to the end), Kings only otherwise`);
    }
    // Scoring (a setting, playing alone): Standard Points, Vegas, Vegas with a running total. Time by
    // default, and always for a race and the daily deal.
    {
      assert.deepStrictEqual([S.normalise({}).scoring, S.normalise({ scoring: 'vegas' }).scoring, S.normalise({ scoring: 'vegas', players: 2 }).scoring, S.normalise({ scoring: 'standard', daily: true }).scoring], ['time', 'vegas', 'time', 'time']);
      const st = lay({ scoring: 'standard', players: 1 }, [[['2C'], ['AC']], [[], ['2H']], [[], ['3S']]], { waste: ['KD', 'AH'], stock: [] });
      const bd = st.boards[0], pts = () => S.view(st, 0).score.total;
      assert.deepStrictEqual(S.view(st, 0).score, { kind: 'standard', points: 0, total: 0 });
      move(st, 'waste', 'f'); assert.strictEqual(pts(), 10, 'waste to a foundation: 10');
      move(st, 't0', 'f'); assert.strictEqual(pts(), 25, 'a column to a foundation, 10, and the card turned over, 5');
      move(st, 't1', 'f'); assert.strictEqual(pts(), 35);
      move(st, 'fH', 't2'); assert.strictEqual(pts(), 20, 'back down from a foundation: 15 off');
      S.act(st, 0, { type: 'undo' }); assert.strictEqual(pts(), 35, 'taken back, the points with it');
      S.act(st, 0, { type: 'draw' }); assert.strictEqual(pts(), 0, 'the waste turned over in Draw One: 100 off, never below 0');
      S.act(st, 0, { type: 'undo' }); assert.strictEqual(pts(), 35, 'and back');
      bd.out = 'won'; bd.ms = 60500;
      assert.deepStrictEqual(S.score(st, bd, bd.ms), { kind: 'standard', points: 35, bonus: 11666, penalty: 12, total: 35 + 11666 - 12 }, 'at the end: 700,000 over the seconds, 2 off for every 10');
      bd.ms = 25000;
      assert.strictEqual(S.score(st, bd, bd.ms).bonus, 0, 'no bonus under 30 seconds');
      bd.out = 'gaveUp'; bd.ms = 600000;
      assert.strictEqual(S.score(st, bd, bd.ms).total, 0, 'never below 0');
      const three = lay({ scoring: 'standard', draw: 3 }, [[[], ['9S']]], { waste: ['2C'], stock: [], points: 50 });
      S.act(three, 0, { type: 'draw' });
      assert.strictEqual(three.boards[0].points, 50, 'no charge for turning the waste over in Draw Three');
      // Vegas: 52 to deal, 5 back for each card home.
      const vg = lay({ scoring: 'vegas' }, [[[], ['AC']], [[], ['2C']], [[], ['AH']]]);
      assert.strictEqual(S.view(vg, 0).score.total, -52);
      move(vg, 't0', 'f'); move(vg, 't1', 'f'); move(vg, 't2', 'f');
      assert.deepStrictEqual(S.view(vg, 0).score, { kind: 'vegas', total: -37, home: 3 });
      assert.strictEqual(S.view(lay({ scoring: 'running' }, []), 0).score.kind, 'running');
      assert.strictEqual(S.view(lay({}, []), 0).score, null, 'by time: no score');
      assert.strictEqual(S.view(lay({ scoring: 'vegas', players: 2 }, []), 0).score, null, 'a race: no score');
      // A board saved before points were kept: none to start from, nothing to put back on an undo.
      const old = lay({ scoring: 'standard' }, [[[], ['AC']]]);
      delete old.boards[0].points;
      old.boards[0].undo = [['m', 't0', 'fC', 1, 0]];
      old.boards[0].tab[0].up = []; old.boards[0].found.C = ['AC'];
      S.act(old, 0, { type: 'undo' });
      assert.strictEqual(S.view(old, 0).score.total, 0);
      // Whole games: the points never go below 0, and Vegas always counts the cards home.
      for (let g = 0; g < 20; g++) {
        const x = S.create({ scoring: ['standard', 'vegas', 'running'][g % 3], draw: g % 2 ? 3 : 1, empty: g % 4 === 3 ? 'any' : 'king' }, ['A'], C.seeded(700 + g));
        for (let k = 0; k < 3000 && x.phase === 'play'; k++) {
          S.act(x, 0, S.bot(x, 0));
          const sc = S.view(x, 0).score;
          assert(sc.kind === 'standard' ? sc.total >= 0 && x.boards[0].points >= 0 : sc.total === 5 * S.homeCount(x.boards[0]) - 52);
        }
      }
      console.log('solitaire ok  scoring: standard points (each move, taken back with an undo, the time at the end), Vegas, Vegas with a running total; time for races and the daily deal');
    }
    console.log(`solitaire ok  no more moves: said ${said} times, never with a way on (${searched} searched to the end), only once through the stock, the last move taken back; off when turned off, always on for the daily deal`);
  }

  // The daily deal: the same for everyone on the day, new each day, and one that can be solved.
  {
    const lay = (x) => JSON.stringify([x.boards[0].tab, x.boards[0].stock]);
    const a = S.create({ daily: true, players: 3, draw: 3, passes: 1 }, ['A', 'B', 'C'], C.seeded(1));
    const b = S.create({ daily: true }, ['B'], C.seeded(2));
    assert.deepStrictEqual([a.n, a.opts.players, a.opts.draw, a.opts.passes, a.day], [1, 1, 1, 0, S.today()], 'one player, turning one, as often as they like');
    assert.strictEqual(lay(a), lay(b), 'two people are dealt the same cards');
    assert.notStrictEqual(a.deal, b.deal, 'though each game is still its own');
    assert.strictEqual(S.view(a, 0).day, S.today());
    assert.strictEqual(S.create({ daily: 'yes' }, ['A'], C.seeded(1)).day, null, 'only a plain true asks for it');
    assert.strictEqual(S.view(S.create({}, ['A'], C.seeded(1)), 0).day, null);
    assert.notStrictEqual(lay(S.create({}, ['C'], C.seeded(1))), lay(a), 'an ordinary deal is not the daily one');
    assert.deepStrictEqual(S.shared({ daily: true, players: 1 }), { daily: true, players: 1 }, 'the day\'s deal keeps its table of one');
    assert.strictEqual(S.shared({ players: 1 }).players, 2);
    // The day is the date where the player is: the page says what it is there, and is believed as
    // far as it could be true (clocks run from 12 hours behind Greenwich to 14 ahead).
    {
      const late = Date.UTC(2026, 11, 6, 23, 30), early = Date.UTC(2026, 11, 6, 9, 0);
      assert.strictEqual(C.dayFor(undefined, late), '2026-12-06', 'with nothing said, the date in Greenwich');
      assert.strictEqual(C.dayFor('2026-12-07', late), '2026-12-07', 'half past eleven at night in Greenwich is already tomorrow in Sydney');
      assert.strictEqual(C.dayFor('2026-12-05', late), '2026-12-06', 'and by then nowhere is still on yesterday');
      assert.strictEqual(C.dayFor('2026-12-08', late), '2026-12-06', 'nor on the day after tomorrow');
      assert.strictEqual(C.dayFor('2026-12-05', early), '2026-12-05', 'nine in the morning in Greenwich is still yesterday in Hawaii');
      assert.strictEqual(C.dayFor('2026-12-07', early), '2026-12-06', 'and nowhere is on tomorrow yet');
      for (const odd of ['rubbish', '2026-12-6', '2026-12-06T00:00', 20261206, null, {}]) assert.strictEqual(C.dayFor(odd, late), '2026-12-06', 'a date that is not one: ' + odd);
      const at = (hours) => new Date(Date.now() + hours * 3600000).toISOString().slice(0, 10);
      const other = at(14) !== at(0) ? at(14) : at(-12); // a date that is today somewhere, but not in Greenwich
      const there = S.create({ daily: true, day: other }, ['A']), here = S.create({ daily: true }, ['A']);
      assert.deepStrictEqual([there.day, here.day], [other, S.today()]);
      assert.notStrictEqual(lay(there), lay(here), 'the deal of the day where the player is');
      assert.strictEqual(lay(S.create({ daily: true, day: other }, ['B'])), lay(there), 'the same for everyone on that date');
      assert.strictEqual(S.create({ daily: true, day: '2020-01-01' }, ['A']).day, S.today(), 'a day that is today nowhere is not dealt');
      assert.deepStrictEqual([S.create({ day: other }, ['A']).day, S.create({ day: other }, ['A']).opts.day], [null, undefined], 'a date means nothing to an ordinary deal');
      const scatter = pickup.create({ players: 1, daily: true, day: other }, ['A']);
      assert.deepStrictEqual([scatter.day, pickup.create({ players: 1, daily: true, day: 'x' }, ['A']).day, pickup.create({ players: 1, day: other }, ['A']).day], [other, pickup.today(), null], 'and the same for the scatter');
    }
    // Every day's deal is a whole pack, differs from the last, and comes out: the computer gets
    // it out within a few goes, playing by the rules like anyone else.
    const RealDate = Date;
    const on = (day, f) => {
      global.Date = class extends RealDate { constructor(...args) { if (args.length) super(...args); else super(day + 'T12:00:00Z'); } static now() { return RealDate.parse(day + 'T12:00:00Z'); } };
      try { return f(); } finally { global.Date = RealDate; }
    };
    const out = (day) => {
      const deck = S.dailyDeck(day);
      assert.deepStrictEqual(deck.slice().sort(), C.deck().sort(), 'all 52 cards, once each');
      assert.deepStrictEqual(S.dailyDeck(day), deck, 'the same however often it is asked for');
      for (let go = 1; go <= 400; go++) {
        const x = on(day, () => S.create({ daily: true }, ['A']));
        assert.strictEqual(x.day, day);
        const chance = C.seeded(go);
        S.advance(x); for (let guard = 0; guard < 3000 && x.phase === 'play'; guard++) S.act(x, 0, S.bot(x, 0, chance));
        if (x.boards[0].out === 'won') return { deck, go };
      }
      assert.fail(`the deal for ${day} did not come out`);
    };
    const days = ['2026-12-06', '2026-12-07', '2026-12-31', '2027-01-01', '2027-02-28', '2028-02-29'].map(out);
    assert.strictEqual(new Set(days.map((d) => d.deck.join(''))).size, days.length, 'a different deal each day');
    // The computer's game is the same game twice when its choices are made from the same seed.
    const line = (seed) => { const x = S.create({ daily: true }, ['A']), chance = C.seeded(seed), moves = []; S.advance(x); for (let guard = 0; guard < 3000 && x.phase === 'play'; guard++) { const m = S.bot(x, 0, chance); moves.push(m); S.act(x, 0, m); } return JSON.stringify(moves); };
    assert.strictEqual(line(7), line(7));
    // The days' games are pinned. They are made from the date by this code, so a change to the
    // shuffle, the numbers drawn from a date, the computer's Solitaire or the way a scatter is
    // laid out would quietly give people different cards on the same day, part-way through it,
    // and make a previous day played again a different game from the one on its board. If this
    // fails, the change has altered the daily games: put it right, or (knowing every day's game
    // changes, past ones too) work the marks out again.
    {
      const mark = (x) => require('crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
      const deals = { '2026-12-06': '12ae5776132cf493', '2026-12-07': 'b0bb43579df9ee71', '2026-12-25': '5c260ebdbd8eeec7', '2027-01-01': 'f74028713a470ac7', '2027-06-15': '6499ede4d2830b3d', '2028-02-29': 'c60047b3ead85f27' };
      for (const day of Object.keys(deals)) assert.strictEqual(mark(S.dailyDeck(day)), deals[day], `the Daily Solitaire for ${day} is no longer the deal it was`);
      assert.strictEqual(S.dailyDeck('2026-12-06').slice(0, 8).join(' '), '5H KS 5C 8D QD 4S JH AD');
      // A scatter is where each card lies, to the thousandth (finer than that is the arithmetic of the machine).
      const laid = (day) => pickup.create({ players: 1, daily: true, day }, ['A']).cards.map((c) => [c.card, c.i, Math.round(c.x * 1000), Math.round(c.y * 1000), Math.round(c.r * 1000)]);
      const scatters = { '2026-12-05': 'c2345b47c6f63e87', '2026-12-06': 'a4558dde23913d86' };
      for (const day of Object.keys(scatters)) assert.strictEqual(mark(laid(day)), scatters[day], `the Daily Scatter for ${day} is no longer laid out as it was`);
    }
    console.log('daily    ok  pinned: known days still give the deal and the scatter they always did');
    console.log(`solitaire ok  daily deal: the same for everyone, new each day, always one that comes out (the computer needed ${days.map((d) => d.go).join(', ')} goes)`);
  }
}

// ---------- freecell ----------
{
  const F = freecell;
  const cardsOf = (b) => [].concat(b.cells.filter(Boolean), ...F.SUITS.map((x) => b.found[x]), ...b.tab);
  const whole = (s) => { for (const b of s.boards) { const all = cardsOf(b); assert.strictEqual(all.length, 52); assert.strictEqual(new Set(all).size, 52); } };
  const shape = (b) => JSON.stringify([b.tab, b.cells, b.found]);

  // Microsoft's deals, card for card, as Windows deals them and as they are published.
  const rows = (n) => { const b = F.board(F.msDeck(n), 4), out = []; for (let r = 0; r < 7; r++) out.push(b.tab.map((c) => c[r]).filter(Boolean).join(' ')); return out; };
  assert.deepStrictEqual(rows(1), ['JD 2D 9H JC 5D 7H 7C 5H', 'KD KC 9S 5S AD QC KH 3H', '2S KS 9D QD JS AS AH 3C', '4C 5C TS QH 4H AC 4D 7S', '3S TD 4S TH 8H 2C JH 7D', '6D 8S 8D QS 6C 3D 8C TC', '6S 9C 2H 6H']);
  assert.deepStrictEqual(rows(617), ['7D AD 5C 3S 5S 8C 2D AH', 'TD 7S QD AC 6D 8H AS KH', 'TH QC 3H 9D 6S 8D 3D TC', 'KD 5H 9S 3C 8S 7H 4D JS', '4C QS 9C 9H 7C 6H 2C 2S', '4S TS 2H 5D JC 6C JH QH', 'JD KS KC 4H']);
  for (const n of [1, 11982, 32000]) assert.deepStrictEqual(F.msDeck(n).slice().sort(), C.deck().sort(), 'every deal is the whole pack');
  let s = F.create({ number: 617 }, ['Ann']), b = s.boards[0];
  assert.deepStrictEqual([s.number, b.tab[0].slice(0, 2), b.cells, s.t0, F.view(s, 0).number], [617, ['7D', 'TD'], [null, null, null, null], null, 617], 'a deal asked for by its number; alone, the clock waits for the first move');
  for (const bad of [0, 32001, 1.5, 'x', -3]) assert.strictEqual(F.normalise({ number: bad }).number, undefined, 'no such deal: ' + bad);
  assert.strictEqual(F.normalise({ number: '11982' }).number, 11982);
  for (let k = 0; k < 2000; k++) assert.notStrictEqual(F.create({}, ['A'], C.seeded(k)).number, F.UNSOLVABLE[0], 'a deal at random is one that can be won');
  assert.deepStrictEqual([F.normalise({ cells: 2 }).cells, F.normalise({ cells: 5 }).cells, F.create({ cells: 3 }, ['A'], C.seeded(1)).boards[0].cells.length], [2, 4, 3]);
  const daily = F.normalise({ daily: true, players: 3, cells: 2, auto: false, stuck: false, number: 5 });
  assert.deepStrictEqual([daily.players, daily.cells, daily.auto, daily.stuck, daily.number], [1, 4, true, true, undefined], 'the day\'s deal is played alone, with four free cells');

  // A position laid out by hand, for every player at the table (safe cards played by hand unless asked).
  const lay = (opts, tab, extra) => {
    const st = F.create(Object.assign({ auto: false }, opts), ['Ann', 'Bob', 'Cy', 'Di'], C.seeded(1));
    for (const x of st.boards) {
      x.tab = tab.map((c) => c.slice());
      while (x.tab.length < 8) x.tab.push([]);
      x.found = { S: [], H: [], D: [], C: [] };
      Object.assign(x, JSON.parse(JSON.stringify(extra || {})));
    }
    return st;
  };
  const move = (st, from, to, count, seat) => F.act(st, seat || 0, { type: 'move', from, to, count: count || 1 });
  // Building down in alternating colours; runs as far as the free cells and empty columns allow.
  s = lay({ cells: 2 }, [['KC', 'QH', 'JC', 'TD', '9S'], ['KS'], ['QD'], ['2H'], ['6S', '3H'], ['4H'], ['5H'], ['9C']]); b = s.boards[0];
  assert.throws(() => move(s, 't7', 't0'), /cannot go there/i, 'black does not go on black');
  assert.throws(() => move(s, 't6', 't1'), /cannot go there/i, 'nor anything but the rank below');
  assert.strictEqual(F.capacity(b, false), 3, '(free cells + 1), doubled for each empty column');
  assert.throws(() => move(s, 't0', 't1', 4), /Not enough free cells/i, 'four cards need more room than two free cells');
  assert.throws(() => move(s, 't0', 't1', 5), /cannot go there/i);
  move(s, 't0', 't2', 3);
  assert.deepStrictEqual([b.tab[0], b.tab[2]], [['KC', 'QH'], ['QD', 'JC', 'TD', '9S']]);
  assert.throws(() => move(s, 't2', 't1', 3), /cannot go there/i, 'a run moves only where its top card fits');
  move(s, 't3', 'c0'); move(s, 'c0', 'c1');
  assert.deepStrictEqual([b.cells, b.tab[3], F.capacity(b, false), F.capacity(b, true)], [[null, '2H'], [], 4, 2], 'an empty column doubles it, but not for cards going into it');
  move(s, 't4', 'c0');
  assert(!F.targets(b, 't5', 1).some((t) => t[0] === 'c'), 'a full free cell takes nothing');
  assert.throws(() => move(s, 't2', 't3', 2), /Not enough free cells/i, 'no free cell: one card at a time into an empty column');
  move(s, 't2', 't3', 1);
  assert.deepStrictEqual([F.targets(b, 'c1', 1), F.sendTo(b, 'c1', 1)], [[], []], 'a card with nowhere to go goes nowhere');
  // The foundations: Ace up, one suit each; nothing comes back off.
  s = lay({}, [['AS'], ['2S'], ['AH'], ['3H'], ['KD']]); b = s.boards[0];
  assert.throws(() => move(s, 't1', 'f'), /cannot go there/i, 'a foundation starts with its Ace');
  move(s, 't0', 'f'); move(s, 't1', 'f'); move(s, 't2', 'f');
  assert.throws(() => move(s, 't3', 'f'), /cannot go there/i, 'and goes up one rank at a time');
  assert.deepStrictEqual(F.view(s, 0).found.map((f) => [f.suit, f.n, f.top]), [['S', 2, '2S'], ['H', 1, 'AH'], ['D', 0, null], ['C', 0, null]]);
  assert.throws(() => move(s, 'fS', 't4'), /No such pile/i, 'cards never come back off the foundations');
  // Where a tap sends a card: home, else the one column that takes it, else a free cell (a run: an empty column).
  s = lay({}, [['8H'], ['9S'], ['9C'], ['KD', '7C'], ['AD'], ['QS', 'JH', 'TC'], ['5S'], ['6D']]); b = s.boards[0];
  assert.deepStrictEqual([F.sendTo(b, 't4', 1), F.sendTo(b, 't3', 1), F.sendTo(b, 't0', 1).length, F.sendTo(b, 't6', 1)], [['f'], ['t0'], 6, ['t7']], 'home; the one column; a choice of two columns (with the cells lit too)');
  move(s, 't4', 'f'); // t4 empty now
  assert.deepStrictEqual([F.sendTo(b, 't5', 1), F.sendTo(b, 't5', 2)], [['c0'], ['t4']], 'a card with nowhere to build goes to a free cell, a run to the empty column');
  // Safe cards go home by themselves where the table says so: an Ace, a 2, or a card whose two of the
  // other colour a rank below are home. Taking the move back brings them all back.
  s = lay({ auto: true }, [['5D', 'AS'], ['2S'], ['3H', 'AH'], ['2H'], ['AC'], ['2C'], ['AD', '9S'], ['2D', '3S']]); b = s.boards[0];
  const before = shape(b);
  move(s, 't6', 'c0');
  assert.deepStrictEqual(F.SUITS.map((x) => b.found[x].length), [2, 3, 1, 2], 'the Aces and 2s, and the 3 of hearts (both black 2s home), but not the 3 of spades (only one red 2)');
  assert.deepStrictEqual([b.tab[7], b.tab[0], b.tab[2], b.tab[6]], [['2D', '3S'], ['5D'], [], []]);
  assert.strictEqual(b.moves, 1, 'what goes home by itself is not a move of the player\'s');
  F.act(s, 0, { type: 'undo' });
  assert.strictEqual(shape(b), before, 'taking the move back takes back what went home with it');
  assert.throws(() => F.act(s, 0, { type: 'undo' }), /nothing to take back/i);
  s = lay({}, [['5D', 'AS'], ['2S']]); move(s, 't0', 'c0');
  assert.deepStrictEqual(s.boards[0].found.S, [], 'by hand, nothing goes by itself');
  // Every column in order: the rest plays itself out.
  const down13 = (suit) => 'KQJT98765432A'.split('').map((r) => r + suit);
  const solvable = [down13('S').slice(0, 12), down13('H'), down13('D'), down13('C')];
  s = lay({}, solvable, { cells: ['AS', null, null, null] }); b = s.boards[0];
  assert(F.canFinish(b) && F.view(s, 0).canFinish);
  F.act(s, 0, { type: 'finish' });
  assert.deepStrictEqual([s.phase, b.out, s.winners, F.homeCount(b), F.view(s, 0).won], ['gameOver', 'won', [0], 52, true]);
  s = lay({}, [['2S', 'AS', '3S']]);
  assert(!F.canFinish(s.boards[0]));
  assert.throws(() => F.act(s, 0, { type: 'finish' }), /in the way/i);

  // Any run of moves can be taken back to the deal, safe cards gone home and all.
  for (let k = 0; k < 20; k++) {
    s = F.create({ auto: k % 2 === 0, cells: [4, 3, 2][k % 3] }, ['Ann'], C.seeded(300 + k)); b = s.boards[0];
    const start = shape(b), rnd = C.seeded(k);
    let made = 0;
    for (let i = 0; i < 150 && s.phase === 'play'; i++) {
      const options = [];
      for (const from of b.tab.map((_, c) => 't' + c).concat(b.cells.map((_, c) => 'c' + c))) {
        const col = /^t/.test(from) ? b.tab[Number(from[1])] : null;
        for (let count = 1; count <= (col ? F.runLength(col) : 1); count++) for (const to of F.targets(b, from, count)) options.push({ type: 'move', from, to, count });
      }
      if (!options.length) break;
      F.act(s, 0, options[Math.floor(rnd() * options.length)]); made++;
      whole(s);
    }
    if (s.phase === 'play') {
      for (let i = 0; i < made; i++) F.act(s, 0, { type: 'undo' });
      assert.strictEqual(shape(b), start);
    }
  }

  // No More Moves is said only when it is so. Checked here by a search of its own, through the
  // real rules a card at a time, for any card that could still go home.
  const anyHome = (b0) => {
    b0.undo = [];
    const seen = new Set([shape(b0)]), todo = [b0];
    for (let n = 0; todo.length; n++) {
      if (n > 40000) return null; // too many to look through
      const x = todo.pop();
      for (const from of x.tab.map((_, c) => 't' + c).concat(x.cells.map((_, c) => 'c' + c))) {
        const t = F.targets(x, from, 1);
        if (t.includes('f')) return true;
        for (const to of t) {
          const y = JSON.parse(JSON.stringify(x)), st = { opts: { auto: false, stuck: false }, boards: [y], phase: 'play', n: 1, names: ['A'], log: [], t0: 1 };
          F.act(st, 0, { type: 'move', from, to, count: 1 });
          const k = shape(y);
          if (!seen.has(k)) { seen.add(k); todo.push(y); }
        }
      }
    }
    return false;
  };
  let said = 0, checked = 0;
  for (let k = 0; k < 40 && said < 12; k++) {
    s = F.create({ cells: 2 + (k % 2), auto: false }, ['Ann'], C.seeded(700 + k)); b = s.boards[0];
    const rnd = C.seeded(k);
    for (let i = 0; i < 300 && s.phase === 'play'; i++) {
      if (F.view(s, 0).stuck) {
        said++;
        const way = anyHome(JSON.parse(JSON.stringify(b)));
        assert.notStrictEqual(way, true, 'no more moves said, with a card that could still go home');
        if (way === false) checked++;
        break;
      }
      const options = [];
      for (const from of b.tab.map((_, c) => 't' + c).concat(b.cells.map((_, c) => 'c' + c))) for (const to of F.targets(b, from, 1)) if (to !== 'f' || rnd() < 0.3) options.push({ type: 'move', from, to, count: 1 });
      if (!options.length) break;
      F.act(s, 0, options[Math.floor(rnd() * options.length)]);
    }
  }
  assert(said > 0, 'no more moves is said sometimes');
  s = lay({ stuck: false }, [['2S', 'KH'], ['2C', 'KD'], ['3S', 'QH'], ['3C', 'QD'], ['4S', 'JH'], ['4C', 'JD'], ['5S', '8H'], ['5C', '8D']], { cells: ['9S', '9H', '9D', '9C'] });
  assert(F.stuck(s.boards[0]) && !F.view(s, 0).stuck, 'off when turned off');

  // The computer: a way through for nearly every deal, played out by the rules.
  for (const auto of [true, false]) {
    s = F.create({ number: 1, auto }, ['Ann']);
    const way = F.solve(s.boards[0], { auto, budget: 15000, tries: 3 });
    assert(way && way.length, 'deal 1 has a way through');
    for (const m of way) F.act(s, 0, m);
    if (s.phase === 'play') F.act(s, 0, { type: 'finish' });
    assert.strictEqual(s.boards[0].out, 'won', `the way through deal 1 gets every card home (safe cards ${auto ? 'by themselves' : 'by hand'})`);
  }
  // A hint is the next move of such a way, for one playing alone (even with an Ace as dealt still on show).
  s = F.create({ number: 12136 }, ['Ann']); b = s.boards[0];
  F.act(s, 0, { type: 'hint' });
  assert(b.hint && !b.hint.none && F.canMove(b, b.hint.from, b.hint.to, b.hint.count) && b.hints === 1, 'a hint is a move that can be made');
  move(s, b.hint.from, b.hint.to, b.hint.count);
  assert.deepStrictEqual([b.hint, F.view(s, 0).hints], [null, 1], 'the hint goes once a move is made; the count stays');
  s = F.create({ number: 11982 }, ['Ann']);
  F.act(s, 0, { type: 'hint' });
  assert.deepStrictEqual(s.boards[0].hint, { none: true }, 'deal 11982 has no way through');
  assert.throws(() => F.act(F.create({ players: 2 }, ['A', 'B'], C.seeded(1)), 0, { type: 'hint' }), /no hints in a race/i);

  let fcWins = 0, fcGames = 0;
  for (let k = 0; k < Math.max(20, GAMES / 2); k++) {
    s = F.create({ auto: k % 4 !== 3, cells: k % 7 === 6 ? 3 : 4 }, ['Ann'], C.seeded(4000 + k));
    run(F, s, whole);
    assert.deepStrictEqual(s.winners, s.boards[0].out === 'won' ? [0] : []);
    fcGames++; if (s.boards[0].out === 'won') fcWins++;
  }
  assert(fcWins >= fcGames * 0.85, `the computer gets nearly every deal out: ${fcWins} of ${fcGames}`);

  // ----- a race: the same deal for everyone, each on a board of their own -----
  assert.deepStrictEqual([F.seats({ players: 3 }), F.seats({ players: 9 }), F.seats({}), F.shared({ players: 1 }).players, F.shared({ daily: true, players: 1 }).players], [3, 4, 1, 2, 1]);
  s = F.create({ players: 3 }, ['Ann', 'Bob', 'Cy'], C.seeded(11));
  assert.strictEqual(new Set(s.boards.map(shape)).size, 1, 'everyone is dealt the same cards');
  assert(s.t0 > 0 && s.boards[0].tab !== s.boards[1].tab, 'a race is timed from the deal, and each has their own cards');
  let v = F.view(s, 1);
  assert(!JSON.stringify(v.race).match(/[2-9TJQKA][SHDC]"/) && v.race.length === 3, 'everyone sees how far each player has got, and none of their cards');
  assert.strictEqual(F.view(s, -1).tab, null, 'somebody watching sees no cards');
  s = lay({ players: 3 }, solvable, { cells: ['AS', null, null, null] });
  move(s, 'c0', 'f', 1, 1);
  F.act(s, 2, { type: 'finish' });
  assert.deepStrictEqual([s.phase, s.winners, s.boards.map((x) => x.out)], ['gameOver', [2], [null, null, 'won']], 'the first to get every card home wins');
  const aces = [['AS'], ['AH'], ['2S'], ['KD', '9C']];
  s = lay({ players: 3 }, aces);
  move(s, 't0', 'f', 1, 0);
  F.act(s, 1, { type: 'giveUp' });
  assert.deepStrictEqual([s.phase, F.pending(s)], ['play', [0, 2]], 'one stopping leaves the others racing');
  F.act(s, 2, { type: 'giveUp' });
  assert.deepStrictEqual([s.phase, s.winners], ['gameOver', [0]], 'the last one going, already ahead, has won');
  s = lay({ players: 2 }, aces);
  move(s, 't0', 'f', 1, 0); move(s, 't0', 'f', 1, 1);
  s.boards[0].homeAt = 5000; s.boards[1].homeAt = 3000;
  F.act(s, 0, { type: 'giveUp' }); F.act(s, 1, { type: 'giveUp' });
  assert.deepStrictEqual(s.winners, [1], 'level on cards home, whoever got there first');
  s = lay({ players: 2 }, aces);
  F.act(s, 0, { type: 'giveUp' }); F.act(s, 1, { type: 'giveUp' });
  assert.deepStrictEqual([s.winners, s.log[s.log.length - 1]], [[], 'Nobody Got a Card Home']);
  let fcRaces = 0, fcSolved = 0;
  for (let k = 0; k < Math.max(8, GAMES / 6); k++) {
    const n = 2 + (k % 3), rnd = C.seeded(900 + k);
    s = F.create({ players: n }, names(n), C.seeded(8000 + k));
    for (let i = 0; s.phase !== 'gameOver'; i++) {
      assert(i < 20000, 'the race did not finish');
      const p = F.pending(s), seat = p[Math.floor(rnd() * p.length)];
      F.act(s, seat, F.bot(s, seat));
    }
    whole(s);
    if (s.boards.some((x) => x.out === 'won')) fcSolved++;
    fcRaces++;
  }

  // The daily deal: the same for everyone on the day, new each day, and one with a way through.
  {
    const lay1 = (x) => JSON.stringify(x.boards[0].tab);
    const a = F.create({ daily: true, players: 3 }, ['A', 'B', 'C'], C.seeded(1)), c = F.create({ daily: true }, ['B'], C.seeded(2));
    assert.deepStrictEqual([a.n, a.day, a.number, F.view(a, 0).number], [1, F.today(), null, null], 'played alone, and no deal number to give it away');
    assert.strictEqual(lay1(a), lay1(c), 'two people are dealt the same cards');
    const days = ['2026-12-08', '2026-12-09', '2027-01-01', '2028-02-29'];
    const decks = days.map((d) => F.dailyDeck(d));
    for (const deck of decks) {
      assert.deepStrictEqual(deck.slice().sort(), C.deck().sort(), 'all 52 cards, once each');
      assert(F.solve(F.board(deck, 4), { budget: 15000, tries: 3 }), 'with a way through');
    }
    assert.strictEqual(new Set(decks.map((d) => d.join(''))).size, days.length, 'a different deal each day');
    // Pinned, as the Daily Solitaire is: a change that alters these gives people different cards on
    // the same day and makes a past day's board a different game.
    const mark = (x) => require('crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
    const deals = { '2026-12-08': '7295083f81d5da12', '2026-12-25': '4228bb9b90427b8c', '2027-06-15': 'b4171a795719020d', '2028-02-29': '3015ea8fb327a59e' };
    for (const day of Object.keys(deals)) assert.strictEqual(mark(F.dailyDeck(day)), deals[day], `the Daily FreeCell for ${day} is no longer the deal it was`);
  }
  console.log('freecell ok  Microsoft\'s deals by number, alternating colours, supermoves as far as the free cells and empty columns allow, the foundations, safe cards home, taking moves back, finishing');
  console.log(`freecell ok  no more moves: said ${said} times, never with a card that could still go home (${checked} searched to the end); off when turned off`);
  console.log(`freecell ok  the computer's game: ${fcWins} of ${fcGames} solved; hints; ${fcRaces} races, ${fcSolved} solved; the daily deal, always with a way through, pinned`);
}

// ---------- spider ----------
{
  const S = spider;
  const cardsOf = (b) => [].concat(b.stock, ...b.off.map((x) => 'A23456789TJQK'.split('').map((r) => r + x)), ...b.tab.map((c) => c.down.concat(c.up)));
  const whole = (s) => { for (const b of s.boards) { const all = cardsOf(b).sort(); assert.deepStrictEqual(all, S.deck(s.opts.suits).sort()); } };
  const shape = (b) => JSON.stringify([b.tab, b.stock, b.off]);

  for (const [suits, each] of [[1, { S: 104 }], [2, { S: 52, H: 52 }], [4, { S: 26, H: 26, D: 26, C: 26 }]]) {
    const d = S.deck(suits), count = {};
    for (const c of d) count[c[1]] = (count[c[1]] || 0) + 1;
    assert.deepStrictEqual([d.length, count, new Set(d).size], [104, each, 13 * suits], `two packs, ${suits} suit${suits > 1 ? 's' : ''}`);
  }
  let s = S.create({}, ['Ann'], C.seeded(3)), b = s.boards[0];
  whole(s);
  assert.deepStrictEqual([b.tab.map((c) => [c.down.length, c.up.length]), b.stock.length, s.opts.suits, s.t0], [[[5, 1], [5, 1], [5, 1], [5, 1], [4, 1], [4, 1], [4, 1], [4, 1], [4, 1], [4, 1]], 50, 1, null], 'six cards to each of the first four columns, five to the rest, the last face up; 50 to deal');
  assert.deepStrictEqual(S.view(s, 0).tab.map((c) => c.down), [5, 5, 5, 5, 4, 4, 4, 4, 4, 4], 'face-down cards are only counted');
  assert.deepStrictEqual([S.normalise({ suits: 3 }).suits, S.normalise({ daily: true, suits: 4 }).suits, S.normalise({ players: 2, scoring: 'points' }).scoring, S.normalise({ daily: true, scoring: 'points' }).scoring], [1, 1, 'time', 'time'], 'the daily deal is one suit; a race and the daily deal are against the clock');

  const lay = (opts, tab, extra) => {
    const st = S.create(opts || {}, ['Ann', 'Bob', 'Cy', 'Di'], C.seeded(1));
    for (const x of st.boards) {
      x.tab = tab.map(([down, up]) => ({ down: down.slice(), up: up.slice() }));
      while (x.tab.length < 10) x.tab.push({ down: [], up: ['KC'] });
      x.stock = []; x.off = [];
      Object.assign(x, JSON.parse(JSON.stringify(extra || {})));
    }
    return st;
  };
  const move = (st, from, to, count, seat) => S.act(st, seat || 0, { type: 'move', from, to, count: count || 1 });
  s = lay({ suits: 2 }, [[[], ['9H']], [[], ['8S']], [['5H'], ['7H', '6H']], [[], ['TS']], [[], []]]); b = s.boards[0];
  move(s, 't1', 't0');
  assert.deepStrictEqual(b.tab[0].up, ['9H', '8S'], 'a card goes on the rank above, in any suit');
  move(s, 't2', 't0', 2);
  assert.deepStrictEqual([b.tab[0].up, b.tab[2].up, b.tab[2].down], [['9H', '8S', '7H', '6H'], ['5H'], []], 'a run in one suit moves together; the card left on top is turned over');
  assert.throws(() => move(s, 't0', 't3', 3), /run in one suit/i, 'cards of two suits do not move together');
  assert.throws(() => move(s, 't2', 't3'), /cannot go there/i);
  move(s, 't2', 't4');
  assert.deepStrictEqual([b.tab[4].up, b.tab[2].up], [['5H'], []], 'any card fills an empty column');
  assert.deepStrictEqual([S.sendTo(b, 't4', 1), S.sendTo(b, 't0', 2)], [['t0'], ['t1', 't2']], 'a tap: the same suit first, then any suit, then an empty column (two: a choice)');
  // Dealing: a card onto every column, but not while one is empty.
  s = lay({}, [[[], ['9S', '8S']], [[], []]], { stock: S.deck(1).slice(0, 20) }); b = s.boards[0];
  assert(!S.canDeal(b) && !S.view(s, 0).canDeal);
  assert.throws(() => S.act(s, 0, { type: 'deal' }), /Fill every empty column/i);
  move(s, 't0', 't1');
  S.act(s, 0, { type: 'deal' });
  assert.deepStrictEqual([b.stock.length, b.tab.map((c) => c.up.length)], [10, Array(10).fill(2)], 'a card onto every column, once the empty one is filled');
  s = lay({}, [[[], ['9S']], [[], ['8S']], [[], []]].concat(Array(7).fill([[], []])), { stock: S.deck(1).slice(0, 10) });
  assert(S.canDeal(s.boards[0]), 'with fewer cards on the columns than columns, it deals regardless');
  // A run King to Ace in one suit goes off; the points, if kept.
  const k2 = 'KQJT98765432'.split('').map((r) => r + 'S');
  s = lay({ scoring: 'points' }, [[[], k2], [['4H'], ['AS']]]); b = s.boards[0];
  const before = shape(b);
  assert.deepStrictEqual(S.view(s, 0).score, { kind: 'points', total: 500 });
  move(s, 't1', 't0');
  assert.deepStrictEqual([b.off, b.tab[0].up, b.tab[1].up, b.tab[1].down, b.points, S.view(s, 0).home], [['S'], [], ['4H'], [], 599, 1], 'the run goes off and the card beneath is turned; a point off for the move, 100 for the run');
  S.act(s, 0, { type: 'undo' });
  assert.deepStrictEqual([shape(b), b.points], [before, 499], 'taken back, run and all; the move\'s point is not given back');
  assert.strictEqual(S.view(S.create({}, ['A'], C.seeded(1)), 0).score, null, 'by time unless points are asked for');
  // Eight runs off: won.
  s = lay({}, [[[], k2], [[], ['AS']]], { off: ['S', 'S', 'S', 'S', 'S', 'S', 'S'] }); b = s.boards[0];
  for (let c = 2; c < 10; c++) b.tab[c] = { down: [], up: [] };
  move(s, 't1', 't0');
  assert.deepStrictEqual([s.phase, b.out, s.winners, S.view(s, 0).won], ['gameOver', 'won', [0], true]);

  // Any run of moves and deals can be taken back to the deal.
  for (let k = 0; k < 16; k++) {
    s = S.create({ suits: [1, 2, 4][k % 3] }, ['Ann'], C.seeded(200 + k)); b = s.boards[0];
    const start = shape(b), rnd = C.seeded(k);
    let made = 0;
    for (let i = 0; i < 200 && s.phase === 'play'; i++) {
      const options = S.canDeal(b) && rnd() < 0.1 ? [{ type: 'deal' }] : [];
      for (let c = 0; c < 10; c++) for (let count = 1; count <= S.runLength(b.tab[c]); count++) for (const to of S.targets(b, 't' + c, count)) options.push({ type: 'move', from: 't' + c, to, count });
      if (!options.length && S.canDeal(b)) options.push({ type: 'deal' });
      if (!options.length) break;
      S.act(s, 0, options[Math.floor(rnd() * options.length)]); made++;
      whole(s);
    }
    if (s.phase === 'play') {
      for (let i = 0; i < made; i++) S.act(s, 0, { type: 'undo' });
      assert.strictEqual(shape(b), start);
    }
  }

  // No More Moves: said only once the stock is dealt and nothing would ever turn a card or take a
  // run off. Checked by a search of its own through the real rules.
  const anyWay = (b0) => {
    b0.undo = [];
    const seen = new Set([shape(b0)]), todo = [b0];
    for (let n = 0; todo.length; n++) {
      if (n > 40000) return null;
      const x = todo.pop();
      for (let c = 0; c < 10; c++) for (let count = 1; count <= S.runLength(x.tab[c]); count++) for (const to of S.targets(x, 't' + c, count)) {
        const y = JSON.parse(JSON.stringify(x)), st = { opts: { stuck: false, scoring: 'time' }, boards: [y], phase: 'play', n: 1, names: ['A'], log: [], t0: 1 };
        S.act(st, 0, { type: 'move', from: 't' + c, to, count });
        if (y.off.length > x.off.length || y.tab.some((col, i) => col.down.length < x.tab[i].down.length)) return true;
        const k = shape(y);
        if (!seen.has(k)) { seen.add(k); todo.push(y); }
      }
    }
    return false;
  };
  let said = 0, checked = 0;
  for (let k = 0; k < 40 && said < 10; k++) {
    s = S.create({ suits: 4 }, ['Ann'], C.seeded(600 + k)); b = s.boards[0];
    const rnd = C.seeded(k);
    for (let i = 0; i < 400 && s.phase === 'play'; i++) {
      if (S.view(s, 0).stuck) {
        said++;
        assert.strictEqual(b.stock.length, 0, 'never with cards still to deal');
        const way = anyWay(JSON.parse(JSON.stringify(b)));
        assert.notStrictEqual(way, true, 'no more moves said, with a card that could still be turned or a run taken off');
        if (way === false) checked++;
        break;
      }
      const options = [];
      for (let c = 0; c < 10; c++) for (const to of S.targets(b, 't' + c, 1)) options.push({ type: 'move', from: 't' + c, to, count: 1 });
      if (S.canDeal(b) && (rnd() < 0.15 || !options.length)) { S.act(s, 0, { type: 'deal' }); continue; }
      if (!options.length) break;
      S.act(s, 0, options[Math.floor(rnd() * options.length)]);
    }
  }
  assert(said > 0, 'no more moves is said sometimes');

  // The computer, one suit: most deals out, by the rules. Two suits: by the rules.
  const tally = {};
  for (const suits of [1, 2]) {
    let wins = 0, off = 0;
    const deals = suits === 1 ? Math.max(12, GAMES / 3) : 4;
    for (let k = 0; k < deals; k++) {
      s = S.create({ suits }, ['Ann'], C.seeded(6000 + k));
      const chance = C.seeded(k); // its choices seeded too, so the tally is the same every run
      for (let guard = 0; guard < 3000 && s.phase === 'play'; guard++) { S.act(s, 0, S.bot(s, 0, chance)); whole(s); }
      assert.strictEqual(s.phase, 'gameOver');
      assert.deepStrictEqual(s.winners, s.boards[0].out === 'won' ? [0] : []);
      if (s.boards[0].out === 'won') wins++;
      off += S.runsOff(s.boards[0]);
    }
    if (suits === 1) assert(wins >= deals * 0.5, `the computer gets most one-suit deals out: ${wins} of ${deals}`);
    tally[suits] = `${wins} of ${deals} solved, ${(off / deals).toFixed(1)} runs off on average`;
  }

  // ----- a race -----
  s = S.create({ players: 3, suits: 2 }, ['Ann', 'Bob', 'Cy'], C.seeded(12));
  assert.strictEqual(new Set(s.boards.map(shape)).size, 1, 'everyone is dealt the same cards');
  assert(s.t0 > 0 && s.boards[0].stock !== s.boards[1].stock);
  S.act(s, 1, { type: 'deal' });
  assert.deepStrictEqual(s.boards.map((x) => x.stock.length), [50, 40, 50], 'a deal touches only the dealer\'s cards');
  assert(!JSON.stringify(S.view(s, 0).race).match(/[2-9TJQKA][SHDC]"/) && S.view(s, -1).tab === null, 'the others\' progress, and none of their cards');
  s = lay({ players: 2 }, [[[], k2], [[], ['AS']]]);
  move(s, 't1', 't0', 1, 1);
  S.act(s, 0, { type: 'giveUp' });
  assert.deepStrictEqual([s.phase, s.winners, s.log[s.log.length - 1]], ['gameOver', [1], 'Bob Won the Race With 1 of 8 Runs Off'], 'the last one going, already ahead, has won');
  s = lay({ players: 2 }, [[[], k2], [[], ['AS']]]);
  S.act(s, 0, { type: 'giveUp' }); S.act(s, 1, { type: 'giveUp' });
  assert.deepStrictEqual([s.winners, s.log[s.log.length - 1]], [[], 'Nobody Got a Run Off']);
  let races = 0;
  for (let k = 0; k < 4; k++) {
    const n = 2 + (k % 2), rnd = C.seeded(950 + k);
    s = S.create({ players: n, suits: 1 }, names(n), C.seeded(9000 + k));
    for (let i = 0; s.phase !== 'gameOver'; i++) {
      assert(i < 50000, 'the race did not finish');
      const p = S.pending(s), seat = p[Math.floor(rnd() * p.length)];
      S.act(s, seat, S.bot(s, seat));
    }
    whole(s);
    races++;
  }

  // The daily deal: one suit, the same for everyone, new each day, and one the computer gets out.
  {
    const a = S.create({ daily: true, players: 2, suits: 4 }, ['A', 'B'], C.seeded(1)), c = S.create({ daily: true }, ['B'], C.seeded(2));
    assert.deepStrictEqual([a.n, a.opts.suits, a.day], [1, 1, S.today()]);
    assert.strictEqual(shape(a.boards[0]), shape(c.boards[0]), 'two people are dealt the same cards');
    const days = ['2026-12-08', '2026-12-09', '2027-01-01'];
    const goes = days.map((day) => {
      const deck = S.dailyDeck(day);
      assert.deepStrictEqual(deck.slice().sort(), S.deck(1).sort());
      for (let go = 1; go <= 12; go++) {
        const x = S.create({ daily: true, day }, ['A']);
        x.boards[0] = S.board(deck);
        const chance = C.seeded(go);
        S.advance(x); for (let guard = 0; guard < 3000 && x.phase === 'play'; guard++) S.act(x, 0, S.bot(x, 0, chance));
        if (x.boards[0].out === 'won') return go;
      }
      assert.fail(`the Daily Spider for ${day} did not come out`);
    });
    assert.strictEqual(new Set(days.map((d) => S.dailyDeck(d).join(''))).size, days.length, 'a different deal each day');
    const mark = (x) => require('crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
    const deals = { '2026-12-08': 'ed38567a098ffa09', '2026-12-25': '948dd87c47640a30', '2027-06-15': 'd916af82e0218efe', '2028-02-29': '5842e8167a6b9dab' };
    for (const day of Object.keys(deals)) assert.strictEqual(mark(S.dailyDeck(day)), deals[day], `the Daily Spider for ${day} is no longer the deal it was`);
    console.log(`spider   ok  daily deal: one suit, the same for everyone, new each day, always one that comes out (the computer needed ${goes.join(', ')} goes), pinned`);
  }
  console.log('spider   ok  two packs in ten columns, building down in any suit, runs of one suit moving together, empty columns, dealing only with none empty, runs off, points, taking moves back');
  console.log(`spider   ok  no more moves: said ${said} times, never with a way on (${checked} searched to the end), never with cards to deal`);
  console.log(`spider   ok  the computer's game, one suit: ${tally[1]}; two suits: ${tally[2]}; ${races} races`);
}

// Poker without a shared board (engine/stud.js): Five-Card Draw, Seven-Card Stud and Razz.
{
  const stud = require('../engine/stud.js'), T = stud.table;
  const low = (str) => stud.lowBest(str.split(' '));
  // Razz hands: aces low, straights and flushes ignored, compared from the top card down.
  assert.strictEqual(stud.describeLow(low('5D 4C 3H 2S AD')), 'Wheel, 5-4-3-2-A');
  assert(poker.cmp(low('5H 4H 3H 2H AH'), low('6D 4C 3H 2S AD')) < 0, 'razz: a flush wheel is still the best low');
  assert(poker.cmp(low('8S 5D 4C 3H 2S'), low('8D 6C 3H 2D AS')) < 0, 'razz: 8-5-4-3-2 beats 8-6-3-2-A');
  assert(poker.cmp(low('KS QD JC 9H 8S'), low('2S 2D 3C 4H 5S')) < 0, 'razz: any hand without a pair beats a pair');
  assert.strictEqual(stud.describeLow(low('AS AD 2C 2H 3S KD QD')), 'King Low, K-Q-3-2-A', 'razz: the best five of seven');
  assert.strictEqual(stud.describeLow(low('4S 4D 4C 2H 2S AD AH')), 'Two Pair, Twos and Aces', 'razz: two pair beats three of a kind');
  assert.strictEqual(stud.describeLow(low('7C 5D 4H 2S AC 7D 9S')), 'Seven Low, 7-5-4-2-A');

  // The computer's draw: stand pat on a straight, one to two pair or a four-flush, three to a pair,
  // four keeping an ace where that is allowed.
  const dc = (cards, o) => stud.drawChoice(stud.normalise(Object.assign({ style: 'draw' }, o)), cards.split(' ')).sort().join(' ');
  assert.strictEqual(dc('9S 8D 7C 6H 5S'), '', 'stands pat on a straight');
  assert.strictEqual(dc('JS JD 4C 4H AS'), 'AS', 'two pair draws one');
  assert.strictEqual(dc('KH 9H 6H 2H QS'), 'QS', 'four to a flush draws one');
  assert.strictEqual(dc('TS TD 8C 4H 2S'), '2S 4H 8C', 'a pair draws three');
  assert.strictEqual(dc('AS QD 8C 5H 2S'), '2S 5H 8C QD', 'four, keeping an ace');
  assert.strictEqual(dc('AS QD 8C 5H 2S', { drawMax: 3 }), '2S 5H 8C', 'three where four is not allowed');
  assert.deepStrictEqual([stud.drawLimit({ drawMax: 'ace' }, ['AS']), stud.drawLimit({ drawMax: 'ace' }, ['KS']), stud.drawLimit({ drawMax: 3 }, ['AS']), stud.drawLimit({ drawMax: 5 }, [])], [4, 3, 3, 5]);

  // The rules as a table gets them; an old Hold'em game (or any other) is poker.js's, move for move.
  const d = stud.normalise({ style: 'draw' });
  assert.deepStrictEqual([d.bet, d.forced, d.drawMax, stud.normalise({ style: 'stud', bet: 'no' }).bet], ['fixed', 'blinds', 'ace', 'fixed'], 'fixed-limit and blinds unless chosen; Stud always fixed-limit');
  assert.deepStrictEqual([T.boardless({ style: 'razz' }), T.boardless({ style: 'holdem' }), T.boardless({}), T.seats({ style: 'stud' }), T.seats({ style: 'omaha6' })], [true, false, false, 8, 7]);
  for (const opts of [{ style: 'holdem' }, { style: 'omaha', rebuy: 'buy', hands: 30 }]) {
    const a = poker.create(Object.assign({ chips: 500, sb: 25 }, opts), names(4), C.seeded(5)), b = T.create(Object.assign({ chips: 500, sb: 25 }, opts), names(4), C.seeded(5));
    run(poker, a); run(T, b);
    assert.deepStrictEqual(b.log, a.log, `the table plays ${opts.style} exactly as poker.js does`);
  }

  // Whole games of each, every setting mixed: chips always add up, every card is in one place, the
  // turn is on a live player, and nobody's view shows another player's cards dealt down.
  const upOf = (p) => p.cards.filter((c, k) => p.up[k]);
  let games = 0, hands = 0, bringChecks = 0, firstChecks = 0, shared = 0, pairBets = 0, reshuffles = 0, leaks = 0;
  for (let g = 0; g < Math.max(30, GAMES); g++) {
    const style = stud.STYLES[g % 3], n = 2 + (g % 7);
    // (stakes stay level only where buying back in ends the game after 30 hands: two computer players
    // at a small ante with deep stacks can go on for ever)
    const opts = { style, chips: 600, sb: [5, 10, 25][g % 3], blindsUp: g % 5 === 4 ? 0 : 8, bet: ['fixed', 'pot', 'no'][Math.floor(g / 3) % 3], forced: g % 2 ? 'ante' : 'blinds', drawMax: [3, 'ace', 5][Math.floor(g / 9) % 3], rebuy: g % 5 === 4 ? 'buy' : 'out', hands: 30 };
    const s = T.create(opts, names(n), C.seeded(3000 + g));
    let bought = 0, lastHand = 0, street = null;
    run(T, s, (st) => {
      if (st.handNo !== lastHand) { lastHand = st.handNo; bought = st.rebuys.reduce((a, b) => a + b, 0); }
      const total = st.players.reduce((t, p) => t + p.chips, 0) + (st.result ? 0 : st.players.reduce((t, p) => t + p.total, 0));
      assert.strictEqual(total, (n + bought) * 600, `${style}: chips are conserved`);
      const held = st.players.filter((p) => !p.folded); // (a player just knocked out still holds the hand they lost)
      const all = held.flatMap((p) => p.cards).concat(st.deck, st.muck, st.board);
      if (st.phase !== 'gameOver') assert.strictEqual(new Set(all).size, 52, `${style}: every card in one place`);
      assert.strictEqual(all.length, 52);
      if (st.turn != null && st.phase !== 'draw') assert(!st.players[st.turn].folded && !st.players[st.turn].allIn, 'turn is on a live player');
      // Stud and Razz: the bring-in is the lowest card showing (in Razz the highest), suits breaking a tie.
      if (st.phase === 'third' && st.bringing) {
        const key = (i) => { const c = upOf(st.players[i])[0]; return (style === 'razz' ? (c[0] === 'A' ? 1 : C.rv(c)) : C.rv(c)) * 4 + 'CDHS'.indexOf(c[1]); };
        const seats = st.players.map((p, i) => i).filter((i) => !st.players[i].out);
        let want = seats.reduce((a, b) => ((style === 'razz' ? key(b) > key(a) : key(b) < key(a)) ? b : a));
        if (st.players[want].allIn) want = poker.nextSeat(st, want, poker.canAct); // (all-in from the ante: the next who can bet brings it in)
        assert.strictEqual(st.bringSeat, want, `${style}: the right player brings it in`); bringChecks++;
      }
      // From fourth street: the best hand showing (the lowest in Razz) acts first, unless all-in.
      if (st.phase !== street && ['fourth', 'fifth', 'sixth', 'seventh'].includes(st.phase) && st.turn != null && !st.players.some((p) => p.acted)) {
        const seats = st.players.map((p, i) => i).filter((i) => !st.players[i].out && !st.players[i].folded);
        const val = (i) => (style === 'razz' ? stud.lowRank(upOf(st.players[i])) : poker.evaluate(upOf(st.players[i])));
        const better = (a, b) => (style === 'razz' ? poker.cmp(val(b), val(a)) : poker.cmp(val(a), val(b)));
        const top = seats.filter((i) => seats.every((j) => better(i, j) >= 0));
        if (top.length === 1 && !st.players[top[0]].allIn) { assert.strictEqual(st.turn, top[0], `${style}: the best hand showing acts first on ${st.phase}`); firstChecks++; }
        if (st.phase === 'fourth' && style === 'stud' && seats.some((i) => { const u = upOf(st.players[i]); return u[0][0] === u[1][0]; })) { assert(st.openPair, 'an open pair on fourth street'); assert(stud.limits(st, st.turn).sizes, 'the small bet or the big'); pairBets++; }
        if (st.phase === 'fourth' && style === 'razz') assert(!st.openPair, 'Razz has no big bet for a pair');
      }
      street = st.phase;
      if (st.board.length) shared++;
      if (st.log.some((l) => /Shuffled to Deal From/.test(l))) reshuffles++;
      // What each seat sees.
      if (st.phase !== 'gameOver') for (let i = -1; i < n; i++) {
        const v = JSON.stringify(T.view(st, i)), shown = st.result ? st.result.shown : [];
        st.players.forEach((p, j) => { if (j !== i && !shown.includes(j) && !(p.folded && style === 'draw')) p.cards.forEach((c, k) => { if (!p.up[k] || p.folded) { leaks++; assert(!v.includes(`"${c}"`), `${style}: seat ${i} cannot see ${c}, dealt down to seat ${j}`); } }); });
        assert(!/"deck":\[|"muck"|"dead"|"threw"/.test(v), 'the stock and discards stay hidden');
      }
    });
    games++; hands += s.handNo;
  }
  assert(bringChecks > 50 && firstChecks > 50 && pairBets > 5 && leaks > 1000, `checked enough (${bringChecks}, ${firstChecks}, ${pairBets}, ${leaks})`);

  // Eight players all to seventh street: too few cards, so one is dealt face up for everyone.
  {
    const s = T.create({ style: 'stud', chips: 5000 }, names(8), C.seeded(9));
    while (s.phase !== 'handOver') { if (s.auto) T.advance(s); else { const i = T.pending(s)[0]; T.act(s, i, s.bringing ? { type: 'bring' } : { type: 'call' }); } }
    assert.strictEqual(s.board.length, 1, 'one card shared');
    assert(s.players.every((p) => p.cards.length === 6), 'and six each');
    assert(s.result.showdown && Object.keys(s.result.hands).length === 8);
    // (Each is named with the others, so two hands of one name are told apart by their kickers: see describeAll.)
    const named = poker.describeAll(Object.fromEntries(s.result.shown.map((i) => [i, poker.evaluate(s.players[i].cards.concat(s.board))])));
    for (const i of s.result.shown) assert.strictEqual(s.result.hands[i], named[i], 'the shared card plays in every hand');
    assert(s.result.shown.some((i) => / Kickers?$/.test(s.result.hands[i])), 'and of eight hands some are parted by a kicker');
  }
  // The draw: no more than allowed; with antes, whoever opened bets first after the draw.
  {
    const s = T.create({ style: 'draw', forced: 'ante', drawMax: 3 }, names(3), C.seeded(4));
    const first = T.pending(s)[0];
    assert.strictEqual(first, (s.button + 1) % 3, 'antes: the dealer\'s left speaks first');
    T.act(s, first, { type: 'check' });
    const opener = T.pending(s)[0];
    T.act(s, opener, { type: 'raise', amount: s.small });
    while (s.phase !== 'draw') { if (s.auto) T.advance(s); else T.act(s, T.pending(s)[0], { type: 'call' }); }
    const drawer = T.pending(s)[0];
    assert.throws(() => T.act(s, drawer, { type: 'draw', cards: s.players[drawer].cards.slice(0, 4) }), /at most 3/i);
    while (s.phase === 'draw') T.act(s, T.pending(s)[0], { type: 'draw', cards: [] });
    assert.strictEqual(s.phase, 'after');
    assert.strictEqual(T.pending(s)[0], opener, 'after the draw the opener speaks first');
  }
  // The bring-in: posted (no option to raise when everyone just calls it) or completed; never folded.
  {
    const s = T.create({ style: 'razz' }, names(3), C.seeded(12));
    const b = T.pending(s)[0];
    assert.strictEqual(b, s.bringSeat);
    assert.throws(() => T.act(s, b, { type: 'fold' }), /bring-in/i);
    const L = T.view(s, b).actions;
    assert.deepStrictEqual([L.bringIn, L.minTo, L.maxTo], [s.bringIn, s.small, s.small], 'bring it in, or complete to the small bet');
    T.act(s, b, { type: 'bring' });
    T.act(s, T.pending(s)[0], { type: 'call' });
    T.act(s, T.pending(s)[0], { type: 'call' });
    assert(s.auto && s.turn == null, 'called round: third street is over');
    const t = T.create({ style: 'stud' }, names(3), C.seeded(12));
    const nx = T.pending(t)[0];
    T.act(t, nx, { type: 'bring' });
    const c = T.pending(t)[0], LC = T.view(t, c).actions;
    assert.deepStrictEqual([LC.minTo, LC.maxTo, LC.complete], [t.small, t.small, true], 'the next player may complete');
    T.act(t, c, { type: 'raise', amount: t.small });
    assert.strictEqual(T.view(t, T.pending(t)[0]).actions.minTo, 2 * t.small, 'then raises go up by the small bet');
  }
  // The computer's starting hands: Razz folds three high cards to a completed bet; Stud keeps
  // three of a kind.
  {
    let foldedHigh = 0, keptTrips = 0;
    for (let seed = 1; seed < 400 && (foldedHigh < 3 || keptTrips < 3); seed++) {
      const s = T.create({ style: seed % 2 ? 'razz' : 'stud' }, names(4), C.seeded(seed));
      if (s.bringing) T.act(s, s.bringSeat, { type: 'bring' });
      const i = T.pending(s)[0];
      if (s.currentBet < s.small) T.act(s, i, { type: 'raise', amount: s.small });
      const j = T.pending(s)[0], cards = s.players[j].cards, ranks = cards.map((c) => (c[0] === 'A' ? 1 : C.rv(c)));
      if (s.opts.style === 'razz' && Math.min(...ranks) >= 11) { assert.strictEqual(T.bot(s, j).type, 'fold', 'razz: three high cards fold'); foldedHigh++; }
      if (s.opts.style === 'stud' && cards.every((c) => c[0] === cards[0][0])) { assert.notStrictEqual(T.bot(s, j).type, 'fold', 'stud: trips play'); keptTrips++; }
    }
  }
  // Fixed after review (8 December 2026), as Robert's Rules have them.
  {
    // The next hand with Ann short of chips (`chips` after the hand before), from the first seed where want(s).
    const rig = (n, chips, want) => {
      for (let seed = 1; seed < 400; seed++) {
        const s = T.create({ style: 'stud', chips: 1000, sb: 10 }, names(n), C.seeded(seed));
        s.phase = 'handOver'; s.players.forEach((p) => { p.chips = 1000; }); s.players[0].chips = chips;
        T.next(s);
        if (want(s)) return s;
      }
      throw new Error('no seed');
    };
    // A bring-in all-in for less: the others still come in for the whole bring-in.
    const b = rig(3, 4, (s) => s.bringSeat === 0);
    T.act(b, 0, { type: 'bring' });
    assert.deepStrictEqual([b.currentBet, stud.limits(b, b.turn).toCall], [b.bringIn, b.bringIn], 'a short bring-in: the others come in for the bring-in');
    // A bring-in player all-in from the ante: the next who can bet brings it in.
    const a = rig(3, 2, (s) => s.log[s.log.length - 1].startsWith('Ann Is All-In From the Ante'));
    assert(a.bringing && a.bringSeat !== 0 && a.turn === a.bringSeat, 'the bring-in passes on');
    assert.throws(() => T.act(a, a.turn, { type: 'check' }), /bring-in/i);
    // The open pair: after a small bet, a raise by the small or the big bet; after a big one, by the big bet.
    let pairs = 0;
    const toFourth = (s) => { while (s.phase === 'third' || s.auto) { if (s.auto) { T.advance(s); continue; } T.act(s, s.turn, s.bringing ? { type: 'bring' } : { type: 'call' }); } };
    for (let seed = 1; seed < 3000 && pairs < 2; seed++) {
      const s = T.create({ style: 'stud', chips: 1000, sb: 10 }, names(3), C.seeded(seed));
      toFourth(s);
      if (s.phase !== 'fourth' || !s.openPair || s.players.filter(poker.canAct).length < 3) continue;
      T.act(s, s.turn, { type: 'raise', amount: s.small });
      assert.deepStrictEqual(stud.limits(s, s.turn).sizes, [2 * s.small, s.small + s.big], 'open pair: raise small or big');
      T.act(s, s.turn, { type: 'raise', amount: s.small + s.big });
      const L = stud.limits(s, s.turn);
      assert(!L.sizes && L.minTo === s.small + 2 * s.big, 'then by the big bet');
      pairs++;
      // A stack short of the small bet: one button, not two the same.
      const t = T.create({ style: 'stud', chips: 1000, sb: 10 }, names(3), C.seeded(seed));
      toFourth(t);
      t.players[t.turn].chips = 7;
      assert.deepStrictEqual(stud.limits(t, t.turn).sizes, [7]);
      // The First Bet Sets the Size: a small bet keeps the raises small; a big one makes them big.
      const f = T.create({ style: 'stud', chips: 1000, sb: 10, openPair: 'first' }, names(3), C.seeded(seed));
      toFourth(f);
      assert.deepStrictEqual(stud.limits(f, f.turn).sizes, [f.small, f.big], 'the first bet: small or big');
      T.act(f, f.turn, { type: 'raise', amount: f.small });
      const F = stud.limits(f, f.turn);
      assert(!F.sizes && F.minTo === 2 * f.small && F.maxTo === 2 * f.small, 'after a small bet, raises by the small bet');
      const g = T.create({ style: 'stud', chips: 1000, sb: 10, openPair: 'first' }, names(3), C.seeded(seed));
      toFourth(g);
      T.act(g, g.turn, { type: 'raise', amount: g.big });
      const G = stud.limits(g, g.turn);
      assert(!G.sizes && G.minTo === 2 * g.big, 'after a big bet, raises by the big bet');
      // Small Bets Only: a pair changes nothing.
      const o = T.create({ style: 'stud', chips: 1000, sb: 10, openPair: 'off' }, names(3), C.seeded(seed));
      toFourth(o);
      assert(!o.openPair && !stud.limits(o, o.turn).sizes && stud.limits(o, o.turn).maxTo === o.small, 'small bets only');
    }
    assert.strictEqual(pairs, 2);
    // The odd chip: in Stud to the highest card by suit, in Razz the lowest (not the seat nearest the dealer's left).
    for (const [style, mine, theirs] of [['stud', 'AS KS QD JC 9H 4C 3D', 'AH KH QC JD 9S 4D 3H'], ['razz', 'AC 2S 3H 4D 5C KD QD', 'AH 2H 3S 4C 5D KS QS']]) {
      const s = T.create({ style, chips: 1000, sb: 10 }, names(3), C.seeded(2));
      while (!(s.phase === 'seventh' && s.turn != null)) { if (s.auto) T.advance(s); else T.act(s, s.turn, s.bringing ? { type: 'bring' } : { type: 'call' }); }
      const first = (s.button + 1) % 3, second = (s.button + 2) % 3;
      s.players[second].cards = mine.split(' '); s.players[first].cards = theirs.split(' ');
      const before = s.players.map((p) => p.chips);
      while (s.phase === 'seventh') { if (s.auto) T.advance(s); else T.act(s, s.turn, s.turn === s.button ? { type: 'fold' } : { type: 'check' }); }
      const pot = s.result.pots[0].amount;
      assert(pot % 2 === 1 && s.result.pots[0].winners.length === 2, 'an odd pot split');
      assert.deepStrictEqual([s.players[second].chips - before[second], s.players[first].chips - before[first]], [(pot + 1) / 2, (pot - 1) / 2], `${style}: the odd chip by suit`);
    }
    // The computer bets a strong start: never folds it to a single bet, and raises it more often than not.
    for (const [style, hand, n] of [['stud', 'KS KD 7C', 8], ['draw', 'AS AD 9C 7H 3D', 6], ['draw', 'KS KD 9C 7H 3D', 6]]) {
      const tally = { raise: 0, fold: 0 };
      for (let seed = 1; seed <= 40; seed++) {
        const s = T.create({ style, chips: 1000, sb: 10 }, names(n), C.seeded(seed));
        if (s.bringing) T.act(s, s.turn, { type: 'bring' });
        const seat = s.turn, p = s.players[seat], cards = hand.split(' '), used = new Set(cards);
        for (const q of s.players) if (q !== p) q.cards = q.cards.map((c) => (used.has(c) ? s.deck.pop() : c));
        s.deck = s.deck.filter((c) => !used.has(c));
        p.cards = cards; s.style[seat] = 0;
        const m = T.bot(s, seat).type;
        if (m in tally) tally[m]++;
      }
      assert(tally.fold === 0 && tally.raise > 20, `${style} ${hand}: ${JSON.stringify(tally)}`);
    }
  }
  console.log(`stud     ok  Five-Card Draw, Seven-Card Stud, Razz: ${games} games, ${hands} hands; bring-in (${bringChecks}) and first to act (${firstChecks}) checked, the open pair (${pairBets}), a shared seventh card, the discards reshuffled (${reshuffles} times), no card dealt down seen by another (${leaks} looks); Razz hands; the computer's draws and starting hands; Hold'em through the table unchanged`);
}

// ---------- the patience review (9 December 2026): hints, Finish, cards going home ----------
{
  const S = solitaire, F = freecell, P = spider;
  const sol52 = (b) => [].concat(b.stock, b.waste, ...S.SUITS.map((x) => b.found[x]), ...b.tab.map((c) => c.down.concat(c.up)));
  const lay = (opts, tab, extra) => {
    const st = S.create(opts || {}, ['Ann', 'Bob'].slice(0, (opts && opts.players) || 1), C.seeded(1));
    for (const x of st.boards) {
      x.tab = tab.map(([down, up]) => ({ down: down.slice(), up: up.slice() }));
      while (x.tab.length < 7) x.tab.push({ down: [], up: [] });
      x.found = { S: [], H: [], D: [], C: [] }; x.stock = []; x.waste = [];
      Object.assign(x, JSON.parse(JSON.stringify(extra || {})));
    }
    return st;
  };
  const upTo = (suit, n) => 'A23456789TJQK'.slice(0, n).split('').map((r) => r + suit);

  // Solitaire: Finish as soon as every card on the columns is face up and the rest can be played home.
  const rest = { S: upTo('S', 11), H: upTo('H', 13), D: upTo('D', 13), C: upTo('C', 13) };
  let s = lay({}, [], { found: rest, stock: ['QS', 'KS'] }), b = s.boards[0];
  assert(S.canFinish(b, s) && S.view(s, 0).canFinish && !S.canFinish(b), 'Draw One, no limit: Finish with cards still in the stock (the computer player still plays the stock itself)');
  S.act(s, 0, { type: 'finish' });
  assert.deepStrictEqual([s.phase, b.out, b.moves, S.homeCount(b), b.undo], ['gameOver', 'won', 2, 52, []], 'the stock played out home, a move for each card');
  s = lay({ draw: 3 }, [], { found: rest, stock: ['KS', 'QS'] });
  assert(!S.view(s, 0).canFinish && !S.canFinish(s.boards[0], s), 'Draw Three, the King turned up over the Queen: no Finish, however often round');
  assert.throws(() => S.act(s, 0, { type: 'finish' }), /cards to turn over/i);
  s = lay({}, [[['2H'], ['3S']]], { found: { S: upTo('S', 2), H: upTo('H', 1), D: upTo('D', 13), C: upTo('C', 13) }, stock: ['4S', '5S', '6S', '7S', '8S', '9S', 'TS', 'JS', 'QS', 'KS', '3H', '4H', '5H', '6H', '7H', '8H', '9H', 'TH', 'JH', 'QH', 'KH'] });
  assert(!S.view(s, 0).canFinish, 'not while a card is face down');
  // Round the stock with no limit, the waste turned over as it must be; standard points pay for each turn as by hand.
  s = lay({ scoring: 'standard' }, [], { found: { S: upTo('S', 10), H: upTo('H', 13), D: upTo('D', 13), C: upTo('C', 13) }, stock: ['JS', 'KS', 'QS'], points: 200 }); b = s.boards[0];
  assert(S.canFinish(b, s));
  S.act(s, 0, { type: 'finish' });
  assert.deepStrictEqual([b.out, b.passes > 1, b.points], ['won', true, 200 + 3 * S.POINTS.wasteHome + S.POINTS.recycle * (b.passes - 1)]);

  // Hints: the computer's next move from where the player stands, counted; none in a race.
  for (let k = 0; k < 30; k++) {
    s = S.create({ draw: k % 2 ? 3 : 1 }, ['Ann'], C.seeded(500 + k)); b = s.boards[0];
    for (let i = 0; i < 40 && s.phase === 'play'; i++) S.act(s, 0, S.bot(s, 0, C.seeded(k * 100 + i)));
    if (s.phase !== 'play') continue;
    const before = JSON.stringify([b.tab, b.stock, b.waste, b.found]);
    S.act(s, 0, { type: 'hint' });
    const h = b.hint, v = S.view(s, 0);
    assert.strictEqual(JSON.stringify([b.tab, b.stock, b.waste, b.found]), before, 'a hint moves nothing');
    assert(v.hints === 1 && v.hint && (h.from ? S.canMove(b, h.from, h.to, h.count) : h.draw ? v.canDraw : h.finish ? v.canFinish : h.none), 'a hint is a move that can be made: ' + JSON.stringify(h));
    S.act(s, 0, h.from ? { type: 'move', from: h.from, to: h.to, count: h.count } : { type: 'draw' });
    assert.deepStrictEqual([b.hint, S.view(s, 0).hints], [null, 1], 'it goes once a move is made; the count stays');
  }
  s = lay({}, [], { found: rest, stock: ['QS', 'KS'] });
  S.act(s, 0, { type: 'hint' });
  assert.deepStrictEqual(s.boards[0].hint, { finish: true }, 'where the rest can play itself out, the hint is Finish');
  assert.throws(() => S.act(S.create({ players: 2 }, ['A', 'B'], C.seeded(1)), 0, { type: 'hint' }), /no hints in a race/i);

  // Cards Go Home: by hand unless chosen, always by hand on the day's deal.
  assert.deepStrictEqual([S.normalise({}).auto, S.normalise({ auto: true }).auto, S.normalise({ auto: true, daily: true }).auto, S.normalise({ auto: 'yes' }).auto], [false, true, false, false]);
  assert(S.safe({ found: { S: [], H: [], D: [], C: [] } }, 'AS') && S.safe({ found: { S: [], H: [], D: [], C: [] } }, '2H'), 'an Ace or a 2 is always safe');
  assert(!S.safe({ found: { S: upTo('S', 2), H: [], D: [], C: upTo('C', 1) } }, '3H') && S.safe({ found: { S: upTo('S', 2), H: [], D: [], C: upTo('C', 2) } }, '3H'), 'a 3 of hearts once both black 2s are home');
  // A move that turns up a safe card: it goes home with the move, and comes back with it.
  s = lay({ auto: true, scoring: 'standard' }, [[['AH'], ['KS']], [[], []], [[], ['2H']], [['9C'], ['3S']]], { found: { S: upTo('S', 2), H: [], D: upTo('D', 2), C: upTo('C', 2) } }); b = s.boards[0];
  const shape0 = JSON.stringify([b.tab, b.found, b.points]);
  S.act(s, 0, { type: 'move', from: 't0', to: 't1', count: 1 });
  assert.deepStrictEqual([b.found.H, b.found.S, b.tab[2].up, b.tab[3].up, b.moves], [['AH', '2H'], ['AS', '2S', '3S'], [], ['9C'], 1], 'the Ace turned up, the 2 it frees, and the 3 of spades (both red 2s home) go by themselves: one move');
  assert.strictEqual(S.view(s, 0).canUndoMove, true);
  S.act(s, 0, { type: 'undo' });
  assert.strictEqual(JSON.stringify([b.tab, b.found, b.points]), shape0, 'one Undo takes back the move and all that went home with it, points and all');
  S.act(s, 0, { type: 'move', from: 't0', to: 't1', count: 1 });
  S.act(s, 0, { type: 'undo', back: 'move' });
  assert.strictEqual(JSON.stringify([b.tab, b.found, b.points]), shape0, 'Undo Last Move too');
  s = lay({}, [[['AH'], ['KS']], [[], []]]);
  S.act(s, 0, { type: 'move', from: 't0', to: 't1', count: 1 });
  assert.deepStrictEqual(s.boards[0].found.H, [], 'by hand, nothing goes by itself');
  // A card turned from the stock goes too.
  s = lay({ auto: true }, [], { stock: ['5D', 'AD'] }); b = s.boards[0];
  S.act(s, 0, { type: 'draw' });
  assert.deepStrictEqual([b.found.D, b.waste, b.idle], [['AD'], [], 0]);
  S.act(s, 0, { type: 'undo' });
  assert.deepStrictEqual([b.found.D, b.stock, b.waste], [[], ['5D', 'AD'], []]);
  // At the deal: an Ace dealt face up is home before the first move, which is no move, cannot be taken back and starts no clock.
  let seed = 0;
  while (!S.create({}, ['A'], C.seeded(seed)).boards[0].tab.some((c) => c.up[0][0] === 'A')) seed++;
  s = S.create({ auto: true, scoring: 'standard' }, ['A'], C.seeded(seed)); b = s.boards[0];
  assert(S.homeCount(b) >= 1 && b.moves === 0 && !b.undo.length && b.points === 0 && s.t0 == null && !S.view(s, 0).canUndo, 'an Ace on show at the deal goes home as part of it');
  assert.deepStrictEqual(sol52(b).slice().sort(), C.deck().sort());
  s = S.create({ auto: true, players: 3 }, ['A', 'B', 'C'], C.seeded(seed));
  assert.strictEqual(new Set(s.boards.map((x) => JSON.stringify([x.tab, x.found]))).size, 1, 'a race: the same for everyone');
  for (let k = 0; k < 20; k++) {
    s = S.create({ auto: true, draw: k % 2 ? 3 : 1 }, ['Ann'], C.seeded(900 + k));
    run(S, s, (st) => { const all = sol52(st.boards[0]); assert.strictEqual(new Set(all).size, 52); });
  }

  // FreeCell: with safe cards going home by themselves, an Ace at the foot of a column as dealt goes at once.
  let deal = 1;
  while (!F.board(F.msDeck(deal), 4).tab.some((col) => col[col.length - 1][0] === 'A')) deal++;
  const byHand = F.create({ number: deal, auto: false }, ['A']), byItself = F.create({ number: deal }, ['A']);
  b = byItself.boards[0];
  assert(F.homeCount(byHand.boards[0]) === 0 && F.homeCount(b) >= 1, `deal ${deal}: the Ace showing at the deal is home at once`);
  assert.deepStrictEqual([b.moves, b.undo, byItself.t0, F.view(byItself, 0).canUndo], [0, [], null, false], 'no move, nothing to take back, the clock not started');
  assert.throws(() => F.act(byItself, 0, { type: 'undo' }), /nothing to take back/i);
  const r3 = F.create({ number: deal, players: 3 }, ['A', 'B', 'C']);
  assert.strictEqual(new Set(r3.boards.map((x) => JSON.stringify([x.tab, x.found]))).size, 1, 'a race: the same for everyone');
  // A run that would fit but for its length says how many cards could go.
  s = F.create({ auto: false, cells: 2 }, ['A'], C.seeded(1)); b = s.boards[0];
  b.tab = [['KC', 'QH', 'JC', 'TD', '9S'], ['KS'], ['QD'], ['2H'], ['6S', '3H'], ['4H'], ['5H'], ['9C']];
  b.found = { S: [], H: [], D: [], C: [] };
  assert.deepStrictEqual([F.tooMany(b, 't0', 4), F.tooMany(b, 't0', 3), F.tooMany(b, 't0', 1), F.tooMany(b, 't6', 1)], [3, 0, 0, 0], 'four cards onto the King of spades: three at most with two free cells');

  // Spider: a hint from what the player sees, counted; none in a race.
  for (let k = 0; k < 10; k++) {
    s = P.create({ suits: k % 3 ? 1 : 2 }, ['Ann'], C.seeded(600 + k)); b = s.boards[0];
    for (let i = 0; i < 20 * k && s.phase === 'play'; i++) P.act(s, 0, P.bot(s, 0, C.seeded(k * 50 + i)));
    if (s.phase !== 'play') continue;
    const before = JSON.stringify([b.tab, b.stock]);
    P.act(s, 0, { type: 'hint' });
    const h = b.hint, v = P.view(s, 0);
    assert.strictEqual(JSON.stringify([b.tab, b.stock]), before, 'a hint moves nothing');
    assert(v.hints === 1 && (h.from ? P.canMove(b, h.from, h.to, h.count) : h.deal ? v.canDeal : h.none), 'a hint is a move that can be made: ' + JSON.stringify(h));
    if (h.none) continue;
    P.act(s, 0, h.from ? { type: 'move', from: h.from, to: h.to, count: h.count } : { type: 'deal' });
    assert.deepStrictEqual([b.hint, P.view(s, 0).hints], [null, 1], 'it goes once a move is made; the count stays');
  }
  assert.throws(() => P.act(P.create({ players: 2 }, ['A', 'B'], C.seeded(1)), 0, { type: 'hint' }), /no hints in a race/i);

  // A daily deal played with a hint stays off the day's board, whichever of the three it is.
  const nearly = {
    solitaire: (x) => Object.assign(x, { tab: [{ down: [], up: ['KS', 'QS'] }].concat(Array.from({ length: 6 }, () => ({ down: [], up: [] }))), stock: [], waste: [], found: { S: upTo('S', 11), H: upTo('H', 13), D: upTo('D', 13), C: upTo('C', 13) } }),
    freecell: (x) => Object.assign(x, { tab: [['KS', 'QS']].concat(Array.from({ length: 7 }, () => [])), cells: [null, null, null, null], found: { S: upTo('S', 11), H: upTo('H', 13), D: upTo('D', 13), C: upTo('C', 13) } }),
    spider: (x) => Object.assign(x, { tab: [{ down: [], up: 'KQJT98765432'.split('').map((r) => r + 'S') }, { down: [], up: ['AS'] }].concat(Array.from({ length: 8 }, () => ({ down: [], up: [] }))), stock: [], off: Array(7).fill('S') }),
  };
  const last = { solitaire: { type: 'finish' }, freecell: { type: 'finish' }, spider: { type: 'move', from: 't1', to: 't0', count: 1 } };
  for (const id of ['solitaire', 'freecell', 'spider']) {
    for (const hinted of [false, true]) {
      const got = [];
      const r = new Room({ gameId: id, options: { players: 1, daily: true }, hosted: true, speed: 0.001, timeScale: 0.001, onResult: (x) => got.push(x) });
      r.handle('p1', { type: 'join', name: 'Ann', key: 'k1' });
      r.handle('p1', { type: 'start' });
      r.game.advance(r.state); // Go: the day's deal counts down first
      if (hinted) r.handle('p1', { type: 'game', action: { type: 'hint' } });
      nearly[id](r.state.boards[0]);
      r.state.t0 = Date.now() - 120000; // two minutes' play
      r.handle('p1', { type: 'game', action: last[id] });
      r.close();
      assert(got[0] && got[0].players[0].won, `${id}: solved`);
      assert.strictEqual(!!got[0].daily, !hinted, `${id}: ${hinted ? 'a hint keeps it off the board' : 'without one it counts'}`);
    }
  }
  // While a daily deal counts down its view sends no card face up: each goes face down ('--') in its
  // own place, so the table is drawn the same; at Go the same places hold the cards.
  {
    const faces = (x) => JSON.stringify(x).match(/"[2-9TJQKA][SHDC]"/g) || [];
    const covered = (x) => JSON.parse(JSON.stringify(x).replace(/"[2-9TJQKA][SHDC]"/g, `"${C.DOWN}"`));
    const piles = { solitaire: ['tab', 'waste', 'found', 'stock'], freecell: ['tab', 'cells', 'found'], spider: ['tab', 'off', 'stock'] };
    for (const [id, G] of [['solitaire', solitaire], ['freecell', freecell], ['spider', spider]]) {
      const s = G.create({ daily: true }, ['A']);
      assert.strictEqual(s.phase, 'count');
      const before = G.view(s, 0);
      assert.deepStrictEqual(faces(before), [], `${id}: not a card face up during the count down`);
      assert(JSON.stringify(before.tab).includes(C.DOWN), `${id}: the cards on show are there, face down`);
      G.advance(s);
      const after = G.view(s, 0);
      assert(s.phase === 'play' && faces(after.tab).length >= 7, `${id}: at Go the cards are face up`);
      for (const k of piles[id]) assert.deepStrictEqual(before[k], covered(after[k]), `${id}: ${k} in the same shape before Go as after`);
      const practice = G.create({}, ['A'], C.seeded(1));
      assert(practice.phase === 'play' && faces(G.view(practice, 0).tab).length >= 7, `${id}: a practice game shows its cards at once`);
    }
  }
  console.log('patience ok  hints in Solitaire and Spider; Solitaire\'s Finish with the stock still out, and Cards Go Home; FreeCell\'s Aces home at the deal; how many cards a run may take; no card face up in a daily\'s count down');
}

// ---------- Advanced Rules (8 December 2026): Shed's effects on any ranks, Hearts' own points ----------
// A game saved before them (none of their options) plays card for card as it did: these marks were
// taken from the engines, with the computer's own moves, before Advanced Rules was added, and again
// once the fixes made alongside it were in (Shed: four of a kind with copying 3s, skips that went
// round to the player who made them, and a see-through 8 that changed direction; Hearts: the
// computer and the J♦, and the moon planned on a forced first card), which change some games.
// (10 December 2026: Shed's marks taken again, its log now in the present, "Plays" for "Played"; with
// those words put back, each game's mark was the one it had before.)
{
  const mark = (x) => require('crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
  const playOut = (G, opts, n, seed) => {
    const random = Math.random; Math.random = C.seeded(seed * 3 + 1);
    const s = G.create(opts, Array.from({ length: n }, (_, i) => 'P' + i), C.seeded(seed)), trail = [];
    try {
      for (let g = 0; s.phase !== 'gameOver' && g < 200000; g++) {
        if (s.phase === 'handOver') { trail.push(JSON.stringify(s.scores)); G.next(s); continue; }
        if (s.auto) { G.advance(s); continue; }
        const pend = G.pending(s);
        if (!pend.length) { G.timeUp(s); continue; }
        const seat = pend[g % pend.length], m = G.bot(s, seat);
        if (m == null) { const o = pend.find((i) => i !== seat && G.bot(s, i)); if (o != null) G.act(s, o, G.bot(s, o)); else G.timeUp(s); continue; }
        trail.push(seat + JSON.stringify(m));
        G.act(s, seat, m);
      }
    } finally { Math.random = random; }
    return { s, mark: mark([trail, s.log, s.winners, s.scores || s.out]) };
  };
  // (10 December 2026: Shed's log says ": The Pile Is Burned" with a capital, and a mark takes in the
  // log, so Shed's marks were taken again; with that line as it was they are the old marks, card for card.)
  const SHED = {
    house: [{ style: 'house' }, 4, 'f9e7acd2a7d6fc48 dd1f2e85b0b255fe d3508f42a7dc9c22'],
    standard: [{ style: 'standard' }, 3, '46dfd1b10893972e 89b0b7c471ead5a9 34be79854add86de'],
    mix1: [{ style: 'custom', seven: 'under', eight: 'see', jack: '9', three: 'value', ten: 'notFace' }, 4, '3d786f603989d46c ced8ef42200a25c6 d901d3739bd68de1'],
    mix2: [{ style: 'custom', jokers: 'reverse', jump: 'same', dealt: 4, threeBurn: true }, 5, 'd794ad8acdb99a44 5cfc456a8dcba2b1 77a20712d2dc6b00'],
    mix3: [{ style: 'custom', jokers: 'take', stack: false, challenge: false, first: 'lowest', mustPlay: false }, 6, '7580364885da9bad 6de6e916e6d64c20 1ef262a0d92a4bdf'],
    two: [{ style: 'house', decks: 2 }, 3, '8ebca16b368cc7a3 c9aca42bd4670904 bb1941a2e36c5fa7'],
    saved: [{}, 4, 'f9e7acd2a7d6fc48 dd1f2e85b0b255fe d3508f42a7dc9c22'],
  };
  const HEARTS = {
    american: [{ style: 'american' }, 4, '25e94b46f4042518 2744879b4c6a9f6b'],
    british: [{ style: 'british' }, 4, '4a2e160a42b13d19 fffb5f96f32f9adf'],
    spot: [{ style: 'custom', spot: true, spades: true, target: 500 }, 4, 'dfff74526f9297d3 44c31140038d8d39'],
    // (8 December 2026: the computer no longer throws the J♦ under a winning card, so this game plays differently.)
    extras: [{ style: 'custom', jack: true, ten: true, sun: true, moonScore: 'best', exact: 'half', tie: 'play' }, 4, '2ed2da2392ac7ed8 4afb4a06164cc4af'],
    three: [{ style: 'american', players: 3, passCount: 2 }, 3, '942b6afa40a03eea db62581083382aff'],
    five: [{ style: 'american', players: 5, moonEnds: false, moonScore: 'self' }, 5, '1452f13c4a803942 59dda32d19308db0'],
    queen: [{ style: 'custom', heartsLead: 'queen', spades: true, target: 50 }, 4, '17e8b2deb3b035b1 98054b9c824b6e55'],
    saved: [{}, 4, '25e94b46f4042518 2744879b4c6a9f6b'],
  };
  for (const [k, [o, n, want]] of Object.entries(SHED)) assert.strictEqual([1, 2, 3].map((seed) => playOut(shed, o, n, seed).mark).join(' '), want, `shed: a ${k} game saved before Advanced Rules plays as it did`);
  for (const [k, [o, n, want]] of Object.entries(HEARTS)) assert.strictEqual([1, 2].map((seed) => playOut(hearts, o, n, seed).mark).join(' '), want, `hearts: a ${k} game saved before Advanced Rules plays as it did`);
  // ...and the effects written out as they always were are the same game.
  for (const k of ['house', 'standard', 'mix1']) {
    const [o, n, want] = SHED[k], ranks = shed.ranksOf(o);
    assert.strictEqual([1, 2, 3].map((seed) => playOut(shed, Object.assign({}, o, { ranks }), n, seed).mark).join(' '), want, `shed: ${k}'s cards written out as ranks (${ranks}) play the same game`);
  }
  assert.strictEqual(hearts.normalise({ style: 'american' }).points, undefined, 'hearts: no points of its own unless set');
  assert.deepStrictEqual(shed.PRESETS.house, { three: 'power', seven: true, eight: true, challenge: true, jack: true, stack: true, burnAgain: true, threeBurn: false, swap: true, first: 'left', takeUp: true, mustPlay: true, ten: 'any', jokers: 'none', dealt: 3, jump: false }, 'shed: the presets as they were');
  assert.deepStrictEqual(hearts.PRESETS.american, { firstLead: 'twoClubs', heartsLead: 'broken', safeFirstTrick: true, passMode: 'rotate4', passCount: 3, spades: false, jack: false, moon: true, moonEnds: true, moonScore: 'others', spot: false, sun: false, ten: false, tie: 'share', exact: 'none' }, 'hearts: the presets as they were');

  // ---- Shed: checking a set of ranks ----
  const S = shed;
  assert.strictEqual(S.checkRanks('2T378-J'), null);
  assert.strictEqual(S.checkRanks('4A5Q6-9'), null);
  assert(S.checkRanks('2T378-8'), 'written the old way, one rank doing two things was never a table');
  // The new way, a letter for each rank from 2 to Ace: an effect may be on several ranks, or none.
  assert.strictEqual(S.asCodes('2T378-J'), 'rc---ls-bd---', 'the old way is read as it was');
  assert.strictEqual(S.checkRanks('rr--b-ls-bd--'), null, '2s and 3s both go on anything, 6s and 10s both burn');
  assert.strictEqual(S.checkRanks('------------b'), 'A Card Must Go on Anything');
  assert.strictEqual(S.checkRanks('r------------'), 'A Card Must Burn the Pile');
  assert.strictEqual(S.checkRanks('l-----r-b----'), 'Nothing Is Lower Than a 2');
  assert(S.checkRanks('rc---ls-bd--x') && S.checkRanks('rc---ls-bd--'), 'thirteen letters, each a power or -');
  assert.strictEqual(S.normalise({ ranks: '2T378-J' }).ranks, 'rc---ls-bd---', 'and a table the old way is put the new way');
  assert.strictEqual(S.checkRanks('-T378-J'), 'A Card Must Go on Anything', 'the game needs a card that goes on anything');
  assert.strictEqual(S.checkRanks('2-378-J'), 'A Card Must Burn the Pile', 'and one that burns');
  assert.strictEqual(S.checkRanks('3T42---'), 'Nothing Is Lower Than a 2');
  for (const bad of [null, 7, '', '2T378', '2T378-JX', 'zT378-J', { reset: '2' }]) {
    assert(S.checkRanks(bad), `refused: ${JSON.stringify(bad)}`);
    assert.strictEqual(S.normalise({ style: 'house', ranks: bad }).ranks, undefined, 'a table sent ranks that cannot be played is played as its settings say');
    assert.strictEqual(S.normalise({ style: 'house', ranks: bad }).style, 'house');
  }
  assert.deepStrictEqual([S.normalise({ style: 'house', ranks: '4A5Q6-9' }).style, S.bespoke({ ranks: '4A5Q6-9' }), S.bespoke({ style: 'house' })], ['custom', true, false], 'ranks of its own make the rules no rule set’s');
  assert.deepStrictEqual([S.ranksOf({ style: 'house' }), S.ranksOf({ style: 'standard' }), S.ranksOf({ eight: 'see', jack: '9', three: 'none', seven: false })], ['rc---ls-bd---', 'r-------b----', 'r-----vdb----']);
  // Ranks the everyday settings can say are put their way, so a rule set can match again.
  assert.deepStrictEqual(S.canon({ style: 'custom', ranks: '2T378-J', three: 'value' }), { style: 'custom', three: 'value', seven: true, eight: true, jack: true });
  assert.deepStrictEqual(S.canon({ ranks: '2T---8-' }), { three: 'none', seven: false, eight: 'see', jack: false });
  assert.deepStrictEqual(S.canon({ ranks: '2T3785J' }), { ranks: 'rc-v-ls-bd---' }, 'skipping and see-through on two ranks has no everyday way (and is put the new way)');
  assert.deepStrictEqual(S.canon({ ranks: 'rc---us-bd---' }), { three: 'power', seven: 'under', eight: true, jack: true }, '7s lower only are the everyday Lower Than 7');
  assert.deepStrictEqual(S.canon({ ranks: '2T378-J', seven: 'under' }), { seven: 'under', three: 'power', eight: true, jack: true }, 'and the old way with Lower Than 7 is read as it was');
  assert.strictEqual(S.normalise({ ranks: '2T378-J', seven: 'under' }).ranks, 'rc---us-bd---');
  assert.strictEqual(S.checkRanks('u-----r-b----'), 'Nothing Is Lower Than a 2');
  assert.deepStrictEqual(S.canon({ ranks: 'bad' }), {}, 'ranks that cannot be played are dropped');

  // ---- Shed: the effects where they are put ----
  const table = (opts, hand, pile, n) => {
    const s = S.create(Object.assign({ players: n || 3, swap: false, challenge: false }, opts), names(n || 3), C.seeded(7));
    s.turn = 0; s.dir = 1; s.pile = pile.slice(); s.stock = [];
    s.hands = s.names.map((_, i) => (i === 0 ? hand.slice() : ['4C', '5C', '6C'].map((c) => c[0] + 'CDHS'[i])));
    s.up = s.names.map(() => []); s.down = s.names.map((_, i) => ['9C', '9D', '9H', '9S'].slice(i, i + 1));
    return s;
  };
  const play = (s, ...cards) => S.act(s, s.turn, { type: 'play', cards });
  const own = { ranks: '4A5Q6-9', style: 'custom' }; // 4 goes on anything, Aces burn, 5 copies, Queen lowers, 6 skips, 9 reverses
  let s = table(own, ['6S', 'KD'], ['4C'], 4); play(s, '6S');
  assert.strictEqual(s.turn, 2, 'a 6 makes the next player miss a go');
  s = table(own, ['AS', 'KD'], ['KC'], 4); play(s, 'AS');
  assert.deepStrictEqual([s.pile.length, s.turn], [0, 0], 'an Ace burns the pile');
  assert(!S.canPlay(table(own, ['TS'], ['JC']), 'TS'), 'a 10 is an ordinary card');
  assert(!S.canPlay(table(own, ['2S'], ['9C']), '2S'), 'and so is a 2');
  assert(S.canPlay(table(own, ['4S'], ['KC']), '4S'), 'a 4 goes on anything');
  s = table(own, ['4S', 'KD'], ['KC']); play(s, '4S');
  assert(S.canPlay(s, '3D'), 'and anything follows a 4');
  s = table(own, ['9S', 'KD'], ['3C'], 4); play(s, '9S');
  assert.deepStrictEqual([s.dir, s.turn], [-1, 3], 'a 9 changes direction');
  s = table(own, ['QS', 'KD'], ['3C'], 4); play(s, 'QS');
  assert.deepStrictEqual([S.canPlay(s, '3D'), S.canPlay(s, 'QD'), S.canPlay(s, 'KD')], [true, true, false], 'after a Queen, a Queen or lower');
  s = table(Object.assign({ seven: 'under' }, own), ['QS', 'KD'], ['3C'], 4); play(s, 'QS');
  assert(!S.canPlay(s, 'QD') && S.canPlay(s, 'JD'), 'lower than a Queen');
  s = table(own, ['5S', 'KD'], ['JC'], 4); play(s, '5S');
  assert.deepStrictEqual([S.canPlay(s, 'TD'), S.canPlay(s, 'QD')], [false, true], 'a 5 copies the Jack beneath it');
  s = table(own, ['5S', 'KD'], ['4C', '6C'], 4); play(s, '5S');
  assert.strictEqual(s.turn, 2, 'and what it does: copying a 6 skips');
  s = table(Object.assign({ three: 'value' }, own), ['5S', 'KD'], ['4C', '6C'], 4); play(s, '5S');
  assert.strictEqual(s.turn, 1, 'copying the value only does not');
  s = table({ ranks: '2T--8KJ', style: 'custom' }, ['KS', 'QD'], ['9C'], 4); play(s, 'KS');
  assert.deepStrictEqual([S.canPlay(s, '9D'), S.canPlay(s, '8D'), s.turn], [true, false, 1], 'a see-through King: play on the 9 beneath it');
  s = table({ ranks: '2T--8KJ', style: 'custom' }, ['8S', 'QD'], ['4C'], 4); play(s, '8S');
  assert.strictEqual(s.turn, 2, 'while 8s still skip');
  s = table({ ranks: '2T---3-', style: 'custom', challenge: true }, ['3S', 'KD'], ['4C'], 4); play(s, '3S');
  assert.deepStrictEqual([s.dir, s.turn], [1, 1], 'with nothing changing direction, a see-through card changes nothing');
  assert.strictEqual(S.normalise({ ranks: '2T---3-', challenge: true }).challenge, false, 'no challenge without a card that skips');
  { // A King that goes on anything, with 3s copying the card only: a 3 on it is a King, and the burning card follows it even where it never goes on a picture card
    const kings = { ranks: 'KT378-J', style: 'custom', three: 'value' };
    s = table(kings, ['3S', 'QD'], ['KC'], 3); play(s, '3S');
    assert.deepStrictEqual([S.canPlay(s, '4D'), S.canPlay(s, 'KD'), S.view(s, 1).top.copied], [false, true, true], 'a 3 copying the card only: as a King, not as one that goes on anything');
    assert(S.canPlay(table({ ranks: 'KT378-J', style: 'custom', ten: 'notFace' }, ['TS'], ['KC']), 'TS'), 'the burning card goes on the King that goes on anything');
    assert(!S.canPlay(table({ ranks: 'KT378-J', style: 'custom', ten: 'notFace' }, ['TS'], ['QC']), 'TS'), 'though not on a Queen');
  }
  // Challenging a missed go with the card that skips, wherever it is.
  s = table({ ranks: '2T--6--', style: 'custom', challenge: true }, ['6S', 'KD'], ['4C'], 3);
  s.hands[1] = ['6D', '7D', '8D'];
  play(s, '6S');
  assert(s.grace && s.grace.missed[0] === 1, 'a 6 that skips can be challenged');
  assert.throws(() => S.act(s, 1, { type: 'play', cards: ['8D'] }), /a 6/i);
  S.act(s, 1, { type: 'play', cards: ['6D'] });
  assert(s.grace && s.grace.missed[0] === 2, 'with a 6: the miss passes on to the next player, who may challenge in turn');
  // The table is told: a view says which card does what.
  assert.deepStrictEqual(S.view(table(own, ['6S'], ['4C']), 0).fx, S.effects(S.normalise(own)));

  // ---- Shed: fixes made alongside ----
  // Four of a kind with copying 3s counted as the card they copy: each 3 is the card beneath it.
  const tb = { threeBurn: true, style: 'custom' };
  for (const [pile, card, burns] of [[['5C', '3C', '3D', '3H'], '6C', false], [['5C', '3C', '6D', '6H'], '6C', false], [['6C', '3C', '3D'], '3H', true],
    [['9C', '3C', '9D', '9H'], '9S', true], [['6C', '6D', '6H', '8S'], '3H', false], [['3C', '3D', '3H'], '3S', true]]) {
    s = table(Object.assign({ eight: 'see' }, tb), [card, 'KS'], pile); play(s, card);
    assert.strictEqual(s.pile.length === 0, burns, `${pile.join(' ')} and a ${card}: ${burns ? 'burns' : 'no four of a kind'}`);
  }
  // Skips never come round to the player who made them.
  s = table({}, ['8S', '8H', 'KD'], ['4C'], 2); play(s, '8S', '8H');
  assert.deepStrictEqual([s.turn, s.log[s.log.length - 1]], [0, 'Ann Plays 8♠ and 8♥: Bob Misses a Go, and Ann Plays Again']);
  s = table({}, ['8S', '8H', '8D', 'KD'], ['4C'], 3); play(s, '8S', '8H', '8D');
  assert.deepStrictEqual([s.turn, s.log[s.log.length - 1]], [0, 'Ann Plays 8♠, 8♥ and 8♦: Bob and Cy Miss a Go, and Ann Plays Again']);
  // A see-through 8 with no card changing direction leaves the direction alone.
  s = table({ eight: 'see', jack: false, style: 'custom' }, ['8S', '9S'], ['5C'], 4); play(s, '8S');
  assert.deepStrictEqual([s.dir, s.turn], [1, 1]);

  // ---- Shed: the computer with effects anywhere ----
  // Random sets of ranks, played to the end: every effect is used where it is (counted in the last 80 lines of each game's log), and every game ends.
  const pick = C.seeded(2026);
  const randomRanks = () => {
    for (;;) {
      const r = S.EFFECTS.map((k) => (S.NEEDED.includes(k) || pick() < 0.75 ? C.RANKS[Math.floor(pick() * 13)] : '-')).join('');
      if (!S.checkRanks(r)) return r;
    }
  };
  let games = 0, skipped = 0, burnt = 0, reversed = 0;
  for (let k = 0; k < 120; k++) {
    const ranks = randomRanks(), f = S.effects(S.normalise({ ranks }));
    const { s: g } = playOut(S, { style: 'custom', ranks, seven: k % 2 ? 'under' : true, three: k % 3 ? 'power' : 'value', jump: k % 4 ? false : 'same', jokers: ['none', 'reverse', 'take'][k % 3] }, 2 + (k % 5), 100 + k);
    assert.strictEqual(g.phase, 'gameOver', `shed with ranks ${ranks} ends`);
    games++;
    for (const line of g.log) {
      if (/Misses? a Go/.test(line) && f.skip.length) skipped++;
      if (/Burned/.test(line)) burnt++;
      if (/Changes Direction/.test(line)) reversed++;
    }
  }
  assert(skipped > 100 && burnt > 300 && reversed > 100, `the effects are used wherever they are: ${skipped} skips, ${burnt} burns, ${reversed} turns`);
  // Lower only and the same or lower at one table: 7s take a 7 or lower, 6s lower than a 6.
  const both = { ranks: 'r---ul-sbd---', style: 'custom' };
  s = table(both, ['7S', 'KD'], ['3C'], 4); play(s, '7S');
  assert.deepStrictEqual([S.canPlay(s, '7D'), S.canPlay(s, '6D'), S.view(s, 1).lowerOnly], [true, true, false], 'after a 7, a 7 or lower');
  s = table(both, ['6S', 'KD'], ['3C'], 4); play(s, '6S');
  assert.deepStrictEqual([S.canPlay(s, '6D'), S.canPlay(s, '5D'), S.view(s, 1).lowerOnly], [false, true, true], 'after a 6, lower than a 6');
  assert.throws(() => S.act(s, 1, { type: 'play', cards: ['6D'] }), /lower than a 6/i);
  // An effect on several ranks: 5s and 10s burn, 2s and Queens go on anything, 6s and 8s skip, and the computer plays them all.
  const many = { ranks: 'r--bs-s-b-r--', style: 'custom' };
  s = table(many, ['5S', 'KD'], ['KC']); play(s, '5S');
  assert.deepStrictEqual([s.pile.length, s.turn], [0, 0], 'a 5 burns as a 10 does');
  assert(S.canPlay(table(many, ['QS'], ['AC']), 'QS') && S.canPlay(table(many, ['2S'], ['AC']), '2S'), 'Queens and 2s both go on anything');
  s = table(Object.assign({ challenge: true }, many), ['6S', 'KD'], ['4C'], 3);
  s.hands[1] = ['8D', '6D', '6H'];
  play(s, '6S');
  assert.deepStrictEqual(S.bot(s, 1).cards, ['6D', '6H'], 'challenged with either skipping rank, one rank at a time: the one held most of');
  assert.throws(() => S.act(s, 1, { type: 'play', cards: ['8D', '6D'] }), /same rank/i);
  for (let k = 0; k < 40; k++) {
    const codes = [...C.RANKS].map(() => (pick() < 0.5 ? '-' : 'rbclusvd'[Math.floor(pick() * 8)])).join('');
    if (S.checkRanks(codes)) continue;
    const { s: g } = playOut(S, { style: 'custom', ranks: codes, challenge: true, jump: k % 2 ? 'same' : false }, 2 + (k % 5), 300 + k);
    assert.strictEqual(g.phase, 'gameOver', `shed with ranks ${codes} ends`);
  }

  // ---- Hearts: points of the table's own ----
  const H = hearts, as17 = (o) => H.PTS_CARDS.map((c) => H.pointsOf(o)[c] || 0).join(','), usual = as17({});
  assert.strictEqual(usual, '1,1,1,1,1,1,1,1,1,1,1,1,1,13,0,0,0');
  assert.strictEqual(as17({ spot: true, spades: true, jack: true }), '2,3,4,5,6,7,8,9,10,11,12,13,14,25,10,7,-10');
  assert.strictEqual(H.textOf(H.pointsOf({ jack: true })), 'JD-10,2H1,3H1,4H1,5H1,6H1,7H1,8H1,9H1,TH1,JH1,QH1,KH1,AH1,QS13', 'written the new way: each card worth something, in the deck\u2019s order');
  // Any card may score, written the new way; seventeen numbers are read as they were and put the new way.
  assert.strictEqual(H.normalise({ points: usual }).points, H.textOf(H.pointsOf({})));
  assert.deepStrictEqual([H.checkPoints('QS13,KC5'), H.checkPoints('QS13,QS2'), H.checkPoints('QS13,ZZ5'), H.checkPoints('QS51'), H.checkPoints('KC5,JD-10')], [null, 'Not a Table of Points', 'Not a Table of Points', 'Each Card Is Worth -50 to 50', 'The Penalties Must Outweigh the Bonuses']);
  { const g3 = H.create({ style: 'custom', points: 'KC5,QS13', moon: false }, names(4), C.seeded(3));
    g3.taken = [['KC', 'QS'], ['2C'], [], []]; g3.hands = g3.hands.map(() => []);
    assert.deepStrictEqual(H.view(g3, 0).handPoints, [18, 0, 0, 0], 'a K\u2663 worth 5'); }
  assert.strictEqual(H.checkPoints('2C5', { players: 3, firstLead: 'left' }), 'At Least One Card Must Cost Points', 'a 2 left out for three players counts for nothing');
  assert.strictEqual(H.normalise({ players: 5, points: '2D5,2C5' }).points, undefined, 'nor for five, and a table with nothing else that costs is dropped');
  assert.strictEqual(H.allPen(H.create({ style: 'custom', points: '2C5,QS13' }, names(5), C.seeded(1))), 13, 'every penalty point dealt');
  assert.deepStrictEqual([H.normalise({ points: 'QS25', exact: 'zero' }).exact, H.normalise({ points: 'QS25,KS1', exact: 'zero' }).exact, H.normalise({ exact: 'zero' }).exact], ['none', 'zero', 'zero'], 'one card costing points: no Reaching the Target Exactly, as a game could never end');
  const all52 = C.deck().map((c) => c + '50').join(',');
  assert.deepStrictEqual([all52.length > 80, new Room({ gameId: 'hearts', options: { points: all52 }, hosted: true }).options.points], [true, all52], 'every card in the deck fits in a table\u2019s options');
  assert.strictEqual(H.checkPoints(usual), null);
  for (const bad of [null, 5, '', '1,1', usual + ',1', usual.replace('13', '51'), usual.replace('13', 'x'), '0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0', '0,0,0,0,0,0,0,0,0,0,0,0,0,5,0,0,-10']) {
    assert(H.checkPoints(bad), `refused: ${bad}`);
    assert.strictEqual(H.normalise({ style: 'american', points: bad }).points, undefined, 'points that cannot be played are dropped');
  }
  assert.deepStrictEqual([H.normalise({ target: 5 }).target, H.normalise({ target: 75 }).target, H.normalise({ target: 99999 }).target], [10, 75, 1000], 'any target from 10 to 1,000');
  assert.deepStrictEqual([H.normalise({ moonPts: 0 }).moonPts, H.normalise({ moonPts: 40 }).moonPts, H.normalise({ moonPts: 9999 }).moonPts, H.normalise({ moonPts: 40, moon: false }).moonPts], [undefined, 40, 500, undefined]);
  assert.deepStrictEqual([H.normalise({ style: 'american', moonPts: 40 }).style, H.bespoke({ points: usual.replace('13', '20') }), H.bespoke({ style: 'british' })], ['custom', true, false]);
  assert.deepStrictEqual(H.canon({ style: 'custom', points: usual }), { style: 'custom', spot: false, spades: false, jack: false }, 'the usual points are the everyday settings');
  assert.deepStrictEqual(H.canon({ points: '2,3,4,5,6,7,8,9,10,11,12,13,14,25,0,0,-10' }), { spot: true, spades: false, jack: true });
  // A hand scored with them: the K♥ 5, the Q♠ 20, the 2♣... (not a card that can be given points) nothing, the J♦ 3 off.
  const own17 = '1,1,1,1,1,1,1,1,1,1,1,5,1,20,0,0,-3';
  const hs = H.create({ style: 'custom', points: own17, moon: false }, names(4), C.seeded(3));
  hs.taken = [['KH', '2H', 'QS'], ['JD', '3H'], ['2C'], []];
  hs.hands = hs.hands.map(() => []);
  assert.deepStrictEqual(H.view(hs, 0).handPoints, [26, -2, 0, 0], 'each card worth what the table says');
  // The moon: every card worth points; a set moon is worth what was set.
  const moonHand = (opts) => {
    const g = H.create(Object.assign({ style: 'custom', points: own17, moonEnds: false }, opts), names(4), C.seeded(3));
    g.hands = g.hands.map(() => []);
    g.taken = [C.deck().filter((c) => H.points(g, c) > 0), ['JD'], [], []];
    g.trickNo = 13;
    return g;
  };
  let g = moonHand({}); H.advance(Object.assign(g, { trick: [], trickWinner: 0, lastTrick: null })); // (an empty trick: scores the hand)
  assert.deepStrictEqual([g.handResult.moon, g.handResult.points], [0, [0, 34, 37, 37]], 'a moon is worth every penalty point there is (37 here), the J♦ still 3 off');
  g = moonHand({ moonPts: 50 }); H.advance(Object.assign(g, { trick: [], trickWinner: 0, lastTrick: null }));
  assert.deepStrictEqual(g.handResult.points, [0, 47, 50, 50], 'or what the table set it at');
  g = H.create({ style: 'custom', points: own17 }, names(4), C.seeded(3));
  assert.strictEqual(H.view(g, 0).takenPen, null);
  const shown = H.create({ style: 'custom', points: own17, showTaken: true }, names(4), C.seeded(3));
  shown.taken = [['KH', '2C', 'JD', 'QS'], [], [], []];
  assert.deepStrictEqual(H.view(shown, 1).takenPen[0], ['KH', 'JD', 'QS'], 'Penalty Cards Taken shows every card worth anything at this table, to everyone');
  // The computer with points of its own: it plays to the end, avoids whatever costs points, and passes the costliest cards.
  const costly = '0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,15,0'; // only the A♠ costs anything
  let passedAce = 0, heldAce = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const x = H.create({ style: 'custom', points: costly, moon: false, target: 1000 }, names(4), C.seeded(seed));
    for (let t = 0; t < 4000 && x.handNo <= 3 && x.phase !== 'gameOver'; t++) {
      if (x.phase === 'pass') {
        for (const i of H.pending(x)) {
          const m = H.bot(x, i);
          if (x.hands[i].includes('AS')) { heldAce++; if (m.cards.includes('AS')) passedAce++; }
          H.act(x, i, m);
        }
        continue;
      }
      if (x.auto) H.advance(x);
      else if (x.phase === 'handOver') H.next(x); else { const p = H.pending(x)[0]; H.act(x, p, H.bot(x, p)); }
    }
  }
  assert(heldAce > 20 && passedAce / heldAce > 0.6, `the costliest card is passed: ${passedAce} of ${heldAce}`);
  // Random points, bonuses and set moons: every game ends.
  let games2 = 0;
  for (let k = 0; k < 40; k++) {
    const pts = Array.from({ length: 17 }, (_, i) => (k % 2 && i === 16 ? -Math.floor(pick() * 20) : Math.floor(pick() * 30) - 5)).join(',');
    if (H.checkPoints(pts)) continue;
    const { s: y } = playOut(H, { style: 'custom', points: pts, target: 100, moonPts: k % 3 ? undefined : 20 + k, showTaken: true }, 3 + (k % 3), 500 + k);
    assert.strictEqual(y.phase, 'gameOver', `hearts with points ${pts} ends`);
    games2++;
  }
  assert(games2 > 20);

  // ---- Hearts: the computer and the J♦ (fixes made alongside) ----
  let jdHeld = 0, jdPassed = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const x = H.create({ style: 'american', jack: true }, names(4), C.seeded(seed));
    if (x.phase !== 'pass') continue;
    for (const i of [0, 1, 2, 3]) if (x.hands[i].includes('JD')) { jdHeld++; if (H.bot(x, i).cards.includes('JD')) jdPassed++; }
  }
  assert(jdHeld > 100 && jdPassed === 0, `the J♦ that takes 10 off is never passed (${jdPassed} of ${jdHeld})`);
  const jd = H.create({ style: 'american', jack: true }, names(4), C.seeded(5));
  jd.phase = 'play'; jd.trickNo = 3; jd.heartsBroken = false;
  jd.hands[3] = ['AD', '5D', '2C'];
  jd.trick = [{ seat: 0, card: '4D' }, { seat: 1, card: 'JD' }, { seat: 2, card: '6D' }]; jd.turn = 3;
  assert.strictEqual(H.bot(jd, 3).card, 'AD', 'last to play, the computer wins a trick that holds the J♦');

  // ---- A table sent Advanced Rules is Custom, and its result says so ----
  const r = new Room({ gameId: 'shed', options: { style: 'house', ranks: '4A5Q6-9' }, hosted: true });
  assert.strictEqual(r.options.style, 'custom', 'a hosted table with ranks of its own is Custom, whatever it was sent');
  const r2 = new Room({ gameId: 'hearts', options: { style: 'american', points: own17 }, hosted: true });
  assert.deepStrictEqual([r2.options.style, r2.options.points], ['custom', own17], 'and seventeen numbers fit in a table’s options');
  const r3 = new Room({ gameId: 'hearts', options: { style: 'american', points: 'nonsense' }, hosted: true });
  assert.strictEqual(r3.options.style, 'american', 'points that cannot be played change nothing');
  console.log(`advanced ok  saved games as they were; Shed's effects on any ranks, several to an effect (${games} games, ${skipped} skips, ${burnt} burns, ${reversed} turns), Hearts' own points on any card (${games2} games), the checks on both, Custom at a table`);
}

// ---------- the table review (9 December 2026) ----------
// Rummy: several cards laid off on one meld at once, wherever they go on it one after another.
{
  const run = { kind: 'run', suit: 'H', lo: 2, cards: ['2H', '3H', '4H', '5H'], by: 1 };
  const both = rummy.place(run, ['AH', '6H'], rummy.normalise({}));
  assert.deepStrictEqual([both.meld.lo, both.meld.cards, both.ends], [1, ['AH', '2H', '3H', '4H', '5H', '6H'], { lo: 1, hi: 1 }], 'rummy: an Ace and a 6 onto 2 to 5');
  assert.deepStrictEqual(rummy.place(run, ['7H', '6H'], rummy.normalise({})).meld.cards, ['2H', '3H', '4H', '5H', '6H', '7H'], 'rummy: a 7 that goes on once the 6 has');
  assert.strictEqual(rummy.place(run, ['7H', '8H'], rummy.normalise({})), null, 'rummy: but not a 7 and 8 with nothing to join them');
  assert.strictEqual(rummy.place({ kind: 'set', rank: '7', cards: ['7H', '7S', '7D'], by: 1 }, ['7C', '7C'], rummy.normalise({ decks: 2 })), null, 'rummy: a set of four at most');
  assert(contract.place({ kind: 'set', rank: '7', cards: ['7H', '7S', '7D'], by: 1 }, ['7C', '7D'], contract.normalise({})), 'contract rummy: two more on a set');
  // Played: the cards leave the hand, the log names both, and Rummy 500 scores them to the player.
  const s = rummy500.create({ players: 2 }, ['Ann', 'Bob'], C.seeded(4));
  s.melds = [{ kind: 'run', suit: 'H', lo: 2, cards: ['2H', '3H', '4H', '5H'], by: 1, own: [1, 1, 1, 1] }];
  s.hands[s.turn] = ['AH', '6H', '9C', 'KD']; s.phase = 'play'; s.snap = { hand: s.hands[s.turn].slice(), melds: JSON.parse(JSON.stringify(s.melds)), opened: true, owe: false };
  const me = s.turn;
  rummy500.act(s, me, { type: 'layoff', cards: ['AH', '6H'], meld: 0 });
  assert.deepStrictEqual([s.hands[me], s.melds[0].cards, s.melds[0].own], [['9C', 'KD'], ['AH', '2H', '3H', '4H', '5H', '6H'], [me, 1, 1, 1, 1, me]]);
  assert.strictEqual(s.log[s.log.length - 1], `${s.names[me]} Lays Off the ${C.label('AH')} and ${C.label('6H')}`);
  // Kalooki with two cards an end: both on one end at once counts as two.
  const k = kalooki.create({ players: 2, twoEnds: true }, ['Ann', 'Bob'], C.seeded(5));
  k.melds = [{ kind: 'run', suit: 'S', lo: 5, cards: ['5S', '6S', '7S'], by: 1 }];
  k.opened = [true, true]; k.phase = 'play'; k.hands[k.turn] = ['8S', '9S', 'TS', '2C', '3D']; k.snap = { hand: k.hands[k.turn].slice(), melds: JSON.parse(JSON.stringify(k.melds)), opened: true };
  assert.throws(() => kalooki.act(k, k.turn, { type: 'layoff', cards: ['8S', '9S', 'TS'], meld: 0 }), /Two cards at most/i);
  kalooki.act(k, k.turn, { type: 'layoff', cards: ['8S', '9S'], meld: 0 });
  assert.throws(() => kalooki.act(k, k.turn, { type: 'layoff', cards: ['TS'], meld: 0 }), /Two cards at most/i);
  console.log('rummy    ok  several cards laid off on one meld at once: runs at both ends, sets, Rummy 500 scoring them, Kalooki\'s two an end');
}
// Poker, Stud and Draw: what each player did last this betting round, the main and side pots while
// someone is all-in, the cards that play at a showdown, and (Stud) what the up cards show.
{
  const stud = require('../engine/stud.js');
  const seen = { poker: new Set(), stud: new Set() };
  let sides = 0, lit = 0, showing = 0;
  for (const [E, opts, key] of [[poker, { chips: 300 }, 'poker'], [poker, { style: 'omaha', chips: 300 }, 'poker'], [stud, { style: 'stud', chips: 300 }, 'stud'], [stud, { style: 'razz', chips: 300 }, 'stud'], [stud, { style: 'draw', chips: 300 }, 'stud']]) {
    const s = E.create(opts, names(4), C.seeded(3));
    for (let g = 0; g < 4000 && s.phase !== 'gameOver'; g++) {
      if (s.auto) E.advance(s); else if (s.phase === 'handOver') E.next(s); else { const p = E.pending(s)[0]; E.act(s, p, E.bot(s, p)); }
      const v = E.view(s, 0);
      v.players.forEach((p) => { if (p.did) seen[key].add(p.did.replace(/ \d+$/, '')); if (p.showing) showing++; });
      if (v.pots) { sides++; assert(v.pots.length > 1 && v.pots.reduce((a, b) => a + b, 0) <= v.pot, 'the pots are within the total'); }
      if (v.lit) for (const i of Object.keys(v.lit)) { lit++; assert.strictEqual(v.lit[i].length, 5, 'five cards play'); for (const c of v.lit[i]) assert(s.board.includes(c) || (s.players[i].hole || s.players[i].cards).includes(c), 'from the board or the hand'); }
      if (s.phase === 'handOver' || s.phase === 'gameOver') assert(!v.pots, 'no side pots once the hand has a result');
    }
  }
  for (const word of ['Check', 'Call', 'Bet', 'Raise to', 'All-In', 'Fold']) assert(seen.poker.has(word) && seen.stud.has(word), `${word} said at a seat`);
  assert(seen.stud.has('Bring-In') && seen.stud.has('Complete to'), 'the bring-in and completing it');
  assert(sides && lit && showing, 'side pots, the cards that play and what the up cards show, all seen');
  // Cleared each betting round.
  const s = poker.create({ chips: 1000 }, names(3), C.seeded(9));
  while (s.phase === 'preflop') { const p = poker.pending(s)[0]; if (p == null) break; poker.act(s, p, { type: 'call' }); }
  poker.advance(s);
  assert(poker.view(s, 0).players.every((p) => p.did === null), 'a new street: nobody has done anything yet');
  // Up cards only: a pair of Jacks showing reads so, and Razz names its low.
  const t = stud.create({ style: 'stud' }, names(2), C.seeded(1));
  t.players[1].cards = ['2C', '3D', 'JS', 'JH']; t.players[1].up = [false, false, true, true];
  assert.strictEqual(stud.view(t, 0).players[1].showing, 'Pair of Jacks');
  assert.strictEqual(stud.view(t, 0).players[1].cards.filter(Boolean).length, 2, 'its down cards still hidden');
  console.log(`poker    ok  the table review: the last action at each seat (${[...seen.poker].join(', ')}), side pots, the five cards that play, what Stud's up cards show`);
}

// The table review, second part (9 December 2026): Bridge says whose contract it is ("Bertie's 3♦
// Doubled"), and once a deal is over shows every hand as it was played; Hearts says what each
// player took, at the table's own card points.
{
  const playDeal = (s) => {
    for (let g = 0; g < 2000 && s.phase !== 'handOver' && s.phase !== 'gameOver'; g++) {
      if (s.auto) { bridge.advance(s); continue; }
      const p = bridge.pending(s)[0]; bridge.act(s, p, bridge.bot(s, p));
    }
  };
  let deals = 0;
  for (const opts of [{ scoring: 'duplicate', deals: 4 }, { scoring: 'rubber' }, { mini: true, deals: 4 }, { style: 'singapore', players: 3, deals: 4 }, { style: 'singapore', deals: 4 }]) {
    for (let seed = 1; seed <= 6; seed++) {
      const s = bridge.create(opts, names(opts.players || 4), C.seeded(seed));
      playDeal(s);
      if (s.result.passedOut) continue;
      deals++;
      const who = s.names[s.declarer];
      assert(s.result.text.startsWith(`${who}’s ${s.contract.level}`), `the result is declarer's contract: ${s.result.text}`);
      assert(s.log.some((l) => l.startsWith(`Contract: ${who}’s `)), 'and so is the contract when it is settled');
      assert(!s.log.some((l) => /^(Contract: )?\d\S+( Doubled| Redoubled)? by /.test(l)), 'no "3♦ Doubled by Bertie" left: it read as if Bertie had doubled');
      const v = bridge.view(s, 0);
      assert.strictEqual(v.dealt.length, s.n, 'every hand, once the deal is over');
      v.dealt.forEach((h, i) => assert.strictEqual(h.length, 13, 'each as dealt: ' + i));
    }
  }
  assert(deals > 20, 'enough deals played: ' + deals);
  { // Not before: nobody sees the others' hands while the deal is played.
    const s = bridge.create({ deals: 4 }, names(4), C.seeded(2));
    assert.strictEqual(bridge.view(s, 0).dealt, null);
  }
  { // Three-handed Singapore: a player who swaps is shown with the hand they played.
    let swaps = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = bridge.create({ style: 'singapore', players: 3, deals: 4 }, names(3), C.seeded(seed));
      if (s.phase !== 'swap') continue;
      bridge.act(s, s.turn, { type: 'swap', take: true });
      const who = s.swapped, held = s.hands[who].slice(), log = s.log.length;
      playDeal(s);
      if (s.swapped !== who || s.log.slice(log).some((l) => /Dealing Again|Passed Out|Thrown In/.test(l))) continue; // (dealt again: another hand)
      swaps++;
      assert.deepStrictEqual(bridge.view(s, 0).dealt[who].slice().sort(), held.sort());
    }
    assert(swaps, 'a swap tried');
  }
  { // Doubled: "Bertie's 3♦ Doubled: Made With 1 Overtrick".
    const s = bridge.create({ scoring: 'duplicate', deals: 4 }, ['Ada', 'Bertie', 'Clara', 'Dot'], C.seeded(5));
    s.phase = 'play'; s.auction = [{ seat: 1, call: '3D' }, { seat: 2, call: 'X' }];
    s.contract = { level: 3, strain: 'D', doubled: 1 }; s.trump = 'D'; s.declarer = 1; s.dummy = 3;
    s.hands = [[], [], [], []]; s.trick = []; s.tricks = [3, 8, 0, 1]; s.trickWinner = 1; // (the last trick, to declarer, makes 10)
    s.auto = 1300; bridge.advance(s);
    assert.strictEqual(s.result.text, "Bertie’s 3♦ Doubled: Made With 1 Overtrick");
    const p = bridge.scoreParts(3, 'D', 1, s.vul[1], 10);
    assert.deepStrictEqual([p.trick, p.over, p.insult], [120, s.vul[1] ? 200 : 100, 50], 'the parts the end of the deal lists');
  }
  // Hearts: once the hand is scored, the cards each player took that count, and what each was worth.
  for (const opts of [{ style: 'american' }, { style: 'custom', jack: true, ten: true, spades: true }]) {
    const s = hearts.create(opts, names(4), C.seeded(4));
    for (let g = 0; g < 4000 && s.phase !== 'handOver' && s.phase !== 'gameOver'; g++) {
      assert.strictEqual(hearts.view(s, 0).took, null, 'nothing said before the hand is scored');
      if (s.auto) { hearts.advance(s); continue; }
      const p = hearts.pending(s)[0]; hearts.act(s, p, hearts.bot(s, p));
    }
    const v = hearts.view(s, 0), worth = hearts.pointsOf(s.opts);
    v.took.forEach((cards, i) => {
      for (const [c, p] of cards) { assert(s.taken[i].includes(c), 'a card they took'); assert.strictEqual(p, worth[c] || 0, 'at its worth here'); }
      assert.strictEqual(cards.reduce((t, x) => t + x[1], 0), s.taken[i].reduce((t, c) => t + (worth[c] || 0), 0), 'every card that counts');
    });
  }
  console.log(`bridge   ok  the table review: "Bertie's 3♦ Doubled", every hand shown once a deal is over (${deals} deals); Hearts says what each player took`);
}

// Bridge's log has every call of the bidding; Hearts and Bridge keep every trick of a hand; a last card
// is the one move with no choice in it, forced only where the table plays it so.
{
  for (const [game, autoLast] of [[hearts, true], [hearts, false], [bridge, true], [bridge, false]]) {
    const s = game.create({ autoLast }, names(4), C.seeded(11));
    let forced = 0, steps = 0;
    while (s.phase !== 'handOver' && steps++ < 5000) {
      if (s.auto) { game.advance(s); continue; }
      const i = game.pending(s)[0];
      const f = game.forced(s, i);
      if (f) { forced++; assert.strictEqual(s.hands[game.id === 'bridge' ? s.turn : i].length, 1, 'only a last card is forced'); }
      game.act(s, i, f || game.bot(s, i));
    }
    assert.strictEqual(forced, autoLast ? 4 : 0, `${game.id}: four last cards forced, or none (autoLast ${autoLast})`);
    assert.strictEqual(game.view(s, 0).trickList.length, 13, `${game.id}: thirteen tricks kept`);
    if (game.id === 'bridge') {
      const calls = s.log.filter((l) => / (?:Bids \d(?:NT|[♠♥♦♣])|Passes|Doubles|Redoubles)$/.test(l));
      assert.strictEqual(calls.length, s.auction.length, 'every call of the bidding is in the log');
      s.auction.forEach((a, k) => assert(calls[k].startsWith(s.names[a.seat] + ' '), 'in the order made, by who made it'));
    }
  }
  assert.strictEqual(bridge.normalise({}).autoLast, true, 'played for you unless turned off');
  assert.strictEqual(hearts.normalise({ autoLast: false }).autoLast, false);
  console.log('trick    ok  Bridge logs every call in order; Hearts and Bridge keep all 13 tricks; only a last card is played for a player, and only with the option on');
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
