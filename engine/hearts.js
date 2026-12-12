// Hearts for 3 to 5 players. "American" and "British" (Black Maria) are presets over a set of
// independent rule options, so any mix of opening lead, heart-leading and passing rules can be played.
// A rule missing from a game's options (a game saved before the rule was added) plays as it always did.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).hearts = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const { rv } = C;

  const PRESETS = {
    american: { firstLead: 'twoClubs', heartsLead: 'broken', safeFirstTrick: true, passMode: 'rotate4', passCount: 3, spades: false, jack: false, moon: true, moonEnds: true, moonScore: 'others', spot: false, sun: false, ten: false, tie: 'share', exact: 'none' },
    british: { firstLead: 'dealerLeft', heartsLead: 'anytime', safeFirstTrick: false, passMode: 'right', passCount: 3, spades: false, jack: false, moon: false, moonEnds: true, moonScore: 'others', spot: false, sun: false, ten: false, tie: 'share', exact: 'none' },
  };
  const PASS_MODES = {
    rotate4: ['left', 'right', 'across', 'hold'],
    rotate3h: ['left', 'right', 'hold'],
    rotate3: ['left', 'right', 'across'],
    rotate2: ['left', 'right'],
    left: ['left'], right: ['right'], across: ['across'], none: ['hold'],
    // Five players only (one of Pagat's patterns): two places left, and later two places right.
    rotate8: ['left', 'right', 'left2', 'hold', 'left', 'right', 'right2', 'hold'],
  };
  // With three players nobody sits across, so a pattern that passes across becomes the same
  // pattern without it. With five, passing across is two places to the left one time and two to
  // the right the next: Left, Right, Across, Hold is Left, Right, Two Left, Two Right, Hold.
  const THREE_PASS = { rotate3h: 'rotate4', rotate3: 'rotate2', across: 'none' };
  const FIVE_PASS = { across: 'none', rotate3: 'rotate4' }; // (no Left, Right, Across at five: it gains its Hold)
  function fitPass(players, mode) {
    if (players === 3 && THREE_PASS[mode]) return THREE_PASS[mode];
    if (players === 5 && FIVE_PASS[mode]) return FIVE_PASS[mode];
    if (players !== 5 && mode === 'rotate8') return 'rotate4';
    return mode;
  }
  // How many seats to the left each pass goes.
  const PASS_OFF = { left: 1, across: 2, left2: 2, right2: -2, right: -1 };
  const passOff = (dir, n) => (PASS_OFF[dir] + n) % n;
  const defaults = Object.assign({ style: 'american', players: 4, target: 100, showTaken: false, autoLast: true }, PRESETS.american);
  const TARGET = [10, 1000]; // the lowest and highest score a game may be played to

  // ---------- what each card is worth (Advanced Rules) ----------
  // A table may give any card any whole number of points from -50 to 50 (`points`: each card worth
  // something, as the card and its points, joined by commas in the deck's order: "QS13,JD-10").
  // More than nothing is a penalty card; less is a bonus, as the J♦ is. Then the Heart Values,
  // Spade Penalties and Jack of Diamonds settings say nothing, and the moon is taking every card
  // worth more than nothing. `moonPts`, if given (1 to 500), is what a moon is worth instead of
  // every penalty point there is. (Tables set up before any card could score said it as seventeen
  // numbers for PTS_CARDS in order: those are read as they were and put the new way.)
  const PTS_CARDS = ['2H', '3H', '4H', '5H', '6H', '7H', '8H', '9H', 'TH', 'JH', 'QH', 'KH', 'AH', 'QS', 'KS', 'AS', 'JD'];
  const PTS = [-50, 50], MOON_PTS = [1, 500];
  const DECK = C.deck();
  const parsed = new Map(); // points text -> { card: points } or null, as it is read over and over
  function parse(text) {
    if (typeof text !== 'string' || text.length > 400) return null;
    if (parsed.has(text)) return parsed.get(text);
    let t = {};
    if (/^-?\d{1,2}(,-?\d{1,2}){16}$/.test(text)) text.split(',').forEach((x, i) => { if (Number(x)) t[PTS_CARDS[i]] = Number(x); });
    else if (text === '' || !text.split(',').every((x) => /^[2-9TJQKA][SHDC]-?\d{1,2}$/.test(x))) t = null;
    else for (const x of text.split(',')) { if (t[x.slice(0, 2)] !== undefined) { t = null; break; } if (Number(x.slice(2))) t[x.slice(0, 2)] = Number(x.slice(2)); }
    if (parsed.size > 200) parsed.clear();
    parsed.set(text, t);
    return t;
  }
  // A table of points as text, each card worth something in the deck's order.
  const textOf = (t) => DECK.filter((c) => t[c]).map((c) => c + t[c]).join(',');
  // The cards a table of this many is dealt: three drop one 2 (the 2♦, or the 2♣ where it does not lead), five both.
  const dealtDeck = (n, o) => (n === 3 ? DECK.filter((c) => c !== (o.firstLead === 'twoClubs' ? '2D' : '2C')) : n === 5 ? DECK.filter((c) => c !== '2D' && c !== '2C') : DECK);
  // Why a points table cannot be played, in a few words, or null if it can. `o`, if given, is the
  // rest of the table's rules: a card left out of the deck for three or five players counts for nothing.
  function checkPoints(text, o) {
    const t = parse(text);
    if (!t) return 'Not a Table of Points';
    const v = Object.values(t);
    if (v.some((x) => x < PTS[0] || x > PTS[1])) return `Each Card Is Worth ${PTS[0]} to ${PTS[1]}`;
    const inPlay = o ? dealtDeck(o.players, o).map((c) => t[c] || 0) : v;
    // Scores must climb towards the target, or the game would never end.
    if (!inPlay.some((x) => x > 0)) return 'At Least One Card Must Cost Points';
    if (inPlay.reduce((a, b) => a + b, 0) < 1) return 'The Penalties Must Outweigh the Bonuses';
    return null;
  }
  const tableOf = (text) => parse(text) || {};
  // What the cards are worth at this table, { card: points } for every card worth something,
  // whichever way it was set.
  function pointsOf(opts) {
    const o = normalise(opts), s = { opts: o }, t = {};
    for (const c of DECK) { const x = points(s, c); if (x) t[c] = x; }
    return t;
  }
  // A points table the everyday settings can say as well is put that way, so that the rules can
  // match a rule set again. One that cannot be played is dropped; the old way of writing one is put the new way.
  function canon(opts) {
    if (opts.points === undefined) return opts;
    const o = Object.assign({}, opts);
    if (checkPoints(opts.points)) { delete o.points; return o; }
    const text = textOf(tableOf(opts.points));
    for (const spot of [false, true]) for (const spades of [false, true]) for (const jack of [false, true]) {
      const plain = { spot, spades, jack };
      if (textOf(pointsOf(plain)) === text) { delete o.points; return Object.assign(o, plain); }
    }
    o.points = text;
    return o;
  }
  // Settings only Advanced Rules sets: a table with any of them is no rule set's.
  const ADVANCED = ['points', 'moonPts'];
  const bespoke = (opts) => { const o = normalise(opts); return o.points !== undefined || o.moonPts !== undefined; };

  function normalise(opts) {
    opts = opts || {};
    const o = Object.assign({ style: 'american', players: 4, target: 100 }, PRESETS[opts.style] || PRESETS.american, opts);
    o.players = o.players === 3 || o.players === 5 ? o.players : 4;
    o.passCount = Math.max(1, Math.min(4, Math.floor(o.passCount) || 3));
    if (!Object.prototype.hasOwnProperty.call(PASS_MODES, o.passMode)) o.passMode = 'rotate4';
    o.passMode = fitPass(o.players, o.passMode);
    o.target = Math.max(TARGET[0], Math.min(TARGET[1], Math.floor(o.target) || 100));
    o.showTaken = o.showTaken === true;
    o.autoLast = o.autoLast !== false; // a player's last card played for them when their turn comes (see forced)
    o.moonEnds = o.moonEnds !== false;
    o.jack = o.jack === true;
    o.moonScore = o.moonScore === 'self' || o.moonScore === 'best' ? o.moonScore : 'others';
    o.spot = o.spot === true;
    o.sun = o.sun === true;
    o.ten = o.ten === true;
    o.tie = o.tie === 'play' ? 'play' : 'share';
    o.exact = o.exact === 'half' || o.exact === 'zero' ? o.exact : 'none';
    // Points of the table's own: refused if they cannot be played (the everyday settings then
    // stand), and a moon worth a set amount, kept within bounds. Either makes the rules no rule set's.
    if (o.points !== undefined) { if (checkPoints(o.points, o)) delete o.points; else o.points = textOf(tableOf(o.points)); }
    if (o.moonPts !== undefined) {
      const m = Math.round(Number(o.moonPts));
      if (o.moon && m >= MOON_PTS[0]) o.moonPts = Math.min(MOON_PTS[1], m); else delete o.moonPts;
    }
    // A moon needs two cards or more that cost points (with one, taking it would be a moon every
    // hand), and a moon the shooter may take off is worth no more than a hand's penalties, or the
    // scores could go down for ever and never reach the target.
    // With points of the table's own a moon always goes to everyone else (bonus cards can leave a
    // hand worth little, and a shooter taking off more than that would pull the scores down), and a
    // set moon is worth at least enough to outweigh the bonus cards.
    // With only one card costing points, every score moves by that card alone: where landing on
    // the target exactly cuts a score back, a game could go round for ever, and nobody would pass it.
    if (o.points !== undefined && dealtDeck(o.players, o).filter((c) => points({ opts: o }, c) > 0).length < 2) o.exact = 'none';
    if (o.moon && (o.points !== undefined || o.moonPts !== undefined)) {
      const v = dealtDeck(o.players, o).map((c) => points({ opts: o }, c)), costs = v.filter((x) => x > 0), off = v.filter((x) => x < 0).reduce((a, b) => a + b, 0);
      if (costs.length < 2) { o.moon = false; delete o.moonPts; } else {
        if (o.points !== undefined) o.moonScore = 'others';
        if (o.moonPts !== undefined) {
          if (o.moonScore !== 'others') o.moonPts = Math.min(o.moonPts, costs.reduce((a, b) => a + b, 0));
          o.moonPts = Math.min(MOON_PTS[1], Math.max(o.moonPts, Math.ceil((1 - off) / (o.players - 1))));
        }
      }
    }
    if (o.points !== undefined || o.moonPts !== undefined) o.style = 'custom';
    return o;
  }

  function log(s, text) { s.log.push(text); if (s.log.length > 80) s.log.shift(); }

  // What a card taken in a trick scores. The Jack of Diamonds, where the table plays it, takes 10
  // off: it is a bonus, not a penalty card, and plays no part in shooting the moon. Spot Hearts
  // (face value): each heart counts its rank, 2 to 14 for the Ace, and the Q♠ 25.
  function points(s, card) {
    if (s.opts.points) return tableOf(s.opts.points)[card] || 0;
    if (card[1] === 'H') return s.opts.spot ? rv(card) : 1;
    if (card === 'QS') return s.opts.spot ? 25 : 13;
    if (s.opts.spades) { if (card === 'KS') return 10; if (card === 'AS') return 7; }
    if (card === 'JD' && s.opts.jack) return -10;
    return 0;
  }
  const penalty = (s, card) => Math.max(0, points(s, card));
  // Every penalty point in a hand: 26, 43 with the K♠ and A♠, 129 or 146 at face value. (Only the
  // cards dealt: with points of the table's own, a 2 left out for three or five players may have been worth some.)
  const allPen = (s) => dealtDeck(s.n, s.opts).reduce((t, c) => t + penalty(s, c), 0);
  // The card that opens the first trick where the 2♣ leads: with five players the 2♣ is out, and the 3♣ leads.
  const opener = (s) => (s.n === 5 ? '3C' : '2C');
  // Where the table plays it, the 10♣ doubles whatever its taker scores for the hand.
  const times = (s, i) => (s.opts.ten && s.taken[i].includes('TC') ? 2 : 1);

  function create(opts, names, rng) {
    opts = normalise(opts);
    rng = rng || Math.random;
    const n = names.length;
    const s = {
      game: 'hearts', opts, names, n, rng, log: [],
      scores: new Array(n).fill(0), dealer: Math.floor(rng() * n), handNo: 0,
    };
    deal(s);
    return s;
  }

  function passDirection(s) {
    let seq = PASS_MODES[s.opts.passMode];
    if (s.n === 3) seq = seq.filter((d) => d !== 'across');
    if (s.n === 5) seq = seq.flatMap((d) => (d === 'across' ? ['left2', 'right2'] : [d]));
    if (!seq.length) seq = ['hold'];
    return seq[(s.handNo - 1) % seq.length];
  }

  function deal(s) {
    s.handNo++;
    // Three players: drop one low card so the deck divides evenly, keeping the 2♣ if it has to lead.
    // Five: drop the 2♦ and the 2♣, and the 3♣ leads in its place.
    const deck = dealtDeck(s.n, s.opts).slice();
    C.shuffle(deck, s.rng);
    const per = deck.length / s.n;
    s.hands = [];
    for (let i = 0; i < s.n; i++) s.hands.push(C.sortHand(deck.slice(i * per, (i + 1) * per)));
    s.taken = s.hands.map(() => []);
    s.trick = []; s.trickNo = 0; s.trickWinner = null; s.lastTrick = null; s.trickList = [];
    s.heartsBroken = false; s.handResult = null; s.auto = 0; s.claim = null;
    s.received = s.hands.map(() => null);
    s.passDir = passDirection(s);
    if (s.passDir === 'hold') {
      log(s, `Hand ${s.handNo}: No Passing`);
      startPlay(s);
    } else {
      s.phase = 'pass'; s.turn = null;
      s.passSel = s.hands.map(() => null);
      log(s, `Hand ${s.handNo}: Pass ${s.opts.passCount} ${DIR_WORD[s.passDir]}`);
    }
  }

  const DIR_WORD = { left: 'Left', right: 'Right', across: 'Across', left2: 'Two Places Left', right2: 'Two Places Right' };

  function startPlay(s) {
    s.phase = 'play';
    s.leader = s.opts.firstLead === 'twoClubs'
      ? s.hands.findIndex((h) => h.includes(opener(s)))
      : (s.dealer + 1) % s.n;
    s.turn = s.leader;
  }

  function legal(s, seat) {
    const hand = s.hands[seat], o = s.opts;
    const first = s.trickNo === 0;
    const clean = (cards) => { // no penalty cards on the first trick, unless there is nothing else
      if (!(first && o.safeFirstTrick)) return cards;
      const safe = cards.filter((c) => !penalty(s, c));
      return safe.length ? safe : cards;
    };
    if (!s.trick.length) {
      if (first && o.firstLead === 'twoClubs') return [opener(s)];
      let cards = hand.slice();
      // Hearts led only once broken: by a heart, or where the table plays it, by the Q♠ as well.
      if ((o.heartsLead === 'broken' || o.heartsLead === 'queen') && !s.heartsBroken) {
        const other = cards.filter((c) => c[1] !== 'H');
        if (other.length) cards = other;
      }
      return clean(cards);
    }
    const follow = hand.filter((c) => c[1] === s.trick[0].card[1]);
    return clean(follow.length ? follow : hand.slice());
  }

  // Cards passed can be taken back while the table is still waiting on somebody else's (they change
  // hands the moment the last player has chosen). The room lets this one move through from a
  // player it is not waiting on.
  const mayAlso = (s, seat, a) => s.phase === 'pass' && !!s.passSel[seat] && !!a && a.type === 'unpass';

  function act(s, seat, a) {
    if (a.type === 'unpass') {
      if (s.phase !== 'pass' || !s.passSel[seat]) throw new Error('You Have No Cards to Take Back');
      s.passSel[seat] = null;
      return;
    }
    if (a.type === 'pass') {
      if (s.phase !== 'pass' || s.passSel[seat]) throw new Error('You Cannot Pass Cards Now');
      const cards = Array.from(new Set(Array.isArray(a.cards) ? a.cards : [])); // (anything but a list is no cards)
      if (cards.length !== s.opts.passCount || !cards.every((c) => s.hands[seat].includes(c))) {
        throw new Error(`Choose ${s.opts.passCount} Cards to Pass`);
      }
      s.passSel[seat] = cards;
      if (s.passSel.every(Boolean)) exchange(s);
      return;
    }
    if (a.type === 'play') {
      if (s.phase !== 'play' || s.turn !== seat) throw new Error('It Is Not Your Turn');
      if (!legal(s, seat).includes(a.card)) throw new Error('You Cannot Play That Card');
      s.hands[seat].splice(s.hands[seat].indexOf(a.card), 1);
      s.trick.push({ seat, card: a.card });
      if (a.card[1] === 'H' && !s.heartsBroken) { s.heartsBroken = true; log(s, 'Hearts Are Broken'); }
      if (a.card === 'QS' && s.opts.heartsLead === 'queen' && !s.heartsBroken) { s.heartsBroken = true; log(s, 'The Q♠ Breaks Hearts'); }
      if (s.trick.length === s.n) {
        s.trickWinner = C.trickWinner(s.trick, null).seat;
        s.turn = null; s.auto = 1300;
      } else {
        s.turn = (seat + 1) % s.n;
      }
      return;
    }
    if (a.type === 'claim') {
      // Every trick left, at once: only offered when it cannot fail. The claimer's hand goes face up.
      if (!mayClaim(s, seat)) throw new Error('You Cannot Claim the Rest Yet');
      const left = s.hands[seat].length;
      s.claim = { seat, hand: s.hands[seat].slice(), tricks: left };
      for (let i = 0; i < s.n; i++) { s.taken[seat].push(...s.hands[i]); s.hands[i] = []; }
      s.trickNo += left; s.turn = null;
      log(s, `${s.names[seat]} Claims the Last ${left} Tricks`);
      scoreHand(s);
      return;
    }
    throw new Error('Unknown Move');
  }

  // A claim is offered on the claimer's lead (not on the first trick, which has its own rules), with
  // at least two tricks left, when their cards must take every one of them.
  function mayClaim(s, seat) {
    if (s.phase !== 'play' || s.turn !== seat || s.trick.length || s.trickNo === 0 || s.hands[seat].length < 2) return false;
    return C.winsAll(s.hands[seat], [].concat(...s.taken), null);
  }

  function exchange(s) {
    const off = passOff(s.passDir, s.n);
    for (let i = 0; i < s.n; i++) s.hands[i] = s.hands[i].filter((c) => !s.passSel[i].includes(c));
    for (let i = 0; i < s.n; i++) {
      const to = (i + off) % s.n;
      s.hands[to].push(...s.passSel[i]);
      s.received[to] = s.passSel[i].slice();
    }
    s.hands.forEach((h) => C.sortHand(h));
    s.passSel = null;
    startPlay(s);
  }

  // Timed step after a trick is complete: gather it in and lead to the next.
  function advance(s) {
    s.auto = 0;
    const w = s.trickWinner;
    const cards = s.trick.map((t) => t.card);
    s.taken[w].push(...cards);
    const pts = cards.reduce((t, c) => t + points(s, c), 0);
    if (pts) log(s, `${s.names[w]} Takes ${pts} Point${pts === 1 ? '' : 's'}`);
    s.lastTrick = { cards: s.trick, winner: w };
    s.trickList = (s.trickList || []).concat([s.lastTrick]); // every trick of the hand, for the menu's Tricks Played
    s.trick = []; s.trickWinner = null; s.trickNo++;
    if (s.hands[0].length) {
      // The moon is shot the moment one player holds every penalty card. Where the table plays it
      // that way the hand ends there: the tricks left cannot change anything. Unless the sun counts
      // and the shooter has taken every trick so far: then the hand goes on until they lose one. Nor
      // while a card that still changes the score is in someone's hand: the 10♣ that doubles, or
      // the J♦ worth 10 off.
      const all = allPen(s);
      let shooter = s.opts.moon && s.opts.moonEnds === true && all > 0 ? penPoints(s).findIndex((p) => p === all) : -1;
      if (shooter >= 0 && s.opts.sun && s.taken[shooter].length === s.trickNo * s.n) shooter = -1;
      if (shooter >= 0 && s.hands.some((hand) => (s.opts.ten && hand.includes('TC')) || hand.some((c) => points(s, c) < 0))) shooter = -1;
      if (shooter < 0) { s.leader = s.turn = w; return; }
      log(s, `${s.names[shooter]} Has Every Penalty Card: The Hand Ends There`);
      scoreHand(s);
      s.handResult.early = s.hands[0].length;
      return;
    }
    scoreHand(s);
  }

  // What each player has taken this hand: rawPoints before the 10♣, handPoints with it.
  function rawPoints(s) { return s.taken.map((cards) => cards.reduce((t, c) => t + points(s, c), 0)); }
  function handPoints(s) { return rawPoints(s).map((p, i) => p * times(s, i)); }
  function penPoints(s) { return s.taken.map((cards) => cards.reduce((t, c) => t + penalty(s, c), 0)); }

  // How the game stands on these scores: a score of exactly the target first cut (where the table
  // plays it) to half the target or to nothing; then, once anybody has reached the target, the game is
  // over and the lowest score wins, unless (where the table plays it) the lowest is tied, when
  // another hand is played.
  function standing(s, scores) {
    const t = s.opts.target, cut = s.opts.exact === 'half' ? Math.floor(t / 2) : s.opts.exact === 'zero' ? 0 : null;
    const exact = cut == null ? [] : scores.map((x, i) => (x === t ? i : -1)).filter((i) => i >= 0);
    scores = scores.map((x, i) => (exact.includes(i) ? cut : x));
    const best = Math.min(...scores);
    const winners = scores.map((x, i) => (x === best ? i : -1)).filter((i) => i >= 0);
    const reached = scores.some((x) => x >= t);
    const tie = reached && winners.length > 1 && s.opts.tie === 'play';
    return { scores, exact, cut, over: reached && !tie, tie, winners };
  }

  function scoreHand(s) {
    const pen = penPoints(s), raw = rawPoints(s);
    const total = pen.reduce((a, b) => a + b, 0);
    let pts = handPoints(s), moon = null, sun = false, how = null;
    if (s.opts.moon) {
      const shooter = pen.findIndex((p) => p === total && total > 0);
      if (shooter >= 0) {
        moon = shooter;
        // Taking every trick as well, where the sun counts, scores the moon twice over.
        const cards = s.taken.reduce((t, x) => t + x.length, 0);
        sun = s.opts.sun === true && !s.hands.some((h) => h.length) && s.taken[shooter].length === cards;
        const worth = (s.opts.moonPts || total) * (sun ? 2 : 1);
        // Either everyone else takes the points, or the shooter takes them off their own score.
        // The Jack of Diamonds' 10 off still goes to whoever took it, and the 10♣ doubles the lot.
        const bonus = raw.map((p, i) => p - pen[i]);
        const scored = (self) => pen.map((_, i) => ((self ? (i === shooter ? -worth : 0) : (i === shooter ? 0 : worth)) + bonus[i]) * times(s, i));
        how = s.opts.moonScore === 'self' ? 'self' : 'others';
        // Whichever is better for the shooter: the others take the points, unless that would make
        // one of them the winner; then the shooter takes them off instead.
        if (s.opts.moonScore === 'best') {
          const then = standing(s, s.scores.map((x, i) => x + scored(false)[i]));
          if (then.over && then.winners.some((i) => i !== shooter)) how = 'self';
        }
        pts = scored(how === 'self');
        log(s, `${s.names[shooter]} Shoots the ${sun ? 'Sun' : 'Moon'}!` + (how === 'self' ? ` ${worth} Off Their Score` : ''));
      }
    }
    const now = standing(s, s.scores.map((x, i) => x + pts[i]));
    s.scores = now.scores;
    for (const i of now.exact) log(s, `${s.names[i]} Lands on ${s.opts.target} Exactly: Back to ${now.cut}`);
    s.handResult = { points: pts, moon, sun, how, exact: now.exact.length ? now.exact : null, tie: now.tie };
    s.turn = null;
    if (now.over) {
      s.winners = now.winners;
      s.phase = 'gameOver';
      log(s, `${s.winners.map((i) => s.names[i]).join(' and ')} Win${s.winners.length > 1 ? '' : 's'} the Game`);
    } else {
      if (now.tie) log(s, `${now.winners.map((i) => s.names[i]).join(' and ')} Tie for the Lowest Score: Another Hand`);
      s.phase = 'handOver';
    }
  }

  function next(s) {
    if (s.phase !== 'handOver') return;
    s.dealer = (s.dealer + 1) % s.n;
    deal(s);
  }

  // A move with no choice in it, made for whoever it falls to, when the table plays it so (opts.autoLast,
  // on unless turned off): a player's last card. The room makes it at the computer's pace, and it is
  // not counted as a move made for them. (Asked for by the owner, 12 December 2026.)
  function forced(s, seat) {
    if (s.opts.autoLast === false || s.phase !== 'play' || s.turn !== seat || s.hands[seat].length !== 1) return null;
    return { type: 'play', card: s.hands[seat][0] };
  }

  function pending(s) {
    if (s.phase === 'pass') return s.passSel.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0);
    if (s.phase === 'play' && s.turn != null) return [s.turn];
    return [];
  }

  function view(s, seat) {
    const mine = seat >= 0 && seat < s.n;
    return {
      game: 'hearts', phase: s.phase, opts: s.opts, n: s.n, handNo: s.handNo, dealer: s.dealer,
      hand: mine ? s.hands[seat] : [], counts: s.hands.map((h) => h.length),
      passDir: s.passDir, passCount: s.opts.passCount,
      passed: s.phase === 'pass' && mine ? !!s.passSel[seat] : false,
      passing: s.phase === 'pass' && mine && s.passSel[seat] ? s.passSel[seat].slice() : null, // (their own, to show them)
      waitingOn: s.phase === 'pass' ? pending(s) : [],
      received: mine && s.phase === 'play' && s.trickNo === 0 ? s.received[seat] : null,
      // The card that must open the hand, while it still has to be led.
      opening: s.phase === 'play' && s.trickNo === 0 && !s.trick.length && s.opts.firstLead === 'twoClubs' ? opener(s) : null,
      trick: s.trick, trickWinner: s.trickWinner, leader: s.leader, turn: s.turn,
      legal: mine && s.phase === 'play' && s.turn === seat ? legal(s, seat) : null,
      mayClaim: mine && mayClaim(s, seat), claim: s.claim,
      scores: s.scores, handPoints: handPoints(s), heartsBroken: s.heartsBroken,
      // Where the table plays it that way: the penalty cards each player has taken this hand, face up.
      takenPen: s.opts.showTaken ? s.taken.map((cards) => cards.filter((c) => points(s, c) !== 0 || (c === 'TC' && s.opts.ten))) : null,
      handResult: s.handResult, lastTrick: s.lastTrick, trickList: s.trickList || (s.lastTrick ? [s.lastTrick] : []), winners: s.winners || null,
      // Once the hand is scored: the cards worth something that each player took, with what each was
      // worth at this table (the 10♣, where it doubles, as 0), for the result to say who took what.
      took: s.handResult ? s.taken.map((cards) => cards.filter((c) => points(s, c) !== 0 || (c === 'TC' && s.opts.ten)).map((c) => [c, points(s, c)])) : null,
      log: s.log.slice(-40),
    };
  }

  // ---------- bot ----------

  // Shooting the moon, where the table plays it. A computer player with a hand that can win nearly
  // every trick (high hearts, the Queen of Spades or her guards, and Aces and Kings elsewhere) goes
  // for it, and gives up the moment someone else takes a penalty card.
  function moonHand(hand, s) {
    // (With points of the table's own, nobody plans a moon: the hand that makes one is anybody's guess.)
    if (s && s.opts.points) return false;
    const has = (c) => hand.includes(c);
    const hearts = hand.filter((c) => c[1] === 'H');
    const tops = hand.filter((c) => c[0] === 'A' || c[0] === 'K').length;
    const lows = hand.filter((c) => rv(c) <= 6 && c[1] !== 'H').length;
    return has('AH') && has('KH') && (has('QH') || hearts.length >= 6) && hearts.length >= 5
      && (has('QS') ? has('AS') || has('KS') || hand.filter((c) => c[1] === 'S').length >= 4 : has('AS') && has('KS'))
      && tops >= 5 && lows <= 2;
  }
  // Is this player going for the moon? Planned on the hand they play with, kept while nobody else
  // has taken a penalty card.
  function shooting(s, seat) {
    if (!s.opts.moon) return false;
    if (!s.moonPlan || s.moonPlan.hand !== s.handNo) s.moonPlan = { hand: s.handNo };
    const key = 'seat' + seat;
    if (!(key in s.moonPlan)) s.moonPlan[key] = s.phase === 'play' && s.trickNo === 0 && !s.trick.some((t) => t.seat === seat) ? moonHand(s.hands[seat], s) : false;
    if (!s.moonPlan[key]) return false;
    const pen = penPoints(s);
    if (pen.some((p, i) => p > 0 && i !== seat)) { s.moonPlan[key] = false; return false; }
    return true;
  }
  // Somebody else may be shooting the moon: one player has every penalty point taken so far, and
  // enough of them to be worth stopping. Taking a heart oneself, or giving one to anybody else, stops it.
  function moonThreat(s, seat) {
    if (!s.opts.moon) return null;
    const pen = penPoints(s), holders = pen.map((p, i) => (p > 0 ? i : -1)).filter((i) => i >= 0);
    if (holders.length > 1) return null;
    // Tricks won so far this hand, and who has won them all.
    const won = s.taken.map((t) => t.length / s.n);
    const runner = won.findIndex((w) => w > 0 && w === s.trickNo);
    if (!holders.length) return runner >= 0 && runner !== seat && s.trickNo >= 3 ? runner : null; // nothing taken yet, but every trick to one player
    const who = holders[0], got = pen[who];
    if (who === seat) return null;
    // The more they have taken, and the more tricks, the surer it is; late in the hand even a few points will do.
    // The Queen alone is often taken unwillingly, so it counts for less than hearts.
    const hearts = s.taken[who].filter((c) => (s.opts.points ? penalty(s, c) > 0 : c[1] === 'H')).length; // (with points of the table's own, its penalty cards)
    return hearts >= 5 || (hearts >= 3 && s.trickNo >= 5) || (hearts >= 1 && s.trickNo >= 8) || (who === runner && s.trickNo >= 2) || (won[who] >= s.trickNo - 1 && s.trickNo >= 5) ? who : null;
  }

  // Somebody else is going for the sun: they have taken every penalty card and every trick so far,
  // where taking every trick counts. Winning any one trick stops it.
  function sunThreat(s, seat) {
    if (!s.opts.moon || !s.opts.sun || !s.trickNo) return null;
    const who = s.taken.findIndex((t) => t.length === s.trickNo * s.n);
    return who >= 0 && who !== seat && penPoints(s)[who] === allPen(s) ? who : null;
  }

  // The cards worth 5 or more at this table: the ones a computer player watches out for.
  const bigCards = (s) => C.deck().filter((c) => penalty(s, c) >= 5);

  function botPass(s, seat) {
    const hand = s.hands[seat];
    // Going for the moon: keep the high cards and pass the low ones.
    // (A bonus card, the J♦ worth 10 off, is kept as well: it is taken with everything else.)
    if (s.opts.moon && moonHand(hand, s)) {
      const worth = (c) => rv(c) + (c[1] === 'H' ? 20 : 0) + (points(s, c) < 0 ? 40 : 0);
      return hand.slice().sort((a, b) => worth(a) - worth(b)).slice(0, s.opts.passCount);
    }
    const len = {}; for (const c of hand) len[c[1]] = (len[c[1]] || 0) + 1;
    const lowSpades = hand.filter((c) => c[1] === 'S' && rv(c) < 12).length;
    // With points of the table's own: the costliest cards go first, and the high cards of a suit
    // whose big penalty card is still to be found, which could be made to take it.
    const big = s.opts.points ? bigCards(s) : null;
    const danger = (c) => {
      const r = rv(c);
      if (points(s, c) < 0) return -50 + r; // a bonus card (the J♦ worth 10 off) is kept, never passed
      if (big) {
        let d = r * 2 + (penalty(s, c) ? 30 + 4 * penalty(s, c) : 0);
        if (big.some((b) => b !== c && b[1] === c[1] && rv(c) > rv(b) && !hand.includes(b))) d += 25;
        if (c === 'TC' && s.opts.ten) d += 10;
        if (len[c[1]] <= 2) d += 12;
        return d;
      }
      if (c === 'QS') return lowSpades >= 4 ? 20 : 100;
      if (c === 'AS' || c === 'KS') return s.opts.spades ? 95 : (lowSpades >= 3 ? 30 : 85);
      let d = r * 2;
      if (c[1] === 'H') d += (r >= 10 ? 14 : 2) + (s.opts.spot ? r : 0); // at face value a high heart costs more
      if (c === 'TC' && s.opts.ten) d += 10; // it doubles a bad hand
      if (c[1] !== 'S' && len[c[1]] <= 2) d += 12; // emptying a short suit gives room to discard later
      if (c[1] === 'S') d -= 10; // low spades guard against the queen
      return d;
    };
    return hand.slice().sort((a, b) => danger(b) - danger(a)).slice(0, s.opts.passCount);
  }

  function botPlay(s, seat) {
    const cards = legal(s, seat);
    // (The moon is planned on the first card a player plays, so it is planned even when that card
    // is forced, as the 2♣ is: otherwise whoever holds the 2♣ would never go for the moon.)
    const shoot = shooting(s, seat);
    if (cards.length === 1) return cards[0];
    // The 10♣, where it doubles its taker's points, is a card to give away like a small penalty card.
    const pen = (c) => points(s, c) || (c === 'TC' && s.opts.ten ? 4 : 0);
    const byRank = (a, b) => rv(a) - rv(b);
    const played = new Set();
    for (const t of s.taken) for (const c of t) played.add(c);
    const queenOut = !played.has('QS') && !s.hands[seat].includes('QS');
    const suitOf = s.trick.length ? s.trick[0].card[1] : null;
    const winning = () => { const t = s.trick.filter((x) => x.card[1] === suitOf); return t.reduce((a, b) => (rv(b.card) > rv(a.card) ? b : a)); };

    // Going for the moon: win everything. Lead and follow high; when void, throw away a low card
    // that is not a penalty card, since a penalty card given away ends the attempt.
    if (shoot) {
      if (!s.trick.length) return cards.slice().sort((a, b) => rv(b) - rv(a))[0];
      if (cards[0][1] === suitOf) return cards.slice().sort((a, b) => rv(b) - rv(a))[0];
      // (Nor a bonus card, such as the J♦ worth 10 off: that is worth keeping for a trick of one's own.)
      const safe = cards.filter((c) => !points(s, c));
      return (safe.length ? safe : cards).slice().sort((a, b) => rv(a) - rv(b))[0];
    }

    // Stopping somebody else's sun: win a trick, any trick. Lead the highest card held; following,
    // beat them as cheaply as possible, or with the highest card held while they are still to play.
    const sunner = sunThreat(s, seat);
    if (sunner != null) {
      if (!s.trick.length) return cards.slice().sort((a, b) => rv(b) - rv(a))[0];
      const top = winning(), over = cards.filter((c) => c[1] === suitOf && rv(c) > rv(top.card)).sort(byRank);
      const toPlay = !s.trick.some((t) => t.seat === sunner);
      if (over.length && (top.seat === sunner || toPlay)) return toPlay ? over[over.length - 1] : over[0];
    }

    // Stopping somebody else's moon.
    const threat = moonThreat(s, seat);
    if (threat != null) {
      if (!s.trick.length) {
        // Lead the highest heart held: whoever wins it takes a heart, and if it is us, the moon is gone.
        const hearts = cards.filter((c) => c[1] === 'H').sort((a, b) => rv(b) - rv(a));
        if (hearts.length) return hearts[0];
      } else {
        const top = winning(), trickPen = s.trick.reduce((t, x) => t + penalty(s, x.card), 0);
        if (cards[0][1] === suitOf) {
          // Take a trick with points in it away from them, as cheaply as possible.
          const over = cards.filter((c) => rv(c) > rv(top.card)).sort(byRank);
          if (top.seat === threat && trickPen > 0 && over.length) return over[0];
          // Cannot take it from them: keep the high cards, which may stop them later.
          if (!over.length || s.trick.some((t) => t.seat === threat) === false) { const k = cards.filter((c) => points(s, c) >= 0); return (k.length ? k : cards).slice().sort(byRank)[0]; } // (never the J♦ onto a shooter's trick)
        } else if (top.seat === threat || !s.trick.some((t) => t.seat === threat)) {
          // They are winning this trick, or have still to play and may take it: give them nothing.
          const safe = cards.filter((c) => !penalty(s, c) && points(s, c) >= 0); // and never a card worth points off
          if (safe.length) return safe.sort((a, b) => rv(b) - rv(a))[0];
        } else {
          // Somebody else is winning it and they have played: a penalty card on the winner stops the moon.
          const pens = cards.filter((c) => penalty(s, c)).sort((a, b) => penalty(s, b) - penalty(s, a));
          if (pens.length) return pens[0];
        }
      }
    }

    // With points of the table's own, the big penalty cards still out (not taken, not held).
    const bigOut = s.opts.points ? bigCards(s).filter((c) => !played.has(c) && !s.hands[seat].includes(c)) : null;
    const above = (c) => bigOut && bigOut.some((b) => b[1] === c[1] && rv(c) > rv(b));
    if (!s.trick.length && bigOut) {
      // Lead low, never a card that costs points or a bonus worth keeping, nor a high card over a big penalty card still out.
      const score = (c) => rv(c) + 3 * penalty(s, c) + (points(s, c) < 0 ? 20 : 0) + (above(c) ? 20 : 0);
      return cards.slice().sort((a, b) => score(a) - score(b))[0];
    }
    if (!s.trick.length) {
      // Lead low. Low spades are good for drawing out the queen; high spades are not while she is out.
      const score = (c) => {
        let v = rv(c);
        if (c[1] === 'S') v += queenOut ? (rv(c) > 12 ? 20 : -3) : 0;
        if (c === 'QS') v += 30;
        if (c[1] === 'H') v += 1;
        if (points(s, c) < 0) v += 20; // (the J♦ is not led into higher diamonds)
        return v;
      };
      return cards.slice().sort((a, b) => score(a) - score(b))[0];
    }

    const suit = s.trick[0].card[1];
    if (cards[0][1] === suit) {
      const top = Math.max(...s.trick.filter((t) => t.card[1] === suit).map((t) => rv(t.card)));
      // A trick with a bonus card in it worth more than its penalties (the J♦ and a heart or two)
      // is worth winning: last to play, as cheaply as possible; otherwise as high as possible, so
      // nobody after can take it. (Not with a card that would cost more than the trick gives.)
      const worth = s.trick.reduce((t, x) => t + points(s, x.card), 0);
      if (worth < 0) {
        const over = cards.filter((c) => rv(c) > top && worth + points(s, c) < 0).sort(byRank);
        if (over.length) return s.trick.length === s.n - 1 ? over[0] : over[over.length - 1];
      }
      const under = cards.filter((c) => rv(c) < top).sort(byRank);
      const trickPts = s.trick.reduce((t, x) => t + pen(x.card), 0);
      // A card worth points off is kept: ducked with only if the trick already holds points that would be worse to take.
      // (Only on a trick worth more than the card takes off, and never to a would-be shooter.)
      const keep = under.filter((c) => pen(c) >= 0), pool0 = keep.length ? keep : trickPts > -Math.min(...under.map(pen)) && (threat == null || (s.trick.some((t) => t.seat === threat) && winning().seat !== threat)) ? under : [];
      if (pool0.length) {
        const pool = pool0;
        const worst = pool.filter((c) => pen(c) > 0).sort((a, b) => pen(b) - pen(a))[0];
        return worst && pen(worst) > 1 ? worst : pool[pool.length - 1];
      }
      const last = s.trick.length === s.n - 1;
      const clean = cards.filter((c) => pen(c) <= 1 && pen(c) >= 0).sort(byRank);
      const pool = clean.length ? clean : cards.slice().sort(byRank);
      // Forced to win: shed a high card if the trick is harmless and nobody plays after, else stay low.
      return last && trickPts === 0 ? pool[pool.length - 1] : pool[0];
    }

    // Void in the suit led: throw the most dangerous card.
    if (bigOut) {
      const worst = (c) => (pen(c) < 0 ? -1 : pen(c) > 0 ? 100 + pen(c) : above(c) ? 90 : rv(c));
      return cards.slice().sort((a, b) => worst(b) - worst(a))[0];
    }
    const dump = (c) => {
      if (pen(c) < 0) return -1; // the Jack of Diamonds is worth keeping for a trick of one's own
      if (pen(c) > 1) return 100 + pen(c);
      if (c[1] === 'S' && rv(c) > 12 && queenOut) return 90;
      if (c[1] === 'H') return 50 + rv(c);
      return rv(c);
    };
    return cards.slice().sort((a, b) => dump(b) - dump(a))[0];
  }

  function bot(s, seat) {
    if (s.phase === 'pass') return { type: 'pass', cards: botPass(s, seat) };
    return { type: 'play', card: botPlay(s, seat) };
  }

  // A move in a few words, for telling a returning player what was played in their name.
  function say(s, seat, a) {
    if (a.type === 'pass') {
      const c = (a.cards || []).map(C.label);
      return 'Passed ' + (c.length > 1 ? c.slice(0, -1).join(', ') + ' and ' + c[c.length - 1] : c.join(''));
    }
    if (a.type === 'claim') return 'Claimed the Rest';
    return a.type === 'play' ? 'Played ' + C.label(a.card) : null;
  }
  const handName = (s) => 'Hand ' + s.handNo;

  return {
    id: 'hearts', name: 'Hearts', minPlayers: 3, maxPlayers: 5, defaults, PRESETS, PASS_MODES, THREE_PASS, FIVE_PASS, fitPass, passOff, normalise,
    seats: (opts) => normalise(opts).players, create, act, mayAlso, advance, next, pending, forced, view, bot, legal, points, allPen, say, handName,
    PTS_CARDS, PTS, MOON_PTS, TARGET, checkPoints, pointsOf, textOf, dealtDeck, canon, ADVANCED, bespoke,
  };
});
