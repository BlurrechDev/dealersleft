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
    { style: 'american', passMode: 'rotate3h', target: 50 },
    { style: 'british', spades: true },
    { style: 'american', showTaken: true },
    { style: 'american', moonEnds: false },
    { style: 'british', spades: true, showTaken: true, players: 3 },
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
      const deckPts = o.spades ? 43 : 26;
      let seenHand = 0, leadChecked = -1;
      run(hearts, s, (st) => {
        // Penalty cards taken are only on show where the table asks for it, and then they are
        // exactly the cards that make up each player's points for the hand.
        const seen = hearts.view(st, 0).takenPen;
        if (!o.showTaken) assert.strictEqual(seen, null);
        else {
          const worth = (c) => (c[1] === 'H' ? 1 : c === 'QS' ? 13 : o.spades && c === 'KS' ? 10 : o.spades && c === 'AS' ? 7 : 0);
          seen.forEach((cards, i) => {
            assert(cards.every((c) => worth(c) > 0) && cards.every((c) => st.taken[i].includes(c)));
            assert.strictEqual(cards.reduce((t, c) => t + worth(c), 0), st.taken[i].reduce((t, c) => t + worth(c), 0));
          });
          assert.deepStrictEqual(hearts.view(st, 1).takenPen, seen, 'everyone sees the same');
        }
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
    assert.strictEqual(s.turn, d); assert.strictEqual(s.swapped, (d + 1) % 3);
    assert.throws(() => bridge.act(s, (d + 2) % 3, { type: 'swap', take: true }));
    assert.strictEqual(bridge.view(s, (d + 2) % 3).swapped, (d + 1) % 3, 'everyone is told who swapped');

    s = fresh(50);
    const kept = s.hands.map((h) => h.slice());
    for (let k = 0; k < 3; k++) bridge.act(s, (s.dealer + k) % 3, { type: 'swap', take: false });
    assert.strictEqual(s.phase, 'auction'); assert.deepStrictEqual(s.hands, kept, 'everyone may keep their hand');
    assert.deepStrictEqual(bridge.idleMove(fresh(9), 0), { type: 'swap', take: false }, 'a quiet player keeps the hand dealt');

    // the called card lying face down: the bidder is alone, and nobody is told until the deal ends
    const b = s.dealer;
    bridge.act(s, b, { type: 'call', call: '1S' });
    bridge.act(s, (b + 1) % 3, { type: 'call', call: 'P' }); bridge.act(s, (b + 2) % 3, { type: 'call', call: 'P' });
    assert.strictEqual(s.phase, 'partner');
    bridge.act(s, b, { type: 'partner', card: s.spare[0] });
    assert.strictEqual(s.partner, null); assert.strictEqual(s.phase, 'play');
    for (let i = -1; i < 3; i++) assert.strictEqual(bridge.view(s, i).partner, null);
    assert.strictEqual(s.turn, (b + 1) % 3, "the bidder's left leads to a suit contract");
  }

  let weakPlayed = 0;
  assert.strictEqual(bridge.normalise({ style: 'singapore' }).wash, false, 'weak hands are played as dealt unless the table says otherwise');
  assert.strictEqual(bridge.normalise({ style: 'contract', wash: true }).wash, false);
  for (const cfg of [{ style: 'contract' }, { style: 'singapore' }, { style: 'singapore', players: 3 }, { style: 'singapore', wash: true }, { style: 'singapore', players: 3, wash: true }]) {
    const style = cfg.style, seats = bridge.seats(cfg);
    let deals = 0, made = 0, played = 0, levels = 0, doubled = 0, passedOut = 0, alone = 0;
    const strains = {};
    for (let g = 0; g < GAMES; g++) {
      const s = bridge.create(Object.assign({ deals: 16 }, cfg), names(seats), C.seeded(5000 + g));
      let seen = 0;
      run(bridge, s, (st) => {
        if (st.phase === 'swap') assert(seats === 3 && st.swapped == null && !st.auction.length, 'swapping comes before the bidding, and stops at the first swap');
        if (st.phase === 'auction' && cfg.wash) assert(st.hands.every((h) => !bridge.weak(h)), 'dealt again: no hand under four points is bid on');
        if (st.phase === 'auction' && style === 'singapore' && !cfg.wash && st.hands.some(bridge.weak)) weakPlayed++;
        if (st.phase === 'play') {
          assert(st.hands.reduce((t, h) => t + h.length, 0) + st.played.length + (st.spare ? st.spare.length : 0) === 52, 'all cards accounted for');
          if (style === 'singapore' && seats === 4) assert(st.partner !== st.declarer && st.partner >= 0, 'partner is someone else');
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
        if ((st.phase === 'handOver' || st.phase === 'gameOver') && seen !== st.dealNo) {
          seen = st.dealNo; deals++;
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
    console.log(`bridge   ok  ${style}${seats === 3 ? ' (3 players)' : ''}${cfg.wash ? ' (weak hands dealt again)' : ''}: ${deals} deals, ${passedOut} passed out, avg level ${(levels / played).toFixed(2)}, ` +
      `${Math.round((100 * made) / played)}% made, ${doubled} doubled, strains ${JSON.stringify(strains)}` +
      (seats === 3 ? `, bidder alone in ${Math.round((100 * alone) / played)}%` : ''));
  }
  assert(weakPlayed > 0, 'played as dealt: weak hands do come up and are bid on');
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
  let deals = 0, stopped = 0, shared = 0, cornerBets = 0, cornerWins = 0, cornerStays = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const n = 3 + (seed % 5), start = n * 200;
    const s = T.create({ players: n, deals: 4, corners: seed % 2 === 0 }, names(n), C.seeded(seed));
    assert.strictEqual(T.view(s, 0).corners === null, seed % 2 !== 0, 'the corners are only on the table when the setting is on');
    for (let guard = 0; s.phase !== 'gameOver'; guard++) {
      assert(guard < 5000, 'the game ends');
      const onTable = Object.values(s.layout).reduce((a, x) => a + x, 0) + Object.values(s.corners).reduce((a, x) => a + x, 0) + (s.phase === 'bet' ? s.bet.total : 0);
      assert.strictEqual(s.chips.reduce((a, x) => a + x, 0) + onTable, start, 'no chip is made or lost');
      // The corners are bet on before any card is dealt.
      assert.strictEqual(s.hands.reduce((a, h) => a + h.length, 0) + s.spare.length + s.played.length, s.phase === 'corner' ? 0 : 52, 'nor any card');
      if (s.phase === 'corner') assert(s.opts.corners && T.view(s, T.pending(s)[0]).hand.length === 0, 'a corner bet is blind');
      if (s.phase === 'hearts' && s.corner && s.corner.suit && !s.corner.counted) {
        s.corner.counted = true; cornerBets++;
        const holder = s.hands.findIndex((h) => h.includes('A' + s.corner.suit));
        if (s.corner.in.includes(holder)) { cornerWins++; assert.strictEqual(s.corner.won.seat, holder); assert.strictEqual(s.corners[s.corner.suit], 0); }
        else { cornerStays++; assert.strictEqual(s.corner.won.seat, null); assert(s.corners[s.corner.suit] >= s.corner.in.length); }
      }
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
    assert(Object.values(s.layout).every((x) => x === 0) && Object.values(s.corners).every((x) => x === 0), 'the layout and the corners are cleared at the end');
    assert.strictEqual(s.chips.reduce((a, x) => a + x, 0), start);
    assert(s.winners.length >= 1 && s.winners.every((i) => s.chips[i] === Math.max(...s.chips)));
    if (s.result.shared) shared++;
  }
  assert(stopped > 100 && shared > 0);
  assert(cornerBets > 40 && cornerWins > 5 && cornerStays > 5, `corner bets ${cornerBets}, won ${cornerWins}, left ${cornerStays}`);

  // The corner Aces: bet blind before the deal, in turn from the dealer; a bettor dealt the Ace takes the corner.
  {
    const s = T.create({ players: 4, deals: 4, corners: true }, names(4), C.seeded(9));
    const d = s.dealer, at = (k) => (d + k) % 4, before = s.chips.slice();
    assert.strictEqual(s.phase, 'corner'); assert.deepStrictEqual(T.pending(s), [d]);
    assert.deepStrictEqual(T.idleMove(s, d), { type: 'corner', suit: null }, 'a quiet dealer makes no bet');
    assert.throws(() => T.act(s, at(1), { type: 'corner', match: true }), 'only the dealer opens a corner');
    assert.throws(() => T.act(s, d, { type: 'swap', take: false }), 'nothing else can be done yet');
    assert.throws(() => T.act(s, d, { type: 'corner', suit: 'X' }));
    s.corners.S = 3; s.chips[0] -= 3; // chips left on the corner by earlier deals
    T.act(s, d, { type: 'corner', suit: 'S' });
    assert.deepStrictEqual(T.pending(s), [at(1)]);
    assert.deepStrictEqual(T.idleMove(s, at(1)), { type: 'corner', match: false }, 'nor does a quiet player match');
    assert.strictEqual(T.say(s, at(1), { type: 'corner', match: true }), 'Matched the Corner Bet');
    T.act(s, at(1), { type: 'corner', match: true });
    T.act(s, at(2), { type: 'corner', match: false });
    assert.strictEqual(s.phase, 'corner', 'everyone is asked');
    T.act(s, at(3), { type: 'corner', match: false });
    assert.strictEqual(s.phase, 'swap'); assert.strictEqual(s.corners.S, 5);
    assert.deepStrictEqual(s.corner.in, [d, at(1)]);
    // Put the Ace with a player who did not bet: the chips stay.
    const place = (seat) => {
      const all = s.hands.flat().concat(s.spare).filter((c) => c !== 'AS');
      const hands = [0, 1, 2, 3].map((i) => all.slice(i * 10, i * 10 + 10));
      s.spare = all.slice(40);
      if (seat === 'spare') s.spare.push('AS'); else hands[seat].push('AS');
      s.hands = hands;
    };
    place(at(2));
    T.act(s, d, { type: 'swap', take: false });
    assert.deepStrictEqual(s.corner.won, { seat: null, amount: 5 }); assert.strictEqual(s.corners.S, 5);
    assert(s.log.includes('Nobody Who Bet Holds the A♠: 5 Chips Stay on the Corner'));
    assert.strictEqual(T.view(s, at(3)).corner.suit, 'S');
  }
  for (const where of ['dealer', 'matcher', 'spare']) {
    const s = T.create({ players: 4, deals: 4, corners: true }, names(4), C.seeded(11));
    const d = s.dealer, m = (d + 1) % 4;
    T.act(s, d, { type: 'corner', suit: 'D' });
    T.act(s, m, { type: 'corner', match: true });
    T.act(s, (d + 2) % 4, { type: 'corner', match: false }); T.act(s, (d + 3) % 4, { type: 'corner', match: false });
    const all = s.hands.flat().concat(s.spare).filter((c) => c !== 'AD');
    s.hands = [0, 1, 2, 3].map((i) => all.slice(i * 10, i * 10 + 10)); s.spare = all.slice(40);
    // A dealer who swaps for the spare hand plays that hand, so its Ace counts for them.
    if (where === 'matcher') s.hands[m].push('AD'); else s.spare.push('AD');
    const before = s.chips.slice();
    T.act(s, d, { type: 'swap', take: where === 'dealer' });
    const winner = where === 'dealer' ? d : where === 'matcher' ? m : null;
    assert.strictEqual(s.corner.won.seat, winner, where);
    assert.strictEqual(s.corners.D, winner == null ? 2 : 0);
    if (winner != null) assert(s.chips[winner] - before[winner] >= 2);
  }
  {
    // The dealer may leave the corners alone, and then nobody is asked.
    const s = T.create({ players: 3, deals: 4, corners: true }, names(3), C.seeded(4));
    T.act(s, s.dealer, { type: 'corner', suit: null });
    assert.strictEqual(s.phase, 'swap'); assert.strictEqual(s.corner.suit, null);
    assert.strictEqual(s.hands.reduce((a, h) => a + h.length, 0) + s.spare.length, 52);
  }

  // The hearts stakes: the holder is paid, an unwon stake stays, and a quiet dealer keeps their hand.
  {
    const s = T.create({ players: 3, deals: 4 }, names(3), C.seeded(5));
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
  console.log(`tripoley ok  ${deals} deals: chips and cards always add up, leads follow the rules, ${cornerBets} corner bets (${cornerWins} won)`);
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
  assert.throws(() => play(s, '5S'), /too low/);
  assert.throws(() => S.act(s, 0, { type: 'pickup' }), /can play/, 'a player who can play has to');
  play(s, '2S'); assert.strictEqual(s.turn, 1); assert(S.canPlay(s, '4D'), 'anything follows a 2');
  s = table({}, ['TS', '4S'], ['AC', 'KC']);
  play(s, 'TS');
  assert.deepStrictEqual([s.pile.length, s.burnt, s.turn], [0, 3, 0], 'a 10 burns the pile and the same player goes again');
  s = table({ burnAgain: false }, ['TS', '4S'], ['AC']);
  play(s, 'TS'); assert.strictEqual(s.turn, 1);

  // Four of a kind burns, whoever laid them.
  s = table({}, ['9S', '9H', 'KD'], ['4C', '9C', '9D']);
  play(s, '9S', '9H'); assert.deepStrictEqual([s.pile.length, s.turn], [0, 0]);
  assert.throws(() => play(table({}, ['9S', 'KH'], ['4C']), '9S', 'KH'), /same rank/);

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
  assert.throws(() => S.act(table({ style: 'standard' }, ['3S', 'KD'], ['4C']), 0, { type: 'play', cards: ['3S'] }), /too low/);
  s = table({ style: 'standard' }, ['KS', 'AS'], ['4C', '5C']);
  assert(S.view(s, 0).my.mayTake);
  S.act(s, 0, { type: 'pickup' }); assert.deepStrictEqual([s.hands[0].length, s.turn], [4, 1]);
  s = table({ style: 'standard' }, ['KS', 'AS'], []);
  assert.throws(() => S.act(s, 0, { type: 'pickup' }), /nothing to pick up/);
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
  assert.throws(() => S.act(s, 0, { type: 'pickup' }), /Choose a card/);
  assert.throws(() => S.act(s, 0, { type: 'pickup', cards: ['5S', '6S'] }), /same rank/);
  S.act(s, 0, { type: 'pickup', cards: ['5S', '5H'] });
  assert.deepStrictEqual([s.hands[0].sort(), s.up[0], s.turn], [['5H', '5S', 'KC'], ['6S'], 1]);
  s = table({ takeUp: false }, [], ['KC']); s.up[0] = ['5S', '5H', '6S'];
  S.act(s, 0, { type: 'pickup' }); assert.deepStrictEqual([s.hands[0], s.up[0].length], [['KC'], 3]);
  s = table({}, [], ['6C']); s.up[0] = ['5S', '9H'];
  assert.throws(() => S.act(s, 0, { type: 'pickup', cards: ['5S'] }), /can play/);
  // Face-down cards: turned over unseen; one that will not go comes up with the pile.
  s = table({}, [], ['KC']); s.down[0] = ['5S', 'AS'];
  assert.throws(() => S.act(s, 0, { type: 'play', cards: ['AS'] }), /face-down/);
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
  for (const i of [0, 1, 2]) S.act(s, i, i ? S.bot(s, i) : { type: 'ready' });
  assert.deepStrictEqual([s.phase, s.turn], ['play', (s.dealer + 1) % 3]);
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
  assert.throws(() => S.act(s, 2, { type: 'play', cards: ['4H'] }), /not your turn/, 'the next player waits');
  assert.throws(() => S.act(s, 0, { type: 'pass' }), /not your turn/);
  assert.throws(() => S.act(s, 1, { type: 'play', cards: ['4D'] }), /challenge/, 'nothing to challenge with');
  assert.deepStrictEqual(S.idleMove(s, 1), { type: 'pass' });
  S.act(s, 1, { type: 'pass' });
  assert.deepStrictEqual([s.turn, s.grace, S.timed(s)], [2, null, null], 'let go: the miss stands');
  s = ch({}, ['8S', 'KD', 'KH']); play(s, '8S'); S.timeUp(s);
  assert.deepStrictEqual([s.turn, s.grace], [2, null], 'time up: the miss stands');

  s = ch({}, ['8S', 'KD', 'KH']); s.hands[1] = ['8D', '5D', '3D'];
  play(s, '8S');
  assert.deepStrictEqual(S.view(s, 1).challenge.can, ['8D', '3D']);
  assert.throws(() => S.act(s, 1, { type: 'play', cards: ['5D'] }), /Only an 8 or a 3/);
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
  assert.throws(() => S.act(s, 1, { type: 'play', cards: ['3D'] }), /Play an 8 to challenge/);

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
