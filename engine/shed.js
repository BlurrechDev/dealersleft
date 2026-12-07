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
// One deck deals nine cards to each of up to five players. Six to eight play with two decks
// shuffled together, as people do, and a smaller table may choose two for a longer game. Two of
// the same card are then the same string, so cards are counted, never just looked for.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).shed = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const PRESETS = {
    // 3 copies the card beneath and what it does, 7 makes the next player go lower, 8 is miss a go,
    // a Jack changes direction, and a player stuck on their face-up cards takes the ones they tried.
    // A player made to miss a go has ten seconds to challenge it with an 8 (or a copying 3) of their own.
    house: { three: 'power', seven: true, eight: true, challenge: true, jack: true, stack: true, burnAgain: true, threeBurn: false, swap: true, first: 'left', takeUp: true, mustPlay: true },
    standard: { three: 'none', seven: false, eight: false, challenge: false, jack: false, stack: true, burnAgain: true, threeBurn: false, swap: true, first: 'lowest', takeUp: false, mustPlay: false },
  };
  const GRACE = 10000; // how long a missed go may be challenged, in milliseconds
  const MAX = 8;       // players, with two decks
  const ONE_DECK = 5;  // the most one deck deals to: nine cards each
  // The decks a table of this many needs. (Decks are not part of a preset: a preset is how the
  // cards behave, and the number of decks goes with the number of players.)
  const decksFor = (players) => (players > ONE_DECK ? 2 : 1);
  const BASE = { style: 'house', players: 4, decks: 1 };
  const defaults = Object.assign({}, BASE, PRESETS.house);

  function normalise(opts) {
    opts = opts || {};
    const o = Object.assign({}, BASE, PRESETS[opts.style] || PRESETS.house, opts);
    o.players = Math.max(2, Math.min(MAX, Math.round(Number(o.players)) || BASE.players));
    // A game saved before there was a choice has no decks: it was one.
    o.decks = Math.max(decksFor(o.players), Number(o.decks) === 2 ? 2 : 1);
    // What the player chose on the new-game page themselves, kept so that the page can put it
    // back when fewer players no longer need two (see deckChoice in room.js).
    if (o.decksChosen !== 1 && o.decksChosen !== 2) delete o.decksChosen;
    if (!['power', 'value', 'none'].includes(o.three)) o.three = 'power';
    if (!['left', 'lowest'].includes(o.first)) o.first = 'left';
    for (const k of ['seven', 'eight', 'challenge', 'jack', 'stack', 'burnAgain', 'threeBurn', 'swap', 'takeUp', 'mustPlay']) o[k] = o[k] === true;
    if (o.three === 'none') o.threeBurn = false;
    if (!o.eight) o.challenge = false;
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
    const n = names.length, deck = C.shuffle(C.deck(opts.decks), rng);
    const s = {
      game: 'shed', opts, names: names.slice(), n, rng,
      dealer: Math.floor(rng() * n), dir: 1,
      down: names.map(() => deck.splice(0, 3)),
      up: names.map(() => deck.splice(0, 3)),
      hands: names.map(() => deck.splice(0, 3)),
      stock: deck, pile: [], burnt: 0,
      ready: names.map(() => !opts.swap), out: [], shed: null, winners: null,
      last: null, turn: null, grace: null, graceNo: 0, log: [],
    };
    if (opts.swap) { s.phase = 'swap'; log(s, 'Swap Cards Between Your Hand and Your Face-Up Cards'); } else begin(s);
    return s;
  }

  function begin(s) {
    s.phase = 'play';
    // Where each card lies on the table from here on: a card that is played leaves a gap, as it
    // would with real cards, and the others stay where they are.
    s.laid = s.up.map((u) => u.slice());
    s.under = s.down.map((d) => d.slice());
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

  // Four of a kind on top of the pile: four of the same card lying strictly one after another, so
  // a 3 among them, copying or not, breaks them up. (Four 3s in a row are four of a kind.) The
  // option `threeBurn` instead lets a copying 3 stand in as one of the four.
  function fourOnTop(s) {
    const p = s.pile;
    if (p.length < 4) return false;
    if (p.slice(-4).every((c) => c[0] === p[p.length - 1][0])) return true;
    if (!copies(s) || !s.opts.threeBurn) return false;
    let rank = null, count = 0;
    for (let i = p.length - 1; i >= 0; i--) {
      const r = p[i][0];
      if (r !== '3') { if (rank == null) rank = r; if (r !== rank) break; }
      count++;
    }
    return rank != null && count >= 4;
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

  // The pile comes up into a hand, with any cards that were tried on it. What was tried, and the
  // card that could not be beaten, stay on show at that seat until its next move.
  function takePile(s, seat, extra, src) {
    const took = s.pile.length + extra.length, top = s.pile.length ? s.pile[s.pile.length - 1] : null;
    s.hands[seat].push(...s.pile, ...extra);
    s.pile = [];
    s.pickNo = (s.pickNo || 0) + 1;
    s.last = { seat, took, tried: extra, from: src, top };
    s.picked = { no: s.pickNo, seat, took, tried: extra, from: src, top };
    return took;
  }

  // ---------- challenging a missed go ----------
  // With the option on, an 8 does not take effect at once. The players it would make miss a go get
  // ten seconds (timed by the table, see `timed`) in which any one of them may play an 8 of their
  // own, or a 3 that copies what the 8 does. Play then carries on from the challenger as if the
  // card had been played in turn, so the miss passes on to whoever follows them, who may challenge
  // in turn. While the window is open it is nobody's turn.

  // The cards a player could challenge with, from wherever their next card comes from.
  function challengeCards(s, seat) {
    const src = source(s, seat);
    if (src !== 'hand' && src !== 'up') return [];
    return from(s, seat, src).filter((c) => c[0] === '8' || (c[0] === '3' && s.opts.three === 'power'));
  }
  function openGrace(s, by, missed, next) {
    // Cards on the table are no secret: a player down to those with nothing to answer with is not waited for.
    const waived = missed.filter((i) => source(s, i) !== 'hand' && !challengeCards(s, i).length);
    if (waived.length === missed.length) return;
    s.graceNo = (s.graceNo || 0) + 1;
    s.grace = { id: s.graceNo, by, missed, waived, next };
    s.turn = null;
  }
  function closeGrace(s) {
    if (!s.grace) return;
    s.turn = s.grace.next; s.grace = null;
  }
  const waiting = (s) => (s.grace ? s.grace.missed.filter((i) => !s.grace.waived.includes(i)) : []);
  // A window the table must time: its id changes with every new one.
  const timed = (s) => (s.phase === 'play' && s.grace ? { id: s.grace.id, ms: GRACE } : null);
  const timeUp = (s) => closeGrace(s);

  // Cards have just gone on the pile: burn it, or apply what the card does, and move the turn on.
  function resolve(s, seat, cards, src, challenge) {
    const o = s.opts, rank = cards[0][0], k = cards.length;
    while (s.hands[seat].length < 3 && s.stock.length) s.hands[seat].push(s.stock.pop());
    let power = rank;
    if (rank === '3' && copies(s)) { const t = topOf(s); power = o.three === 'power' && t ? t.rank : null; }
    const burn = rank === 'T' || fourOnTop(s);
    const last = s.last = { seat, cards, from: src, burn, passed: [], reversed: false, challenge: !!challenge };
    if (s.picked && s.picked.seat === seat) s.picked = null;
    const what = challenge ? `${s.names[seat]} Challenges With ${labels(cards)}` : `${s.names[seat]} Played ${labels(cards)}${src === 'down' ? ', Unseen' : ''}`;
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
    // Whoever really loses a turn: passed over, and neither the player nor whoever plays next.
    const lose = to.passed.filter((x, i, a) => a.indexOf(x) === i && x !== seat && x !== to.seat);
    const missed = lose.map((x) => s.names[x]);
    log(s, what + (last.reversed ? ': Play Changes Direction'
      : missed.length ? `: ${missed.join(' and ')} Miss${missed.length === 1 ? 'es' : ''} a Go`
        : skips && to.seat === seat ? ': Plays Again' : ''));
    if (o.challenge && lose.length) openGrace(s, seat, lose, to.seat);
  }

  function sameRank(cards) { return cards.every((c) => c[0] === cards[0][0]); }
  // Are these cards all in the pool? With two decks a card may be named twice, and then the pool
  // must hold it twice.
  function holds(pool, cards) {
    const left = pool.slice();
    for (const c of cards) { const i = left.indexOf(c); if (i < 0) return false; left.splice(i, 1); }
    return true;
  }
  function chosen(cards, pool) {
    if (!Array.isArray(cards) || !cards.length) throw new Error('Choose a card');
    if (!cards.every((c) => typeof c === 'string') || !holds(pool, cards)) throw new Error('You do not hold those cards');
    if (!sameRank(cards)) throw new Error('Cards played together must be the same rank');
    return cards.slice();
  }
  // Take cards out of a pool, and say where in it they were. `at`, if given and true to the cards,
  // names those places: of two of the same card on the table, the one the player tapped is the
  // one to go. Otherwise the first of each.
  function drop(pool, cards, at) {
    const ok = Array.isArray(at) && at.length === cards.length && new Set(at).size === at.length
      && at.every((k, j) => Number.isInteger(k) && pool[k] === cards[j]);
    const gone = ok ? at.slice() : [];
    if (!ok) {
      const left = pool.slice();
      for (const c of cards) { const k = left.indexOf(c); gone.push(k); left[k] = null; }
    }
    gone.slice().sort((x, y) => y - x).forEach((k) => pool.splice(k, 1));
    return gone;
  }
  // The places on the table the given cards lie in, from the cards as first laid out there
  // (`places`, where a card that has gone is null). Two of the same card take the first two
  // places that hold it.
  function slotsOf(cards, places) {
    const used = new Set();
    return cards.map((c) => {
      const k = places ? places.findIndex((x, j) => x === c && !used.has(j)) : -1;
      used.add(k);
      return k;
    });
  }
  // Cards leave the table: their places are marked empty, so that a second card the same as one
  // played keeps its own place. (A game saved before places were marked still has the played
  // cards in them; with one deck they never match a card still there, so it reads the same.)
  function leaveTable(pool, places, cards, at) {
    const where = places ? slotsOf(pool, places) : null;
    const gone = drop(pool, cards, at);
    if (where) for (const k of gone) if (where[k] >= 0) places[where[k]] = null;
  }
  // Cards played or taken up from wherever the player's next card comes from.
  function take(s, seat, src, cards, at) {
    if (src === 'up') leaveTable(s.up[seat], s.laid && s.laid[seat], cards, at);
    else drop(from(s, seat, src), cards, at);
  }

  function act(s, seat, a) {
    if (s.phase === 'swap') {
      if (s.ready[seat]) throw new Error('You are ready');
      if (a.type === 'swap') {
        // Of two of the same face-up card, the one tapped (`upAt`) is the one that moves.
        const h = s.hands[seat].indexOf(a.hand), u = Number.isInteger(a.upAt) && s.up[seat][a.upAt] === a.up ? a.upAt : s.up[seat].indexOf(a.up);
        if (h < 0 || u < 0) throw new Error('Choose one card from your hand and one face-up card');
        s.hands[seat][h] = a.up; s.up[seat][u] = a.hand;
        return;
      }
      if (a.type !== 'ready') throw new Error('Unknown move');
      if (a.up) {
        // Set all three face-up cards at once from the six held.
        const all = s.hands[seat].concat(s.up[seat]);
        if (!Array.isArray(a.up) || a.up.length !== 3 || !a.up.every((c) => typeof c === 'string') || !holds(all, a.up)) throw new Error('Choose three of your cards');
        drop(all, a.up);
        s.up[seat] = a.up.slice(); s.hands[seat] = all;
      }
      s.ready[seat] = true;
      if (s.ready.every(Boolean)) begin(s);
      return;
    }
    if (s.phase === 'play' && s.grace) { // a missed go may be challenged, or let go
      const gr = s.grace;
      if (!waiting(s).includes(seat)) throw new Error('It is not your turn');
      if (a.type === 'pass') {
        gr.waived.push(seat);
        if (!waiting(s).length) closeGrace(s);
        return;
      }
      const with3 = s.opts.three === 'power', ok = challengeCards(s, seat);
      if (a.type !== 'play' || !ok.length) throw new Error(`Play an 8${with3 ? ' or a 3' : ''} to challenge, or miss your go`);
      const src = source(s, seat), pool = from(s, seat, src), cards = chosen(a.cards, pool);
      if (!cards.every((c) => ok.includes(c))) throw new Error(`Only an 8${with3 ? ' or a 3' : ''} can challenge a missed go`);
      s.grace = null;
      take(s, seat, src, cards, a.at); s.pile.push(...cards);
      return resolve(s, seat, cards, src, true);
    }
    if (s.phase !== 'play' || s.turn !== seat) throw new Error('It is not your turn');
    const src = source(s, seat), can = playable(s, seat);
    if (a.type === 'play') {
      if (src === 'down') throw new Error('Turn over one of your face-down cards');
      const pool = from(s, seat, src), cards = chosen(a.cards, pool);
      if (!canPlay(s, cards[0])) throw new Error(goLower(s) ? 'That needs a 7 or lower' : 'That card is too low');
      take(s, seat, src, cards, a.at); s.pile.push(...cards);
      return resolve(s, seat, cards, src);
    }
    if (a.type === 'pickup') {
      if (src === 'down') throw new Error('Turn over one of your face-down cards');
      if (!s.pile.length) throw new Error('There is nothing to pick up');
      if (can.length && s.opts.mustPlay) throw new Error('You have a card you can play');
      // Stuck on the face-up cards, the ones tried come up with the pile. Picking up by choice takes the pile alone.
      let extra = [];
      if (src === 'up' && s.opts.takeUp && !can.length) { extra = chosen(a.cards, s.up[seat]); take(s, seat, 'up', extra, a.at); }
      const took = takePile(s, seat, extra, src);
      log(s, `${s.names[seat]} ${extra.length ? `Tried ${labels(extra)} and ` : ''}Picked Up ${cardsText(took)}`);
      s.turn = onFrom(s, seat, 1).seat;
      return;
    }
    if (a.type === 'flip') {
      if (src !== 'down') throw new Error('Play the cards you can see first');
      const i = Math.floor(Number(a.i));
      if (!(i >= 0 && i < s.down[seat].length)) throw new Error('Choose a face-down card');
      // The place it lay in is marked empty, so a face-down card the same as it keeps its own.
      if (s.under) { const k = slotsOf(s.down[seat], s.under[seat])[i]; if (k >= 0) s.under[seat][k] = null; }
      const card = s.down[seat].splice(i, 1)[0];
      if (canPlay(s, card)) { s.pile.push(card); return resolve(s, seat, [card], 'down'); }
      const took = takePile(s, seat, [card], 'down');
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
    if (s.phase === 'play' && s.grace) return waiting(s);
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
    if (s.grace) {
      // Made to miss a go: an 8 is best spent passing it on. A 3 is worth more, so it is mostly kept.
      const ok = challengeCards(s, seat), eights = ok.filter((c) => c[0] === '8');
      if (eights.length) return { type: 'play', cards: eights };
      if (ok.length && (from(s, seat, source(s, seat)).length <= 2 || Math.random() < 0.25)) return { type: 'play', cards: [ok[0]] };
      return { type: 'pass' };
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
  // choice stands in; before play starts their cards are left as dealt, and a missed go is not challenged.
  function idleMove(s, seat) { return s.phase === 'swap' ? { type: 'ready' } : s.grace ? { type: 'pass' } : bot(s, seat); }

  // A move in a few words, for telling a returning player what was played in their name.
  function say(s, seat, a) {
    if (a.type === 'ready') return a.up ? 'Chose Your Face-Up Cards' : 'Kept Your Cards as Dealt';
    if (a.type === 'pass') return 'Missed a Go';
    if (a.type === 'play') return (s.grace ? 'Challenged a Missed Go With ' : 'Played ') + labels(a.cards);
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
      // Which of the three places on the table each face-up and each face-down card is in.
      upAt: s.up.map((u, i) => (s.laid && s.phase !== 'swap' ? slotsOf(u, s.laid[i]) : u.map((c, k) => k))),
      downAt: s.down.map((d, i) => (s.under ? slotsOf(d, s.under[i]) : d.map((c, k) => k))),
      stock: s.stock.length, pile: s.pile.slice(-8), pileCount: s.pile.length, burnt: s.burnt,
      top: t ? { rank: t.rank, direct: t.direct } : null, lower: goLower(s),
      ready: s.ready, out: s.out, shed: s.shed, last: s.last, picked: s.picked || null,
      // A missed go that may still be challenged: who made it, who misses, and who has yet to answer.
      grace: s.grace ? { id: s.grace.id, by: s.grace.by, missed: s.grace.missed, waiting: waiting(s) } : null,
      challenge: mine && waiting(s).includes(seat) ? { can: challengeCards(s, seat), from: source(s, seat) } : null,
      my: myTurn ? { from: src, can: playable(s, seat), take: src === 'up' && s.opts.takeUp, mayTake: !s.opts.mustPlay && src !== 'down' && s.pile.length > 0 } : null,
      // The game is over: the Shed's cards are turned up for all to see, the face-down ones included.
      left: s.phase === 'gameOver' && s.shed != null ? { hand: byRank(s.hands[s.shed]), up: s.up[s.shed], down: s.down[s.shed] } : null,
      winners: s.winners, log: s.log,
    };
  }

  return {
    id: 'shed', name: 'Shed', minPlayers: 2, maxPlayers: MAX, defaults, PRESETS, normalise, decksFor,
    seats, create, act, advance, next, pending, view, bot, idleMove, say, timed, timeUp, GRACE,
    stillIn: (s) => s.names.map((_, i) => i).filter((i) => isIn(s, i)), // who is still playing: the table can finish the game at once when they are all the computer's
    canPlay, topOf, fourOnTop, source, playable, challengeCards,
  };
});
