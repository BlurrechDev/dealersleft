// 52 Pickup: the deck is thrown across the table and everyone grabs what they can.
// Unlike the other games there are no turns. Every seat may act at any moment, first grab wins.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).pickup = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const defaults = { scoring: 'one', players: 4, rounds: 1, pace: 'normal' };
  const THROW_MS = 2400; // how long the cards take to land before anyone may grab
  // How long a computer player takes over each card, in milliseconds.
  const PACE = { slow: [1500, 2600], normal: [850, 1500], fast: [420, 800] };
  const RANKS = 'A23456789TJQK';

  function normalise(opts) {
    const o = Object.assign({}, defaults, opts);
    o.scoring = o.scoring === 'rank' ? 'rank' : 'one';
    o.players = Math.max(1, Math.min(6, Math.round(Number(o.players)) || defaults.players));
    o.rounds = [1, 3, 5].includes(o.rounds) ? o.rounds : 1;
    if (!PACE[o.pace]) o.pace = 'normal';
    return o;
  }
  const seats = (opts) => normalise(opts).players;

  // Ace is 1 and King is 13 when cards score their value.
  const value = (opts, card) => (opts.scoring === 'rank' ? RANKS.indexOf(card[0]) + 1 : 1);
  const total = (opts) => (opts.scoring === 'rank' ? 364 : 52);
  const round1 = (x) => Math.round(x * 10) / 10;

  function scatter(s) {
    const rng = s.rng;
    // x and y are percentages of the table; (mx, my) is a point each card tumbles through on its way.
    s.cards = C.shuffle(C.deck(), rng).map((card, i) => ({
      card, i, owner: null,
      x: round1(7 + rng() * 86), y: round1(17 + rng() * 70), r: Math.round(rng() * 360 - 180),
      mx: round1(10 + rng() * 80), my: round1(20 + rng() * 60),
    }));
    s.round = s.names.map(() => 0);
    s.counts = s.names.map(() => 0);
    s.grabs = [];
    s.left = 52;
    s.ms = null; s.t0 = null;
    s.thrower = Math.floor(rng() * s.n);
    s.deal = Math.floor(rng() * 1e9); // tells one throw from the next, so each plays its opening once
    s.phase = 'throw';
    s.auto = THROW_MS;
    s.log.push(`Round ${s.roundNo}: ${s.names[s.thrower]} Threw the Whole Deck in the Air`);
  }

  function create(opts, names, rng) {
    opts = normalise(opts);
    const s = {
      game: 'pickup', opts, names: names.slice(), n: names.length, rng: rng || Math.random,
      roundNo: 1, scores: names.map(() => 0), seq: 0, log: [], winners: null,
    };
    scatter(s);
    return s;
  }

  // The cards have landed: the scramble starts.
  function advance(s) {
    if (s.phase !== 'throw') return;
    s.auto = 0;
    s.phase = 'play';
    s.t0 = Date.now();
  }

  const pending = (s) => (s.phase === 'play' ? s.names.map((_, i) => i) : []);

  function act(s, seat, a) {
    if (s.phase !== 'play') throw new Error('The cards are still in the air');
    if (!a || a.type !== 'grab') throw new Error('Unknown move');
    const c = s.cards.find((x) => x.card === a.card);
    if (!c) throw new Error('No such card');
    if (c.owner != null) return; // somebody else got there first: not an error, just too slow
    c.owner = seat;
    s.counts[seat]++;
    s.round[seat] += value(s.opts, c.card);
    s.left--;
    s.grabs.push({ card: c.card, seat, seq: ++s.seq, x: c.x, y: c.y, r: c.r });
    if (s.grabs.length > 8) s.grabs.shift();
    if (s.left === 0) finish(s);
  }

  function finish(s) {
    s.ms = Date.now() - s.t0;
    s.round.forEach((p, i) => { s.scores[i] += p; });
    const best = Math.max(...s.round);
    const top = s.names.filter((_, i) => s.round[i] === best);
    s.log.push(s.n === 1 ? `All 52 Picked Up in ${(s.ms / 1000).toFixed(1)} Seconds`
      : `Round ${s.roundNo}: ${top.join(' and ')} Picked Up the Most (${best})`);
    if (s.roundNo >= s.opts.rounds) {
      const high = Math.max(...s.scores);
      s.winners = s.scores.map((p, i) => (p === high ? i : -1)).filter((i) => i >= 0);
      s.phase = 'gameOver';
      if (s.n > 1) s.log.push(`${s.winners.map((i) => s.names[i]).join(' and ')} Won the Game`);
    } else s.phase = 'handOver';
  }

  function next(s) {
    if (s.phase !== 'handOver') return;
    s.roundNo++;
    scatter(s);
  }

  // A computer player reaches for a card. Quick hands also go for the valuable ones.
  function bot(s, seat) {
    const loose = s.cards.filter((c) => c.owner == null);
    const looks = { slow: 1, normal: 3, fast: 8 }[s.opts.pace];
    let pick = null;
    for (let k = 0; k < looks; k++) {
      const c = loose[Math.floor(Math.random() * loose.length)];
      if (!pick || value(s.opts, c.card) > value(s.opts, pick.card)) pick = c;
    }
    return { type: 'grab', card: pick.card };
  }

  // How long a computer player takes to reach its next card (the room asks before each grab).
  function botDelay(s) {
    const [lo, hi] = PACE[s.opts.pace];
    return lo + Math.random() * (hi - lo);
  }

  // Nothing is hidden in this game, so every seat (and anyone watching) sees the same table.
  function view(s, seat) {
    return {
      game: 'pickup', phase: s.phase, deal: s.deal, roundNo: s.roundNo, rounds: s.opts.rounds, scoring: s.opts.scoring,
      cards: s.cards.filter((c) => c.owner == null).map((c) => ({ card: c.card, i: c.i, x: c.x, y: c.y, r: c.r, mx: c.mx, my: c.my })),
      hand: seat >= 0 ? s.cards.filter((c) => c.owner === seat).map((c) => c.card) : [],
      grabs: s.grabs, left: s.left, total: total(s.opts),
      counts: s.counts, round: s.round, scores: s.scores,
      thrower: s.thrower, ms: s.ms, winners: s.winners, log: s.log,
    };
  }

  return {
    id: 'pickup', name: '52 Pickup', realtime: true, defaults, normalise, seats, create, act, advance, next, pending, view, bot, botDelay,
    value, total, THROW_MS,
  };
});
