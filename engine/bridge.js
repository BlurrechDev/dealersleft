// Bridge, in two styles (contract for four players, Singapore for four or three):
//   contract  – partnership contract bridge (South/North v West/East), auction with doubles, a dummy,
//               and four ways of scoring (opts.scoring):
//                 chicago   – duplicate scoring, every deal on its own, vulnerability going round in
//                             fours (the first scoring there was, so the value keeps its old name);
//                 duplicate – duplicate scoring with dealer and vulnerability by board number, 1 to 16;
//                 four      – Chicago proper, four-deal bridge: part scores carry towards game within
//                             each set of four deals, 300 or 500 for a game, 100 for a part score
//                             on the fourth deal, honours;
//                 rubber    – games of 100 below the line, honours and a bonus for the side that
//                             wins two games first.
//   singapore – floating bridge: no fixed partners, the winning bidder calls a card and whoever holds
//               it is the secret partner; no dummy, trumps cannot be led until broken.
//               With three players a fourth hand is dealt face down and left out of play: the card
//               called may be lying in it, and then the bidder turns out to be alone. Before the
//               bidding each player in turn may swap their whole hand, unseen, for the face-down
//               one; only one swap is allowed in a deal.
//               Two settings: the bidder may call a card of their own and play alone (secretly,
//               until it is played); and trumps may be led at any time instead of once broken.
//   minibridge – contract bridge with no auction (opts.style 'mini' and opts.mini; s.style 'contract'):
//               everyone's high-card points are announced, the side with more declares (the
//               partner with more points, or on a tie the first to announce, from the dealer
//               round), dummy goes face up at once, and declarer chooses the contract having seen
//               it. 20 points each: dealt again. Scored deal by deal, nobody vulnerable.
// Seats run clockwise: 0 South, 1 West, 2 North, 3 East.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).bridge = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const { rv } = C;
  const STRAINS = ['C', 'D', 'H', 'S', 'N'];
  const SUITS = ['S', 'H', 'D', 'C'];
  const COMPASS = ['South', 'West', 'North', 'East'];
  const defaults = { style: 'contract', deals: 8, players: 4, wash: false, scoring: 'chicago', rubbers: 1, honours: true, self: false, trumps: 'broken', finish: 'known', autoLast: true };
  const SCORINGS = ['chicago', 'duplicate', 'four', 'rubber'];
  // Duplicate boards, as printed on every board and repeating after sixteen: who deals (North,
  // East, South, West in turn) and who is vulnerable (None, N-S, E-W or Both).
  const BOARD_DEALER = [2, 3, 0, 1];
  const BOARD_VUL = ['', 'NS', 'EW', 'B', 'NS', 'EW', 'B', '', 'EW', 'B', '', 'NS', 'B', '', 'NS', 'EW'];
  const boardVul = (board) => { const x = BOARD_VUL[(board - 1) % 16]; return [x === 'NS' || x === 'B', x === 'EW' || x === 'B']; };
  const HISTORY = 64; // deals kept on the score sheet

  function normalise(opts) {
    const o = Object.assign({}, defaults, opts);
    const mini = o.style === 'mini' || (o.style === 'contract' && o.mini === true);
    // Minibridge keeps its own name among the settings, so that the table's rules show it, but
    // plays as contract bridge (s.style).
    o.style = o.style === 'singapore' ? 'singapore' : mini ? 'mini' : 'contract';
    o.mini = mini; // Minibridge: no auction (see the top of this file)
    o.self = o.style === 'singapore' && o.self === true; // Singapore: the bidder may call their own card, and play alone
    o.trumps = o.style === 'singapore' && o.trumps === 'any' ? 'any' : 'broken'; // Singapore: trumps led once broken, or at any time
    // Singapore: a hand stops early once everyone can see how it must end (while the partner is secret,
    // however that turns out), or the moment it is settled, though that gives the partner away.
    o.finish = o.style === 'singapore' && o.finish === 'settled' ? 'settled' : 'known';
    o.players = o.style === 'singapore' && Number(o.players) === 3 ? 3 : 4; // contract bridge needs four
    o.wash = o.style === 'singapore' && o.wash === true; // deal again when a hand is worth under four points
    o.deals = Math.max(0, Math.floor(o.deals) || 0);
    o.scoring = o.style === 'contract' && SCORINGS.includes(o.scoring) ? o.scoring : 'chicago'; // (Minibridge: deal by deal)
    o.honours = o.honours !== false; // rubber and Chicago only: duplicate never counts them
    o.autoLast = o.autoLast !== false; // the last card of a hand played for whoever holds it, dummy's too (see forced)
    o.rubbers = [0, 1, 2, 3].includes(Number(o.rubbers)) ? Number(o.rubbers) : defaults.rubbers; // 0: endless
    return o;
  }

  const isBid = (call) => /^[1-7][CDHSN]$/.test(call);
  const bidRank = (call) => (Number(call[0]) - 1) * 5 + STRAINS.indexOf(call[1]);
  const callText = (call) => (call === 'P' ? 'Pass' : call === 'X' ? 'Double' : call === 'XX' ? 'Redouble' : call[0] + C.SYM[call[1]]);
  // (Kept to 160 lines, the last 80 sent: every call of the bidding is in the log, a dozen or more a deal.)
  function log(s, text) { s.log.push(text); if (s.log.length > 160) s.log.shift(); }

  const HCP = { A: 4, K: 3, Q: 2, J: 1 };
  const hcp = (hand) => hand.reduce((t, c) => t + (HCP[c[0]] || 0), 0);
  const lens = (hand) => { const l = { S: 0, H: 0, D: 0, C: 0 }; for (const c of hand) l[c[1]]++; return l; };
  const lengthPts = (l) => SUITS.reduce((t, x) => t + Math.max(0, l[x] - 4), 0);
  const washPoints = (hand) => hcp(hand) + lengthPts(lens(hand));
  const weak = (hand) => washPoints(hand) < 4;
  const balanced = (l) => { const v = SUITS.map((x) => l[x]); return Math.min(...v) >= 2 && v.filter((x) => x === 2).length <= 1 && Math.max(...v) <= 5; };

  // ---------- deal and auction ----------

  function create(opts, names, rng) {
    opts = normalise(opts);
    rng = rng || Math.random;
    const n = opts.players;
    const s = {
      game: 'bridge', style: opts.style === 'singapore' ? 'singapore' : 'contract', opts, names, n, rng, log: [],
      dealer: Math.floor(rng() * n), dealNo: 0,
      scores: opts.style === 'singapore' ? new Array(n).fill(0) : [0, 0],
    };
    if (opts.scoring === 'rubber') s.rubber = newRubber(1);
    if (opts.scoring === 'four') s.chicago = newChicago(1);
    s.history = []; // every deal scored, for the score sheet (a game saved before it was kept has none)
    deal(s);
    return s;
  }

  function deal(s) {
    s.dealNo++;
    // Duplicate by board: the board's number says who deals, whatever the deal before.
    s.board = s.opts.scoring === 'duplicate' ? (s.dealNo - 1) % 16 + 1 : null;
    if (s.board) s.dealer = BOARD_DEALER[(s.board - 1) % 4];
    for (;;) {
      const deck = C.shuffle(C.deck(), s.rng);
      s.total = 13; // tricks in the deal
      s.hands = Array.from({ length: s.n }, (_, i) => C.sortHand(deck.slice(i * 13, (i + 1) * 13)));
      // Three-handed: the fourth hand stays face down, unseen and unplayed, until the deal is over.
      s.spare = s.n === 3 ? C.sortHand(deck.slice(39)) : null;
      // The Singapore "wash", where the table has chosen it: a hand worth under four points is thrown
      // in and redealt. Three-handed that waits until everyone has had the chance to swap.
      if (!s.opts.wash || s.spare || s.hands.every((h) => !weak(h))) break;
    }
    s.auction = []; s.phase = 'auction'; s.turn = s.dealer;
    // Three-handed: each player in turn, in the order they will bid, may take the face-down hand.
    s.swapped = null;
    s.offers = s.spare ? Array.from({ length: s.n }, (_, k) => (s.dealer + k) % s.n) : [];
    s.contract = null; s.declarer = null; s.dummy = null; s.dummyShown = false; s.trump = null;
    s.trick = []; s.trickWinner = null; s.lastTrick = null; s.trickList = []; s.leader = null;
    s.tricks = new Array(s.n).fill(0); s.played = []; s.trumpBroken = false;
    s.partnerCard = null; s.partner = null; s.partnerRevealed = false; s.calling = false; s.swapShow = false; s.selfCall = false;
    s.points = null;
    s.result = null; s.auto = 0; s.claim = null;
    s.dealt = s.hands.map((h) => h.slice()); // for honours, counted as the cards were dealt
    // Chicago, and duplicate going round in fours: nobody vulnerable, then the dealer's side twice,
    // then everybody. Duplicate by board: as the board says. Rubber: a side that has won a game is vulnerable.
    const k = (s.dealNo - 1) % 4, side = s.dealer % 2;
    s.vul = s.rubber ? s.rubber.games.map((g) => g > 0)
      : s.board ? boardVul(s.board)
      : s.opts.mini ? [false, false]
      : s.style === 'contract' ? [k === 3 || ((k === 1 || k === 2) && side === 0), k === 3 || ((k === 1 || k === 2) && side === 1)]
      : [false, false];
    log(s, `${s.board ? 'Board ' + s.board : 'Deal ' + s.dealNo}: ${s.names[s.dealer]} Deals`);
    if (s.offers.length) { s.phase = 'swap'; s.turn = s.offers.shift(); }
    if (s.opts.mini) miniDeclarer(s);
  }

  // Minibridge: no auction. Everyone's high-card points are announced, from the dealer round; the
  // side with more declares, and of the two the one with more points (level: the first to say).
  // Dummy goes face up at once and declarer chooses the contract with it in view. 20 each: dealt again.
  function miniDeclarer(s) {
    const pts = s.hands.map(hcp), side = [pts[0] + pts[2], pts[1] + pts[3]];
    s.points = pts;
    const said = (i) => (i - s.dealer + 4) % 4;
    log(s, 'Points: ' + [0, 1, 2, 3].map((k) => (s.dealer + k) % 4).map((i) => `${s.names[i]} ${pts[i]}`).join(', '));
    if (side[0] === side[1]) { log(s, '20 Points Each: Dealing Again'); s.dealNo--; return deal(s); }
    const t = side[0] > side[1] ? 0 : 1, a = t, b = t + 2;
    const decl = pts[a] > pts[b] ? a : pts[b] > pts[a] ? b : said(a) < said(b) ? a : b;
    s.declarer = decl; s.dummy = (decl + 2) % 4; s.dummyShown = true;
    s.phase = 'contract'; s.turn = decl;
    log(s, `${s.names[decl]} Declares (${side[t]} Points to ${side[1 - t]}), ${s.names[s.dummy]} Is Dummy`);
  }
  // The contracts declarer may choose: a part score at the one level, game (3NT, 4♥ or 4♠, 5♣ or
  // 5♦), or a slam, in any strain.
  const GAME = { N: 3, S: 4, H: 4, D: 5, C: 5 };

  function lastBid(s) {
    for (let i = s.auction.length - 1; i >= 0; i--) if (isBid(s.auction[i].call)) return s.auction[i];
    return null;
  }
  function lastNonPass(s) {
    for (let i = s.auction.length - 1; i >= 0; i--) if (s.auction[i].call !== 'P') return s.auction[i];
    return null;
  }

  function legalCalls(s) {
    const out = ['P'];
    const lb = lastBid(s);
    for (let r = lb ? bidRank(lb.call) + 1 : 0; r < 35; r++) out.push((Math.floor(r / 5) + 1) + STRAINS[r % 5]);
    if (s.style === 'contract') {
      const lnp = lastNonPass(s);
      if (lnp && lnp.seat % 2 !== s.turn % 2) {
        if (isBid(lnp.call)) out.push('X');
        else if (lnp.call === 'X') out.push('XX');
      }
    }
    return out;
  }

  function legalPlays(s) {
    const hand = s.hands[s.turn];
    if (s.trick.length) {
      const follow = hand.filter((c) => c[1] === s.trick[0].card[1]);
      return follow.length ? follow : hand.slice();
    }
    if (s.style === 'singapore' && s.trump && !s.trumpBroken && s.opts.trumps !== 'any') {
      const other = hand.filter((c) => c[1] !== s.trump);
      if (other.length) return other;
    }
    return hand.slice();
  }

  // The player who must act now. In contract bridge the declarer plays dummy's cards.
  function actor(s) {
    if (s.turn == null) return null;
    if (s.phase === 'play' && s.dummy != null && s.turn === s.dummy) return s.declarer;
    return s.turn;
  }

  function contractText(s) {
    const c = s.contract;
    return c.level + C.SYM[c.strain] + (c.doubled === 2 ? ' Redoubled' : c.doubled === 1 ? ' Doubled' : '');
  }
  // The contract as declarer's: "Bertie's 3♦ Doubled". (Put "3♦ Doubled by Bertie", it read as if
  // Bertie had doubled.)
  const declared = (s) => `${s.names[s.declarer]}’s ${contractText(s)}`;

  function act(s, seat, a) {
    const name = s.names[seat];
    if (a.type === 'call') {
      if (s.phase !== 'auction' || s.turn !== seat) throw new Error('It Is Not Your Turn to Call');
      if (!legalCalls(s).includes(a.call)) throw new Error('That Call Is Not Allowed');
      s.auction.push({ seat, call: a.call });
      // Every call is in the log ("Bertie Bids 1♠", "Clara Passes"), for reading afterwards: the bidding
      // as a table is in the menu too. (Heard as it is made, from the table itself, not from the log.)
      log(s, `${name} ${a.call === 'P' ? 'Passes' : a.call === 'X' ? 'Doubles' : a.call === 'XX' ? 'Redoubles' : `Bids ${a.call[0]}${C.SYM[a.call[1]]}`}`);
      const lb = lastBid(s);
      let passes = 0;
      for (let i = s.auction.length - 1; i >= 0 && s.auction[i].call === 'P'; i--) passes++;
      if (!lb && passes === s.n) {
        if (s.style === 'singapore') {
          log(s, 'Everyone Passed: Dealing Again');
          s.dealNo--; deal(s);
        } else if (s.chicago) { // Chicago: a deal passed out does not count, and the same player deals again
          log(s, 'Passed Out: The Same Dealer Deals Again');
          s.dealNo--; deal(s);
        } else {
          log(s, 'Passed Out');
          s.result = { passedOut: true, text: 'Passed Out: No Score' };
          // (Its place in the rubber, so the score sheet keeps it with the rest of that rubber.)
          const R = s.rubber;
          remember(s, { score: [0, 0], rubberNo: R ? R.no : null, gameNo: R ? R.games[0] + R.games[1] + 1 : null });
          endDeal(s);
        }
      } else if (lb && passes === s.n - 1) {
        finalize(s, lb);
      } else {
        s.turn = (seat + 1) % s.n;
      }
      return;
    }
    if (a.type === 'swap') {
      if (s.phase !== 'swap' || s.turn !== seat) throw new Error('There Is No Hand for You to Swap');
      if (a.take) { // the old hand becomes the face-down one, and nobody else may swap
        const old = s.hands[seat];
        s.hands[seat] = s.spare; s.spare = old; s.swapped = seat; s.offers = [];
        if (s.dealt) s.dealt[seat] = s.hands[seat].slice(); // (the hand they play, shown with the others once the deal is over)
        log(s, `${name} Swaps Hands With the Face-Down Hand`);
      }
      if (s.offers.length) s.turn = s.offers.shift();
      else if (s.opts.wash && s.hands.some(weak)) { // the wash, once the swapping is done
        log(s, 'A Hand Worth Under Four Points: Dealing Again');
        s.dealNo--; deal(s);
      } else { s.phase = 'auction'; s.turn = s.dealer; }
      // A swap, or nobody swapping, is shown to the table for a moment before the bidding starts.
      if (s.phase === 'auction') { s.turn = null; s.swapShow = true; s.auto = 2600; }
      return;
    }
    if (a.type === 'partner') {
      if (s.phase !== 'partner' || s.declarer !== seat) throw new Error('Only the Declarer Calls a Partner');
      // Where the table allows it, the bidder may call a card of their own: they play alone, though
      // nobody else knows until they play it.
      if (!C.deck().includes(a.card) || (s.hands[seat].includes(a.card) && s.opts.self !== true)) throw new Error('Call a Card You Do Not Hold');
      s.partnerCard = a.card;
      const holder = s.hands.findIndex((h) => h.includes(a.card));
      s.selfCall = holder === seat;
      s.partner = holder < 0 || holder === seat ? null : holder; // nobody: the card is in the face-down hand, or the bidder's own
      // The player on declarer's left leads, except in no-trumps where declarer leads: once the
      // table has had a moment to see which card was called (the whole deal turns on it).
      s.leader = s.contract.strain === 'N' ? seat : (seat + 1) % s.n;
      s.turn = null; s.calling = true; s.auto = 3500;
      s.phase = 'play';
      log(s, `${name} Calls the ${C.label(a.card)} as Partner`);
      return;
    }
    if (a.type === 'play') {
      if (s.phase !== 'play' || s.turn == null || actor(s) !== seat) throw new Error('It Is Not Your Turn');
      if (!legalPlays(s).includes(a.card)) throw new Error('You Cannot Play That Card');
      const who = s.turn;
      s.hands[who].splice(s.hands[who].indexOf(a.card), 1);
      s.trick.push({ seat: who, card: a.card });
      s.played.push(a.card);
      if (s.dummy != null) s.dummyShown = true; // dummy goes down after the opening lead
      if (s.trump && a.card[1] === s.trump) s.trumpBroken = true;
      if (a.card === s.partnerCard) { s.partnerRevealed = true; log(s, s.selfCall ? `${s.names[who]} Called Their Own Card: They Play Alone` : `${s.names[who]} Is ${s.names[s.declarer]}’s Partner`); }
      if (s.trick.length === s.n) {
        s.trickWinner = C.trickWinner(s.trick, s.trump).seat;
        s.turn = null; s.auto = 1300;
      } else {
        s.turn = (who + 1) % s.n;
      }
      return;
    }
    if (a.type === 'contract') {
      // Minibridge: declarer, having seen dummy, names the contract.
      if (s.phase !== 'contract' || s.declarer !== seat) throw new Error('Only the Declarer Chooses the Contract');
      if (!isBid(String(a.call))) throw new Error('Choose a Contract');
      const level = Number(a.call[0]), strain = a.call[1];
      s.contract = { level, strain, doubled: 0 };
      s.trump = strain === 'N' ? null : strain;
      s.leader = s.turn = (s.declarer + 1) % 4;
      s.phase = 'play';
      log(s, `Contract: ${declared(s)}`);
      return;
    }
    if (a.type === 'claim') {
      // Every trick left, at once: only offered when it cannot fail. The hand on lead goes face up
      // (declarer claims with dummy's cards when dummy is on lead).
      if (!mayClaim(s, seat)) throw new Error('You Cannot Claim the Rest Yet');
      const who = s.turn, left = s.hands[who].length;
      s.claim = { seat: who, by: seat, hand: s.hands[who].slice(), tricks: left };
      for (let i = 0; i < s.n; i++) { s.played.push(...s.hands[i]); s.hands[i] = []; }
      s.tricks[who] += left; s.turn = null;
      log(s, `${s.names[seat]} Claims the Last ${left} Tricks` + (who !== seat ? ' With Dummy\u2019s Cards' : ''));
      if (s.style === 'contract') return scoreContract(s);
      const got = s.tricks[s.declarer] + (s.partner == null ? 0 : s.tricks[s.partner]);
      return scoreSingapore(s, got >= 6 + s.contract.level);
    }
    throw new Error('Unknown Move');
  }

  // A claim is offered on the claimer's lead, with at least two tricks left, when the cards on lead
  // must take every one of them.
  function mayClaim(s, seat) {
    if (s.phase !== 'play' || s.turn == null || actor(s) !== seat || s.trick.length || s.calling || s.trickWinner != null) return false;
    const hand = s.hands[s.turn];
    if (hand.length < 2) return false;
    return C.winsAll(hand, s.played, s.trump, !(s.style === 'singapore' && !s.trumpBroken && s.opts.trumps !== 'any'));
  }

  function finalize(s, lb) {
    const level = Number(lb.call[0]), strain = lb.call[1];
    let doubled = 0;
    for (const a of s.auction.slice(s.auction.indexOf(lb) + 1)) { if (a.call === 'X') doubled = 1; if (a.call === 'XX') doubled = 2; }
    s.contract = { level, strain, doubled };
    s.trump = strain === 'N' ? null : strain;
    if (s.style === 'contract') {
      // Declarer is whoever on the winning side first named the strain.
      s.declarer = s.auction.find((a) => isBid(a.call) && a.call[1] === strain && a.seat % 2 === lb.seat % 2).seat;
      s.dummy = (s.declarer + 2) % 4;
      s.leader = s.turn = (s.declarer + 1) % 4;
      s.phase = 'play';
    } else {
      s.declarer = lb.seat;
      s.turn = s.declarer;
      s.phase = 'partner';
    }
    log(s, `Contract: ${declared(s)}`);
  }

  // Timed step after a trick is complete.
  function advance(s) {
    s.auto = 0;
    if (s.calling) { s.calling = false; s.turn = s.leader; return; } // the called card has been shown: the lead
    if (s.swapShow) { s.swapShow = false; s.turn = s.dealer; return; } // the swap has been shown: the bidding
    const w = s.trickWinner;
    s.tricks[w]++;
    s.lastTrick = { cards: s.trick, winner: w };
    s.trickList = (s.trickList || []).concat([s.lastTrick]); // every trick of the hand, for the menu's Tricks Played
    s.trick = []; s.trickWinner = null;
    const need = 6 + s.contract.level;
    if (s.style === 'contract') {
      if (s.hands.every((h) => !h.length)) return scoreContract(s);
    } else {
      const got = s.tricks[s.declarer] + (s.partner == null ? 0 : s.tricks[s.partner]);
      const played = s.tricks.reduce((a, b) => a + b, 0), against = played - got;
      if (s.hands.every((h) => !h.length)) return scoreSingapore(s, got >= need);
      // While nobody has seen who the partner is, the hand is not stopped on the strength of it: that
      // would say who. It stops only where it is over whoever the partner turns out to be: the bidder
      // has the tricks alone, or the others have theirs even without their best player. (A table can
      // choose to stop the moment it is settled; so does a game from before the rule, which has no
      // `finish`.)
      if (s.opts.finish === 'known' && !s.partnerRevealed) {
        const mine = s.tricks[s.declarer], best = Math.max(...s.tricks.filter((_, i) => i !== s.declarer));
        if (mine >= need) return scoreSingapore(s, true);
        if (played - mine - best > s.total - need) return scoreSingapore(s, false);
      } else {
        if (got >= need) return scoreSingapore(s, true);
        if (against > s.total - need) return scoreSingapore(s, false);
      }
    }
    s.leader = s.turn = w;
  }

  // Undertricks, to the defenders: 50 or 100 a trick undoubled (not vulnerable or vulnerable).
  // Doubled, not vulnerable: 100 for the first, 200 for the second and third, 300 for each after
  // (the fourth-and-later rule of 1987); vulnerable: 200 for the first, 300 for each after.
  // Redoubled is twice doubled.
  function undertricks(down, doubled, vul) {
    if (!doubled) return down * (vul ? 100 : 50);
    let pen = 0;
    for (let i = 1; i <= down; i++) pen += vul ? (i === 1 ? 200 : 300) : (i === 1 ? 100 : i <= 3 ? 200 : 300);
    return pen * doubled;
  }

  // A contract's score piece by piece, the same in every method: the trick score (20 a trick in
  // clubs and diamonds, 30 in hearts and spades, 40 then 30 in no-trumps; doubled twice over,
  // redoubled four times), overtricks (at the trick's value, or 100 or 200 each doubled and twice
  // that redoubled), 50 for making a doubled contract or 100 redoubled, the slam bonus, or the
  // undertricks. Game and part-score bonuses are left to each method.
  function scoreParts(level, strain, doubled, vul, tricks) {
    const diff = tricks - (6 + level);
    if (diff < 0) return { made: false, diff, trick: 0, over: 0, insult: 0, slam: 0, under: undertricks(-diff, doubled, vul) };
    const per = strain === 'C' || strain === 'D' ? 20 : 30;
    return {
      made: true, diff, under: 0,
      trick: (per * level + (strain === 'N' ? 10 : 0)) * [1, 2, 4][doubled],
      over: diff * (doubled ? (vul ? 200 : 100) * doubled : per),
      insult: 50 * doubled,
      slam: level === 7 ? (vul ? 1500 : 1000) : level === 6 ? (vul ? 750 : 500) : 0,
    };
  }

  // Duplicate score for the declaring side (negative when the contract fails): a trick score of
  // 100 or more is a game, worth 300 not vulnerable and 500 vulnerable; less is a part score, 50.
  function contractScore(level, strain, doubled, vul, tricks) {
    const p = scoreParts(level, strain, doubled, vul, tricks);
    if (!p.made) return -p.under;
    return p.trick + (p.trick >= 100 ? (vul ? 500 : 300) : 50) + p.over + p.insult + p.slam;
  }

  const newRubber = (no) => ({ no, games: [0, 0], below: [0, 0], above: [0, 0], won: [] });
  // Chicago: one set of four deals, with the part scores carried towards game within it.
  const newChicago = (no) => ({ no, below: [0, 0], above: [0, 0] });

  // Honours, rubber and Chicago scoring: four of the top five trumps in one hand score 100, all
  // five 150; at no-trumps all four Aces in one hand score 150. They go to whichever side holds them.
  function honours(s) {
    const c = s.contract;
    for (let i = 0; i < 4; i++) {
      const hand = s.dealt[i];
      const n = c.strain === 'N' ? hand.filter((x) => x[0] === 'A').length : hand.filter((x) => x[1] === c.strain && 'AKQJT'.includes(x[0])).length;
      if (c.strain === 'N' ? n === 4 : n >= 4) return { team: i % 2, seat: i, points: c.strain === 'N' || n === 5 ? 150 : 100, count: n };
    }
    return null;
  }

  // Rubber scoring: what each side writes above and below the line for this deal.
  function rubberScore(level, strain, doubled, vul, tricks) {
    const p = scoreParts(level, strain, doubled, vul, tricks);
    if (!p.made) return { below: 0, above: p.under, made: false };
    return { below: p.trick, above: p.over + p.insult + p.slam, made: true };
  }

  const outcomeText = (diff) => (diff === 0 ? 'Made Exactly' : diff > 0 ? `Made With ${diff} Overtrick${diff > 1 ? 's' : ''}` : `Down ${-diff}`);

  // A deal on the score sheet. items: what each side wrote, and where (above or below the line,
  // for rubber and Chicago).
  function remember(s, entry) {
    if (!s.history) s.history = [];
    const c = s.contract;
    s.history.push(Object.assign({
      no: s.dealNo, board: s.board || null, dealer: s.dealer, vul: s.vul.slice(),
      contract: c && !(s.result && s.result.passedOut) ? { level: c.level, strain: c.strain, doubled: c.doubled } : null,
      declarer: s.declarer, diff: s.result && s.result.diff != null ? s.result.diff : null,
    }, entry));
    if (s.history.length > HISTORY) s.history.shift();
  }

  // Rubber and Chicago: tricks bid and made go below the line towards a game of 100, everything
  // else above it. A game wipes out both sides' part scores. In a rubber the side to win two games
  // takes 700, or 500 if the other side has one; in Chicago every game is worth 300, or 500
  // vulnerable, as it is made, and on the fourth deal a part score that does not make a game is worth 100.
  function scoreLine(s) {
    const team = s.declarer % 2, c = s.contract, R = s.rubber, K = s.chicago, book = R || K;
    const tricks = s.tricks[s.declarer] + s.tricks[s.dummy];
    const p = scoreParts(c.level, c.strain, c.doubled, s.vul[team], tricks);
    const items = [];
    const add = (t, line, what, pts) => { if (pts) items.push({ team: t, line, what, pts }); };
    if (p.made) {
      add(team, 'below', 'contract', p.trick);
      add(team, 'above', 'over', p.over); add(team, 'above', 'insult', p.insult); add(team, 'above', 'slam', p.slam);
    } else add(1 - team, 'above', 'under', p.under);
    // (A game saved before honours could be left out has no such setting: they counted.)
    const hon = s.opts.honours !== false ? honours(s) : null;
    if (hon) add(hon.team, 'above', 'honours', hon.points);
    const gameNo = R ? R.games[0] + R.games[1] + 1 : null; // which game of the rubber this deal was towards
    book.below[team] += p.trick;
    let game = null, rubberWon = null, bonus = 0, partBonus = 0;
    if (book.below[team] >= 100) {
      game = team;
      book.below = [0, 0]; // a game wipes out both sides' part scores
      if (R) {
        R.games[team]++;
        if (R.games[team] === 2) {
          rubberWon = team;
          bonus = R.games[1 - team] ? 500 : 700;
          add(team, 'above', 'rubber', bonus);
        }
      } else {
        bonus = s.vul[team] ? 500 : 300;
        add(team, 'above', 'game', bonus);
      }
    } else if (K && p.made && (s.dealNo - 1) % 4 === 3) {
      partBonus = 100;
      add(team, 'above', 'part', partBonus);
    }
    const got = [0, 0];
    for (const it of items) { got[it.team] += it.pts; if (it.line === 'above') book.above[it.team] += it.pts; }
    s.scores[0] += got[0]; s.scores[1] += got[1];
    const diff = p.diff, side = p.made ? team : 1 - team;
    const r = rubberScore(c.level, c.strain, c.doubled, s.vul[team], tricks);
    const text = `${declared(s)}: ${outcomeText(diff)}`;
    s.result = {
      declarer: s.declarer, tricks, diff, score: p.made ? r.above + r.below : -r.above, team: side, points: r.above + r.below, text,
      got, below: r.below, above: r.above, honours: hon, game, rubberWon, bonus, partBonus,
      rubberNo: R ? R.no : null, chicagoNo: K ? K.no : null,
    };
    remember(s, { score: got.slice(), items, game, rubberWon, bonus, rubberNo: R ? R.no : null, gameNo, chicagoNo: K ? K.no : null, carry: book.below.slice() });
    log(s, `${text} (${p.made ? '+' : '-'}${r.above + r.below})`);
    if (hon) log(s, `Honours: ${s.names[hon.seat]} Held ${c.strain === 'N' ? 'All Four Aces' : hon.count === 5 ? 'All Five Top Trumps' : 'Four of the Top Five Trumps'} (+${hon.points})`);
    if (game != null) log(s, `${s.names[team]} and ${s.names[team + 2]} Won a Game` + (K ? ` (+${bonus})` : ''));
    if (partBonus) log(s, `${s.names[team]} and ${s.names[team + 2]}: A Part Score on the Fourth Deal (+${partBonus})`);
    if (rubberWon != null) {
      log(s, `${s.names[team]} and ${s.names[team + 2]} Won the Rubber, ${R.games[team]} Games to ${R.games[1 - team]} (+${bonus})`);
      s.rubbersDone = (s.rubbersDone || 0) + 1;
      R.won.push(team);
    }
    endDeal(s);
  }

  function scoreContract(s) {
    if (s.rubber || s.chicago) return scoreLine(s);
    const team = s.declarer % 2, c = s.contract;
    const tricks = s.tricks[s.declarer] + s.tricks[s.dummy];
    const diff = tricks - (6 + c.level);
    const score = contractScore(c.level, c.strain, c.doubled, s.vul[team], tricks);
    if (score > 0) s.scores[team] += score; else s.scores[1 - team] -= score;
    const text = `${declared(s)}: ${outcomeText(diff)}`;
    s.result = { declarer: s.declarer, tricks, diff, score, team: score > 0 ? team : 1 - team, points: Math.abs(score), text };
    remember(s, { score: score > 0 ? (team ? [0, score] : [score, 0]) : (team ? [-score, 0] : [0, -score]) });
    log(s, `${text} (${score > 0 ? '+' : ''}${score})`);
    endDeal(s);
  }

  function scoreSingapore(s, made) {
    const bidders = s.partner == null ? [s.declarer] : [s.declarer, s.partner];
    const side = made ? bidders : s.names.map((_, i) => i).filter((i) => !bidders.includes(i));
    for (const i of side) s.scores[i]++;
    const alone = s.partner == null;
    const text = `${declared(s)}${alone ? ' Alone' : ' With ' + s.names[s.partner]}: ${made ? 'Made' : 'Defeated'}`;
    s.result = { declarer: s.declarer, partner: s.partner, alone, made, winners: side, text, self: !!s.selfCall };
    s.partnerRevealed = true;
    if (alone) log(s, s.selfCall ? `The ${C.label(s.partnerCard)} Was ${s.names[s.declarer]}’s Own Card` : `The ${C.label(s.partnerCard)} Was in the Face-Down Hand`);
    log(s, text);
    endDeal(s);
  }

  function endDeal(s) {
    s.turn = null;
    // Rubber scoring plays a number of rubbers rather than of deals.
    const done = s.rubber ? s.opts.rubbers && (s.rubbersDone || 0) >= s.opts.rubbers : s.opts.deals && s.dealNo >= s.opts.deals;
    if (done) {
      const best = Math.max(...s.scores);
      const top = s.scores.map((x, i) => (x === best ? i : -1)).filter((i) => i >= 0);
      s.winners = s.style === 'contract' ? [0, 1, 2, 3].filter((i) => top.includes(i % 2)) : top;
      s.phase = 'gameOver';
    } else {
      s.phase = 'handOver';
    }
  }

  function next(s) {
    if (s.phase !== 'handOver') return;
    if (s.rubber && s.result && s.result.rubberWon != null) s.rubber = newRubber(s.rubber.no + 1);
    if (s.chicago && s.dealNo % 4 === 0) s.chicago = newChicago(s.chicago.no + 1); // a set of four is over: part scores start again
    s.dealer = (s.dealer + 1) % s.n;
    deal(s);
  }

  // A move with no choice in it, made for whoever it falls to, when the table plays it so (opts.autoLast,
  // on unless turned off): the last card of a hand, declarer's own or dummy's. The room makes it at
  // the computer's pace, and it is not counted as a move made for them.
  function forced(s, seat) {
    if (s.opts.autoLast === false || s.phase !== 'play' || s.turn == null || s.auto || actor(s) !== seat || s.hands[s.turn].length !== 1) return null;
    return { type: 'play', card: s.hands[s.turn][0] };
  }

  function pending(s) {
    if (s.phase === 'swap' || s.phase === 'auction' || s.phase === 'partner' || s.phase === 'contract' || s.phase === 'play') {
      const a = actor(s);
      return a == null ? [] : [a];
    }
    return [];
  }

  function view(s, seat) {
    const mine = seat >= 0 && seat < s.n;
    const who = pending(s)[0];
    const need = s.contract ? 6 + s.contract.level : null;
    const over = s.phase === 'handOver' || s.phase === 'gameOver';
    return {
      game: 'bridge', style: s.style, n: s.n, phase: s.phase, dealNo: s.dealNo, deals: s.rubber ? 0 : s.opts.deals,
      rubber: s.rubber ? Object.assign({ of: s.opts.rubbers }, s.rubber) : null,
      // How the deals are scored, Chicago's set of four (and which deal of it this is), and the
      // duplicate board's number; then every deal scored so far, for the score sheet.
      scoring: s.style === 'contract' ? s.opts.scoring : null,
      chicago: s.chicago ? Object.assign({ deal: (s.dealNo - 1) % 4 + 1 }, s.chicago) : null, board: s.board || null,
      history: s.history || [],
      need, defenceNeed: need == null ? null : s.total - need + 1,
      dealer: s.dealer, vul: s.vul, auction: s.auction, turn: s.turn, actor: who == null ? null : who,
      hand: mine ? s.hands[seat] : [], counts: s.hands.map((h) => h.length),
      contract: s.contract, declarer: s.declarer, trump: s.trump, trumpBroken: s.trumpBroken,
      dummy: s.dummy, dummyHand: s.dummyShown ? s.hands[s.dummy] : null,
      trick: s.trick, trickWinner: s.trickWinner, leader: s.leader, tricks: s.tricks,
      legalCalls: mine && s.phase === 'auction' && s.turn === seat ? legalCalls(s) : null,
      legal: mine && s.phase === 'play' && who === seat ? legalPlays(s) : null,
      mayClaim: mine && mayClaim(s, seat), claim: s.claim,
      partnerCard: s.partnerCard, calling: !!s.calling, swapShow: !!s.swapShow, // swapShow: a swap (or that nobody swapped) is being shown before the bidding
      // calling: the card has just been called and is being shown
      spare: s.spare ? s.spare.length : 0, spareHand: over && s.spare ? s.spare : null,
      // Once the deal is over every hand is public: each as it was dealt (after any swap), for the table to show.
      dealt: over && s.dealt ? s.dealt : null,
      swapped: s.swapped == null ? null : s.swapped, maySwap: mine && s.phase === 'swap' && s.turn === seat,
      partner: s.partnerRevealed || over || (mine && seat === s.partner) ? s.partner : null,
      // The bidder called their own card and plays alone: known to them at once, to the rest when it is played.
      alone: !!s.selfCall && (s.partnerRevealed || over || (mine && seat === s.declarer)),
      // Minibridge: everyone's high-card points, as announced, and whether this is the game.
      mini: !!s.opts.mini, points: s.points || null,
      scores: s.scores, result: s.result, lastTrick: s.lastTrick, trickList: s.trickList || (s.lastTrick ? [s.lastTrick] : []), winners: s.winners || null,
      log: s.log.slice(-80),
    };
  }

  // ---------- bidding bot: contract ----------

  // Combined points needed before bidding to a level: with a trump fit, or in no-trumps.
  const NEED_MAJOR = { 2: 18, 3: 23, 4: 25, 5: 25, 6: 33, 7: 37 };
  const NEED_MINOR = { 2: 18, 3: 23, 4: 23, 5: 29, 6: 33, 7: 37 };
  const NEED_NT = { 1: 18, 2: 23, 3: 25, 4: 25, 5: 25, 6: 33, 7: 37 };

  // Read an auction: the least each player has promised in points, and in each suit's length.
  function readAuction(s) {
    const pts = [0, 0, 0, 0];
    const len = [0, 1, 2, 3].map(() => ({ S: 0, H: 0, D: 0, C: 0 }));
    const bids = [[], [], [], []];
    const passed = [false, false, false, false]; // passed before bidding: a limit on what they can hold
    const doubled = [false, false, false, false]; // made a takeout double: their first say, as good as a bid
    let anyBid = null, opener = null;
    for (const { seat, call } of s.auction) {
      const pd = (seat + 2) % 4;
      const sideHasBid = bids[seat].length || bids[pd].length;
      if (call === 'P') { if (!bids[seat].length) passed[seat] = true; continue; }
      if (call === 'X') {
        if (!sideHasBid && anyBid && Number(anyBid[0]) <= 3) { pts[seat] = Math.max(pts[seat], 13); doubled[seat] = true; } // for takeout
        else if (bids[seat].length && !bids[pd].length && anyBid && Number(anyBid[0]) <= 2) pts[seat] = Math.max(pts[seat], 18); // the opener's again: strong
        else if (!bids[seat].length && pd === opener && anyBid && Number(anyBid[0]) <= 2 && anyBid[1] !== 'N') pts[seat] = Math.max(pts[seat], 6); // negative: partner opened, they overcalled
        continue;
      }
      if (!isBid(call)) continue;
      const lv = Number(call[0]), st = call[1];
      let shown;
      if (!anyBid) { // opening bid
        opener = seat;
        if (st === 'N') { shown = lv === 1 ? 15 : lv === 2 ? 20 : 25; for (const x of SUITS) len[seat][x] = 2; }
        else { shown = lv === 1 ? 12 : 6; len[seat][st] = lv === 1 ? (st === 'S' || st === 'H' ? 5 : 4) : lv === 2 ? 6 : 7; }
      } else if (!sideHasBid) { // overcall, or an answer to partner's takeout double
        const cheapest = Number(anyBid[0]) + (STRAINS.indexOf(st) > STRAINS.indexOf(anyBid[1]) ? 0 : 1);
        const jump = lv > cheapest;
        if (pts[pd] >= 13) shown = jump ? 10 : 0;
        else shown = st === 'N' ? 15 : lv === 1 ? 8 : lv === 2 ? 11 : 13;
        if (st !== 'N') len[seat][st] = pts[pd] >= 13 ? 4 : 5;
      } else if (!bids[seat].length && !doubled[seat] && bids[pd].length === 1 && bids[pd][0] === '1N' && lv === 2 && st !== 'N') { // (2NT is an invitation, read as points below)
        shown = 0; // two of a suit over partner's 1NT, opening or overcall: a sign-off, five cards or more
        len[seat][st] = 5;
      } else if (lv >= 4 && bids[pd].length && bids[pd][bids[pd].length - 1][1] === 'N' && Number(bids[pd][bids[pd].length - 1][0]) >= 3) {
        shown = 0; // taken out of partner's no-trump game: to play, not more strength
        len[seat][st] = Math.max(len[seat][st], 6);
      } else if (st === 'N') {
        shown = NEED_NT[lv] - pts[pd];
      } else if (bids[pd].some((b) => b[1] === st)) { // raising partner
        shown = (st === 'S' || st === 'H' ? NEED_MAJOR : NEED_MINOR)[lv] - pts[pd];
        len[seat][st] = Math.max(len[seat][st], 3);
      } else if (bids[seat].some((b) => b[1] === st)) { // rebidding own suit
        shown = lv <= 2 ? 0 : (st === 'S' || st === 'H' ? NEED_MAJOR : NEED_MINOR)[lv] - pts[pd];
        len[seat][st] = Math.max(len[seat][st] + 1, 6);
      } else { // new suit (at game or above, to play: no more than the game needs)
        const room = Math.max(0, (st === 'S' || st === 'H' ? NEED_MAJOR : NEED_MINOR)[lv] - pts[pd]);
        shown = lv === 1 ? 6 : lv === 2 ? 10 : lv === 3 && pts[pd] < 15 ? 12 : room; // over a strong partner, only what the level needs
        len[seat][st] = Math.max(len[seat][st], 4);
      }
      if (passed[seat]) shown = Math.min(shown, 11); // a passed hand has no opening bid
      // A second say with partner silent or showing next to nothing: strong, but no more than about 19
      // (what the level needs less partner's nothing would read as 23 or more).
      if ((bids[seat].length || doubled[seat]) && pts[pd] < 6) shown = Math.min(shown, 19);
      pts[seat] = Math.max(pts[seat], shown || 0);
      bids[seat].push(call);
      anyBid = call;
    }
    return { pts, len, bids };
  }

  function botCallContract(s, seat) {
    const legal = legalCalls(s), hand = s.hands[seat], L = lens(hand), h = hcp(hand);
    const pts = h + lengthPts(L);
    const pd = (seat + 2) % 4, lb = lastBid(s), lnp = lastNonPass(s);
    const can = (call) => legal.includes(call);
    const read = readAuction(s);
    const mine = read.bids[seat], pdBids = read.bids[pd];
    const oppBids = read.bids[(seat + 1) % 4].concat(read.bids[(seat + 3) % 4]);
    const oppSuits = oppBids.map((b) => b[1]).filter((x) => x !== 'N');
    const cheapest = (st) => { for (let lv = 1; lv <= 7; lv++) if (can(lv + st)) return lv + st; return null; };
    const byLength = (suits) => suits.slice().sort((a, b) => L[b] - L[a] || SUITS.indexOf(a) - SUITS.indexOf(b));
    const stopper = (st) => hand.some((c) => c[1] === st && (c[0] === 'A' || (c[0] === 'K' && L[st] >= 2) || (c[0] === 'Q' && L[st] >= 3)));
    const major = (st) => st === 'S' || st === 'H';

    // Double the opponents when they look to be well out of their depth.
    const orDouble = () => {
      if (!can('X') || !lb || h < 10) return 'P';
      const lv = Number(lb.call[0]);
      const theirs = 40 - (h + read.pts[pd]);
      const needs = { 3: 24, 4: 26, 5: 29, 6: 32, 7: 36 }[lv];
      return needs && theirs <= needs - 5 ? 'X' : 'P';
    };

    if (!mine.length && !pdBids.length) {
      // Partner made a takeout double and the next hand passed: we have to answer.
      const lastX = [...s.auction].reverse().find((a) => a.call === 'X');
      const redoubled = lnp && lnp.call === 'XX' && lastX && lastX.seat === pd; // partner's double redoubled: run
      if (lnp && ((lnp.seat === pd && lnp.call === 'X') || redoubled) && lb && Number(lb.call[0]) <= 3) {
        const theirs = lb.call[1];
        if (theirs === 'N') { // a double of no-trumps is for penalties: leave it in unless weak with a long suit
          const st = byLength(SUITS.filter((x) => L[x] >= 5))[0];
          return h >= 6 || !st ? 'P' : cheapest(st) || 'P';
        }
        if (!redoubled && L[theirs] >= 5 && h >= 8) return 'P';
        const st = byLength(SUITS.filter((x) => !oppSuits.includes(x)))[0];
        let bid = cheapest(st);
        if (bid && pts >= 10 && Number(bid[0]) <= 2 && can((Number(bid[0]) + 1) + st)) bid = (Number(bid[0]) + 1) + st;
        return bid || 'P';
      }
      if (!oppBids.length) { // opening
        if (balanced(L) && h >= 15 && h <= 17) return '1N';
        if (balanced(L) && h >= 20 && h <= 21) return '2N';
        if (pts >= 12 && h >= 10) {
          if (Math.max(L.S, L.H) >= 5) return L.S >= L.H ? '1S' : '1H';
          return L.D > L.C || (L.D === L.C && L.D >= 4) ? '1D' : '1C';
        }
        for (const st of SUITS) if (L[st] >= 7 && h >= 5 && h <= 10 && can('3' + st)) return '3' + st;
        for (const st of ['S', 'H', 'D']) if (L[st] === 6 && h >= 6 && h <= 10 && can('2' + st)) return '2' + st;
        return 'P';
      }
      // The opponents opened: overcall, or double for takeout.
      if (balanced(L) && h >= 15 && h <= 18 && can('1N') && oppSuits.every(stopper)) return '1N';
      const st = byLength(SUITS.filter((x) => L[x] >= 5 && !oppSuits.includes(x)))[0];
      const bid = st && cheapest(st);
      if (bid) {
        const lv = Number(bid[0]);
        if ((lv === 1 && pts >= 8) || (lv === 2 && pts >= 11) || (lv === 3 && L[st] >= 6 && pts >= 13)) return bid;
      }
      const theirs = lb.call[1];
      if (can('X') && theirs !== 'N' && ((Number(lb.call[0]) <= 2 && h >= 13 && L[theirs] <= 2 && SUITS.every((x) => x === theirs || L[x] >= 3)) ||
          (Number(lb.call[0]) <= 3 && h >= 16 && L[theirs] <= 3))) return 'X'; // takeout, or too strong to pass
      return orDouble();
    }

    if (!pdBids.length) { // we have bid, partner has not joined in
      // We opened, they overcalled up to the two level and partner doubled: negative, for takeout. Answer
      // it (a new four-card suit first, as the double asks), unless we hold their suit well.
      if (mine.length === 1 && lnp && lnp.seat === pd && lnp.call === 'X' && lb && lb.seat % 2 !== seat % 2 && Number(lb.call[0]) <= 2 && lb.call[1] !== 'N') {
        const theirs = lb.call[1], own = mine[0][1];
        if (L[theirs] >= 5 && h >= 12) return 'P';
        const max = (b, lv) => b && Number(b[0]) <= lv ? b : null;
        const fresh = byLength(SUITS.filter((x) => L[x] >= 4 && x !== own && !oppSuits.includes(x))).sort((a, b) => major(b) - major(a));
        const call = (own !== 'N' && L[own] >= 6 && max(cheapest(own), 3)) || (fresh[0] && max(cheapest(fresh[0]), h >= 16 ? 3 : 2))
          || (stopper(theirs) && max(cheapest('N'), h >= 15 ? 2 : 1)) || (own !== 'N' && max(cheapest(own), 3)) || max(cheapest('N'), 2);
        return call || orDouble();
      }
      // With 18 or more, the opponents' bid does not end it: speak again.
      if (mine.length === 1 && h >= 18 && oppBids.length) {
        const own = mine[0][1];
        if (balanced(L) && oppSuits.every(stopper)) { const nt = cheapest('N'); if (nt && Number(nt[0]) <= 2) return nt; }
        if (own !== 'N' && L[own] >= 6) { const b = cheapest(own); if (b && Number(b[0]) <= 3) return b; }
        const st = byLength(SUITS.filter((x) => L[x] >= 4 && x !== own && !oppSuits.includes(x)))[0];
        const b = st && cheapest(st);
        if (b && (Number(b[0]) <= 2 || (Number(b[0]) === 3 && L[st] >= 6))) return b;
        if (can('X') && Number(lb.call[0]) <= 2) return 'X';
      }
      return orDouble();
    }
    // Partner opened, the opponents bid, and partner has doubled them again: for takeout, so answer
    // it unless we have their suit well held.
    if (!mine.length && pdBids.length === 1 && lnp && lnp.seat === pd && lnp.call === 'X' && Number(lb.call[0]) <= 2 && lb.seat % 2 !== seat % 2) {
      const theirs = lb.call[1], pds = pdBids[0][1];
      if (theirs !== 'N' && L[theirs] >= 5 && h >= 8) return 'P';
      if (pds !== 'N' && L[pds] >= 2 && cheapest(pds) && Number(cheapest(pds)[0]) <= 3) return cheapest(pds);
      const st = byLength(SUITS.filter((x) => L[x] >= 4 && x !== theirs))[0];
      const b = st && cheapest(st);
      if (b && Number(b[0]) <= 3) return b;
      const nt = cheapest('N');
      return nt && Number(nt[0]) <= 2 ? nt : 'P';
    }
    // Partner signed off in two of a suit over our 1NT: leave it there.
    if (mine.length === 1 && mine[0] === '1N' && pdBids.length === 1 && /^2[SHDC]$/.test(pdBids[0]) && lb.seat === pd) return 'P';

    // Partner has bid. Work out a fit and the combined strength, and go straight to where it belongs.
    const pLen = read.len[pd];
    let fit = null;
    for (const st of SUITS) {
      if (oppSuits.includes(st) || L[st] + pLen[st] < 8 || pLen[st] < 2) continue; // (partner showing none: our own long suit, not a fit)
      if (!fit || (major(st) && !major(fit)) || (major(st) === major(fit) && L[st] + pLen[st] > L[fit] + pLen[fit])) fit = st;
    }
    let combined = pts + read.pts[pd];
    if (fit && pLen[fit] >= 4 && L[fit] >= 3) combined += SUITS.reduce((t, x) => t + (x === fit ? 0 : Math.max(0, 3 - L[x])), 0);

    // No-trumps go by high cards alone, and a slam in a suit needs most of them too.
    const ntCombined = h + read.pts[pd], slamOk = ntCombined >= 32, grandOk = ntCombined >= 36;
    const levelFor = (table, max, by = combined) => { for (let lv = Math.min(max, grandOk ? 7 : 6); lv >= 1; lv--) if (table[lv] && by >= table[lv]) return lv; return 0; };
    const longMajor = fit ? null : ['S', 'H'].find((x) => L[x] >= 6 && !oppSuits.includes(x)); // six or more of a major: play there, not no-trumps
    let target = null;
    if (fit && major(fit)) {
      let lv = levelFor(NEED_MAJOR, slamOk ? 7 : 4); if (lv === 5) lv = 4;
      if (lv) target = lv + fit;
    } else if (longMajor && combined >= 25) {
      target = (combined >= 33 && slamOk ? levelFor(NEED_MAJOR, 7) : 4) + longMajor;
    } else if (fit && combined >= 33 && slamOk) {
      target = levelFor(NEED_MINOR, 7) + fit;
    } else if (!fit && ntCombined >= 33) {
      target = levelFor(NEED_NT, 7, ntCombined) + 'N';
    } else if (fit && combined >= 29) {
      target = '5' + fit;
    } else if (ntCombined >= 25) {
      target = '3N';
    } else if (fit) {
      const lv = levelFor(NEED_MINOR, 3);
      if (lv) target = lv + fit;
    } else if (ntCombined >= 23) {
      target = '2N';
    }
    if (target) {
      const there = lb.seat % 2 === seat % 2 && lb.call[1] === target[1] && Number(lb.call[0]) >= Number(target[0]);
      if (there) return 'P';
      return can(target) ? target : orDouble();
    }

    // Not enough for a fit bid or no-trumps yet: describe the hand cheaply.
    if (!mine.length && pts < 6) return 'P';
    const bidSuits = mine.concat(pdBids, oppBids).map((b) => b[1]);
    const iDoubled = s.auction.some((a) => a.seat === seat && a.call === 'X'); // (a takeout double was this hand's say: no new suit as a responder)
    const fresh = SUITS.filter((x) => L[x] >= 4 && !bidSuits.includes(x))
      .sort((a, b) => (L[b] >= 5) - (L[a] >= 5) || L[b] - L[a] || bidRank('1' + a) - bidRank('1' + b));
    for (const st of fresh) {
      const bid = cheapest(st);
      if (!bid) continue;
      const lv = Number(bid[0]);
      if (lv === 1 && pts >= 6) return bid;
      if (lv === 2 && ((!mine.length && !iDoubled && pts >= 10) || combined >= 21) && !(pdBids[0] === '1N' && L[st] < 5)) return bid; // over 1NT it signs off
    }
    const pdLast = pdBids[pdBids.length - 1], pdFirst = pdBids[0];
    const myFirst = s.auction.findIndex((a) => a.seat === seat && isBid(a.call));
    const pdLastAt = s.auction.map((a) => a.seat === pd && isBid(a.call)).lastIndexOf(true);
    // (Not forced: a weak opening of two or more, already limited, nor an answer to partner's takeout double.)
    const opened = s.auction.findIndex((a) => isBid(a.call)) === myFirst;
    const answeredDouble = s.auction.some((a, i) => a.seat === pd && a.call === 'X' && i < myFirst);
    const forced = mine.length === 1 && pdBids.length === 1 && pdLastAt > myFirst && pdLast[1] !== 'N' && pdLast[1] !== mine[0][1] && lnp.seat !== (seat + 3) % 4
      && !(opened && Number(mine[0][0]) >= 2) && !answeredDouble
      && !(mine[0] === '1N' && /^2[SHDC]$/.test(pdBids[0])); // (nor partner's two-level sign-off over my 1NT)
    if (can('1N') && (forced || ((!iDoubled || h >= 18) && ((!mine.length && pts >= 6) || (pdLast[1] !== 'N' && L[pdLast[1]] <= 2))))) return '1N'; // (a takeout doubler's 1NT shows 18 or more)
    if (pdFirst[1] !== 'N' && pdLast[1] !== 'N' && pdFirst[1] !== pdLast[1] && L[pdFirst[1]] > L[pdLast[1]] && L[pdFirst[1]] >= 3) {
      const back = cheapest(pdFirst[1]);
      if (back && Number(back[0]) <= 2) return back;
    }
    if (mine.length && mine[0][1] !== 'N' && (forced ? L[mine[0][1]] >= 5 : L[mine[0][1]] >= 6 && mine.length === 1)) {
      const again = cheapest(mine[0][1]);
      if (again && Number(again[0]) <= 2) return again;
    }
    if (forced) { const nt = cheapest('N'); if (nt && Number(nt[0]) <= 2) return nt; }
    return orDouble();
  }

  // ---------- bidding bot: Singapore ----------

  // Rough count of the tricks a hand should take with the given strain as trumps.
  function ownTricks(hand, strain) {
    const L = lens(hand);
    let t = 0;
    for (const st of SUITS) {
      const n = L[st], has = (r) => hand.includes(r + st);
      if (has('A')) t += 1;
      if (has('K') && n >= 2) t += has('A') ? 1 : 0.6;
      if (has('Q') && n >= 3) t += has('A') || has('K') ? 0.7 : 0.3;
      if (has('J') && n >= 4) t += 0.2;
      if (st === strain) t += Math.max(0, n - 3) * 0.9;
      else if (strain === 'N') t += Math.max(0, n - 4) * 0.5;
      else if (L[strain] >= 4) t += n === 0 ? 1.5 : n === 1 ? 0.8 : n === 2 ? 0.2 : 0;
    }
    return t;
  }

  // What the bidder can count on from the card they call. With three it is worth less: one time in
  // three the card is in the face-down hand. Tuned by simulation so about two contracts in three make.
  const HELP = { 3: 5.1, 4: 4.2 };
  function botCallSingapore(s, seat) {
    const legal = legalCalls(s), hand = s.hands[seat], L = lens(hand);
    const options = [];
    for (const st of STRAINS) {
      if (st === 'N' ? !(balanced(L) && hcp(hand) >= 14) : L[st] < 5 && !(L[st] === 4 && hcp(hand) >= 15)) continue;
      // The partner you call brings the card you most need, and a fair share of what is left.
      options.push({ st, level: Math.floor(ownTricks(hand, st) + HELP[s.n] + (s.rng() - 0.5) * 0.6 - 6) });
    }
    options.sort((a, b) => b.level - a.level);
    for (const o of options) {
      for (let lv = 1; lv <= o.level; lv++) if (legal.includes(lv + o.st)) return lv + o.st;
    }
    return 'P';
  }

  function botPartner(s, seat) {
    const hand = s.hands[seat], L = lens(hand), tr = s.trump;
    // Where it may call its own card: with tricks enough for the contract on its own, it plays alone
    // (an Ace of its own, the trump Ace first, so nobody can tell from the call).
    if (s.opts.self === true && ownTricks(hand, tr || 'N') >= 7 + s.contract.level) {
      return hand.find((c) => c === 'A' + tr) || hand.find((c) => c[0] === 'A') || C.highest(hand);
    }
    // A player who swapped knows the face-down hand is their old one: no calling a card from it.
    const known = seat === s.swapped && s.spare ? s.spare : [];
    const out = (c) => !hand.includes(c) && !known.includes(c);
    const sides = SUITS.filter((x) => x !== tr).sort((a, b) => L[b] - L[a]);
    const wish = [];
    if (tr) wish.push('A' + tr);
    for (const st of sides) wish.push('A' + st);
    if (tr) wish.push('K' + tr);
    for (const st of sides) wish.push('K' + st);
    if (tr) wish.push('Q' + tr);
    for (const st of sides) wish.push('Q' + st);
    return wish.find(out) || C.deck().find(out) || C.deck().find((c) => !hand.includes(c));
  }

  // Minibridge: the contract, from declarer's hand and dummy's together. A fit of eight or more in
  // a major plays there, otherwise no-trumps, or a minor fit with points enough for five; the level
  // from the combined points (25 for game, 33 a small slam, 37 a grand), else a part score.
  function botContract(s, seat) {
    const both = s.hands[seat].concat(s.hands[(seat + 2) % 4]), L = lens(both), pts = hcp(both);
    const fits = SUITS.filter((x) => L[x] >= 8).sort((a, b) => (('SH'.includes(b) ? 1 : 0) - ('SH'.includes(a) ? 1 : 0)) || L[b] - L[a]);
    const major = fits.find((x) => 'SH'.includes(x)), minor = fits.find((x) => 'DC'.includes(x));
    const short = SUITS.some((x) => L[x] <= 2);
    const strain = major || (minor && (pts >= 29 || (short && pts < 25)) ? minor : 'N');
    const level = pts >= 37 ? 7 : pts >= 33 ? 6 : pts >= (strain === 'N' || 'SH'.includes(strain) ? 25 : 29) ? GAME[strain] : 1;
    return level + (level === 1 && strain === 'N' && fits.length ? fits[0] : strain);
  }

  // ---------- card play bot (both styles) ----------

  // Does `me` know that `other` is on the same side?
  function allies(s, me, other) {
    if (me === other) return true;
    if (s.style === 'contract') return me % 2 === other % 2;
    const d = s.declarer, p = s.partner;
    if (me === d) return s.partnerRevealed && other === p;
    if (me === p) return other === d;
    if (other === d) return false;
    return s.partnerRevealed && other !== p;
  }

  function botPlay(s) {
    const seat = s.turn, hand = s.hands[seat], cards = legalPlays(s), trump = s.trump;
    if (cards.length === 1) return cards[0];
    // Everything this player can see: cards played, their own hand, dummy, and for declarer both hands.
    const seen = new Set(s.played);
    hand.forEach((c) => seen.add(c));
    let friend = null;
    if (s.style === 'contract' && s.dummyShown) {
      s.hands[s.dummy].forEach((c) => seen.add(c));
      if (seat === s.declarer || seat === s.dummy) {
        friend = seat === s.dummy ? s.declarer : s.dummy;
        s.hands[friend].forEach((c) => seen.add(c));
      }
    }
    const isTop = (c) => {
      for (let r = rv(c) + 1; r <= 14; r++) if (!seen.has(C.RANKS[r - 2] + c[1])) return false;
      return true;
    };
    const declSide = s.style === 'contract' ? seat % 2 === s.declarer % 2 : seat === s.declarer || seat === s.partner;
    const discard = () => {
      const side = cards.filter((c) => c[1] !== trump);
      const pool = side.length ? side : cards;
      const spare = pool.filter((c) => !isTop(c));
      return C.lowest(spare.length ? spare : pool);
    };

    if (!s.trick.length) {
      const tr = trump ? cards.filter((c) => c[1] === trump) : [];
      if (declSide && tr.length) { // draw trumps while the other side still has some
        let unseen = 13;
        for (const c of seen) if (c[1] === trump) unseen--;
        if (unseen > 0) {
          const top = tr.filter(isTop);
          if (top.length) return C.highest(top);
          const hi = C.highest(tr);
          return rv(hi) >= 12 ? hi : C.lowest(tr);
        }
      }
      const winners = cards.filter((c) => c[1] !== trump && isTop(c));
      if (winners.length) return C.highest(winners);
      const side = cards.filter((c) => c[1] !== trump);
      const pool = side.length ? side : cards;
      const count = {};
      for (const c of pool) count[c[1]] = (count[c[1]] || 0) + 1;
      const st = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
      const suit = pool.filter((c) => c[1] === st).sort((a, b) => rv(b) - rv(a));
      if (suit.length >= 2 && rv(suit[0]) >= 11 && rv(suit[0]) - rv(suit[1]) === 1) return suit[0]; // top of a sequence
      return suit.length >= 4 ? suit[3] : suit[suit.length - 1]; // fourth best, else lowest
    }

    const lead = s.trick[0].card[1];
    const win = C.trickWinner(s.trick, trump);
    const partnerWinning = allies(s, seat, win.seat);
    const last = s.trick.length === s.n - 1;
    const beating = cards.filter((c) => C.beats(c, win.card, trump));

    if (cards[0][1] === lead) {
      if (!beating.length) return C.lowest(cards);
      if (partnerWinning && (last || isTop(win.card) || rv(win.card) >= 11)) return C.lowest(cards);
      if (last) return C.lowest(beating);
      // The hand across the table plays after us and can win it more cheaply.
      if (friend != null && !s.trick.some((t) => t.seat === friend)) {
        const theirs = s.hands[friend].filter((c) => c[1] === lead && C.beats(c, win.card, trump) && isTop(c));
        if (theirs.length) return C.lowest(cards);
      }
      const tops = beating.filter(isTop);
      if (s.trick.length === 1) { // second hand low, but cover an honour and don't sit on a winner in a short suit
        if (rv(win.card) >= 10) return C.lowest(beating);
        if (tops.length && (trump || cards.length <= 2)) return C.lowest(tops);
        return C.lowest(cards);
      }
      return tops.length ? C.lowest(tops) : C.highest(beating); // third hand high
    }

    // Void in the suit led: ruff if it helps, otherwise throw a loser.
    if (partnerWinning && (last || isTop(win.card) || rv(win.card) >= 11 || win.card[1] === trump)) return discard();
    return beating.length ? C.lowest(beating) : discard();
  }

  function bot(s, seat) {
    // Thirteen unseen cards are worth ten points on average: give up a hand well short of that.
    if (s.phase === 'swap') return { type: 'swap', take: washPoints(s.hands[seat]) < 8 };
    if (s.phase === 'auction') return { type: 'call', call: s.style === 'contract' ? botCallContract(s, seat) : botCallSingapore(s, seat) };
    if (s.phase === 'partner') return { type: 'partner', card: botPartner(s, seat) };
    if (s.phase === 'contract') return { type: 'contract', call: botContract(s, seat) };
    return { type: 'play', card: botPlay(s) };
  }

  // The move made for a player whose time has run out: a pass in the auction, so the computer never
  // bids a contract in their name, and the hand they were dealt; otherwise the card the computer would play.
  function idleMove(s, seat) {
    if (s.phase === 'swap') return { type: 'swap', take: false };
    return s.phase === 'auction' ? { type: 'call', call: 'P' } : bot(s, seat);
  }

  // A move in a few words, for telling a returning player what was played in their name.
  function say(s, seat, a) {
    if (a.type === 'call') return a.call === 'P' ? 'Passed' : a.call === 'X' ? 'Doubled' : a.call === 'XX' ? 'Redoubled' : 'Bid ' + callText(a.call);
    if (a.type === 'swap') return a.take ? 'Swapped Hands With the Face-Down Hand' : 'Kept the Hand Dealt';
    if (a.type === 'claim') return 'Claimed the Rest';
    if (a.type === 'partner') return `Called the ${C.label(a.card)} as Partner`;
    if (a.type === 'contract') return 'Chose ' + callText(a.call);
    if (a.type === 'play') return 'Played ' + C.label(a.card) + (s.turn !== seat ? ' From Dummy' : '');
    return null;
  }
  const handName = (s) => 'Deal ' + s.dealNo;

  // Decisions that get a longer turn clock: a call in the auction, and choosing a partner.
  const slow = (s) => s.phase === 'auction' || s.phase === 'partner' || s.phase === 'contract';

  return {
    id: 'bridge', name: 'Bridge', minPlayers: 3, maxPlayers: 4, defaults, normalise, COMPASS, STRAINS,
    seats: (opts) => normalise(opts).players, create, act, advance, next, pending, forced, view, bot, idleMove, slow, say, handName,
    legalCalls, legalPlays, contractScore, GAME, botContract,
 rubberScore, scoreParts, undertricks, boardVul, BOARD_DEALER, callText, isBid, bidRank, hcp, washPoints, weak,
  };
});
