// Blackjack: everyone at the table plays their own hand against the dealer, who is the house and
// follows fixed rules. Each hand: place a bet, then hit, stand, double or split to get nearer to
// 21 than the dealer without going over. Whoever is furthest ahead after the last hand wins.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).blackjack = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const defaults = { players: 3, hands: 10, decks: 6, soft17: 'stand', pays: '3:2', double: 'any', surrender: false, insurance: false, holeCard: 'peek', chips: 1000 };
  const MIN = 10, MAX = 500;
  const BETS = [10, 20, 50, 100, 200, 500]; // every bet is a multiple of ten, so a blackjack always pays whole chips
  const STEP = 800; // the pause between the dealer's cards, in milliseconds

  function normalise(opts) {
    const o = Object.assign({}, defaults, opts);
    o.players = Math.max(1, Math.min(5, Math.round(Number(o.players)) || defaults.players));
    o.hands = [5, 10, 20, 40].includes(o.hands) ? o.hands : defaults.hands;
    o.decks = [1, 2, 4, 6].includes(o.decks) ? o.decks : defaults.decks;
    o.soft17 = o.soft17 === 'hit' ? 'hit' : 'stand';
    o.pays = o.pays === '6:5' ? '6:5' : '3:2';
    o.double = o.double === '9-11' ? '9-11' : 'any';
    o.surrender = o.surrender === true;
    o.insurance = o.insurance === true;
    o.holeCard = o.holeCard === 'none' ? 'none' : 'peek';
    o.chips = [500, 1000, 2000].includes(o.chips) ? o.chips : defaults.chips;
    return o;
  }
  const seats = (opts) => normalise(opts).players;

  // What a card counts: an Ace 11 (or 1 when 11 would go over), a picture card 10.
  const points = (card) => (card[0] === 'A' ? 11 : 'TJQK'.includes(card[0]) ? 10 : Number(card[0]));
  function total(cards) {
    let t = 0, aces = 0;
    for (const c of cards) { t += points(c); if (c[0] === 'A') aces++; }
    while (t > 21 && aces) { t -= 10; aces--; }
    return { total: t, soft: aces > 0 };
  }
  const isNatural = (hand) => hand.cards.length === 2 && !hand.split && total(hand.cards).total === 21;
  const net = (s, i) => s.chips[i] - s.opts.chips * (1 + s.rebuys[i]); // how far ahead of everything they were staked

  function fillShoe(s) {
    s.shoe = [];
    for (let d = 0; d < s.opts.decks; d++) s.shoe.push(...C.deck());
    C.shuffle(s.shoe, s.rng);
    s.shuffled = true;
  }
  const draw = (s) => { if (!s.shoe.length) fillShoe(s); return s.shoe.pop(); };

  function create(opts, names, rng) {
    opts = normalise(opts);
    const n = names.length;
    const s = {
      game: 'blackjack', opts, names: names.slice(), n, rng: rng || Math.random,
      chips: names.map(() => opts.chips), rebuys: names.map(() => 0), last: names.map(() => 0),
      handNo: 0, log: [], winners: null, auto: 0, deal: 0,
    };
    fillShoe(s);
    open(s);
    return s;
  }

  // A new hand: bets first.
  function open(s) {
    s.handNo++;
    // The shoe is shuffled between hands once three quarters of it has gone.
    if (s.shoe.length < Math.max(20, s.opts.decks * 13)) { fillShoe(s); s.log.push('The Dealer Shuffled the Cards'); }
    for (let i = 0; i < s.n; i++) {
      // Nobody sits a hand out: a player without the smallest bet is staked again, and it counts against them.
      if (s.chips[i] < MIN) { s.chips[i] += s.opts.chips; s.rebuys[i]++; s.log.push(`${s.names[i]} Ran Out of Chips and Bought In Again`); }
    }
    s.bets = s.names.map(() => null);
    s.table = s.names.map(() => []);
    s.round = s.names.map(() => 0);
    s.insured = s.names.map(() => 0);
    s.insure = null;
    s.dealer = { cards: [], hidden: true };
    s.turn = null; s.hi = 0;
    s.phase = 'bet';
    s.auto = 0;
  }

  function dealOut(s) {
    s.deal++;
    for (let i = 0; i < s.n; i++) s.table[i] = [{ cards: [], bet: s.bets[i], done: false }];
    // With no hole card (the European way) the dealer takes one card now and the second after everyone has played.
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < s.n; i++) s.table[i][0].cards.push(draw(s));
      if (k === 0 || s.opts.holeCard === 'peek') s.dealer.cards.push(draw(s));
    }
    s.dealer.hidden = true;
    for (let i = 0; i < s.n; i++) {
      const hand = s.table[i][0];
      if (isNatural(hand)) { hand.done = true; hand.natural = true; s.log.push(`${s.names[i]} Has Blackjack`); }
    }
    // An Ace on show: everyone may insure against a dealer blackjack, or take even money on their own.
    if (s.opts.insurance && s.dealer.cards[0][0] === 'A') {
      const asked = s.names.map((_, i) => i).filter((i) => s.table[i][0].natural || s.chips[i] >= s.table[i][0].bet / 2);
      if (asked.length) {
        s.insure = { asked, answers: s.names.map(() => null) };
        s.phase = 'insure';
        return;
      }
    }
    startPlay(s);
  }

  // The dealer looks at the hidden card when an Ace or a ten is showing: a blackjack ends the hand at once.
  function startPlay(s) {
    if (s.opts.holeCard === 'peek' && total(s.dealer.cards).total === 21) return toDealer(s);
    if (s.opts.holeCard === 'peek' && s.insure) s.log.push('The Dealer Looked: No Blackjack');
    s.phase = 'play';
    s.turn = -1; s.hi = 0;
    nextTurn(s);
  }

  const liveHand = (s) => (s.phase === 'play' && s.turn != null && s.turn >= 0 ? s.table[s.turn][s.hi] : null);

  // Move on to the next hand that still has a decision to make, or to the dealer.
  function nextTurn(s) {
    let seat = Math.max(0, s.turn), hi = s.turn < 0 ? 0 : s.hi;
    for (; seat < s.n; seat++, hi = 0) {
      for (; hi < s.table[seat].length; hi++) {
        const hand = s.table[seat][hi];
        if (hand.done) continue;
        // A split hand is dealt its second card as its turn comes.
        if (hand.cards.length === 1) {
          hand.cards.push(draw(s));
          if (hand.aces || total(hand.cards).total === 21) { hand.done = true; continue; } // split Aces get one card each
        }
        s.turn = seat; s.hi = hi;
        return;
      }
    }
    toDealer(s);
  }

  function toDealer(s) {
    s.turn = null; s.hi = 0;
    s.phase = 'dealer';
    s.auto = STEP;
  }

  // Is there a hand the dealer still has to beat? Busts, surrenders and blackjacks are already settled.
  const contested = (s) => s.table.some((hands) => hands.some((x) => !x.bust && !x.surrendered && !x.natural && !x.even));
  function dealerDraws(s) {
    const t = total(s.dealer.cards);
    if (!contested(s)) return false;
    return t.total < 17 || (t.total === 17 && t.soft && s.opts.soft17 === 'hit');
  }

  // The dealer's turn, a step at a time: turn the hidden card over, draw to 17, then pay out.
  function advance(s) {
    if (s.phase !== 'dealer') return;
    if (s.dealer.hidden) {
      s.dealer.hidden = false;
      if (s.dealer.cards.length < 2) s.dealer.cards.push(draw(s)); // no hole card: the second card comes now
      const t = total(s.dealer.cards);
      s.log.push(t.total === 21 ? 'The Dealer Has Blackjack' : `The Dealer ${s.opts.holeCard === 'none' ? 'Drew' : 'Turned Over'} ${C.label(s.dealer.cards[1])}: ${t.total}`);
      s.auto = STEP;
      return;
    }
    if (dealerDraws(s)) {
      s.dealer.cards.push(draw(s));
      const t = total(s.dealer.cards);
      if (t.total > 21) s.log.push(`The Dealer Went Bust on ${t.total}`);
      s.auto = STEP;
      return;
    }
    settle(s);
  }

  function settle(s) {
    const d = total(s.dealer.cards), dealerNatural = s.dealer.cards.length === 2 && d.total === 21;
    const bonus = s.opts.pays === '6:5' ? 1.2 : 1.5;
    for (let i = 0; i < s.n; i++) {
      for (const hand of s.table[i]) {
        const t = total(hand.cards).total;
        let back; // what comes back for the bet: nothing, the bet, or the bet and winnings
        if (hand.even) { hand.result = 'even'; back = hand.bet * 2; }
        else if (hand.surrendered) { hand.result = 'surrender'; back = hand.bet / 2; }
        else if (hand.bust) { hand.result = 'bust'; back = 0; }
        else if (hand.natural) { hand.result = dealerNatural ? 'push' : 'blackjack'; back = dealerNatural ? hand.bet : hand.bet * (1 + bonus); }
        else if (dealerNatural) { hand.result = 'lose'; back = 0; }
        else if (d.total > 21 || t > d.total) { hand.result = 'win'; back = hand.bet * 2; }
        else if (t === d.total) { hand.result = 'push'; back = hand.bet; }
        else { hand.result = 'lose'; back = 0; }
        hand.won = back - hand.bet;
        s.chips[i] += back;
        s.round[i] += hand.won;
      }
      // Insurance pays 2 to 1 when the dealer has blackjack, and is lost otherwise.
      if (s.insured && s.insured[i]) {
        const back = dealerNatural ? s.insured[i] * 3 : 0;
        s.chips[i] += back;
        s.round[i] += back - s.insured[i];
      }
      const r = s.round[i];
      s.log.push(`${s.names[i]} ${r > 0 ? 'Won ' + r : r < 0 ? 'Lost ' + -r : 'Got the Bet Back'}`);
    }
    s.auto = 0;
    if (s.handNo >= s.opts.hands) {
      const best = Math.max(...s.names.map((_, i) => net(s, i)));
      s.winners = s.names.map((_, i) => i).filter((i) => net(s, i) === best);
      s.phase = 'gameOver';
      s.log.push(s.n === 1 ? `${s.names[0]} Finished ${best >= 0 ? best + ' Ahead' : -best + ' Behind'}`
        : `${s.winners.map((i) => s.names[i]).join(' and ')} Won the Game`);
    } else s.phase = 'handOver';
  }

  function next(s) {
    if (s.phase === 'handOver') open(s);
  }

  const pending = (s) => (s.phase === 'bet' ? s.names.map((_, i) => i).filter((i) => s.bets[i] == null)
    : s.phase === 'insure' ? s.insure.asked.filter((i) => s.insure.answers[i] == null)
    : s.phase === 'play' && s.turn != null ? [s.turn] : []);

  // What the hand whose turn it is may do.
  function legal(s) {
    const hand = liveHand(s);
    if (!hand) return {};
    const seat = s.turn, two = hand.cards.length === 2, t = total(hand.cards).total;
    const afford = s.chips[seat] >= hand.bet;
    return {
      hit: true, stand: true,
      double: two && afford && (s.opts.double === 'any' || (t >= 9 && t <= 11)),
      split: two && afford && s.table[seat].length === 1 && points(hand.cards[0]) === points(hand.cards[1]),
      surrender: s.opts.surrender && two && !hand.split,
    };
  }

  function act(s, seat, a) {
    a = a || {};
    if (s.phase === 'bet') {
      if (a.type !== 'bet') throw new Error('Place your bet first');
      if (s.bets[seat] != null) throw new Error('Your bet is already down');
      const amount = Number(a.amount);
      if (!Number.isInteger(amount) || amount < MIN || amount > MAX || amount % 10) throw new Error(`Bets are from ${MIN} to ${MAX}, in tens`);
      if (amount > s.chips[seat]) throw new Error('You do not have that many chips');
      s.bets[seat] = amount; s.last[seat] = amount;
      s.chips[seat] -= amount;
      if (s.bets.every((b) => b != null)) dealOut(s);
      return;
    }
    if (a.type === 'bet') throw new Error('Your bet is already down');
    if (s.phase === 'insure') {
      if (a.type !== 'insure') throw new Error('Say whether to take insurance first');
      if (!s.insure.asked.includes(seat) || s.insure.answers[seat] != null) throw new Error('You have already answered');
      const hand = s.table[seat][0], take = a.take === true;
      s.insure.answers[seat] = take;
      if (hand.natural) {
        // Even money: a blackjack paid 1 to 1 now, whatever the dealer has.
        if (take) { hand.even = true; s.log.push(`${s.names[seat]} Took Even Money`); }
      } else if (take) {
        s.insured[seat] = hand.bet / 2;
        s.chips[seat] -= hand.bet / 2;
        s.log.push(`${s.names[seat]} Took Insurance for ${hand.bet / 2}`);
      }
      if (!pending(s).length) startPlay(s);
      return;
    }
    if (a.type === 'insure') throw new Error('Insurance is not on offer now');
    if (s.phase !== 'play' || seat !== s.turn) throw new Error('It is not your turn');
    const hand = liveHand(s), can = legal(s), name = s.names[seat];
    const which = s.table[seat].length > 1 ? (s.hi ? ' on the Second Hand' : ' on the First Hand') : '';
    switch (a.type) {
      case 'hit': {
        const card = draw(s);
        hand.cards.push(card);
        const t = total(hand.cards).total;
        if (t > 21) { hand.bust = true; hand.done = true; s.log.push(`${name} Drew ${C.label(card)} and Went Bust${which}`); }
        else { if (t === 21) hand.done = true; s.log.push(`${name} Drew ${C.label(card)}${which}: ${t}`); }
        break;
      }
      case 'stand':
        hand.done = true;
        s.log.push(`${name} Stood on ${total(hand.cards).total}${which}`);
        break;
      case 'double': {
        if (!can.double) throw new Error('You cannot double this hand');
        s.chips[seat] -= hand.bet; hand.bet *= 2; hand.doubled = true;
        const card = draw(s);
        hand.cards.push(card);
        const t = total(hand.cards).total;
        if (t > 21) hand.bust = true;
        hand.done = true;
        s.log.push(`${name} Doubled and Drew ${C.label(card)}${which}: ${t > 21 ? 'Bust' : t}`);
        break;
      }
      case 'split': {
        if (!can.split) throw new Error('You cannot split this hand');
        s.chips[seat] -= hand.bet;
        const aces = hand.cards[0][0] === 'A';
        const second = { cards: [hand.cards.pop()], bet: hand.bet, done: false, split: true, aces };
        hand.split = true; hand.aces = aces;
        s.table[seat].push(second);
        const word = C.RANK_WORD[C.rv(hand.cards[0])];
        s.log.push(`${name} Split a Pair of ${word === 'Six' ? 'Sixes' : word + 's'}`);
        // The first hand gets its second card now; the other waits its turn.
        hand.cards.push(draw(s));
        if (aces || total(hand.cards).total === 21) hand.done = true;
        break;
      }
      case 'surrender':
        if (!can.surrender) throw new Error('You cannot surrender this hand');
        hand.surrendered = true; hand.done = true;
        s.log.push(`${name} Surrendered for Half the Bet`);
        break;
      default: throw new Error('Unknown move');
    }
    if (hand.done) nextTurn(s);
  }

  // ---------- computer players ----------

  // Basic strategy: the best play for a hand against the dealer's card on show.
  function advise(cards, up, can, noHole) {
    const t = total(cards), d = points(up), two = cards.length === 2;
    // With no hole card a dealer blackjack would take a double or a split as well: hold back against a ten or an Ace.
    if (noHole && d >= 10) can = Object.assign({}, can, { double: false, split: can.split && cards[0][0] === 'A' && d === 10 });
    const dbl = (other) => (can.double ? 'double' : other);
    if (can.split) {
      const p = points(cards[0]);
      if (cards[0][0] === 'A' || p === 8) return 'split';
      if ((p === 2 || p === 3 || p === 7) && d <= 7) return 'split';
      if (p === 6 && d <= 6) return 'split';
      if (p === 9 && d !== 7 && d <= 9) return 'split';
      if (p === 4 && (d === 5 || d === 6)) return 'split';
    }
    if (can.surrender && !t.soft && ((t.total === 16 && d >= 9) || (t.total === 15 && d === 10))) return 'surrender';
    if (t.soft && two) {
      if (t.total >= 19) return 'stand';
      if (t.total === 18) return d >= 3 && d <= 6 ? dbl('stand') : d <= 8 ? 'stand' : 'hit';
      if (t.total === 17) return d >= 3 && d <= 6 ? dbl('hit') : 'hit';
      if (t.total >= 15) return d >= 4 && d <= 6 ? dbl('hit') : 'hit';
      return d === 5 || d === 6 ? dbl('hit') : 'hit';
    }
    if (t.soft) return t.total >= 19 || (t.total === 18 && d <= 8) ? 'stand' : 'hit';
    if (t.total >= 17) return 'stand';
    if (t.total >= 13) return d <= 6 ? 'stand' : 'hit';
    if (t.total === 12) return d >= 4 && d <= 6 ? 'stand' : 'hit';
    if (t.total === 11) return dbl('hit');
    if (t.total === 10) return d <= 9 ? dbl('hit') : 'hit';
    if (t.total === 9) return d >= 3 && d <= 6 ? dbl('hit') : 'hit';
    return 'hit';
  }

  function bot(s, seat) {
    if (s.phase === 'insure') return { type: 'insure', take: false }; // basic strategy never insures
    if (s.phase === 'bet') {
      // About a twentieth of the stack, a little more or less from hand to hand.
      const want = s.chips[seat] * (0.03 + Math.random() * 0.04);
      const fits = BETS.filter((b) => b <= s.chips[seat] && b <= Math.max(MIN, want));
      return { type: 'bet', amount: fits.length ? fits[fits.length - 1] : MIN };
    }
    return { type: advise(liveHand(s).cards, s.dealer.cards[0], legal(s), s.opts.holeCard === 'none') };
  }

  // A player whose time ran out: the smallest bet, or stand.
  const idleMove = (s) => (s.phase === 'bet' ? { type: 'bet', amount: MIN } : s.phase === 'insure' ? { type: 'insure', take: false } : { type: 'stand' });

  // What the computer did in an absent player's name, in a few words.
  function say(s, seat, move) {
    if (move.type === 'bet') return `Bet ${move.amount}`;
    if (move.type === 'insure') return s.table[seat][0].natural ? (move.take ? 'Took Even Money' : 'Turned Down Even Money') : move.take ? 'Took Insurance' : 'Turned Down Insurance';
    const t = total(liveHand(s).cards).total;
    return { hit: `Hit on ${t}`, stand: `Stood on ${t}`, double: `Doubled on ${t}`, split: 'Split the Pair', surrender: `Surrendered on ${t}` }[move.type];
  }
  const handName = (s) => `Hand ${s.handNo}`;

  // Everything on the table is on show except the dealer's hidden card and the order of the shoe.
  function view(s, seat) {
    const show = (hand) => {
      const t = total(hand.cards);
      const o = { cards: hand.cards.slice(), bet: hand.bet, total: t.total, soft: t.soft && t.total <= 21 };
      for (const k of ['done', 'bust', 'natural', 'doubled', 'split', 'surrendered', 'even', 'result', 'won']) if (hand[k] != null) o[k] = hand[k];
      return o;
    };
    const dealerCards = s.dealer.hidden ? s.dealer.cards.map((c, i) => (i === 1 ? null : c)) : s.dealer.cards.slice();
    const seen = s.dealer.hidden ? s.dealer.cards.slice(0, 1) : s.dealer.cards;
    const d = total(seen);
    return {
      game: 'blackjack', phase: s.phase, deal: s.deal, handNo: s.handNo, hands: s.opts.hands,
      chips: s.chips, net: s.names.map((_, i) => net(s, i)), rebuys: s.rebuys, stake: s.opts.chips,
      bets: s.bets, last: s.last, round: s.round, insured: s.insured || s.names.map(() => 0),
      insure: s.phase === 'insure' ? { asked: s.insure.asked, answered: s.insure.answers.map((x) => x != null) } : null, table: s.table.map((hands) => hands.map(show)),
      turn: s.phase === 'play' ? s.turn : null, hi: s.hi,
      dealer: { cards: dealerCards, total: seen.length ? d.total : 0, soft: d.soft, hidden: s.dealer.hidden, natural: !s.dealer.hidden && s.dealer.cards.length === 2 && d.total === 21 },
      can: seat >= 0 && s.phase === 'play' && seat === s.turn ? legal(s) : {},
      min: MIN, max: MAX, betSizes: BETS, shoe: s.shoe.length, decks: s.opts.decks,
      opts: s.opts, winners: s.winners, log: s.log,
    };
  }

  return {
    id: 'blackjack', name: 'Blackjack', defaults, normalise, seats, create, act, advance, next, pending, view, bot, idleMove, say, handName,
    total, points, advise, net, legal, MIN, MAX, BETS,
  };
});
