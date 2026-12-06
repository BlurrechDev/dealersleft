// Tripoley: three games in one deal, played for chips over a set number of deals.
//   1. Hearts stakes: whoever holds the paying hearts takes the chips on those parts of the layout.
//   2. Poker: one round of betting on the best five cards in each hand, for the Pot.
//   3. Michigan rummy: cards are played in rising sequence; first out takes the Kitty and is paid a
//      chip for every card the others still hold.
// Every deal each player puts one chip on each of the nine stakes. A stake nobody wins stays on
// the layout and grows. One spare hand is dealt that nobody plays, so sequences get stopped.
// Corner Aces (a setting): before the cards are dealt the dealer may put a chip on one of four
// corners, one for each Ace, and the others may match. A bettor dealt that Ace takes the corner.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'), require('./poker.js'));
  else (root.CT = root.CT || {}).tripoley = factory(root.CT.cards, root.CT.poker);
})(typeof self !== 'undefined' ? self : this, function (C, poker) {
  'use strict';

  const defaults = { players: 4, deals: 8, chips: 200, bet: 2, corners: false };
  const RAISE_CAP = 3;
  const RED = { H: true, D: true };

  // The layout. `cards` are the hearts that win a stake outright.
  const STAKES = [
    { id: 'AH', name: 'Ace of Hearts', cards: ['AH'] },
    { id: 'KH', name: 'King of Hearts', cards: ['KH'] },
    { id: 'QH', name: 'Queen of Hearts', cards: ['QH'] },
    { id: 'JH', name: 'Jack of Hearts', cards: ['JH'] },
    { id: 'TH', name: 'Ten of Hearts', cards: ['TH'] },
    { id: 'KQ', name: 'King and Queen of Hearts', cards: ['KH', 'QH'] },
    { id: 'run', name: '8, 9 and 10 of One Suit' },
    { id: 'kitty', name: 'Kitty' },
    { id: 'pot', name: 'Pot' },
  ];

  function normalise(opts) {
    const o = Object.assign({}, defaults, opts);
    o.players = Math.max(3, Math.min(7, Math.round(Number(o.players)) || defaults.players));
    o.deals = [4, 8, 12].includes(o.deals) ? o.deals : defaults.deals;
    o.chips = [100, 200, 500].includes(o.chips) ? o.chips : defaults.chips;
    o.bet = [1, 2, 5].includes(o.bet) ? o.bet : defaults.bet;
    o.corners = o.corners === true;
    return o;
  }
  const seats = (opts) => normalise(opts).players;

  function log(s, text) { s.log.push(text); if (s.log.length > 80) s.log.shift(); }
  const chipsText = (x) => `${x} Chip${x === 1 ? '' : 's'}`;
  const list = (names) => (names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0]);

  function create(opts, names, rng) {
    opts = normalise(opts);
    rng = rng || Math.random;
    const n = names.length;
    const s = {
      game: 'tripoley', opts, names: names.slice(), n, rng,
      dealNo: 0, dealer: Math.floor(rng() * n), chips: names.map(() => opts.chips),
      layout: {}, corners: { S: 0, H: 0, D: 0, C: 0 }, log: [], winners: null,
    };
    for (const st of STAKES) s.layout[st.id] = 0;
    startDeal(s);
    return s;
  }

  function startDeal(s) {
    s.dealNo++;
    s.dealer = (s.dealer + 1) % s.n;
    // Everyone dresses the layout: one chip on each stake.
    for (let i = 0; i < s.n; i++) s.chips[i] -= STAKES.length;
    for (const st of STAKES) s.layout[st.id] += s.n;
    s.hands = s.names.map(() => []); s.spare = [];
    s.swapped = null;
    s.claims = [];
    s.bet = null; s.poker = null; s.best = {};
    s.pile = []; s.played = []; s.lastSuit = null; s.leader = null; s.next = null; s.stopped = false;
    s.result = null; s.corner = null;
    log(s, `Deal ${s.dealNo}: ${s.names[s.dealer]} Deals, Everyone Puts ${chipsText(STAKES.length)} on the Layout`);
    if (s.opts.corners) {
      // The corners are bet on blind, so no card is dealt until everyone has answered.
      if (!s.corners) s.corners = { S: 0, H: 0, D: 0, C: 0 };
      s.corner = { suit: null, in: [], out: [], won: null };
      s.phase = 'corner'; s.turn = s.dealer; s.auto = 0;
      return;
    }
    dealCards(s);
  }

  // The whole deck goes round, one card at a time, to every player and to one spare hand.
  function dealCards(s) {
    const deck = C.shuffle(C.deck(), s.rng);
    const hands = Array.from({ length: s.n + 1 }, () => []);
    deck.forEach((card, k) => {
      const slot = k % (s.n + 1);
      hands[slot === s.n ? s.n : (s.dealer + 1 + slot) % s.n].push(card);
    });
    s.hands = hands.slice(0, s.n);
    s.spare = hands[s.n];
    s.phase = 'swap'; s.turn = s.dealer; s.auto = 0;
  }

  // ---------- the corner Aces ----------

  const cornerTotal = (s) => (s.corners ? C.SUITS.reduce((t, su) => t + (s.corners[su] || 0), 0) : 0);

  // The dealer names a corner (or leaves them alone); then each other player, from the dealer's
  // left, matches with one chip or does not.
  function cornerMove(s, seat, a) {
    const c = s.corner, name = s.names[seat];
    if (s.turn !== seat) throw new Error('It is not your turn');
    if (!c.suit) {
      if (a.suit == null) {
        c.out.push(seat);
        log(s, `${name} Leaves the Corners Alone`);
        return dealCards(s);
      }
      if (!C.SUITS.includes(a.suit)) throw new Error('Choose one of the four corners');
      c.suit = a.suit; c.in.push(seat);
      s.chips[seat]--; s.corners[c.suit]++;
      log(s, `${name} Puts a Chip on the ${C.label('A' + c.suit)} Corner`);
    } else {
      if (a.match === true) {
        c.in.push(seat); s.chips[seat]--; s.corners[c.suit]++;
        log(s, `${name} Matches on the ${C.label('A' + c.suit)} Corner`);
      } else { c.out.push(seat); log(s, `${name} Does Not Match`); }
    }
    const nextSeat = (seat + 1) % s.n;
    if (nextSeat === s.dealer) return dealCards(s);
    s.turn = nextSeat;
  }

  // Once the dealer has kept or swapped: a bettor holding the Ace takes everything on its corner.
  function payCorner(s) {
    const c = s.corner;
    if (!c || !c.suit) return;
    const ace = 'A' + c.suit, amount = s.corners[c.suit];
    const seat = c.in.find((i) => s.hands[i].includes(ace));
    if (seat == null) {
      c.won = { seat: null, amount };
      log(s, `Nobody Who Bet Holds the ${C.label(ace)}: ${chipsText(amount)} Stay on the Corner`.replace('1 Chip Stay', '1 Chip Stays'));
      return;
    }
    s.corners[c.suit] = 0; s.chips[seat] += amount;
    c.won = { seat, amount };
    log(s, `${s.names[seat]} Holds the ${C.label(ace)}: Takes the Corner (${chipsText(amount)})`);
  }

  // ---------- part one: the hearts stakes ----------

  function payStakes(s) {
    const win = (id, seatsWon, cards) => {
      const amount = s.layout[id];
      if (!amount || !seatsWon.length) return;
      const share = Math.floor(amount / seatsWon.length);
      if (!share) return;
      s.layout[id] = amount - share * seatsWon.length; // an odd chip stays for next time
      for (const i of seatsWon) s.chips[i] += share;
      s.claims.push({ stake: id, seats: seatsWon, amount: share, cards });
      const st = STAKES.find((x) => x.id === id);
      log(s, `${list(seatsWon.map((i) => s.names[i]))} ${seatsWon.length > 1 ? 'Share' : 'Takes'} the ${st.name}: ${chipsText(share)}${seatsWon.length > 1 ? ' Each' : ''}`);
    };
    for (const st of STAKES) {
      if (!st.cards) continue;
      const holder = s.hands.findIndex((h) => st.cards.every((c) => h.includes(c)));
      if (holder >= 0) win(st.id, [holder], st.cards);
    }
    const runs = [], shown = [];
    s.hands.forEach((h, i) => {
      const suit = C.SUITS.find((su) => ['8', '9', 'T'].every((r) => h.includes(r + su)));
      if (suit) { runs.push(i); shown.push('8' + suit, '9' + suit, 'T' + suit); }
    });
    win('run', runs, shown);
    if (!s.claims.length) log(s, 'Nobody Holds a Paying Heart: The Stakes Stay on the Layout');
  }

  // ---------- part two: poker ----------

  // The best five cards in a hand, found by trying every five.
  function bestFive(cards) {
    let top = null, pick = null;
    const n = cards.length, idx = [0, 1, 2, 3, 4];
    if (n < 5) return { sc: poker.evaluate(cards), cards: cards.slice() };
    for (;;) {
      const five = idx.map((i) => cards[i]);
      const sc = poker.evaluate(five);
      if (!top || poker.cmp(sc, top) > 0) { top = sc; pick = five; }
      let k = 4;
      while (k >= 0 && idx[k] === n - 5 + k) k--;
      if (k < 0) break;
      idx[k]++;
      for (let j = k + 1; j < 5; j++) idx[j] = idx[j - 1] + 1;
    }
    return { sc: top, cards: pick };
  }
  function bestOf(s, seat) {
    if (!s.best[seat]) {
      const b = bestFive(s.hands[seat]);
      s.best[seat] = { sc: b.sc, cards: b.cards, text: poker.describe(b.sc) };
    }
    return s.best[seat];
  }

  function startBetting(s) {
    s.bet = { current: 0, paid: s.names.map(() => 0), live: s.names.map(() => true), acted: s.names.map(() => false), raises: 0, total: 0 };
    s.phase = 'bet'; s.auto = 0;
    s.turn = (s.dealer + 1) % s.n;
    log(s, `Poker: ${chipsText(s.layout.pot)} in the Pot`);
  }

  function betLimits(s, seat) {
    const b = s.bet, toCall = b.current - b.paid[seat];
    return { toCall, canCheck: toCall === 0, canRaise: b.raises < RAISE_CAP, isBet: b.current === 0, unit: s.opts.bet, raiseTo: b.current + s.opts.bet };
  }

  function pay(s, seat, amount) {
    s.chips[seat] -= amount; s.bet.paid[seat] += amount; s.bet.total += amount;
  }

  function afterBet(s, seat) {
    const b = s.bet;
    const live = b.live.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
    const settled = live.every((i) => b.acted[i] && b.paid[i] === b.current);
    if (live.length === 1 || settled) return showdown(s, live);
    let i = seat;
    do { i = (i + 1) % s.n; } while (!b.live[i]);
    s.turn = i;
  }

  function showdown(s, live) {
    const amount = s.layout.pot + s.bet.total;
    let winners = live;
    const hands = {};
    if (live.length > 1) {
      for (const i of live) hands[i] = bestOf(s, i);
      const top = live.reduce((a, i) => (poker.cmp(hands[i].sc, hands[a].sc) > 0 ? i : a));
      winners = live.filter((i) => poker.cmp(hands[i].sc, hands[top].sc) === 0);
    }
    const share = Math.floor(amount / winners.length);
    for (const i of winners) s.chips[i] += share;
    s.layout.pot = amount - share * winners.length;
    s.poker = { winners, amount: share, shown: live.length > 1 ? live : [], hands: {} };
    for (const i of s.poker.shown) s.poker.hands[i] = { cards: hands[i].cards, text: hands[i].text };
    log(s, live.length > 1
      ? `${list(winners.map((i) => s.names[i]))} ${winners.length > 1 ? 'Split' : 'Wins'} the Pot (${chipsText(share)}${winners.length > 1 ? ' Each' : ''}) With ${hands[winners[0]].text}`
      : `${s.names[winners[0]]} Wins the Pot (${chipsText(share)}): Everyone Else Folded`);
    s.phase = 'showdown'; s.turn = null; s.auto = live.length > 1 ? 3200 : 1600;
  }

  // ---------- part three: Michigan rummy ----------

  const lowest = (hand, suit) => {
    const mine = hand.filter((c) => c[1] === suit);
    return mine.length ? mine.reduce((a, b) => (C.rv(b) < C.rv(a) ? b : a)) : null;
  };
  // The cards a player may start a sequence with: the lowest they hold in each suit they may lead.
  // After the first sequence the new suit must be of the other colour.
  function leadsFor(s, seat, any) {
    const out = [];
    for (const suit of C.SUITS) {
      if (!any && s.lastSuit && !!RED[suit] === !!RED[s.lastSuit]) continue;
      const c = lowest(s.hands[seat], suit);
      if (c) out.push(c);
    }
    return out;
  }

  // Whoever played last starts the next sequence. If they hold nothing of the other colour the
  // lead passes to the left; if nobody does, the same player may lead any suit.
  function setLeader(s, from) {
    s.stopped = false; s.next = null;
    let any = false, seat = from;
    for (let k = 0; k < s.n; k++) {
      const i = (from + k) % s.n;
      if (leadsFor(s, i, false).length) { seat = i; break; }
      if (k === s.n - 1) any = true;
    }
    s.leadAny = any;
    if (seat !== from) log(s, `${s.names[from]} Has No ${RED[s.lastSuit] ? 'Black' : 'Red'} Card: ${s.names[seat]} Leads`);
    const leads = leadsFor(s, seat, any);
    s.pile = [];
    if (leads.length === 1) { s.turn = null; s.next = { seat, card: leads[0] }; s.auto = 900; } // no choice to make
    else { s.turn = seat; s.auto = 0; }
  }

  function playCard(s, seat, card) {
    const hand = s.hands[seat];
    hand.splice(hand.indexOf(card), 1);
    s.pile.push({ seat, card });
    if (s.pile.length > 13) s.pile.shift();
    s.played.push(card);
    s.lastSuit = card[1];
    s.leader = seat;
    s.turn = null; s.next = null;
    if (!hand.length) return endRummy(s, seat);
    const up = card[0] === 'A' ? null : C.RANKS[C.RANKS.indexOf(card[0]) + 1] + card[1];
    const holder = up ? s.hands.findIndex((h) => h.includes(up)) : -1;
    if (holder >= 0) { s.next = { seat: holder, card: up }; s.auto = 650; return; }
    // Stopped: the next card is in the spare hand, or this was the ace.
    s.stopped = true; s.auto = 1000;
  }

  function endRummy(s, winner) {
    const kitty = s.layout.kitty;
    s.layout.kitty = 0;
    s.chips[winner] += kitty;
    const left = s.hands.map((h) => h.length);
    let paid = 0;
    left.forEach((k, i) => { if (i !== winner) { s.chips[i] -= k; paid += k; } });
    s.chips[winner] += paid;
    s.result = { winner, kitty, left, paid, shared: null };
    log(s, `${s.names[winner]} Is Out of Cards: Takes the Kitty (${chipsText(kitty)}) and ${chipsText(paid)} for the Cards Left`);
    s.auto = 0; s.turn = null;
    if (s.dealNo >= s.opts.deals) {
      // The last deal: whatever is still on the layout is shared out, any odd chips to the last winner.
      const rest = STAKES.reduce((t, st) => t + s.layout[st.id], 0) + cornerTotal(s);
      const share = Math.floor(rest / s.n);
      for (let i = 0; i < s.n; i++) s.chips[i] += share;
      s.chips[winner] += rest - share * s.n;
      for (const st of STAKES) s.layout[st.id] = 0;
      if (s.corners) for (const su of C.SUITS) s.corners[su] = 0;
      s.result.shared = rest ? share : null;
      if (rest) log(s, `The Layout Is Shared Out: ${chipsText(share)} Each`);
      const high = Math.max(...s.chips);
      s.winners = s.chips.map((c, i) => (c === high ? i : -1)).filter((i) => i >= 0);
      log(s, `${list(s.winners.map((i) => s.names[i]))} Won the Game`);
      s.phase = 'gameOver';
    } else s.phase = 'handOver';
  }

  // ---------- moves ----------

  function act(s, seat, a) {
    const name = s.names[seat];
    a = a || {};
    if (s.phase === 'corner') {
      if (a.type !== 'corner') throw new Error('The corners are being bet on');
      return cornerMove(s, seat, a);
    }
    if (a.type === 'swap') {
      if (s.phase !== 'swap' || seat !== s.dealer) throw new Error('Only the dealer may take the spare hand');
      s.swapped = a.take === true;
      if (s.swapped) { const mine = s.hands[seat]; s.hands[seat] = s.spare; s.spare = mine; }
      log(s, s.swapped ? `${name} Swaps for the Spare Hand` : `${name} Keeps the Hand Dealt`);
      payCorner(s);
      payStakes(s);
      s.phase = 'hearts'; s.turn = null;
      s.auto = (s.claims.length ? 1400 + 900 * s.claims.length : 1200) + (s.corner && s.corner.suit ? 1300 : 0) + 1600; // (the dealer's swap, or keep, is shown to the table meanwhile)
      return;
    }
    if (s.phase === 'bet') {
      if (s.turn !== seat) throw new Error('It is not your turn');
      const b = s.bet, L = betLimits(s, seat);
      if (a.type === 'call' && L.canCheck) a = { type: 'check' };
      if (a.type === 'fold') {
        b.live[seat] = false; log(s, `${name} Folds`);
      } else if (a.type === 'check') {
        if (!L.canCheck) throw new Error('You cannot check, there is a bet to call');
        log(s, `${name} Checks`);
      } else if (a.type === 'call') {
        pay(s, seat, L.toCall); log(s, `${name} Calls ${L.toCall}`);
      } else if (a.type === 'raise') {
        if (!L.canRaise) throw new Error('The betting is capped');
        b.current = L.raiseTo; b.raises++;
        pay(s, seat, b.current - b.paid[seat]);
        b.acted = b.acted.map(() => false);
        log(s, L.isBet ? `${name} Bets ${b.current}` : `${name} Raises to ${b.current}`);
      } else throw new Error('Unknown move');
      b.acted[seat] = true;
      afterBet(s, seat);
      return;
    }
    if (a.type === 'lead') {
      if (s.phase !== 'rummy' || s.turn !== seat) throw new Error('It is not your lead');
      if (!leadsFor(s, seat, s.leadAny).includes(a.card)) throw new Error('Lead the lowest card of a suit you may start');
      playCard(s, seat, a.card);
      return;
    }
    throw new Error('Unknown move');
  }

  // Timed steps: the stakes being paid, the showdown, and cards that have to be played.
  function advance(s) {
    s.auto = 0;
    if (s.phase === 'hearts') return startBetting(s);
    if (s.phase === 'showdown') {
      s.phase = 'rummy';
      log(s, `Michigan Rummy: ${chipsText(s.layout.kitty)} in the Kitty, ${s.names[s.poker.winners[0]]} Starts`);
      return setLeader(s, s.poker.winners[0]);
    }
    if (s.phase === 'rummy') {
      if (s.next) return playCard(s, s.next.seat, s.next.card);
      if (s.stopped) return setLeader(s, s.leader);
    }
  }

  function next(s) { if (s.phase === 'handOver') startDeal(s); }
  function pending(s) { return s.turn != null && ['corner', 'swap', 'bet', 'rummy'].includes(s.phase) ? [s.turn] : []; }

  // ---------- the computer ----------

  const PAYING = ['AH', 'KH', 'QH', 'JH', 'TH'];
  function bot(s, seat) {
    if (s.phase === 'corner') {
      // Blind, so there is nothing to judge but the chips already waiting on a corner.
      const c = s.corner;
      if (!c.suit) {
        const top = Math.max(...C.SUITS.map((su) => s.corners[su]));
        const rich = C.SUITS.filter((su) => s.corners[su] === top);
        return { type: 'corner', suit: Math.random() < (top >= 2 ? 0.85 : 0.55) ? rich[Math.floor(Math.random() * rich.length)] : null };
      }
      return { type: 'corner', match: Math.random() < (s.corners[c.suit] >= s.n ? 0.85 : 0.5) };
    }
    if (s.phase === 'swap') {
      // A hand with a paying heart or a made poker hand is worth keeping; a dull one is worth the gamble.
      const hand = s.hands[seat], pays = hand.filter((c) => PAYING.includes(c)).length;
      const cat = bestFive(hand).sc[0];
      return { type: 'swap', take: pays === 0 && cat < 5 && Math.random() < 0.8 };
    }
    if (s.phase === 'bet') {
      const L = betLimits(s, seat), cat = bestOf(s, seat).sc[0], r = Math.random();
      const pot = s.layout.pot + s.bet.total;
      if (L.canCheck) return cat >= 6 || (cat === 5 && r < 0.7) || (cat === 4 && r < 0.3) ? (L.canRaise ? { type: 'raise' } : { type: 'check' }) : { type: 'check' };
      if (cat >= 6 && L.canRaise && r < 0.8) return { type: 'raise' };
      if (cat >= 5 || (cat === 4 && r < 0.75) || (cat >= 2 && pot >= L.toCall * 8 && r < 0.6)) return { type: 'call' };
      return { type: 'fold' };
    }
    // Leading: start the suit this hand can run furthest in, so more cards go at once.
    const hand = s.hands[seat], leads = leadsFor(s, seat, s.leadAny);
    const reach = (card) => {
      let k = 1, r = C.RANKS.indexOf(card[0]);
      while (r + k < C.RANKS.length && hand.includes(C.RANKS[r + k] + card[1])) k++;
      return k + hand.filter((c) => c[1] === card[1]).length / 20;
    };
    return { type: 'lead', card: leads.reduce((a, b) => (reach(b) > reach(a) ? b : a)) };
  }

  // The move made for a player whose time has run out: never puts their chips in.
  function idleMove(s, seat) {
    if (s.phase === 'corner') return s.corner.suit ? { type: 'corner', match: false } : { type: 'corner', suit: null };
    if (s.phase === 'swap') return { type: 'swap', take: false };
    if (s.phase === 'bet') return betLimits(s, seat).canCheck ? { type: 'check' } : { type: 'fold' };
    return bot(s, seat);
  }

  // A move in a few words, for telling a returning player what was played in their name.
  function say(s, seat, a) {
    if (a.type === 'corner') {
      if (s.corner && s.corner.suit) return a.match ? 'Matched the Corner Bet' : 'Did Not Match the Corner Bet';
      return a.suit ? `Put a Chip on the ${C.label('A' + a.suit)} Corner` : 'Left the Corners Alone';
    }
    if (a.type === 'swap') return a.take ? 'Swapped for the Spare Hand' : 'Kept the Hand Dealt';
    if (a.type === 'lead') return 'Led ' + C.label(a.card);
    if (s.phase !== 'bet') return null;
    const L = betLimits(s, seat);
    if (a.type === 'fold') return 'Folded';
    if (a.type === 'check' || (a.type === 'call' && L.canCheck)) return 'Checked';
    if (a.type === 'call') return `Called ${L.toCall}`;
    return a.type === 'raise' ? (L.isBet ? 'Bet ' : 'Raised to ') + L.raiseTo : null;
  }
  const handName = (s) => 'Deal ' + s.dealNo;

  // ---------- what a seat may see ----------

  function view(s, seat) {
    const mine = seat >= 0 && seat < s.n;
    const hand = mine ? s.hands[seat] : [];
    const betting = s.phase === 'bet';
    const best = mine && (betting || s.phase === 'showdown') && hand.length ? bestOf(s, seat) : null;
    return {
      game: 'tripoley', phase: s.phase, opts: s.opts, n: s.n, dealNo: s.dealNo, deals: s.opts.deals,
      dealer: s.dealer, turn: s.turn, chips: s.chips, layout: s.layout,
      hand, counts: s.hands.map((h) => h.length), spare: s.spare.length, swapped: s.swapped,
      claims: s.claims,
      corners: s.opts.corners ? s.corners : null, corner: s.corner || null,
      bet: s.bet ? { current: s.bet.current, paid: s.bet.paid, live: s.bet.live, total: s.bet.total } : null,
      actions: mine && betting && s.turn === seat ? betLimits(s, seat) : null,
      myBest: best ? { cards: best.cards, text: best.text } : null,
      poker: s.poker,
      pile: s.pile, lastSuit: s.lastSuit, stopped: s.stopped,
      leads: mine && s.phase === 'rummy' && s.turn === seat ? leadsFor(s, seat, s.leadAny) : null,
      leadAny: !!s.leadAny,
      result: s.result, winners: s.winners, log: s.log,
    };
  }

  return {
    id: 'tripoley', name: 'Tripoley', minPlayers: 3, maxPlayers: 7, defaults, normalise, STAKES,
    seats, create, act, advance, next, pending, view, bot, idleMove, say, handName,
    bestFive, leadsFor,
  };
});
