// What Pyramid and TriPeaks share (engine/pyramid.js, engine/tripeaks.js): a layout of 28 cards
// to clear, a stock and a waste, a player or a race, the day's deal, taking moves back, and the No
// More Moves notice. Each game gives its own layout, moves and computer play; this makes an engine
// of them with the same interface as every other (create, act, view, bot...).
//
// One player plays alone. Two to four race: everyone is dealt the same cards and plays their own
// layout at their own pace, seeing only how far the others have got. The first to clear all 28
// wins. If nobody does, the race goes to whoever cleared the most (level, to whoever got there
// first), and it ends as soon as that is settled, as a Solitaire race does (engine/solitaire.js).
//
// The day's deal is one deal a day, the same for everyone, played alone against the clock, and it
// can always be cleared: shuffles are made from the date until the computer clears one, playing
// only on what a person could see.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).patience = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const UNDO = 400; // moves that can be taken back
  const MAX_PLAYERS = 4;
  const TOTAL = 28;  // cards in the layout, in both games
  const DOWN = C.DOWN; // a face-down card, as a view shows it ('--')
  const ORDER = 'A23456789TJQK';
  const rank = (card) => ORDER.indexOf(card[0]) + 1; // Ace 1 to King 13
  const top = (pile) => pile[pile.length - 1];

  function hash(text) { // a number from a string, to seed the day's shuffle
    let x = 2166136261;
    for (let i = 0; i < text.length; i++) x = Math.imul(x ^ text.charCodeAt(i), 16777619);
    return x >>> 0;
  }

  // G, the game: { id, name, since (its first daily deal), defaults, fit(o) (its own settings put
  // right, and fixed for the day's deal), deal(deck, opts) (a board: lay, stock, waste and its own),
  // act(s, b, a) (one of its moves: changes b and returns what undo needs, with a first letter of
  // 'm' for a card moved, else 'd' or 'r' for the stock), undo(s, b, entry), canDraw(s, b),
  // stuck(s, b) (no way on, for certain), seen(s, b) (what a player can see of the board: a view's
  // fields), choose(seen, opts, rnd) (the computer's move from what it can see, or null), score(s, b)
  // (a score where the table keeps one, else null), words: { cleared } }.
  function make(G) {
    const defaults = Object.assign({ players: 1, stuck: true, daily: false }, G.defaults);

    function normalise(opts) {
      const o = Object.assign({}, defaults, opts);
      o.players = Math.max(1, Math.min(MAX_PLAYERS, Math.round(Number(o.players)) || 1));
      o.stuck = o.stuck !== false;
      o.daily = o.daily === true; // the day's deal: one player, and the same rules for everyone
      G.fit(o);
      if (o.daily) { o.players = 1; o.stuck = true; }
      if (!(o.daily && typeof o.day === 'string')) delete o.day; // the date where the player is (see dayFor in cards.js)
      if (!(o.daily && o.past === true)) delete o.past;           // a previous day's deal, played again: off that day's board
      return o;
    }
    const seats = (opts) => normalise(opts).players;
    // A table shared with other people is a race, so it has at least two seats; the day's deal is
    // played alone at a table of one, so that the server keeps the time.
    const shared = (opts) => (normalise(opts).daily ? opts : Object.assign({}, opts, { players: Math.max(2, normalise(opts).players) }));

    const cleared = (b) => b.lay.reduce((t, c) => t + (c ? 0 : 1), 0);

    function board(deck, opts) {
      return Object.assign({ moves: 0, passes: 1, undo: [], out: null, ms: null, at: 0, points: 0 }, G.deal(deck.slice(), opts));
    }

    function create(opts, names, rng) {
      opts = normalise(opts);
      const n = opts.players, day = opts.daily ? C.dayFor(opts.day, null, G.since) : null;
      const deck = day ? dailyDeck(day) : C.shuffle(C.deck(), rng || Math.random);
      return {
        game: G.id, opts, names: names.slice(0, n), n,
        boards: Array.from({ length: n }, () => board(deck, opts)), // the same deal for everyone
        // Alone, the clock starts with the first move; a race starts with the deal.
        t0: n > 1 && !day ? Date.now() : null, ms: null, day, past: !!day && (opts.past === true || C.pastDay(day)),
        deal: Math.floor(Math.random() * 1e9), phase: day ? 'count' : 'play', winners: null, auto: day ? C.COUNT_MS : 0, log: [], // a daily counts down first
      };
    }

    const pending = (s) => (s.phase === 'play' ? s.boards.map((b, i) => (b.out ? -1 : i)).filter((i) => i >= 0) : []);
    const elapsed = (s) => (s.t0 == null ? 0 : Date.now() - s.t0);

    function finish(s, winners) {
      s.winners = winners;
      s.ms = elapsed(s);
      s.phase = 'gameOver';
      for (const b of s.boards) b.undo = [];
    }

    // After a move or a stop: is the game decided? (As a Solitaire race is: see settle there.)
    function settle(s) {
      if (s.phase !== 'play') return;
      const done = s.boards.findIndex((b) => b.out === 'won');
      if (done >= 0) {
        if (s.n > 1) s.log.push(`${s.names[done]} Won the Race`);
        return finish(s, [done]);
      }
      const live = pending(s);
      if (s.n === 1) { if (!live.length) finish(s, []); return; }
      const stopped = s.boards.filter((b) => b.out).map(cleared);
      const best = stopped.length ? Math.max(...stopped) : -1;
      if (!live.length) {
        // Everybody has stopped: the most cleared wins; level, whoever got there first (shared only
        // if that is level too). Nobody wins with none.
        const level = best > 0 ? s.boards.map((b, i) => (cleared(b) === best ? i : -1)).filter((i) => i >= 0) : [];
        const first = Math.min(...level.map((i) => s.boards[i].at || 0));
        const winners = level.filter((i) => (s.boards[i].at || 0) === first);
        s.log.push(winners.length ? `${winners.map((i) => s.names[i]).join(' and ')} Won the Race With ${best} of ${TOTAL} Cards ${G.words.cleared}` : `Nobody ${G.words.cleared} a Card`);
        return finish(s, winners);
      }
      // One player still going, and already ahead of everyone who has stopped: nobody can catch them.
      if (live.length === 1 && cleared(s.boards[live[0]]) > best) {
        s.log.push(`${s.names[live[0]]} Won the Race With ${cleared(s.boards[live[0]])} of ${TOTAL} Cards ${G.words.cleared}`);
        finish(s, [live[0]]);
      }
    }

    function remember(b, entry) {
      b.undo.push(entry);
      if (b.undo.length > UNDO) b.undo.shift();
    }

    // A daily's count down is over: Go, and the clock starts.
    function advance(s) {
      if (s.phase !== 'count') return;
      s.phase = 'play'; s.auto = 0; s.t0 = Date.now();
    }

    function act(s, seat, a) {
      a = a || {};
      const b = s.boards[seat];
      if (s.phase !== 'play') throw new Error(s.phase === 'count' ? 'Wait for Go' : 'The Game Is Over');
      if (!b) throw new Error('You Are Not Playing at This Table');
      if (b.out) throw new Error('You Have Stopped Playing');
      if (a.type === 'giveUp') {
        b.out = 'gaveUp';
        b.ms = elapsed(s);
        b.undo = [];
        s.log.push(s.n > 1 ? `${s.names[seat]} Gave Up With ${cleared(b)} of ${TOTAL} Cards ${G.words.cleared}` : `Given Up With ${cleared(b)} of ${TOTAL} Cards ${G.words.cleared}`);
        return settle(s);
      }
      if (a.type === 'undo') {
        // back: 'move', everything since the last card moved, and that move too (turning the stock
        // back as it was): what the No More Moves notice offers.
        if (a.back === 'move') {
          if (!b.undo.some((x) => x[0] === 'm')) throw new Error('There Is No Move to Take Back');
          let e;
          do { e = top(b.undo); act(s, seat, { type: 'undo' }); } while (e[0] !== 'm');
          return;
        }
        const e = b.undo.pop();
        if (!e) throw new Error('There Is Nothing to Take Back');
        const was = cleared(b);
        G.undo(s, b, e);
        if (cleared(b) !== was) b.at = elapsed(s);
        b.undos = (b.undos || 0) + 1;
        return;
      }
      const was = cleared(b);
      const entry = G.act(s, b, a); // throws when the move is not allowed
      if (entry) remember(b, entry);
      b.moves++;
      if (s.t0 == null) s.t0 = Date.now();
      if (cleared(b) !== was) b.at = elapsed(s);
      if (cleared(b) === TOTAL) {
        b.out = 'won';
        b.ms = elapsed(s);
        b.undo = [];
        s.log.push(s.n > 1 ? `${s.names[seat]} ${G.words.cleared} Every Card in ${b.moves} Moves` : `${G.words.cleared} in ${b.moves} Moves`);
      }
      settle(s);
    }

    // No more moves: said once there is no way on at all (see each game's stuck), where the table says so.
    const noMoves = (s, b) => !!s.opts.stuck && s.phase === 'play' && !b.out && G.stuck(s, b);

    // The computer's game, from what a player could see: it races, plays a seat whose player has
    // gone, and runs the tests. With no way on, it gives up. (`chance` stands in for Math.random
    // where the same game must come out the same way twice.)
    function bot(s, seat, chance) {
      const b = s.boards[seat || 0];
      if (G.stuck(s, b)) return { type: 'giveUp' };
      return G.choose(G.seen(s, b), s.opts, chance || Math.random) || (G.canDraw(s, b) ? { type: 'draw' } : { type: 'giveUp' });
    }

    // The day's deal is made from the date alone, so everyone gets the same one, and it is one that
    // can be cleared: shuffles are made from the date, one after another, until the computer clears
    // one (it is given a few goes at each, its choices made from the date as well). Worked out once
    // for each day and kept (see dealsKept in cards.js).
    const DAILY_DEALS = 400, DAILY_GOES = 8, dealt = C.dealsKept();
    function comesOut(deck, chance) {
      const opts = normalise({ daily: true });
      const s = { game: G.id, opts, names: [''], n: 1, boards: [board(deck, opts)], t0: null, ms: null, day: null, deal: 0, phase: 'play', winners: null, auto: 0, log: [] };
      for (let guard = 0; guard < 400 && s.phase === 'play'; guard++) act(s, 0, bot(s, 0, chance));
      return s.boards[0].out === 'won';
    }
    function dailyDeck(day) {
      day = String(day);
      let deal = dealt.get(day);
      if (!deal) {
        let found = null, first = null;
        for (let k = 0; k < DAILY_DEALS && !found; k++) {
          const deck = C.shuffle(C.deck(), C.seeded(hash(`${C.dayKey(day)}/${G.id}/${k}`)));
          first = first || deck;
          for (let go = 0; go < DAILY_GOES && !found; go++) if (comesOut(deck, C.seeded(hash(`${day}/${G.id}/${k}/${go}`)))) found = deck;
        }
        if (!found) C.unchecked(G.id, day); // none was cleared: the first, as it is (the server's log says so)
        deal = dealt.set(day, found || first);
      }
      return deal.slice();
    }
    // Would dealing with these rules mean looking for a day's deal that is not kept yet? (The
    // server asks, so that nobody can keep it looking: see dealing in server.js.)
    function dealToFind(opts) {
      const o = normalise(opts);
      return o.daily && !dealt.has(C.dayFor(o.day, null, G.since));
    }

    // How long a computer player takes over its next move: turning the stock is quick, a move is
    // looked for. About the pace of somebody playing steadily.
    function botDelay(s, seat) {
      let type = 'move';
      try { type = bot(s, seat).type; } catch (e) { /* the pace of a move */ }
      return type === 'draw' ? 600 + Math.random() * 500 : 900 + Math.random() * 1100;
    }

    const say = (s, seat, move) => ({ draw: 'Turned the Stock', move: 'Played a Card', giveUp: 'Gave Up', undo: 'Took a Move Back' }[move.type] || 'Played a Card');

    // A player sees their own cards (but for those face down and the order of the stock) and how
    // far everyone has got: nothing of anyone else's layout, which would give away the deal.
    function view(s, seat) {
      const b = s.boards[seat] || null;
      const v = {
        game: G.id, phase: s.phase, deal: s.deal, n: s.n, total: TOTAL, t0: s.t0, ms: s.ms, day: s.day || null, past: !!s.past,
        opts: s.opts, winners: s.winners, log: s.log,
        race: s.boards.map((x) => ({ home: cleared(x), moves: x.moves, out: x.out, ms: x.ms, at: x.at || 0 })),
        lay: null,
      };
      if (!b) return v;
      // Counting down: every card in its place, but face down (see DOWN in engine/cards.js).
      const seen = G.seen(s, b);
      if (s.phase === 'count') Object.assign(seen, { lay: C.hide(seen.lay), waste: C.hide(seen.waste), turned: seen.turned ? DOWN : seen.turned });
      return Object.assign(v, seen, {
        moves: b.moves, out: b.out, won: b.out === 'won', home: cleared(b), doneMs: b.ms,
        canUndo: s.phase === 'play' && !b.out && b.undo.length > 0,
        canUndoMove: s.phase === 'play' && !b.out && b.undo.some((x) => x[0] === 'm'),
        canDraw: s.phase === 'play' && !b.out && G.canDraw(s, b),
        stuck: noMoves(s, b),
        score: G.score(s, b),
      });
    }

    return Object.assign({
      id: G.id, name: G.name, realtime: true, patience: true, dailyBoard: true, lone: true, total: TOTAL,
      defaults, normalise, seats, shared, create, act, advance, next: () => {}, pending, view, bot, botDelay, say,
      cleared, homeCount: cleared, today: () => C.dayFor(), since: G.since, dailyDeck, dealToFind, choose: G.choose, stuck: G.stuck, score: G.score,
    }, G.extra || {});
  }

  // Which layout cards are uncovered: none of the cards lying over them is still there.
  const free = (lay, over, i) => lay[i] != null && over[i].every((j) => lay[j] == null);

  return { make, free, rank, top, hash, TOTAL, DOWN, ORDER };
});
