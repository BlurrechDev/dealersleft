// Community-card poker for 2–8 players, with side pots and a simple equity-driven bot.
// Texas Hold'em, Limit Hold'em, Pot-Limit Omaha and Short-Deck are presets over independent options:
// hole cards, whether exactly two must be used, the betting limit, the deck and antes.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).poker = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const { rv } = C;
  const STREETS = ['preflop', 'flop', 'turn', 'river'];
  const PRESETS = {
    holdem: { hole: 2, exactlyTwo: false, limit: 'no', deck: 'full', ante: 0 },
    limit: { hole: 2, exactlyTwo: false, limit: 'fixed', deck: 'full', ante: 0 },
    omaha: { hole: 4, exactlyTwo: true, limit: 'pot', deck: 'full', ante: 0 },
    shortdeck: { hole: 2, exactlyTwo: false, limit: 'no', deck: 'short', ante: 1 },
  };
  // guide: the poker hands, best to worst, a button on the table; tellHand: each player's own hand
  // named for them as it is made (and its cards marked). A table may turn either off.
  const BASE = { style: 'holdem', chips: 1000, sb: 10, blindsUp: 0, guide: true, tellHand: true };
  const defaults = Object.assign({}, BASE, PRESETS.holdem);
  const RAISE_CAP = 4; // fixed-limit: a bet and three raises per round

  function normalise(opts) {
    opts = opts || {};
    const o = Object.assign({}, BASE, PRESETS[opts.style] || PRESETS.holdem, opts);
    o.hole = Math.max(2, Math.min(5, Math.floor(o.hole) || 2));
    o.exactlyTwo = !!o.exactlyTwo;
    if (!['no', 'pot', 'fixed'].includes(o.limit)) o.limit = 'no';
    o.deck = o.deck === 'short' ? 'short' : 'full';
    o.ante = Math.max(0, Math.min(2, Number(o.ante) || 0)); // in small blinds
    o.chips = Math.max(100, Math.floor(o.chips) || 1000);
    o.sb = Math.max(1, Math.floor(o.sb) || 10);
    o.blindsUp = Math.max(0, Math.floor(o.blindsUp) || 0);
    o.guide = o.guide !== false; // (missing from a game saved before: on)
    o.tellHand = o.tellHand !== false;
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

    let flush = null;
    for (const s in bySuit) if (bySuit[s].length >= 5) flush = bySuit[s].sort((a, b) => b - a);
    if (flush) {
      const has = new Array(15).fill(false);
      for (const r of flush) has[r] = true;
      const sf = straightHigh(has);
      if (sf) return [8, sf];
    }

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

  // ---------- table state ----------

  const canAct = (p) => !p.out && !p.folded && !p.allIn;
  const potTotal = (s) => s.players.reduce((t, p) => t + p.total, 0);
  function log(s, text) { s.log.push(text); if (s.log.length > 80) s.log.shift(); }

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
      button: Math.floor(rng() * names.length), handNo: 0,
      style: names.map(() => (rng() - 0.5) * 0.1), // each bot leans a little loose or tight
    };
    startHand(s);
    return s;
  }

  function startHand(s) {
    s.handNo++;
    const mult = s.opts.blindsUp ? Math.pow(2, Math.floor((s.handNo - 1) / s.opts.blindsUp)) : 1;
    s.sb = s.opts.sb * mult; s.bb = s.sb * 2;
    for (const p of s.players) { p.hole = []; p.folded = false; p.allIn = false; p.bet = 0; p.total = 0; p.acted = false; p.capped = false; }
    const alive = (p) => !p.out;
    const count = s.players.filter(alive).length;
    s.button = nextSeat(s, s.button, alive);
    s.deck = C.shuffle(deckFor(s.opts), s.rng);
    s.board = []; s.result = null; s.auto = 0; s.winner = null;
    let seat = s.button;
    for (let i = 0; i < count * s.opts.hole; i++) { seat = nextSeat(s, seat, alive); s.players[seat].hole.push(s.deck.pop()); }
    for (const p of s.players) if (!p.out) p.hole.sort((a, b) => rv(b) - rv(a));
    // Antes are dead money: they go in the pot but do not count towards calling the blind.
    s.ante = Math.round(s.opts.ante * s.sb);
    if (s.ante) for (const p of s.players) if (!p.out) { const a = Math.min(s.ante, p.chips); p.chips -= a; p.total += a; if (!p.chips) p.allIn = true; }
    // Heads-up, the button posts the small blind and acts first before the flop.
    s.sbSeat = count === 2 ? s.button : nextSeat(s, s.button, alive);
    s.bbSeat = nextSeat(s, s.sbSeat, alive);
    put(s, s.sbSeat, s.sb); put(s, s.bbSeat, s.bb);
    s.currentBet = s.bb; s.minRaise = s.bb; s.phase = 'preflop'; s.raises = 1;
    log(s, `Hand ${s.handNo}: Blinds ${s.sb}/${s.bb}${s.ante ? `, Ante ${s.ante}` : ''}, ${s.names[s.button]} Has the Button`);
    s.turn = s.bbSeat;
    moveOn(s);
  }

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

  // Fixed-limit bet: one big blind before and on the flop, two on the turn and river.
  const betSize = (s) => (s.phase === 'turn' || s.phase === 'river' ? s.bb * 2 : s.bb);

  function limits(s, seat) {
    const p = s.players[seat];
    const toCall = Math.max(0, s.currentBet - p.bet);
    const stack = p.bet + p.chips, pot = potTotal(s), kind = s.opts.limit;
    const others = s.players.some((q) => q !== p && canAct(q));
    let minTo = s.currentBet + s.minRaise, maxTo = stack;
    if (kind === 'pot') maxTo = Math.min(stack, s.currentBet + pot + toCall); // call, then raise by the pot
    if (kind === 'fixed') { minTo = s.currentBet + betSize(s); maxTo = Math.min(stack, minTo); }
    minTo = Math.min(minTo, maxTo);
    return {
      toCall: Math.min(toCall, p.chips), canCheck: toCall === 0,
      canRaise: !p.capped && others && stack > s.currentBet && !(kind === 'fixed' && s.raises >= RAISE_CAP),
      minTo, maxTo, pot, isBet: s.currentBet === 0, fixed: kind === 'fixed',
    };
  }

  function act(s, seat, a) {
    if (s.turn !== seat || !STREETS.includes(s.phase)) throw new Error('It is not your turn');
    const p = s.players[seat], name = s.names[seat];
    const toCall = Math.max(0, s.currentBet - p.bet);
    if (a.type === 'call' && toCall === 0) a = { type: 'check' };
    if (a.type === 'fold') {
      p.folded = true; log(s, `${name} Folds`);
    } else if (a.type === 'check') {
      if (toCall > 0) throw new Error('You cannot check, there is a bet to call');
      log(s, `${name} Checks`);
    } else if (a.type === 'call') {
      const paid = put(s, seat, toCall);
      log(s, `${name} Calls ${paid}${p.allIn ? ' and Is All-In' : ''}`);
    } else if (a.type === 'raise') {
      const L = limits(s, seat), to = Math.floor(Number(a.amount));
      if (!L.canRaise) throw new Error('You cannot raise here');
      if (!(to >= L.minTo && to <= L.maxTo)) throw new Error(`Raise must be between ${L.minTo} and ${L.maxTo}`);
      const size = to - s.currentBet, full = size >= s.minRaise, opening = s.currentBet === 0;
      put(s, seat, to - p.bet);
      // A full raise reopens the betting; a short all-in only asks the others to call.
      for (const q of s.players) {
        if (q === p || !canAct(q)) continue;
        if (full) { q.acted = false; q.capped = false; } else if (q.acted) { q.acted = false; q.capped = true; }
      }
      if (full) s.minRaise = size;
      s.currentBet = to; s.raises++;
      log(s, `${name} ${opening ? 'Bets' : 'Raises to'} ${to}${p.allIn ? ' and Is All-In' : ''}`);
    } else {
      throw new Error('Unknown action');
    }
    p.acted = true;
    moveOn(s);
  }

  // Timed step between betting rounds: deal the next street, or go to showdown.
  function advance(s) {
    s.auto = 0;
    if (s.phase === 'river') return finish(s, true);
    for (const p of s.players) { p.bet = 0; p.acted = false; p.capped = false; }
    s.currentBet = 0; s.minRaise = s.bb; s.raises = 0;
    s.deck.pop(); // burn
    if (s.phase === 'preflop') { s.board.push(s.deck.pop(), s.deck.pop(), s.deck.pop()); s.phase = 'flop'; }
    else { s.board.push(s.deck.pop()); s.phase = s.phase === 'flop' ? 'turn' : 'river'; }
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
    return pots;
  }

  // The pot as the table shows it: once the betting is over, a bet nobody could match is not part
  // of it (it goes back to whoever made it).
  function shownPot(s) {
    if (s.turn != null) return potTotal(s);
    const pots = sidePots(s);
    return pots.reduce((t, p, i) => t + (p.eligible.length === 1 && pots.length > 1 && i > 0 ? 0 : p.amount), 0);
  }

  function finish(s, showdown) {
    s.turn = null; s.auto = 0;
    const inHand = [];
    s.players.forEach((p, i) => { if (!p.out && !p.folded) inHand.push(i); });
    const result = { showdown, shown: showdown ? inHand : [], pots: [], hands: {} };
    const score = {};
    if (showdown) for (const i of inHand) { score[i] = best(s.opts, s.players[i].hole, s.board); result.hands[i] = describe(score[i], s.short); }
    const pots = sidePots(s);
    pots.forEach((pot, idx) => {
      let winners = pot.eligible;
      if (showdown && pot.eligible.length > 1) {
        const best = pot.eligible.reduce((b, i) => (cmp(score[i], score[b]) > 0 ? i : b));
        winners = pot.eligible.filter((i) => cmp(score[i], score[best]) === 0);
      }
      // Odd chips go to the first winner clockwise from the button.
      const order = winners.slice().sort((a, b) => ((a - s.button - 1 + s.n) % s.n) - ((b - s.button - 1 + s.n) % s.n));
      const share = Math.floor(pot.amount / order.length);
      let odd = pot.amount - share * order.length;
      for (const i of order) { s.players[i].chips += share + (odd > 0 ? 1 : 0); odd--; }
      const returned = pot.eligible.length === 1 && pots.length > 1 && idx > 0;
      result.pots.push({ amount: pot.amount, winners, returned });
      // A bet nobody could match is not won: it goes back, and the table is told so.
      if (returned) return log(s, `${s.names[winners[0]]} Gets ${pot.amount} Back: Nobody Could Match the Bet`);
      const who = winners.map((i) => s.names[i]).join(' and ');
      const how = showdown && pot.eligible.length > 1 ? ` With ${describe(score[winners[0]], s.short)}` : '';
      log(s, `${who} ${winners.length > 1 ? 'Split' : 'Wins'} ${pot.amount}${how}`);
    });
    s.result = result;
    for (const p of s.players) { if (!p.out && p.chips === 0) p.out = true; p.bet = 0; }
    const left = s.players.filter((p) => !p.out);
    if (left.length === 1) {
      s.phase = 'gameOver'; s.winner = s.players.indexOf(left[0]);
      log(s, `${s.names[s.winner]} Wins the Game`);
    } else {
      s.phase = 'handOver';
    }
  }

  function next(s) { if (s.phase === 'handOver') startHand(s); }
  function pending(s) { return s.turn != null && STREETS.includes(s.phase) ? [s.turn] : []; }

  function view(s, seat) {
    const shown = s.result ? s.result.shown : [];
    const me = s.players[seat];
    return {
      game: 'poker', opts: s.opts, phase: s.phase, handNo: s.handNo, board: s.board, pot: shownPot(s), ante: s.ante,
      button: s.button, sbSeat: s.sbSeat, bbSeat: s.bbSeat, sb: s.sb, bb: s.bb,
      turn: s.turn, currentBet: s.currentBet,
      players: s.players.map((p, i) => ({
        chips: p.chips, bet: p.bet, folded: p.folded, allIn: p.allIn, out: p.out, cards: p.hole.length,
        hole: i === seat || shown.includes(i) ? p.hole : null,
      })),
      actions: seat === s.turn && pending(s).length ? limits(s, seat) : null,
      myHand: me && s.opts.tellHand !== false && me.hole.length && !me.folded && s.board.length >= 3 ? describe(best(s.opts, me.hole, s.board), s.short) : null,
      result: s.result, winner: s.winner, log: s.log.slice(-40),
    };
  }

  // ---------- bot ----------

  // Monte Carlo chance of winning against `opps` random hands.
  function equity(o, hole, board, opps, iters, rng) {
    const known = new Set(hole.concat(board));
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

  function bot(s, seat) {
    const p = s.players[seat], L = limits(s, seat), rng = s.rng;
    const opps = s.players.filter((q, i) => i !== seat && !q.out && !q.folded).length;
    const pre = s.board.length === 0;
    const simOpps = pre ? Math.max(1, Math.round(opps / 2)) : opps; // most players fold before the flop
    const eq = equity(s.opts, p.hole, s.board, simOpps, s.opts.exactlyTwo ? 60 : 150, rng) + s.style[seat];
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
    if (pre && L.toCall <= s.bb) margin = -0.08; // cheap to see a flop
    if (L.canRaise && eq > monster && r < 0.7) return raise(0.8);
    if (L.canRaise && eq > strong && r < 0.3 && !big) return raise(0.6);
    if (eq - margin >= odds) return { type: 'call' };
    return { type: 'fold' };
  }

  // The move made for a player whose time has run out: never puts their chips in.
  function idleMove(s, seat) {
    const L = view(s, seat).actions;
    return L && L.canCheck ? { type: 'check' } : { type: 'fold' };
  }

  // A move in a few words, for telling a returning player what was played in their name.
  function say(s, seat, a) {
    const p = s.players[seat], toCall = Math.max(0, s.currentBet - p.bet);
    if (a.type === 'fold') return 'Folded';
    if (a.type === 'check' || (a.type === 'call' && !toCall)) return 'Checked';
    if (a.type === 'call') return toCall >= p.chips ? `Called ${p.chips}, All-In` : `Called ${toCall}`;
    if (a.type === 'raise') return (s.currentBet === 0 ? 'Bet ' : 'Raised to ') + a.amount + (a.amount >= p.bet + p.chips ? ', All-In' : '');
    return null;
  }
  const handName = (s) => 'Hand ' + s.handNo;

  // Decisions that get a longer turn clock: a bet to call of half the pot or more (and at least
  // four big blinds), or one that takes 40% or more of the player's chips.
  function slow(s, seat) {
    const p = s.players[seat], L = limits(s, seat);
    if (!L.toCall) return false;
    const before = L.pot - L.toCall; // roughly the pot the bet was made into
    return (L.toCall >= 4 * s.bb && L.toCall * 2 >= before) || L.toCall * 5 >= p.chips * 2;
  }

  return {
    id: 'poker', name: 'Poker', minPlayers: 2, maxPlayers: 8, defaults, PRESETS, normalise,
    seats: maxSeats, create, act, advance, next, pending, view, bot, idleMove, slow, say, handName,
    evaluate, best, cmp, describe, sidePots, equity,
  };
});
