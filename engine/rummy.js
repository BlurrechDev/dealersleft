// Rummy and Kalooki. A turn is: draw a card (from the stock, or the card on top of the discard
// pile), lay down any melds, then discard one card. A meld is a set (three or four cards of one
// rank) or a run (three or more cards in order in one suit). Cards can be laid off on any meld on
// the table. The first player to get rid of every card wins the hand.
//
// Rummy is the basic game as Pagat writes it up: one pack, the ace low, the winner scores what is
// left in the other hands. Kalooki is the British game ("Kalookie" on Pagat): two packs and two
// Jokers, thirteen cards each, the ace high; a player's first melds must come to 40 points; the
// hand ends on a discard; and everyone else takes what they are left holding as penalty points.
// Settings add two wild Jokers to Rummy, and buying to Kalooki: a discard the next player passes
// over may be bought out of turn by another, who takes a penalty card from the stock with it.
// Rummy for seven or eight is played with two decks shuffled together, as is usual, and a smaller
// table may choose two. Two of the same card are the same string, as they always were in Kalooki,
// so a hand is handled as a list that may hold a card twice (see `without`).
//
// Contract Rummy is the third game here (`make('contract')`): Liverpool, Shanghai or Jamaican
// Kalooki, played over a fixed number of deals, each with a contract (two sets, a set and a run,
// and so on) that a player's first melds must be. Kalooki's first meld of 40 and the contract are
// the same gate (`firstDone`): until it is passed a player may not lay off. Buying is Kalooki's.
//
// Rummy 500 is the fourth (`make('rummy500')`, also called 500 Rum or Pinochle Rummy), as Pagat
// writes it up: melds score for whoever lays them, a card laid off for whoever lays it off, and the
// cards left in a hand count against it; the game is to 500 over as many hands as it takes. Any card
// in the discard pile may be taken, with every card above it, so long as the deepest card taken goes
// straight into a meld or onto one. Thirteen cards each for two players, seven for more; one deck up
// to four players, two for five or more. A Joker on the table stays where it is (no swapping).
//
// The games are one engine. `make('rummy')`, `make('kalooki')`, `make('contract')` and
// `make('rummy500')` give them.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).rummy = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const JOKER = 'XX';
  const isJoker = (c) => c === JOKER;
  const label = (c) => (isJoker(c) ? 'Joker' : C.label(c));
  const labels = (cards) => {
    const t = cards.map(label);
    return t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t[t.length - 1] : t[0];
  };
  function log(s, text) { s.log.push(text); if (s.log.length > 80) s.log.shift(); }
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const RESHUFFLES = 10; // the most times one hand's stock is remade, where it is remade every time

  // ---------- melds ----------
  // A run is kept as its suit, the place of its lowest card and its cards in order; a Joker in it
  // stands for the card that belongs in its place. Places run from 1 (a low ace) to 14 (a high ace).

  // Where a card can sit in a run: an ace is low, high, or either, as the table plays it.
  // Round the corner (Rummy's `ace: 'round'`), a run may go on past the ace to the 2 (Q K A 2):
  // places then run on from 15 (the 2) to 26 (the Queen again), every card has two places 13
  // apart, and a run is kept by the place of its lowest card, 1 to 13, and is 13 cards at most.
  const round = (o) => o.ace === 'round';
  const spots = (card, o) => (round(o) ? (card[0] === 'A' ? [1, 14] : [C.rv(card), C.rv(card) + 13])
    : card[0] !== 'A' ? [C.rv(card)] : o.ace === 'low' ? [1] : o.ace === 'high' ? [14] : [1, 14]);
  // A run may not go round the corner (King, Ace, Two), unless the table plays it so.
  const inRange = (lo, top, o) => (round(o) ? lo >= 1 && lo <= 13 && top - lo <= 12
    : lo >= (o.ace === 'high' ? 2 : 1) && top <= (o.ace === 'low' ? 13 : 14) && !(lo === 1 && top === 14));
  const cardAt = (place, suit) => (place === 1 || place === 14 ? 'A' : C.RANKS[(place > 14 ? place - 13 : place) - 2]) + suit;
  // Round the corner: where a run of these cards, in this order, starts (its lowest place), or null.
  function runAt(list, o) {
    const k = list.findIndex((c) => !isJoker(c));
    if (k < 0 || list.length > 13) return null;
    for (const p of spots(list[k], o)) {
      const lo = p - k;
      if (lo >= 1 && lo <= 13 && list.every((c, i) => isJoker(c) || spots(c, o).includes(lo + i))) return lo;
    }
    return null;
  }

  // What a melded card counts towards a first meld in Kalooki: a Joker counts as the card it stands for.
  const placePts = (place) => (place === 14 ? 11 : place > 14 ? placePts(place - 13) : place >= 10 ? 10 : place);
  // Rummy 500 (`o.scoring === 'melds'`): what a melded card scores for whoever put it down. A Joker or
  // an ace 15, but an ace low in a run (A 2 3) only 1; pictures and tens 10, the rest their number.
  const scoresMelds = (o) => !!o && o.scoring === 'melds';
  const r5At = (m, i) => { const c = m.cards[i]; return isJoker(c) ? 15 : c[0] === 'A' ? (m.kind === 'run' && m.lo + i === 1 ? 1 : 15) : Math.min(10, C.rv(c)); };
  function meldPts(m, o) {
    if (scoresMelds(o)) return m.cards.reduce((t, _, i) => t + r5At(m, i), 0);
    if (m.kind === 'set') return placePts(C.rv(m.rank + 'S')) * m.cards.length;
    return m.cards.reduce((t, _, i) => t + placePts(m.lo + i), 0);
  }

  // ---------- Contract Rummy's three ways of playing ----------
  // deals: each deal's contract, the melds a player's first lay-down must be (a set is three or more
  // of a rank; a run is `min` or more in order in one suit); cards: how many each is dealt, deal by
  // deal. Liverpool is Pagat's Contract Rummy; Shanghai is the ten-deal game as Pagat (Deb Kolsov's
  // list) and most American write-ups give it, eleven cards a deal; Jamaican Kalooki is the ASAJ's
  // tournament rules of 2025, with Pagat's Caribbean Kalooki. The rest of each:
  //   allLast: the last deal's contract takes every card at once, with no discard (Liverpool).
  //   oneJoker: a meld holds one Joker at most (Shanghai). twoReal: a set has two real cards or more,
  //   and apart: no two Jokers side by side in a run (Jamaica). swap: a Joker in a run may be taken
  //   by a player who is down and holds its card, and must go straight back into a meld.
  //   more: once the contract is down, more melds may be laid as well as cards laid off (Jamaica).
  //   suitsApart: the runs of one contract are in different suits (Jamaica; the sets of one contract
  //   are always of different ranks). keepJokers: a Joker may not be discarded. downDraws: once down,
  //   a player draws only from the stock (both Jamaica). reshuffle and double as Kalooki's settings.
  const SET = { kind: 'set', min: 3 }, RUN = { kind: 'run', min: 4 }, runOf = (min) => ({ kind: 'run', min });
  const SEVEN = [[SET, SET], [SET, RUN], [RUN, RUN], [SET, SET, SET], [SET, SET, RUN], [SET, RUN, RUN], [RUN, RUN, RUN]];
  const CONTRACTS = {
    liverpool: {
      name: 'Liverpool', deals: SEVEN, cards: [10, 10, 10, 12, 12, 12, 12], ace: 'both',
      allLast: true, swap: true, reshuffle: 'always', double: false,
      worth: (c) => (isJoker(c) || c[0] === 'A' ? 15 : Math.min(10, C.rv(c))),
    },
    shanghai: {
      name: 'Shanghai', deals: SEVEN.concat([[SET, runOf(10)], [SET, SET, SET, runOf(5)], [runOf(5), runOf(5), runOf(5)]]),
      cards: new Array(10).fill(11), ace: 'high', oneJoker: true, swap: true, reshuffle: 'always', double: false,
      worth: (c) => (isJoker(c) ? 50 : c[0] === 'A' ? 15 : C.rv(c) >= 10 ? 10 : 5),
    },
    jamaica: {
      name: 'Jamaican Kalooki',
      deals: [[SET, SET, SET], [SET, SET, RUN], [SET, RUN, RUN], [RUN, RUN, RUN], [SET, SET, SET, SET], [SET, SET, SET, RUN], [SET, SET, RUN, RUN], [SET, RUN, RUN, RUN], [RUN, RUN, RUN, RUN]],
      cards: [9, 10, 11, 12, 12, 13, 14, 15, 16], ace: 'both',
      twoReal: true, apart: true, more: true, suitsApart: true, keepJokers: true, downDraws: true, reshuffle: 'once', double: true,
      worth: (c) => (isJoker(c) ? 50 : c[0] === 'A' ? ('SC'.includes(c[1]) ? 15 : 1) : Math.min(10, C.rv(c))),
    },
  };
  const rulesOf = (o) => (o && CONTRACTS[o.contracts]) || null;
  const BUYS = 3; // Contract Rummy: discards a player may buy in one deal
  const BUY_MS = 10000; // how long each player offered a discard has to buy it
  const packsFor = (players) => (players <= 4 ? 2 : players <= 6 ? 3 : 4); // and the packs, with two Jokers each
  // A meld as Contract Rummy's rules allow it: runs of four or more, and the Joker rules of the game.
  function allowed(m, cr) {
    const j = m.cards.filter(isJoker).length;
    if (cr.oneJoker && j > 1) return false;
    if (m.kind === 'set') return !cr.twoReal || m.cards.length - j >= 2;
    return m.cards.length >= 4 && !(cr.apart && m.cards.some((c, i) => i && isJoker(c) && isJoker(m.cards[i - 1])));
  }
  // A contract in words: "Two Sets and a Run", "A Set and a Run of Ten" (runs are of four unless said).
  const NUM = ['', 'One', 'Two', 'Three', 'Four'], LEN = { 5: 'Five', 10: 'Ten' };
  function contractText(reqs) {
    const parts = [], sets = reqs.filter((r) => r.kind === 'set').length, runs = {};
    if (sets) parts.push(sets === 1 ? 'a Set' : NUM[sets] + ' Sets');
    reqs.filter((r) => r.kind === 'run').forEach((r) => { runs[r.min] = (runs[r.min] || 0) + 1; });
    for (const min of Object.keys(runs)) parts.push((runs[min] === 1 ? 'a Run' : NUM[runs[min]] + ' Runs') + (LEN[min] ? ' of ' + LEN[min] : ''));
    const t = parts.join(' and ');
    return t[0].toUpperCase() + t.slice(1);
  }
  // The same in the middle of a title: "This Deal’s Contract Is a Set and a Run".
  const contractIs = (reqs) => contractText(reqs).replace(/^A /, 'a ');

  // Every way the given cards make one meld. More than one only when a Joker could go at either
  // end of a run, or three cards with two Jokers could be a set or a run. The highest comes first.
  function shapes(cards, o) {
    const out = [], nat = cards.filter((c) => !isJoker(c)), jok = cards.length - nat.length, cr = rulesOf(o);
    if (cards.length < 3 || !nat.length) return out;
    const suit = nat[0][1];
    if (round(o) && nat.every((c) => c[1] === suit) && cards.length <= 13) {
      // Round the corner: every card has one place in a window of this many starting at lo.
      for (let lo = 1; lo <= 13; lo++) {
        const list = new Array(cards.length).fill(null);
        const ok = nat.every((c) => {
          const i = spots(c, o).map((p) => p - lo).find((x) => x >= 0 && x < list.length);
          if (i == null || list[i]) return false;
          list[i] = c;
          return true;
        });
        if (ok) out.push({ kind: 'run', suit, lo, cards: list.map((c) => c || JOKER) });
      }
      out.sort((a, b) => b.lo - a.lo);
    } else if (nat.every((c) => c[1] === suit) && nat.filter((c) => c[0] === 'A').length <= 1) {
      const hasAce = nat.some((c) => c[0] === 'A');
      for (const acePlace of hasAce ? spots('A' + suit, o) : [0]) {
        const ps = nat.map((c) => (c[0] === 'A' ? acePlace : C.rv(c))).sort((a, b) => a - b);
        if (ps.some((p, i) => i && p === ps[i - 1])) continue;
        const spare = jok - (ps[ps.length - 1] - ps[0] + 1 - ps.length); // Jokers left once the gaps are filled
        for (let below = 0; below <= spare; below++) {
          const lo = ps[0] - below, top = ps[ps.length - 1] + spare - below;
          if (!inRange(lo, top, o) || out.some((m) => m.lo === lo)) continue;
          const list = [];
          for (let p = lo; p <= top; p++) list.push(ps.includes(p) ? cardAt(p, suit) : JOKER);
          out.push({ kind: 'run', suit, lo, cards: list });
        }
      }
      out.sort((a, b) => b.lo - a.lo);
    }
    // A set is three or four of one rank, each of a different suit (in Contract Rummy, three or more of
    // a rank, any suits).
    if (cr ? nat.every((c) => c[0] === nat[0][0])
      : cards.length <= 4 && nat.every((c) => c[0] === nat[0][0]) && new Set(nat.map((c) => c[1])).size === nat.length) {
      out.push({ kind: 'set', rank: nat[0][0], cards: nat.concat(new Array(jok).fill(JOKER)) });
    }
    return cr ? out.filter((m) => allowed(m, cr)) : out;
  }

  // Putting cards from the hand onto a meld that is already down. One card is laid off (on the end
  // of a run, or as the next suit of a set), or takes the place of a Joker in a run, which comes
  // back to the hand. Two cards onto a three-card set that has a Joker complete it and free the Joker.
  // Several cards may be laid off on one meld at once, where they go on it one after another (A♥ and
  // 6♥ on 2–5♥, or 6♥ and 7♥): then `ends` says how many went on the low and the high end of a run.
  // Returns { how: 'layoff' | 'swap', meld } with the meld as it would then be, or null.
  // (Rummy 500: a Joker once melded stands for its card for good, so there is no swapping.)
  function place(m, cards, o) {
    const r = placeAny(m, cards, o) || (cards.length > 1 ? placeMany(m, cards, o) : null);
    return r && r.how === 'swap' && scoresMelds(o) ? null : r;
  }
  // Cards laid off one by one on the same meld, in whatever order lets every one of them go on (none
  // taking a Joker's place). Tried every way, as a Joker may go at either end; hands are short.
  function placeMany(m, cards, o) {
    let tries = 0;
    const go = (meld, left, ends) => {
      if (!left.length) return { how: 'layoff', meld, ends };
      if (++tries > 5000) return null;
      for (let i = 0; i < left.length; i++) {
        if (left.indexOf(left[i]) !== i) continue; // (two of the same card: once is enough)
        const r = placeAny(meld, [left[i]], o);
        if (!r || r.how !== 'layoff') continue;
        const more = go(r.meld, left.slice(0, i).concat(left.slice(i + 1)), r.end ? Object.assign({}, ends, { [r.end]: ends[r.end] + 1 }) : ends);
        if (more) return more;
      }
      return null;
    };
    return go(m, cards, { lo: 0, hi: 0 });
  }
  function placeAny(m, cards, o) {
    const cr = rulesOf(o);
    if (cr) return placeContract(m, cards, o, cr);
    const jokersIn = m.cards.filter(isJoker).length;
    if (m.kind === 'set') {
      const suits = m.cards.filter((c) => !isJoker(c)).map((c) => c[1]);
      const fits = (c) => !isJoker(c) && c[0] === m.rank && !suits.includes(c[1]);
      if (cards.length === 1 && m.cards.length < 4 && (isJoker(cards[0]) || fits(cards[0]))) {
        return { how: 'layoff', meld: Object.assign({}, m, { cards: m.cards.concat(cards) }) };
      }
      if (cards.length === 2 && m.cards.length === 3 && jokersIn && cards.every(fits) && cards[0][1] !== cards[1][1]) {
        const kept = m.cards.filter((c) => !isJoker(c)).concat(cards, new Array(jokersIn - 1).fill(JOKER));
        return { how: 'swap', meld: Object.assign({}, m, { cards: kept }) };
      }
      return null;
    }
    if (cards.length !== 1) return null;
    const c = cards[0], top = m.lo + m.cards.length - 1;
    // `end`: which end of the run the card went on (Kalooki may limit how many go on one end in a turn).
    const above = () => ({ how: 'layoff', end: 'hi', meld: Object.assign({}, m, { cards: m.cards.concat(c) }) });
    const below = () => ({ how: 'layoff', end: 'lo', meld: Object.assign({}, m, { lo: m.lo - 1, cards: [c].concat(m.cards) }) });
    if (round(o)) {
      if (!isJoker(c) && c[1] !== m.suit) return null;
      if (runAt(m.cards.concat(c), o) != null) return above();
      const lo = runAt([c].concat(m.cards), o);
      if (lo != null) return { how: 'layoff', end: 'lo', meld: Object.assign({}, m, { lo, cards: [c].concat(m.cards) }) };
      const i = isJoker(c) ? -1 : m.cards.findIndex((x, k) => isJoker(x) && spots(c, o).includes(m.lo + k));
      if (i < 0) return null;
      const list = m.cards.slice(); list[i] = c;
      return { how: 'swap', meld: Object.assign({}, m, { cards: list }) };
    }
    if (isJoker(c)) return inRange(m.lo, top + 1, o) ? above() : inRange(m.lo - 1, top, o) ? below() : null;
    if (c[1] !== m.suit) return null;
    for (const p of spots(c, o)) {
      if (p === top + 1 && inRange(m.lo, p, o)) return above();
      if (p === m.lo - 1 && inRange(p, top, o)) return below();
      if (p >= m.lo && p <= top && isJoker(m.cards[p - m.lo])) {
        const list = m.cards.slice(); list[p - m.lo] = c;
        return { how: 'swap', meld: Object.assign({}, m, { cards: list }) };
      }
    }
    return null;
  }

  // Contract Rummy: one card at a time, on the end of a run or onto a set of its rank (any suit, any
  // number); a Joker taken from a run only where the game allows, never from a set.
  function placeContract(m, cards, o, cr) {
    if (cards.length !== 1) return null;
    const c = cards[0], ways = [];
    if (m.kind === 'set') {
      if (isJoker(c) || c[0] === m.rank) ways.push({ how: 'layoff', meld: Object.assign({}, m, { cards: m.cards.concat(c) }) });
    } else if (isJoker(c) || c[1] === m.suit) {
      const top = m.lo + m.cards.length - 1;
      for (const p of isJoker(c) ? [top + 1, m.lo - 1] : spots(c, o)) {
        if (p === top + 1 && inRange(m.lo, p, o)) ways.push({ how: 'layoff', end: 'hi', meld: Object.assign({}, m, { cards: m.cards.concat(c) }) });
        else if (p === m.lo - 1 && inRange(p, top, o)) ways.push({ how: 'layoff', end: 'lo', meld: Object.assign({}, m, { lo: p, cards: [c].concat(m.cards) }) });
        else if (cr.swap && !isJoker(c) && p >= m.lo && p <= top && isJoker(m.cards[p - m.lo])) {
          const list = m.cards.slice(); list[p - m.lo] = c;
          ways.push({ how: 'swap', meld: Object.assign({}, m, { cards: list }) });
        }
      }
    }
    return ways.find((r) => allowed(r.meld, cr)) || null;
  }

  // Take the given cards out of a list (which may hold two of the same card). Returns the rest,
  // or null if they are not all there.
  function without(list, cards) {
    const rest = list.slice();
    for (const c of cards) {
      const i = rest.indexOf(c);
      if (i < 0) return null;
      rest.splice(i, 1);
    }
    return rest;
  }

  // Rummy 500: can this card go straight into a meld, with the cards it comes with (`cards`, the card
  // among them), or onto a meld on the table, leaving a card for the discard where going out needs
  // one? A meld of any length holds three cards in a row or of a rank with the card in them, so two
  // partners are enough to look for, among the cards near it.
  function usable(cards, d, melds, o) {
    // (Going out only on a discard, a card must be left over once the card has gone down.)
    const back = o.lastDiscard ? 1 : 0;
    if (melds.some((m) => { const r = place(m, [d], o); return r && (r.how === 'swap' || cards.length - 1 >= back); })) return true;
    const rest = without(cards, [d]);
    if (!rest || cards.length - 3 < back) return false;
    const near = rest.filter((c) => isJoker(c) || isJoker(d) || c[0] === d[0]
      || (c[1] === d[1] && spots(c, o).some((p) => spots(d, o).some((q) => Math.abs(p - q) <= 2))));
    for (let a = 0; a < near.length; a++) for (let b = a + 1; b < near.length; b++) if (shapes([d, near[a], near[b]], o).length) return true;
    return false;
  }

  // ---------- the four games ----------

  const VARIANTS = {
    rummy: {
      name: 'Rummy', min: 2, max: 8, oneDeck: 6, // one deck deals to six at most; seven or eight need two
      base: { players: 4, target: 100, scoring: 'winner', ace: 'low', double: true, lastDiscard: false, jokers: false, decks: 1, layoff: 'any', reshuffle: 'once' },
      aces: ['low', 'both', 'round'], targets: [50, 100, 150, 250],
    },
    kalooki: {
      name: 'Kalooki', min: 2, max: 5,
      base: { players: 4, limit: 150, open: 40, ace: 'high', double: true, ending: 'first', buying: false, reshuffle: 'once', buyBack: false, twoEnds: false, call: false },
      aces: ['high', 'both'], limits: [100, 150, 300],
    },
    contract: {
      name: 'Contract Rummy', min: 3, max: 8,
      base: { players: 4, contracts: 'liverpool' },
      aces: ['both', 'high'],
    },
    rummy500: {
      name: 'Rummy 500', min: 2, max: 8,
      base: { players: 4, target: 500, jokers: false, lastDiscard: false, topCard: 'use' },
      aces: ['both'], targets: [250, 500],
    },
  };

  function make(id) {
    const V = VARIANTS[id], kal = id === 'kalooki', con = id === 'contract', r5 = id === 'rummy500';
    const gated = kal || con; // a first meld to make before laying off: 40 points, or the deal's contract
    const defaults = Object.assign({}, V.base);
    // The decks a table of this many needs (Rummy only: Kalooki always has two).
    const decksFor = V.oneDeck ? (players) => (players > V.oneDeck ? 2 : 1) : null;

    function normalise(opts) {
      const o = Object.assign({}, V.base, opts || {});
      o.players = Math.max(V.min, Math.min(V.max, Math.round(Number(o.players)) || V.base.players));
      if (!V.aces.includes(o.ace)) o.ace = V.base.ace;
      o.double = o.double !== false;
      // Settings added later (7 December 2026). A game saved before them has none in its rules, and
      // the rules below test for the new choice itself, so a missing one plays as it always did.
      o.reshuffle = o.reshuffle === 'always' ? 'always' : 'once';
      if (con) {
        // The way of playing sets everything else; these are kept in the rules for the shared code.
        if (!Object.prototype.hasOwnProperty.call(CONTRACTS, o.contracts)) o.contracts = V.base.contracts;
        const cr = CONTRACTS[o.contracts];
        o.ace = cr.ace; o.double = cr.double; o.reshuffle = cr.reshuffle;
        o.lastDiscard = false; o.scoring = 'penalty'; o.buying = true; o.open = 0;
      } else if (r5) {
        // Rummy 500: the ace high or low (never round the corner), no bonus for going out in one go,
        // and the decks the table needs: one up to four players, two for five or more.
        o.ace = 'both'; o.double = false; o.scoring = 'melds'; o.open = 0; o.layoff = 'any';
        o.decks = o.players >= 5 ? 2 : 1;
        o.jokers = o.jokers === true; o.lastDiscard = o.lastDiscard === true;
        o.target = V.targets.includes(Number(o.target)) ? Number(o.target) : V.base.target;
        // 'use': the top discard taken alone must go straight into a meld too, as the deepest card of
        // any take must; 'free': it may be kept (but not thrown back the same turn).
        o.topCard = o.topCard === 'free' ? 'free' : 'use';
      } else if (kal) {
        o.limit = V.limits.includes(Number(o.limit)) ? Number(o.limit) : V.base.limit;
        o.open = Number(o.open) === 51 ? 51 : 40;
        if (!['first', 'last'].includes(o.ending)) o.ending = 'first';
        o.lastDiscard = true; o.scoring = 'penalty';
        o.buying = o.buying === true;
        o.buyBack = o.buyBack === true; o.twoEnds = o.twoEnds === true; o.call = o.call === true;
      } else {
        o.jokers = o.jokers === true;
        // A game saved before there was a choice has no decks: it was one.
        o.decks = Math.max(decksFor(o.players), Number(o.decks) === 2 ? 2 : 1);
        // What the player chose on the new-game page themselves (see deckChoice in room.js).
        if (o.decksChosen !== 1 && o.decksChosen !== 2) delete o.decksChosen;
        o.target = V.targets.includes(Number(o.target)) ? Number(o.target) : V.base.target;
        if (!['winner', 'penalty'].includes(o.scoring)) o.scoring = 'winner';
        o.lastDiscard = o.lastDiscard === true;
        o.layoff = o.layoff === 'melded' ? 'melded' : 'any';
        o.open = 0;
      }
      return o;
    }
    const seats = (opts) => normalise(opts).players;

    // What a card left in the hand costs.
    function worth(c, o) {
      if (con) return rulesOf(o).worth(c);
      if (isJoker(c)) return 15;
      const r = C.rv(c);
      if (r === 14) return kal ? 11 : o.ace === 'both' || o.ace === 'round' ? 15 : 1;
      return r >= 10 ? 10 : r;
    }
    const handWorth = (hand, o) => hand.reduce((t, c) => t + worth(c, o), 0);
    const handSize = (n) => (kal ? 13 : r5 ? (n === 2 ? 13 : 7) : n === 2 ? 10 : n <= 4 ? 7 : 6);
    const handName = (s) => (con ? 'Deal ' + (s.stage + 1) : 'Hand ' + s.handNo);
    // Contract Rummy: this deal's contract, and whether it is the last deal.
    const contractOf = (s) => rulesOf(s.opts).deals[s.stage];
    const lastDeal = (s) => s.stage === rulesOf(s.opts).deals.length - 1;
    const inPlay = (s) => s.names.map((_, i) => i).filter((i) => !s.gone[i]);
    function after(s, seat) {
      for (let k = 1; k <= s.n; k++) { const i = (seat + k) % s.n; if (!s.gone[i]) return i; }
      return seat;
    }

    function create(opts, names, rng) {
      opts = normalise(opts);
      rng = rng || Math.random;
      const n = names.length;
      const s = {
        game: id, opts, names: names.slice(), n, rng, log: [],
        scores: new Array(n).fill(0), gone: new Array(n).fill(false),
        dealer: Math.floor(rng() * n), handNo: 0, winners: null,
      };
      if (con) s.stage = 0; // the deal being played, from 0: its contract and how many cards are dealt
      deal(s);
      return s;
    }

    function deal(s) {
      s.handNo++;
      // (Contract Rummy: two packs and four Jokers for up to four players, three packs and six Jokers
      // for five or six, four and eight for seven or eight, so that the stock lasts.)
      const packs = con ? packsFor(s.n) : 1;
      const deck = con ? C.deck(packs).concat(new Array(packs * 2).fill(JOKER))
        : kal ? C.deck(2).concat([JOKER, JOKER]) : C.deck(s.opts.decks).concat(s.opts.jokers ? [JOKER, JOKER] : []);
      C.shuffle(deck, s.rng);
      const size = con ? rulesOf(s.opts).cards[s.stage] : handSize(inPlay(s).length);
      s.hands = s.names.map((_, i) => (s.gone[i] ? [] : deck.splice(0, size)));
      s.discard = [deck.pop()];
      s.stock = deck;
      s.melds = [];
      s.opened = s.names.map(() => !gated); // Kalooki: has made a first meld of 40 or more; Contract Rummy: has laid the contract
      s.down = s.names.map(() => false);  // has put cards on the table in an earlier turn of this hand
      s.reused = 0; s.handResult = null; s.auto = 0;
      s.discarder = null; s.buys = s.names.map(() => 0);
      s.uncalled = s.names.map(() => false); // Kalooki, calling: ended their last turn on three cards or fewer without saying so
      s.phase = 'draw'; s.turn = after(s, s.dealer);
      clearTurn(s);
      log(s, `${handName(s)}: ${s.names[s.dealer]} Deals`);
    }

    function clearTurn(s) {
      s.took = null;   // the card taken from the discard pile this turn
      s.drew = null;   // the card drawn this turn, shown only to the player who drew it
      s.snap = null;   // the hand and the table as they were just after the draw, for taking cards back
      s.dirty = false; // cards have gone down since then
      s.turnPts = 0;   // Kalooki: what this turn's first melds come to so far
      s.loose = 0;     // Jokers taken off the table this turn, which must go straight back into a meld
      s.pass = false;  // the computer has given up on melding this turn
      s.bought = false; // Kalooki: the discard passed over at the start of this turn has been offered for buying
      s.buy = null;     // Kalooki: the offer in progress, { card, drawer, queue }
      s.ends = {};      // Kalooki, two cards an end: cards laid off this turn on each end of each run ('3hi')
      s.met = false;    // Contract Rummy: the contract has been laid this turn
      if (r5) { s.taken = null; s.owe = false; } // Rummy 500: the cards taken from the discard pile; the deepest (`took`) still to be used
    }
    const snapshot = (s, seat) => { s.snap = clone(Object.assign({ hand: s.hands[seat], melds: s.melds, opened: s.opened[seat] }, r5 ? { owe: s.owe } : null)); s.dirty = false; };
    // Rummy 500: what each player has put down this hand, card by card: their melds, and the cards
    // they laid off on anyone's (`own` says whose each card is).
    function meldedBy(s) {
      const out = s.names.map(() => 0);
      for (const m of s.melds) m.cards.forEach((_, i) => { out[m.own ? m.own[i] : m.by] += r5At(m, i); });
      return out;
    }

    // The first meld, made this turn: Kalooki's melds worth 40 (or 51) between them, or the deal's
    // whole contract in Contract Rummy. (Rummy has none: its `open` is nought.)
    const firstDone = (s) => (con ? !!s.met : s.turnPts >= s.opts.open);
    // The melds laid this turn: those put down since the draw.
    const turnMelds = (s) => (s.snap ? s.melds.slice(s.snap.melds.length) : []);

    // Has this player made their first meld, counting what they have put down this turn?
    function isOpen(s, seat) {
      // Rummy: open from the start, unless laying off waits for a meld of the player's own.
      if (!gated) return s.opts.layoff !== 'melded' || s.melds.some((m) => m.by === seat);
      if (s.opened[seat]) return true;
      if (s.turn !== seat || s.phase !== 'play' || !firstDone(s)) return false;
      // Kalooki: a card taken from the discard pile before a first meld has to be part of that meld.
      return con || !s.took || turnMelds(s).some((m) => m.cards.includes(s.took));
    }

    // Contract Rummy: why these melds, laid this turn, cannot all be part of the deal's contract, or
    // null if they can. Each run goes against the shortest runs the contract asks for that it is long
    // enough for, so that one long run never takes the place a short one could have filled.
    function misfit(laid, reqs, cr) {
      const sets = laid.filter((m) => m.kind === 'set'), runs = laid.filter((m) => m.kind === 'run');
      const wantSets = reqs.filter((r) => r.kind === 'set').length;
      const wantRuns = reqs.filter((r) => r.kind === 'run').map((r) => r.min).sort((a, b) => a - b);
      const text = contractIs(reqs);
      if (sets.length > wantSets) return wantSets ? `This Deal’s Contract Is ${text}: there is no room in it for another set.` : `This Deal’s Contract Is ${text}: there is no set in it.`;
      if (runs.length > wantRuns.length) return wantRuns.length ? `This Deal’s Contract Is ${text}: there is no room in it for another run.` : `This Deal’s Contract Is ${text}: there is no run in it.`;
      if (new Set(sets.map((m) => m.rank)).size < sets.length) return 'The Sets of One Contract Must Be of Different Ranks';
      if (cr.suitsApart && new Set(runs.map((m) => m.suit)).size < runs.length) return 'The Runs of One Contract Must Be in Different Suits';
      const lens = runs.map((m) => m.cards.length).sort((a, b) => a - b), short = lens.findIndex((n, i) => n < wantRuns[i]);
      if (short >= 0) return `A Run in This Deal’s Contract Must Be ${wantRuns[short]} Cards or More`;
      return null;
    }
    // What is left of the contract to lay, once these melds are down (they fit it: see misfit).
    function leftOf(reqs, laid) {
      const left = reqs.slice();
      for (const m of laid.slice().sort((a, b) => b.cards.length - a.cards.length)) {
        let at = -1;
        left.forEach((r, i) => { if (r.kind === m.kind && r.min <= m.cards.length && (at < 0 || r.min > left[at].min)) at = i; });
        if (at >= 0) left.splice(at, 1);
      }
      return left;
    }

    // Kalooki, calling: a player who ended their last turn on three cards or fewer without saying so
    // may not go out on this one.
    const barred = (s, seat) => s.opts.call === true && !!s.uncalled && !!s.uncalled[seat];
    const NOT_CALLED = 'You Cannot Go Out This Turn: you did not call your last cards.';

    // Why the turn cannot end on this discard yet, or null if it can.
    function blocked(s, seat, card) {
      const hand = s.hands[seat], o = s.opts;
      if (!hand.includes(card)) return 'You Do Not Hold That Card';
      if (hand.length === 1 && barred(s, seat)) return NOT_CALLED;
      if (s.loose > 0) return 'Meld the Joker First: the Joker you took has to go into a meld this turn.';
      if (r5 && s.owe) return `Meld the ${label(s.took)} First: a card taken from the discard pile is used at once.`;
      if (kal && !s.opened[seat]) {
        if (s.turnPts > 0 && s.turnPts < o.open) return `Your First Melds Must Come to ${o.open} or More: these come to ${s.turnPts}.`;
        if (s.took && !isOpen(s, seat)) return 'Meld the Top Discard First: before your first meld, it can only be taken to meld it at once.';
      }
      if (con) {
        const cr = rulesOf(o);
        if (!s.opened[seat] && !s.met && turnMelds(s).length) return `This Deal’s Contract Is ${contractIs(contractOf(s))}: lay all of it, or take your cards back.`;
        if (cr.allLast && lastDeal(s) && s.dirty) return 'You Go Out All at Once in the Last Deal: lay down every card, with no discard, or take your cards back.';
        if (cr.keepJokers && isJoker(card) && hand.some((c) => !isJoker(c))) return 'A Joker Cannot Be Discarded';
      }
      // (With two decks, a player holding the card twice may discard the one they already had.)
      // (Nor its twin from a second deck: that would be a turn where nothing changed. Unless the hand
      // is nothing but that card, its twins with it: then there is no other way out of the turn.)
      // (Rummy 500: after taking more than one card from the pile, any card may be thrown, the old top card too.)
      // (Kalooki: only a twin the player already held, not the card taken itself: counted in the hand as
      // it was just after the draw, so a copy melded since leaves the other free to go.)
      const twin = kal && (s.snap ? s.snap.hand : s.hands[seat]).filter((c) => c === card).length > 1;
      if (!twin && s.took === card && !(r5 && s.taken && s.taken.length > 1) && !s.hands[seat].every((c) => c === card)) return 'You Cannot Discard the Card You Have Just Taken';
      return null;
    }

    // When the stock is gone the discard pile, all but its top card, is shuffled to make a new
    // one. That happens once a hand; the second time the stock runs out, the hand is over. Where
    // the table reshuffles every time, it is remade as often as it runs out, up to RESHUFFLES times
    // (so that a hand nobody can go out of still ends), and then the hand is over as before.
    function refill(s) {
      if (s.reused >= (s.opts.reshuffle === 'always' ? RESHUFFLES : 1) || s.discard.length < 2) return false;
      const top = s.discard.pop();
      s.stock = C.shuffle(s.discard, s.rng);
      s.discard = [top];
      s.reused++;
      log(s, 'The Stock Has Run Out: The Discard Pile Is Shuffled to Make a New One');
      return true;
    }

    // Kalooki buying: who may be offered the discard the drawer has passed over, in turn from the
    // drawer's left. Not the drawer, nor whoever threw it; and only a player it could help (it
    // makes a meld with two of their cards, or goes on a meld once they have opened), so that
    // nobody is asked about every card.
    function buyers(s, drawer) {
      const top = s.discard[s.discard.length - 1], o = s.opts;
      if (!top || s.stock.length < 2) return [];
      const thrower = s.discarder;
      const out = [];
      for (let k = 1; k < s.n; k++) {
        const i = (drawer + k) % s.n;
        if (s.gone[i] || i === thrower || i === drawer) continue;
        // Contract Rummy: three buys a deal at most, and none once your contract is down.
        if (con && (s.opened[i] || s.buys[i] >= BUYS)) continue;
        if (helps(s, i, top)) out.push(i);
      }
      return out;
    }
    function helps(s, seat, card) {
      const hand = s.hands[seat], o = s.opts;
      // Contract Rummy: a card that brings the player nearer their contract.
      if (con) return shortBy(hand.concat(card), contractOf(s), o) < shortBy(hand, contractOf(s), o);
      for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) {
        if (shapes([hand[a], hand[b], card], o).length) return true;
      }
      return s.opened[seat] && s.melds.some((m) => place(m, [card], o));
    }
    // The drawer goes on with the stock draw they asked for, once the offer is settled.
    function resumeDraw(s) {
      const drawer = s.buy.drawer;
      s.buy = null; s.bought = true; s.phase = 'draw'; s.turn = drawer;
      return act(s, drawer, { type: 'draw', from: 'stock' });
    }

    function act(s, seat, a) {
      if (s.phase === 'buy') {
        if (seat !== s.turn) throw new Error('It Is Not Your Turn to Buy');
        if (!a || a.type !== 'buy') throw new Error('Buy the Discard or Let It Go');
        const b = s.buy, name = s.names[seat];
        if (a.take === true) {
          const card = s.discard.pop(), penalty = s.stock.pop();
          s.hands[seat].push(card, penalty);
          s.buys[seat]++;
          log(s, `${name} Buys the ${label(card)}, With a Penalty Card From the Stock`);
          return resumeDraw(s);
        }
        // (Letting it go is not told: who was offered it would say whose hand it suits.)
        if (b.queue.length) { s.turn = b.queue.shift(); s.buyNo = (s.buyNo || 0) + 1; return; }
        return resumeDraw(s);
      }
      if (s.phase !== 'draw' && s.phase !== 'play') throw new Error('The Hand Is Over');
      if (seat !== s.turn) throw new Error('It Is Not Your Turn');
      const hand = s.hands[seat], o = s.opts, name = s.names[seat];
      const type = a && a.type;
      if (type === 'draw') {
        if (s.phase !== 'draw') throw new Error('You Have Already Drawn');
        let card;
        if (a.from !== 'discard' && gated && o.buying && !s.bought) {
          // The discard is passed over: it is offered to whoever could use it, before the draw.
          const queue = buyers(s, seat);
          s.bought = true;
          if (queue.length) {
            s.buy = { card: s.discard[s.discard.length - 1], drawer: seat, queue: queue.slice(1) };
            s.phase = 'buy'; s.turn = queue[0]; s.buyNo = (s.buyNo || 0) + 1;
            return;
          }
        }
        if (a.from === 'discard' && r5) {
          // Rummy 500: any card in the pile, with every card above it; the deepest must be used at once.
          const top = s.discard.length - 1, at = a.at == null ? top : Math.floor(Number(a.at));
          if (top < 0) throw new Error('There Is No Card to Take');
          if (!(at >= 0 && at <= top)) throw new Error('No Such Card in the Discard Pile');
          const taken = s.discard.slice(at), deep = taken[0], owe = at < top || o.topCard !== 'free';
          if (owe && !usable(hand.concat(taken), deep, s.melds, o)) {
            throw new Error(o.lastDiscard && usable(hand.concat(taken), deep, s.melds, Object.assign({}, o, { lastDiscard: false }))
              ? `You Cannot Take the ${label(deep)}: it has to go straight into a meld, with a card kept back for your discard, and that would leave none.`
              : `You Cannot Take the ${label(deep)}: it has to go straight into a meld, and it would not go into one.`);
          }
          s.discard.length = at;
          hand.push(...taken);
          s.took = deep; s.taken = taken; s.owe = owe; s.drew = deep; s.phase = 'play';
          log(s, taken.length > 1 ? `${name} Takes the ${label(deep)} and the ${taken.length > 2 ? taken.length - 1 + ' Cards' : 'Card'} Above It` : `${name} Takes the ${label(deep)}`);
          snapshot(s, seat);
          return;
        }
        if (a.from === 'discard') {
          if (!s.discard.length) throw new Error('There Is No Card to Take');
          if (con && s.opened[seat] && rulesOf(o).downDraws) throw new Error('Draw From the Stock: your contract is down, so you cannot take the discard.');
          card = s.discard.pop(); s.took = card;
          log(s, `${name} Takes the ${label(card)}`);
        } else {
          // (Rummy 500: an empty stock is never remade; wanting to draw from it ends the hand.)
          if (!s.stock.length && (r5 || !refill(s))) return endHand(s, null);
          card = s.stock.pop();
          log(s, `${name} Draws`);
        }
        hand.push(card); s.drew = card; s.phase = 'play';
        snapshot(s, seat);
        return;
      }
      if (s.phase !== 'play') throw new Error('Draw a Card First');
      const list = (x) => (Array.isArray(x) ? x.filter((c) => typeof c === 'string') : typeof x === 'string' ? [x] : []);
      if (type === 'meld') {
        const cards = list(a.cards), rest = without(hand, cards);
        if (!rest || !cards.length) throw new Error('You Do Not Hold Those Cards');
        const ways = shapes(cards, o);
        if (!ways.length) throw new Error('Those Cards Do Not Make a Set or a Run');
        const m = a.kind ? ways.find((w) => w.kind === a.kind && (w.kind === 'set' || a.lo == null || w.lo === a.lo)) : ways[0];
        if (!m) throw new Error('Those Cards Do Not Make That Meld');
        if (o.lastDiscard && !rest.length) throw new Error('Keep One Card Back: you go out by discarding your last card.');
        if (!rest.length && barred(s, seat)) throw new Error(NOT_CALLED);
        if (r5 && s.owe && !cards.includes(s.took)) throw new Error(`Meld the ${label(s.took)} First: a card taken from the discard pile is used at once.`);
        let meets = false;
        if (con) {
          // The first melds of a deal are its contract, all laid in one turn; after that, laying off only
          // (Jamaican Kalooki: more melds too).
          const cr = rulesOf(o);
          if (s.opened[seat] || s.met) {
            if (!cr.more) throw new Error('Your Contract Is Down: now you may only lay off.');
          } else {
            const laid = turnMelds(s).concat(m), why = misfit(laid, contractOf(s), cr);
            if (why) throw new Error(why);
            meets = laid.length === contractOf(s).length;
            if (!rest.length && !meets) throw new Error('Lay the Rest of Your Contract First');
          }
        }
        s.hands[seat] = rest;
        m.by = seat; s.melds.push(m); s.dirty = true;
        if (r5) { m.own = m.cards.map(() => seat); s.owe = false; }
        if (meets) s.met = true;
        s.loose = Math.max(0, s.loose - cards.filter(isJoker).length);
        if (!s.opened[seat]) s.turnPts += meldPts(m);
        log(s, `${name} Melds ${labels(m.cards)}`);
        if (!rest.length) goOut(s, seat);
        return;
      }
      if (type === 'layoff') {
        const cards = list(a.cards || a.card), rest = without(hand, cards), m = Number.isInteger(a.meld) ? s.melds[a.meld] : null; // (a meld is named by its number, and by nothing else: "constructor" names something every list has)
        if (!rest || !cards.length) throw new Error('You Do Not Hold Those Cards');
        if (!m) throw new Error('No Such Meld');
        if (r5 && s.owe && !cards.includes(s.took)) throw new Error(`Use the ${label(s.took)} First: a card taken from the discard pile is used at once.`);
        if (!isOpen(s, seat)) {
          throw new Error(con ? `Lay Down Your Contract First: ${contractText(contractOf(s)).toLowerCase()}.`
            : kal ? `Lay Down Melds of Your Own Worth ${o.open} or More First` : 'Lay Down a Meld of Your Own First');
        }
        const r = place(m, cards, o);
        if (!r) throw new Error(cards.length > 1 ? 'Those Cards Do Not Go There' : 'That Card Does Not Go There');
        const end = r.end && o.twoEnds === true ? a.meld + r.end : null;
        if (end && (s.ends || {})[end] >= 2) throw new Error('Two Cards at Most Go on One End of a Run in a Turn');
        // (Several at once: each end of the run counted as if they had gone on one by one.)
        if (r.ends && o.twoEnds === true && ['lo', 'hi'].some((e) => ((s.ends || {})[a.meld + e] || 0) + r.ends[e] > 2)) throw new Error('Two Cards at Most Go on One End of a Run in a Turn');
        if (r.how === 'swap') rest.push(JOKER);
        if (o.lastDiscard && !rest.length) throw new Error('Keep One Card Back: you go out by discarding your last card.');
        if (!rest.length && barred(s, seat)) throw new Error(NOT_CALLED);
        if (end) { s.ends = s.ends || {}; s.ends[end] = (s.ends[end] || 0) + 1; }
        if (r.ends && o.twoEnds === true) { s.ends = s.ends || {}; for (const e of ['lo', 'hi']) if (r.ends[e]) s.ends[a.meld + e] = (s.ends[a.meld + e] || 0) + r.ends[e]; }
        s.hands[seat] = rest;
        // (Rummy 500: the card laid off is the player's own, wherever it goes.)
        if (r5 && r.ends) {
          const low = r.ends.lo;
          r.meld.own = new Array(low).fill(seat).concat(m.own, new Array(cards.length - low).fill(seat));
          s.owe = false;
        } else if (r5) { r.meld.own = r.end === 'lo' ? [seat].concat(m.own) : m.own.concat(seat); s.owe = false; }
        s.melds[a.meld] = r.meld; s.dirty = true;
        s.opened[seat] = true;
        if (r.how === 'swap') {
          s.loose++;
          log(s, `${name} Swaps ${cards.length > 1 ? 'the ' + labels(cards) : 'the ' + label(cards[0])} for a Joker`);
        } else {
          s.loose = Math.max(0, s.loose - cards.filter(isJoker).length);
          log(s, `${name} Lays Off the ${labels(cards)}`);
        }
        if (!rest.length) goOut(s, seat);
        return;
      }
      if (type === 'undo') {
        if (s.dirty) {
          s.hands[seat] = s.snap.hand.slice();
          s.melds = clone(s.snap.melds);
          s.opened[seat] = s.snap.opened;
          s.turnPts = 0; s.loose = 0; s.dirty = false; s.ends = {}; s.met = false;
          if (r5) s.owe = !!s.snap.owe;
          log(s, `${name} Takes Their Cards Back`);
          // Out of time with cards down: the turn is played out in the same move, so it costs one strike.
          if (a.idle) { act(s, seat, idleMove(s, seat)); return; }
        } else if (r5 && s.owe) {
          // Rummy 500: cards taken from the pile whose deepest has not gone down go back where they were.
          s.hands[seat] = without(hand, s.taken);
          s.discard.push(...s.taken);
          log(s, `${name} Puts ${s.taken.length > 1 ? 'the Cards' : 'the ' + label(s.took)} Back`);
          const pass = s.pass || a.pass === true;
          clearTurn(s); s.pass = pass; s.phase = 'draw';
          if (a.idle) idleTurn(s, seat);
          return;
        } else if (kal && s.took && !s.opened[seat]) {
          // A discard taken for a first meld that did not come off goes back where it was.
          s.hands[seat] = without(hand, [s.took]);
          s.discard.push(s.took);
          log(s, `${name} Puts the ${label(s.took)} Back`);
          const pass = s.pass || a.pass === true;
          clearTurn(s); s.pass = pass; s.phase = 'draw';
          if (a.idle) idleTurn(s, seat);
          return;
        } else throw new Error('There Is Nothing to Take Back');
        if (a.pass === true) s.pass = true;
        return;
      }
      if (type === 'discard') {
        const card = String(a.card || ''), why = blocked(s, seat, card);
        if (why) throw new Error(why);
        hand.splice(hand.indexOf(card), 1);
        s.discard.push(card); s.discarder = seat;
        log(s, `${name} Discards the ${label(card)}`);
        if (!hand.length) return goOut(s, seat);
        if (o.call === true) {
          // Down to three cards or fewer: the player says so, or may not go out on their next turn.
          if (s.uncalled) s.uncalled[seat] = false; else s.uncalled = s.names.map(() => false);
          if (hand.length <= 3) {
            if (a.call === true) log(s, `${name} Calls: ${hand.length === 1 ? 'One Card' : hand.length === 2 ? 'Two Cards' : 'Three Cards'} Left`);
            else { s.uncalled[seat] = true; log(s, `${name} Did Not Call, and Cannot Go Out Next Turn`); }
          }
        }
        if (firstDone(s)) s.opened[seat] = true;
        if (s.dirty) s.down[seat] = true;
        s.turn = after(s, seat); s.phase = 'draw';
        clearTurn(s);
        return;
      }
      throw new Error('Unknown Move');
    }

    // Going out with nothing put down in an earlier turn is going rummy (in Kalooki, a Kalooki).
    function goOut(s, seat) { endHand(s, seat, !r5 && !s.down[seat]); }

    function endHand(s, winner, clean) {
      const o = s.opts, live = inPlay(s), penalty = o.scoring === 'penalty';
      const left = s.hands.map((h) => handWorth(h, o));
      const gained = new Array(s.n).fill(0);
      const double = winner != null && !!clean && o.double;
      let lowest = null, voided = false, melded = null;
      if (r5) {
        // Rummy 500: everyone scores what they have put down, less what they still hold.
        melded = meldedBy(s);
        live.forEach((i) => { gained[i] = melded[i] - left[i]; });
        log(s, winner != null ? `${s.names[winner]} Goes Out` : 'The Stock Has Run Out: The Hand Is Over');
      } else if (winner != null) {
        const f = double ? 2 : 1;
        if (penalty) live.forEach((i) => { if (i !== winner) gained[i] = left[i] * f; });
        else gained[winner] = live.reduce((t, i) => t + left[i], 0) * f;
        const name = con ? '' : kal ? ': A Kalooki' : ': Rummy';
        log(s, clean ? `${s.names[winner]} Goes Out in One Go${name}${double ? ', and the Hand Counts Double' : ''}` : `${s.names[winner]} Goes Out`);
      } else if (kal || (con && o.reshuffle === 'once')) {
        voided = true;
        log(s, `The Stock Has Run Out Again: The ${con ? 'Deal' : 'Hand'} Is Void and Is Dealt Again`);
      } else if (con) {
        // Liverpool and Shanghai: the stock gone for good and nobody out, everyone counts what they hold.
        live.forEach((i) => { gained[i] = left[i]; });
        log(s, 'The Stock Has Run Out for Good: Everyone Counts What They Hold');
      } else {
        // Nobody went out. The lowest hand wins, and scores how far the others are above it.
        const low = Math.min(...live.map((i) => left[i]));
        lowest = live.filter((i) => left[i] === low);
        if (penalty) live.forEach((i) => { gained[i] = left[i]; });
        else {
          const share = Math.floor(live.reduce((t, i) => t + left[i] - low, 0) / lowest.length);
          lowest.forEach((i) => { gained[i] = share; });
        }
        log(s, `The Stock Has Run Out Again: ${lowest.map((i) => s.names[i]).join(' and ')} ${lowest.length > 1 ? 'Hold' : 'Holds'} the Least`);
      }
      gained.forEach((g, i) => { s.scores[i] += g; });
      const out = [], back = [];
      let over = false;
      const best = (pick) => { const v = pick(...live.map((i) => s.scores[i])); return live.filter((i) => s.scores[i] === v); };
      let tie = false;
      if (r5) {
        // To 500 (or the table's target) or more: the highest wins, and a tie for highest plays another hand.
        const lead = best(Math.max);
        if (s.scores[lead[0]] >= o.target) {
          if (lead.length === 1) { over = true; s.winners = lead; } else { tie = true; log(s, `${lead.map((i) => s.names[i]).join(' and ')} Are Tied on ${s.scores[lead[0]]}: Another Hand`); }
        }
      } else if (con) {
        // Contract Rummy ends with its last deal, and the lowest total wins.
        if (!voided && lastDeal(s)) { over = true; s.winners = best(Math.min); }
      } else if (kal) {
        const past = live.filter((i) => s.scores[i] > o.limit);
        if (past.length && o.ending === 'first') { over = true; s.winners = best(Math.min); }
        else if (past.length) {
          let rest = live.filter((i) => !past.includes(i));
          // Buying back in: once each, a player past the limit comes back in on the highest score
          // of those still within it (if anyone is).
          if (o.buyBack === true && rest.length) {
            const top = Math.max(...rest.map((i) => s.scores[i]));
            s.boughtBack = s.boughtBack || s.names.map(() => false);
            past.filter((i) => !s.boughtBack[i]).forEach((i) => {
              s.boughtBack[i] = true; s.scores[i] = top; back.push(i);
              log(s, `${s.names[i]} Is Past ${o.limit} and Buys Back In on ${top}`);
            });
          }
          const gone = past.filter((i) => !back.includes(i));
          rest = live.filter((i) => !gone.includes(i));
          gone.forEach((i) => { out.push(i); log(s, `${s.names[i]} Is Past ${o.limit} and Is Out`); });
          if (gone.length && rest.length <= 1) { over = true; s.winners = rest.length ? rest : best(Math.min); }
          gone.forEach((i) => { s.gone[i] = true; });
        }
      } else if (live.some((i) => s.scores[i] >= o.target)) { over = true; s.winners = best(penalty ? Math.min : Math.max); }
      s.handResult = { winner, clean: winner != null && !!clean, double, void: voided, lowest, left, gained, out, back, hands: s.hands.map((h) => h.slice()) };
      if (r5) Object.assign(s.handResult, { melded, tie });
      if (over) log(s, `${s.winners.map((i) => s.names[i]).join(' and ')} ${s.winners.length > 1 ? 'Win' : 'Wins'} the Game`);
      s.phase = over ? 'gameOver' : 'handOver';
      s.turn = null;
      clearTurn(s);
    }

    function advance(s) { s.auto = 0; }

    function next(s) {
      if (s.phase !== 'handOver') return;
      if (!s.handResult.void || s.gone[s.dealer]) s.dealer = after(s, s.dealer); // a void hand is dealt again by the same dealer
      if (con && !s.handResult.void) s.stage++; // (and in Contract Rummy, for the same contract)
      deal(s);
    }

    const pending = (s) => ((s.phase === 'draw' || s.phase === 'play' || s.phase === 'buy') && s.turn != null ? [s.turn] : []);

    function view(s, seat) {
      const mine = seat >= 0 && seat < s.n, myTurn = mine && s.turn === seat, playing = s.phase === 'play';
      return {
        // (While a discard is offered for buying, only the player asked knows it is them.)
        game: id, phase: s.phase, opts: s.opts, n: s.n, handNo: s.handNo, dealer: s.dealer, turn: s.phase === 'buy' && s.turn !== seat ? null : s.turn,
        hand: mine ? s.hands[seat] : [], counts: s.hands.map((h) => h.length),
        scores: s.scores, gone: s.gone, opened: s.opened,
        stock: s.stock.length, top: s.discard.length ? s.discard[s.discard.length - 1] : null, pile: s.discard.length, reused: s.reused,
        melds: s.melds,
        took: playing ? s.took : null, drew: myTurn && playing ? s.drew : null,
        open: mine ? isOpen(s, seat) : false, turnPts: playing ? s.turnPts : 0, loose: playing ? s.loose : 0,
        canUndo: myTurn && playing && (s.dirty || (kal && !!s.took && !s.opened[seat]) || (r5 && !!s.owe)), dirty: playing && s.dirty,
        handResult: s.handResult, winners: s.winners || null,
        buy: s.phase === 'buy' && s.buy ? { card: s.buy.card, drawer: s.buy.drawer } : null,
        mayBuy: mine && s.phase === 'buy' && s.turn === seat,
        buys: s.buys || null,
        ends: playing && myTurn && s.ends ? s.ends : null,
        barred: mine ? barred(s, seat) : false,
        // Contract Rummy: the deal, its contract, and the melds laid this turn so far (the last `fresh`).
        stage: con ? s.stage : null, deals: con ? rulesOf(s.opts).deals.length : null,
        contract: con ? contractOf(s) : null, last: con && lastDeal(s) && !!rulesOf(s.opts).allLast,
        // (What has been laid this turn is the player's own to see on their turn: shown in another's, it read as theirs.)
        fresh: playing && myTurn ? turnMelds(s).length : 0, met: playing && myTurn && !!s.met, buysMax: con ? BUYS : null,
        // Rummy 500: the whole discard pile, oldest first (every card in it can be seen); what each player
        // has put down this hand; and, on a turn, how many cards were taken and whether the deepest is still owed.
        pileCards: r5 ? s.discard.slice() : null, melded: r5 ? meldedBy(s) : null,
        owe: r5 && playing && !!s.owe, taken: r5 && playing && s.taken ? s.taken.length : 0,
        log: s.log.slice(-40),
      };
    }

    // ---------- the computer ----------

    // The melds in a hand that get rid of the most points. Sets and runs of real cards are found
    // first; a Joker then makes a meld of any two cards that are one short of one. `need` is how
    // many points a first meld still has to reach: spare Jokers are added to melds to get there.
    function bestMelds(hand, o, need) {
      const nat = hand.filter((c) => !isJoker(c));
      let jokers = hand.length - nat.length;
      const cands = [], add = (m) => { m.pts = meldPts(m, o); cands.push(m); return m; };
      const byRank = {};
      for (const c of new Set(nat)) (byRank[c[0]] = byRank[c[0]] || []).push(c);
      for (const rank of Object.keys(byRank)) {
        const g = byRank[rank];
        if (g.length >= 3) add({ kind: 'set', rank, cards: g });
        if (g.length === 4) g.forEach((_, i) => add({ kind: 'set', rank, cards: g.filter((_, j) => j !== i) }));
      }
      for (const suit of C.SUITS) {
        const have = new Set();
        for (const c of nat) if (c[1] === suit) for (const p of spots(c, o)) have.add(p);
        // (Round the corner a run may start at any card and go on 12 places past it.)
        for (let lo = 1; lo <= (round(o) ? 13 : 12); lo++) {
          for (let top = lo; top <= (round(o) ? 26 : 14) && have.has(top); top++) {
            if (top - lo >= 2 && inRange(lo, top, o)) {
              const cards = [];
              for (let p = lo; p <= top; p++) cards.push(cardAt(p, suit));
              add({ kind: 'run', suit, lo, cards });
            }
          }
        }
      }
      const memo = new Map();
      const best = (cards) => {
        if (cards.length < 3) return { pts: 0, melds: [] };
        const key = cards.join('');
        if (memo.has(key)) return memo.get(key);
        let res = best(cards.slice(1));
        for (const m of cands) {
          if (!m.cards.includes(cards[0])) continue;
          const rest = without(cards, m.cards);
          if (!rest) continue;
          const sub = best(rest);
          if (sub.pts + m.pts > res.pts) res = { pts: sub.pts + m.pts, melds: [m].concat(sub.melds) };
        }
        memo.set(key, res);
        return res;
      };
      const plan = best(nat.slice().sort());
      const melds = plan.melds.map((m) => Object.assign({}, m));
      let pts = plan.pts;
      let left = melds.reduce((rest, m) => without(rest, m.cards), nat);
      while (jokers > 0) {
        let pick = null;
        for (let i = 0; i < left.length; i++) for (let j = i + 1; j < left.length; j++) {
          for (const m of shapes([left[i], left[j], JOKER], o)) {
            m.pts = meldPts(m, o);
            if (!pick || m.pts > pick.pts) pick = m;
          }
        }
        if (!pick) break;
        melds.push(pick); pts += pick.pts; jokers--;
        left = without(left, pick.cards.filter((c) => !isJoker(c)));
      }
      while (need && pts < need && jokers > 0) {
        let pick = null;
        melds.forEach((m, i) => {
          const r = place(m, [JOKER], o);
          const gain = r ? meldPts(r.meld, o) - m.pts : 0;
          if (r && (!pick || gain > pick.gain)) pick = { i, gain, meld: r.meld };
        });
        if (!pick) break;
        melds[pick.i] = Object.assign(pick.meld, { pts: melds[pick.i].pts + pick.gain });
        pts += pick.gain; jokers--;
      }
      return { melds, pts };
    }

    // Is the top discard worth taking? Only if it goes straight into a meld or onto one.
    function wantsTop(s, seat) {
      const o = s.opts, top = s.discard[s.discard.length - 1], hand = s.hands[seat];
      if (!top || s.pass) return false;
      const plan = bestMelds(hand.concat(top), o, s.opened[seat] ? 0 : o.open);
      const uses = plan.melds.some((m) => m.cards.includes(top));
      if (!s.opened[seat]) return uses && plan.pts >= o.open;
      if (uses && plan.pts > bestMelds(hand, o, 0).pts) return true;
      return s.melds.some((m) => { const r = place(m, [top], o); return r && r.how === 'layoff'; });
    }

    // The card the computer can best do without: one that goes with nothing else it holds, and
    // among those the one that would cost the most to be left with.
    function pickDiscard(s, seat) {
      const o = s.opts, hand = s.hands[seat];
      const may = (c) => c !== s.took || (kal && (s.snap ? s.snap.hand : hand).filter((x) => x === c).length > 1); // (Kalooki: a twin already held)
      let pool = hand.filter((c) => !isJoker(c) && may(c));
      if (!pool.length) pool = hand.filter(may);
      if (!pool.length) pool = hand.slice();
      const use = (c) => hand.reduce((t, x) => {
        if (x === c || isJoker(x)) return t + (isJoker(x) ? 1 : 0);
        if (x[0] === c[0]) return t + 2;
        if (x[1] !== c[1]) return t;
        const gap = Math.min(...spots(c, o).map((p) => Math.min(...spots(x, o).map((q) => Math.abs(p - q)))));
        return t + (gap === 1 ? 2 : gap === 2 ? 1 : 0);
      }, 0);
      const keep = (c) => (isJoker(c) ? 1000 : use(c) * 12 - worth(c, o));
      return pool.reduce((a, b) => (keep(b) < keep(a) ? b : a));
    }

    // Kalooki buying: worth a penalty card only if the discard makes a new meld worth having with
    // what the computer holds, and its hand is not already long.
    function wantsBuy(s, seat) {
      const o = s.opts, card = s.buy.card, hand = s.hands[seat];
      if (hand.length > 13) return false;
      const plan = bestMelds(hand.concat(card), o, 0);
      // Worth it for a new meld that gets rid of a good few points more than the hand could before.
      return plan.melds.some((m) => m.cards.includes(card)) && plan.pts - bestMelds(hand, o, 0).pts >= 20;
    }

    // ---------- the computer at Contract Rummy ----------
    // It weighs a hand by how many cards it is short of the deal's contract (`shortBy`), and melds
    // the contract as soon as it can find it in the hand (`planFor`).

    const ALL_RANKS = C.RANKS.split('');
    // Where a run of `len` cards may start, as the table plays aces.
    function starts(len, o) {
      const out = [];
      for (let lo = 1; lo + len - 1 <= 14; lo++) if (inRange(lo, lo + len - 1, o)) out.push(lo);
      return out;
    }
    // The ways of meeting one requirement of a contract from the cards still free (`have`, a count
    // of each card): a run of its least length at each place it could start, a set of each rank (with
    // every free card of that rank). `short`: how many cards it lacks, `hard` of them only real cards
    // can fill (the game's Joker rules), and the Jokers it would take if it were laid now.
    function ways(r, have, o, cr, used) {
      const out = [];
      if (r.kind === 'run') {
        for (const suit of C.SUITS) {
          if (cr.suitsApart && used.suits.includes(suit)) continue;
          for (const lo of starts(r.min, o)) {
            const cards = [];
            let real = 0;
            for (let p = lo; p < lo + r.min; p++) { const c = cardAt(p, suit); if (have[c] > 0) { cards.push(c); real++; } else cards.push(JOKER); }
            if (!real) continue;
            const short = r.min - real, hard = cr.oneJoker ? Math.max(0, short - 1) : 0;
            out.push({ m: { kind: 'run', suit, lo, cards }, short, hard, key: C.SUITS.indexOf(suit) * 20 + lo });
          }
        }
      } else {
        ALL_RANKS.forEach((rank, k) => {
          if (used.ranks.includes(rank)) return;
          const real = [];
          for (const suit of C.SUITS) for (let n = have[rank + suit] || 0; n > 0; n--) real.push(rank + suit);
          if (!real.length) return;
          const short = Math.max(0, 3 - real.length);
          const hard = Math.max(cr.twoReal ? Math.max(0, 2 - real.length) : 0, cr.oneJoker ? Math.max(0, short - 1) : 0);
          out.push({ m: { kind: 'set', rank, cards: real.concat(new Array(short).fill(JOKER)) }, short, hard, key: k });
        });
      }
      return out.sort((a, b) => a.short - b.short || a.key - b.key);
    }
    const tally = (hand) => { const have = {}; let jokers = 0; for (const c of hand) { if (isJoker(c)) jokers++; else have[c] = (have[c] || 0) + 1; } return { have, jokers }; };
    const take = (have, cards, d) => cards.forEach((c) => { if (!isJoker(c)) have[c] -= d; });
    // Runs first (the longest first), then sets: runs are the harder to find.
    const inOrder = (reqs) => reqs.slice().sort((a, b) => (a.kind === 'run' ? 0 : 1) - (b.kind === 'run' ? 0 : 1) || b.min - a.min);
    const sameReq = (a, b) => !!a && a.kind === b.kind && a.min === b.min;

    // How many cards this hand is short of the contract, at best (Jokers counted as any card they
    // may stand for). Only the few most promising ways of each requirement are tried. Remembered,
    // as the same hands are weighed again and again.
    const shortMemo = new Map();
    function shortBy(hand, reqs, o) {
      const cr = rulesOf(o), key = o.contracts + JSON.stringify(reqs) + hand.slice().sort().join('');
      if (shortMemo.has(key)) return shortMemo.get(key);
      const { have, jokers } = tally(hand), order = inOrder(reqs), used = { ranks: [], suits: [] };
      let best = Infinity;
      const go = (k, hard, soft, prevKey) => {
        const now = hard + Math.max(0, soft - jokers);
        if (now >= best) return;
        if (k === order.length) { best = now; return; }
        const r = order[k], same = sameReq(order[k - 1], r);
        const list = ways(r, have, o, cr, used).filter((w) => !same || w.key >= prevKey).slice(0, 4);
        for (const w of list) {
          take(have, w.m.cards, 1);
          if (w.m.kind === 'set') used.ranks.push(w.m.rank); else used.suits.push(w.m.suit);
          go(k + 1, hard + w.hard, soft + w.short - w.hard, w.key);
          if (w.m.kind === 'set') used.ranks.pop(); else used.suits.pop();
          take(have, w.m.cards, -1);
        }
        // Nothing towards this requirement yet: all of it to find (a real card at least).
        const none = r.kind === 'set' && cr.twoReal ? 2 : 1;
        go(k + 1, hard + none, soft + r.min - none, same ? prevKey : -1);
      };
      go(0, 0, 0, -1);
      if (shortMemo.size > 20000) shortMemo.clear();
      shortMemo.set(key, best);
      return best;
    }

    // The melds that make this contract from the hand, as they would be laid, or null. `opt.all`:
    // every card must go down this turn (Liverpool's last deal), the cards left over laid off on these
    // melds or on `opt.onto` (the melds already laid this turn); `opt.ranks` and `opt.suits`: those
    // already used by the melds of this contract laid so far.
    function planFor(hand, reqs, o, opt) {
      const cr = rulesOf(o), { have, jokers } = tally(hand), order = inOrder(reqs);
      const used = { ranks: (opt.ranks || []).slice(), suits: (opt.suits || []).slice() }, chosen = [];
      let found = null, nodes = 0;
      const go = (k, left, prevKey) => {
        if (found || ++nodes > 4000) return;
        if (k === order.length) {
          if (!opt.all || fitsAll(without(hand, [].concat(...chosen.map((m) => m.cards))), chosen.concat(opt.onto || []), o)) found = chosen.slice();
          return;
        }
        const r = order[k], same = sameReq(order[k - 1], r);
        for (const w of ways(r, have, o, cr, used)) {
          if (w.short > left || w.hard || (same && w.key < prevKey) || !allowed(w.m, cr)) continue;
          take(have, w.m.cards, 1); chosen.push(w.m);
          if (w.m.kind === 'set') used.ranks.push(w.m.rank); else used.suits.push(w.m.suit);
          go(k + 1, left - w.short, w.key);
          if (w.m.kind === 'set') used.ranks.pop(); else used.suits.pop();
          take(have, w.m.cards, -1); chosen.pop();
          if (found) return;
        }
      };
      go(0, jokers, -1);
      return found;
    }
    // Can every one of these cards be laid off on these melds, one after another?
    function fitsAll(cards, melds, o) {
      let rest = cards.slice().sort((a, b) => isJoker(a) - isJoker(b));
      const table = melds.map((m) => Object.assign({}, m));
      for (let moved = true; rest.length && moved;) {
        moved = false;
        for (const c of rest) {
          const i = table.findIndex((m) => { const r = place(m, [c], o); return r && r.how === 'layoff'; });
          if (i < 0) continue;
          table[i] = place(table[i], [c], o).meld; rest = without(rest, [c]); moved = true;
          break;
        }
      }
      return !rest.length;
    }

    // The top discard is worth taking if it brings the contract nearer; once down, if it lays off.
    function conWantsTop(s, seat) {
      const o = s.opts, top = s.discard[s.discard.length - 1], hand = s.hands[seat], cr = rulesOf(o);
      if (!top || s.pass) return false;
      if (s.opened[seat]) return !cr.downDraws && s.melds.some((m) => { const r = place(m, [top], o); return r && r.how === 'layoff'; });
      return isJoker(top) || shortBy(hand.concat(top), contractOf(s), o) < shortBy(hand, contractOf(s), o);
    }
    // Buying, at a penalty card: for a card that brings the contract near, or one the contract
    // needs more cards than the hand holds for (Shanghai's run of ten), three times a deal at most.
    function conWantsBuy(s, seat) {
      const o = s.opts, card = s.buy.card, hand = s.hands[seat], reqs = contractOf(s);
      if (s.opened[seat] || s.buys[seat] >= BUYS) return false;
      const was = shortBy(hand, reqs, o), now = shortBy(hand.concat(card), reqs, o);
      return now < was && (now <= 2 || isJoker(card) || hand.length <= reqs.reduce((t, r) => t + r.min, 0));
    }
    // The card to throw: before the contract, the one whose loss leaves the hand least short of it,
    // and of those the one that goes with fewest others and costs most to be caught with; once down,
    // the dearest card that cannot be laid off.
    function conDiscard(s, seat) {
      const o = s.opts, hand = s.hands[seat], free = [...new Set(hand)].filter((c) => !blocked(s, seat, c));
      const pool = free.some((c) => !isJoker(c)) ? free.filter((c) => !isJoker(c)) : free;
      if (!pool.length) return null;
      if (s.opened[seat] || s.met) return pool.reduce((a, b) => (worth(b, o) > worth(a, o) ? b : a));
      const friends = (c) => hand.filter((x) => x !== c && !isJoker(x) && (x[0] === c[0] || (x[1] === c[1] && Math.abs(C.rv(x) - C.rv(c)) <= 2))).length;
      const cost = (c) => shortBy(without(hand, [c]), contractOf(s), o) * 1000 + friends(c) * 20 - worth(c, o);
      return pool.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    }
    function conPlay(s, seat) {
      const o = s.opts, hand = s.hands[seat], cr = rulesOf(o), reqs = contractOf(s);
      const all = !!cr.allLast && lastDeal(s);
      if (!s.opened[seat] && !s.met) {
        if (!s.pass) {
          const laid = turnMelds(s);
          const plan = planFor(hand, leftOf(reqs, laid), o, {
            all, onto: laid, ranks: laid.filter((m) => m.kind === 'set').map((m) => m.rank),
            suits: cr.suitsApart ? laid.filter((m) => m.kind === 'run').map((m) => m.suit) : [],
          });
          if (plan) return { type: 'meld', cards: plan[0].cards, kind: plan[0].kind, lo: plan[0].lo };
          if (laid.length) return { type: 'undo', pass: true };
        }
      } else if (!s.pass) {
        // Down: more melds where the game allows them (Jamaican Kalooki), then lay off what will go,
        // real cards before Jokers, the dearest first.
        if (cr.more) {
          for (const r of [SET, RUN]) { const plan = planFor(hand, [r], o, {}); if (plan) return { type: 'meld', cards: plan[0].cards, kind: plan[0].kind, lo: plan[0].lo }; }
        }
        const order = [...new Set(hand)].sort((a, b) => isJoker(a) - isJoker(b) || worth(b, o) - worth(a, o));
        for (const c of order) {
          for (let i = 0; i < s.melds.length; i++) {
            const r = place(s.melds[i], [c], o);
            // (A Joker won from a run only if it can go straight back down.)
            if (r && (r.how === 'layoff' || s.melds.some((m, j) => place(j === i ? r.meld : m, [JOKER], o)))) return { type: 'layoff', cards: [c], meld: i };
          }
        }
      }
      if (all && s.dirty) return { type: 'undo', pass: true }; // cards left over in the last deal: it did not come off
      const card = conDiscard(s, seat);
      if (card == null || blocked(s, seat, card)) return { type: 'undo', pass: true };
      return { type: 'discard', card };
    }

    // ---------- the computer at Rummy 500 ----------
    // It weighs a hand by what it could put down now (melds, and cards laid off on the table or on
    // those melds) against what it would still hold, the cards held counting for more as the hand
    // nears its end (`risk`). It takes from deep in the pile only when the cards gained are worth
    // more, by a margin, than the cards it is left with.

    // What these cards could put down now, and what would be left.
    function r5Weigh(cards, o, melds) {
      const plan = bestMelds(cards, o, 0);
      let rest = plan.melds.reduce((r, m) => without(r, m.cards), cards);
      const table = melds.concat(plan.melds).map((m) => Object.assign({}, m));
      let laid = 0;
      for (let moved = true; moved && rest.length;) {
        moved = false;
        for (const c of rest) {
          const i = table.findIndex((m) => place(m, [c], o));
          if (i < 0) continue;
          const r = place(table[i], [c], o);
          table[i] = r.meld; rest = without(rest, [c]); moved = true;
          laid += isJoker(c) ? 15 : c[0] === 'A' ? (r.end === 'lo' && r.meld.kind === 'run' ? 1 : 15) : Math.min(10, C.rv(c));
          break;
        }
      }
      return { down: plan.pts + laid, left: handWorth(rest, o), plan };
    }
    // How much a card still held is feared: little while everyone holds plenty and the stock is deep,
    // fully once someone is close to going out or the stock is nearly gone.
    function r5Risk(s, seat) {
      const fewest = Math.min(...inPlay(s).filter((i) => i !== seat).map((i) => s.hands[i].length));
      let risk = fewest <= 2 ? 1 : fewest <= 4 ? 0.7 : 0.45;
      if (s.stock.length < 6) risk = Math.max(risk, 0.85);
      return risk;
    }
    const R5_DEEP = 14;      // how far down the pile the computer looks
    const R5_STOCK = 3;      // what a card from the stock is worth, unseen
    const R5_MARGIN = 6;     // what taking from deep in the pile must gain, over the stock, to be worth it
    function r5Draw(s, seat) {
      const o = s.opts, hand = s.hands[seat], pile = s.discard, top = pile.length - 1;
      if (s.pass || top < 0) return { type: 'draw', from: 'stock' };
      const noStock = !s.stock.length, risk = noStock ? 1 : r5Risk(s, seat);
      const was = r5Weigh(hand, o, s.melds);
      // With the stock gone, drawing ends the hand: what is held counts as it is, nothing more goes down.
      const stay = noStock ? -handWorth(hand, o) : was.down - risk * was.left + R5_STOCK;
      let best = null;
      for (let at = top; at >= Math.max(0, top - R5_DEEP); at--) {
        const taken = pile.slice(at), d = taken[0], cards = hand.concat(taken);
        const owe = at < top || o.topCard !== 'free';
        if (owe && !usable(cards, d, s.melds, o)) continue;
        const w = r5Weigh(cards, o, s.melds);
        // (The deepest card must go down this turn, in one of the melds or on the table.)
        if (owe && !w.plan.melds.some((m) => m.cards.includes(d)) && !s.melds.some((m) => place(m, [d], o))) continue;
        const gain = w.down - risk * w.left - (taken.length - 1) - stay;
        if (gain > (at === top || noStock ? 0 : R5_MARGIN) && (!best || gain > best.gain)) best = { at, gain };
      }
      return best ? { type: 'draw', from: 'discard', at: best.at } : { type: 'draw', from: 'stock' };
    }
    // A card taken from the pile goes down first: in the best meld it makes, or laid off, or in any meld of three.
    function r5Owed(s, seat) {
      const o = s.opts, hand = s.hands[seat], d = s.took, back = o.lastDiscard ? 1 : 0;
      const m = bestMelds(hand, o, 0).melds.find((x) => x.cards.includes(d));
      if (m && hand.length - m.cards.length >= back) return { type: 'meld', cards: m.cards, kind: m.kind, lo: m.lo };
      const i = s.melds.findIndex((x) => place(x, [d], o));
      if (i >= 0 && hand.length > back) return { type: 'layoff', cards: [d], meld: i };
      const rest = without(hand, [d]);
      for (let a = 0; a < rest.length; a++) for (let b = a + 1; b < rest.length; b++) {
        const w = shapes([d, rest[a], rest[b]], o)[0];
        if (w && hand.length - 3 >= back) return { type: 'meld', cards: w.cards, kind: w.kind, lo: w.lo };
      }
      return { type: 'undo', pass: true };
    }

    function bot(s, seat) {
      const o = s.opts, hand = s.hands[seat];
      if (r5) {
        if (s.phase === 'draw') return r5Draw(s, seat);
        if (s.owe && !s.pass) return r5Owed(s, seat);
      }
      if (con) {
        if (s.phase === 'buy') return { type: 'buy', take: conWantsBuy(s, seat) };
        if (s.phase === 'draw') return { type: 'draw', from: conWantsTop(s, seat) ? 'discard' : 'stock' };
        return conPlay(s, seat);
      }
      if (s.phase === 'buy') return { type: 'buy', take: wantsBuy(s, seat) };
      if (s.phase === 'draw') return { type: 'draw', from: wantsTop(s, seat) ? 'discard' : 'stock' };
      // Cards that must stay in the hand for the discard (two, when it may not go out this turn).
      const back = (o.lastDiscard ? 1 : 0) + (barred(s, seat) ? 1 : 0);
      if (!s.pass) {
        const open = isOpen(s, seat);
        const plan = bestMelds(hand, o, open ? 0 : o.open - s.turnPts);
        if (plan.melds.length && (open || s.turnPts + plan.pts >= o.open)) {
          // The card just taken from the discard pile goes down first.
          const m = plan.melds.find((x) => s.took && x.cards.includes(s.took)) || plan.melds[0];
          if (hand.length - m.cards.length >= back) return { type: 'meld', cards: m.cards, kind: m.kind, lo: m.lo };
          if (m.cards.length > 3) return { type: 'meld', cards: m.cards.slice(0, -1), kind: m.kind, lo: m.lo };
        }
        if (open && hand.length > back) {
          const order = hand.filter((c) => !isJoker(c)).sort((a, b) => (b === s.took) - (a === s.took) || worth(b, o) - worth(a, o));
          for (const c of order) {
            for (let i = 0; i < s.melds.length; i++) {
              const r = place(s.melds[i], [c], o);
              if (!r || (r.end && o.twoEnds === true && (s.ends || {})[i + r.end] >= 2)) continue;
              // Swapping for a Joker is only worth it if the Joker can go straight back down.
              const home = r.how === 'layoff' || s.melds.some((m, j) => place(j === i ? r.meld : m, [JOKER], o));
              if (home) return { type: 'layoff', cards: [c], meld: i };
            }
          }
          if (hand.includes(JOKER) && (s.loose > 0 || hand.length <= 3)) {
            const i = s.melds.findIndex((m, k) => { const r = place(m, [JOKER], o); return r && !(r.end && o.twoEnds === true && (s.ends || {})[k + r.end] >= 2); });
            if (i >= 0) return { type: 'layoff', cards: [JOKER], meld: i };
          }
        }
      }
      const card = pickDiscard(s, seat);
      // Left unable to end the turn (a first meld that fell short, say): take it all back and just discard.
      if (blocked(s, seat, card)) return { type: 'undo', pass: true };
      return o.call === true ? { type: 'discard', card, call: true } : { type: 'discard', card };
    }

    // What is played for someone who has run out of time: draw, and throw away the dearest card.
    function idleMove(s, seat) {
      if (s.phase === 'buy') return { type: 'buy', take: false };
      if (s.phase === 'draw') return { type: 'draw', from: 'stock' };
      const o = s.opts, hand = s.hands[seat];
      const free = hand.filter((c) => !blocked(s, seat, c)), plain = free.filter((c) => !isJoker(c));
      // (A Joker goes only when nothing else can, as the computer plays it.)
      const pool = plain.length ? plain : free;
      // Cards taken from the pile that cannot be kept, or cards put down that cannot stay, go back, and the
      // turn is played out in the same move (idle: true), so a quiet turn costs one strike, as it does after a plain draw.
      if (!pool.length) return { type: 'undo', idle: true };
      return { type: 'discard', card: pool.reduce((a, b) => (worth(b, o) > worth(a, o) ? b : a)) };
    }

    // The rest of a quiet turn whose taken cards went back: a card from the stock, then the dearest discard.
    function idleTurn(s, seat) {
      s.bought = true; // (Kalooki buying: the card just put back is not offered round; the quiet turn goes straight on.)
      act(s, seat, { type: 'draw', from: 'stock' });
      const m = s.phase === 'play' && s.turn === seat ? idleMove(s, seat) : null;
      if (m && m.type === 'discard') act(s, seat, m);
    }

    // A discard offered for buying is a window of its own: no turn clock (on a plate it would say who
    // was asked), and a player who lets the time run out lets the card go.
    const timed = (s) => (s.phase === 'buy' && s.buy ? { id: 'buy' + (s.buyNo || 0), ms: BUY_MS } : null);
    const timeUp = (s) => { if (s.phase === 'buy' && s.turn != null) act(s, s.turn, { type: 'buy', take: false }); };
    const open = (s) => s.phase === 'buy';

    function say(s, seat, a) {
      if (a.type === 'buy') return a.take ? 'Bought the Discard' : 'Let the Discard Go';
      if (a.type === 'draw' && r5 && a.from === 'discard' && a.at != null && s.discard && a.at < s.discard.length - 1) return 'Took From Deep in the Discards';
      if (a.type === 'draw') return a.from === 'discard' ? 'Took the Top Discard' : 'Drew a Card';
      if (a.type === 'meld') return 'Melded ' + labels(a.cards || []);
      if (a.type === 'layoff') return 'Laid Off the ' + labels(a.cards || [a.card]);
      if (a.type === 'discard') return 'Discarded the ' + label(a.card);
      // (A turn that ran out of time with cards down that could not stay: taken back and played out.)
      if (a.type === 'undo' && a.idle) return 'Took Their Cards Back and Played the Turn Out';
      return null;
    }

    return {
      id, name: V.name, minPlayers: V.min, maxPlayers: V.max, defaults, normalise, seats, decksFor,
      create, act, advance, next, pending, view, bot, idleMove, say, handName, timed, timeUp, open, BUY_MS,
      JOKER, isJoker, label, shapes, place, meldPts, worth, bestMelds, blocked, isOpen,
      // Rummy 500: may the pile be taken from this card up (`at`, from the bottom), as the hand and table stand?
      canTake: (hand, pile, at, melds, o) => (at === pile.length - 1 && o.topCard === 'free') || usable(hand.concat(pile.slice(at)), pile[at], melds, o),
      handWorth,
      contractText, shortBy, planFor, CONTRACTS: con ? CONTRACTS : undefined,
    };
  }

  const rummy = make('rummy');
  rummy.make = make;
  return rummy;
});
