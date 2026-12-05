// Shed: get rid of every card. Each player has three face-down cards, three face-up on top of
// them, and a hand of three kept topped up from the stock. Cards are played to one pile, equal to
// or higher than the card on top; a player who cannot play picks the pile up. Once the stock and
// the hand are gone the face-up cards are played, then the face-down ones, unseen. The last player
// left holding cards is the Shed.
// Always true: a 2 goes on anything and lets anything follow, a 10 goes on anything and burns the
// pile, and four of a kind burns the pile. The rest are options. "House Rules" is one fixed set
// of them; "Standard" is the game as it is most often written up online (Wikipedia and Pagat
// agree on it): no other power cards, the lowest card starts, and a player may pick the pile up
// even when they could play.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).shed = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const PRESETS = {
    // 3 copies the card beneath and what it does, 7 makes the next player go lower, 8 is miss a go,
    // a Jack changes direction, and a player stuck on their face-up cards takes the ones they tried.
    house: { three: 'power', seven: true, eight: true, jack: true, stack: true, burnAgain: true, threeBurn: false, swap: true, first: 'left', takeUp: true, mustPlay: true },
    standard: { three: 'none', seven: false, eight: false, jack: false, stack: true, burnAgain: true, threeBurn: false, swap: true, first: 'lowest', takeUp: false, mustPlay: false },
  };
  const BASE = { style: 'house', players: 4 };
  const defaults = Object.assign({}, BASE, PRESETS.house);

  function normalise(opts) {
    opts = opts || {};
    const o = Object.assign({}, BASE, PRESETS[opts.style] || PRESETS.house, opts);
    o.players = Math.max(2, Math.min(5, Math.round(Number(o.players)) || BASE.players));
    if (!['power', 'value', 'none'].includes(o.three)) o.three = 'power';
    if (!['left', 'lowest'].includes(o.first)) o.first = 'left';
    for (const k of ['seven', 'eight', 'jack', 'stack', 'burnAgain', 'threeBurn', 'swap', 'takeUp', 'mustPlay']) o[k] = o[k] === true;
    if (o.three === 'none') o.threeBurn = false;
    return o;
  }
  const seats = (opts) => normalise(opts).players;

  const val = (rank) => C.RANKS.indexOf(rank) + 2;
  const labels = (cards) => {
    const t = cards.map(C.label);
    return t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t[t.length - 1] : t[0];
  };
  const cardsText = (x) => `${x} Card${x === 1 ? '' : 's'}`;
  function log(s, text) { s.log.push(text); if (s.log.length > 80) s.log.shift(); }

  function create(opts, names, rng) {
    opts = normalise(opts);
    rng = rng || Math.random;
    const n = names.length, deck = C.shuffle(C.deck(), rng);
    const s = {
      game: 'shed', opts, names: names.slice(), n, rng,
      dealer: Math.floor(rng() * n), dir: 1,
      down: names.map(() => deck.splice(0, 3)),
      up: names.map(() => deck.splice(0, 3)),
      hands: names.map(() => deck.splice(0, 3)),
      stock: deck, pile: [], burnt: 0,
      ready: names.map(() => !opts.swap), out: [], shed: null, winners: null,
      last: null, turn: null, log: [],
    };
    if (opts.swap) { s.phase = 'swap'; log(s, 'Swap Cards Between Your Hand and Your Face-Up Cards'); } else begin(s);
    return s;
  }

  function begin(s) {
    s.phase = 'play';
    let first = (s.dealer + 1) % s.n;
    if (s.opts.first === 'lowest') {
      // The lowest ordinary card starts: a 3 showing face up, failing that a 3 in a hand, then
      // the same for a 4 and so on. Nearest the dealer's left on a tie.
      const order = s.names.map((_, k) => (s.dealer + 1 + k) % s.n);
      const holds = (cards, r) => cards.some((c) => c[0] === r && !isWild(s, c));
      for (const r of C.RANKS) {
        const seat = order.find((i) => holds(s.up[i], r)), inHand = order.find((i) => holds(s.hands[i], r));
        if (seat != null || inHand != null) { first = seat != null ? seat : inHand; break; }
      }
    }
    s.turn = first;
    log(s, `${s.names[first]} Plays First`);
  }

  // ---------- what may be played ----------

  const copies = (s) => s.opts.three !== 'none';
  const isWild = (s, card) => card[0] === '2' || card[0] === 'T' || (card[0] === '3' && copies(s));

  // The card the next play has to answer: the top of the pile, looking through any 3s that copy.
  // `direct` is false when it is being copied by a 3 on top of it.
  function topOf(s) {
    for (let i = s.pile.length - 1; i >= 0; i--) {
      if (copies(s) && s.pile[i][0] === '3') continue;
      return { rank: s.pile[i][0], direct: i === s.pile.length - 1 };
    }
    return null;
  }
  // Must the next card be a 7 or lower?
  function goLower(s) {
    const t = topOf(s);
    return !!t && s.opts.seven && t.rank === '7' && (t.direct || s.opts.three === 'power');
  }
  function canPlay(s, card) {
    if (isWild(s, card)) return true;
    const t = topOf(s);
    if (!t || t.rank === '2') return true;
    return goLower(s) ? val(card[0]) <= 7 : val(card[0]) >= val(t.rank);
  }

  // Four of a kind on top of the pile. A copying 3 never breaks up a run of four; whether it
  // counts as one of the four is an option. Four 3s together always burn.
  function fourOnTop(s) {
    const p = s.pile;
    if (p.length < 4) return false;
    if (p.slice(-4).every((c) => c[0] === p[p.length - 1][0])) return true;
    if (!copies(s)) return false;
    let rank = null, count = 0, threes = 0, loose = 0;
    for (let i = p.length - 1; i >= 0; i--) {
      const r = p[i][0];
      if (r === '3') { loose++; continue; }
      if (rank == null) rank = r;
      if (r !== rank) break;
      count++; threes += loose; loose = 0;
    }
    return count + (s.opts.threeBurn ? threes : 0) >= 4;
  }

  // Where a player's next card comes from.
  function source(s, seat) {
    if (s.hands[seat].length) return 'hand';
    if (s.up[seat].length) return 'up';
    return s.down[seat].length ? 'down' : null;
  }
  const from = (s, seat, src) => (src === 'hand' ? s.hands[seat] : src === 'up' ? s.up[seat] : s.down[seat]);
  const playable = (s, seat) => {
    const src = source(s, seat);
    return src === 'hand' || src === 'up' ? from(s, seat, src).filter((c) => canPlay(s, c)) : [];
  };
  const isIn = (s, seat) => !s.out.includes(seat);

  // The seat `steps` players on from `seat` in the direction of play, counting only players still in.
  function onFrom(s, seat, steps) {
    const passed = [];
    let at = seat;
    for (let k = 0; k < steps; k++) {
      do { at = (at + s.dir + s.n) % s.n; } while (!isIn(s, at));
      if (k < steps - 1) passed.push(at);
    }
    return { seat: at, passed };
  }

  function goOut(s, seat) {
    if (source(s, seat) || !isIn(s, seat)) return;
    s.out.push(seat);
    const left = s.n - s.out.length;
    log(s, s.out.length === 1 ? `${s.names[seat]} Is Out First` : `${s.names[seat]} Is Out`);
    if (left > 1) return;
    s.shed = s.names.findIndex((_, i) => isIn(s, i));
    s.phase = 'gameOver'; s.turn = null; s.winners = [s.out[0]];
    log(s, `${s.names[s.shed]} Is the Shed`);
  }

  function takePile(s, seat, extra) {
    const took = s.pile.length + extra.length;
    s.hands[seat].push(...s.pile, ...extra);
    s.pile = [];
    return took;
  }

  // Cards have just gone on the pile: burn it, or apply what the card does, and move the turn on.
  function resolve(s, seat, cards, src) {
    const o = s.opts, rank = cards[0][0], k = cards.length;
    while (s.hands[seat].length < 3 && s.stock.length) s.hands[seat].push(s.stock.pop());
    let power = rank;
    if (rank === '3' && copies(s)) { const t = topOf(s); power = o.three === 'power' && t ? t.rank : null; }
    const burn = rank === 'T' || fourOnTop(s);
    const last = s.last = { seat, cards, from: src, burn, passed: [], reversed: false };
    const what = `${s.names[seat]} Played ${labels(cards)}${src === 'down' ? ', Unseen' : ''}`;
    if (burn) { s.burnt += s.pile.length; s.pile = []; }
    goOut(s, seat);
    if (s.phase === 'gameOver') return;
    if (burn) {
      s.turn = o.burnAgain && isIn(s, seat) ? seat : onFrom(s, seat, 1).seat;
      return log(s, `${what}: the Pile Is Burned`);
    }
    const times = o.stack ? k : 1;
    if (power === 'J' && o.jack && times % 2) { s.dir = -s.dir; last.reversed = true; }
    const skips = power === '8' && o.eight ? times : 0;
    const to = onFrom(s, seat, 1 + skips);
    s.turn = to.seat; last.passed = to.passed;
    const missed = to.passed.filter((x, i, a) => a.indexOf(x) === i && x !== seat).map((x) => s.names[x]);
    log(s, what + (last.reversed ? ': Play Changes Direction'
      : missed.length ? `: ${missed.join(' and ')} Miss${missed.length === 1 ? 'es' : ''} a Go`
        : skips && to.seat === seat ? ': Plays Again' : ''));
  }

  function sameRank(cards) { return cards.every((c) => c[0] === cards[0][0]); }
  function chosen(cards, pool) {
    if (!Array.isArray(cards) || !cards.length) throw new Error('Choose a card');
    if (new Set(cards).size !== cards.length || !cards.every((c) => pool.includes(c))) throw new Error('You do not hold those cards');
    if (!sameRank(cards)) throw new Error('Cards played together must be the same rank');
    return cards.slice();
  }
  const drop = (pool, cards) => { for (const c of cards) pool.splice(pool.indexOf(c), 1); };

  function act(s, seat, a) {
    if (s.phase === 'swap') {
      if (s.ready[seat]) throw new Error('You are ready');
      if (a.type === 'swap') {
        const h = s.hands[seat].indexOf(a.hand), u = s.up[seat].indexOf(a.up);
        if (h < 0 || u < 0) throw new Error('Choose one card from your hand and one face-up card');
        s.hands[seat][h] = a.up; s.up[seat][u] = a.hand;
        return;
      }
      if (a.type !== 'ready') throw new Error('Unknown move');
      if (a.up) {
        // Set all three face-up cards at once from the six held.
        const all = s.hands[seat].concat(s.up[seat]);
        if (!Array.isArray(a.up) || a.up.length !== 3 || new Set(a.up).size !== 3 || !a.up.every((c) => all.includes(c))) throw new Error('Choose three of your cards');
        s.up[seat] = a.up.slice(); s.hands[seat] = all.filter((c) => !a.up.includes(c));
      }
      s.ready[seat] = true;
      if (s.ready.every(Boolean)) begin(s);
      return;
    }
    if (s.phase !== 'play' || s.turn !== seat) throw new Error('It is not your turn');
    const src = source(s, seat), can = playable(s, seat);
    if (a.type === 'play') {
      if (src === 'down') throw new Error('Turn over one of your face-down cards');
      const pool = from(s, seat, src), cards = chosen(a.cards, pool);
      if (!canPlay(s, cards[0])) throw new Error(goLower(s) ? 'That needs a 7 or lower' : 'That card is too low');
      drop(pool, cards); s.pile.push(...cards);
      return resolve(s, seat, cards, src);
    }
    if (a.type === 'pickup') {
      if (src === 'down') throw new Error('Turn over one of your face-down cards');
      if (!s.pile.length) throw new Error('There is nothing to pick up');
      if (can.length && s.opts.mustPlay) throw new Error('You have a card you can play');
      // Stuck on the face-up cards, the ones tried come up with the pile. Picking up by choice takes the pile alone.
      let extra = [];
      if (src === 'up' && s.opts.takeUp && !can.length) { extra = chosen(a.cards, s.up[seat]); drop(s.up[seat], extra); }
      const took = takePile(s, seat, extra);
      s.last = { seat, took, tried: extra, from: src };
      log(s, `${s.names[seat]} ${extra.length ? `Tried ${labels(extra)} and ` : ''}Picked Up ${cardsText(took)}`);
      s.turn = onFrom(s, seat, 1).seat;
      return;
    }
    if (a.type === 'flip') {
      if (src !== 'down') throw new Error('Play the cards you can see first');
      const i = Math.floor(Number(a.i));
      if (!(i >= 0 && i < s.down[seat].length)) throw new Error('Choose a face-down card');
      const card = s.down[seat].splice(i, 1)[0];
      if (canPlay(s, card)) { s.pile.push(card); return resolve(s, seat, [card], 'down'); }
      const took = takePile(s, seat, [card]);
      s.last = { seat, took, tried: [card], from: 'down' };
      log(s, `${s.names[seat]} Turned Over ${C.label(card)} and Picked Up ${cardsText(took)}`);
      s.turn = onFrom(s, seat, 1).seat;
      return;
    }
    throw new Error('Unknown move');
  }

  function advance() {}
  function next() {}
  function pending(s) {
    if (s.phase === 'swap') return s.names.map((_, i) => i).filter((i) => !s.ready[i]);
    return s.phase === 'play' && s.turn != null ? [s.turn] : [];
  }

  // ---------- the computer ----------

  // How much a card is worth keeping: the cards that go on anything are kept longest.
  // A 7 that sends the next player lower is saved too: led over and over it only goes round in circles.
  const keep = (s, card) => (card[0] === 'T' ? 17 : card[0] === '2' ? 16 : card[0] === '3' && copies(s) ? 15
    : card[0] === '7' && s.opts.seven ? 14.5 : val(card[0]));

  function bot(s, seat) {
    if (s.phase === 'swap') {
      const all = s.hands[seat].concat(s.up[seat]).sort((a, b) => keep(s, b) - keep(s, a));
      return { type: 'ready', up: all.slice(0, 3) };
    }
    const src = source(s, seat);
    if (src === 'down') return { type: 'flip', i: Math.floor(Math.random() * s.down[seat].length) };
    const pool = from(s, seat, src), can = playable(s, seat);
    if (!can.length) {
      if (src !== 'up' || !s.opts.takeUp) return { type: 'pickup' };
      const low = pool.reduce((a, b) => (keep(s, b) < keep(s, a) ? b : a));
      return { type: 'pickup', cards: pool.filter((c) => c[0] === low[0]) };
    }
    // Shed the least useful card that will go, and every copy of it unless it is one worth saving.
    // Now and then it plays something else, so no two computer players can settle into a loop.
    const best = Math.random() < 0.1 ? can[Math.floor(Math.random() * can.length)] : can.reduce((a, b) => (keep(s, b) < keep(s, a) ? b : a));
    const same = pool.filter((c) => c[0] === best[0]);
    return { type: 'play', cards: keep(s, best) >= 15 && pool.length > same.length ? [best] : same };
  }

  // The move made for a player whose time has run out. Playing is compulsory, so the computer's
  // choice stands in; before play starts their cards are left as dealt.
  function idleMove(s, seat) { return s.phase === 'swap' ? { type: 'ready' } : bot(s, seat); }

  // A move in a few words, for telling a returning player what was played in their name.
  function say(s, seat, a) {
    if (a.type === 'ready') return a.up ? 'Chose Your Face-Up Cards' : 'Kept Your Cards as Dealt';
    if (a.type === 'play') return 'Played ' + labels(a.cards);
    if (a.type === 'pickup') return `Picked Up the Pile (${cardsText(s.pile.length + (a.cards ? a.cards.length : 0))})`;
    if (a.type === 'flip') {
      const card = s.down[seat][a.i];
      return card ? `Turned Over ${C.label(card)}${canPlay(s, card) ? '' : ' and Picked Up the Pile'}` : null;
    }
    return null;
  }

  // ---------- what a seat may see ----------

  const byRank = (cards) => cards.slice().sort((a, b) => val(a[0]) - val(b[0]) || 'CDHS'.indexOf(a[1]) - 'CDHS'.indexOf(b[1]));

  function view(s, seat) {
    const mine = seat >= 0 && seat < s.n;
    const t = topOf(s), myTurn = mine && s.phase === 'play' && s.turn === seat;
    const src = myTurn ? source(s, seat) : null;
    return {
      game: 'shed', phase: s.phase, opts: s.opts, n: s.n, dealer: s.dealer, turn: s.turn, dir: s.dir,
      hand: mine ? byRank(s.hands[seat]) : [],
      counts: s.hands.map((h) => h.length), up: s.up, down: s.down.map((d) => d.length),
      stock: s.stock.length, pile: s.pile.slice(-8), pileCount: s.pile.length, burnt: s.burnt,
      top: t ? { rank: t.rank, direct: t.direct } : null, lower: goLower(s),
      ready: s.ready, out: s.out, shed: s.shed, last: s.last,
      my: myTurn ? { from: src, can: playable(s, seat), take: src === 'up' && s.opts.takeUp, mayTake: !s.opts.mustPlay && src !== 'down' && s.pile.length > 0 } : null,
      // The game is over: the Shed's cards are turned up for all to see, the face-down ones included.
      left: s.phase === 'gameOver' && s.shed != null ? { hand: byRank(s.hands[s.shed]), up: s.up[s.shed], down: s.down[s.shed] } : null,
      winners: s.winners, log: s.log,
    };
  }

  return {
    id: 'shed', name: 'Shed', minPlayers: 2, maxPlayers: 5, defaults, PRESETS, normalise,
    seats, create, act, advance, next, pending, view, bot, idleMove, say,
    canPlay, topOf, fourOnTop, source, playable,
  };
});
