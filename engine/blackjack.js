// Blackjack: everyone at the table plays their own hand against the dealer, who is the house and
// follows fixed rules. Each hand: place a bet, then hit, stand, double or split to get nearer to
// 21 than the dealer without going over. Whoever is furthest ahead after the last hand wins.
// Casino Blackjack, Pontoon (the British game: the banker wins ties, both banker's cards face down,
// buying cards, a five card trick) and Free Bet Blackjack are rule sets over the same options.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).blackjack = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  // The rule sets. Casino is the game as it always was here, so rules saved before there were rule
  // sets (and so before any of these options) play exactly as they did.
  const PRESETS = {
    casino: { soft17: 'stand', pays: '3:2', double: 'any', das: true, splitTo: 2, splitAces: 'one', splitTens: 'any', charlie: false, surrender: false, insurance: false, holeCard: 'peek', ties: 'push', standMin: 0, free: false },
    pontoon: { soft17: 'stand', pays: '2:1', double: 'buy', das: true, splitTo: 4, splitAces: 'normal', splitTens: 'same', charlie: '2:1', surrender: false, insurance: false, holeCard: 'both', ties: 'dealer', standMin: 15, free: false },
    freebet: { soft17: 'hit', pays: '3:2', double: 'any', das: true, splitTo: 4, splitAces: 'one', splitTens: 'any', charlie: false, surrender: false, insurance: false, holeCard: 'peek', ties: 'push', standMin: 0, free: true },
  };
  const BASE = { style: 'casino', players: 3, hands: 10, decks: 6, side: 'off', chips: 1000 };
  const defaults = Object.assign({}, BASE, PRESETS.casino);
  const MIN = 10, MAX = 500;
  const BETS = [10, 20, 50, 100, 200, 500]; // every bet is a multiple of ten, so a blackjack always pays whole chips
  const SIDE_BETS = [10, 20, 50], SIDE_MAX = 50;
  const STEP = 800; // the pause between the dealer's cards, in milliseconds

  function normalise(opts) {
    opts = opts || {};
    const o = Object.assign({}, BASE, PRESETS[opts.style] || PRESETS.casino, opts);
    o.style = PRESETS[o.style] || o.style === 'custom' ? o.style : 'casino';
    o.players = Math.max(1, Math.min(5, Math.round(Number(o.players)) || defaults.players));
    o.hands = [5, 10, 20, 40].includes(o.hands) ? o.hands : defaults.hands;
    o.decks = [1, 2, 4, 6, 8].includes(o.decks) ? o.decks : defaults.decks;
    o.soft17 = o.soft17 === 'hit' ? 'hit' : 'stand';
    o.pays = ['6:5', '2:1'].includes(o.pays) ? o.pays : '3:2';
    o.double = ['9-11', 'buy'].includes(o.double) ? o.double : 'any';
    o.das = o.das !== false;
    o.splitTo = o.splitTo === 4 ? 4 : 2;
    o.splitAces = ['resplit', 'normal'].includes(o.splitAces) ? o.splitAces : 'one';
    o.splitTens = o.splitTens === 'same' ? 'same' : 'any';
    o.charlie = o.charlie === '2:1' ? '2:1' : o.charlie === true;
    o.side = ['pairs', '21+3'].includes(o.side) ? o.side : 'off';
    o.surrender = o.surrender === 'early' ? 'early' : o.surrender === true;
    o.insurance = o.insurance === true;
    o.holeCard = ['none', 'both'].includes(o.holeCard) ? o.holeCard : 'peek';
    o.ties = o.ties === 'dealer' ? 'dealer' : 'push';
    o.standMin = o.standMin === 15 ? 15 : 0;
    o.free = o.free === true;
    o.chips = [500, 1000, 2000].includes(o.chips) ? o.chips : defaults.chips;
    // Rules from before there were rule sets name none: Casino Blackjack if that is what they are, else Custom.
    if (!opts.style) o.style = Object.keys(PRESETS.casino).every((k) => o[k] === PRESETS.casino[k]) ? 'casino' : 'custom';
    return o;
  }
  const seats = (opts) => normalise(opts).players;
  // A game saved before these rules existed has none of them in its options: it plays as it did.
  // (Nor any side bets: a hand saved while the bets were going down has no place for them.)
  const rules = (s) => { if (!s.sides) s.sides = s.names.map(() => null); return s.opts.ties ? s.opts : (s.opts = normalise(s.opts)); };

  // What a card counts: an Ace 11 (or 1 when 11 would go over), a picture card 10.
  const points = (card) => (card[0] === 'A' ? 11 : 'TJQK'.includes(card[0]) ? 10 : Number(card[0]));
  function total(cards) {
    let t = 0, aces = 0;
    for (const c of cards) { t += points(c); if (c[0] === 'A') aces++; }
    while (t > 21 && aces) { t -= 10; aces--; }
    return { total: t, soft: aces > 0 };
  }
  const hardTotal = (cards) => { const t = total(cards); return t.soft ? t.total - 10 : t.total; };
  const isNatural = (hand) => hand.cards.length === 2 && !hand.split && total(hand.cards).total === 21;
  const net = (s, i) => s.chips[i] - s.opts.chips * (1 + s.rebuys[i]); // how far ahead of everything they were staked
  const stakeOf = (hand) => hand.stake || hand.bet; // the bet the hand was dealt with (a double or buy adds one of these)
  const ORDINAL = ['First', 'Second', 'Third', 'Fourth'];
  // The words at the table: a Pontoon table has a banker, and players twist, stick and buy.
  const isPontoon = (s) => s.opts.style === 'pontoon';
  const dealerWord = (s) => (isPontoon(s) ? 'Banker' : 'Dealer');
  const naturalWord = (s) => (isPontoon(s) ? 'Pontoon' : 'Blackjack');
  const charlieWord = (s) => (isPontoon(s) ? 'a Five Card Trick' : 'a Five-Card Charlie');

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
    if (s.shoe.length < Math.max(20, s.opts.decks * 13)) { fillShoe(s); s.log.push(`The ${dealerWord(s)} Shuffled the Cards`); }
    for (let i = 0; i < s.n; i++) {
      // Nobody sits a hand out: a player without the smallest bet is staked again, and it counts against them.
      if (s.chips[i] < MIN) { s.chips[i] += s.opts.chips; s.rebuys[i]++; s.log.push(`${s.names[i]} Ran Out of Chips and Bought In Again`); }
    }
    s.bets = s.names.map(() => null);
    s.sides = s.names.map(() => null);
    s.table = s.names.map(() => []);
    s.round = s.names.map(() => 0);
    s.insured = s.names.map(() => 0);
    s.insure = null;
    s.early = null;
    s.dealer = { cards: [], hidden: true };
    s.turn = null; s.hi = 0;
    s.phase = 'bet';
    s.auto = 0;
  }

  // A ten or an Ace on show: the dealer may have blackjack. With both cards face down (Pontoon) anything may be.
  const mayHaveNatural = (s) => s.opts.holeCard === 'both' || points(s.dealer.cards[0]) >= 10;
  const upCard = (s) => (s.opts.holeCard === 'both' && s.dealer.hidden ? null : s.dealer.cards[0]);

  function dealOut(s) {
    s.deal++;
    for (let i = 0; i < s.n; i++) s.table[i] = [{ cards: [], bet: s.bets[i], stake: s.bets[i], done: false }];
    // With no hole card (the European way) the dealer takes one card now and the second after everyone has played.
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < s.n; i++) s.table[i][0].cards.push(draw(s));
      if (k === 0 || s.opts.holeCard !== 'none') s.dealer.cards.push(draw(s));
    }
    s.dealer.hidden = true;
    for (let i = 0; i < s.n; i++) {
      const hand = s.table[i][0];
      if (isNatural(hand)) { hand.done = true; hand.natural = true; s.log.push(`${s.names[i]} Has ${naturalWord(s)}`); }
      if (s.sides && s.sides[i]) s.sides[i].cards = hand.cards.slice();
    }
    paySides(s);
    offer(s, 0);
  }

  // Before the dealer looks: early surrender (step 0), then insurance (step 1), then play.
  function offer(s, step) {
    const o = s.opts, everyone = s.names.map((_, i) => i);
    // Early surrender: give up half the bet before the dealer checks for blackjack.
    if (step < 1 && o.surrender === 'early' && o.holeCard !== 'none' && mayHaveNatural(s)) {
      const asked = everyone.filter((i) => !s.table[i][0].natural);
      if (asked.length) {
        s.early = { asked, answers: s.names.map(() => null) };
        s.phase = 'early';
        return;
      }
    }
    // An Ace on show: everyone may insure against a dealer blackjack, or take even money on their own.
    if (step < 2 && o.insurance && o.holeCard !== 'both' && s.dealer.cards[0][0] === 'A') {
      const asked = everyone.filter((i) => !s.table[i][0].surrendered && (s.table[i][0].natural || s.chips[i] >= s.table[i][0].bet / 2));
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
    const peeks = s.opts.holeCard !== 'none';
    if (peeks && total(s.dealer.cards).total === 21) return toDealer(s);
    if (peeks && (s.insure || s.early)) s.log.push(`The ${dealerWord(s)} Looked: No ${naturalWord(s)}`);
    s.phase = 'play';
    s.turn = -1; s.hi = 0;
    nextTurn(s);
  }

  const liveHand = (s) => (s.phase === 'play' && s.turn != null && s.turn >= 0 ? s.table[s.turn][s.hi] : null);
  // Split Aces that get one card each (unless the house plays them as ordinary hands).
  const oneCard = (s, hand) => !!hand.aces && s.opts.splitAces !== 'normal';
  const isPair = (s, cards) => cards.length === 2 && (s.opts.splitTens === 'same' ? cards[0][0] === cards[1][0] : points(cards[0]) === points(cards[1]));
  // Free Bet Blackjack: the house puts up the second bet on a split of anything but tens.
  const freeSplit = (s, hand) => s.opts.free && points(hand.cards[0]) !== 10;
  const canSplitMore = (s, seat, hand) => s.table[seat].length < s.opts.splitTo && (freeSplit(s, hand) || s.chips[seat] >= stakeOf(hand));
  // A split hand that has just been given its second card: is it finished already?
  function splitDone(s, seat, hand) {
    if (total(hand.cards).total === 21) return true;
    if (!oneCard(s, hand)) return false;
    return !(s.opts.splitAces === 'resplit' && hand.cards[1][0] === 'A' && canSplitMore(s, seat, hand));
  }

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
          if (splitDone(s, seat, hand)) { hand.done = true; continue; } // split Aces get one card each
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

  // Is there a hand the dealer still has to beat? Busts, surrenders, blackjacks and five-card charlies are already settled.
  const contested = (s) => s.table.some((hands) => hands.some((x) => !x.bust && !x.surrendered && !x.natural && !x.even && !x.charlie));
  function dealerDraws(s) {
    const t = total(s.dealer.cards);
    if (!contested(s)) return false;
    return t.total < 17 || (t.total === 17 && t.soft && s.opts.soft17 === 'hit');
  }

  // The dealer's turn, a step at a time: turn the hidden card over, draw to 17, then pay out.
  function advance(s) {
    rules(s);
    if (s.phase !== 'dealer') return;
    const who = dealerWord(s);
    if (s.dealer.hidden) {
      s.dealer.hidden = false;
      if (s.dealer.cards.length < 2) s.dealer.cards.push(draw(s)); // no hole card: the second card comes now
      const t = total(s.dealer.cards);
      const shown = s.opts.holeCard === 'both' ? `${C.label(s.dealer.cards[0])} and ${C.label(s.dealer.cards[1])}` : C.label(s.dealer.cards[1]);
      s.log.push(t.total === 21 ? `The ${who} Has ${naturalWord(s)}` : `The ${who} ${s.opts.holeCard === 'none' ? 'Drew' : 'Turned Over'} ${shown}: ${t.total}`);
      paySides(s);
      s.auto = STEP;
      return;
    }
    if (dealerDraws(s)) {
      s.dealer.cards.push(draw(s));
      const t = total(s.dealer.cards);
      if (t.total > 21) s.log.push(`The ${who} Went Bust on ${t.total}`);
      s.auto = STEP;
      return;
    }
    settle(s);
  }

  // ---------- side bets ----------

  // Perfect Pairs, on the player's first two cards: 25 to 1 for the same card twice (from different
  // decks), 12 to 1 for a pair in one colour, 6 to 1 for a pair in red and black.
  function pairBet(cards) {
    const [a, b] = cards;
    if (a[0] !== b[0]) return { what: null, pays: 0 };
    if (a[1] === b[1]) return { what: 'Perfect Pair', pays: 25 };
    const red = (c) => c[1] === 'H' || c[1] === 'D';
    return red(a) === red(b) ? { what: 'Coloured Pair', pays: 12 } : { what: 'Mixed Pair', pays: 6 };
  }
  // 21+3, the player's two cards and the dealer's card on show as a three-card poker hand: suited
  // three of a kind 100 to 1, straight flush 40, three of a kind 30, straight 10, flush 5.
  function threeBet(cards) {
    const flush = cards.every((c) => c[1] === cards[0][1]);
    const trips = cards.every((c) => c[0] === cards[0][0]);
    const r = cards.map(C.rv).sort((a, b) => a - b);
    const straight = (r[0] + 1 === r[1] && r[1] + 1 === r[2]) || (r[0] === 2 && r[1] === 3 && r[2] === 14); // A-2-3 as well as Q-K-A
    if (trips && flush) return { what: 'Suited Three of a Kind', pays: 100 };
    if (straight && flush) return { what: 'Straight Flush', pays: 40 };
    if (trips) return { what: 'Three of a Kind', pays: 30 };
    if (straight) return { what: 'Straight', pays: 10 };
    if (flush) return { what: 'Flush', pays: 5 };
    return { what: null, pays: 0 };
  }
  // Side bets are settled as soon as their cards are known: at the deal, or (21+3 with both the
  // dealer's cards face down) when the dealer's cards are turned over.
  function paySides(s) {
    if (!s.sides) return;
    for (let i = 0; i < s.n; i++) {
      const sb = s.sides[i];
      if (!sb || sb.won != null || !sb.cards) continue;
      if (s.opts.side === '21+3' && s.opts.holeCard === 'both' && s.dealer.hidden) continue;
      const r = s.opts.side === '21+3' ? threeBet(sb.cards.concat(s.dealer.cards[0])) : pairBet(sb.cards);
      const back = r.pays ? sb.amount * (r.pays + 1) : 0;
      sb.what = r.what; sb.won = back - sb.amount;
      s.chips[i] += back;
      s.round[i] += sb.won;
      if (back) s.log.push(`${s.names[i]}'s Side Bet Won ${sb.won}: ${r.what}`);
    }
  }

  function settle(s) {
    const o = s.opts;
    const d = total(s.dealer.cards), dealerNatural = s.dealer.cards.length === 2 && d.total === 21;
    const bonus = o.pays === '6:5' ? 1.2 : o.pays === '2:1' ? 2 : 1.5;
    const trick = o.charlie === '2:1' ? 2 : 1;
    const push22 = o.free && d.total === 22; // Free Bet: a dealer's 22 is a push for everyone still in
    const tie = o.ties === 'dealer' ? 'lose' : 'push';
    paySides(s);
    for (let i = 0; i < s.n; i++) {
      for (const hand of s.table[i]) {
        const t = total(hand.cards).total, free = hand.free || 0;
        // A win pays the whole stake at the odds; a free bet the house put up wins money but goes back to the house.
        const win = (k) => hand.bet * (1 + k) + free * k;
        let back; // what comes back for the bet: nothing, the bet, or the bet and winnings
        if (hand.even) { hand.result = 'even'; back = hand.bet * 2; }
        else if (hand.surrendered) { hand.result = 'surrender'; back = hand.bet / 2; }
        else if (hand.bust) { hand.result = 'bust'; back = 0; }
        else if (hand.natural) {
          if (dealerNatural) { hand.result = tie; back = tie === 'push' ? hand.bet : 0; }
          else { hand.result = 'blackjack'; back = hand.bet * (1 + bonus); }
        }
        else if (dealerNatural) { hand.result = 'lose'; back = 0; }
        else if (hand.charlie) { hand.result = 'charlie'; back = win(trick); }
        else if (push22) { hand.result = 'push'; back = hand.bet; }
        else if (d.total > 21 || t > d.total) { hand.result = 'win'; back = win(1); }
        else if (t === d.total) { hand.result = tie; back = tie === 'push' ? hand.bet : 0; }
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
    rules(s);
    if (s.phase === 'handOver') open(s);
  }

  const pending = (s) => (s.phase === 'bet' ? s.names.map((_, i) => i).filter((i) => s.bets[i] == null)
    : s.phase === 'insure' ? s.insure.asked.filter((i) => s.insure.answers[i] == null)
    : s.phase === 'early' ? s.early.asked.filter((i) => s.early.answers[i] == null)
    : s.phase === 'play' && s.turn != null ? [s.turn] : []);

  // What the hand whose turn it is may do. buy: what buying a card costs, when it may be bought.
  function legal(s) {
    const hand = liveHand(s);
    if (!hand) return {};
    const o = s.opts, seat = s.turn, two = hand.cards.length === 2, t = total(hand.cards);
    const stake = stakeOf(hand), afford = s.chips[seat] >= stake;
    const locked = oneCard(s, hand); // split Aces, one card each: kept, or split again where allowed
    const pair = isPair(s, hand.cards) && s.table[seat].length < o.splitTo && (!locked || o.splitAces === 'resplit');
    const fs = pair && freeSplit(s, hand);
    const mayDouble = two && !locked && o.double !== 'buy' && (!hand.split || o.das) && (o.double === 'any' || (t.total >= 9 && t.total <= 11));
    const fd = mayDouble && o.free && !t.soft && t.total >= 9 && t.total <= 11; // Free Bet: doubling on a hard 9, 10 or 11 is free
    // Pontoon: a card may be bought (the stake raised) until the first twist, but not a fifth card that cannot bust.
    const buy = o.double === 'buy' && !locked && !hand.twisted && hand.cards.length < 5 && t.total < 21 && afford
      && (!hand.split || o.das) && !(hand.cards.length === 4 && hardTotal(hand.cards) <= 11);
    const can = {
      hit: !locked, stand: locked || t.total >= o.standMin,
      double: mayDouble && (fd || afford),
      split: pair && (fs || afford),
      surrender: !!o.surrender && two && !hand.split && !locked,
    };
    if (o.double === 'buy') can.buy = buy ? stake : 0;
    if (o.free) { can.freeDouble = can.double && fd; can.freeSplit = can.split && fs; }
    return can;
  }

  // A card has been added to a hand: bust, 21, or five cards (a five-card charlie, where it counts).
  function drew(s, hand) {
    const t = total(hand.cards).total;
    if (t > 21) { hand.bust = true; hand.done = true; }
    else if (s.opts.charlie && hand.cards.length >= 5) { hand.charlie = true; hand.done = true; }
    else if (t === 21) hand.done = true;
    return t;
  }

  function act(s, seat, a) {
    rules(s);
    a = a || {};
    if (s.phase === 'bet') {
      if (a.type !== 'bet') throw new Error('Place your bet first');
      if (s.bets[seat] != null) throw new Error('Your bet is already down');
      const amount = Number(a.amount), side = a.side == null ? 0 : Number(a.side);
      if (!Number.isInteger(amount) || amount < MIN || amount > MAX || amount % 10) throw new Error(`Bets are from ${MIN} to ${MAX}, in tens`);
      if (side && s.opts.side === 'off') throw new Error('There are no side bets at this table');
      if (!Number.isInteger(side) || side < 0 || side > SIDE_MAX || side % 10) throw new Error(`Side bets are from 10 to ${SIDE_MAX}, in tens`);
      if (amount + side > s.chips[seat]) throw new Error('You do not have that many chips');
      s.bets[seat] = amount; s.last[seat] = amount;
      s.chips[seat] -= amount;
      if (side) { s.sides[seat] = { amount: side }; s.chips[seat] -= side; }
      if (s.bets.every((b) => b != null)) dealOut(s);
      return;
    }
    if (a.type === 'bet') throw new Error('Your bet is already down');
    if (s.phase === 'early') {
      if (a.type !== 'early') throw new Error('Say whether to surrender first');
      if (!s.early.asked.includes(seat) || s.early.answers[seat] != null) throw new Error('You have already answered');
      const give = a.give === true;
      s.early.answers[seat] = give;
      if (give) {
        const hand = s.table[seat][0];
        hand.surrendered = true; hand.done = true;
        s.log.push(`${s.names[seat]} Surrendered Early for Half the Bet`);
      }
      if (!pending(s).length) offer(s, 1);
      return;
    }
    if (a.type === 'early') throw new Error('Surrender is not on offer now');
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
    const hand = liveHand(s), can = legal(s), name = s.names[seat], P = isPontoon(s);
    const which = s.table[seat].length > 1 ? ` on the ${ORDINAL[s.hi]} Hand` : '';
    const trick = () => (hand.charlie ? `: ${P ? 'Five Card Trick' : 'Five-Card Charlie'}` : '');
    switch (a.type) {
      case 'hit': {
        if (!can.hit) throw new Error('This hand takes no more cards');
        const card = draw(s);
        hand.cards.push(card); hand.twisted = true;
        const t = drew(s, hand);
        const how = P ? `Twisted${hand.bust ? ',' : ' and'} Drew` : 'Drew';
        if (hand.bust) s.log.push(`${name} ${how} ${C.label(card)} and Went Bust${which}`);
        else s.log.push(`${name} ${how} ${C.label(card)}${which}: ${t}${trick()}`);
        break;
      }
      case 'stand':
        if (!can.stand) throw new Error(`You may only ${P ? 'stick' : 'stand'} on ${s.opts.standMin} or more`);
        hand.done = true;
        s.log.push(`${name} ${P ? 'Stuck' : 'Stood'} on ${total(hand.cards).total}${which}`);
        break;
      case 'buy': {
        if (!can.buy) throw new Error('You cannot buy a card now');
        const more = stakeOf(hand);
        s.chips[seat] -= more; hand.bet += more; hand.bought = (hand.bought || 0) + 1;
        const card = draw(s);
        hand.cards.push(card);
        const t = drew(s, hand);
        s.log.push(`${name} Bought ${C.label(card)} for ${more} More${which}${hand.bust ? ' and Went Bust' : `: ${t}${trick()}`}`);
        break;
      }
      case 'double': {
        if (!can.double) throw new Error('You cannot double this hand');
        const more = stakeOf(hand);
        if (can.freeDouble) hand.free = (hand.free || 0) + more;
        else { s.chips[seat] -= more; hand.bet += more; }
        hand.doubled = true;
        const card = draw(s);
        hand.cards.push(card);
        const t = total(hand.cards).total;
        if (t > 21) hand.bust = true;
        hand.done = true;
        s.log.push(`${name} Doubled${can.freeDouble ? ' for Free' : ''} and Drew ${C.label(card)}${which}: ${t > 21 ? 'Bust' : t}`);
        break;
      }
      case 'split': {
        if (!can.split) throw new Error('You cannot split this hand');
        const more = stakeOf(hand), aces = hand.cards[0][0] === 'A';
        const second = { cards: [hand.cards.pop()], bet: can.freeSplit ? 0 : more, stake: more, done: false, split: true, aces };
        if (can.freeSplit) second.free = more;
        else s.chips[seat] -= more;
        hand.split = true; hand.aces = aces;
        s.table[seat].splice(s.hi + 1, 0, second); // the new hand is played straight after this one
        const word = C.RANK_WORD[C.rv(hand.cards[0])];
        s.log.push(`${name} Split a Pair of ${word === 'Six' ? 'Sixes' : word + 's'}${can.freeSplit ? ' for Free' : ''}`);
        // The first hand gets its second card now; the other waits its turn.
        hand.cards.push(draw(s));
        if (splitDone(s, seat, hand)) hand.done = true;
        break;
      }
      case 'surrender':
        if (!can.surrender) throw new Error('You cannot surrender this hand');
        hand.surrendered = true; hand.done = true;
        s.log.push(`${name} Surrendered for Half the Bet`);
        break;
      default: throw new Error('Unknown move');
    }
    if (hand.charlie) s.log.push(`${name} Has ${charlieWord(s)}${which}`);
    if (hand.done) nextTurn(s);
  }

  // ---------- computer players ----------

  // Basic strategy: the best play for a hand against the dealer's card on show (`up`; null when
  // both the dealer's cards are face down, as in Pontoon). o: the table's rules, where they matter.
  function advise(cards, up, can, noHole, o) {
    o = o || {};
    const t = total(cards), hard = t.soft ? t.total - 10 : t.total;
    if (can.hit === false) return can.split ? 'split' : 'stand'; // split Aces, one card each: split again if allowed
    // Free Bet: a free split or double costs nothing. Fives are better doubled as a 10 than split.
    if (can.freeSplit && points(cards[0]) !== 5) return 'split';
    if (can.freeDouble) return 'double';
    let move;
    // Four cards towards a five-card charlie: a card that cannot bust is free, and the bonus is worth a risk.
    if (o.charlie && cards.length === 4 && (hard <= 11 || (!t.soft && hard <= (o.charlie !== '2:1' ? 14 : up == null ? 17 : 16)))) move = 'hit';
    else move = up == null ? blind(cards, can, o) : basic(cards, up, can, noHole);
    // Some tables only let a hand stand on 15 or more.
    if (move === 'stand' && can.stand === false) move = 'hit';
    return move;
  }

  function basic(cards, up, can, noHole) {
    const t = total(cards), d = points(up), two = cards.length === 2;
    // With no hole card a dealer blackjack would take a double or a split as well: hold back against a ten or an Ace.
    if (noHole && d >= 10) can = Object.assign({}, can, { double: false, buy: 0, split: can.split && cards[0][0] === 'A' && d === 10 });
    // Where cards are bought rather than doubled (Pontoon), buy where a double would be made: the hand plays on after.
    const dbl = (other) => (can.double ? 'double' : can.buy ? 'buy' : other);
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

  // Playing blind, against a banker whose cards are both face down (worked out by playing the
  // Pontoon rules a few hundred thousand hands each way): split Aces, 9s and 8s; buy on a hard 9 to 11
  // or a soft 16 or less (double a hard 9 to 11 where cards are not bought); stand on 15 or more, or a
  // soft 19 (18 where ties are pushed).
  function blind(cards, can, o) {
    const t = total(cards);
    if (can.split && [11, 9, 8].includes(points(cards[0]))) return 'split';
    if (!t.soft && t.total >= 9 && t.total <= 11 && (can.buy || can.double)) return can.buy ? 'buy' : 'double';
    if (t.soft && t.total <= 16 && can.buy) return 'buy';
    if (t.soft) return t.total >= (o.ties === 'dealer' ? 19 : 18) ? 'stand' : 'hit';
    return t.total >= 15 ? 'stand' : 'hit';
  }

  // Early surrender, before the dealer looks: against an Ace give up a hard 5 to 7 or 12 to 17,
  // against a ten a hard 14 to 16.
  function surrenderEarly(cards, up) {
    if (!up) return false;
    const t = total(cards), d = points(up);
    if (t.soft) return false;
    if (d === 11) return (t.total >= 5 && t.total <= 7) || (t.total >= 12 && t.total <= 17);
    return d === 10 && t.total >= 14 && t.total <= 16;
  }

  function bot(s, seat) {
    rules(s);
    if (s.phase === 'insure') return { type: 'insure', take: false }; // basic strategy never insures
    if (s.phase === 'early') return { type: 'early', give: surrenderEarly(s.table[seat][0].cards, upCard(s)) };
    if (s.phase === 'bet') {
      // About a twentieth of the stack, a little more or less from hand to hand. No side bets: they favour the house.
      const want = s.chips[seat] * (0.03 + Math.random() * 0.04);
      const fits = BETS.filter((b) => b <= s.chips[seat] && b <= Math.max(MIN, want));
      return { type: 'bet', amount: fits.length ? fits[fits.length - 1] : MIN };
    }
    return { type: advise(liveHand(s).cards, upCard(s), legal(s), s.opts.holeCard === 'none', s.opts) };
  }

  // A player whose time ran out: the smallest bet, or stand (or take a card, below the least a hand may stand on).
  function idleMove(s) {
    rules(s);
    if (s.phase === 'bet') return { type: 'bet', amount: MIN };
    if (s.phase === 'insure') return { type: 'insure', take: false };
    if (s.phase === 'early') return { type: 'early', give: false };
    const can = legal(s);
    return { type: can.stand === false ? 'hit' : 'stand' };
  }

  // What the computer did in an absent player's name, in a few words.
  function say(s, seat, move) {
    rules(s);
    if (move.type === 'bet') return `Bet ${move.amount}`;
    if (move.type === 'insure') return s.table[seat][0].natural ? (move.take ? 'Took Even Money' : 'Turned Down Even Money') : move.take ? 'Took Insurance' : 'Turned Down Insurance';
    if (move.type === 'early') return move.give ? 'Surrendered Early' : 'Played On';
    const t = total(liveHand(s).cards).total, P = isPontoon(s), can = legal(s);
    return { hit: `${P ? 'Twisted' : 'Hit'} on ${t}`, stand: `${P ? 'Stuck' : 'Stood'} on ${t}`, buy: `Bought a Card on ${t}`, double: `Doubled${can.freeDouble ? ' for Free' : ''} on ${t}`,
      split: `Split the Pair${can.freeSplit ? ' for Free' : ''}`, surrender: `Surrendered on ${t}` }[move.type];
  }
  const handName = (s) => `Hand ${s.handNo}`;

  // Everything on the table is on show except the dealer's hidden card (or both of them) and the order of the shoe.
  function view(s, seat) {
    rules(s);
    const show = (hand) => {
      const t = total(hand.cards);
      const o = { cards: hand.cards.slice(), bet: hand.bet, total: t.total, soft: t.soft && t.total <= 21 };
      for (const k of ['done', 'bust', 'natural', 'doubled', 'split', 'surrendered', 'even', 'result', 'won', 'free', 'bought', 'charlie']) if (hand[k] != null) o[k] = hand[k];
      return o;
    };
    const both = s.opts.holeCard === 'both';
    const dealerCards = s.dealer.hidden ? s.dealer.cards.map((c, i) => (i === 1 || both ? null : c)) : s.dealer.cards.slice();
    const seen = s.dealer.hidden ? (both ? [] : s.dealer.cards.slice(0, 1)) : s.dealer.cards;
    const d = total(seen);
    return {
      game: 'blackjack', phase: s.phase, deal: s.deal, handNo: s.handNo, hands: s.opts.hands,
      chips: s.chips, net: s.names.map((_, i) => net(s, i)), rebuys: s.rebuys, stake: s.opts.chips,
      bets: s.bets, last: s.last, round: s.round, insured: s.insured || s.names.map(() => 0),
      sides: (s.sides || s.names.map(() => null)).map((x) => (x ? { amount: x.amount, won: x.won == null ? null : x.won, what: x.what || null } : null)),
      insure: s.phase === 'insure' ? { asked: s.insure.asked, answered: s.insure.answers.map((x) => x != null) } : null,
      early: s.phase === 'early' ? { asked: s.early.asked, answered: s.early.answers.map((x) => x != null) } : null,
      table: s.table.map((hands) => hands.map(show)),
      turn: s.phase === 'play' ? s.turn : null, hi: s.hi,
      dealer: { cards: dealerCards, total: seen.length ? d.total : 0, soft: d.soft, hidden: s.dealer.hidden, natural: !s.dealer.hidden && s.dealer.cards.length === 2 && d.total === 21 },
      can: seat >= 0 && s.phase === 'play' && seat === s.turn ? legal(s) : {},
      min: MIN, max: MAX, betSizes: BETS, sideSizes: SIDE_BETS, shoe: s.shoe.length, decks: s.opts.decks,
      opts: s.opts, winners: s.winners, log: s.log,
    };
  }

  return {
    id: 'blackjack', name: 'Blackjack', defaults, PRESETS, normalise, seats, create, act, advance, next, pending, view, bot, idleMove, say, handName,
    total, points, advise, net, legal, pairBet, threeBet, MIN, MAX, BETS, SIDE_BETS,
  };
});
