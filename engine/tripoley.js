// Tripoley: three games in one deal, played for chips over a set number of deals.
//   1. Hearts stakes: the paying hearts take the chips on those parts of the layout (see below for when).
//   2. Poker: one round of betting on the best five cards in each hand, for the Pot.
//   3. Michigan rummy: cards are played in rising sequence; first out takes the Kitty and is paid a
//      chip for every card the others still hold.
// Every deal each player puts one chip on each of the nine stakes. A stake nobody wins stays on
// the layout and grows. One spare hand is dealt that nobody plays, so sequences get stopped.
// Corner Aces (a setting): before the cards are dealt everyone at once, each on their own turn
// clock, may put chips (any number, or one where the table says) on one of four corners, one for each Ace. A bettor who plays
// that Ace in the rummy takes everything on its corner; an Ace left in a hand or in the spare, or
// played by someone who did not bet on it, leaves the chips there for a later deal. (A game saved
// before 7 Dec 2026 with the corners already paid to whoever was dealt the Ace plays on as it was.)
// The spare hand (a setting): the dealer may keep or swap; or keep or swap, and if they keep, the
// others bid for the spare, unseen, any of them at any moment, each bid opening a fresh fifteen
// seconds (see `timed`). When the time runs out the highest bidder pays the dealer and swaps for it;
// if nobody bids, nobody does. (A game saved when the dealer could instead sell the spare, the
// others bidding in turn, plays on that way: 'auction'.)
// Poker bets (a setting): any amount, no limit; a fixed size; or any amount up to an agreed limit.
// With no limit a bet can go as high as the shortest stack still in the hand can match (what that
// player has, with what they have already put in), so nobody is bet out of a deal they cannot
// afford and there is never a side pot; and there is no cap on how many times it is raised.
// The hearts stakes (a setting): paid in the rummy, to whoever plays the card (the King and Queen
// to whoever plays both, the 8, 9 and 10 to whoever plays all three of one suit), so a paying
// card left in a hand or in the spare wins nothing; or paid at once to whoever holds the cards.
// Rummy play (a setting): each card played by hand, with ten seconds to play it (timed by the
// table, see `timed`); a player too slow misses their chance (see timeUp). A player holding the
// cards that follow on may play them all at once. Or the cards in sequence play themselves.
// Rummy leads (a setting): a suit is started with the lowest card held in it, as the game is
// usually played; or with any card, so a player may hold back low cards (and a card below the one
// led can only be played if that suit is started again lower down).
// Rummy order (a setting, when played by hand): anyone can jump in, so nobody is told who holds
// the next card (the table only says which card is wanted, and its holder has ten seconds to play
// it). A card in the spare hand is asked for the same way: its ten seconds run out like any other
// missed card, unless everyone passes first, when the run stops at once. Or in turn, so the table waits on that player by
// name (and a card in the spare stops the run at once). Leads are always in turn. Jumping in, a
// player without the card wanted may pass, and nobody else is told (the computer passes at once on a
// card it does not hold); once everyone has passed, the card is in the spare hand and the run stops at once.
// The layout (a setting): Tripoley's board, or Rummoli's, the Canadian board, whose stakes are other
// cards (see RUMMOLI). The sequence stake (a setting): the 8, 9 and 10 of one suit, or the 7, 8 and 9,
// or the 6, 7 and 8. At the end (a setting): whatever is left on the layout after the last deal is
// shared out, or played for with one last poker hand, five cards each from a fresh deck (lastHand).
// The spare hand may also be left alone: nobody swaps (a setting).
// Running out of chips (a setting, as in Poker): nobody ever goes below nought. A player short of
// the ante, the cards left in the rummy or a call pays what they have; every bet is capped at what
// the shortest stack still in can match; a player with no chips makes no corner bet and sits out the
// poker. Out of the game (the default, and how a game saved before 8 Dec 2026 plays on): a player
// left with no chips at the end of a deal is dealt no more, and the game ends early once only one
// player has chips. Buy back in: a player with no chips at the start of a deal is given the starting
// chips again, and whoever has come furthest, less what they were given, wins.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'), require('./poker.js'));
  else (root.CT = root.CT || {}).tripoley = factory(root.CT.cards, root.CT.poker);
})(typeof self !== 'undefined' ? self : this, function (C, poker) {
  'use strict';

  const defaults = { players: 4, deals: 8, chips: 200, bet: 2, corners: false, cornerBet: 'any', spare: 'swap', betting: 'nolimit', limit: 10, hearts: 'rummy', play: 'manual', order: 'open', lead: 'lowest', newSuit: 'any', guide: true, tellHand: true, layout: 'tripoley', run: 8, end: 'share', rebuy: 'out' };
  const RAISE_CAP = 3;
  const PLAY_MS = 10000; // how long a player has to play their card in the rummy, played by hand
  const BID_MS = 15000; // how long the open bidding for the spare hand waits for a higher bid

  // The layout. `cards` are the cards that win a stake outright; `run` is the sequence of three in
  // one suit (which three is a setting, see runOf). Tripoley's board pays the top hearts.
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
  // Rummoli, the Canadian board: the same nine places but its own cards, as Wikipedia's Rummoli
  // article gives them (the most common set; boards differ): the 10♠, J♦, Q♣, K♥ and A♠, the A♦ and
  // K♦ together, and a sequence of 7, 8 and 9 in one suit. The Kitty is its centre, the Rummoli pot.
  const RUMMOLI = [
    { id: 'TS', name: 'Ten of Spades', cards: ['TS'] },
    { id: 'JD', name: 'Jack of Diamonds', cards: ['JD'] },
    { id: 'QC', name: 'Queen of Clubs', cards: ['QC'] },
    { id: 'KH', name: 'King of Hearts', cards: ['KH'] },
    { id: 'AS', name: 'Ace of Spades', cards: ['AS'] },
    { id: 'AKD', name: 'Ace and King of Diamonds', cards: ['AD', 'KD'] },
    { id: 'run', name: '7, 8 and 9 of One Suit' },
    { id: 'kitty', name: 'Rummoli Pot' },
    { id: 'pot', name: 'Poker Pot' },
  ];
  const LAYOUTS = { tripoley: STAKES, rummoli: RUMMOLI };
  // (A game saved before these settings has Tripoley's board and the 8, 9 and 10.)
  const rummoli = (s) => s.opts.layout === 'rummoli';
  const stakesOf = (s) => (rummoli(s) ? RUMMOLI : STAKES);
  const runFrom = (s) => ([6, 7, 8].includes(s.opts.run) ? s.opts.run : 8);
  // The three cards of the sequence stake in a suit, and their ranks in words: "8, 9 and 10".
  const runOf = (s, suit) => [0, 1, 2].map((k) => C.RANKS[runFrom(s) + k - 2] + suit);
  const runText = (s) => `${runFrom(s)}, ${runFrom(s) + 1} and ${runFrom(s) + 2}`;
  const stakeName = (s, st) => (st.id === 'run' ? `${runText(s)} of One Suit` : st.name);
  const kittyName = (s) => (rummoli(s) ? 'Rummoli Pot' : 'Kitty');

  function normalise(opts) {
    const o = Object.assign({}, defaults, opts);
    o.players = Math.max(3, Math.min(7, Math.round(Number(o.players)) || defaults.players));
    o.deals = [4, 8, 12].includes(o.deals) ? o.deals : defaults.deals;
    o.chips = [100, 200, 500].includes(o.chips) ? o.chips : defaults.chips;
    o.bet = [1, 2, 5].includes(o.bet) ? o.bet : defaults.bet;
    o.corners = o.corners === true;
    o.cornerBet = o.cornerBet === 'one' ? 'one' : 'any';
    o.lead = o.lead === 'any' ? 'any' : 'lowest';
    // Rummy Next Suit: any suit, a different suit, or a suit of the other colour. Rummoli's board has the other colour unless set.
    const ns = opts && opts.newSuit;
    o.newSuit = ['any', 'other', 'colour'].includes(ns) ? ns : opts && opts.layout === 'rummoli' ? 'colour' : 'any';
    o.spare = ['bid', 'auction', 'none'].includes(o.spare) ? o.spare : 'swap';
    o.betting = ['nolimit', 'fixed', 'limit'].includes(o.betting) ? o.betting : defaults.betting;
    o.limit = [5, 10, 20].includes(o.limit) ? o.limit : defaults.limit;
    o.hearts = o.hearts === 'held' ? 'held' : 'rummy';
    o.layout = o.layout === 'rummoli' ? 'rummoli' : 'tripoley';
    // The sequence stake, by the lowest of its three cards. Rummoli's board has the 7, 8 and 9 unless set.
    const run = Number(opts && opts.run);
    o.run = [6, 7, 8].includes(run) ? run : o.layout === 'rummoli' ? 7 : 8;
    o.end = o.end === 'poker' ? 'poker' : 'share';
    o.rebuy = o.rebuy === 'buy' ? 'buy' : 'out';
    o.play = o.play === 'auto' ? 'auto' : 'manual';
    o.order = o.order === 'turns' ? 'turns' : 'open';
    // The poker hands, best to worst, as a button on the table; and each player's own poker hand
    // named for them and its cards marked. A table may turn either off (a game saved before: on).
    o.guide = o.guide !== false;
    o.tellHand = o.tellHand !== false;
    return o;
  }
  const seats = (opts) => normalise(opts).players;
  // (A game saved before these settings were added plays on as it was: stakes paid to the holder, the rummy automatic.)
  const inRummy = (s) => s.opts.hearts === 'rummy';
  const byHand = (s) => s.opts.play === 'manual';
  const jumpIn = (s) => byHand(s) && s.opts.order === 'open';
  // Jumping in, a card that follows on is anyone's to play: nobody is told whose it is, and no turn clock runs.
  // (spare: the card asked for is in the spare hand, so nobody can play it.)
  const jumping = (s) => s.phase === 'rummy' && jumpIn(s) && !!s.next && !s.next.lead && (s.turn != null || !!s.next.spare);
  // (So is a bid in the open bidding for the spare hand: anyone may make one, so no turn clock runs.)
  const open = (s) => s.phase === 'bidding' || jumping(s);
  // The card after this one in its suit (none after an ace), and a card with those that follow it in a hand.
  const after = (card) => (card[0] === 'A' ? null : C.RANKS[C.RANKS.indexOf(card[0]) + 1] + card[1]);
  function chain(hand, start) {
    const out = [start];
    for (let c = after(start); c && hand.includes(c); c = after(c)) out.push(c);
    return out;
  }

  // Running out of chips: who is out of the game (Out of the Game), and how many times each has
  // been given the starting chips again (Buy Back In). (Missing from a game saved before 8 Dec 2026:
  // nobody is out yet, and the game plays Out of the Game.)
  const buying = (s) => s.opts.rebuy === 'buy';
  const outs = (s) => s.out || (s.out = s.names.map(() => false));
  const inGame = (s) => s.names.map((_, i) => i).filter((i) => !outs(s)[i]);
  // A player pays what they are asked, or what they have if that is less: never below nought.
  function take(s, seat, want) {
    const k = Math.max(0, Math.min(want, s.chips[seat]));
    s.chips[seat] -= k;
    return k;
  }
  // What a player has come to: their chips, less the starting chips they were given again.
  const score = (s, i) => s.chips[i] - (s.rebuys ? s.rebuys[i] : 0) * s.opts.chips;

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
      out: names.map(() => false), rebuys: names.map(() => 0),
    };
    for (const st of stakesOf(s)) s.layout[st.id] = 0;
    startDeal(s);
    return s;
  }

  function startDeal(s) {
    s.dealNo++;
    // Buying back in: a player with no chips is given the starting chips again, counted against them.
    if (buying(s)) {
      if (!s.rebuys) s.rebuys = s.names.map(() => 0);
      for (const i of inGame(s)) if (s.chips[i] <= 0) { s.chips[i] = s.opts.chips; s.rebuys[i]++; log(s, `${s.names[i]} Ran Out of Chips and Bought Back In`); }
    }
    // The deal goes round those still in the game.
    do { s.dealer = (s.dealer + 1) % s.n; } while (outs(s)[s.dealer]);
    s.dealFrom = s.chips.slice(); // what each player had before the deal, to show what it won or lost them
    // Everyone dresses the layout: one chip on each stake, or a player short as many as they have.
    const stakes = stakesOf(s), short = [];
    for (const i of inGame(s)) {
      if (s.chips[i] < stakes.length) short.push(i);
      for (const st of stakes) if (s.chips[i] > 0) { s.chips[i]--; s.layout[st.id]++; }
    }
    s.hands = s.names.map(() => []); s.spare = [];
    s.swapped = null; s.sale = null;
    s.claims = [];
    s.bet = null; s.poker = null; s.best = {};
    s.pile = []; s.played = []; s.by = {}; s.missed = null; s.lastSuit = null; s.leader = null; s.next = null; s.stopped = false;
    s.result = null; s.corner = null;
    log(s, `Deal ${s.dealNo}: ${s.names[s.dealer]} Deals, Everyone Puts ${chipsText(stakes.length)} on the Layout`);
    for (const i of short) log(s, `${s.names[i]} Is Short: Puts ${chipsText(s.dealFrom[i])} on the Layout`);
    if (s.opts.corners) {
      // The corners are bet on blind, so no card is dealt until everyone has answered. Everyone
      // answers at once, each on their own turn clock.
      if (!s.corners) s.corners = { S: 0, H: 0, D: 0, C: 0 };
      // bets: the corner each player chose this deal (null: none); answered: who has said so far.
      // won: for each corner bet on this deal, who took it (null: nobody who bet holds the Ace).
      // amounts: the chips each put on their corner (one each, unless the table bets any amount).
      // (A player out of the game, or with no chips, has nothing to bet with: answered already.)
      s.corner = { bets: s.names.map(() => null), amounts: s.names.map(() => 0), answered: s.names.map((_, i) => outs(s)[i] || s.chips[i] <= 0), won: {} };
      s.phase = 'corner'; s.turn = null; s.auto = 0;
      if (!s.corner.answered.every(Boolean)) return;
    }
    dealCards(s);
  }

  // The whole deck goes round, one card at a time, to every player and to one spare hand.
  function dealCards(s) {
    // (Only to those still in the game: a player out of it is dealt nothing.)
    const deck = C.shuffle(C.deck(), s.rng);
    const seats = inGame(s), k = seats.length, from = seats.indexOf(s.dealer);
    s.hands = s.names.map(() => []); s.spare = [];
    deck.forEach((card, j) => {
      const slot = j % (k + 1);
      (slot === k ? s.spare : s.hands[seats[(from + 1 + slot) % k]]).push(card);
    });
    s.phase = 'swap'; s.turn = s.dealer; s.auto = 0;
    // Nobody swaps: the spare hand stays face down and the deal goes straight on.
    if (s.opts.spare === 'none') toHearts(s);
  }

  // ---------- the corner Aces ----------

  const cornerTotal = (s) => (s.corners ? C.SUITS.reduce((t, su) => t + (s.corners[su] || 0), 0) : 0);

  // Everyone at once puts a chip on one corner of their choice or leaves them alone. The cards are
  // dealt once the last has answered.
  // (A game saved while the corners were bet on in turn, before 7 Dec 2026: those before the one
  // whose turn it was have answered.)
  function cornerAnswered(s) {
    const c = s.corner;
    if (!c.bets) Object.assign(c, { bets: s.names.map(() => null), won: {} });
    if (!c.answered) {
      const first = (s.dealer + 1) % s.n, upTo = s.turn == null ? 0 : (s.turn - first + s.n) % s.n;
      c.answered = s.names.map((_, i) => (i - first + s.n) % s.n < upTo);
      s.turn = null;
    }
    return c.answered;
  }
  // Corner Bets: Any Amount (the default for a new game) lets each put any whole number of chips,
  // up to all they have, on their corner; One Chip is one each. (A game saved before 7 Dec 2026,
  // with no such setting, bets one chip.)
  const cornerAny = (s) => s.opts.cornerBet === 'any';
  const cornerMax = (s, seat) => (cornerAny(s) ? Math.max(1, s.chips[seat]) : 1);
  function cornerMove(s, seat, a) {
    const c = s.corner, name = s.names[seat], answered = cornerAnswered(s);
    if (answered[seat]) throw new Error('You Have Already Answered');
    if (a.suit != null && !C.SUITS.includes(a.suit)) throw new Error('Choose One of the Four Corners');
    if (a.suit != null && s.chips[seat] < 1) throw new Error('You Have No Chips to Bet');
    const amount = a.amount == null ? 1 : Number(a.amount);
    if (a.suit != null && (!Number.isInteger(amount) || amount < 1 || amount > cornerMax(s, seat))) {
      throw new Error(cornerAny(s) ? `Bet 1 to ${cornerMax(s, seat)} Chips on a Corner` : 'A Corner Takes One Chip');
    }
    answered[seat] = true;
    if (!c.amounts) c.amounts = s.names.map((_, i) => (c.bets[i] ? 1 : 0));
    if (a.suit == null) {
      c.bets[seat] = null;
      log(s, `${name} Makes No Corner Bet`);
    } else {
      c.bets[seat] = a.suit; c.amounts[seat] = amount;
      s.chips[seat] -= amount; s.corners[a.suit] += amount;
      log(s, `${name} Puts ${amount === 1 ? 'a Chip' : chipsText(amount)} on the ${C.label('A' + a.suit)} Corner`);
    }
    if (answered.every(Boolean)) dealCards(s);
  }

  // A stake on a corner can be taken back, and the corners answered again, while the table is still
  // waiting on somebody else (no card is dealt until the last has answered). The room lets this one
  // move through from a player it is not waiting on, as Hearts's cards passed and Ready in Shed.
  const mayAlso = (s, seat, a) => s.phase === 'corner' && !!s.corner && !!s.corner.bets && !!s.corner.bets[seat] && cornerAnswered(s)[seat] && !!a && a.type === 'uncorner';
  function cornerBack(s, seat) {
    const c = s.corner;
    if (s.phase !== 'corner' || !c || !c.bets || !c.bets[seat] || !cornerAnswered(s)[seat]) throw new Error('You Have No Corner Bet to Take Back');
    const su = c.bets[seat], amount = c.amounts ? c.amounts[seat] || 1 : 1;
    s.corners[su] -= amount; s.chips[seat] += amount;
    c.bets[seat] = null; if (c.amounts) c.amounts[seat] = 0;
    c.answered[seat] = false;
    log(s, `${s.names[seat]} Takes ${amount === 1 ? 'a Chip' : chipsText(amount)} Back From the ${C.label('A' + su)} Corner`);
  }

  // The corners bet on this deal, in the order of the four Aces.
  const cornersBet = (c) => (c && c.bets ? C.SUITS.filter((su) => c.bets.includes(su)) : []); // (a game saved before 6 Dec 2026 has none)

  // An Ace played in the rummy: if a corner was bet on for it this deal, and whoever played it bet
  // on that corner, they take everything on it, chips from earlier deals included. Played by
  // someone who did not bet on it, the chips stay. (won: for each corner bet on this deal, who took
  // it, seat null for nobody; a corner not yet in it is still to be played for.)
  function payCorner(s, seat, card) {
    const c = s.corner, su = card[1];
    if (card[0] !== 'A' || !cornersBet(c).includes(su) || c.won[su]) return;
    const amount = s.corners[su];
    if (c.bets[seat] !== su) {
      c.won[su] = { seat: null, amount };
      log(s, `${s.names[seat]} Plays the ${C.label(card)} Without a Chip on Its Corner: ${chipsText(amount)} Stay There`.replace('1 Chip Stay', '1 Chip Stays'));
      return;
    }
    s.corners[su] = 0; s.chips[seat] += amount;
    c.won[su] = { seat, amount, played: card };
    log(s, `${s.names[seat]} Plays the ${C.label(card)}: Takes the Corner (${chipsText(amount)})`);
  }
  // The deal is over: a corner whose Ace nobody who bet on it played keeps its chips.
  function cornersLeft(s) {
    const c = s.corner;
    for (const su of cornersBet(c)) {
      if (c.won[su]) continue;
      c.won[su] = { seat: null, amount: s.corners[su] };
      log(s, `Nobody Who Bet on It Played the ${C.label('A' + su)}: ${chipsText(s.corners[su])} Stay on the Corner`.replace('1 Chip Stay', '1 Chip Stays'));
    }
  }

  // ---------- the spare hand ----------

  // The dealer has kept, swapped or sold: the corners are paid, and the hearts stakes, unless they
  // wait for the rummy.
  function toHearts(s) {
    if (cornersBet(s.corner).length) log(s, 'The Corners Wait for the Rummy: A Bettor Who Plays Their Ace Takes Its Corner');
    if (inRummy(s)) log(s, `The ${rummoli(s) ? 'Card' : 'Hearts'} Stakes Wait for the Rummy: Whoever Plays a Paying Card Takes Its Stake`);
    else payStakes(s);
    s.phase = 'hearts'; s.turn = null;
    // (The dealer's swap, keep or sale is shown to the table meanwhile; with nobody swapping there is none.)
    s.auto = (s.claims.length ? 1400 + 900 * s.claims.length : 1200) + (s.opts.spare === 'none' ? 0 : 1600);
  }

  // Selling the spare: from the dealer's left, each player in turn bids more than the last bid or
  // passes, and a pass is final. When everyone else has passed the highest bidder pays the dealer
  // and swaps for the spare, unseen. If nobody bids, the dealer keeps or swaps after all.
  const bidders = (s) => inGame(s).filter((i) => i !== s.dealer && !s.sale.out.includes(i));
  function saleMove(s, seat, a) {
    const sale = s.sale, name = s.names[seat];
    if (s.turn !== seat) throw new Error('It Is Not Your Turn to Bid');
    if (a.type === 'bid') {
      const amount = Number(a.amount);
      if (!Number.isInteger(amount) || amount <= sale.high) throw new Error(`Bid More Than ${sale.high}`);
      if (amount > s.chips[seat]) throw new Error('You Do Not Have That Many Chips');
      sale.high = amount; sale.bidder = seat;
      log(s, `${name} Bids ${chipsText(amount)} for the Spare Hand`);
    } else if (a.type === 'pass') {
      sale.out.push(seat);
      log(s, `${name} Passes`);
    } else throw new Error('Bid or Pass');
    const left = bidders(s);
    if (sale.bidder != null && left.length === 1) return sold(s);
    if (!left.length) {
      sale.unsold = true;
      log(s, `Nobody Bid: ${s.names[s.dealer]} Keeps or Swaps`);
      s.phase = 'swap'; s.turn = s.dealer;
      return;
    }
    let i = seat;
    do { i = (i + 1) % s.n; } while (!left.includes(i) || i === sale.bidder);
    s.turn = i;
  }
  function sold(s) {
    const sale = s.sale, buyer = sale.bidder;
    s.chips[buyer] -= sale.high; s.chips[s.dealer] += sale.high;
    const mine = s.hands[buyer]; s.hands[buyer] = s.spare; s.spare = mine;
    sale.buyer = buyer; sale.price = sale.high;
    s.swapped = false;
    log(s, `${s.names[buyer]} Buys the Spare Hand for ${chipsText(sale.high)}, Paid to ${s.names[s.dealer]}`);
    toHearts(s);
  }

  // Bidding in the open: the dealer kept their hand, so the others may bid for the spare, unseen,
  // any of them at any moment, any whole number of chips above the high bid up to all they have.
  // Each bid opens a fresh fifteen seconds (bidNo is the window's id). When the time runs out with
  // no higher bid, the highest bidder pays the dealer and swaps for the spare; if nobody bid at all,
  // nobody does. A player not wanting it may fold, and is out of this bidding; once nobody is left
  // who may bid, it closes at once. Who may bid: everyone but the dealer, the high bidder and those
  // who folded, with chips enough. (folded is missing from a game saved before folding: nobody
  // has folded.)
  const folded = (s) => s.sale.folded || [];
  const openBidders = (s) => inGame(s).filter((i) => i !== s.dealer && i !== s.sale.bidder && !folded(s).includes(i) && s.chips[i] > s.sale.high);
  function openBidding(s) {
    s.sale = { open: true, high: 0, bidder: null, buyer: null, price: 0, unsold: false, folded: [] };
    if (!openBidders(s).length) return toHearts(s); // nobody else has a chip to bid with
    log(s, `The Others May Bid for the Spare Hand, Unseen`);
    s.phase = 'bidding'; s.turn = null; s.auto = 0;
    s.bidNo = (s.bidNo || 0) + 1;
  }
  function openBid(s, seat, a) {
    const sale = s.sale;
    if (a.type !== 'bid' && a.type !== 'fold') throw new Error('Bid for the Spare Hand, or Fold');
    if (seat === s.dealer) throw new Error('The Dealer Does Not Bid: you kept your hand, and the others bid for the spare.');
    if (seat === sale.bidder) throw new Error('Yours Is Already the Highest Bid');
    if (folded(s).includes(seat)) throw new Error('You Have Folded');
    if (a.type === 'fold') {
      sale.folded = [...folded(s), seat];
      log(s, `${s.names[seat]} Folds`);
      if (!openBidders(s).length) bidsClosed(s);
      return;
    }
    const amount = Number(a.amount);
    if (!Number.isInteger(amount) || amount <= sale.high) throw new Error(`Bid More Than ${sale.high}`);
    if (amount > s.chips[seat]) throw new Error('You Do Not Have That Many Chips');
    sale.high = amount; sale.bidder = seat;
    s.bidNo++;
    log(s, `${s.names[seat]} Bids ${chipsText(amount)} for the Spare Hand`);
    if (!openBidders(s).length) bidsClosed(s); // everyone else has folded, or cannot go higher
  }
  function bidsClosed(s) {
    if (s.sale.bidder != null) return sold(s);
    s.sale.unsold = true;
    log(s, folded(s).length && !openBidders(s).length ? 'Everyone Folded: The Spare Hand Stays Face Down' : 'Nobody Bid for the Spare Hand: It Stays Face Down');
    toHearts(s);
  }

  // ---------- part one: the hearts stakes ----------

  // A stake taken (shared, if more than one player holds the cards for it). played: the card whose
  // playing in the rummy won it.
  function win(s, id, seatsWon, cards, played) {
    const amount = s.layout[id];
    if (!amount || !seatsWon.length) return;
    const share = Math.floor(amount / seatsWon.length);
    if (!share) return;
    s.layout[id] = amount - share * seatsWon.length; // an odd chip stays for next time
    for (const i of seatsWon) s.chips[i] += share;
    s.claims.push({ stake: id, seats: seatsWon, amount: share, cards, played: played || null });
    const name = stakeName(s, stakesOf(s).find((x) => x.id === id));
    log(s, played
      ? `${s.names[seatsWon[0]]} Plays the ${C.label(played)}: Takes the ${name} (${chipsText(share)})`
      : `${list(seatsWon.map((i) => s.names[i]))} ${seatsWon.length > 1 ? 'Share' : 'Takes'} the ${name}: ${chipsText(share)}${seatsWon.length > 1 ? ' Each' : ''}`);
  }

  function payStakes(s) {
    for (const st of stakesOf(s)) {
      if (!st.cards) continue;
      const holder = s.hands.findIndex((h) => st.cards.every((c) => h.includes(c)));
      if (holder >= 0) win(s, st.id, [holder], st.cards);
    }
    const runs = [], shown = [];
    s.hands.forEach((h, i) => {
      const suit = C.SUITS.find((su) => runOf(s, su).every((c) => h.includes(c)));
      if (suit) { runs.push(i); shown.push(...runOf(s, suit)); }
    });
    win(s, 'run', runs, shown);
    if (!s.claims.length) log(s, `Nobody Holds a Paying ${rummoli(s) ? 'Card' : 'Heart'}: The Stakes Stay on the Layout`);
  }

  // Paid in the rummy: a card just played takes any stake whose cards that player has now played.
  function payPlayed(s, seat, card) {
    s.by[card] = seat;
    for (const st of stakesOf(s)) {
      if (st.cards && st.cards.includes(card) && st.cards.every((c) => s.by[c] === seat)) win(s, st.id, [seat], st.cards, card);
    }
    const three = runOf(s, card[1]);
    if (three.includes(card) && three.every((c) => s.by[c] === seat) && !s.claims.some((c) => c.stake === 'run')) win(s, 'run', [seat], three, card);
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

  // Those dealt in with chips bet; a player with none sits out the poker (sitOut). With fewer than
  // two able to bet there is no betting: everyone dealt in shows their hand and the best takes the Pot.
  function startBetting(s) {
    const dealt = inGame(s), can = dealt.filter((i) => s.chips[i] > 0), betting = can.length >= 2;
    s.bet = { current: 0, paid: s.names.map(() => 0), live: s.names.map((_, i) => (betting ? can : dealt).includes(i)), acted: s.names.map(() => false), raises: 0, total: 0,
      sitOut: s.names.map((_, i) => betting && dealt.includes(i) && !can.includes(i)) };
    s.phase = 'bet'; s.auto = 0;
    log(s, `Poker: ${chipsText(s.layout.pot)} in the Pot`);
    if (!betting) {
      log(s, 'Too Few Players Have Chips to Bet: The Best Hand Takes the Pot');
      return showdown(s, dealt);
    }
    for (const i of dealt) if (s.bet.sitOut[i]) log(s, `${s.names[i]} Has No Chips: Sits Out the Poker`);
    let i = s.dealer;
    do { i = (i + 1) % s.n; } while (!s.bet.live[i]);
    s.turn = i;
  }

  // Fixed bets: every bet or raise is the table's bet size. To a limit: any amount from 1 up to the
  // limit. No limit: any amount up to the shortest stack still in. pot: what the Pot holds now.
  // Fixed or to a limit, a bet is never more than the shortest stack still in can match either (a
  // fixed bet that would be is made smaller), so nobody is asked for chips they do not have.
  function betLimits(s, seat) {
    const b = s.bet, toCall = b.current - b.paid[seat], open = s.opts.betting === 'nolimit', fixed = s.opts.betting === 'fixed';
    const room = Math.max(0, Math.min(...b.live.map((x, i) => (x ? b.paid[i] + s.chips[i] : Infinity))) - b.current);
    const max = open ? room : Math.min(room, fixed ? s.opts.bet : s.opts.limit);
    return {
      toCall, canCheck: toCall === 0, canRaise: max >= 1 && (open || b.raises < RAISE_CAP), isBet: b.current === 0, fixed,
      unit: fixed ? s.opts.bet : null, raiseTo: b.current + (fixed ? max || s.opts.bet : 1), min: 1, max, current: b.current, pot: s.layout.pot + b.total,
    };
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
    // Tied winners in order round the table from the dealer's left: the first of them starts the rummy.
    winners = winners.slice().sort((a, b) => ((a - s.dealer - 1 + s.n) % s.n) - ((b - s.dealer - 1 + s.n) % s.n));
    const share = Math.floor(amount / winners.length);
    for (const i of winners) s.chips[i] += share;
    s.layout.pot = amount - share * winners.length;
    s.poker = { winners, amount: share, shown: live.length > 1 ? live : [], hands: {} };
    for (const i of s.poker.shown) s.poker.hands[i] = { cards: hands[i].cards, text: hands[i].text };
    log(s, live.length > 1
      ? `${list(winners.map((i) => s.names[i]))} ${winners.length > 1 ? 'Split' : 'Wins'} the Pot (${chipsText(share)}${winners.length > 1 ? ' Each' : ''}) With ${poker.aHand(hands[winners[0]].text)}`
      : `${s.names[winners[0]]} Wins the Pot (${chipsText(share)}): Everyone Else Folded`);
    s.phase = 'showdown'; s.turn = null; s.auto = live.length > 1 ? 3200 : 1600;
  }

  // ---------- part three: Michigan rummy ----------

  const lowest = (hand, suit) => {
    const mine = hand.filter((c) => c[1] === suit);
    return mine.length ? mine.reduce((a, b) => (C.rv(b) < C.rv(a) ? b : a)) : null;
  };
  // The cards a player may start a sequence with: the lowest they hold in each suit they may lead,
  // or, where the table allows it, any card of those suits. Next Suit: Any Suit (the default for a
  // new game) lets any suit start the next sequence, the one just played included; Another Suit keeps
  // to the old rule, any suit but the one just played. (A game saved before 7 Dec 2026, with no such
  // setting, plays Another Suit.) The Other Colour, Rummoli's way (Wikipedia): a suit of the other
  // colour from the one just played, so after spades or clubs a heart or a diamond.
  const otherColour = (s) => s.opts.newSuit === 'colour';
  const otherSuit = (s) => s.opts.newSuit !== 'any' && !otherColour(s);
  const red = (suit) => suit === 'H' || suit === 'D';
  function leadsFor(s, seat) {
    const out = [];
    for (const suit of C.SUITS) {
      if (otherSuit(s) && s.lastSuit && suit === s.lastSuit) continue;
      if (otherColour(s) && s.lastSuit && red(suit) === red(s.lastSuit)) continue;
      if (s.opts.lead === 'any') out.push(...s.hands[seat].filter((c) => c[1] === suit));
      else { const c = lowest(s.hands[seat], suit); if (c) out.push(c); }
    }
    return out;
  }

  // Whoever played last starts the next sequence. If they hold no other suit the lead passes to
  // the left; if nobody does, the deal ends with nobody out (see blocked).
  function setLeader(s, from) {
    s.stopped = false; s.next = null;
    let seat = null;
    for (let k = 0; k < s.n && seat == null; k++) {
      const i = (from + k) % s.n;
      if (leadsFor(s, i).length) seat = i;
    }
    if (seat == null) return blocked(s);
    if (seat !== from && !outs(s)[from]) log(s, `${s.names[from]} Has No ${otherColour(s) && s.lastSuit ? 'Card of the Other Colour' : 'Other Suit'} to Lead: ${s.names[seat]} Leads`);
    const leads = leadsFor(s, seat);
    s.pile = [];
    if (byHand(s)) return askToPlay(s, seat, leads.length === 1 ? { seat, card: leads[0], lead: true } : null);
    if (leads.length === 1) { s.turn = null; s.next = { seat, card: leads[0] }; s.auto = 900; } // no choice to make
    else { s.turn = seat; s.auto = 0; }
  }

  // Played by hand: it is this player's turn to play a card, the one that must come next (next), or
  // a lead of their choice, and the table gives them ten seconds (see `timed`).
  // Jumping in, whoever played the last card and does not hold the next one has passed already:
  // they know they cannot play it, so the table does not wait on them.
  function askToPlay(s, seat, next) {
    s.turn = seat; s.next = next; s.auto = 0;
    s.passes = next && !next.lead && jumpIn(s) && s.leader != null && s.leader !== seat ? [s.leader] : [];
    // (Nor on a player out of the game, who holds no cards.)
    if (next && !next.lead && jumpIn(s)) for (let i = 0; i < s.n; i++) if (outs(s)[i] && !s.passes.includes(i)) s.passes.push(i);
    s.playNo = (s.playNo || 0) + 1;
  }

  function playCard(s, seat, card) {
    const hand = s.hands[seat];
    hand.splice(hand.indexOf(card), 1);
    s.pile.push({ seat, card });
    if (s.pile.length > 13) s.pile.shift();
    s.played.push(card);
    s.lastSuit = card[1];
    s.leader = seat;
    s.turn = null; s.next = null; s.missed = null;
    if (inRummy(s)) payPlayed(s, seat, card);
    if (s.corner && s.corner.won) payCorner(s, seat, card);
    if (!hand.length) return endRummy(s, seat);
    const up = after(card);
    const holder = up ? s.hands.findIndex((h) => h.includes(up)) : -1;
    if (holder >= 0 && byHand(s)) return askToPlay(s, holder, { seat: holder, card: up });
    if (holder >= 0) { s.next = { seat: holder, card: up }; s.auto = 650; return; }
    // In the spare hand, with anyone able to jump in: asked for all the same, and left to time out.
    if (up && jumpIn(s) && s.spare.includes(up)) { return askToPlay(s, null, { seat: null, card: up, spare: true }); }
    // Stopped: this was the ace, the next card was played in an earlier run, or it is in the spare hand.
    s.stopped = true; s.auto = 1000;
    s.stopWhy = !up ? 'ace' : s.played.includes(up) ? 'played' : 'spare';
    s.stopCard = up || null;
    if (s.stopWhy === 'played') { log(s, `The ${C.label(up)} Has Already Been Played: The Run Stops`); s.auto = 1800; } // (time to read why)
  }

  function endRummy(s, winner) {
    const kitty = s.layout.kitty;
    s.layout.kitty = 0;
    s.chips[winner] += kitty;
    const left = s.hands.map((h) => h.length);
    let paid = 0;
    left.forEach((k, i) => { if (i !== winner) paid += take(s, i, k); }); // (a player short pays what they have)
    s.chips[winner] += paid;
    s.result = { winner, kitty, left, paid, shared: null, blocked: false };
    log(s, `${s.names[winner]} Is Out of Cards: Takes the ${kittyName(s)} (${chipsText(kitty)}) and ${chipsText(paid)} for the Cards Left`);
    endDeal(s, winner);
  }

  // A run has stopped and nobody holds any suit but the one just played: nobody goes out. Each
  // player puts a chip in the Kitty for every card they still hold, for a later deal to win.
  function blocked(s) {
    const left = s.hands.map((h) => h.length);
    let paid = 0;
    left.forEach((k, i) => { paid += take(s, i, k); });
    s.layout.kitty += paid;
    s.result = { winner: null, kitty: 0, left, paid, shared: null, blocked: true };
    log(s, `Nobody Can Start Another Suit: ${chipsText(paid)} Go Into the ${kittyName(s)}, a Chip for Each Card Left`);
    endDeal(s, s.poker && s.poker.winners.length ? s.poker.winners[0] : s.leader);
  }

  function endDeal(s, winner) {
    if (s.corner && s.corner.won) cornersLeft(s);
    s.auto = 0; s.turn = null; s.next = null; s.stopped = false;
    // Out of the game: a player left with no chips is dealt no more, and once only one has chips the game is over.
    const dealt = inGame(s);
    if (!buying(s)) {
      for (const i of dealt) if (s.chips[i] <= 0) { s.out[i] = true; log(s, `${s.names[i]} Has No Chips Left: Out of the Game`); }
    }
    let still = inGame(s);
    if (!still.length) { still = dealt; for (const i of dealt) s.out[i] = false; } // (nobody has a chip left: those dealt in share the layout)
    const early = !buying(s) && still.length <= 1 && s.dealNo < s.opts.deals;
    if (s.dealNo >= s.opts.deals || early) {
      // The last deal: whatever is still on the layout is shared out among those still in the game,
      // any odd chips to the last winner; or, where the table says, played for with a last poker hand.
      if (early) log(s, `${s.names[still[0]]} Is the Only Player With Chips Left`);
      const rest = stakesOf(s).reduce((t, st) => t + s.layout[st.id], 0) + cornerTotal(s);
      if (s.opts.end === 'poker' && rest && still.length > 1) lastHand(s, rest, still);
      else {
        const share = Math.floor(rest / still.length);
        for (const i of still) s.chips[i] += share;
        s.chips[still.includes(winner) ? winner : still[0]] += rest - share * still.length;
        s.result.shared = rest ? share : null;
        if (rest && still.length < s.n) s.result.sharedTo = still; // (only among those still in the game)
        if (rest) log(s, still.length > 1 ? `The Layout Is Shared Out: ${chipsText(share)} Each` : `${s.names[still[0]]} Takes the ${chipsText(rest)} Left on the Layout`);
      }
      for (const st of stakesOf(s)) s.layout[st.id] = 0;
      if (s.corners) for (const su of C.SUITS) s.corners[su] = 0;
      // (Buying back in: whoever has come furthest, less the chips they were given again.)
      const high = Math.max(...s.chips.map((_, i) => score(s, i)));
      s.winners = s.chips.map((_, i) => (score(s, i) === high ? i : -1)).filter((i) => i >= 0);
      log(s, `${list(s.winners.map((i) => s.names[i]))} Won the Game`);
      s.phase = 'gameOver';
    } else s.phase = 'handOver';
  }

  // At the End: Played for With a Last Poker Hand. Five cards each from a fresh deck, face up, with
  // no betting: the best hand takes everything left on the layout (the corners too), tied hands
  // share it, any odd chips to the first of them from the dealer's left.
  // (Only those still in the game are dealt one: hands has null for a player out of it.)
  function lastHand(s, rest, still) {
    const deck = C.shuffle(C.deck(), s.rng);
    const hands = s.names.map((_, i) => {
      if (!still.includes(i)) return null;
      const cards = deck.slice(i * 5, i * 5 + 5).sort((a, b) => C.rv(b) - C.rv(a));
      const sc = poker.evaluate(cards);
      return { cards, sc, text: poker.describe(sc) };
    });
    const top = still.map((i) => hands[i]).reduce((a, x) => (poker.cmp(x.sc, a.sc) > 0 ? x : a));
    const winners = still.filter((i) => poker.cmp(hands[i].sc, top.sc) === 0)
      .sort((a, b) => ((a - s.dealer - 1 + s.n) % s.n) - ((b - s.dealer - 1 + s.n) % s.n));
    const share = Math.floor(rest / winners.length);
    for (const i of winners) s.chips[i] += share;
    s.chips[winners[0]] += rest - share * winners.length;
    s.result.last = { hands: hands.map((x) => (x ? { cards: x.cards, text: x.text } : null)), winners, amount: share, rest };
    log(s, `A Last Poker Hand for the ${chipsText(rest)} Left on the Layout: ${list(winners.map((i) => s.names[i]))} ${winners.length > 1 ? `Share It (${chipsText(share)} Each)` : 'Takes It'} With ${poker.aHand(top.text)}`);
  }

  // ---------- moves ----------

  function act(s, seat, a) {
    const name = s.names[seat];
    a = a || {};
    if (a.type === 'uncorner') return cornerBack(s, seat);
    if (s.phase === 'corner') {
      if (a.type !== 'corner') throw new Error('The Corners Are Being Bet On');
      return cornerMove(s, seat, a);
    }
    if (s.phase === 'auction') return saleMove(s, seat, a);
    if (s.phase === 'bidding') return openBid(s, seat, a);
    if (a.type === 'sell') {
      if (s.phase !== 'swap' || seat !== s.dealer) throw new Error('Only the Dealer May Sell the Spare Hand');
      if (s.opts.spare !== 'auction' || s.sale) throw new Error('The Spare Hand Cannot Be Sold Now');
      s.sale = { high: 0, bidder: null, out: [], buyer: null, price: 0, unsold: false };
      log(s, `${name} Puts the Spare Hand Up for Sale`);
      let first = s.dealer;
      do first = (first + 1) % s.n; while (outs(s)[first] && first !== s.dealer); // (the first still in the game)
      s.phase = 'auction'; s.turn = first;
      return;
    }
    if (a.type === 'swap') {
      if (s.phase !== 'swap' || seat !== s.dealer) throw new Error('Only the Dealer May Take the Spare Hand');
      s.swapped = a.take === true;
      if (s.swapped) { const mine = s.hands[seat]; s.hands[seat] = s.spare; s.spare = mine; }
      log(s, s.swapped ? `${name} Swaps for the Spare Hand` : `${name} Keeps the Hand Dealt`);
      if (!s.swapped && s.opts.spare === 'bid') return openBidding(s);
      return toHearts(s);
    }
    if (s.phase === 'bet') {
      if (s.turn !== seat) throw new Error('It Is Not Your Turn');
      const b = s.bet, L = betLimits(s, seat);
      if (a.type === 'call' && L.canCheck) a = { type: 'check' };
      if (a.type === 'fold') {
        b.live[seat] = false; log(s, `${name} Folds`);
      } else if (a.type === 'check') {
        if (!L.canCheck) throw new Error('You Cannot Check: there is a bet to call.');
        log(s, `${name} Checks`);
      } else if (a.type === 'call') {
        pay(s, seat, L.toCall); log(s, `${name} Calls ${L.toCall}`);
      } else if (a.type === 'raise') {
        if (!L.canRaise) throw new Error('The Betting Is Capped');
        const by = L.fixed ? L.max : Number(a.amount);
        if (!Number.isInteger(by) || by < 1 || by > L.max) throw new Error(`Bet or Raise by 1 to ${L.max}`);
        b.current += by; b.raises++;
        pay(s, seat, b.current - b.paid[seat]);
        b.acted = b.acted.map(() => false);
        log(s, L.isBet ? `${name} Bets ${b.current}` : `${name} Raises to ${b.current}`);
      } else throw new Error('Unknown Move');
      b.acted[seat] = true;
      afterBet(s, seat);
      return;
    }
    if (a.type === 'pass' && s.phase === 'rummy') {
      if (!jumping(s)) throw new Error('There Is No Card to Pass On');
      // Playing the next card is compulsory: its holder cannot pass on it.
      if (seat === s.turn) throw new Error(`You Cannot Pass: you hold the ${C.label(s.next.card)}, so play it.`);
      if (!s.passes) s.passes = [];
      if (s.passes.includes(seat)) throw new Error('You Have Already Passed');
      s.passes.push(seat);
      // Everyone has passed: the card is in the spare hand (its holder cannot pass), so the run stops at
      // once rather than wait out a card nobody can play.
      if (s.passes.length >= s.n) missCard(s, true);
      return;
    }
    if (a.type === 'lead' || a.type === 'play') {
      // One card, or several that follow on from it in sequence (cards), played together.
      if (s.phase !== 'rummy' || s.turn !== seat) throw new Error('It Is Not Your Turn to Play');
      const cards = Array.isArray(a.cards) ? a.cards : [a.card];
      if (!cards.length || cards.length > 13) throw new Error('Play a Card');
      if (s.next) { if (cards[0] !== s.next.card) throw new Error(`Play the ${C.label(s.next.card)}`); }
      else if (!leadsFor(s, seat).includes(cards[0])) throw new Error(s.opts.lead === 'any' ? 'Lead a Card of a Suit You May Start' : 'Lead the Lowest Card of a Suit You May Start');
      const run = chain(s.hands[seat], cards[0]);
      if (!cards.every((c, k) => run[k] === c)) throw new Error('Play Cards That Follow On in Sequence, Lowest First');
      for (const c of cards) { playCard(s, seat, c); if (s.phase !== 'rummy') break; }
      return;
    }
    throw new Error('Unknown Move');
  }

  // Timed steps: the stakes being paid, the showdown, and cards that have to be played.
  function advance(s) {
    s.auto = 0;
    if (s.phase === 'hearts') return startBetting(s);
    if (s.phase === 'showdown') {
      s.phase = 'rummy';
      log(s, `${rummoli(s) ? 'Rummoli' : 'Michigan Rummy'}: ${chipsText(s.layout.kitty)} in the ${kittyName(s)}, ${s.names[s.poker.winners[0]]} Starts`);
      return setLeader(s, s.poker.winners[0]);
    }
    if (s.phase === 'rummy') {
      if (s.next) return playCard(s, s.next.seat, s.next.card);
      if (s.stopped) return setLeader(s, s.leader);
    }
  }

  function next(s) { if (s.phase === 'handOver') startDeal(s); }
  // Played by hand, the rummy card a player must play, or their lead, is timed by the table. The id
  // changes with every card asked for. A player too slow misses their chance: a card that comes
  // next stays in their hand and the run stops there, as if the card were in the spare hand, so
  // whoever played last starts again; a lead missed passes to the left.
  // The open bidding for the spare hand is timed the same way, afresh with every bid.
  const timed = (s) => (s.phase === 'bidding' ? { id: 'bid' + s.bidNo, ms: BID_MS }
    : s.phase === 'rummy' && byHand(s) && (s.turn != null || (s.next && s.next.spare)) ? { id: s.playNo, ms: PLAY_MS } : null);
  function timeUp(s) {
    if (!timed(s)) return;
    if (s.phase === 'bidding') return bidsClosed(s);
    const seat = s.turn, name = seat == null ? null : s.names[seat];
    if (s.next && !s.next.lead) return missCard(s, false);
    s.missed = { seat, card: null, lead: true };
    log(s, `${name} Missed Their Lead: It Passes to the Left`);
    s.turn = null; s.next = null;
    setLeader(s, (seat + 1) % s.n);
  }
  // The card wanted in the rummy is not played: its time ran out, or everyone passed on it. It stays
  // where it is, and the run stops. (Jumping in, nobody is told who held it.)
  function missCard(s, passed) {
    const seat = s.turn, card = s.next.card;
    s.missed = passed ? { seat, card, lead: false, passed: true } : { seat, card, lead: false };
    log(s, passed ? `Everyone Passed on the ${C.label(card)}: The Run Stops`
      : jumpIn(s) ? `Nobody Played the ${C.label(card)} in Time: The Run Stops` : `${s.names[seat]} Missed the ${C.label(card)}: The Run Stops`);
    s.turn = null; s.next = null; s.stopped = true; s.auto = 1600;
  }
  function pending(s) {
    if (s.phase === 'bidding') return openBidders(s);
    // Jumping in, anyone who has not passed may answer: its holder by playing it, anyone by passing.
    if (jumping(s)) return s.names.map((_, i) => i).filter((i) => !(s.passes || []).includes(i));
    if (s.phase === 'corner') { const done = cornerAnswered(s); return s.names.map((_, i) => i).filter((i) => !done[i]); }
    return s.turn != null && ['corner', 'swap', 'auction', 'bet', 'rummy'].includes(s.phase) ? [s.turn] : [];
  }

  // ---------- the computer ----------

  // The cards that pay a stake on their own (on Tripoley's board the A♥, K♥, Q♥, J♥ and 10♥).
  const paying = (s) => stakesOf(s).filter((st) => st.cards && st.cards.length === 1).map((st) => st.cards[0]);
  // Roughly what a hand is worth on the layout: the stakes it would take, and a share of the Pot for a good poker hand.
  function handWorth(s, hand) {
    let v = 0;
    for (const st of stakesOf(s)) if (st.cards && st.cards.every((c) => hand.includes(c))) v += s.layout[st.id];
    if (C.SUITS.some((su) => runOf(s, su).every((c) => hand.includes(c)))) v += s.layout.run;
    const cat = bestFive(hand).sc[0];
    return v + (cat >= 5 ? s.layout.pot * 0.6 : cat >= 3 ? s.layout.pot * 0.25 : 0);
  }
  // What an unseen hand is worth on average: each paying card is in it about one time in n + 1, a pair of them more rarely.
  const spareWorth = (s) => stakesOf(s).filter((st) => st.cards).reduce((t, st) => t + s.layout[st.id] / (st.cards.length > 1 ? s.n + 1 : 1), 0) / (s.n + 1) + s.layout.pot * 0.15;
  const weakHand = (s, hand) => !hand.some((c) => paying(s).includes(c)) && bestFive(hand).sc[0] < 5;
  // The most this player would pay for the spare: what it looks worth over this hand, kept to a
  // margin so that buying it pays.
  const spareOffer = (s, seat) => Math.min(s.chips[seat], Math.floor((spareWorth(s) - handWorth(s, s.hands[seat])) * 0.6));
  function bot(s, seat) {
    if (s.phase === 'bidding') {
      // In the open, asked once for each fresh window: no move (null) is letting it go for now.
      // Now and then it sits a window out, and now and then it jumps by more than one chip. One
      // that will not go higher (outbid, or never wanting the spare) folds at once, so nobody waits on it.
      const sale = s.sale, most = spareOffer(s, seat);
      if (seat === s.dealer || seat === sale.bidder || folded(s).includes(seat)) return null;
      if (most <= sale.high) return { type: 'fold' };
      if (Math.random() < 0.2) return null;
      const jump = most > sale.high + 2 && Math.random() < 0.35 ? 1 + Math.floor(Math.random() * Math.min(3, most - sale.high - 1)) : 0;
      return { type: 'bid', amount: sale.high + 1 + jump };
    }
    if (s.phase === 'auction') {
      // Bid while the spare looks worth more than this hand, by enough to pay for it.
      const most = spareOffer(s, seat);
      return most > s.sale.high ? { type: 'bid', amount: s.sale.high + 1 + (Math.random() < 0.3 && most > s.sale.high + 2 ? 1 : 0) } : { type: 'pass' };
    }
    if (s.phase === 'corner') {
      // Blind, so there is nothing to judge but the chips already waiting on a corner.
      const top = Math.max(...C.SUITS.map((su) => s.corners[su]));
      const rich = C.SUITS.filter((su) => s.corners[su] === top);
      const suit = Math.random() < (top >= 3 ? 0.85 : 0.55) ? rich[Math.floor(Math.random() * rich.length)] : null;
      // Any amount: a few chips, a little more on a corner already rich; never much of its stack.
      const amount = !suit || !cornerAny(s) ? 1 : Math.max(1, Math.min(cornerMax(s, seat), Math.floor(s.chips[seat] / 20), 1 + Math.floor(Math.random() * (top >= 5 ? 5 : 3))));
      return suit ? { type: 'corner', suit, amount } : { type: 'corner', suit: null };
    }
    if (s.phase === 'swap') {
      // A hand with a paying heart or a made poker hand is worth keeping; a dull one is worth the gamble.
      // A dealer with a good hand would rather sell the spare, where the table allows it.
      const hand = s.hands[seat], weak = weakHand(s, hand);
      if (weak && Math.random() < 0.8) return { type: 'swap', take: true };
      if (s.opts.spare === 'auction' && !s.sale && Math.random() < 0.75) return { type: 'sell' };
      return { type: 'swap', take: false };
    }
    if (s.phase === 'bet') {
      const L = betLimits(s, seat), cat = bestOf(s, seat).sc[0], r = Math.random();
      const pot = s.layout.pot + s.bet.total;
      // To a limit: the stronger the hand, the more it bets; with no limit, measured against the Pot.
      const share = cat >= 6 ? 1 : cat === 5 ? 0.6 : 0.3;
      const raise = { type: 'raise', amount: L.fixed ? L.unit : Math.min(L.max, Math.max(1, Math.round((s.opts.betting === 'nolimit' ? pot : L.max) * share))) };
      if (L.canCheck) return cat >= 6 || (cat === 5 && r < 0.7) || (cat === 4 && r < 0.3) ? (L.canRaise ? raise : { type: 'check' }) : { type: 'check' };
      if (cat >= 6 && L.canRaise && r < 0.8) return raise;
      if (cat >= 5 || (cat === 4 && r < 0.75) || (cat >= 2 && pot >= L.toCall * 8 && r < 0.6)) return { type: 'call' };
      return { type: 'fold' };
    }
    // Jumping in, a card it does not hold: it passes.
    if (jumping(s) && seat !== s.turn) return { type: 'pass' };
    // The card that must come next, played by hand, with any that follow on from it.
    if (s.next && s.next.seat === seat) return { type: 'play', cards: chain(s.hands[seat], s.next.card) };
    // Leading: start the suit this hand can run furthest in, so more cards go at once, and where the
    // hearts stakes are paid in the rummy, one that runs into a paying heart of its own.
    // Where any card may lead, a lower start plays more of the suit, so a higher one counts for less.
    // A corner bet on: a run that ends on its own Ace takes the corner.
    const hand = s.hands[seat], leads = leadsFor(s, seat), c = s.corner;
    const myCorner = c && c.won && c.bets[seat] && !c.won[c.bets[seat]] ? c.bets[seat] : null;
    const reach = (card) => {
      let k = 1, r = C.RANKS.indexOf(card[0]), paid = 0;
      while (r + k < C.RANKS.length && hand.includes(C.RANKS[r + k] + card[1])) {
        if (inRummy(s) && s.layout[C.RANKS[r + k] + card[1]]) paid += s.layout[C.RANKS[r + k] + card[1]];
        k++;
      }
      if (inRummy(s) && s.layout[card]) paid += s.layout[card];
      if (card[1] === myCorner && hand.includes('A' + card[1]) && r + k === C.RANKS.length) paid += s.corners[myCorner];
      const below = hand.filter((x) => x[1] === card[1] && C.rv(x) < C.rv(card)).length;
      return k + hand.filter((x) => x[1] === card[1]).length / 20 + paid / 4 - below * 0.6;
    };
    const best = leads.reduce((a, b) => (reach(b) > reach(a) ? b : a));
    return byHand(s) ? { type: 'lead', cards: chain(hand, best) } : { type: 'lead', card: best };
  }

  // The move made for a player whose time has run out: never puts their chips in.
  function idleMove(s, seat) {
    if (s.phase === 'corner') return { type: 'corner', suit: null };
    if (s.phase === 'swap') return { type: 'swap', take: false };
    if (s.phase === 'auction') return { type: 'pass' };
    if (s.phase === 'bidding') return null; // (no clock runs in the open bidding: letting it go is no move)
    if (s.phase === 'bet') return betLimits(s, seat).canCheck ? { type: 'check' } : { type: 'fold' };
    return bot(s, seat);
  }

  // A move in a few words, for telling a returning player what was played in their name.
  function say(s, seat, a) {
    if (a.type === 'corner') {
      const k = a.amount == null ? 1 : Number(a.amount);
      return a.suit ? `Put ${k === 1 ? 'a Chip' : chipsText(k)} on the ${C.label('A' + a.suit)} Corner` : 'Made No Corner Bet';
    }
    if (a.type === 'swap') return a.take ? 'Swapped for the Spare Hand' : 'Kept the Hand Dealt';
    if (a.type === 'sell') return 'Put the Spare Hand Up for Sale';
    if (a.type === 'bid') return `Bid ${a.amount} for the Spare Hand`;
    if (a.type === 'pass') return 'Passed';
    if (a.type === 'fold' && s.phase === 'bidding') return 'Folded on the Spare Hand';
    if (a.type === 'lead' || a.type === 'play') return (s.next && !s.next.lead ? 'Played ' : 'Led ') + (Array.isArray(a.cards) ? a.cards : [a.card]).map(C.label).join(' ');
    if (s.phase !== 'bet') return null;
    const L = betLimits(s, seat);
    if (a.type === 'fold') return 'Folded';
    if (a.type === 'check' || (a.type === 'call' && L.canCheck)) return 'Checked';
    if (a.type === 'call') return `Called ${L.toCall}`;
    return a.type === 'raise' ? (L.isBet ? 'Bet ' : 'Raised to ') + (L.fixed ? L.raiseTo : L.current + Number(a.amount)) : null;
  }
  const handName = (s) => 'Deal ' + s.dealNo;
  // How long the computer takes over a bid in the open bidding, so a person can follow it and get a word in.
  // And jumping in, how long it takes to pass on a card it does not hold: quickly, as a person would.
  const botWait = (s, seat) => (s.phase === 'bidding' ? 900 + Math.random() * 2600 : jumping(s) && seat !== s.turn ? 250 + Math.random() * 450 : null);

  // ---------- what a seat may see ----------

  function view(s, seat) {
    const mine = seat >= 0 && seat < s.n;
    const hand = mine ? s.hands[seat] : [];
    const betting = s.phase === 'bet';
    const best = mine && (betting || s.phase === 'showdown') && hand.length ? bestOf(s, seat) : null;
    return {
      game: 'tripoley', phase: s.phase, opts: s.opts, n: s.n, dealNo: s.dealNo, deals: s.opts.deals,
      // (Jumping in, nobody but its holder is told whose card is wanted: only which card it is.)
      dealer: s.dealer, turn: jumping(s) && seat !== s.turn ? null : s.turn, open: jumping(s), wanted: jumping(s) ? s.next.card : null, chips: s.chips, dealFrom: s.dealFrom || null, layout: s.layout,
      hand, counts: s.hands.map((h) => h.length), spare: s.spare.length, swapped: s.swapped,
      sale: s.sale, mayBid: mine && ((s.phase === 'auction' && s.turn === seat) || (s.phase === 'bidding' && openBidders(s).includes(seat))) ? { min: s.sale.high + 1, max: s.chips[seat] } : null,
      maySell: mine && s.phase === 'swap' && s.turn === seat && s.opts.spare === 'auction' && !s.sale,
      claims: s.claims,
      corners: s.opts.corners ? s.corners : null, corner: s.corner || null,
      mayCorner: mine && s.phase === 'corner' && !cornerAnswered(s)[seat] && s.chips[seat] >= 1 ? { min: 1, max: cornerMax(s, seat) } : null,
      bet: s.bet ? { current: s.bet.current, paid: s.bet.paid, live: s.bet.live, total: s.bet.total, sitOut: s.bet.sitOut || null } : null,
      actions: mine && betting && s.turn === seat ? betLimits(s, seat) : null,
      myBest: best && s.opts.tellHand !== false ? { cards: best.cards, text: best.text } : null,
      poker: s.poker,
      pile: s.pile, lastSuit: s.lastSuit, notSuit: otherSuit(s) ? s.lastSuit : null,
      // The Other Colour: the colour the next lead must be ('red' or 'black'), once a suit has been played.
      leadColour: otherColour(s) && s.lastSuit ? (red(s.lastSuit) ? 'black' : 'red') : null,
      // Running out of chips: who is out of the game, and (buying back in) how often each has bought back in.
      out: s.out || null, rebuys: buying(s) && s.rebuys ? s.rebuys : null, stopped: s.stopped, stopWhy: s.stopped ? s.stopWhy || null : null,
      // A player's turn in the rummy: the cards they may lead, or the one card they must play next.
      leads: mine && s.phase === 'rummy' && s.turn === seat ? (s.next ? [s.next.card] : leadsFor(s, seat)) : null,
      // A chance missed in the rummy, played by hand, until the next card is played. Jumping in, only
      // the player who missed it is told it was theirs.
      missed: s.missed ? (jumpIn(s) && !s.missed.lead && s.missed.seat !== seat ? Object.assign({}, s.missed, { seat: null }) : s.missed) : null,
      leading: s.phase === 'rummy' && s.turn != null && (!s.next || !!s.next.lead),
      // Jumping in: whether this player may pass on the card wanted, or has.
      mayPass: mine && jumping(s) && seat !== s.turn && !(s.passes || []).includes(seat),
      passed: mine && jumping(s) && (s.passes || []).includes(seat),
      stopCard: s.stopped ? s.stopCard || null : null,
      mustPlay: mine && s.phase === 'rummy' && s.turn === seat && s.next && !s.next.lead ? s.next.card : null,
      result: s.result, winners: s.winners, log: s.log,
      // The layout's stakes in order (Tripoley's board or Rummoli's), with their cards and names.
      stakes: stakesOf(s).map((st) => ({ id: st.id, cards: st.cards || null, name: stakeName(s, st) })),
    };
  }

  return {
    id: 'tripoley', name: 'Tripoley', minPlayers: 3, maxPlayers: 7, defaults, normalise, STAKES, LAYOUTS,

    seats, create, act, mayAlso, advance, next, pending, view, bot, idleMove, say, handName, timed, timeUp, open, botWait, PLAY_MS, BID_MS,
    bestFive, leadsFor, score,
  };
});
