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
//
// No more moves (a setting, on unless turned off, and always on for the daily deal): once a player
// has turned through the whole stock with nothing moved, and nothing in the stock, the waste or on
// the columns can help (see stuck), they are told, and may take back their last move or give up.
//
// Empty columns (a setting): only a King, or a run headed by one, may fill an empty column, as in
// Klondike; or any card or run may. Scoring (a setting, playing alone): by the time taken, as it
// always was; Windows-style standard points (see POINTS and score); Vegas, 52 to deal and 5 back
// for each card home; or Vegas with a running total over games, which the page keeps on the
// device. Races and the daily deal are always by time and cards home.
//
// Cards go home (a setting): by hand, as it always was; or by themselves, where a card no card
// still out could need goes home at once (FreeCell's safe rule: an Ace or a 2, or a card whose two
// cards of the other colour a rank below are home). The Daily Solitaire is always by hand.
//
// Finish: once every card on the columns is face up and the rest can be played home from there
// (always so in Draw One with no limit on the stock, see playOut), the game plays itself out.
//
// Hint (playing alone): the computer's next move, from what the player can see. A daily deal
// played with a hint stays off the day's board.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).solitaire = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const defaults = { players: 1, draw: 1, passes: 0, stuck: true, daily: false, scoring: 'time', empty: 'king', auto: false };
  // Standard points, as Windows Solitaire scored them: a card from the waste to a column 5, to a
  // foundation 10, from a column to a foundation 10, a face-down card turned over 5, a card brought
  // back down from a foundation -15, and the waste turned over in Draw One -100; never below 0.
  // At the end 2 points come off for every 10 seconds, and a game solved in 30 seconds or more
  // gains 700,000 divided by its seconds.
  const POINTS = { wasteCol: 5, wasteHome: 10, colHome: 10, flip: 5, homeCol: -15, recycle: -100 };
  const VEGAS = { cost: 52, card: 5 };
  const SUITS = ['S', 'H', 'D', 'C'];
  const ORDER = 'A23456789TJQK'; // Ace low
  const UNDO = 400; // moves that can be taken back
  const MAX_PLAYERS = 4;

  function normalise(opts) {
    const o = Object.assign({}, defaults, opts);
    o.players = Math.max(1, Math.min(MAX_PLAYERS, Math.round(Number(o.players)) || 1));
    o.draw = o.draw === 3 ? 3 : 1;
    o.passes = [0, 1, 3].includes(o.passes) ? o.passes : 0; // times through the stock; 0 is as often as you like
    o.stuck = o.stuck !== false;
    o.daily = o.daily === true; // the day's deal: one player, and the same rules for everyone
    o.scoring = ['standard', 'vegas', 'running'].includes(o.scoring) ? o.scoring : 'time';
    o.empty = o.empty === 'any' ? 'any' : 'king';
    o.auto = o.auto === true; // safe cards go home by themselves (a table set up before: by hand)
    if (o.daily) { o.players = 1; o.draw = 1; o.passes = 0; o.stuck = true; o.empty = 'king'; o.auto = false; }
    if (o.daily || o.players > 1) o.scoring = 'time'; // a race, and the day's deal, go by cards home and the clock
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
  // anyCard: any card may fill an empty column, not only a King (a board saved before: Kings only).
  // points: the standard points so far (a board saved before has none: 0).
  function board(deck, anyCard) {
    deck = deck.slice();
    const b = { tab: [], found: { S: [], H: [], D: [], C: [] }, stock: [], waste: [], moves: 0, passes: 1, idle: 0, undo: [], out: null, ms: null, homeAt: 0, points: 0 };
    if (anyCard) b.anyCard = true;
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
    const s = {
      game: 'solitaire', opts, names: names.slice(0, n), n,
      boards: Array.from({ length: n }, () => board(deck, opts.empty === 'any')), // the same deal for everyone
      // Alone, the clock starts with the first move; a race starts with the deal.
      t0: n > 1 && !day ? Date.now() : null, ms: null, day, past: !!day && (opts.past === true || C.pastDay(day)),
      deal: Math.floor(Math.random() * 1e9), phase: day ? 'count' : 'play', winners: null, auto: day ? C.COUNT_MS : 0, log: [], // a daily counts down first
    };
    // Cards going home by themselves: an Ace dealt face up goes at once, as part of the deal. It is
    // no move of the player's, cannot be taken back, scores nothing and does not start the clock.
    if (opts.auto) for (const b of s.boards) { goHome(s, b); b.undo = []; b.points = 0; b.homeAt = 0; }
    return s;
  }

  const pending = (s) => (s.phase === 'play' ? s.boards.map((b, i) => (b.out ? -1 : i)).filter((i) => i >= 0) : []);

  // May `card` go on a foundation? On a column whose last card is `onto` (or which is empty: a
  // King, or any card where the table allows it)?
  const fitsFound = (b, card) => b.found[card[1]].length === rank(card);
  const fitsColumn = (col, card, b) => {
    const onto = top(col.up);
    if (!onto) return !col.down.length && (card[0] === 'K' || !!(b && b.anyCard));
    return red(onto) !== red(card) && rank(onto) === rank(card) + 1;
  };

  // A place cards come from or go to: 'waste', 'f' (the foundations; from them 'fS', 'fH'...), 't0' to 't6'.
  const colOf = (b, name) => (/^t[0-6]$/.test(String(name)) ? b.tab[Number(name[1])] : null);

  // The cards a move would carry, or an error.
  function lift(b, from, count) {
    if (from === 'waste') {
      if (!b.waste.length) throw new Error('There Is No Card There');
      return [top(b.waste)];
    }
    if (/^f[SHDC]$/.test(String(from))) {
      const pile = b.found[from[1]];
      if (!pile.length) throw new Error('There Is No Card There');
      return [top(pile)];
    }
    const col = colOf(b, from);
    if (!col) throw new Error('No Such Pile');
    count = Number(count) || 1;
    if (!Number.isInteger(count) || count < 1 || count > col.up.length) throw new Error('Those Cards Cannot Be Moved');
    return col.up.slice(-count);
  }

  function canMove(b, from, to, count) {
    let cards;
    try { cards = lift(b, from, count); } catch (e) { return false; }
    if (to === 'f') return cards.length === 1 && from[0] !== 'f' && fitsFound(b, cards[0]);
    const col = colOf(b, to);
    return !!col && to !== from && fitsColumn(col, cards[0], b);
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
  // A card no card still out could need, so it can go home by itself: an Ace or a 2, or one whose two
  // cards of the other colour a rank below are home already (FreeCell's rule).
  const safe = (b, card) => rank(card) <= 1 || (red(card) ? ['S', 'C'] : ['H', 'D']).every((x) => b.found[x].length >= rank(card));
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

  // ---------- no more moves ----------

  // May `card` go onto `onto` on a column? (Down a rank, the other colour.)
  const fitsOnto = (onto, card) => red(onto) !== red(card) && rank(onto) === rank(card) + 1;
  // The cards the stock and waste would bring to the top of the waste, turned through as they are
  // now with nothing else changing: the waste's top card, then each card turned up, round again as
  // often as the passes allow. (Twice round covers every card that can ever come up.)
  function reachable(s, b) {
    const stock = b.stock.slice(), waste = b.waste.slice(), seen = new Set();
    if (waste.length) seen.add(top(waste));
    let passes = b.passes;
    for (let k = 0; k < 120; k++) {
      if (stock.length) {
        for (let n = Math.min(s.opts.draw, stock.length); n > 0; n--) waste.push(stock.pop());
        seen.add(top(waste));
      } else {
        if (!waste.length || (s.opts.passes && passes >= s.opts.passes)) break;
        stock.push(...waste.reverse()); waste.length = 0; passes++;
      }
    }
    return Array.from(seen);
  }
  // Is there nothing left that could help? Nothing the stock or waste can bring up goes home or onto
  // a column; no column's top card goes home; no run moves to uncover a face-down card; no run moved
  // aside leaves a card that could go home or take a card waiting for it, or empties a column a King
  // (or, where any card fills one, any card) is waiting for; and no card brought back down from a
  // foundation would take one. It errs towards "there is still a move": it says stuck only when
  // there is no way on.
  function stuck(s, b) {
    const R = reachable(s, b);
    if (R.some((c) => fitsFound(b, c) || b.tab.some((col) => fitsColumn(col, c, b)))) return false;
    // A card that an empty column would let move to some use: from the stock, or heading cards that
    // cover others. Kings only, a King; any card, any of those.
    const kingWaits = b.anyCard
      ? (except) => R.length > 0 || b.tab.some((col, j) => j !== except && col.up.length && (col.down.length || col.up.length > 1))
      : (except) => R.some((c) => c[0] === 'K') || b.tab.some((col, j) => j !== except && col.up.some((x, k) => x[0] === 'K' && (k > 0 || col.down.length)));
    // A run that could move onto `under` to some use: one with a face-down card beneath it.
    const runFor = (under, except) => b.tab.some((col, j) => j !== except && col.up.length && col.down.length && fitsOnto(under, col.up[0]));
    for (let c = 0; c < 7; c++) {
      const col = b.tab[c];
      if (col.up.length && fitsFound(b, top(col.up))) return false;
      for (let k = 0; k < col.up.length; k++) {
        if (!b.tab.some((o, j) => j !== c && fitsColumn(o, col.up[k], b))) continue;
        if (k === 0) {
          if (col.down.length) return false; // turns a card over
          // Empties a column for a King (any card: moved onto another card, not just to another empty column).
          if (b.anyCard ? b.tab.some((o, j) => j !== c && o.up.length && fitsColumn(o, col.up[0], b)) && kingWaits(c) : col.up[0][0] !== 'K' && kingWaits(c)) return false;
          continue;
        }
        const under = col.up[k - 1];
        if (fitsFound(b, under) || R.some((x) => fitsOnto(under, x)) || runFor(under, c)) return false;
      }
    }
    for (const su of SUITS) {
      const f = top(b.found[su]);
      if (!f || !b.tab.some((col) => fitsColumn(col, f, b))) continue;
      if (R.some((x) => fitsOnto(f, x)) || runFor(f, -1) || b.tab.some((col) => col.up.some((x, k) => k > 0 && fitsOnto(f, x)))) return false;
    }
    if (lookAhead(b, R)) return false;
    return true;
  }
  // There are more ways round than the checks above see (cards brought down from the foundations
  // to make room, columns emptied and filled again, by any card or by a King), so the columns and
  // foundations are also looked through, every way they can be rearranged, up
  // to a few thousand, for one that turns a card over, gets more cards home than now, or lets a card
  // the stock can bring up be played. Too many to look through counts as a way on. Worked out once
  // for each position.
  const LOOK = 4000, looked = new WeakMap();
  function lookAhead(b, R) {
    const state = (tab, found) => ({ tab, found });
    const key = (st) => st.tab.map((c) => c.down + ':' + c.up.join('')).sort().join('|') + '/' + SUITS.map((x) => st.found[x]).join(','); // (the columns' order does not matter)
    const start = state(b.tab.map((c) => ({ down: c.down.length, up: c.up.slice() })), Object.fromEntries(SUITS.map((x) => [x, b.found[x].length])));
    const sig = key(start) + '/' + R.join('');
    const was = looked.get(b);
    if (was && was.sig === sig) return was.way;
    const homeOf = (st) => SUITS.reduce((t, x) => t + st.found[x], 0), home0 = homeOf(start);
    const colFits = (col, card) => (col.up.length ? fitsOnto(top(col.up), card) : !col.down && (b.anyCard || card[0] === 'K'));
    const homeFits = (st, card) => st.found[card[1]] === rank(card);
    const seen = new Set([key(start)]), todo = [start];
    let way = false;
    search: for (let n = 0; todo.length; n++) {
      if (n >= LOOK) { way = true; break; }
      const st = todo.pop();
      if (R.some((c) => homeFits(st, c) || st.tab.some((col) => colFits(col, c)))) { way = true; break; }
      const next = [];
      for (let c = 0; c < 7; c++) {
        const col = st.tab[c];
        for (let k = 0; k < col.up.length; k++) for (let d = 0; d < 7; d++) if (d !== c && (k || col.down || st.tab[d].up.length) && colFits(st.tab[d], col.up[k])) next.push(['m', c, k, d]); // never a whole bare column to an empty one
        if (col.up.length && homeFits(st, top(col.up))) next.push(['h', c]);
      }
      for (const su of SUITS) {
        if (!st.found[su]) continue;
        const card = ORDER[st.found[su] - 1] + su;
        for (let d = 0; d < 7; d++) if (colFits(st.tab[d], card)) next.push(['d', su, d]);
      }
      for (const m of next) {
        const y = state(st.tab.map((col) => ({ down: col.down, up: col.up.slice() })), Object.assign({}, st.found));
        if (m[0] === 'd') { y.found[m[1]]--; y.tab[m[2]].up.push(ORDER[y.found[m[1]]] + m[1]); }
        else {
          const from = y.tab[m[1]];
          if (m[0] === 'm') y.tab[m[3]].up.push(...from.up.splice(m[2]));
          else { const card = from.up.pop(); y.found[card[1]]++; }
          if ((!from.up.length && from.down) || homeOf(y) > home0) { way = true; break search; } // a card turned over, or more home
        }
        const kk = key(y);
        if (!seen.has(kk)) { seen.add(kk); todo.push(y); }
      }
    }
    looked.set(b, { sig, way });
    return way;
  }

  // How many turns of the stock it takes to see every card in it once: each turn, and turning the
  // waste over.
  const tripTurns = (s, b) => Math.ceil((b.stock.length + b.waste.length) / s.opts.draw) + 1;
  // Should this player be told there are no more moves? Only once they have been through the stock
  // with nothing moved (or have nothing left to turn).
  const noMoves = (s, b) => !!s.opts.stuck && s.phase === 'play' && !b.out
    && (b.idle >= tripTurns(s, b) || !(b.stock.length || (b.waste.length && !(s.opts.passes && b.passes >= s.opts.passes)))) && stuck(s, b);

  const allFaceUp = (b) => b.tab.every((col) => !col.down.length);
  // The rest played home from where it stands, every card on the columns being face up: any card that
  // can go home goes (the columns' first, then the waste's), else the stock is turned, and the waste
  // turned over as the passes allow, until a whole time through sends nothing home. True if every
  // card got home. step(kind) hears of each card home ('col' or 'waste') and each turn of the waste
  // ('turn'). With no limit on the stock in Draw One it always gets there: the lowest card any suit
  // still needs is either on top of its column (all above it there are lower still) or in the stock.
  function playOut(s, b, step) {
    let sent = true; // anything home since the waste was last turned over
    for (let guard = 0; guard < 5000; guard++) {
      if (homeCount(b) === 52) return true;
      const c = b.tab.findIndex((col) => col.up.length && fitsFound(b, top(col.up)));
      if (c >= 0 || (b.waste.length && fitsFound(b, top(b.waste)))) {
        const card = c >= 0 ? b.tab[c].up.pop() : b.waste.pop();
        b.found[card[1]].push(card);
        sent = true;
        step(c >= 0 ? 'col' : 'waste');
      } else if (b.stock.length) {
        for (let n = Math.min(s.opts.draw, b.stock.length); n > 0; n--) b.waste.push(b.stock.pop());
      } else {
        if (!b.waste.length || !sent || (s.opts.passes && b.passes >= s.opts.passes)) return false;
        b.stock = b.waste.reverse(); b.waste = []; b.passes++;
        sent = false;
        step('turn');
      }
    }
    return false;
  }
  const copyOf = (b) => ({ tab: b.tab.map((col) => ({ down: col.down.slice(), up: col.up.slice() })), found: Object.fromEntries(SUITS.map((x) => [x, b.found[x].slice()])), stock: b.stock.slice(), waste: b.waste.slice(), passes: b.passes });
  // May the rest play itself out? Every card on the columns face up, and nothing left in the stock or
  // the waste; or, told the table (s), the stock and the waste can be played out home too (see
  // playOut). The computer player asks without the table, and plays the stock itself as it always did.
  const canFinish = (b, s) => !b.out && allFaceUp(b) && ((!b.stock.length && !b.waste.length) || (!!s && playOut(s, copyOf(b), () => {})));

  const elapsed = (s) => (s.t0 == null ? 0 : Date.now() - s.t0);

  // Standard points: what a move earns (see POINTS), kept with the move so that taking it back
  // puts the points back as they were. Never below 0.
  function earn(b, pts) { const was = b.points || 0; b.points = Math.max(0, was + pts); return was; }
  // A board's score as the table scores it, or null when it goes by time. ms: how long it took.
  function score(s, b, ms) {
    const kind = s.opts.scoring;
    if (kind === 'vegas' || kind === 'running') return { kind, total: VEGAS.card * homeCount(b) - VEGAS.cost, home: homeCount(b) };
    if (kind !== 'standard') return null;
    const points = b.points || 0;
    if (!b.out && s.phase === 'play') return { kind, points, total: points };
    const secs = Math.floor((ms || 0) / 1000);
    const bonus = b.out === 'won' && secs >= 30 ? Math.floor(700000 / secs) : 0, penalty = 2 * Math.floor(secs / 10);
    return { kind, points, bonus, penalty, total: Math.max(0, points + bonus - penalty) };
  }

  function finish(s, winners) {
    s.winners = winners;
    s.ms = elapsed(s);
    s.phase = 'gameOver';
    for (const b of s.boards) { b.undo = []; b.hint = null; }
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
    b.hint = null;
    if (s.t0 == null) s.t0 = Date.now();
    if (SUITS.every((x) => b.found[x].length === 13)) {
      b.out = 'won';
      b.ms = elapsed(s);
      b.undo = [];
      s.log.push(s.n > 1 ? `${s.names[seat]} Got Every Card Home in ${b.moves} Moves` : `Solved in ${b.moves} Moves`);
    }
    settle(s);
  }

  // Cards from one place to another, a face-down card left on top of a column turned over, the
  // points earned, and all of it kept to be taken back. auto: a card that went home by itself, kept
  // with the move before it.
  function place(s, b, from, to, count, auto) {
    const cards = lift(b, from, count);
    if (!canMove(b, from, to, count)) throw new Error('That Card Cannot Go There');
    took(b, from, cards.length);
    if (to === 'f') b.found[cards[0][1]].push(cards[0]);
    else colOf(b, to).up.push(...cards);
    if (to === 'f' || from[0] === 'f') b.homeAt = elapsed(s);
    let flipped = false;
    const src = colOf(b, from);
    if (src && !src.up.length && src.down.length) { src.up.push(src.down.pop()); flipped = true; }
    const pts = (from === 'waste' ? (to === 'f' ? POINTS.wasteHome : POINTS.wasteCol) : from[0] === 'f' ? POINTS.homeCol : to === 'f' ? POINTS.colHome : 0) + (flipped ? POINTS.flip : 0);
    const entry = ['m', from, to === 'f' ? 'f' + cards[0][1] : to, cards.length, flipped ? 1 : 0, earn(b, pts)];
    if (auto) entry.push(1);
    remember(b, entry);
  }
  // Every safe card on show goes home by itself, the waste's first, again while any does. How many went.
  function goHome(s, b) {
    let n = 0;
    for (let more = true; more;) {
      more = false;
      for (const from of ['waste'].concat(b.tab.map((_, c) => 't' + c))) {
        const card = from === 'waste' ? top(b.waste) : top(b.tab[Number(from[1])].up);
        if (card && fitsFound(b, card) && safe(b, card)) { place(s, b, from, 'f', 1, true); n++; more = true; break; }
      }
    }
    return n;
  }
  // One thing on the list of what can be taken back, undone.
  function takeBack(s, b, e) {
    if (e[0] === 'd') for (let k = 0; k < e[1]; k++) b.stock.push(b.waste.pop());
    else if (e[0] === 'r') { b.waste = b.stock.reverse(); b.stock = []; b.passes--; if (e[1] != null) b.points = e[1]; }
    else {
      const [, from, to, n, flipped, was] = e;
      if (was != null) b.points = was; // (a move kept before points were: nothing to put back)
      const src = colOf(b, from);
      if (flipped) src.down.push(src.up.pop());
      const pile = to[0] === 'f' ? b.found[to[1]] : colOf(b, to).up;
      const cards = pile.splice(-n, n);
      if (from === 'waste') b.waste.push(...cards);
      else if (from[0] === 'f') b.found[from[1]].push(...cards);
      else src.up.push(...cards);
      if (to[0] === 'f' || from[0] === 'f') b.homeAt = elapsed(s);
    }
  }
  // A hint: the computer player's next move from where this player stands (it looks only at what is
  // on show), or Finish where the rest can play itself out. { from, to, count }, { draw }, { finish },
  // or { none } where it sees nothing worth doing.
  function hintFor(s, seat) {
    const b = s.boards[seat];
    if (canFinish(b, s)) return { finish: true };
    const m = bot(s, seat);
    return m.type === 'move' ? { from: m.from, to: m.to, count: m.count } : m.type === 'draw' ? { draw: true } : m.type === 'finish' ? { finish: true } : { none: true };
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
    switch (a.type) {
      case 'draw': {
        if (b.stock.length) {
          const n = Math.min(s.opts.draw, b.stock.length);
          for (let k = 0; k < n; k++) b.waste.push(b.stock.pop());
          remember(b, ['d', n]);
          if (s.opts.auto && goHome(s, b)) b.idle = -1; // the card turned up went home: as good as a move
        } else {
          if (!b.waste.length) throw new Error('There Are No Cards Left to Turn');
          if (s.opts.passes && b.passes >= s.opts.passes) throw new Error('That Was the Last Time Through the Stock');
          b.stock = b.waste.reverse(); b.waste = [];
          b.passes++;
          remember(b, ['r', earn(b, s.opts.draw === 1 ? POINTS.recycle : 0)]);
        }
        b.idle++;
        moved(s, seat);
        return;
      }
      case 'move': {
        place(s, b, String(a.from), String(a.to), a.count);
        if (s.opts.auto) goHome(s, b);
        b.idle = 0;
        moved(s, seat);
        return;
      }
      case 'finish': { // every card on the columns is face up, and the rest can go home: it plays itself
        if (!canFinish(b, s)) throw new Error('There Are Still Cards to Turn Over');
        playOut(s, b, (kind) => {
          if (kind === 'turn') { earn(b, s.opts.draw === 1 ? POINTS.recycle : 0); return; } // (turning the stock is no move of its own)
          b.homeAt = elapsed(s);
          earn(b, kind === 'waste' ? POINTS.wasteHome : POINTS.colHome);
          moved(s, seat);
        });
        b.undo = [];
        return;
      }
      case 'undo': {
        // back: 'move', everything since the last card moved, and that move too (turning the stock
        // back as it was): what the No More Moves notice offers. A card that went home by itself is
        // taken back with whatever sent it, and is no move of the player's here.
        if (a.back === 'move') {
          if (!b.undo.some((x) => x[0] === 'm' && !x[6])) throw new Error('There Is No Move to Take Back');
          let e;
          do { e = b.undo.filter((x) => !(x[0] === 'm' && x[6])).pop(); act(s, seat, { type: 'undo' }); } while (e[0] !== 'm');
          return;
        }
        if (!b.undo.length) throw new Error('There Is Nothing to Take Back');
        b.idle = 0; // a new line of play: the stock must be gone through again before it is called stuck
        for (let e = b.undo.pop(); e; e = e[0] === 'm' && e[6] ? b.undo.pop() : null) takeBack(s, b, e);
        b.undos = (b.undos || 0) + 1;
        b.hint = null;
        return;
      }
      case 'hint': { // the computer's next move, from what the player can see (playing alone only)
        if (s.n > 1) throw new Error('There Are No Hints in a Race');
        b.hints = (b.hints || 0) + 1;
        b.hint = hintFor(s, seat);
        return;
      }
      case 'giveUp':
        b.out = 'gaveUp';
        b.ms = elapsed(s);
        b.undo = [];
        b.hint = null;
        s.log.push(s.n > 1 ? `${s.names[seat]} Gave Up With ${homeCount(b)} of 52 Cards Home` : `Given Up With ${homeCount(b)} of 52 Cards Home`);
        settle(s);
        return;
      default: throw new Error('Unknown Move');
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
    // (Where any card fills an empty column, one is kept for a King or a run that uncovers a card.)
    const fromWaste = () => {
      const to = b.waste.length ? targets(b, 'waste', 1).filter((t) => t !== 'f' && (top(b.waste)[0] === 'K' || colOf(b, t).up.length)) : [];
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
  // the computer can get out with no looking ahead is one a person can too. Worked out once for
  // each day (a few hundredths of a second) and kept (see dealsKept in cards.js).
  const DAILY_DEALS = 400, DAILY_GOES = 12, dealt = C.dealsKept();
  function comesOut(deck, chance) {
    const s = { game: 'solitaire', opts: normalise({ daily: true }), names: [''], n: 1, boards: [board(deck)], t0: null, ms: null, day: null, deal: 0, phase: 'play', winners: null, auto: 0, log: [] };
    for (let guard = 0; guard < 3000 && s.phase === 'play'; guard++) act(s, 0, bot(s, 0, chance));
    return s.boards[0].out === 'won';
  }
  function dailyDeck(day) {
    day = String(day);
    let deal = dealt.get(day);
    if (!deal) {
      let found = null, first = null;
      for (let k = 0; k < DAILY_DEALS && !found; k++) {
        const deck = C.shuffle(C.deck(), C.seeded(hash(`${C.dayKey(day)}/solitaire/${k}`)));
        first = first || deck;
        for (let go = 0; go < DAILY_GOES && !found; go++) if (comesOut(deck, C.seeded(hash(`${day}/${k}/${go}`)))) found = deck;
      }
      if (!found) C.unchecked('solitaire', day); // none came out: the first, as it is (the server's log says so)
      deal = dealt.set(day, found || first);
    }
    return deal.slice();
  }
  // Would dealing with these rules mean looking for a day's deal that is not kept yet? (The server
  // asks, so that nobody can keep it looking: see dealing in server.js.)
  function dealToFind(opts) {
    const o = normalise(opts);
    return o.daily && !dealt.has(C.dayFor(o.day, null, DAILY_SINCE));
  }

  // How long a computer player takes over its next move: turning the stock is quick, a move is
  // looked for. About the pace of somebody playing steadily.
  function botDelay(s, seat) {
    let type = 'move';
    try { type = bot(s, seat).type; } catch (e) { /* the pace of a move */ }
    return type === 'draw' ? 500 + Math.random() * 500 : type === 'finish' ? 600 : 1100 + Math.random() * 1300;
  }

  const say = (s, seat, move) => ({ draw: 'Turned the Stock', move: 'Moved a Card', finish: 'Finished the Game', giveUp: 'Gave Up', undo: 'Took a Move Back', hint: 'Asked for a Hint' }[move.type]);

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
    // Counting down: the cards on show go face down, each in its place (see DOWN in engine/cards.js).
    const shown = s.phase === 'count' ? C.hide : (cards) => cards.slice();
    return Object.assign(v, {
      passes: b.passes, stock: b.stock.length, waste: shown(b.waste.slice(-3)), wasteCount: b.waste.length,
      found: SUITS.map((x) => ({ suit: x, n: b.found[x].length, top: shown([top(b.found[x]) || null])[0] })),
      tab: b.tab.map((col) => ({ down: col.down.length, up: shown(col.up) })),
      moves: b.moves, out: b.out, won: b.out === 'won', home: homeCount(b), doneMs: b.ms,
      canUndo: s.phase === 'play' && !b.out && b.undo.length > 0, canFinish: s.phase === 'play' && canFinish(b, s),
      canDraw: b.stock.length > 0 || (b.waste.length > 0 && !(s.opts.passes && b.passes >= s.opts.passes)),
      stuck: noMoves(s, b), canUndoMove: s.phase === 'play' && !b.out && b.undo.some((x) => x[0] === 'm' && !x[6]),
      hints: b.hints || 0, hint: b.hint || null,
      // The score where the table keeps one (Standard Points or Vegas), else null.
      score: score(s, b, b.out ? b.ms : s.phase === 'play' ? elapsed(s) : s.ms),
    });
  }

  return {
    id: 'solitaire', name: 'Solitaire', realtime: true, defaults, normalise, seats, shared, create, act, advance, next: () => {}, pending, view, bot, botDelay, say,
    canMove, targets, canFinish, playOut, safe, homeCount, rank, red, SUITS, today, since: DAILY_SINCE, dailyDeck, dealToFind, stuck, reachable, score, POINTS, VEGAS,

  };
});
