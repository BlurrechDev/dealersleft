// Solitaire (Klondike): seven columns. Build the four suits up from the Ace on the foundations; on
// the columns, build down in alternating colours. Only a King may fill an empty column.
//
// One player plays alone. Two to four race: everyone is dealt the same cards and plays their own
// board at their own pace, seeing only how far the others have got. The first to get every card
// home wins. If nobody does, the race goes to whoever got the most cards home (level on cards, to
// whoever got there first), and it ends as soon as that is settled: when everyone has stopped, or
// the one player still going is already ahead.
//
// The Daily Solitaire is one deal a day, the same for everyone, played alone against the clock:
// turning one card, as often as you like. It can always be solved.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).solitaire = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const defaults = { players: 1, draw: 1, passes: 0, daily: false };
  const SUITS = ['S', 'H', 'D', 'C'];
  const ORDER = 'A23456789TJQK'; // Ace low
  const UNDO = 400; // moves that can be taken back
  const MAX_PLAYERS = 4;

  function normalise(opts) {
    const o = Object.assign({}, defaults, opts);
    o.players = Math.max(1, Math.min(MAX_PLAYERS, Math.round(Number(o.players)) || 1));
    o.draw = o.draw === 3 ? 3 : 1;
    o.passes = [0, 1, 3].includes(o.passes) ? o.passes : 0; // times through the stock; 0 is as often as you like
    o.daily = o.daily === true; // the day's deal: one player, and the same rules for everyone
    if (o.daily) { o.players = 1; o.draw = 1; o.passes = 0; }
    if (!(o.daily && typeof o.day === 'string')) delete o.day; // the date where the player is (see dayFor in cards.js)
    if (!(o.daily && o.past === true)) delete o.past;           // a previous day's deal, played again: it stays off that day's board
    return o;
  }
  const seats = (opts) => normalise(opts).players;
  // A table shared with other people is a race, so it has at least two seats. The day's deal is
  // the exception: it is played alone at a table of one, so that the server keeps the time.
  const shared = (opts) => (normalise(opts).daily ? opts : Object.assign({}, opts, { players: Math.max(2, normalise(opts).players) }));

  const rank = (card) => ORDER.indexOf(card[0]);
  const red = (card) => card[1] === 'H' || card[1] === 'D';
  const top = (pile) => pile[pile.length - 1];

  // One player's cards. `out` is how they stopped: 'won' (every card home) or 'gaveUp'. `homeAt` is
  // how far into the game they reached the number of cards they have home.
  function board(deck) {
    deck = deck.slice();
    const b = { tab: [], found: { S: [], H: [], D: [], C: [] }, stock: [], waste: [], moves: 0, passes: 1, idle: 0, undo: [], out: null, ms: null, homeAt: 0 };
    for (let c = 0; c < 7; c++) {
      const down = deck.splice(0, c);
      b.tab.push({ down, up: deck.splice(0, 1) });
    }
    b.stock = deck;
    return b;
  }

  function create(opts, names, rng) {
    opts = normalise(opts);
    const n = opts.players, day = opts.daily ? C.dayFor(opts.day, null, DAILY_SINCE) : null;
    const deck = day ? dailyDeck(day) : C.shuffle(C.deck(), rng || Math.random);
    return {
      game: 'solitaire', opts, names: names.slice(0, n), n,
      boards: Array.from({ length: n }, () => board(deck)), // the same deal for everyone
      // Alone, the clock starts with the first move; a race starts with the deal.
      t0: n > 1 ? Date.now() : null, ms: null, day, past: !!day && (opts.past === true || C.pastDay(day)),
      deal: Math.floor(Math.random() * 1e9), phase: 'play', winners: null, auto: 0, log: [],
    };
  }

  const pending = (s) => (s.phase === 'play' ? s.boards.map((b, i) => (b.out ? -1 : i)).filter((i) => i >= 0) : []);

  // May `card` go on a foundation? On a column whose last card is `onto` (or which is empty)?
  const fitsFound = (b, card) => b.found[card[1]].length === rank(card);
  const fitsColumn = (col, card) => {
    const onto = top(col.up);
    if (!onto) return !col.down.length && card[0] === 'K';
    return red(onto) !== red(card) && rank(onto) === rank(card) + 1;
  };

  // A place cards come from or go to: 'waste', 'f' (the foundations; from them 'fS', 'fH'...), 't0' to 't6'.
  const colOf = (b, name) => (/^t[0-6]$/.test(String(name)) ? b.tab[Number(name[1])] : null);

  // The cards a move would carry, or an error.
  function lift(b, from, count) {
    if (from === 'waste') {
      if (!b.waste.length) throw new Error('There is no card there');
      return [top(b.waste)];
    }
    if (/^f[SHDC]$/.test(String(from))) {
      const pile = b.found[from[1]];
      if (!pile.length) throw new Error('There is no card there');
      return [top(pile)];
    }
    const col = colOf(b, from);
    if (!col) throw new Error('No such pile');
    count = Number(count) || 1;
    if (!Number.isInteger(count) || count < 1 || count > col.up.length) throw new Error('Those cards cannot be moved');
    return col.up.slice(-count);
  }

  function canMove(b, from, to, count) {
    let cards;
    try { cards = lift(b, from, count); } catch (e) { return false; }
    if (to === 'f') return cards.length === 1 && from[0] !== 'f' && fitsFound(b, cards[0]);
    const col = colOf(b, to);
    return !!col && to !== from && fitsColumn(col, cards[0]);
  }

  function took(b, from, n) {
    if (from === 'waste') b.waste.pop();
    else if (from[0] === 'f') b.found[from[1]].pop();
    else b.tab[Number(from[1])].up.splice(-n, n);
  }

  function remember(b, entry) {
    b.undo.push(entry);
    if (b.undo.length > UNDO) b.undo.shift();
  }

  const homeCount = (b) => SUITS.reduce((t, x) => t + b.found[x].length, 0);
  const faceDown = (b) => b.tab.reduce((t, col) => t + col.down.length, 0);

  // Everywhere the cards from `from` could go: foundations first, then columns (an empty one last).
  function targets(b, from, count) {
    const out = [];
    if (canMove(b, from, 'f', count)) out.push('f');
    const cols = [];
    for (let c = 0; c < 7; c++) if (canMove(b, from, 't' + c, count)) cols.push('t' + c);
    cols.sort((x, y) => (colOf(b, y).up.length ? 1 : 0) - (colOf(b, x).up.length ? 1 : 0));
    return out.concat(cols);
  }

  const allFaceUp = (b) => b.tab.every((col) => !col.down.length);
  const canFinish = (b) => !b.out && allFaceUp(b) && !b.stock.length && !b.waste.length;

  const elapsed = (s) => (s.t0 == null ? 0 : Date.now() - s.t0);

  function finish(s, winners) {
    s.winners = winners;
    s.ms = elapsed(s);
    s.phase = 'gameOver';
    for (const b of s.boards) b.undo = [];
  }

  // After a move or a stop: is the game decided?
  function settle(s) {
    if (s.phase !== 'play') return;
    const solved = s.boards.findIndex((b) => b.out === 'won');
    if (solved >= 0) {
      if (s.n > 1) s.log.push(`${s.names[solved]} Won the Race`);
      return finish(s, [solved]);
    }
    const live = pending(s);
    if (s.n === 1) { if (!live.length) finish(s, []); return; }
    const stopped = s.boards.filter((b) => b.out).map(homeCount);
    const best = stopped.length ? Math.max(...stopped) : -1;
    if (!live.length) {
      // Everybody has stopped: the most cards home wins; level on cards, whoever got there first
      // (shared only if that is level too). Nobody wins with none.
      const level = best > 0 ? s.boards.map((b, i) => (homeCount(b) === best ? i : -1)).filter((i) => i >= 0) : [];
      const first = Math.min(...level.map((i) => s.boards[i].homeAt || 0));
      const winners = level.filter((i) => (s.boards[i].homeAt || 0) === first);
      s.log.push(winners.length ? `${winners.map((i) => s.names[i]).join(' and ')} Won the Race With ${best} of 52 Cards Home` : 'Nobody Got a Card Home');
      return finish(s, winners);
    }
    // One player still going, and already ahead of everyone who has stopped: nobody can catch them.
    if (live.length === 1 && homeCount(s.boards[live[0]]) > best) {
      s.log.push(`${s.names[live[0]]} Won the Race With ${homeCount(s.boards[live[0]])} of 52 Cards Home`);
      finish(s, [live[0]]);
    }
  }

  function moved(s, seat) {
    const b = s.boards[seat];
    b.moves++;
    if (s.t0 == null) s.t0 = Date.now();
    if (SUITS.every((x) => b.found[x].length === 13)) {
      b.out = 'won';
      b.ms = elapsed(s);
      b.undo = [];
      s.log.push(s.n > 1 ? `${s.names[seat]} Got Every Card Home in ${b.moves} Moves` : `Solved in ${b.moves} Moves`);
    }
    settle(s);
  }

  function act(s, seat, a) {
    a = a || {};
    const b = s.boards[seat];
    if (s.phase !== 'play') throw new Error('The game is over');
    if (!b) throw new Error('You are not playing in this game');
    if (b.out) throw new Error('You have stopped playing');
    switch (a.type) {
      case 'draw': {
        if (b.stock.length) {
          const n = Math.min(s.opts.draw, b.stock.length);
          for (let k = 0; k < n; k++) b.waste.push(b.stock.pop());
          remember(b, ['d', n]);
        } else {
          if (!b.waste.length) throw new Error('There are no cards left to turn');
          if (s.opts.passes && b.passes >= s.opts.passes) throw new Error('That was the last time through the stock');
          b.stock = b.waste.reverse(); b.waste = [];
          b.passes++;
          remember(b, ['r']);
        }
        b.idle++;
        moved(s, seat);
        return;
      }
      case 'move': {
        const from = String(a.from), to = String(a.to);
        const cards = lift(b, from, a.count);
        if (!canMove(b, from, to, a.count)) throw new Error('That card cannot go there');
        took(b, from, cards.length);
        if (to === 'f') b.found[cards[0][1]].push(cards[0]);
        else colOf(b, to).up.push(...cards);
        if (to === 'f' || from[0] === 'f') b.homeAt = elapsed(s);
        // A face-down card left on top of a column is turned over.
        let flipped = false;
        const src = colOf(b, from);
        if (src && !src.up.length && src.down.length) { src.up.push(src.down.pop()); flipped = true; }
        remember(b, ['m', from, to === 'f' ? 'f' + cards[0][1] : to, cards.length, flipped ? 1 : 0]);
        b.idle = 0;
        moved(s, seat);
        return;
      }
      case 'finish': { // every card is face up and off the stock: the rest plays itself
        if (!canFinish(b)) throw new Error('There are still cards to turn over');
        for (let guard = 0; guard < 60 && !b.out; guard++) {
          const from = b.tab.findIndex((col) => col.up.length && fitsFound(b, top(col.up)));
          if (from < 0) break;
          const card = b.tab[from].up.pop();
          b.found[card[1]].push(card);
          b.homeAt = elapsed(s);
          moved(s, seat);
        }
        b.undo = [];
        return;
      }
      case 'undo': {
        const e = b.undo.pop();
        if (!e) throw new Error('There is nothing to take back');
        if (e[0] === 'd') for (let k = 0; k < e[1]; k++) b.stock.push(b.waste.pop());
        else if (e[0] === 'r') { b.waste = b.stock.reverse(); b.stock = []; b.passes--; }
        else {
          const [, from, to, n, flipped] = e;
          const src = colOf(b, from);
          if (flipped) src.down.push(src.up.pop());
          const pile = to[0] === 'f' ? b.found[to[1]] : colOf(b, to).up;
          const cards = pile.splice(-n, n);
          if (from === 'waste') b.waste.push(...cards);
          else if (from[0] === 'f') b.found[from[1]].push(...cards);
          else src.up.push(...cards);
          if (to[0] === 'f' || from[0] === 'f') b.homeAt = elapsed(s);
        }
        b.undos = (b.undos || 0) + 1;
        return;
      }
      case 'giveUp':
        b.out = 'gaveUp';
        b.ms = elapsed(s);
        b.undo = [];
        s.log.push(s.n > 1 ? `${s.names[seat]} Gave Up With ${homeCount(b)} of 52 Cards Home` : `Given Up With ${homeCount(b)} of 52 Cards Home`);
        settle(s);
        return;
      default: throw new Error('Unknown move');
    }
  }

  // The computer's game (it races, plays a seat whose player has gone, and runs the tests): cards go
  // home when they can, face-down cards are uncovered when they can be, and otherwise it turns the
  // stock. Where there is a choice it does not always make the same one, so that computer players
  // dealt the same cards do not play them identically. It never takes a card back off a foundation
  // and only moves a run to turn a card over, so it cannot go round in circles; when a whole trip
  // through the stock has changed nothing it gives up.
  // (`chance` stands in for Math.random where the same game must come out the same way twice.)
  function bot(s, seat, chance) {
    const b = s.boards[seat || 0], rnd = chance || Math.random;
    const any = (list) => list[Math.floor(rnd() * list.length)];
    if (canFinish(b)) return { type: 'finish' };
    const sources = ['waste'].concat(b.tab.map((_, c) => 't' + c));
    const home = sources.filter((from) => canMove(b, from, 'f', 1));
    if (home.length) return { type: 'move', from: any(home), to: 'f', count: 1 };
    // A card from the waste onto a column (a King only to an empty one).
    const fromWaste = () => {
      const to = b.waste.length ? targets(b, 'waste', 1).filter((t) => t !== 'f') : [];
      return to.length ? { type: 'move', from: 'waste', to: any(to), count: 1 } : null;
    };
    // A whole face-up run that would uncover a face-down card: usually from the deepest column.
    const uncover = () => {
      const cols = b.tab.map((col, c) => ({ col, c })).filter((x) => x.col.down.length && x.col.up.length)
        .map((x) => ({ from: 't' + x.c, count: x.col.up.length, deep: x.col.down.length, to: targets(b, 't' + x.c, x.col.up.length).filter((t) => t !== 'f') }))
        .filter((x) => x.to.length).sort((x, y) => y.deep - x.deep);
      if (!cols.length) return null;
      const pick = rnd() < 0.7 ? cols[0] : any(cols);
      return { type: 'move', from: pick.from, to: any(pick.to), count: pick.count };
    };
    const move = rnd() < 0.3 ? fromWaste() || uncover() : uncover() || fromWaste();
    if (move) return move;
    const cards = b.stock.length + b.waste.length;
    const tripLength = Math.ceil(cards / s.opts.draw) + 2;
    const lastTrip = s.opts.passes && b.passes >= s.opts.passes && !b.stock.length;
    if (!cards || lastTrip || b.idle > tripLength) return { type: 'giveUp' };
    return { type: 'draw' };
  }

  // The day a daily deal belongs to when the page has not said: the date in Greenwich.
  const today = () => C.dayFor();
  const DAILY_SINCE = '2026-12-06'; // the first Daily Solitaire: previous days can be played again back to here
  function hash(text) { // a number from a string, to seed the day's shuffle
    let x = 2166136261;
    for (let i = 0; i < text.length; i++) x = Math.imul(x ^ text.charCodeAt(i), 16777619);
    return x >>> 0;
  }

  // The day's deal is made from the date alone, so everyone gets the same one, and it is one that
  // can be solved: shuffles are made from the date, one after another, until the computer player
  // gets one out (it is given a few goes at each, its choices made from the date as well). A deal
  // the computer can get out with no looking ahead is one a person can too. Worked out once a day
  // (a few hundredths of a second) and kept.
  const DAILY_DEALS = 400, DAILY_GOES = 12, dealt = new Map();
  function comesOut(deck, chance) {
    const s = { game: 'solitaire', opts: normalise({ daily: true }), names: [''], n: 1, boards: [board(deck)], t0: null, ms: null, day: null, deal: 0, phase: 'play', winners: null, auto: 0, log: [] };
    for (let guard = 0; guard < 3000 && s.phase === 'play'; guard++) act(s, 0, bot(s, 0, chance));
    return s.boards[0].out === 'won';
  }
  function dailyDeck(day) {
    day = String(day);
    if (!dealt.has(day)) {
      let found = null, first = null;
      for (let k = 0; k < DAILY_DEALS && !found; k++) {
        const deck = C.shuffle(C.deck(), C.seeded(hash(`${day}/solitaire/${k}`)));
        first = first || deck;
        for (let go = 0; go < DAILY_GOES && !found; go++) if (comesOut(deck, C.seeded(hash(`${day}/${k}/${go}`)))) found = deck;
      }
      if (dealt.size > 3) dealt.clear();
      dealt.set(day, found || first);
    }
    return dealt.get(day).slice();
  }

  // How long a computer player takes over its next move: turning the stock is quick, a move is
  // looked for. About the pace of somebody playing steadily.
  function botDelay(s, seat) {
    let type = 'move';
    try { type = bot(s, seat).type; } catch (e) { /* the pace of a move */ }
    return type === 'draw' ? 500 + Math.random() * 500 : type === 'finish' ? 600 : 1100 + Math.random() * 1300;
  }

  const say = (s, seat, move) => ({ draw: 'Turned the Stock', move: 'Moved a Card', finish: 'Finished the Game', giveUp: 'Gave Up', undo: 'Took a Move Back' }[move.type]);

  // A player sees their own cards (but for the face-down ones and the order of the stock) and how
  // far everyone has got: nothing of anyone else's layout, which would give away the deal.
  // Somebody watching a race sees the progress only.
  function view(s, seat) {
    const b = s.boards[seat] || null;
    const v = {
      game: 'solitaire', phase: s.phase, deal: s.deal, n: s.n, draw: s.opts.draw, passLimit: s.opts.passes,
      t0: s.t0, ms: s.ms, day: s.day || null, past: !!s.past, opts: s.opts, winners: s.winners, log: s.log,
      race: s.boards.map((x) => ({ home: homeCount(x), found: SUITS.map((suit) => x.found[suit].length), down: faceDown(x), moves: x.moves, out: x.out, ms: x.ms, at: x.homeAt || 0 })),
      tab: null,
    };
    if (!b) return v;
    return Object.assign(v, {
      passes: b.passes, stock: b.stock.length, waste: b.waste.slice(-3), wasteCount: b.waste.length,
      found: SUITS.map((x) => ({ suit: x, n: b.found[x].length, top: top(b.found[x]) || null })),
      tab: b.tab.map((col) => ({ down: col.down.length, up: col.up.slice() })),
      moves: b.moves, out: b.out, won: b.out === 'won', home: homeCount(b), doneMs: b.ms,
      canUndo: s.phase === 'play' && !b.out && b.undo.length > 0, canFinish: s.phase === 'play' && canFinish(b),
      canDraw: b.stock.length > 0 || (b.waste.length > 0 && !(s.opts.passes && b.passes >= s.opts.passes)),
    });
  }

  return {
    id: 'solitaire', name: 'Solitaire', realtime: true, defaults, normalise, seats, shared, create, act, advance: () => {}, next: () => {}, pending, view, bot, botDelay, say,
    canMove, targets, canFinish, homeCount, rank, red, SUITS, today, since: DAILY_SINCE, dailyDeck,
  };
});
