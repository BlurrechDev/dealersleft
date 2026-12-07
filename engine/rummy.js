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
// Both games are one engine. `make('rummy')` and `make('kalooki')` give the two.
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
  function meldPts(m) {
    if (m.kind === 'set') return placePts(C.rv(m.rank + 'S')) * m.cards.length;
    return m.cards.reduce((t, _, i) => t + placePts(m.lo + i), 0);
  }

  // Every way the given cards make one meld. More than one only when a Joker could go at either
  // end of a run, or three cards with two Jokers could be a set or a run. The highest comes first.
  function shapes(cards, o) {
    const out = [], nat = cards.filter((c) => !isJoker(c)), jok = cards.length - nat.length;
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
    // A set is three or four of one rank, each of a different suit.
    if (cards.length <= 4 && nat.every((c) => c[0] === nat[0][0]) && new Set(nat.map((c) => c[1])).size === nat.length) {
      out.push({ kind: 'set', rank: nat[0][0], cards: nat.concat(new Array(jok).fill(JOKER)) });
    }
    return out;
  }

  // Putting cards from the hand onto a meld that is already down. One card is laid off (on the end
  // of a run, or as the next suit of a set), or takes the place of a Joker in a run, which comes
  // back to the hand. Two cards onto a three-card set that has a Joker complete it and free the Joker.
  // Returns { how: 'layoff' | 'swap', meld } with the meld as it would then be, or null.
  function place(m, cards, o) {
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

  // ---------- the two games ----------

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
  };

  function make(id) {
    const V = VARIANTS[id], kal = id === 'kalooki';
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
      if (kal) {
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
      if (isJoker(c)) return 15;
      const r = C.rv(c);
      if (r === 14) return kal ? 11 : o.ace === 'both' || o.ace === 'round' ? 15 : 1;
      return r >= 10 ? 10 : r;
    }
    const handWorth = (hand, o) => hand.reduce((t, c) => t + worth(c, o), 0);
    const handSize = (n) => (kal ? 13 : n === 2 ? 10 : n <= 4 ? 7 : 6);
    const handName = (s) => 'Hand ' + s.handNo;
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
      deal(s);
      return s;
    }

    function deal(s) {
      s.handNo++;
      const deck = kal ? C.deck(2).concat([JOKER, JOKER]) : C.deck(s.opts.decks).concat(s.opts.jokers ? [JOKER, JOKER] : []);
      C.shuffle(deck, s.rng);
      const size = handSize(inPlay(s).length);
      s.hands = s.names.map((_, i) => (s.gone[i] ? [] : deck.splice(0, size)));
      s.discard = [deck.pop()];
      s.stock = deck;
      s.melds = [];
      s.opened = s.names.map(() => !kal); // Kalooki: has made a first meld of 40 or more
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
    }
    const snapshot = (s, seat) => { s.snap = clone({ hand: s.hands[seat], melds: s.melds, opened: s.opened[seat] }); s.dirty = false; };

    // Has this player made their first meld, counting what they have put down this turn?
    function isOpen(s, seat) {
      // Rummy: open from the start, unless laying off waits for a meld of the player's own.
      if (!kal) return s.opts.layoff !== 'melded' || s.melds.some((m) => m.by === seat);
      if (s.opened[seat]) return true;
      if (s.turn !== seat || s.phase !== 'play' || s.turnPts < s.opts.open) return false;
      // A card taken from the discard pile before a first meld has to be part of that meld.
      return !s.took || s.melds.slice(s.snap.melds.length).some((m) => m.cards.includes(s.took));
    }

    // Kalooki, calling: a player who ended their last turn on three cards or fewer without saying so
    // may not go out on this one.
    const barred = (s, seat) => s.opts.call === true && !!s.uncalled && !!s.uncalled[seat];
    const NOT_CALLED = 'You did not call your last cards, so you cannot go out this turn';

    // Why the turn cannot end on this discard yet, or null if it can.
    function blocked(s, seat, card) {
      const hand = s.hands[seat], o = s.opts;
      if (!hand.includes(card)) return 'You do not hold that card';
      if (hand.length === 1 && barred(s, seat)) return NOT_CALLED;
      if (s.loose > 0) return 'The Joker you took has to go into a meld this turn';
      if (kal && !s.opened[seat]) {
        if (s.turnPts > 0 && s.turnPts < o.open) return `Your first melds must come to ${o.open} or more: these come to ${s.turnPts}`;
        if (s.took && !isOpen(s, seat)) return 'Before your first meld, the top discard can only be taken to meld it at once';
      }
      // (With two decks, a player holding the card twice may discard the one they already had.)
      if (!kal && s.took === card) return 'You cannot discard the card you have just taken'; // (nor its twin from a second deck: that would be a turn where nothing changed)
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
        if (helps(s, i, top)) out.push(i);
      }
      return out;
    }
    function helps(s, seat, card) {
      const hand = s.hands[seat], o = s.opts;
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
        if (seat !== s.turn) throw new Error('It is not your turn to buy');
        if (!a || a.type !== 'buy') throw new Error('Buy the discard or let it go');
        const b = s.buy, name = s.names[seat];
        if (a.take === true) {
          const card = s.discard.pop(), penalty = s.stock.pop();
          s.hands[seat].push(card, penalty);
          s.buys[seat]++;
          log(s, `${name} Buys the ${label(card)}, With a Penalty Card From the Stock`);
          return resumeDraw(s);
        }
        log(s, `${name} Lets the ${label(b.card)} Go`);
        if (b.queue.length) { s.turn = b.queue.shift(); return; }
        return resumeDraw(s);
      }
      if (s.phase !== 'draw' && s.phase !== 'play') throw new Error('The hand is over');
      if (seat !== s.turn) throw new Error('It is not your turn');
      const hand = s.hands[seat], o = s.opts, name = s.names[seat];
      const type = a && a.type;
      if (type === 'draw') {
        if (s.phase !== 'draw') throw new Error('You have already drawn');
        let card;
        if (a.from !== 'discard' && kal && o.buying && !s.bought) {
          // The discard is passed over: it is offered to whoever could use it, before the draw.
          const queue = buyers(s, seat);
          s.bought = true;
          if (queue.length) {
            s.buy = { card: s.discard[s.discard.length - 1], drawer: seat, queue: queue.slice(1) };
            s.phase = 'buy'; s.turn = queue[0];
            return;
          }
        }
        if (a.from === 'discard') {
          if (!s.discard.length) throw new Error('There is no card to take');
          card = s.discard.pop(); s.took = card;
          log(s, `${name} Takes the ${label(card)}`);
        } else {
          if (!s.stock.length && !refill(s)) return endHand(s, null);
          card = s.stock.pop();
          log(s, `${name} Draws`);
        }
        hand.push(card); s.drew = card; s.phase = 'play';
        snapshot(s, seat);
        return;
      }
      if (s.phase !== 'play') throw new Error('Draw a card first');
      const list = (x) => (Array.isArray(x) ? x.filter((c) => typeof c === 'string') : typeof x === 'string' ? [x] : []);
      if (type === 'meld') {
        const cards = list(a.cards), rest = without(hand, cards);
        if (!rest || !cards.length) throw new Error('You do not hold those cards');
        const ways = shapes(cards, o);
        if (!ways.length) throw new Error('Those cards do not make a set or a run');
        const m = a.kind ? ways.find((w) => w.kind === a.kind && (w.kind === 'set' || a.lo == null || w.lo === a.lo)) : ways[0];
        if (!m) throw new Error('Those cards do not make that meld');
        if (o.lastDiscard && !rest.length) throw new Error('Keep one card back: you go out by discarding your last card');
        if (!rest.length && barred(s, seat)) throw new Error(NOT_CALLED);
        s.hands[seat] = rest;
        m.by = seat; s.melds.push(m); s.dirty = true;
        s.loose = Math.max(0, s.loose - cards.filter(isJoker).length);
        if (!s.opened[seat]) s.turnPts += meldPts(m);
        log(s, `${name} Melds ${labels(m.cards)}`);
        if (!rest.length) goOut(s, seat);
        return;
      }
      if (type === 'layoff') {
        const cards = list(a.cards || a.card), rest = without(hand, cards), m = s.melds[a.meld];
        if (!rest || !cards.length) throw new Error('You do not hold those cards');
        if (!m) throw new Error('There is no such meld');
        if (!isOpen(s, seat)) throw new Error(kal ? `Lay down melds of your own worth ${o.open} or more first` : 'Lay down a meld of your own first');
        const r = place(m, cards, o);
        if (!r) throw new Error(cards.length > 1 ? 'Those cards do not go there' : 'That card does not go there');
        const end = r.end && o.twoEnds === true ? a.meld + r.end : null;
        if (end && (s.ends || {})[end] >= 2) throw new Error('Two cards at most go on one end of a run in a turn');
        if (r.how === 'swap') rest.push(JOKER);
        if (o.lastDiscard && !rest.length) throw new Error('Keep one card back: you go out by discarding your last card');
        if (!rest.length && barred(s, seat)) throw new Error(NOT_CALLED);
        if (end) { s.ends = s.ends || {}; s.ends[end] = (s.ends[end] || 0) + 1; }
        s.hands[seat] = rest;
        s.melds[a.meld] = r.meld; s.dirty = true;
        s.opened[seat] = true;
        if (r.how === 'swap') {
          s.loose++;
          log(s, `${name} Swaps ${cards.length > 1 ? 'the ' + labels(cards) : 'the ' + label(cards[0])} for a Joker`);
        } else {
          if (isJoker(cards[0])) s.loose = Math.max(0, s.loose - 1);
          log(s, `${name} Lays Off the ${label(cards[0])}`);
        }
        if (!rest.length) goOut(s, seat);
        return;
      }
      if (type === 'undo') {
        if (s.dirty) {
          s.hands[seat] = s.snap.hand.slice();
          s.melds = clone(s.snap.melds);
          s.opened[seat] = s.snap.opened;
          s.turnPts = 0; s.loose = 0; s.dirty = false; s.ends = {};
          log(s, `${name} Takes Their Cards Back`);
        } else if (kal && s.took && !s.opened[seat]) {
          // A discard taken for a first meld that did not come off goes back where it was.
          s.hands[seat] = without(hand, [s.took]);
          s.discard.push(s.took);
          log(s, `${name} Puts the ${label(s.took)} Back`);
          const pass = s.pass || a.pass === true;
          clearTurn(s); s.pass = pass; s.phase = 'draw';
          return;
        } else throw new Error('There is nothing to take back');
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
        if (s.turnPts >= o.open) s.opened[seat] = true;
        if (s.dirty) s.down[seat] = true;
        s.turn = after(s, seat); s.phase = 'draw';
        clearTurn(s);
        return;
      }
      throw new Error('Unknown move');
    }

    // Going out with nothing put down in an earlier turn is going rummy (in Kalooki, a Kalooki).
    function goOut(s, seat) { endHand(s, seat, !s.down[seat]); }

    function endHand(s, winner, clean) {
      const o = s.opts, live = inPlay(s), penalty = o.scoring === 'penalty';
      const left = s.hands.map((h) => handWorth(h, o));
      const gained = new Array(s.n).fill(0);
      const double = winner != null && !!clean && o.double;
      let lowest = null, voided = false;
      if (winner != null) {
        const f = double ? 2 : 1;
        if (penalty) live.forEach((i) => { if (i !== winner) gained[i] = left[i] * f; });
        else gained[winner] = live.reduce((t, i) => t + left[i], 0) * f;
        log(s, clean ? `${s.names[winner]} Goes Out in One Go: ${kal ? 'A Kalooki' : 'Rummy'}${double ? ', and the Hand Counts Double' : ''}` : `${s.names[winner]} Goes Out`);
      } else if (kal) {
        voided = true;
        log(s, 'The Stock Has Run Out Again: The Hand Is Void and Is Dealt Again');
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
      if (kal) {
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
      if (over) log(s, `${s.winners.map((i) => s.names[i]).join(' and ')} ${s.winners.length > 1 ? 'Win' : 'Wins'} the Game`);
      s.phase = over ? 'gameOver' : 'handOver';
      s.turn = null;
      clearTurn(s);
    }

    function advance(s) { s.auto = 0; }

    function next(s) {
      if (s.phase !== 'handOver') return;
      if (!s.handResult.void || s.gone[s.dealer]) s.dealer = after(s, s.dealer); // a void hand is dealt again by the same dealer
      deal(s);
    }

    const pending = (s) => ((s.phase === 'draw' || s.phase === 'play' || s.phase === 'buy') && s.turn != null ? [s.turn] : []);

    function view(s, seat) {
      const mine = seat >= 0 && seat < s.n, myTurn = mine && s.turn === seat, playing = s.phase === 'play';
      return {
        game: id, phase: s.phase, opts: s.opts, n: s.n, handNo: s.handNo, dealer: s.dealer, turn: s.turn,
        hand: mine ? s.hands[seat] : [], counts: s.hands.map((h) => h.length),
        scores: s.scores, gone: s.gone, opened: s.opened,
        stock: s.stock.length, top: s.discard.length ? s.discard[s.discard.length - 1] : null, pile: s.discard.length, reused: s.reused,
        melds: s.melds,
        took: playing ? s.took : null, drew: myTurn && playing ? s.drew : null,
        open: mine ? isOpen(s, seat) : false, turnPts: playing ? s.turnPts : 0, loose: playing ? s.loose : 0,
        canUndo: myTurn && playing && (s.dirty || (kal && !!s.took && !s.opened[seat])), dirty: playing && s.dirty,
        handResult: s.handResult, winners: s.winners || null,
        buy: s.phase === 'buy' && s.buy ? { card: s.buy.card, drawer: s.buy.drawer } : null,
        mayBuy: mine && s.phase === 'buy' && s.turn === seat,
        buys: s.buys || null,
        ends: playing && myTurn && s.ends ? s.ends : null,
        barred: mine ? barred(s, seat) : false,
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
      const cands = [], add = (m) => { m.pts = meldPts(m); cands.push(m); return m; };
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
            m.pts = meldPts(m);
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
          const gain = r ? meldPts(r.meld) - m.pts : 0;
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
      let pool = hand.filter((c) => !isJoker(c) && (kal || c !== s.took));
      if (!pool.length) pool = hand.filter((c) => kal || c !== s.took);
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

    function bot(s, seat) {
      const o = s.opts, hand = s.hands[seat];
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
      const pool = hand.filter((c) => !blocked(s, seat, c));
      if (!pool.length) return { type: 'undo' };
      return { type: 'discard', card: pool.reduce((a, b) => (worth(b, o) > worth(a, o) ? b : a)) };
    }

    function say(s, seat, a) {
      if (a.type === 'buy') return a.take ? 'Bought the Discard' : 'Let the Discard Go';
      if (a.type === 'draw') return a.from === 'discard' ? 'Took the Top Discard' : 'Drew a Card';
      if (a.type === 'meld') return 'Melded ' + labels(a.cards || []);
      if (a.type === 'layoff') return 'Laid Off the ' + label((a.cards || [a.card])[0]);
      if (a.type === 'discard') return 'Discarded the ' + label(a.card);
      return null;
    }

    return {
      id, name: V.name, minPlayers: V.min, maxPlayers: V.max, defaults, normalise, seats, decksFor,
      create, act, advance, next, pending, view, bot, idleMove, say, handName,
      JOKER, isJoker, label, shapes, place, meldPts, worth, bestMelds, blocked, isOpen,
    };
  }

  const rummy = make('rummy');
  rummy.make = make;
  return rummy;
});
