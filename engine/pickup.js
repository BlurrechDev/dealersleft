// 52 Pickup: the deck is thrown across the table and everyone grabs what they can.
// Unlike the other games there are no turns. Every seat may act at any moment, first grab wins.
// Once the cards have landed the table counts down, 3, 2, 1, Go, and only then may anyone grab (and,
// alone, the clock starts).
//
// The Daily Flutter: one player, one fixed layout a day, like the Daily Scatter, but the cards flutter
// down from the Kings to the Aces, so the low cards land on top, and each suit is picked up in order,
// from the Ace up to the King, all four at once: the next card of any suit may be taken (the 2♥ once
// the A♥ is in, whatever the spades have reached). Only those can be taken; they are not marked.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).pickup = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const defaults = { scoring: 'one', players: 4, rounds: 1, pace: 'normal', mystery: false, daily: false, flutter: false };
  const THROW_MS = 2400; // how long the cards take to land
  const COUNT_MS = C.COUNT_MS; // then 3, 2, 1, and Go: nobody may grab until it is over
  // How long a computer player takes over each card, in milliseconds.
  const PACE = { slow: [1500, 2600], normal: [850, 1500], fast: [420, 800] };
  const RANKS = 'A23456789TJQK';
  // Mystery cards land face down and score a hidden amount in place of their own: mostly good,
  // some worth nothing, a few that cost points. Multiplied by seven when cards score their value.
  const MYSTERY = [5, 3, 3, 2, 2, 2, 0, 0, -2, -3];

  function normalise(opts) {
    const o = Object.assign({}, defaults, opts);
    o.scoring = o.scoring === 'rank' ? 'rank' : 'one';
    o.players = Math.max(1, Math.min(6, Math.round(Number(o.players)) || defaults.players));
    o.rounds = [1, 3, 5].includes(o.rounds) ? o.rounds : 1;
    if (!Object.prototype.hasOwnProperty.call(PACE, o.pace)) o.pace = 'normal';
    o.mystery = o.mystery === true && o.players > 1; // alone it is a race against the clock, not for points
    o.daily = o.daily === true; // the day's fixed scatter: the same cards in the same places for everyone
    o.flutter = o.flutter === true && o.players === 1; // each suit in order, Ace to King (alone only)
    if (o.flutter) { o.mystery = false; o.scoring = 'one'; o.rounds = 1; }
    // Alone, or the day's scatter, it is one throw against the clock: its time is the result.
    if (o.players === 1 || o.daily) o.rounds = 1;
    if (!(o.daily && typeof o.day === 'string')) delete o.day; // the date where the player is (see dayFor in cards.js)
    if (!(o.daily && o.past === true)) delete o.past;           // a previous day's scatter, played again: it stays off that day's board
    return o;
  }
  const seats = (opts) => normalise(opts).players;

  // Ace is 1 and King is 13 when cards score their value.
  const value = (opts, card) => (opts.scoring === 'rank' ? RANKS.indexOf(card[0]) + 1 : 1);
  const total = (opts) => (opts.scoring === 'rank' ? 364 : 52);
  // What a card on the table scores for whoever picks it up.
  const worth = (opts, c) => (c.down ? c.worth : value(opts, c.card));
  const round1 = (x) => Math.round(x * 10) / 10;

  // The day a daily scatter belongs to when the page has not said: the date in Greenwich.
  const today = () => C.dayFor();
  const DAILY_SINCE = '2026-12-05'; // the first Daily Scatter: previous days can be played again back to here
  const FLUTTER_SINCE = '2026-12-07'; // the first Daily Flutter
  function hash(text) { // a number from a string, to seed the day's scatter
    let x = 2166136261;
    for (let i = 0; i < text.length; i++) x = Math.imul(x ^ text.charCodeAt(i), 16777619);
    return x >>> 0;
  }

  // The Flutter's layout: the cards spread over the table in a loose grid, so each can be seen, and in
  // the order they fall, Kings first and Aces last, each rank landing on those above it.
  function flutterLayout(rng) {
    const cells = [];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 8; c++) cells.push([c, r]);
    const spots = C.shuffle(cells, rng);
    const order = C.shuffle(C.deck(), rng).sort((a, b) => RANKS.indexOf(b[0]) - RANKS.indexOf(a[0]));
    return order.map((card, i) => {
      const [col, row] = spots[i];
      return {
        card, i, owner: null,
        x: round1(9 + col * 11.7 + (rng() - 0.5) * 5), y: round1(19 + row * 11 + (rng() - 0.5) * 4), r: Math.round(rng() * 50 - 25),
        mx: round1(10 + rng() * 80), my: round1(5 + rng() * 15),
      };
    });
  }
  // What the Flutter allows next: in each suit not yet done, the card after the last one taken (the
  // Ace in a suit not begun). The suits go along together, in any mix.
  function flutterNext(s, seat) {
    const taken = { S: 0, H: 0, D: 0, C: 0 };
    for (const c of s.cards) if (c.owner === seat) taken[c.card[1]]++;
    return C.SUITS.filter((su) => taken[su] < 13).map((su) => RANKS[taken[su]] + su);
  }

  function scatter(s) {
    // The daily scatter is laid out from the date alone, so everyone gets the same one.
    const rng = s.opts.daily ? C.seeded(hash(`${C.dayKey(s.day)}/${s.roundNo}/${s.opts.mystery ? 'm' : ''}${s.opts.flutter ? 'flutter' : ''}`)) : s.rng;
    // x and y are percentages of the table; (mx, my) is a point each card tumbles through on its way.
    s.cards = s.opts.flutter ? flutterLayout(rng) : C.shuffle(C.deck(), rng).map((card, i) => ({
      card, i, owner: null,
      x: round1(7 + rng() * 86), y: round1(17 + rng() * 70), r: Math.round(rng() * 360 - 180),
      mx: round1(10 + rng() * 80), my: round1(20 + rng() * 60),
    }));
    if (s.opts.mystery) {
      const worths = C.shuffle(MYSTERY.slice(), rng), times = s.opts.scoring === 'rank' ? 7 : 1;
      C.shuffle(s.cards.slice(), rng).slice(0, worths.length).forEach((c, k) => { c.down = true; c.worth = worths[k] * times; });
    }
    s.total = s.cards.reduce((t, c) => t + worth(s.opts, c), 0);
    s.round = s.names.map(() => 0);
    s.counts = s.names.map(() => 0);
    s.grabs = [];
    s.left = 52;
    s.ms = null; s.t0 = null;
    s.thrower = Math.floor(rng() * s.n);
    s.deal = Math.floor(Math.random() * 1e9); // tells one throw from the next, so each plays its opening once
    s.phase = 'throw';
    s.auto = THROW_MS;
    s.log.push(s.opts.flutter ? 'The Deck Fluttered Down, Kings First' : `Round ${s.roundNo}: ${s.names[s.thrower]} Threw the Whole Deck in the Air`);
  }

  function create(opts, names, rng) {
    opts = normalise(opts);
    const s = {
      game: 'pickup', opts, names: names.slice(), n: names.length, rng: rng || Math.random,
      roundNo: 1, scores: names.map(() => 0), seq: 0, log: [], winners: null,
      day: opts.daily ? C.dayFor(opts.day, null, DAILY_SINCE) : null,
    };
    s.past = !!s.day && (opts.past === true || C.pastDay(s.day));
    scatter(s);
    return s;
  }

  // The cards have landed: the count down, then the scramble starts.
  function advance(s) {
    if (s.phase === 'throw') { s.phase = 'count'; s.auto = COUNT_MS; return; }
    if (s.phase !== 'count') return;
    s.auto = 0;
    s.phase = 'play';
    s.t0 = Date.now();
  }

  const pending = (s) => (s.phase === 'play' ? s.names.map((_, i) => i) : []);

  function act(s, seat, a) {
    if (s.phase !== 'play') throw new Error(s.phase === 'count' ? 'Wait for Go' : 'The Cards Are Still in the Air');
    if (!a || a.type !== 'grab') throw new Error('Unknown Move');
    const c = s.cards.find((x) => x.card === a.card);
    if (!c) throw new Error('No Such Card');
    if (c.owner != null) return; // somebody else got there first: not an error, just too slow
    if (s.opts.flutter && !flutterNext(s, seat).includes(c.card)) throw new Error('Not That One: each suit in order, Ace to King.');
    c.owner = seat;
    s.counts[seat]++;
    s.round[seat] += worth(s.opts, c);
    s.left--;
    const grab = { card: c.card, seat, seq: ++s.seq, x: c.x, y: c.y, r: c.r };
    if (c.down) { grab.down = true; grab.worth = c.worth; } // turned over: now everyone sees what it was worth
    s.grabs.push(grab);
    if (s.grabs.length > 8) s.grabs.shift();
    if (s.left === 0) finish(s);
  }

  function finish(s) {
    s.ms = Date.now() - s.t0;
    s.allMs = (s.allMs || 0) + s.ms; // every throw's time together, for a game of more than one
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
    if (s.opts.flutter) { const want = flutterNext(s, seat); return { type: 'grab', card: want[Math.floor(Math.random() * want.length)] }; }
    const loose = s.cards.filter((c) => c.owner == null);
    const looks = { slow: 1, normal: 3, fast: 8 }[s.opts.pace];
    let pick = null;
    for (let k = 0; k < looks; k++) {
      const c = loose[Math.floor(Math.random() * loose.length)];
      // A face-down card could be anything, so to a computer player it is an ordinary one.
      const see = (x) => (x.down ? (s.opts.scoring === 'rank' ? 7 : 1) : value(s.opts, x.card));
      if (!pick || see(c) > see(pick)) pick = c;
    }
    return { type: 'grab', card: pick.card };
  }

  // How long a computer player takes to reach its next card (the room asks before each grab).
  function botDelay(s) {
    const [lo, hi] = PACE[s.opts.pace];
    return lo + Math.random() * (hi - lo);
  }

  // Every seat (and anyone watching) sees the same table. The one hidden thing is what a face-down
  // mystery card is worth, which nobody is told until it has been picked up.
  function view(s, seat) {
    const mine = seat >= 0 ? s.cards.filter((c) => c.owner === seat) : [];
    const bonus = {};
    for (const c of mine) if (c.down) bonus[c.card] = c.worth;
    return {
      game: 'pickup', phase: s.phase, deal: s.deal, roundNo: s.roundNo, rounds: s.opts.rounds, scoring: s.opts.scoring,
      mystery: s.opts.mystery, day: s.day, past: !!s.past, flutter: !!s.opts.flutter,
      cards: s.cards.filter((c) => c.owner == null).map((c) => {
        const o = { card: c.card, i: c.i, x: c.x, y: c.y, r: c.r, mx: c.mx, my: c.my };
        if (c.down) o.down = true;
        return o;
      }),
      hand: mine.map((c) => c.card), bonus,
      grabs: s.grabs, left: s.left, total: s.total == null ? total(s.opts) : s.total,
      counts: s.counts, round: s.round, scores: s.scores,
      thrower: s.thrower, ms: s.ms, allMs: s.allMs != null ? s.allMs : s.ms, winners: s.winners, log: s.log,
    };
  }

  return {
    id: 'pickup', name: '52 Pickup', realtime: true, defaults, normalise, seats, create, act, advance, next, pending, view, bot, botDelay,
    value, total, today, since: DAILY_SINCE, flutterSince: FLUTTER_SINCE, MYSTERY, THROW_MS, COUNT_MS, flutterNext,
  };
});
