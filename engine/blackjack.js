// Blackjack: everyone at the table plays their own hand against the dealer, who is the house and
// follows fixed rules. Each hand: place a bet, then hit, stand, double or split to get nearer to
// 21 than the dealer without going over. Whoever is furthest ahead after the last hand wins.
// Casino Blackjack, Pontoon (the British game: the banker wins ties, both banker's cards face down,
// buying cards, a five-card trick), Free Bet Blackjack and Spanish 21 (48-card decks, bonuses on 21) are
// rule sets over the same options.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).blackjack = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  // The rule sets. Casino is the game as it always was here, so rules saved before there were rule
  // sets (and so before any of these options) play exactly as they did.
  // Spanish 21 (after the Wizard of Odds): Spanish decks of 48 cards, the 10s taken out, six to the
  // shoe; a player's 21 always wins and a player's blackjack beats the dealer's; doubling on any
  // number of cards, the double-down rescue, late surrender, splitting to four hands, Aces included;
  // bonuses on a 21 of five or more cards and on 6-7-8 and 7-7-7. The dealer hits a soft 17, as at
  // most tables. The other sets name its rules too, switched off, so that a set is always all its rules.
  const OFF = { deck: 'standard', always21: false, rescue: false, bonuses: false };
  const PRESETS = {
    casino: Object.assign({ soft17: 'stand', pays: '3:2', double: 'any', das: true, splitTo: 2, splitAces: 'one', splitTens: 'any', charlie: false, surrender: false, insurance: false, holeCard: 'peek', ties: 'push', standMin: 0, free: false }, OFF),
    pontoon: Object.assign({ soft17: 'stand', pays: '2:1', double: 'buy', das: true, splitTo: 4, splitAces: 'normal', splitTens: 'same', charlie: '2:1', surrender: false, insurance: false, holeCard: 'both', ties: 'dealer', standMin: 15, free: false }, OFF),
    freebet: Object.assign({ soft17: 'hit', pays: '3:2', double: 'any', das: true, splitTo: 4, splitAces: 'one', splitTens: 'any', charlie: false, surrender: false, insurance: false, holeCard: 'peek', ties: 'push', standMin: 0, free: true }, OFF),
    spanish: { soft17: 'hit', pays: '3:2', double: 'cards', das: true, splitTo: 4, splitAces: 'normal', splitTens: 'any', charlie: false, surrender: true, insurance: false, holeCard: 'peek', ties: 'push', standMin: 0, free: false,
      deck: 'spanish', always21: true, rescue: true, bonuses: true }, // (six decks as every new game has, or eight, chosen apart)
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
    o.double = ['9-11', 'buy', 'cards'].includes(o.double) ? o.double : 'any';
    o.das = o.das !== false;
    o.splitTo = o.splitTo === 4 ? 4 : 2;
    o.splitAces = ['resplit', 'normal'].includes(o.splitAces) ? o.splitAces : 'one';
    o.splitTens = o.splitTens === 'same' ? 'same' : 'any';
    o.charlie = o.charlie === '2:1' ? '2:1' : o.charlie === true;
    o.side = ['pairs', '21+3'].includes(o.side) ? o.side : 'off';
    o.surrender = o.surrender === 'early' ? 'early' : o.surrender === true;
    o.insurance = o.insurance === true;
    o.holeCard = ['none', 'both'].includes(o.holeCard) ? o.holeCard : 'peek';
    if (o.holeCard === 'both') o.insurance = false; // (no card shows, so no insurance)
    o.ties = o.ties === 'dealer' ? 'dealer' : 'push';
    o.standMin = o.standMin === 15 ? 15 : 0;
    o.free = o.free === true;
    o.deck = o.deck === 'spanish' ? 'spanish' : 'standard';
    o.always21 = o.always21 === true;
    o.rescue = o.rescue === true;
    o.bonuses = o.bonuses === true;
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
  // The double-down rescue gives back what the player paid to double; a free double (Free Bet) gives back nothing.
  const rescueBack = (hand) => (hand.paidDouble != null ? hand.paidDouble : Math.max(0, hand.bet - stakeOf(hand)));
  const ORDINAL = ['First', 'Second', 'Third', 'Fourth'];
  // The words at the table: a Pontoon table has a banker, and players twist, stick and buy.
  const isPontoon = (s) => s.opts.style === 'pontoon';
  const dealerWord = (s) => (isPontoon(s) ? 'Banker' : 'Dealer');
  const naturalWord = (s) => (isPontoon(s) ? 'Pontoon' : 'Blackjack');
  const charlieWord = (s) => (isPontoon(s) ? 'a Five-Card Trick' : 'a Five-Card Charlie');

  // A Spanish deck is a deck without its four 10s: 48 cards, the picture cards kept.
  const spanish = (s) => s.opts.deck === 'spanish';
  const deckSize = (s) => (spanish(s) ? 48 : 52);
  // out: cards on the table, left out of the new shoe (a shoe that runs dry mid-hand is the discards shuffled).
  function fillShoe(s, out) {
    s.shoe = [];
    for (let d = 0; d < s.opts.decks; d++) s.shoe.push(...(spanish(s) ? C.deck().filter((c) => c[0] !== 'T') : C.deck()));
    for (const c of out || []) { const i = s.shoe.indexOf(c); if (i >= 0) s.shoe.splice(i, 1); }
    C.shuffle(s.shoe, s.rng);
    s.shuffled = true;
  }
  const onTable = (s) => s.table.flat().flatMap((h) => h.cards).concat(s.dealer.cards);
  const draw = (s) => { if (!s.shoe.length) fillShoe(s, onTable(s)); return s.shoe.pop(); };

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
    if (s.shoe.length < Math.max(20, s.opts.decks * deckSize(s) / 4)) { fillShoe(s); s.log.push(`The ${dealerWord(s)} Shuffled the Cards`); }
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
      const asked = everyone.filter((i) => !s.table[i][0].surrendered && (s.table[i][0].natural ? !o.always21 : s.chips[i] >= s.table[i][0].bet / 2));
      // (Where a player's 21 always wins, a blackjack is paid 3 to 2 whatever the dealer has: even money would only lose.)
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
  // (So is a 21 where a player's 21 always wins, unless the dealer may yet turn up a blackjack.)
  const won21 = (s, x) => s.opts.always21 && s.opts.holeCard !== 'none' && total(x.cards).total === 21;
  const contested = (s) => s.table.some((hands) => hands.some((x) => !x.bust && !x.surrendered && !x.rescued && !x.natural && !x.even && !x.charlie && !won21(s, x)));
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
      // (Free Bet: a 22 is no bust; every hand still in pushes.)
      if (s.opts.free && t.total === 22) s.log.push(`The ${who} Made 22: Every Hand Still In Pushes`);
      else if (t.total > 21) s.log.push(`The ${who} Went Bust on ${t.total}`);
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
      if (back) s.log.push(`${s.names[i]}’s Side Bet Won ${sb.won}: ${r.what}`);
    }
  }

  // ---------- Spanish 21's bonuses ----------

  // A 21 of five cards pays 3 to 2, six cards 2 to 1, seven or more 3 to 1; a 6-7-8 or 7-7-7 pays
  // 3 to 2, 2 to 1 in one suit, 3 to 1 in spades. Never on a doubled hand, nor (as at most casinos)
  // on a split one. pays: the winnings for each chip bet.
  function bonusOf(hand) {
    const c = hand.cards;
    if (hand.doubled || hand.split || total(c).total !== 21) return null;
    if (c.length === 3) {
      const ranks = c.map((x) => x[0]).sort().join('');
      if (ranks !== '678' && ranks !== '777') return null;
      const name = ranks === '678' ? '6-7-8' : '7-7-7';
      if (c.every((x) => x[1] === 'S')) return { what: `${name} in Spades`, pays: 3, odds: '3 to 1' };
      if (c.every((x) => x[1] === c[0][1])) return { what: `${name} in One Suit`, pays: 2, odds: '2 to 1' };
      return { what: name, pays: 1.5, odds: '3 to 2' };
    }
    if (c.length === 5) return { what: 'Five-Card 21', pays: 1.5, odds: '3 to 2' };
    if (c.length === 6) return { what: 'Six-Card 21', pays: 2, odds: '2 to 1' };
    if (c.length >= 7) return { what: `${c.length <= 10 ? C.RANK_WORD[c.length] : c.length}-Card 21`, pays: 3, odds: '3 to 1' };
    return null;
  }

  function settle(s) {
    const o = s.opts;
    const d = total(s.dealer.cards), dealerNatural = s.dealer.cards.length === 2 && d.total === 21;
    const [paysNum, paysDen] = o.pays === '6:5' ? [6, 5] : o.pays === '2:1' ? [2, 1] : [3, 2];
    const trick = o.charlie === '2:1' ? 2 : 1;
    const push22 = o.free && d.total === 22; // Free Bet: a dealer's 22 is a push for everyone still in
    const tie = o.ties === 'dealer' ? 'lose' : 'push';
    paySides(s);
    for (let i = 0; i < s.n; i++) {
      for (const hand of s.table[i]) {
        const t = total(hand.cards).total, free = hand.free || 0;
        // A win pays the whole stake at the odds; a free bet the house put up wins money but goes back to the house.
        const win = (k) => hand.bet * (1 + k) + free * k;
        // Spanish 21: a 21 of five cards or more, or a 6-7-8 or 7-7-7, wins at bonus odds.
        const k = o.bonuses ? bonusOf(hand) : null, odds = k ? k.pays : 1;
        let back; // what comes back for the bet: nothing, the bet, or the bet and winnings
        if (hand.even) { hand.result = 'even'; back = hand.bet * 2; }
        else if (hand.surrendered) { hand.result = 'surrender'; back = hand.bet / 2; }
        else if (hand.rescued) { hand.result = 'rescue'; back = rescueBack(hand); } // the first bet lost, the double back
        else if (hand.bust) { hand.result = 'bust'; back = 0; }
        else if (hand.natural) {
          // (Where a player's 21 always wins, a blackjack beats the dealer's blackjack.)
          if (dealerNatural && !o.always21) { hand.result = tie; back = tie === 'push' ? hand.bet : 0; }
          else { hand.result = 'blackjack'; back = hand.bet + hand.bet * paysNum / paysDen; } // (6 x 50 / 5 is exactly 60; 50 x 2.2 is not 110)
        }
        else if (dealerNatural) { hand.result = 'lose'; back = 0; }
        // (A five-card 21 that is also a charlie is paid whichever is more.)
        else if (hand.charlie) { const b = k && odds > trick; hand.result = b ? 'bonus' : 'charlie'; back = win(b ? odds : trick); }
        else if (o.always21 && t === 21) { hand.result = k ? 'bonus' : 'win'; back = win(odds); }
        else if (push22) { hand.result = 'push'; back = hand.bet; }
        else if (d.total > 21 || t > d.total) { hand.result = k ? 'bonus' : 'win'; back = win(odds); }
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
    // A doubled hand still open has had its card: it stands, or is rescued (the double-down rescue).
    // (rescueBack: what comes back, the doubled part of the bet.)
    if (hand.doubled) return { hit: false, stand: true, double: false, split: false, surrender: false, rescue: rescueBack(hand) > 0, rescueBack: rescueBack(hand) };
    const stake = stakeOf(hand), afford = s.chips[seat] >= stake;
    const locked = oneCard(s, hand); // split Aces, one card each: kept, or split again where allowed
    const pair = isPair(s, hand.cards) && s.table[seat].length < o.splitTo && (!locked || o.splitAces === 'resplit');
    const fs = pair && freeSplit(s, hand);
    // Spanish 21 doubles on any number of cards.
    const mayDouble = (two || o.double === 'cards') && !locked && o.double !== 'buy' && (!hand.split || o.das)
      && (o.double === 'any' || o.double === 'cards' || (t.total >= 9 && t.total <= 11));
    const fd = mayDouble && two && o.free && !t.soft && t.total >= 9 && t.total <= 11; // Free Bet: doubling on a hard 9, 10 or 11 is free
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
    if (t === 21 && s.opts.bonuses) { const k = bonusOf(hand); if (k) hand.bonus = k.what; }
    return t;
  }

  // A bet can be taken back, and another placed, while the table is still waiting on somebody else's
  // (the cards are dealt the moment the last bet is down). The room lets this one move through from a
  // player it is not waiting on, as Hearts's cards passed and Ready in Shed.
  const mayAlso = (s, seat, a) => s.phase === 'bet' && s.bets[seat] > 0 && !!a && a.type === 'unbet';

  function act(s, seat, a) {
    rules(s);
    a = a || {};
    if (a.type === 'unbet') {
      if (s.phase !== 'bet' || !(s.bets[seat] > 0)) throw new Error('You Have No Bet to Take Back');
      s.chips[seat] += s.bets[seat] + (s.sides[seat] ? s.sides[seat].amount : 0);
      s.bets[seat] = null; s.sides[seat] = null;
      return;
    }
    if (s.phase === 'bet') {
      if (a.type !== 'bet') throw new Error('Place Your Bet First');
      if (s.bets[seat] != null) throw new Error('Your Bet Is Already Down');
      const amount = Number(a.amount), side = a.side == null ? 0 : Number(a.side);
      if (!Number.isInteger(amount) || amount < MIN || amount > MAX || amount % 10) throw new Error(`Bets Are From ${MIN} to ${MAX}, in Tens`);
      if (side && s.opts.side === 'off') throw new Error('There Are No Side Bets at This Table');
      if (!Number.isInteger(side) || side < 0 || side > SIDE_MAX || side % 10) throw new Error(`Side Bets Are From 10 to ${SIDE_MAX}, in Tens`);
      if (amount + side > s.chips[seat]) throw new Error('You Do Not Have That Many Chips');
      s.bets[seat] = amount; s.last[seat] = amount;
      s.chips[seat] -= amount;
      if (side) { s.sides[seat] = { amount: side }; s.chips[seat] -= side; }
      if (s.bets.every((b) => b != null)) dealOut(s);
      return;
    }
    if (a.type === 'bet') throw new Error('Your Bet Is Already Down');
    if (s.phase === 'early') {
      if (a.type !== 'early') throw new Error('Say Whether to Surrender First');
      if (!s.early.asked.includes(seat) || s.early.answers[seat] != null) throw new Error('You Have Already Answered');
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
    if (a.type === 'early') throw new Error('Surrender Is Not on Offer Now');
    if (s.phase === 'insure') {
      if (a.type !== 'insure') throw new Error('Say Whether to Take Insurance First');
      if (!s.insure.asked.includes(seat) || s.insure.answers[seat] != null) throw new Error('You Have Already Answered');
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
    if (a.type === 'insure') throw new Error('Insurance Is Not on Offer Now');
    if (s.phase !== 'play' || seat !== s.turn) throw new Error('It Is Not Your Turn');
    const hand = liveHand(s), can = legal(s), name = s.names[seat], P = isPontoon(s);
    const which = s.table[seat].length > 1 ? ` on the ${ORDINAL[s.hi]} Hand` : '';
    const trick = () => (hand.charlie ? `: ${P ? 'Five-Card Trick' : 'Five-Card Charlie'}` : '');
    switch (a.type) {
      case 'hit': {
        if (!can.hit) throw new Error('This Hand Takes No More Cards');
        const card = draw(s);
        hand.cards.push(card); hand.twisted = true;
        const t = drew(s, hand);
        const how = P ? `Twisted${hand.bust ? ',' : ' and'} Drew` : 'Drew';
        if (hand.bust) s.log.push(`${name} ${how} ${C.label(card)} and Went Bust${which}`);
        else s.log.push(`${name} ${how} ${C.label(card)}${which}: ${t}${trick()}`);
        break;
      }
      case 'stand':
        if (!can.stand) throw new Error(`You May Only ${P ? 'Stick' : 'Stand'} on ${s.opts.standMin} or More`);
        hand.done = true;
        s.log.push(`${name} ${P ? 'Stuck' : 'Stood'} on ${total(hand.cards).total}${which}`);
        break;
      case 'buy': {
        if (!can.buy) throw new Error('You Cannot Buy a Card Now');
        const more = stakeOf(hand);
        s.chips[seat] -= more; hand.bet += more; hand.bought = (hand.bought || 0) + 1;
        const card = draw(s);
        hand.cards.push(card);
        const t = drew(s, hand);
        s.log.push(`${name} Bought ${C.label(card)} for ${more} More${which}${hand.bust ? ' and Went Bust' : `: ${t}${trick()}`}`);
        break;
      }
      case 'double': {
        if (!can.double) throw new Error('You Cannot Double This Hand');
        const more = stakeOf(hand);
        if (can.freeDouble) { hand.free = (hand.free || 0) + more; hand.paidDouble = 0; }
        else { s.chips[seat] -= more; hand.bet += more; hand.paidDouble = more; }
        hand.doubled = true;
        const card = draw(s);
        hand.cards.push(card);
        const t = drew(s, hand); // (doubling into a fifth card may make a five-card charlie)
        // With the double-down rescue, a doubled hand short of 21 may still be given up: it waits for Stand or Rescue
        // (not after a free double, where there is nothing to take back).
        hand.done = hand.done || !s.opts.rescue || !hand.paidDouble;
        s.log.push(`${name} Doubled${can.freeDouble ? ' for Free' : ''} and Drew ${C.label(card)}${which}: ${t > 21 ? 'Bust' : t}`);
        break;
      }
      case 'rescue': {
        if (!can.rescue) throw new Error('Only a Doubled Hand Can Be Rescued');
        hand.rescued = true; hand.done = true;
        s.log.push(`${name} Rescued the Double${which}: Lost ${hand.bet - can.rescueBack}, Took Back ${can.rescueBack}`);
        break;
      }
      case 'split': {
        if (!can.split) throw new Error('You Cannot Split This Hand');
        const more = stakeOf(hand), aces = hand.cards[0][0] === 'A', like = hand.cards[0][0] === hand.cards[1][0];
        const second = { cards: [hand.cards.pop()], bet: can.freeSplit ? 0 : more, stake: more, done: false, split: true, aces };
        if (can.freeSplit) second.free = more;
        else s.chips[seat] -= more;
        hand.split = true; hand.aces = aces;
        s.table[seat].splice(s.hi + 1, 0, second); // the new hand is played straight after this one
        const word = like ? C.RANK_WORD[C.rv(hand.cards[0])] : 'Ten'; // (two unlike tens, J and K say, are a pair of tens)
        s.log.push(`${name} Split a Pair of ${word === 'Six' ? 'Sixes' : word + 's'}${can.freeSplit ? ' for Free' : ''}`);
        // The first hand gets its second card now; the other waits its turn.
        hand.cards.push(draw(s));
        if (splitDone(s, seat, hand)) hand.done = true;
        break;
      }
      case 'surrender':
        if (!can.surrender) throw new Error('You Cannot Surrender This Hand');
        hand.surrendered = true; hand.done = true;
        s.log.push(`${name} Surrendered for Half the Bet`);
        break;
      default: throw new Error('Unknown Move');
    }
    if (hand.charlie) s.log.push(`${name} Has ${charlieWord(s)}${which}`);
    // (Paid at once only where a player's 21 always wins; otherwise the dealer may still tie it.)
    else if (hand.bonus) s.log.push(`${name} Has ${/^(8|11|18|Eight|Eleven|Eighteen)\b/.test(hand.bonus) ? 'an' : 'a'} ${hand.bonus}${which}, ${won21(s, hand) ? 'Paid' : 'Paying'} ${bonusOf(hand).odds}${won21(s, hand) ? '' : ' if It Wins'}`);
    if (hand.done) nextTurn(s);
  }

  // ---------- computer players ----------

  // Basic strategy: the best play for a hand against the dealer's card on show (`up`; null when
  // both the dealer's cards are face down, as in Pontoon). o: the table's rules, where they matter.
  // split: whether the hand came from a split (Spanish 21 pays no bonus there, so none is chased).
  function advise(cards, up, can, noHole, o, split) {
    o = o || {};
    const t = total(cards), hard = t.soft ? t.total - 10 : t.total;
    if (can.rescue) return rescueIt(t.total, up) ? 'rescue' : 'stand';
    if (can.hit === false) return can.split ? 'split' : 'stand'; // split Aces, one card each: split again if allowed
    // Free Bet: a free split or double costs nothing. Fives are better doubled as a 10 than split.
    if (can.freeSplit && points(cards[0]) !== 5) return 'split';
    if (can.freeDouble) return 'double';
    let move;
    // Four cards towards a five-card charlie: a card that cannot bust is free, and the bonus is worth a risk.
    if (o.charlie && cards.length === 4 && (hard <= 11 || (!t.soft && hard <= (o.charlie !== '2:1' ? 14 : up == null ? 17 : 16)))) move = 'hit';
    else if (o.deck === 'spanish' && up != null) move = spanishMove(cards, up, can, o, split);
    else move = up == null ? blind(cards, can, o) : basic(cards, up, can, noHole, o);
    // Some tables only let a hand stand on 15 or more.
    if (move === 'stand' && can.stand === false) move = 'hit';
    return move;
  }

  // The standard charts (the Wizard of Odds), with the rules that change them: no doubling after a
  // split, a dealer who hits soft 17, and (for 11 against an Ace) the number of decks.
  function basic(cards, up, can, noHole, o) {
    o = o || {};
    const t = total(cards), d = points(up), two = cards.length === 2;
    const h17 = o.soft17 === 'hit', das = o.das !== false, few = (o.decks || 6) <= 2;
    // With no hole card a dealer blackjack would take a double or a split as well: hold back against a ten or an Ace.
    if (noHole && d >= 10) can = Object.assign({}, can, { double: false, buy: 0, split: can.split && cards[0][0] === 'A' && d === 10 });
    // Where cards are bought rather than doubled (Pontoon), buy where a double would be made: the hand plays on after.
    const dbl = (other) => (can.double ? 'double' : can.buy ? 'buy' : other);
    if (can.split) {
      const p = points(cards[0]);
      if (cards[0][0] === 'A' || p === 8) return 'split';
      // (Without doubling after a split, low pairs are split less: 2s and 3s not against a 2 or 3, 4s never, 6s not against a 2.)
      if ((p === 2 || p === 3) && d <= 7 && (das || d >= 4)) return 'split';
      if (p === 7 && d <= 7) return 'split';
      if (p === 6 && d <= 6 && (das || d >= 3)) return 'split';
      if (p === 9 && d !== 7 && d <= 9) return 'split';
      if (p === 4 && das && (d === 5 || d === 6)) return 'split';
    }
    if (can.surrender && !t.soft && ((t.total === 16 && d >= 9) || (t.total === 15 && (d === 10 || (h17 && d === 11))) || (t.total === 17 && h17 && d === 11))) return 'surrender';
    if (t.soft && two) {
      if (t.total >= 20) return 'stand';
      if (t.total === 19) return h17 && d === 6 ? dbl('stand') : 'stand';
      if (t.total === 18) return d >= (h17 ? 2 : 3) && d <= 6 ? dbl('stand') : d <= 8 ? 'stand' : 'hit';
      if (t.total === 17) return d >= 3 && d <= 6 ? dbl('hit') : 'hit';
      if (t.total >= 15) return d >= 4 && d <= 6 ? dbl('hit') : 'hit';
      return d === 5 || d === 6 ? dbl('hit') : 'hit';
    }
    if (t.soft) return t.total >= 19 || (t.total === 18 && d <= 8) ? 'stand' : 'hit';
    if (t.total >= 17) return 'stand';
    if (t.total >= 13) return d <= 6 ? 'stand' : 'hit';
    if (t.total === 12) return d >= 4 && d <= 6 ? 'stand' : 'hit';
    // 11 against an Ace: hit from four decks up where the dealer stands on soft 17, double otherwise.
    if (t.total === 11) return d === 11 && !h17 && !few ? 'hit' : dbl('hit');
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

  // Spanish 21's basic strategy: the Wizard of Odds charts, one for a dealer who hits a soft 17 and
  // one who stands, against the dealer's 2 to 9, 10 and Ace. H hit, S stand, D double, P split,
  // RH surrender (or hit where it is not allowed), R surrender (or split). A figure after S or D is
  // the number of cards from which the hand hits instead: S5 stands on two to four cards and hits on
  // five or more, chasing the bonus. A mark after it hits two cards towards a 6-7-8: * any, ' in one
  // suit, " in spades. Totals missing from a chart hit (hard 8 or less, 12, soft 14 or less) or stand
  // (hard 18 or more, soft 20 and 21). The chart splits suited 7s against a 7, where the Wizard hits
  // them for the 7-7-7 super bonus, which this table does not pay.
  const SPANISH = {
    hit: {
      hard: { 9: 'H H H H D H H H H H', 10: 'D5 D5 D D D D4 D3 H H H', 11: 'D4 D5 D5 D5 D5 D4 D4 D4 D3 D3', 13: 'H H H H S4* H H H H H',
        14: 'H H S4* S5\' S6" H H H H H', 15: 'S4* S5\' S6 S6 S H H H H H', 16: 'S6 S6 S6 S S H H H H RH', 17: 'S S S S S S S6 S6 S6 RH' },
      soft: { 15: 'H H H H D4 H H H H H', 16: 'H H H D3 D4 H H H H H', 17: 'H H D3 D4 D5 H H H H H', 18: 'S4 S4 D4 D5 D6 S6 S4 H H H', 19: 'S S S S S S S S S6 S6' },
      pair: { 2: 'P P P P P P P H H H', 3: 'P P P P P P P H H H', 6: 'H H P P P H H H H H', 7: 'P P P P P P H H H H', 8: 'P P P P P P P P P R', 9: 'S P P P P S P P S S', 11: 'P P P P P P P P P P' },
    },
    stand: {
      hard: { 9: 'H H H H D4 H H H H H', 10: 'D5 D5 D D D D4 D3 H H H', 11: 'D4 D5 D5 D5 D5 D4 D4 D4 D3 D3',
        14: 'H H S4* S5* S4* H H H H H', 15: 'S4* S5* S5" S6 S6" H H H H H', 16: 'S5 S6 S6 S S H H H H H', 17: 'S S S S S S S6 S6 S6 RH' },
      soft: { 16: 'H H H H D4 H H H H H', 17: 'H H D3 D4 D5 H H H H H', 18: 'S4 S4 D4 D5 D5 S6 S4 H H H', 19: 'S S S S S S S S S6 S', 20: 'S S S S S S S S S6 S' },
      pair: { 2: 'P P P P P P P H H H', 3: 'P P P P P P P H H H', 6: 'H H P P P H H H H H', 7: 'P P P P P P H H H H', 8: 'P P P P P P P P P P', 9: 'S P P P P S P P S S', 11: 'P P P P P P P P P P' },
    },
  };
  function spanishMove(cards, up, can, o, split) {
    const chart = SPANISH[o.soft17 === 'hit' ? 'hit' : 'stand'], col = points(up) - 2, t = total(cards), n = cards.length;
    const cell = (row) => (row ? row.split(' ')[col] : null);
    if (can.split && n === 2 && points(cards[0]) === points(cards[1])) {
      const c = cell(chart.pair[points(cards[0])]);
      if (c === 'P') return 'split';
      if (c === 'R') return can.surrender ? 'surrender' : 'split';
    }
    const c = cell((t.soft ? chart.soft : chart.hard)[t.total]) || (t.total >= (t.soft ? 20 : 18) ? 'S' : 'H');
    const [, act, from, mark] = c.match(/^(RH|R|H|S|D)(\d?)(.?)$/);
    if (act === 'RH') return can.surrender ? 'surrender' : 'hit';
    if (act === 'H') return 'hit';
    if (from && n >= Number(from)) return 'hit';
    if (act === 'D') return can.double ? 'double' : t.soft && t.total === 18 ? 'stand' : 'hit';
    // Two cards towards a 6-7-8 (where it pays: not on a split hand), and all the suits it needs.
    if (mark && o.bonuses && !split && n === 2 && cards[0][0] !== cards[1][0] && cards.every((x) => '678'.includes(x[0]))
      && (mark === '*' || (cards[0][1] === cards[1][1] && (mark === '\'' || cards[0][1] === 'S')))) return 'hit';
    return 'stand';
  }
  // The double-down rescue: give up a doubled 12 to 16 against an 8 or more, or a 17 against an Ace.
  const rescueIt = (t, up) => { const d = up ? points(up) : 10; return (t >= 12 && t <= 16 && d >= 8) || (t === 17 && d === 11); };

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
    const hand = liveHand(s);
    return { type: advise(hand.cards, upCard(s), legal(s), s.opts.holeCard === 'none', s.opts, !!hand.split) };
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
      split: `Split the Pair${can.freeSplit ? ' for Free' : ''}`, surrender: `Surrendered on ${t}`, rescue: `Rescued the Double on ${t}` }[move.type];
  }
  const handName = (s) => `Hand ${s.handNo}`;

  // Everything on the table is on show except the dealer's hidden card (or both of them) and the order of the shoe.
  function view(s, seat) {
    rules(s);
    const show = (hand) => {
      const t = total(hand.cards);
      const o = { cards: hand.cards.slice(), bet: hand.bet, total: t.total, soft: t.soft && t.total <= 21 };
      for (const k of ['done', 'bust', 'natural', 'doubled', 'split', 'surrendered', 'even', 'result', 'won', 'free', 'bought', 'charlie', 'rescued', 'bonus']) if (hand[k] != null) o[k] = hand[k];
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
    id: 'blackjack', name: 'Blackjack', defaults, PRESETS, normalise, seats, create, act, mayAlso, advance, next, pending, view, bot, idleMove, say, handName,
    total, points, advise, net, legal, pairBet, threeBet, bonusOf, MIN, MAX, BETS, SIDE_BETS,
  };
});
