// Poker without a shared board: Five-Card Draw, Seven-Card Stud and Razz, for 2–8 players. They are
// rule sets on Poker's tile (style 'draw', 'stud' or 'razz'): `table` is the engine the room runs for
// Poker, which hands a game of one of these to this file and every other to poker.js. The hands are
// valued by poker.js (evaluate, best, cmp), and the betting is its own (limits, side pots), with the
// street's bet given as betUnit. Razz is played for the lowest hand: aces low, straights and flushes
// do not count, and 5-4-3-2-A is the best there is.
//
// Five-Card Draw: blinds (or antes, a setting), a round of betting, one draw (up to three cards, four
// keeping an ace, unless the table says otherwise), a second round, the showdown. Fixed-limit unless
// the table chooses pot-limit or no-limit.
// Seven-Card Stud and Razz: antes; two cards down and one up; the bring-in from the lowest up card in
// Stud (clubs lowest, then diamonds, hearts, spades on a tie), the highest in Razz (the K♠ worst);
// four more cards, the last face down, with a round of betting after each; small bets on third and
// fourth street, big bets from fifth. From fourth street the best hand showing acts first in Stud
// (where an open pair on fourth street lets anyone bet the big bet), the lowest in Razz; a tie goes to
// the first player clockwise from the dealer. Eight players still in with too few cards for seventh
// street share one card dealt face up. Fixed-limit only.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'), require('./poker.js'));
  else (root.CT = root.CT || {}).stud = factory(root.CT.cards, root.CT.poker);
})(typeof self !== 'undefined' ? self : this, function (C, P) {
  'use strict';
  const { rv } = C;
  const STYLES = ['draw', 'stud', 'razz'];
  const NAMES = { draw: 'Five-Card Draw', stud: 'Seven-Card Stud', razz: 'Razz' };
  const boardless = (o) => !!o && STYLES.includes(o.style);
  const STREETS = ['third', 'fourth', 'fifth', 'sixth', 'seventh'];
  const STREET_WORD = { third: 'Third Street', fourth: 'Fourth Street', fifth: 'Fifth Street', sixth: 'Sixth Street', seventh: 'Seventh Street', before: 'Before the Draw', draw: 'The Draw', after: 'After the Draw' };
  const BETTING = STREETS.concat(['before', 'after']);
  const SUIT_ORDER = 'CDHS'; // for the bring-in: clubs lowest, spades highest
  const MAX = 8;

  // The rules, kept beside whatever else the options hold (a table's Hold'em settings stay as they were,
  // for a host who goes back to Hold'em). bet: 'fixed' (Stud and Razz always), 'pot' or 'no'. forced:
  // Draw's 'blinds' or 'ante'. drawMax: Draw's 3, 'ace' (four keeping an ace) or 5.
  function normalise(opts) {
    opts = opts || {};
    const o = Object.assign({}, opts);
    o.style = STYLES.includes(opts.style) ? opts.style : 'stud';
    o.chips = Math.max(100, Math.floor(opts.chips) || 1000);
    o.sb = Math.max(1, Math.floor(opts.sb) || 10);
    o.blindsUp = Math.max(0, Math.floor(opts.blindsUp) || 0);
    o.rebuy = opts.rebuy === 'buy' ? 'buy' : 'out';
    o.hands = [30, 60, 100].includes(Number(opts.hands)) ? Number(opts.hands) : 60;
    o.guide = opts.guide !== false;
    o.tellHand = opts.tellHand !== false;
    const draw = o.style === 'draw';
    o.bet = draw && (opts.bet === 'pot' || opts.bet === 'no') ? opts.bet : 'fixed';
    o.forced = draw && opts.forced === 'ante' ? 'ante' : 'blinds';
    o.drawMax = !draw ? 0 : Number(opts.drawMax) === 3 ? 3 : Number(opts.drawMax) === 5 ? 5 : 'ace';
    // Stud's open pair on fourth street: 'either' (each bet or raise small or big until a big one is
    // made), 'first' (the first bet chooses, and the raises go by the same) or 'off' (small bets only).
    o.openPair = opts.openPair === 'first' || opts.openPair === 'off' ? opts.openPair : 'either';
    return o;
  }

  // ---------- low hands, for Razz ----------

  const low = (r) => (r === 14 ? 1 : r);
  // A low hand of up to five cards as [kind, ranks...]: kind 0 no pair, 1 a pair, 2 two pair, 3 three
  // of a kind, 4 a full house, 5 four of a kind; then the ranks that decide it, highest first. The
  // lower wins (compare with cmp, the other way round).
  function lowRank(cards) {
    const cnt = {};
    for (const c of cards) { const r = low(rv(c)); cnt[r] = (cnt[r] || 0) + 1; }
    const groups = Object.keys(cnt).map(Number).sort((a, b) => cnt[b] - cnt[a] || b - a);
    const shape = groups.map((r) => cnt[r]).join('');
    const kind = shape[0] === '4' ? 5 : shape.startsWith('32') ? 4 : shape[0] === '3' ? 3 : shape.startsWith('22') ? 2 : shape[0] === '2' ? 1 : 0;
    return [kind].concat(groups);
  }
  // The best low hand from any number of cards: the five lowest ranks when there are five different
  // ones (no pair beats every pair), and otherwise the best of every five.
  function lowBest(cards) {
    const seen = new Set(), ranks = [];
    for (const c of cards.slice().sort((a, b) => low(rv(a)) - low(rv(b)))) { const r = low(rv(c)); if (!seen.has(r)) { seen.add(r); ranks.push(c); } }
    if (ranks.length >= 5 || cards.length <= 5) return lowRank(ranks.length >= 5 ? ranks.slice(0, 5) : cards);
    let top = null;
    const n = cards.length, pick = [];
    const walk = (start) => {
      if (pick.length === 5) { const sc = lowRank(pick.map((i) => cards[i])); if (!top || P.cmp(sc, top) < 0) top = sc; return; }
      for (let i = start; i < n; i++) { pick.push(i); walk(i + 1); pick.pop(); }
    };
    walk(0);
    return top;
  }
  const lowChar = (r) => (r === 1 ? 'A' : r === 10 ? '10' : '23456789TJQK'[r - 2]);
  const lowWord = (r) => (r === 1 ? 'Ace' : C.RANK_WORD[r]);
  const lowPlural = (r) => (r === 6 ? 'Sixes' : lowWord(r) + 's');
  function describeLow(sc) {
    switch (sc[0]) {
      case 0: return sc[1] === 5 && sc.length === 6 ? 'Wheel, 5-4-3-2-A' : `${lowWord(sc[1])} Low, ${sc.slice(1).map(lowChar).join('-')}`;
      case 1: return `Pair of ${lowPlural(sc[1])}`;
      case 2: return `Two Pair, ${lowPlural(sc[1])} and ${lowPlural(sc[2])}`;
      case 3: return `Three ${lowPlural(sc[1])}`;
      case 4: return `Full House, ${lowPlural(sc[1])} Over ${lowPlural(sc[2])}`;
      default: return `Four ${lowPlural(sc[1])}`;
    }
  }

  // A player's hand, valued and named: the best five of their cards (with the shared card, if one was
  // dealt), high, or in Razz low. better(a, b) > 0 when a wins.
  const isRazz = (s) => s.opts.style === 'razz';
  const valueOf = (s, cards) => (isRazz(s) ? lowBest(cards) : P.evaluate(cards));
  const better = (s, a, b) => (isRazz(s) ? P.cmp(b, a) : P.cmp(a, b));
  const nameOf = (s, sc) => (isRazz(s) ? describeLow(sc) : P.describe(sc));
  const handOf = (s, i) => s.players[i].cards.concat(s.board);
  const upCards = (p) => p.cards.filter((c, k) => p.up[k]);

  // ---------- the table ----------

  const canAct = P.canAct;
  function log(s, text) { s.log.push(text); if (s.log.length > 80) s.log.shift(); }
  const inHand = (s) => s.players.map((p, i) => i).filter((i) => !s.players[i].out && !s.players[i].folded);
  // Seats from the dealer's left round to the dealer, for dealing and for breaking ties.
  const fromLeft = (s, list) => list.slice().sort((a, b) => ((a - s.button - 1 + s.n) % s.n) - ((b - s.button - 1 + s.n) % s.n));

  function create(opts, names, rng) {
    opts = normalise(opts);
    rng = rng || Math.random;
    const s = {
      game: 'stud', opts: Object.assign(opts, { limit: opts.bet, exactlyTwo: false, deck: 'full' }), names, n: names.length, rng, log: [],
      players: names.map(() => ({ chips: opts.chips, cards: [], up: [], folded: false, allIn: false, bet: 0, total: 0, out: false, acted: false, capped: false, drew: null, threw: [] })),
      button: Math.floor(rng() * names.length), handNo: 0, rebuys: names.map(() => 0),
      style: names.map(() => (rng() - 0.5) * 0.1), // each bot leans a little loose or tight
    };
    startHand(s);
    return s;
  }

  function startHand(s) {
    const o = s.opts;
    s.handNo++;
    s.sb = o.sb * P.blindMult(o, s.handNo); s.bb = s.sb * 2; s.small = s.bb; s.big = s.bb * 2;
    if (o.rebuy === 'buy') {
      s.players.forEach((p, i) => { if (!p.out && p.chips === 0) { p.chips = o.chips; s.rebuys[i]++; log(s, `${s.names[i]} Ran Out of Chips and Bought Back In`); } });
    }
    for (const p of s.players) Object.assign(p, { cards: [], up: [], folded: false, allIn: false, bet: 0, total: 0, acted: false, capped: false, drew: null, threw: [], did: null });
    const alive = (p) => !p.out;
    s.button = P.nextSeat(s, s.button, alive);
    s.deck = C.shuffle(C.deck(), s.rng);
    Object.assign(s, { board: [], muck: [], dead: [], result: null, auto: 0, winner: null, winners: null, opener: null, bringSeat: null, bringing: false, sbSeat: null, bbSeat: null, ante: 0, bringIn: 0, openPair: false });
    s.currentBet = 0; s.raises = 0; s.betUnit = s.small; s.minRaise = s.bb; s.fullTo = null; s.noCap = false;
    const seats = fromLeft(s, s.players.map((p, i) => i).filter((i) => alive(s.players[i])));
    const dead = (p, a) => { a = Math.min(a, p.chips); p.chips -= a; p.total += a; if (!p.chips) p.allIn = true; };
    const deal = (up) => { for (const i of seats) { s.players[i].cards.push(s.deck.pop()); s.players[i].up.push(up); } };

    if (o.style === 'draw') {
      for (let k = 0; k < 5; k++) deal(false);
      for (const i of seats) sortHand(s.players[i]);
      s.phase = 'before';
      if (o.forced === 'ante') {
        s.ante = s.sb;
        for (const i of seats) dead(s.players[i], s.ante);
        log(s, `Hand ${s.handNo}: Ante ${s.ante}, ${s.names[s.button]} Deals`);
        s.turn = s.button;
      } else {
        s.sbSeat = seats.length === 2 ? s.button : seats[0];
        s.bbSeat = P.nextSeat(s, s.sbSeat, alive);
        P.put(s, s.sbSeat, s.sb); P.put(s, s.bbSeat, s.bb);
        s.currentBet = s.bb; s.raises = 1;
        log(s, `Hand ${s.handNo}: Blinds ${s.sb}/${s.bb}, ${s.names[s.button]} Has the Button`);
        s.turn = s.bbSeat;
      }
      return moveOn(s);
    }

    // Stud and Razz: everyone antes, two cards down and one up, and the bring-in.
    s.ante = Math.max(1, Math.round(s.small / 10));
    s.bringIn = Math.max(s.ante, Math.ceil(s.small / 4));
    for (const i of seats) dead(s.players[i], s.ante);
    deal(false); deal(false); deal(true);
    s.phase = 'third';
    const key = (i) => { const c = upCards(s.players[i])[0]; return (isRazz(s) ? low(rv(c)) : rv(c)) * 4 + SUIT_ORDER.indexOf(c[1]); };
    s.bringSeat = seats.reduce((a, b) => (isRazz(s) ? key(b) > key(a) : key(b) < key(a)) ? b : a);
    const card = upCards(s.players[s.bringSeat])[0];
    // (With fewer than two players able to bet, nobody brings it in: the cards are dealt out.)
    if (s.players.filter(canAct).length < 2) {
      log(s, `Hand ${s.handNo}: Ante ${s.ante}, Nobody Is Left to Bet Against`);
      s.turn = s.bringSeat; s.bringSeat = null;
      return moveOn(s);
    }
    log(s, `Hand ${s.handNo}: Ante ${s.ante}, ${s.names[s.bringSeat]} Brings It In With the ${C.label(card)}`);
    s.turn = s.bringSeat;
    // A bring-in left with nothing after the ante is all-in: the next player who can bet brings it in
    // in their place (or completes), unless nobody else is left to bet against.
    if (!canAct(s.players[s.bringSeat])) {
      const all = s.bringSeat;
      s.bringSeat = s.turn = P.nextSeat(s, all, canAct);
      log(s, `${s.names[all]} Is All-In From the Ante: ${s.names[s.bringSeat]} Brings It In`);
    }
    s.bringing = true;
  }

  // Draw hands are kept high to low, as Hold'em's hole cards are.
  const sortHand = (p) => { p.cards.sort((a, b) => rv(b) - rv(a)); };

  // After an action: who acts next, or the betting round is over.
  function moveOn(s) {
    const left = inHand(s);
    if (left.length === 1) return finish(s, false);
    const actors = s.players.filter(canAct);
    let settled = actors.every((p) => p.acted && p.bet === s.currentBet);
    if (!settled && actors.length <= 1) {
      const top = Math.max(0, ...s.players.filter((p) => !canAct(p) && !p.folded && !p.out).map((p) => p.bet));
      settled = actors.every((p) => p.bet >= top);
    }
    if (settled) { s.turn = null; s.auto = 900; return; }
    s.turn = P.nextSeat(s, s.turn, (p) => canAct(p) && !(p.acted && p.bet === s.currentBet));
  }

  // What a player may do now: poker.js's limits, with the bring-in (post it or complete to the small
  // bet), completing a bring-in, and the open pair on fourth street (bet small or big).
  function limits(s, seat) {
    const p = s.players[seat], L = P.limits(s, seat), stack = p.bet + p.chips;
    if (s.bringing) {
      return Object.assign(L, { bringIn: Math.min(s.bringIn, p.chips), toCall: 0, canCheck: false, canRaise: stack > s.bringIn, minTo: Math.min(stack, s.small), maxTo: Math.min(stack, s.small), isBet: true, complete: true });
    }
    const base = P.fullBase(s);
    if (completing(s)) {
      L.minTo = L.maxTo = Math.min(stack, s.small); L.complete = true;
    } else if (s.openPair && s.phase === 'fourth' && s.betUnit !== s.big && !(s.opts.openPair === 'first' && s.currentBet > 0)) {
      // The open pair: until somebody bets or raises by the big bet, each bet or raise may be small or big
      // (with The First Bet Sets the Size, only the first; a small one keeps the raises small).
      L.minTo = Math.min(stack, base + s.small); L.maxTo = Math.min(stack, base + s.big); L.complete = false;
      L.sizes = L.minTo === L.maxTo ? [L.minTo] : [L.minTo, L.maxTo];
    }
    return L;
  }

  // Third street, the bring-in made: the next bet completes it to the small bet.
  const completing = (s) => s.opts.style !== 'draw' && s.phase === 'third' && s.currentBet > 0 && P.fullBase(s) < s.small;

  function act(s, seat, a) {
    if (s.turn !== seat) throw new Error('It Is Not Your Turn');
    if (s.phase === 'draw') return draw(s, seat, a);
    if (!BETTING.includes(s.phase)) throw new Error('It Is Not Your Turn');
    const p = s.players[seat], name = s.names[seat];
    if (s.bringing) {
      if (a.type === 'fold' || a.type === 'check') throw new Error('The Bring-In Has to Be Put In');
      if (a.type === 'bring' || a.type === 'call') {
        const paid = P.put(s, seat, s.bringIn);
        // (Short of the bring-in and all-in, the others still come in for the whole bring-in.)
        s.currentBet = Math.max(p.bet, s.bringIn); s.bringing = false; p.acted = true; p.faced = s.currentBet;
        log(s, `${name} Brings It In for ${paid}${p.allIn ? ' and Is All-In' : ''}`);
        p.did = p.allIn ? 'All-In' : `Bring-In ${paid}`;
        return moveOn(s);
      }
    }
    const toCall = Math.max(0, s.currentBet - p.bet);
    if (a.type === 'call' && toCall === 0) a = { type: 'check' };
    if (a.type === 'fold') {
      p.folded = true; s.dead.push(...upCards(p)); s.muck.push(...p.cards);
      log(s, `${name} Folds`);
      p.did = 'Fold';
    } else if (a.type === 'check') {
      if (toCall > 0) throw new Error('You Cannot Check: there is a bet to call.');
      log(s, `${name} Checks`);
      p.did = 'Check';
    } else if (a.type === 'call') {
      const paid = P.put(s, seat, toCall);
      log(s, `${name} Calls ${paid}${p.allIn ? ' and Is All-In' : ''}`);
      p.did = p.allIn ? 'All-In' : `Call ${paid}`;
    } else if (a.type === 'raise') {
      const L = limits(s, seat), to = Math.floor(Number(a.amount));
      if (!L.canRaise) throw new Error('You Cannot Raise Here');
      if (L.sizes ? !L.sizes.includes(to) : !(to >= L.minTo && to <= L.maxTo)) throw new Error(L.sizes ? `The Bet Is ${L.sizes.join(' or ')}` : `A Raise Must Be Between ${L.minTo} and ${L.maxTo}`);
      const fixed = s.opts.limit === 'fixed', base = P.fullBase(s), third = completing(s) || s.bringing;
      const opening = s.currentBet === 0 && !s.bringing, nothingIn = s.currentBet === 0, size = to - base, allIn = to === p.bet + p.chips;
      // The open pair: a big bet or raise on fourth street makes it a big-bet round.
      if (L.sizes && to - base >= s.big) s.betUnit = s.big;
      // A full raise reopens the betting; a short all-in only asks the others to call. (In fixed-limit
      // an all-in of half a bet or more counts as a full one.)
      const unit = third ? s.small - base : s.betUnit;
      const full = fixed ? !allIn || size * 2 >= unit : size >= s.minRaise;
      P.put(s, seat, to - p.bet);
      for (const q of s.players) {
        if (q === p || !canAct(q)) continue;
        // (A short all-in reopens it for a player who has acted only once the bets since they acted
        // add up to a full raise: a whole bet in fixed-limit.)
        if (full) { q.acted = false; q.capped = false; } else if (q.acted || q.capped) { q.acted = false; q.capped = to - (q.faced != null ? q.faced : q.bet) < (fixed ? unit : s.minRaise); }
      }
      if (full && !fixed) s.minRaise = size;
      s.currentBet = to;
      if (full || !fixed) s.raises++; // (fixed-limit, a short all-in is not counted towards the cap)
      P.counted(s, to, base, full, unit);
      if (s.opener == null) s.opener = seat;
      const how = L.complete && to === base + unit ? ['Completes to', 'Complete to'] : opening || nothingIn ? ['Bets', 'Bet'] : ['Raises to', 'Raise to'];
      log(s, `${name} ${how[0]} ${to}${p.allIn ? ' and Is All-In' : ''}`);
      p.did = p.allIn ? 'All-In' : `${how[1]} ${to}`;
      s.bringing = false;
    } else {
      throw new Error('Unknown Move');
    }
    p.acted = true; p.faced = s.currentBet; // the bet they last faced, for short all-ins after
    moveOn(s);
  }

  // The most a player may throw away in the draw, keeping `kept`.
  function drawLimit(o, kept) {
    if (o.drawMax === 5) return 5;
    if (o.drawMax === 'ace') return kept.length === 1 && kept[0][0] === 'A' ? 4 : 3;
    return 3;
  }
  // One player's draw: the cards they throw away (none, to stand pat), and as many dealt in their place.
  // When the stock runs out, the cards thrown away so far, but not this player's own, are shuffled
  // to deal from.
  function draw(s, seat, a) {
    const p = s.players[seat], name = s.names[seat];
    if (!a || a.type !== 'draw' || !Array.isArray(a.cards)) throw new Error('Choose the Cards to Throw Away, or None to Stand Pat');
    const out = Array.from(new Set(a.cards));
    if (!out.every((c) => p.cards.includes(c))) throw new Error('You Do Not Hold That Card');
    const kept = p.cards.filter((c) => !out.includes(c));
    if (out.length > drawLimit(s.opts, kept)) throw new Error(s.opts.drawMax === 'ace' ? 'You May Draw Three Cards, or Four Keeping an Ace' : `You May Draw at Most ${drawLimit(s.opts, kept)} Cards`);
    p.cards = kept; p.up = kept.map(() => false);
    p.threw = out.slice();
    for (let k = 0; k < out.length; k++) {
      if (!s.deck.length) {
        s.deck = C.shuffle(s.muck, s.rng); s.muck = [];
        // (folded hands go in with them, so a player who folded no longer holds cards someone may be dealt)
        for (const q of s.players) if (q.folded) { q.cards = []; q.up = []; }
        log(s, 'The Stock Has Run Out: The Cards Thrown Away Are Shuffled to Deal From');
      }
      if (!s.deck.length) break; // (cannot happen with eight players and five cards each)
      p.cards.push(s.deck.pop()); p.up.push(false);
    }
    s.muck.push(...out);
    sortHand(p);
    p.drew = out.length;
    log(s, out.length ? `${name} Draws ${out.length}` : `${name} Stands Pat`);
    const next = fromLeft(s, inHand(s)).find((i) => s.players[i].drew == null);
    if (next != null) { s.turn = next; return; }
    // Everyone has drawn: the second round of betting.
    startRound(s, 'after');
  }

  // A betting round after the first: bets back to nothing, and who starts it.
  function startRound(s, phase) {
    for (const p of s.players) { p.bet = 0; p.acted = false; p.capped = false; p.faced = null; p.did = null; }
    s.phase = phase; s.currentBet = 0; s.raises = 0; s.minRaise = s.bb; s.fullTo = null; s.noCap = false;
    s.betUnit = ['fifth', 'sixth', 'seventh', 'after'].includes(phase) ? s.big : s.small;
    s.openPair = false;
    if (s.players.filter(canAct).length <= 1) { s.turn = null; s.auto = 1300; return; } // all-in: deal the rest out
    const live = inHand(s);
    let first;
    if (phase === 'after') {
      // After the draw: the player on the dealer's left, or with antes, whoever opened the betting.
      first = s.opts.forced === 'ante' && s.opener != null ? s.opener : fromLeft(s, live)[0];
    } else {
      // Stud and Razz: the best hand showing (in Razz the lowest); a tie, the first from the dealer's left.
      const show = (i) => (isRazz(s) ? lowRank(upCards(s.players[i])) : P.evaluate(upCards(s.players[i])));
      first = fromLeft(s, live).reduce((a, b) => (better(s, show(b), show(a)) > 0 ? b : a));
      if (phase === 'fourth' && !isRazz(s) && s.opts.openPair !== 'off') s.openPair = live.some((i) => { const u = upCards(s.players[i]); return u.length === 2 && u[0][0] === u[1][0]; });
    }
    // (Starting from someone all-in, the next player who can still bet begins.)
    s.turn = canAct(s.players[first]) ? first : P.nextSeat(s, first, canAct);
  }

  // Timed step once a betting round is over: the draw, the next street, or the showdown.
  function advance(s) {
    s.auto = 0;
    if (s.phase === 'seventh' || s.phase === 'after') return finish(s, true);
    if (s.phase === 'before') {
      for (const p of s.players) { p.bet = 0; p.acted = false; p.capped = false; p.faced = null; p.did = null; }
      s.currentBet = 0;
      s.phase = 'draw';
      s.turn = fromLeft(s, inHand(s))[0];
      return;
    }
    const street = STREETS[STREETS.indexOf(s.phase) + 1], live = fromLeft(s, inHand(s));
    if (street === 'seventh' && s.deck.length < live.length) {
      // Not enough cards for everyone: one card face up in the middle, for all.
      s.board.push(s.deck.pop());
      log(s, 'Too Few Cards Left for Everyone: One Card Is Dealt Face Up for All to Share');
    } else {
      for (const i of live) { s.players[i].cards.push(s.deck.pop()); s.players[i].up.push(street !== 'seventh'); }
    }
    startRound(s, street);
  }

  // Players in order of their highest card by suit (in Razz, their lowest: the ace low, clubs lowest).
  function bySuit(s, list) {
    const key = (c) => (isRazz(s) ? -(low(rv(c)) * 4 + SUIT_ORDER.indexOf(c[1])) : rv(c) * 4 + SUIT_ORDER.indexOf(c[1]));
    const top = (i) => Math.max(...s.players[i].cards.map(key));
    return list.slice().sort((a, b) => top(b) - top(a));
  }

  // The showdown, or the last player in: each pot to its best hand (in Razz the lowest). Odd chips, in
  // Draw, to the first winner clockwise from the dealer; in Stud to the highest card by suit, in Razz
  // the lowest, as Robert's Rules have it (of the player's own cards, not one shared by all).
  function finish(s, showdown) {
    s.turn = null; s.auto = 0; s.bringing = false;
    const live = inHand(s);
    const result = { showdown, shown: showdown ? live : [], pots: [], hands: {} };
    const sc = {};
    if (showdown) for (const i of live) { sc[i] = valueOf(s, handOf(s, i)); result.hands[i] = nameOf(s, sc[i]); }
    if (showdown && !isRazz(s)) Object.assign(result.hands, P.describeAll(sc)); // (the kicker named, where it settles two hands of one name)
    const pots = P.sidePots(s);
    pots.forEach((pot, idx) => {
      // A bet nobody could match goes back, less any that came from a player who folded, which is won.
      if (pot.eligible.length === 1 && pots.length > 1 && idx > 0) {
        const back = P.unmatched(s, pots), won = pot.amount - back;
        if (won) {
          s.players[pot.eligible[0]].chips += won;
          result.pots.push({ amount: won, winners: pot.eligible, returned: false });
          log(s, `${s.names[pot.eligible[0]]} Wins ${won}`);
        }
        if (!back) return;
        s.players[pot.eligible[0]].chips += back;
        result.pots.push({ amount: back, winners: pot.eligible, returned: true });
        return log(s, `${s.names[pot.eligible[0]]} Gets ${back} Back: Nobody Could Match the Bet`);
      }
      let winners = pot.eligible;
      if (showdown && winners.length > 1) {
        const top = winners.reduce((b, i) => (better(s, sc[i], sc[b]) > 0 ? i : b));
        winners = winners.filter((i) => better(s, sc[i], sc[top]) === 0);
      }
      const order = s.opts.style === 'draw' ? fromLeft(s, winners) : bySuit(s, winners), share = Math.floor(pot.amount / order.length);
      let odd = pot.amount - share * order.length;
      for (const i of order) { s.players[i].chips += share + (odd > 0 ? 1 : 0); odd--; }
      result.pots.push({ amount: pot.amount, winners, returned: false });
      const how = showdown && pot.eligible.length > 1 ? ` With ${P.aHand(result.hands[winners[0]])}` : '';
      log(s, `${winners.map((i) => s.names[i]).join(' and ')} ${winners.length > 1 ? 'Split' : 'Wins'} ${pot.amount}${how}`);
    });
    s.result = result;
    const buying = s.opts.rebuy === 'buy';
    // (Whoever has lost their last chip is written down as out, as at Poker.)
    s.players.forEach((p, i) => { if (!buying && !p.out && p.chips === 0) { p.out = true; log(s, `${s.names[i]} Is Out`); } p.bet = 0; });
    if (buying) {
      if (s.handNo >= s.opts.hands) {
        const top = Math.max(...s.players.map((p, i) => P.score(s, i)));
        s.winners = s.players.map((p, i) => i).filter((i) => P.score(s, i) === top);
        s.phase = 'gameOver'; s.winner = s.winners[0];
        log(s, `${s.winners.map((i) => s.names[i]).join(' and ')} ${s.winners.length > 1 ? 'Share' : 'Wins'} the Game`);
      } else s.phase = 'handOver';
      return;
    }
    const left = s.players.filter((p) => !p.out);
    if (left.length === 1) {
      s.phase = 'gameOver'; s.winner = s.players.indexOf(left[0]);
      log(s, `${s.names[s.winner]} Wins the Game`);
    } else s.phase = 'handOver';
  }

  function next(s) { if (s.phase === 'handOver') startHand(s); }
  function pending(s) { return s.turn != null && (BETTING.includes(s.phase) || s.phase === 'draw') ? [s.turn] : []; }

  // What one seat sees: everyone's up cards, their own down cards, and at a showdown the hands shown.
  // A folded hand is gone from the table, as online.
  function view(s, seat) {
    const shown = s.result ? s.result.shown : [];
    const me = s.players[seat];
    const myTurn = seat === s.turn && pending(s).length > 0;
    const told = me && s.opts.tellHand !== false && me.cards.length && !me.folded;
    return {
      game: 'stud', style: s.opts.style, opts: s.opts, phase: s.phase, street: STREET_WORD[s.phase] || null, handNo: s.handNo,
      pot: P.shownPot(s), ante: s.ante, bringIn: s.bringIn, small: s.small, big: s.big, sb: s.sb, bb: s.bb,
      button: s.button, sbSeat: s.sbSeat, bbSeat: s.bbSeat, bringSeat: s.phase === 'third' ? s.bringSeat : null, board: s.board,
      rebuys: s.opts.rebuy === 'buy' ? s.rebuys : null, hands: s.opts.rebuy === 'buy' ? s.opts.hands : null,
      turn: s.turn, currentBet: s.currentBet, betUnit: s.betUnit,
      players: s.players.map((p, i) => {
        const open = i === seat || shown.includes(i), gone = p.folded && i !== seat, ups = upCards(p);
        return {
          chips: p.chips, bet: p.bet, folded: p.folded, allIn: p.allIn, out: p.out, drew: p.drew, count: gone ? 0 : p.cards.length,
          cards: gone ? [] : p.cards.map((c, k) => (open || p.up[k] ? c : null)), up: gone ? [] : p.up.slice(),
          did: p.did || null, // what they did last this betting round
          // Stud and Razz from fourth street: what the up cards make, which everyone can see.
          showing: !p.folded && !p.out && !s.result && ups.length >= 2 ? nameOf(s, valueOf(s, ups)) : null,
        };
      }),
      actions: myTurn && s.phase !== 'draw' ? limits(s, seat) : null,
      hand: me ? me.cards.slice() : [], // (one's own cards, in the order dealt: the page keeps a choice of them while they are held)
      drawing: myTurn && s.phase === 'draw' ? { max: drawLimit(s.opts, []), ace: s.opts.drawMax === 'ace' } : null,
      myHand: told ? (s.result && s.result.showdown && s.result.hands[seat]) || nameOf(s, valueOf(s, handOf(s, seat))) : null,
      result: s.result, winner: s.winner, winners: s.winners || (s.winner != null ? [s.winner] : null), log: s.log.slice(-40),
      // The main and side pots while someone is all-in; at a showdown, the cards that play for each winner.
      pots: s.result ? null : P.potsShown(s), lit: litCards(s),
    };
  }
  // At a showdown: the five cards that play for each player who won a pot (with the shared card, if one was dealt).
  function litCards(s) {
    const r = s.result;
    if (!r || !r.showdown) return null;
    const out = {};
    for (const p of r.pots) {
      if (p.returned) continue;
      for (const i of p.winners) if (!out[i]) out[i] = P.fiveOf(handOf(s, i), valueOf(s, handOf(s, i)), (five) => valueOf(s, five), 0) || [];
    }
    return out;
  }

  // ---------- the computer ----------

  // Which cards to throw away in the draw: nothing from a straight or better; the odd card from two
  // pair or four to a flush or an open-ended straight; two to three of a kind; three to a pair; else
  // keep an ace (and draw four, where that is allowed) or the two highest cards.
  function drawChoice(o, cards) {
    const sc = P.evaluate(cards);
    if (sc[0] >= 4) return [];
    const by = {};
    for (const c of cards) (by[rv(c)] = by[rv(c)] || []).push(c);
    const keepRanks = (ranks) => cards.filter((c) => !ranks.includes(rv(c)));
    if (sc[0] === 3 || sc[0] === 2 || sc[0] === 1) {
      const made = sc[0] === 2 ? [sc[1], sc[2]] : [sc[1]];
      return keepRanks(made);
    }
    for (const suit of 'CDHS') { const f = cards.filter((c) => c[1] === suit); if (f.length === 4) return cards.filter((c) => c[1] !== suit); }
    const rs = cards.map(rv).sort((a, b) => a - b);
    for (let skip = 0; skip < 5; skip++) {
      const four = rs.filter((r, k) => k !== skip);
      if (four[3] - four[0] === 3 && four[0] >= 2 && four[3] <= 13) return cards.filter((c) => rv(c) === rs[skip]).slice(0, 1);
    }
    const sorted = cards.slice().sort((a, b) => rv(b) - rv(a));
    if (sorted[0][0] === 'A' && drawLimit(o, [sorted[0]]) === 4) return sorted.slice(1);
    return sorted.slice(2);
  }

  // Monte Carlo chance of winning: the cards nobody has seen are dealt to everyone's unknown places, and
  // the rest of the hand is played out. In Draw each opponent is dealt a hand that would have drawn as
  // many cards as they did (or, before the draw, draws as the computer would). `opps`: the opponents
  // simulated (before the draw and on third street, only the likeliest to stay).
  function equity(s, seat, opps, iters) {
    const me = s.players[seat], draw = s.opts.style === 'draw';
    const known = new Set(me.cards.concat(me.threw, s.board, s.dead));
    s.players.forEach((q, i) => { if (i !== seat && !q.folded) for (const c of upCards(q)) known.add(c); });
    const pool = C.deck().filter((c) => !known.has(c));
    const rng = s.rng, need = draw ? 7 : 7 - s.board.length;
    let win = 0;
    const take = (k) => { const out = []; for (let i = 0; i < k && pool.length; i++) { const j = Math.floor(rng() * pool.length); out.push(pool[j]); pool[j] = pool[pool.length - 1]; pool.pop(); } return out; };
    for (let it = 0; it < iters; it++) {
      const used = [];
      const grab = (k) => { const x = take(k); used.push(...x); return x; };
      let mine;
      if (draw) {
        mine = me.cards.slice();
        if (me.drew == null) { const out = drawChoice(s.opts, mine); mine = mine.filter((c) => !out.includes(c)).concat(grab(out.length)); }
      } else mine = me.cards.concat(grab(Math.max(0, need - me.cards.length)), s.board);
      const sc = valueOf(s, mine);
      let beaten = false, ties = 0;
      for (const i of opps) {
        const q = s.players[i];
        let theirs;
        if (draw) {
          let hand = grab(5);
          if (hand.length < 5) break; // (seven opponents drawing can use up every unseen card: the rest go unplayed)
          let out = drawChoice(s.opts, hand);
          // A hand that matches the number they drew, where one turns up in a few deals.
          for (let tries = 0; q.drew != null && out.length !== q.drew && tries < 4; tries++) { pool.push(...hand); used.splice(used.length - 5, 5); hand = grab(5); out = drawChoice(s.opts, hand); }
          if (q.drew != null && out.length !== q.drew) out = hand.slice(0, q.drew);
          theirs = hand.filter((c) => !out.includes(c)).concat(grab(out.length));
          if (theirs.length < 5) break;
        } else theirs = upCards(q).concat(grab(Math.max(0, need - upCards(q).length)), s.board);
        const c = better(s, valueOf(s, theirs), sc);
        if (c > 0) { beaten = true; break; }
        if (c === 0) ties++;
      }
      if (!beaten) win += 1 / (ties + 1);
      pool.push(...used);
    }
    return win / iters;
  }

  // How good a starting hand is, from 0 to 1: Draw's five cards before the draw, or the first three in
  // Stud and Razz. Stud: three of a kind, a pair (better high, and hidden), three to a flush or a
  // straight; Razz: three different cards of 8 or under, the lower the better.
  function starting(s, p) {
    const cards = p.cards, ranks = cards.map(rv);
    if (s.opts.style === 'draw') {
      const sc = P.evaluate(cards);
      if (sc[0] >= 3) return 1;
      if (sc[0] === 2) return 0.9;
      if (sc[0] === 1) return sc[1] >= 11 ? 0.7 : 0.45;
      if (drawChoice(s.opts, cards).length === 1) return 0.5; // four to a flush or an open-ended straight
      return ranks.includes(14) && ranks.includes(13) ? 0.2 : 0.1;
    }
    if (isRazz(s)) {
      const lows = Array.from(new Set(cards.map((c) => low(rv(c))))).filter((r) => r <= 8);
      if (lows.length < 3) return 0.15;
      const top = Math.max(...lows);
      return top <= 5 ? 0.9 : top <= 7 ? 0.7 : 0.5;
    }
    const sc = P.evaluate(cards);
    if (sc[0] === 3) return 1;
    if (sc[0] === 1) return (sc[1] >= 10 ? 0.75 : 0.5) + (p.up[2] && rv(p.cards[2]) === sc[1] ? 0 : 0.05);
    const suited = cards.every((c) => c[1] === cards[0][1]);
    const sorted = ranks.slice().sort((a, b) => a - b), close = sorted[2] - sorted[0] <= 4;
    if (suited) return close ? 0.65 : 0.5;
    if (close && sorted[0] >= 5) return 0.45;
    return Math.max(...ranks) === 14 ? 0.25 : 0.15;
  }

  function bot(s, seat) {
    const p = s.players[seat], rng = s.rng, draw = s.opts.style === 'draw';
    if (s.phase === 'draw') return { type: 'draw', cards: drawChoice(s.opts, p.cards) };
    const L = limits(s, seat);
    let opps = inHand(s).filter((i) => i !== seat);
    const early = s.phase === 'before' || s.phase === 'third';
    const start = early ? starting(s, p) : 0;
    const bets = draw && s.opts.forced !== 'ante' ? s.raises - 1 : s.raises; // (in Draw with blinds the big blind counts as the bet)
    // Starting hands: a hand not worth playing is folded to a bet before any sums are done. Facing a
    // raise (in Stud a completed bet) it takes more than to call the blind or the bring-in.
    if (early && L.toCall > 0 && !s.bringing) {
      const raised = draw ? s.raises > 1 || (s.opts.forced === 'ante' && s.currentBet > 0) : s.currentBet > s.bringIn;
      if (start + s.style[seat] < (raised ? 0.6 : 0.4)) return { type: 'fold' };
    }
    // A strong start is bet (in Stud completed, or raised) by its own worth, not by sums against random
    // hands, which a full table makes look poor: the best always while no more than a bet has been made
    // before it (or two raises, three of a kind), a good one most of the time while nobody has raised.
    if (early && L.canRaise && ((start >= 1 && s.raises <= 2) || (start >= 0.7 && s.raises <= 1 && s.rng() < 0.75))) {
      if (L.sizes || L.fixed || L.complete) return { type: 'raise', amount: L.minTo };
      const to = s.currentBet + Math.max(s.minRaise, Math.round((L.pot * 0.75) / s.sb) * s.sb);
      return { type: 'raise', amount: Math.max(L.minTo, Math.min(L.maxTo, to >= L.maxTo * 0.75 ? L.maxTo : to)) };
    }
    if (early && opps.length > 1) {
      // Most players fold early: weigh the hand against the most threatening half (in Stud the highest
      // card showing, in Razz the lowest; before the draw, any).
      const threat = (i) => { const u = upCards(s.players[i]); return !u.length ? 0 : isRazz(s) ? -low(rv(u[0])) : rv(u[0]); };
      opps = opps.slice().sort((a, b) => threat(b) - threat(a)).slice(0, Math.max(1, Math.round(opps.length / 2)));
    }
    const eq = equity(s, seat, opps, s.opts.style === 'draw' ? 90 : 70) + s.style[seat];
    const fair = 1 / (opps.length + 1);
    const decent = fair + (1 - fair) * 0.2, strong = fair + (1 - fair) * 0.42, monster = fair + (1 - fair) * 0.68;
    const r = rng();
    const raise = (frac) => {
      if (L.sizes) return { type: 'raise', amount: eq > strong ? L.sizes[L.sizes.length - 1] : L.sizes[0] };
      if (L.fixed || L.complete) return { type: 'raise', amount: L.minTo };
      let to = s.currentBet + Math.max(s.minRaise, Math.round((L.pot * frac) / s.sb) * s.sb);
      if (to >= L.maxTo * 0.75) to = L.maxTo;
      return { type: 'raise', amount: Math.max(L.minTo, Math.min(L.maxTo, to)) };
    };
    if (s.bringing) return L.canRaise && eq > strong && r < 0.7 ? raise(0) : { type: 'bring' };
    if (L.toCall === 0) {
      if (L.canRaise) {
        if (eq > monster) return r < 0.8 ? raise(0.75) : { type: 'check' };
        if (eq > strong && r < 0.75) return raise(0.6);
        if (eq > decent && r < 0.35) return raise(0.4);
        if (r < 0.06) return raise(0.5);
      }
      return { type: 'check' };
    }
    const odds = L.toCall / (L.pot + L.toCall);
    const big = L.toCall > L.pot * 0.6 || L.toCall > p.chips * 0.4;
    let margin = big ? 0.12 : 0.04;
    if (early && L.toCall <= Math.max(s.bringIn, s.opts.style === 'draw' && s.opts.forced !== 'ante' ? s.bb : 0)) margin = -0.08; // cheap to see another card
    if (L.canRaise && eq > monster && r < 0.7) return raise(0.8);
    if (L.canRaise && eq > strong && r < 0.3 && !big) return raise(0.6);
    if (eq - margin >= odds) return { type: 'call' };
    if (early && start >= 0.7 && bets <= 1) return { type: 'call' }; // (a strong start is not given up to a single bet)
    return { type: 'fold' };
  }

  // The move made for a player whose time has run out: never puts chips in beyond the bring-in.
  function idleMove(s, seat) {
    if (s.phase === 'draw') return { type: 'draw', cards: [] };
    if (s.bringing) return { type: 'bring' };
    const L = limits(s, seat);
    return L.canCheck ? { type: 'check' } : { type: 'fold' };
  }

  function say(s, seat, a) {
    const p = s.players[seat], toCall = Math.max(0, s.currentBet - p.bet);
    if (a.type === 'draw') return a.cards && a.cards.length ? `Drew ${a.cards.length}` : 'Stood Pat';
    if (a.type === 'bring') return 'Brought It In';
    if (a.type === 'fold') return 'Folded';
    if (a.type === 'check' || (a.type === 'call' && !toCall)) return 'Checked';
    if (a.type === 'call') return toCall >= p.chips ? `Called ${p.chips}, All-In` : `Called ${toCall}`;
    if (a.type === 'raise') {
      // (Worded as the log words it: "Completed" only for a raise to the whole bet.)
      const base = P.fullBase(s), unit = completing(s) || s.bringing ? s.small - base : s.betUnit;
      const whole = limits(s, seat).complete && Number(a.amount) === base + unit;
      return (whole ? 'Completed to ' : s.currentBet === 0 ? 'Bet ' : 'Raised to ') + a.amount + (a.amount >= p.bet + p.chips ? ', All-In' : '');
    }
    return null;
  }
  const handName = (s) => 'Hand ' + s.handNo;

  function slow(s, seat) {
    if (!BETTING.includes(s.phase) || s.bringing) return false;
    const p = s.players[seat], L = limits(s, seat);
    if (!L.toCall) return false;
    const before = L.pot - L.toCall;
    return (L.toCall >= 4 * s.bb && L.toCall * 2 >= before) || L.toCall * 5 >= p.chips * 2;
  }

  const E = {
    id: 'stud', name: 'Poker', STYLES, NAMES, boardless, normalise, seats: () => MAX, create, act, advance, next, pending, view, bot, idleMove, say, handName, slow,
    lowRank, lowBest, describeLow, drawChoice, drawLimit, equity, limits,
  };

  // The engine the room runs for Poker: a game of one of these is played here, every other by poker.js.
  // (A game saved before these existed is poker.js's, as it always was.)
  const ours = (s) => !!s && s.game === 'stud';
  const table = Object.assign({}, P, {
    boardless,
    // (Draw's own settings have their defaults too, so the new-game page shows a choice lit for each.)
    defaults: Object.assign({}, P.defaults, { bet: 'fixed', forced: 'blinds', drawMax: 'ace' }),
    normalise: (o) => (boardless(o) ? normalise(o) : P.normalise(o)),
    seats: (o) => (boardless(o) ? MAX : P.seats(o)),
    create: (o, names, rng) => (boardless(o) ? create(o, names, rng) : P.create(o, names, rng)),
  });
  for (const k of ['act', 'advance', 'next', 'pending', 'view', 'bot', 'idleMove', 'slow', 'say', 'handName']) table[k] = (s, ...a) => (ours(s) ? E : P)[k](s, ...a);
  E.table = table;
  return E;
});
