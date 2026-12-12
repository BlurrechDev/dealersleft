// Community-card poker for 2–8 players, with side pots and a simple equity-driven bot.
// Texas Hold'em, Limit Hold'em, Pot-Limit Omaha (with four, five or six hole cards) and Short-Deck are
// presets over independent options: hole cards, whether exactly two must be used, the betting limit,
// the deck and antes. House rules beside them: a straddle, bomb pots, running the board twice when
// everyone is all-in, and buying back in. A game saved before any of these has none of them.
// Omaha Hi-Lo splits each pot between the best hand and the best low (eight or better); Pineapple and
// Crazy Pineapple deal three hole cards and have everyone throw one away (split, discard).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).poker = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const { rv } = C;
  const STREETS = ['preflop', 'flop', 'turn', 'river'];
  // (split and discard came later: every rule set before them has 'hi' and 'none', the game as it was.)
  const PRESETS = {
    holdem: { hole: 2, exactlyTwo: false, limit: 'no', deck: 'full', ante: 0, split: 'hi', discard: 'none' },
    limit: { hole: 2, exactlyTwo: false, limit: 'fixed', deck: 'full', ante: 0, split: 'hi', discard: 'none' },
    omaha: { hole: 4, exactlyTwo: true, limit: 'pot', deck: 'full', ante: 0, split: 'hi', discard: 'none' },
    omaha5: { hole: 5, exactlyTwo: true, limit: 'pot', deck: 'full', ante: 0, split: 'hi', discard: 'none' },
    omaha6: { hole: 6, exactlyTwo: true, limit: 'pot', deck: 'full', ante: 0, split: 'hi', discard: 'none' },
    shortdeck: { hole: 2, exactlyTwo: false, limit: 'no', deck: 'short', ante: 1, split: 'hi', discard: 'none' },
    omahahilo: { hole: 4, exactlyTwo: true, limit: 'pot', deck: 'full', ante: 0, split: 'hilo', discard: 'none' },
    pineapple: { hole: 3, exactlyTwo: false, limit: 'no', deck: 'full', ante: 0, split: 'hi', discard: 'deal' },
    crazypineapple: { hole: 3, exactlyTwo: false, limit: 'no', deck: 'full', ante: 0, split: 'hi', discard: 'flop' },
  };
  // split: 'hilo', each pot halved between the best hand and the best low of five different ranks,
  // eight or lower (aces low; straights and flushes do not spoil a low); with no such low the best hand
  // takes it all. Not with the short deck, which has no low. discard: each player still in throws away
  // one hole card, 'deal' before the first betting (Pineapple, as Pagat and Wikipedia have it),
  // 'preflop' after it, before the flop (a way some tables play it), or 'flop' after the betting on
  // the flop, before the turn (Crazy Pineapple). Only with three hole cards or more.
  const DISCARDS = ['deal', 'preflop', 'flop'];
  // guide: the poker hands, best to worst, a button on the table; tellHand: each player's own hand
  // named for them as it is made (and its cards marked). A table may turn either off.
  // straddle: 'utg', under the gun puts in two big blinds every hand (not heads-up). bomb: 10 or
  // 'orbit', every tenth hand or once round the table, everyone antes two big blinds and the cards go
  // straight to the flop. runout: 'twice', two boards once all the betting is done before the river.
  // rebuy: 'buy', a player out of chips is staked again, and the game ends after `hands` hands.
  const BASE = { style: 'holdem', chips: 1000, sb: 10, blindsUp: 0, guide: true, tellHand: true, straddle: 'off', bomb: 0, runout: 'once', rebuy: 'out', hands: 60 };
  const defaults = Object.assign({}, BASE, PRESETS.holdem);
  const RAISE_CAP = 4; // fixed-limit: a bet and three raises per round (none once heads-up: noCap)

  // How many times the blinds (Stud and Draw: the stakes) have doubled by hand `handNo`. Buying back
  // in, they stop doubling once the big blind is a quarter of the starting chips, as a game that
  // nobody is knocked out of would otherwise end with blinds bigger than a buy-back.
  function blindMult(o, handNo) {
    let mult = 1;
    for (let k = o.blindsUp ? Math.floor((handNo - 1) / o.blindsUp) : 0; k > 0; k--) {
      if (o.rebuy === 'buy' && 2 * o.sb * mult * 4 >= o.chips) break;
      mult *= 2;
    }
    return mult;
  }

  function normalise(opts) {
    opts = opts || {};
    const o = Object.assign({}, BASE, PRESETS[opts.style] || PRESETS.holdem, opts);
    o.hole = Math.max(2, Math.min(6, Math.floor(o.hole) || 2));
    o.exactlyTwo = !!o.exactlyTwo;
    if (!['no', 'pot', 'fixed'].includes(o.limit)) o.limit = 'no';
    o.deck = o.deck === 'short' ? 'short' : 'full';
    o.ante = o.ante === 'bb' ? 'bb' : Math.max(0, Math.min(2, Number(o.ante) || 0)); // in small blinds, or 'bb': the big blind antes for everyone
    o.chips = Math.max(100, Math.floor(o.chips) || 1000);
    o.sb = Math.max(1, Math.floor(o.sb) || 10);
    o.blindsUp = Math.max(0, Math.floor(o.blindsUp) || 0);
    o.guide = o.guide !== false; // (missing from a game saved before: on)
    o.tellHand = o.tellHand !== false;
    // (each missing from a game saved before: the game as it always was)
    o.straddle = o.straddle === 'utg' ? 'utg' : 'off';
    o.bomb = o.bomb === 'orbit' ? 'orbit' : Number(o.bomb) === 10 ? 10 : 0;
    o.runout = o.runout === 'twice' ? 'twice' : 'once';
    o.rebuy = o.rebuy === 'buy' ? 'buy' : 'out';
    o.hands = [30, 60, 100].includes(Number(o.hands)) ? Number(o.hands) : 60;
    o.split = o.split === 'hilo' && o.deck === 'full' ? 'hilo' : 'hi';
    o.discard = DISCARDS.includes(o.discard) && o.hole >= 3 ? o.discard : 'none';
    return o;
  }
  // The deck has to cover everyone's hole cards plus the board and burns.
  const maxSeats = (opts) => { const o = normalise(opts); return Math.max(2, Math.min(8, Math.floor(((o.deck === 'short' ? 36 : 52) - 8) / o.hole))); };
  const deckFor = (o) => (o.deck === 'short' ? C.deck().filter((c) => rv(c) >= 6) : C.deck());

  // ---------- hand evaluation ----------

  // Best five-card hand from 5–7 cards, as [category, tiebreak...]; compare with cmp().
  // Short deck: the ace also plays below the six, and a flush outranks a full house.
  function evaluate(cards, short) {
    const sc = rank(cards, short);
    if (short && (sc[0] === 5 || sc[0] === 6)) sc[0] = 11 - sc[0];
    return sc;
  }

  function rank(cards, short) {
    const cnt = new Array(15).fill(0);
    const bySuit = { C: [], D: [], H: [], S: [] };
    for (const c of cards) { const r = rv(c); cnt[r]++; bySuit[c[1]].push(r); }

    const straightHigh = (has) => {
      if (short) { has = has.slice(); has[5] = has[14]; }
      let run = 0;
      for (let r = 14; r >= 1; r--) {
        if (has[r === 1 ? 14 : r]) { if (++run >= 5) return r + 4; } else run = 0;
      }
      return 0;
    };

    // (Ten cards or more can hold two flushes: the best straight flush, and the best flush, of any suit.)
    let flush = null, sf = 0;
    for (const s in bySuit) {
      if (bySuit[s].length < 5) continue;
      const f = bySuit[s].sort((a, b) => b - a), has = new Array(15).fill(false);
      for (const r of f) has[r] = true;
      sf = Math.max(sf, straightHigh(has));
      if (!flush || cmp(f.slice(0, 5), flush.slice(0, 5)) > 0) flush = f;
    }
    if (sf) return [8, sf];

    const quads = [], trips = [], pairs = [], singles = [];
    for (let r = 14; r >= 2; r--) {
      if (cnt[r] === 4) quads.push(r);
      else if (cnt[r] === 3) trips.push(r);
      else if (cnt[r] === 2) pairs.push(r);
      else if (cnt[r] === 1) singles.push(r);
    }
    if (quads.length) {
      const kick = Math.max(...trips, ...pairs, ...singles, 0);
      return [7, quads[0], kick];
    }
    // Short deck, a flush beats a full house: looked for first, so that eight cards or more holding
    // both make the flush. (evaluate() then swaps the two categories.)
    if (flush && short) return [5].concat(flush.slice(0, 5));
    if (trips.length && (trips.length > 1 || pairs.length)) {
      return [6, trips[0], Math.max(trips[1] || 0, pairs[0] || 0)];
    }
    if (flush) return [5].concat(flush.slice(0, 5));
    const st = straightHigh(cnt.map((n) => n > 0));
    if (st) return [4, st];
    if (trips.length) return [3, trips[0]].concat(singles.slice(0, 2));
    if (pairs.length >= 2) {
      const kick = Math.max(pairs[2] || 0, singles[0] || 0);
      return [2, pairs[0], pairs[1], kick];
    }
    if (pairs.length) return [1, pairs[0]].concat(singles.slice(0, 3));
    return [0].concat(singles.slice(0, 5));
  }

  function cmp(a, b) {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const d = (a[i] || 0) - (b[i] || 0);
      if (d) return d;
    }
    return 0;
  }

  const word = (r) => C.RANK_WORD[r];
  const plural = (r) => (r === 6 ? 'Sixes' : word(r) + 's');
  // A hand named after "With": "With a Pair of Jacks", "With a Flush, Ace High", but "With Three Aces".
  const aHand = (name) => (/^(Pair|Straight|Flush|Full House|Royal Flush)\b/.test(name) ? 'a ' + name : name);
  function describe(sc, short) {
    switch (short && (sc[0] === 5 || sc[0] === 6) ? 11 - sc[0] : sc[0]) {
      case 8: return sc[1] === 14 ? 'Royal Flush' : `Straight Flush, ${word(sc[1])} High`;
      case 7: return `Four ${plural(sc[1])}`;
      case 6: return `Full House, ${plural(sc[1])} Over ${plural(sc[2])}`;
      case 5: return `Flush, ${word(sc[1])} High`;
      case 4: return `Straight, ${word(sc[1])} High`;
      case 3: return `Three ${plural(sc[1])}`;
      case 2: return `Two Pair, ${plural(sc[1])} and ${plural(sc[2])}`;
      case 1: return `Pair of ${plural(sc[1])}`;
      default: return `${word(sc[1])} High`;
    }
  }

  // The hands at a showdown, named together (sc: each seat's score). Where two or more have the
  // same name and one of them still beats another, each is named with the cards that settle it:
  // "Pair of Fives, Queen Kicker" against "Pair of Fives, Ten Kicker", and of a flush "Flush, Ace
  // High, Then Queen". Named from the first card that parts any two of them to the last, so three
  // hands can read "Queen and Three Kickers", "Queen and Two Kickers" and "Ten Kicker". (Four
  // hands all read "Pair of Fives" when two of them split the pot on a Queen and two lost to it.)
  function describeAll(sc, short) {
    const out = {}, seats = Object.keys(sc), name = {};
    for (const i of seats) name[i] = describe(sc[i], short);
    for (const i of seats) {
      let lo = 99, hi = 0;
      for (const j of seats) {
        if (j === i || name[j] !== name[i]) continue;
        for (let k = 1; k < Math.max(sc[i].length, sc[j].length); k++) if ((sc[i][k] || 0) !== (sc[j][k] || 0)) { lo = Math.min(lo, k); hi = Math.max(hi, k); break; }
      }
      const ranks = hi ? sc[i].slice(lo, hi + 1).filter((r) => r >= 2).map(word) : [];
      const list = ranks.length > 1 ? ranks.slice(0, -1).join(', ') + ' and ' + ranks[ranks.length - 1] : ranks[0];
      const flush = (short && (sc[i][0] === 5 || sc[i][0] === 6) ? 11 - sc[i][0] : sc[i][0]) === 5;
      out[i] = !ranks.length ? name[i] : flush ? `${name[i]}, Then ${list}` : `${name[i]}, ${list} Kicker${ranks.length > 1 ? 's' : ''}`;
    }
    return out;
  }

  // Best hand for a player. Omaha-style games must use exactly two hole cards and three from the board.
  const PAIRS = {}, TRIPLES = {};
  function combos(n, k, memo) {
    const key = n;
    if (memo[key]) return memo[key];
    const out = [];
    const walk = (start, pick) => {
      if (pick.length === k) { out.push(pick.slice()); return; }
      for (let i = start; i < n; i++) { pick.push(i); walk(i + 1, pick); pick.pop(); }
    };
    walk(0, []);
    return (memo[key] = out);
  }
  function best(o, hole, board) {
    const short = o.deck === 'short';
    if (!o.exactlyTwo || board.length < 3) return evaluate(hole.concat(board), short);
    let top = null;
    for (const h of combos(hole.length, 2, PAIRS)) {
      for (const b of combos(board.length, 3, TRIPLES)) {
        const sc = evaluate([hole[h[0]], hole[h[1]], board[b[0]], board[b[1]], board[b[2]]], short);
        if (!top || cmp(sc, top) > 0) top = sc;
      }
    }
    return top;
  }

  // The best low for a player, eight or better: five different ranks, none above an eight, the ace
  // the lowest card. Returned highest card first, [8, 6, 4, 3, 1]; the lower one wins (cmpLow), and
  // null when there is none. Omaha-style, exactly two from the hand and three from the board: for
  // each two low ranks of one's own, the three lowest other ranks on the board make the best low.
  const lowRank = (c) => (rv(c) === 14 ? 1 : rv(c));
  const lowRanks = (cards) => [...new Set(cards.map(lowRank).filter((r) => r <= 8))].sort((a, b) => a - b);
  function lowOf(o, hole, board) {
    if (!o.exactlyTwo || board.length < 3) { const r = lowRanks(hole.concat(board)); return r.length >= 5 ? r.slice(0, 5).reverse() : null; }
    const bl = lowRanks(board), hl = lowRanks(hole);
    if (bl.length < 3) return null;
    let top = null;
    for (let i = 0; i < hl.length; i++) {
      for (let j = i + 1; j < hl.length; j++) {
        const rest = bl.filter((r) => r !== hl[i] && r !== hl[j]);
        if (rest.length < 3) continue;
        const l = [hl[i], hl[j], rest[0], rest[1], rest[2]].sort((a, b) => b - a);
        if (!top || cmp(top, l) > 0) top = l;
      }
    }
    return top;
  }
  const cmpLow = (a, b) => cmp(b, a); // above 0: a is the better (lower) low
  const describeLow = (l) => l.map((r) => (r === 1 ? 'A' : String(r))).join('-') + ' Low';
  const lowText = (o, hole, board) => { const l = lowOf(o, hole, board); return l ? describeLow(l) : null; };

  // ---------- table state ----------

  const canAct = (p) => !p.out && !p.folded && !p.allIn;
  // (The big blind ante is dead money in the pot, no one player's stake: see sidePots.)
  const potTotal = (s) => s.players.reduce((t, p) => t + p.total, 0) + (s.bbAnte || 0);
  // (120 lines kept and 60 sent to the table, where 80 and 40 were: a hand has the cards that came and the cards shown in it now.)
  function log(s, text) { s.log.push(text); if (s.log.length > 120) s.log.shift(); }

  function nextSeat(s, from, pred) {
    for (let i = 1; i <= s.n; i++) {
      const seat = (from + i) % s.n;
      if (pred(s.players[seat])) return seat;
    }
    return from;
  }

  function put(s, seat, amount) {
    const p = s.players[seat];
    amount = Math.min(amount, p.chips);
    p.chips -= amount; p.bet += amount; p.total += amount;
    if (p.chips === 0) p.allIn = true;
    return amount;
  }

  function create(opts, names, rng) {
    opts = normalise(opts);
    rng = rng || Math.random;
    const s = {
      game: 'poker', opts, short: opts.deck === 'short', names, n: names.length, rng, log: [],
      players: names.map(() => ({ chips: opts.chips, hole: [], folded: false, allIn: false, bet: 0, total: 0, out: false, acted: false, capped: false })),
      button: Math.floor(rng() * names.length), handNo: 0, rebuys: names.map(() => 0),
      style: names.map(() => (rng() - 0.5) * 0.1), // each bot leans a little loose or tight
    };
    startHand(s);
    return s;
  }

  function startHand(s) {
    s.handNo++;
    s.sb = s.opts.sb * blindMult(s.opts, s.handNo); s.bb = s.sb * 2;
    // Buying back in: a player with no chips left is staked again, and it counts against them.
    if (s.opts.rebuy === 'buy') {
      if (!s.rebuys) s.rebuys = s.players.map(() => 0);
      s.players.forEach((p, i) => { if (!p.out && p.chips === 0) { p.chips = s.opts.chips; s.rebuys[i]++; log(s, `${s.names[i]} Ran Out of Chips and Bought Back In`); } });
    }
    for (const p of s.players) { p.hole = []; p.folded = false; p.allIn = false; p.bet = 0; p.total = 0; p.acted = false; p.capped = false; p.faced = null; p.toss = false; p.did = null; }
    const alive = (p) => !p.out;
    const count = s.players.filter(alive).length;
    s.button = nextSeat(s, s.button, alive);
    s.deck = C.shuffle(deckFor(s.opts), s.rng);
    s.board = []; s.result = null; s.auto = 0; s.winner = null;
    s.board2 = null; s.shared = 0; s.straddleSeat = null; s.bbAnte = 0; s.bomb = 0; s.discarded = false; s.fullTo = null; s.noCap = false;
    let seat = s.button;
    for (let i = 0; i < count * s.opts.hole; i++) { seat = nextSeat(s, seat, alive); s.players[seat].hole.push(s.deck.pop()); }
    for (const p of s.players) if (!p.out) p.hole.sort((a, b) => rv(b) - rv(a));
    const dead = (p, a) => { a = Math.min(a, p.chips); p.chips -= a; p.total += a; if (!p.chips) p.allIn = true; return a; };
    // A bomb pot: everyone antes two big blinds, there are no blinds, and the cards go straight to the flop.
    if (s.opts.bomb) {
      s.sinceBomb = (s.sinceBomb || 0) + 1;
      if (s.sinceBomb >= (s.opts.bomb === 'orbit' ? count : s.opts.bomb)) {
        s.sinceBomb = 0; s.bomb = 2 * s.bb; s.ante = 0; s.sbSeat = null; s.bbSeat = null;
        for (const p of s.players) if (!p.out) dead(p, s.bomb);
        s.currentBet = 0; s.minRaise = s.bb; s.phase = 'preflop'; s.raises = 0;
        log(s, `Hand ${s.handNo}: A Bomb Pot, Everyone Antes ${s.bomb}, ${s.names[s.button]} Has the Button`);
        s.turn = null; s.auto = 900;
        if (s.opts.discard === 'deal') startDiscard(s, 'deal');
        return;
      }
    }
    // Antes are dead money: they go in the pot but do not count towards calling the blind.
    s.ante = s.opts.ante === 'bb' ? 0 : Math.round(s.opts.ante * s.sb);
    if (s.ante) for (const p of s.players) if (!p.out) dead(p, s.ante);
    // Heads-up, the button posts the small blind and acts first before the flop.
    s.sbSeat = count === 2 ? s.button : nextSeat(s, s.button, alive);
    s.bbSeat = nextSeat(s, s.sbSeat, alive);
    put(s, s.sbSeat, s.sb); put(s, s.bbSeat, s.bb);
    // The big blind antes for everyone: one big blind more, dead, after the blind itself.
    // Kept apart from what they staked, or it would be a bet nobody matched and come back to them.
    if (s.opts.ante === 'bb') { const p = s.players[s.bbSeat]; s.bbAnte = Math.min(s.bb, p.chips); p.chips -= s.bbAnte; if (!p.chips) p.allIn = true; }
    s.currentBet = s.bb; s.minRaise = s.bb; s.phase = 'preflop'; s.raises = 1;
    // The straddle: under the gun puts in two big blinds (if that leaves them chips to play with), and
    // acts last before the flop. Never heads-up, where there is nobody under the gun.
    if (s.opts.straddle === 'utg' && count >= 3) {
      const utg = nextSeat(s, s.bbSeat, alive);
      if (s.players[utg].chips > 2 * s.bb) { put(s, utg, 2 * s.bb); s.straddleSeat = utg; s.currentBet = 2 * s.bb; s.minRaise = 2 * s.bb; s.raises = 2; }
    }
    const extra = (s.bbAnte ? `, Big Blind Ante ${s.bbAnte}` : '') + (s.straddleSeat != null ? `, ${s.names[s.straddleSeat]} Straddles ${2 * s.bb}` : '');
    log(s, `Hand ${s.handNo}: Blinds ${s.sb}/${s.bb}${s.ante ? `, Ante ${s.ante}` : ''}${extra}, ${s.names[s.button]} Has the Button`);
    if (s.opts.discard === 'deal') return startDiscard(s, 'deal'); // Pineapple: a card thrown away before any betting
    firstToAct(s);
  }
  function firstToAct(s) {
    s.turn = s.straddleSeat != null ? s.straddleSeat : s.bbSeat;
    moveOn(s);
  }

  // Throwing away a hole card (Pineapple): everyone still in chooses one at once, unseen. `from` is
  // the street it comes after ('deal': straight after the deal, before any betting), where the hand
  // goes on from once all have chosen.
  function startDiscard(s, from) {
    s.discardFrom = from; s.phase = 'discard'; s.turn = null; s.auto = 0;
    for (const p of s.players) { p.toss = !p.out && !p.folded && p.hole.length > 1; p.tossed = null; }
  }
  function endDiscard(s) {
    s.discarded = true;
    for (const p of s.players) p.tossed = null;
    log(s, 'Everyone Has Thrown Away a Card');
    const from = s.discardFrom;
    s.phase = from === 'deal' ? 'preflop' : from;
    if (from === 'deal' && !s.bomb) return firstToAct(s);
    s.turn = null; s.auto = 700; // on to the next street
  }
  // Is a discard due once the betting on this street is over?
  const discardDue = (s) => !s.discarded && DISCARDS.includes(s.opts.discard) && s.opts.discard === s.phase;

  // After an action (or the blinds): find who acts next, or close the betting round.
  function moveOn(s) {
    const inHand = s.players.filter((p) => !p.out && !p.folded);
    if (inHand.length === 1) return finish(s, false);
    const actors = s.players.filter(canAct);
    let settled = actors.every((p) => p.acted && p.bet === s.currentBet);
    if (!settled && actors.length <= 1) {
      // A lone player with chips only has to act if an all-in bet is still above theirs.
      const top = Math.max(0, ...s.players.filter((p) => !canAct(p) && !p.folded && !p.out).map((p) => p.bet));
      settled = actors.every((p) => p.bet >= top);
    }
    if (settled) { s.turn = null; s.auto = 900; return; }
    s.turn = nextSeat(s, s.turn, (p) => canAct(p) && !(p.acted && p.bet === s.currentBet));
  }

  // Fixed-limit bet: one big blind before and on the flop, two on the turn and river. (Stud and Draw,
  // in stud.js, set the street's own bet as betUnit.)
  const betSize = (s) => s.betUnit || (s.phase === 'turn' || s.phase === 'river' ? s.bb * 2 : s.bb);

  // Fixed-limit, the bet the next raise is counted from: where the last whole bet or raise left it.
  // After an all-in of less than half a bet that stays below the bet (fullTo), so the next player
  // may complete it; after one of half a bet or more, it is a whole bet, and fullTo is above the bet.
  const fullBase = (s) => (s.opts.limit === 'fixed' && s.fullTo != null ? s.fullTo : s.currentBet);

  function limits(s, seat) {
    const p = s.players[seat];
    const toCall = Math.max(0, s.currentBet - p.bet);
    const stack = p.bet + p.chips, pot = potTotal(s), kind = s.opts.limit;
    const others = s.players.some((q) => q !== p && canAct(q));
    let minTo = s.currentBet + s.minRaise, maxTo = stack;
    if (kind === 'pot') maxTo = Math.min(stack, s.currentBet + pot + toCall); // call, then raise by the pot
    if (kind === 'fixed') { minTo = fullBase(s) + betSize(s); maxTo = Math.min(stack, minTo); }
    minTo = Math.min(minTo, maxTo);
    const L = {
      toCall: Math.min(toCall, p.chips), canCheck: toCall === 0,
      // (Fixed-limit, a bet and three raises, unless only two could still act when the cap came: noCap.)
      canRaise: !p.capped && others && stack > s.currentBet && !(kind === 'fixed' && s.raises >= RAISE_CAP && !s.noCap),
      minTo, maxTo, pot, isBet: s.currentBet === 0, fixed: kind === 'fixed',
    };
    if (kind === 'fixed' && fullBase(s) < s.currentBet) L.complete = true; // completing a short all-in bet or raise
    return L;
  }

  // Fixed-limit, after a bet or raise to `to` from fullBase `base`: the level the betting now stands at
  // (fullTo), and whether the raise cap is lifted, as it is when only two players could still act once
  // it was reached. Shared with stud.js.
  function counted(s, to, base, full, unit) {
    if (s.opts.limit !== 'fixed') return;
    const level = full ? Math.max(to, base + unit) : base;
    s.fullTo = level !== to ? level : null;
    if (full && s.raises === RAISE_CAP) s.noCap = s.players.filter(canAct).length <= 2;
  }

  // The card thrown away can be taken back while the table is still waiting on somebody else's (nobody
  // has seen it, and nothing happens until the last player has chosen). The room lets this one move
  // through from a player it is not waiting on, as Hearts's cards passed and Ready in Shed.
  const mayAlso = (s, seat, a) => s.phase === 'discard' && !!s.players[seat] && !!s.players[seat].tossed && !!a && a.type === 'undiscard';

  function act(s, seat, a) {
    if (a && a.type === 'undiscard') {
      const p = s.players[seat];
      if (s.phase !== 'discard' || !p || !p.tossed) throw new Error('You Have No Card to Take Back');
      p.hole.splice(Math.min(p.tossed.at, p.hole.length), 0, p.tossed.card); p.tossed = null; p.toss = true;
      return;
    }
    if (s.phase === 'discard') {
      const p = s.players[seat];
      if (!p || !p.toss) throw new Error('You Have Already Thrown Away a Card');
      if (!a || a.type !== 'discard' || !p.hole.includes(a.card)) throw new Error('Choose One of Your Cards to Throw Away');
      const at = p.hole.indexOf(a.card);
      p.hole.splice(at, 1); p.toss = false; p.tossed = { card: a.card, at }; // (kept until all have chosen: see mayAlso)
      if (!s.players.some((q) => q.toss)) endDiscard(s);
      return;
    }
    if (s.turn !== seat || !STREETS.includes(s.phase)) throw new Error('It Is Not Your Turn');
    const p = s.players[seat], name = s.names[seat];
    const toCall = Math.max(0, s.currentBet - p.bet);
    if (a.type === 'call' && toCall === 0) a = { type: 'check' };
    if (a.type === 'fold') {
      p.folded = true; log(s, `${name} Folds`);
      p.did = 'Fold';
    } else if (a.type === 'check') {
      if (toCall > 0) throw new Error('You Cannot Check: there is a bet to call.');
      log(s, `${name} Checks`);
      p.did = 'Check';
    } else if (a.type === 'call') {
      const paid = put(s, seat, toCall);
      log(s, `${name} Calls ${paid}${p.allIn ? ' and Is All-In' : ''}`);
      p.did = p.allIn ? 'All-In' : `Call ${paid}`;
    } else if (a.type === 'raise') {
      const L = limits(s, seat), to = Math.floor(Number(a.amount));
      if (!L.canRaise) throw new Error('You Cannot Raise Here');
      if (!(to >= L.minTo && to <= L.maxTo)) throw new Error(`A Raise Must Be Between ${L.minTo} and ${L.maxTo}`);
      // (A fixed-limit raise is always a full one, the straddle's two big blinds before the flop included.
      // Fixed-limit, an all-in of half a bet or more counts as a whole bet or raise, as Robert's Rules have it.)
      const fixed = s.opts.limit === 'fixed', allIn = to === p.bet + p.chips, base = fullBase(s);
      const size = to - base, full = fixed ? !allIn || size * 2 >= betSize(s) : size >= s.minRaise, opening = s.currentBet === 0;
      put(s, seat, to - p.bet);
      // A full raise reopens the betting; a short all-in only asks the others to call.
      for (const q of s.players) {
        if (q === p || !canAct(q)) continue;
        // (A short all-in reopens it for a player who has acted only once the bets since they acted
        // add up to a full raise: a whole bet in fixed-limit.)
        if (full) { q.acted = false; q.capped = false; } else if (q.acted || q.capped) { q.acted = false; q.capped = to - (q.faced != null ? q.faced : q.bet) < (fixed ? betSize(s) : s.minRaise); }
      }
      if (full && !fixed) s.minRaise = size;
      s.currentBet = to;
      if (full || !fixed) s.raises++; // (fixed-limit, a short all-in is not counted towards the cap)
      counted(s, to, base, full, betSize(s));
      const how = L.complete && to === base + betSize(s) ? ['Completes to', 'Complete to'] : opening ? ['Bets', 'Bet'] : ['Raises to', 'Raise to'];
      log(s, `${name} ${how[0]} ${to}${p.allIn ? ' and Is All-In' : ''}`);
      p.did = p.allIn ? 'All-In' : `${how[1]} ${to}`;
    } else {
      throw new Error('Unknown Move');
    }
    p.acted = true; p.faced = s.currentBet; // the bet they last faced, for short all-ins after
    moveOn(s);
  }

  // Timed step between betting rounds: deal the next street, or go to showdown.
  function advance(s) {
    s.auto = 0;
    if (s.phase === 'discard') return; // (waiting on the players)
    if (discardDue(s)) return startDiscard(s, s.phase);
    if (s.phase === 'river') return finish(s, true);
    for (const p of s.players) { p.bet = 0; p.acted = false; p.capped = false; p.faced = null; p.did = null; }
    s.currentBet = 0; s.minRaise = s.bb; s.raises = 0; s.fullTo = null; s.noCap = false;
    // Run it twice: once nobody can bet any more before the river, the rest of the board is dealt
    // twice, without burning (so that it always fits in the deck), and each pot is split between them.
    const inHand = s.players.filter((p) => !p.out && !p.folded).length;
    if (s.opts.runout === 'twice' && !s.board2 && inHand > 1 && s.players.filter(canAct).length <= 1 && s.deck.length >= 2 * (5 - s.board.length)) {
      s.board2 = s.board.slice(); s.shared = s.board.length;
      log(s, 'All-In: The Board Is Run Twice');
    }
    const had = s.board.length;
    if (s.board2) {
      const k = s.phase === 'preflop' ? 3 : 1;
      for (let i = 0; i < k; i++) s.board.push(s.deck.pop());
      for (let i = 0; i < k; i++) s.board2.push(s.deck.pop());
      s.phase = s.phase === 'preflop' ? 'flop' : s.phase === 'flop' ? 'turn' : 'river';
    } else {
      s.deck.pop(); // burn
      if (s.phase === 'preflop') { s.board.push(s.deck.pop(), s.deck.pop(), s.deck.pop()); s.phase = 'flop'; }
      else { s.board.push(s.deck.pop()); s.phase = s.phase === 'flop' ? 'turn' : 'river'; }
    }
    // The cards that came, written down as they come: "Flop: 9♥ 3♠ K♣", "Turn: J♦". (The log said who
    // bet and who won, and never on what: a hand could not be followed afterwards.)
    const street = { flop: 'Flop', turn: 'Turn', river: 'River' }[s.phase], came = (b) => b.slice(had).map(C.label).join(' ');
    log(s, s.board2 ? `${street}: ${came(s.board)} on the First Board, ${came(s.board2)} on the Second` : `${street}: ${came(s.board)}`);
    if (s.players.filter(canAct).length <= 1) { s.turn = null; s.auto = 1300; return; } // all-in: run the board out
    s.turn = nextSeat(s, s.button, canAct);
  }

  // Split the money into a main pot and side pots by how much each player put in.
  function sidePots(s) {
    const contrib = s.players.map((p) => p.total);
    const pots = [];
    for (;;) {
      const live = [];
      s.players.forEach((p, i) => { if (!p.folded && contrib[i] > 0) live.push(i); });
      if (!live.length) break;
      const level = Math.min(...live.map((i) => contrib[i]));
      let amount = 0;
      for (let i = 0; i < s.n; i++) { const t = Math.min(contrib[i], level); amount += t; contrib[i] -= t; }
      const last = pots[pots.length - 1];
      if (last && last.eligible.join() === live.join()) last.amount += amount;
      else pots.push({ amount, eligible: live });
    }
    const rest = contrib.reduce((a, b) => a + b, 0);
    if (rest && pots.length) pots[pots.length - 1].amount += rest;
    // The big blind ante is dead money in the main pot, which even the shortest stack can win.
    if (s.bbAnte && pots.length) pots[0].amount += s.bbAnte;
    return pots;
  }

  // A bet nobody could match: the last side pot, when only one player is left in it, holds what they
  // put in above everyone else, which goes back to them; any of it that a player who folded had put in
  // (dead money) is won. The part that goes back, or 0.
  function unmatched(s, pots) {
    const last = pots[pots.length - 1];
    if (pots.length < 2 || last.eligible.length !== 1) return 0;
    const i = last.eligible[0], others = Math.max(0, ...s.players.map((p, j) => (j === i ? 0 : p.total)));
    return Math.max(0, Math.min(last.amount, s.players[i].total - others));
  }

  // The pot as the table shows it: once the betting is over, a bet nobody could match is not part
  // of it (it goes back to whoever made it).
  function shownPot(s) {
    // (The throw before any betting is not the end of a round: the blinds are still to be called.)
    if (s.turn != null || (s.phase === 'discard' && s.discardFrom === 'deal' && !s.bomb)) return potTotal(s);
    const pots = sidePots(s);
    return pots.reduce((t, p) => t + p.amount, 0) - unmatched(s, pots);
  }

  // The pots while someone is all-in, main pot first, for the table to show beside the total: null
  // with only one pot. (A bet above everyone else's that nobody has matched is no pot of its own.)
  function potsShown(s) {
    if (!s.players.some((p) => p.allIn && !p.folded && !p.out)) return null;
    const pots = sidePots(s);
    while (pots.length > 1 && pots[pots.length - 1].eligible.length === 1) pots.pop();
    return pots.length > 1 ? pots.map((p) => p.amount) : null;
  }

  // The five cards that make a hand worth `sc`, from `cards` (the first five found), for the table to
  // light at a showdown. value: how five cards are worth; hole: Omaha-style, how many of the cards are
  // the player's own, of which exactly two must play.
  function fiveOf(cards, sc, value, hole) {
    const pick = [];
    let found = null;
    const walk = (start) => {
      if (found) return;
      if (pick.length === 5) {
        if ((!hole || pick.filter((i) => i < hole).length === 2) && cmp(value(pick.map((i) => cards[i])), sc) === 0) found = pick.map((i) => cards[i]);
        return;
      }
      for (let i = start; i < cards.length; i++) { pick.push(i); walk(i + 1); pick.pop(); }
    };
    if (cards.length >= 5) walk(0);
    return found;
  }
  // At a showdown with one board and no low half: the cards that play for each player who won a pot.
  function litCards(s) {
    const r = s.result;
    if (!r || !r.showdown || r.hands2 || r.lows || s.board.length < 5) return null;
    const out = {};
    for (const p of r.pots) {
      if (p.returned) continue;
      for (const i of p.winners) {
        if (out[i]) continue;
        const hole = s.players[i].hole, o = s.opts;
        out[i] = fiveOf(hole.concat(s.board), best(o, hole, s.board), (five) => evaluate(five, s.short), o.exactlyTwo ? hole.length : 0) || [];
      }
    }
    return out;
  }

  // What a player has come to: their chips, less what they were staked again when buying back in.
  const score = (s, i) => s.players[i].chips - (s.rebuys ? s.rebuys[i] : 0) * s.opts.chips;
  const BOARD_WORD = ['', ' on the First Board', ' on the Second Board'];
  // A pot's name where a hand has more than one to win, as the table names them while it is played:
  // "the Main Pot", "the Side Pot", or "Side Pot 2" of several.
  const potName = (k, count) => (k === 0 ? 'the Main Pot' : count > 2 ? `Side Pot ${k}` : 'the Side Pot');

  function finish(s, showdown) {
    s.turn = null; s.auto = 0;
    const inHand = [];
    s.players.forEach((p, i) => { if (!p.out && !p.folded) inHand.push(i); });
    const result = { showdown, shown: showdown ? inHand : [], pots: [], hands: {} };
    // Run twice: a score and a hand named for each player on each board.
    const boards = showdown && s.board2 ? [s.board, s.board2] : [s.board];
    const scores = boards.map(() => ({}));
    let names = []; // each board's hands, named together (see describeAll)
    // Hi-Lo: each player's low on each board (null for none), named in result.lows (and lows2).
    const hilo = s.opts.split === 'hilo', lows = boards.map(() => ({}));
    if (boards.length > 1) { result.hands2 = {}; result.took = {}; } // took: what each won from both boards together
    if (showdown && hilo) { result.lows = {}; if (boards.length > 1) result.lows2 = {}; }
    if (showdown) {
      for (const i of inHand) {
        boards.forEach((b, k) => { scores[k][i] = best(s.opts, s.players[i].hole, b); if (hilo) lows[k][i] = lowOf(s.opts, s.players[i].hole, b); });
        if (hilo) result.lows[i] = lows[0][i] ? describeLow(lows[0][i]) : null;
        if (result.lows2) result.lows2[i] = lows[1][i] ? describeLow(lows[1][i]) : null;
      }
      names = scores.map((sc) => describeAll(sc, s.short));
      Object.assign(result.hands, names[0]);
      if (result.hands2) Object.assign(result.hands2, names[1]);
    }
    // Chips to the winners of a pot or part of one: odd chips go to the first winner clockwise from
    // the button. `extra` marks a Hi-Lo share (half: 'high' or 'low', scoop, noLow).
    // (`pot`: which pot, where more than one is won: 0 the main pot, 1 the first side pot. See potName.)
    let potNo = null, potCount = 0;
    const pay = (amount, winners, board, how, extra, verb) => {
      const order = winners.slice().sort((a, b) => ((a - s.button - 1 + s.n) % s.n) - ((b - s.button - 1 + s.n) % s.n));
      const share = Math.floor(amount / order.length);
      let odd = amount - share * order.length;
      for (const i of order) { s.players[i].chips += share + (odd > 0 ? 1 : 0); if (result.took) result.took[i] = (result.took[i] || 0) + share + (odd > 0 ? 1 : 0); odd--; }
      result.pots.push(Object.assign(board ? { amount, winners, returned: false, board } : { amount, winners, returned: false }, potNo != null ? { pot: potNo, of: potCount } : null, extra));
      const who = winners.map((i) => s.names[i]).join(' and ');
      const which = potNo != null ? `${potName(potNo, potCount)}, ` : '';
      log(s, `${who} ${verb || (winners.length > 1 ? 'Split' : 'Wins')} ${which}${amount}${BOARD_WORD[board || 0]}${how}`);
    };
    // One pot (or half of one, run twice) to its best hands. Hi-Lo, half to the best high hand and half
    // to the best low (the odd chip to the high half), each half shared by any who tie for it, so a
    // pot can be quartered; with no low, the high hand takes it all, and one player best both ways scoops.
    const award = (amount, eligible, k, board) => {
      const sc = scores[k];
      let winners = eligible;
      if (showdown && eligible.length > 1) {
        const top = eligible.reduce((b, i) => (cmp(sc[i], sc[b]) > 0 ? i : b));
        winners = eligible.filter((i) => cmp(sc[i], sc[top]) === 0);
      }
      const how = showdown && eligible.length > 1 ? ` With ${aHand(names[k][winners[0]])}` : '';
      if (!hilo || !showdown || eligible.length < 2) return pay(amount, winners, board, how);
      const lw = lows[k], lowers = eligible.filter((i) => lw[i]);
      if (!lowers.length) return pay(amount, winners, board, how + ': No Low Hand', { noLow: true });
      const lo = lowers.reduce((b, i) => (cmpLow(lw[i], lw[b]) > 0 ? i : b));
      const lowWinners = lowers.filter((i) => cmp(lw[i], lw[lo]) === 0), lowName = describeLow(lw[lo]);
      if (lowWinners.join() === winners.join()) return pay(amount, winners, board, `${how} and ${lowName}`, { scoop: true }, winners.length > 1 ? 'Split' : 'Scoops');
      const half = Math.floor(amount / 2);
      pay(amount - half, winners, board, how, { half: 'high' });
      pay(half, lowWinners, board, ` With ${lowName}`, { half: 'low' });
    };
    const pots = sidePots(s);
    // (How many pots there are to win: a last pot that only one player is in for is their own bet, given back.)
    potCount = pots.filter((pot, idx) => !(pot.eligible.length === 1 && pots.length > 1 && idx > 0)).length;
    // The cards shown, for the log: "Clara Shows K♠ 10♠".
    if (showdown) for (const i of inHand) log(s, `${s.names[i]} Shows ${s.players[i].hole.map(C.label).join(' ')}`);
    pots.forEach((pot, idx) => {
      potNo = potCount > 1 ? idx : null;
      // A bet nobody could match is not won: it goes back, and the table is told so. (Any of that
      // pot that came from a player who folded is won, as a pot of its own.)
      if (pot.eligible.length === 1 && pots.length > 1 && idx > 0) {
        const back = unmatched(s, pots);
        if (pot.amount > back) award(pot.amount - back, pot.eligible, 0, 0);
        if (!back) return;
        s.players[pot.eligible[0]].chips += back;
        result.pots.push({ amount: back, winners: pot.eligible, returned: true });
        return log(s, `${s.names[pot.eligible[0]]} Gets ${back} Back: Nobody Could Match the Bet`);
      }
      // Run twice, half of each pot goes with each board (the odd chip with the first).
      if (boards.length > 1 && pot.eligible.length > 1) {
        const half = Math.floor(pot.amount / 2);
        award(pot.amount - half, pot.eligible, 0, 1);
        award(half, pot.eligible, 1, 2);
      } else award(pot.amount, pot.eligible, 0, 0);
    });
    s.result = result;
    const buying = s.opts.rebuy === 'buy';
    // (Whoever has lost their last chip is written down as out: only buying back in was.)
    s.players.forEach((p, i) => { if (!buying && !p.out && p.chips === 0) { p.out = true; log(s, `${s.names[i]} Is Out`); } p.bet = 0; });
    if (buying) {
      // Buying back in, nobody goes out: the game runs to its length, and whoever has come furthest wins.
      if (s.handNo >= s.opts.hands) {
        const top = Math.max(...s.players.map((p, i) => score(s, i)));
        s.winners = s.players.map((p, i) => i).filter((i) => score(s, i) === top);
        s.phase = 'gameOver'; s.winner = s.winners[0];
        log(s, `${s.winners.map((i) => s.names[i]).join(' and ')} ${s.winners.length > 1 ? 'Share' : 'Wins'} the Game`);
      } else s.phase = 'handOver';
      return;
    }
    const left = s.players.filter((p) => !p.out);
    if (left.length === 1) {
      s.phase = 'gameOver'; s.winner = s.players.indexOf(left[0]);
      log(s, `${s.names[s.winner]} Wins the Game`);
    } else {
      s.phase = 'handOver';
    }
  }

  function next(s) { if (s.phase === 'handOver') startHand(s); }
  function pending(s) {
    if (s.phase === 'discard') return s.players.map((p, i) => (p.toss ? i : -1)).filter((i) => i >= 0);
    return s.turn != null && STREETS.includes(s.phase) ? [s.turn] : [];
  }

  function view(s, seat) {
    const shown = s.result ? s.result.shown : [];
    const me = s.players[seat];
    return {
      game: 'poker', opts: s.opts, phase: s.phase, handNo: s.handNo, board: s.board, pot: shownPot(s), ante: s.ante,
      button: s.button, sbSeat: s.sbSeat, bbSeat: s.bbSeat, sb: s.sb, bb: s.bb,
      board2: s.board2 || null, shared: s.shared || 0, straddleSeat: s.straddleSeat != null ? s.straddleSeat : null, bbAnte: s.bbAnte || 0, bomb: s.bomb || 0,
      rebuys: s.opts.rebuy === 'buy' && s.rebuys ? s.rebuys : null, hands: s.opts.rebuy === 'buy' ? s.opts.hands : null,
      turn: s.turn, currentBet: s.currentBet,
      players: s.players.map((p, i) => Object.assign({
        chips: p.chips, bet: p.bet, folded: p.folded, allIn: p.allIn, out: p.out, cards: p.hole.length,
        hole: i === seat || shown.includes(i) ? p.hole : null, did: p.did || null, // (did: what they did last this betting round)
      }, p.toss ? { toss: true } : null, i === seat && p.tossed && s.phase === 'discard' ? { tossed: p.tossed.card } : null)), // (toss: still to choose a card to throw away; tossed: their own card thrown away, which they can still take back)
      actions: seat === s.turn && pending(s).length ? limits(s, seat) : null,
      myHand: me && s.opts.tellHand !== false && me.hole.length && !me.folded && s.board.length >= 3 ? (s.result && s.result.showdown && s.result.hands[seat]) || describe(best(s.opts, me.hole, s.board), s.short) : null, // (at a showdown as the table reads it, kicker and all)
      myHand2: me && s.opts.tellHand !== false && me.hole.length && !me.folded && s.board2 && s.board2.length >= 3 ? (s.result && s.result.showdown && s.result.hands2 && s.result.hands2[seat]) || describe(best(s.opts, me.hole, s.board2), s.short) : null,
      // Hi-Lo: the low you hold, if any, on each board.
      myLow: s.opts.split === 'hilo' && me && s.opts.tellHand !== false && me.hole.length && !me.folded && s.board.length >= 3 ? lowText(s.opts, me.hole, s.board) : null,
      myLow2: s.opts.split === 'hilo' && me && s.opts.tellHand !== false && me.hole.length && !me.folded && s.board2 && s.board2.length >= 3 ? lowText(s.opts, me.hole, s.board2) : null,
      result: s.result, winner: s.winner, winners: s.winners || (s.winner != null ? [s.winner] : null), log: s.log.slice(-60),
      // The main and side pots while someone is all-in; at a showdown, the cards that play for each winner.
      pots: s.result ? null : potsShown(s), lit: litCards(s),
    };
  }

  // ---------- bot ----------

  // Monte Carlo chance of winning against `opps` random hands (`dead`: cards out of play that only
  // this player knows of, as one thrown away). Hi-Lo, the share of the pot expected: half for the
  // best high hand and half for the best low, or all of it to the high hand when nobody has a low.
  function equity(o, hole, board, opps, iters, rng, dead) {
    const known = new Set(hole.concat(board, dead || []));
    const rest = deckFor(o).filter((c) => !known.has(c));
    const nh = hole.length, toCome = 5 - board.length, need = toCome + opps * nh;
    let win = 0;
    for (let it = 0; it < iters; it++) {
      for (let i = 0; i < need; i++) {
        const j = i + Math.floor(rng() * (rest.length - i));
        const t = rest[i]; rest[i] = rest[j]; rest[j] = t;
      }
      const b = board.concat(rest.slice(0, toCome));
      const mine = best(o, hole, b);
      if (o.split === 'hilo') { win += hiLoShare(o, hole, b, mine, rest, toCome, nh, opps); continue; }
      let beaten = false, ties = 0;
      for (let i = 0, k = toCome; i < opps; i++, k += nh) {
        const c = cmp(best(o, rest.slice(k, k + nh), b), mine);
        if (c > 0) { beaten = true; break; }
        if (c === 0) ties++;
      }
      if (!beaten) win += 1 / (ties + 1);
    }
    return win / iters;
  }
  function hiLoShare(o, hole, b, mine, rest, from, nh, opps) {
    const myLow = lowOf(o, hole, b);
    let hiBeaten = false, hiTies = 0, loBeaten = false, loTies = 0, anyLow = !!myLow;
    for (let i = 0, k = from; i < opps; i++, k += nh) {
      const theirs = rest.slice(k, k + nh), c = cmp(best(o, theirs, b), mine);
      if (c > 0) hiBeaten = true; else if (c === 0) hiTies++;
      if (loBeaten || (anyLow && !myLow)) continue;
      const l = lowOf(o, theirs, b);
      if (!l) continue;
      anyLow = true;
      if (myLow) { const d = cmpLow(l, myLow); if (d > 0) loBeaten = true; else if (d === 0) loTies++; }
    }
    const hi = hiBeaten ? 0 : 1 / (hiTies + 1);
    if (!anyLow) return hi;
    return hi / 2 + (myLow && !loBeaten ? 0.5 / (loTies + 1) : 0);
  }

  // The card to throw away (Pineapple): whichever leaves the hand most likely to win, each choice
  // tried against the same random deals so that the luck of the draw does not decide between them.
  function tossFor(s, seat) {
    const p = s.players[seat], o = s.opts;
    const opps = Math.max(1, s.players.filter((q, i) => i !== seat && !q.out && !q.folded).length);
    const simOpps = s.board.length ? opps : Math.max(1, Math.round(opps / 2));
    const seed = Math.floor(s.rng() * 4294967296), iters = o.exactlyTwo ? 40 : 150;
    const boards = s.board2 ? [s.board, s.board2] : [s.board];
    let top = p.hole[p.hole.length - 1], most = -1;
    for (const c of p.hole) {
      const kept = p.hole.filter((x) => x !== c);
      let eq = 0;
      boards.forEach((b, k) => { eq += equity(o, kept, b, simOpps, iters, C.seeded(seed), [c].concat(boards[1 - k] || [])); });
      if (eq > most) { most = eq; top = c; }
    }
    return top;
  }

  function bot(s, seat) {
    if (s.phase === 'discard') return { type: 'discard', card: tossFor(s, seat) };
    const p = s.players[seat], L = limits(s, seat), rng = s.rng;
    const opps = s.players.filter((q, i) => i !== seat && !q.out && !q.folded).length;
    const pre = s.board.length === 0;
    const simOpps = pre ? Math.max(1, Math.round(opps / 2)) : opps; // most players fold before the flop
    // (six hole cards make fifteen pairs to try against each board: fewer deals are tried)
    const eq = equity(s.opts, p.hole, s.board, simOpps, s.opts.exactlyTwo ? (p.hole.length > 5 ? 40 : 60) : 150, rng) + s.style[seat];
    const fair = 1 / (simOpps + 1);
    const decent = fair + (1 - fair) * 0.2, strong = fair + (1 - fair) * 0.42, monster = fair + (1 - fair) * 0.68;
    const r = rng();
    const raise = (frac) => {
      let to = s.currentBet + Math.max(s.minRaise, Math.round((L.pot * frac) / s.sb) * s.sb);
      if (to >= L.maxTo * 0.75) to = L.maxTo;
      return { type: 'raise', amount: Math.max(L.minTo, Math.min(L.maxTo, to)) };
    };
    if (L.toCall === 0) {
      if (L.canRaise) {
        if (eq > monster) return r < 0.8 ? raise(0.75) : { type: 'check' };
        if (eq > strong && r < 0.75) return raise(0.6);
        if (eq > decent && r < 0.35) return raise(0.4);
        if (r < 0.06) return raise(0.5); // the occasional bluff
      }
      return { type: 'check' };
    }
    const odds = L.toCall / (L.pot + L.toCall);
    const big = L.toCall > L.pot * 0.6 || L.toCall > p.chips * 0.4;
    let margin = big ? 0.12 : 0.04;
    // Cheap to see a flop: no more than the blind, or the straddle where there is one. (In a bomb
    // pot nobody bets before the flop, and the bot weighs its hand against everyone still in.)
    if (pre && L.toCall <= (s.straddleSeat != null ? 2 * s.bb : s.bb)) margin = -0.08;
    if (L.canRaise && eq > monster && r < 0.7) return raise(0.8);
    if (L.canRaise && eq > strong && r < 0.3 && !big) return raise(0.6);
    if (eq - margin >= odds) return { type: 'call' };
    return { type: 'fold' };
  }

  // The move made for a player whose time has run out: never puts their chips in.
  function idleMove(s, seat) {
    if (s.phase === 'discard') return bot(s, seat); // a card has to go: the computer's choice
    const L = view(s, seat).actions;
    return L && L.canCheck ? { type: 'check' } : { type: 'fold' };
  }

  // A move in a few words, for telling a returning player what was played in their name.
  function say(s, seat, a) {
    const p = s.players[seat], toCall = Math.max(0, s.currentBet - p.bet);
    if (a.type === 'discard') return `Threw Away the ${C.label(a.card)}`;
    if (a.type === 'fold') return 'Folded';
    if (a.type === 'check' || (a.type === 'call' && !toCall)) return 'Checked';
    if (a.type === 'call') return toCall >= p.chips ? `Called ${p.chips}, All-In` : `Called ${toCall}`;
    if (a.type === 'raise') {
      // (Worded as the log words it: "Completed" only for a raise to the whole bet.)
      const L = limits(s, seat), whole = L.complete && Number(a.amount) === fullBase(s) + betSize(s);
      return (whole ? 'Completed to ' : s.currentBet === 0 ? 'Bet ' : 'Raised to ') + a.amount + (a.amount >= p.bet + p.chips ? ', All-In' : '');
    }
    return null;
  }
  const handName = (s) => 'Hand ' + s.handNo;

  // Decisions that get a longer turn clock: a bet to call of half the pot or more (and at least
  // four big blinds), or one that takes 40% or more of the player's chips.
  function slow(s, seat) {
    if (s.phase === 'discard') return false;
    const p = s.players[seat], L = limits(s, seat);
    if (!L.toCall) return false;
    const before = L.pot - L.toCall; // roughly the pot the bet was made into
    return (L.toCall >= 4 * s.bb && L.toCall * 2 >= before) || L.toCall * 5 >= p.chips * 2;
  }

  return {
    id: 'poker', name: 'Poker', minPlayers: 2, maxPlayers: 8, defaults, PRESETS, normalise,
    limits, put, nextSeat, canAct, shownPot, unmatched, blindMult, fullBase, counted, potsShown, fiveOf, // (the betting, for Stud and Draw: stud.js)
    seats: maxSeats, create, act, mayAlso, advance, next, pending, view, bot, idleMove, slow, say, handName,
    evaluate, best, cmp, describe, describeAll, aHand, sidePots, equity, score, lowOf, cmpLow, describeLow,
  };
});
