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
    american: { firstLead: 'twoClubs', heartsLead: 'broken', safeFirstTrick: true, passMode: 'rotate4', passCount: 3, spades: false, jack: false, moon: true, moonEnds: true, moonScore: 'others', showTaken: false, spot: false, sun: false, ten: false, tie: 'share', exact: 'none' },
    british: { firstLead: 'dealerLeft', heartsLead: 'anytime', safeFirstTrick: false, passMode: 'right', passCount: 3, spades: false, jack: false, moon: false, moonEnds: true, moonScore: 'others', showTaken: false, spot: false, sun: false, ten: false, tie: 'share', exact: 'none' },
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
  const defaults = Object.assign({ style: 'american', players: 4, target: 100 }, PRESETS.american);

  function normalise(opts) {
    opts = opts || {};
    const o = Object.assign({ style: 'american', players: 4, target: 100 }, PRESETS[opts.style] || PRESETS.american, opts);
    o.players = o.players === 3 || o.players === 5 ? o.players : 4;
    o.passCount = Math.max(1, Math.min(4, Math.floor(o.passCount) || 3));
    if (!PASS_MODES[o.passMode]) o.passMode = 'rotate4';
    o.passMode = fitPass(o.players, o.passMode);
    o.target = Math.max(10, Math.floor(o.target) || 100);
    o.showTaken = o.showTaken === true;
    o.moonEnds = o.moonEnds !== false;
    o.jack = o.jack === true;
    o.moonScore = o.moonScore === 'self' || o.moonScore === 'best' ? o.moonScore : 'others';
    o.spot = o.spot === true;
    o.sun = o.sun === true;
    o.ten = o.ten === true;
    o.tie = o.tie === 'play' ? 'play' : 'share';
    o.exact = o.exact === 'half' || o.exact === 'zero' ? o.exact : 'none';
    return o;
  }

  function log(s, text) { s.log.push(text); if (s.log.length > 80) s.log.shift(); }

  // What a card taken in a trick scores. The Jack of Diamonds, where the table plays it, takes 10
  // off: it is a bonus, not a penalty card, and plays no part in shooting the moon. Spot Hearts
  // (face value): each heart counts its rank, 2 to 14 for the Ace, and the Q♠ 25.
  function points(s, card) {
    if (card[1] === 'H') return s.opts.spot ? rv(card) : 1;
    if (card === 'QS') return s.opts.spot ? 25 : 13;
    if (s.opts.spades) { if (card === 'KS') return 10; if (card === 'AS') return 7; }
    if (card === 'JD' && s.opts.jack) return -10;
    return 0;
  }
  const penalty = (s, card) => Math.max(0, points(s, card));
  // Every penalty point in a hand: 26, 43 with the K♠ and A♠, 129 or 146 at face value. (No penalty
  // card is ever taken out of the deck.)
  const allPen = (s) => C.deck().reduce((t, c) => t + penalty(s, c), 0);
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
    let deck = C.deck();
    // Three players: drop one low card so the deck divides evenly, keeping the 2♣ if it has to lead.
    // Five: drop the 2♦ and the 2♣, and the 3♣ leads in its place.
    if (s.n === 3) deck = deck.filter((c) => c !== (s.opts.firstLead === 'twoClubs' ? '2D' : '2C'));
    if (s.n === 5) deck = deck.filter((c) => c !== '2D' && c !== '2C');
    C.shuffle(deck, s.rng);
    const per = deck.length / s.n;
    s.hands = [];
    for (let i = 0; i < s.n; i++) s.hands.push(C.sortHand(deck.slice(i * per, (i + 1) * per)));
    s.taken = s.hands.map(() => []);
    s.trick = []; s.trickNo = 0; s.trickWinner = null; s.lastTrick = null;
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

  function act(s, seat, a) {
    if (a.type === 'pass') {
      if (s.phase !== 'pass' || s.passSel[seat]) throw new Error('You cannot pass cards now');
      const cards = Array.from(new Set(a.cards || []));
      if (cards.length !== s.opts.passCount || !cards.every((c) => s.hands[seat].includes(c))) {
        throw new Error(`Choose ${s.opts.passCount} cards to pass`);
      }
      s.passSel[seat] = cards;
      if (s.passSel.every(Boolean)) exchange(s);
      return;
    }
    if (a.type === 'play') {
      if (s.phase !== 'play' || s.turn !== seat) throw new Error('It is not your turn');
      if (!legal(s, seat).includes(a.card)) throw new Error('You cannot play that card');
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
      if (!mayClaim(s, seat)) throw new Error('You cannot claim the rest yet');
      const left = s.hands[seat].length;
      s.claim = { seat, hand: s.hands[seat].slice(), tricks: left };
      for (let i = 0; i < s.n; i++) { s.taken[seat].push(...s.hands[i]); s.hands[i] = []; }
      s.trickNo += left; s.turn = null;
      log(s, `${s.names[seat]} Claims the Last ${left} Tricks`);
      scoreHand(s);
      return;
    }
    throw new Error('Unknown action');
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
    s.trick = []; s.trickWinner = null; s.trickNo++;
    if (s.hands[0].length) {
      // The moon is shot the moment one player holds every penalty card. Where the table plays it
      // that way the hand ends there: the tricks left cannot change anything. Unless the sun counts
      // and the shooter has taken every trick so far: then the hand goes on until they lose one. Nor
      // while a card that still changes the score is in someone's hand: the 10♣ that doubles, or
      // the J♦ worth 10 off.
      const all = allPen(s);
      let shooter = s.opts.moon && s.opts.moonEnds === true ? penPoints(s).findIndex((p) => p === all) : -1;
      if (shooter >= 0 && s.opts.sun && s.taken[shooter].length === s.trickNo * s.n) shooter = -1;
      if (shooter >= 0 && s.hands.some((hand) => (s.opts.ten && hand.includes('TC')) || (s.opts.jack && hand.includes('JD')))) shooter = -1;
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
        const worth = total * (sun ? 2 : 1);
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
      handResult: s.handResult, lastTrick: s.lastTrick, winners: s.winners || null,
      log: s.log.slice(-40),
    };
  }

  // ---------- bot ----------

  // Shooting the moon, where the table plays it. A computer player with a hand that can win nearly
  // every trick (high hearts, the Queen of Spades or her guards, and Aces and Kings elsewhere) goes
  // for it, and gives up the moment someone else takes a penalty card.
  function moonHand(hand) {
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
    if (!(key in s.moonPlan)) s.moonPlan[key] = s.phase === 'play' && s.trickNo === 0 && !s.trick.some((t) => t.seat === seat) ? moonHand(s.hands[seat]) : false;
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
    const hearts = s.taken[who].filter((c) => c[1] === 'H').length;
    return hearts >= 5 || (hearts >= 3 && s.trickNo >= 5) || (hearts >= 1 && s.trickNo >= 8) || (who === runner && s.trickNo >= 2) || (won[who] >= s.trickNo - 1 && s.trickNo >= 5) ? who : null;
  }

  // Somebody else is going for the sun: they have taken every penalty card and every trick so far,
  // where taking every trick counts. Winning any one trick stops it.
  function sunThreat(s, seat) {
    if (!s.opts.moon || !s.opts.sun || !s.trickNo) return null;
    const who = s.taken.findIndex((t) => t.length === s.trickNo * s.n);
    return who >= 0 && who !== seat && penPoints(s)[who] === allPen(s) ? who : null;
  }

  function botPass(s, seat) {
    const hand = s.hands[seat];
    // Going for the moon: keep the high cards and pass the low ones.
    if (s.opts.moon && moonHand(hand)) return hand.slice().sort((a, b) => (rv(a) + (a[1] === 'H' ? 20 : 0)) - (rv(b) + (b[1] === 'H' ? 20 : 0))).slice(0, s.opts.passCount);
    const len = {}; for (const c of hand) len[c[1]] = (len[c[1]] || 0) + 1;
    const lowSpades = hand.filter((c) => c[1] === 'S' && rv(c) < 12).length;
    const danger = (c) => {
      const r = rv(c);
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
    if (shooting(s, seat)) {
      if (!s.trick.length) return cards.slice().sort((a, b) => rv(b) - rv(a))[0];
      if (cards[0][1] === suitOf) return cards.slice().sort((a, b) => rv(b) - rv(a))[0];
      const safe = cards.filter((c) => !penalty(s, c));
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
          if (!over.length || s.trick.some((t) => t.seat === threat) === false) return cards.slice().sort(byRank)[0];
        } else if (top.seat === threat || !s.trick.some((t) => t.seat === threat)) {
          // They are winning this trick, or have still to play and may take it: give them nothing.
          const safe = cards.filter((c) => !penalty(s, c));
          if (safe.length) return safe.sort((a, b) => rv(b) - rv(a))[0];
        } else {
          // Somebody else is winning it and they have played: a penalty card on the winner stops the moon.
          const pens = cards.filter((c) => penalty(s, c)).sort((a, b) => penalty(s, b) - penalty(s, a));
          if (pens.length) return pens[0];
        }
      }
    }

    if (!s.trick.length) {
      // Lead low. Low spades are good for drawing out the queen; high spades are not while she is out.
      const score = (c) => {
        let v = rv(c);
        if (c[1] === 'S') v += queenOut ? (rv(c) > 12 ? 20 : -3) : 0;
        if (c === 'QS') v += 30;
        if (c[1] === 'H') v += 1;
        return v;
      };
      return cards.slice().sort((a, b) => score(a) - score(b))[0];
    }

    const suit = s.trick[0].card[1];
    if (cards[0][1] === suit) {
      const top = Math.max(...s.trick.filter((t) => t.card[1] === suit).map((t) => rv(t.card)));
      const under = cards.filter((c) => rv(c) < top).sort(byRank);
      if (under.length) {
        const worst = under.filter(pen).sort((a, b) => pen(b) - pen(a))[0];
        return worst && pen(worst) > 1 ? worst : under[under.length - 1];
      }
      const trickPts = s.trick.reduce((t, x) => t + pen(x.card), 0);
      const last = s.trick.length === s.n - 1;
      const clean = cards.filter((c) => pen(c) <= 1).sort(byRank);
      const pool = clean.length ? clean : cards.slice().sort(byRank);
      // Forced to win: shed a high card if the trick is harmless and nobody plays after, else stay low.
      return last && trickPts === 0 ? pool[pool.length - 1] : pool[0];
    }

    // Void in the suit led: throw the most dangerous card.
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
    seats: (opts) => normalise(opts).players, create, act, advance, next, pending, view, bot, legal, points, allPen, say, handName,
  };
});
