// FreeCell: all 52 cards dealt face up into eight columns, with four free cells and four
// foundations. Build the four suits up from the Ace on the foundations; on the columns, build down
// in alternating colours. A free cell holds any one card. Only the top card of a column moves, but
// a run in order can be moved together when there is room for it to go a card at a time through
// the free cells and empty columns (a supermove: (free cells + 1) x 2 for each empty column, half
// that onto an empty column). Any card or run may fill an empty column. Cards never come back off
// the foundations.
//
// Deals are numbered as Microsoft's FreeCell numbered them, 1 to 32000 (the same generator, so deal
// 1 here is deal 1 there), and a deal can be asked for by its number. All of them can be solved but
// 11982.
//
// One player plays alone. Two to four race on the same deal, as in Solitaire: the first to get
// every card home wins; if nobody does, the most cards home (level, whoever got there first).
//
// The Daily FreeCell is one deal a day, the same for everyone, played alone against the clock:
// shuffled from the date and checked by the computer, so it can always be solved.
//
// Settings: Free Cells (4, 3 or 2); Safe Cards Go Home by themselves or by hand (a card no card
// still out could need, as Microsoft's FreeCell sends them; by themselves, an Ace showing at the
// deal goes home at once); No More Moves (say so, or not).
//
// The computer (a hint, a computer player, the check on the day's deal) solves the deal by a
// best-first search (see solve); it gets nearly every deal out within its budget.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).freecell = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const defaults = { players: 1, cells: 4, auto: true, stuck: true, daily: false };
  const SUITS = ['S', 'H', 'D', 'C'];
  const ORDER = 'A23456789TJQK'; // Ace low
  const COLS = 8, UNDO = 1000, MAX_PLAYERS = 4;
  const DEALS = 32000, UNSOLVABLE = [11982]; // Microsoft's deals, and the one of them that cannot be won

  function normalise(opts) {
    const o = Object.assign({}, defaults, opts);
    o.players = Math.max(1, Math.min(MAX_PLAYERS, Math.round(Number(o.players)) || 1));
    o.cells = [2, 3, 4].includes(Number(o.cells)) ? Number(o.cells) : 4;
    o.auto = o.auto !== false;
    o.stuck = o.stuck !== false;
    o.daily = o.daily === true;
    const n = Number(o.number);
    if (Number.isInteger(n) && n >= 1 && n <= DEALS) o.number = n; else delete o.number; // a deal asked for by its number
    if (o.daily) { o.players = 1; o.cells = 4; o.auto = true; o.stuck = true; delete o.number; }
    // (The one deal that cannot be won is for somebody to try alone, not to race at: a race there is
    // a race to give up, and the computer's players would search it for a way out that is not there.)
    if (o.players > 1 && UNSOLVABLE.includes(o.number)) delete o.number;
    if (!(o.daily && typeof o.day === 'string')) delete o.day;
    if (!(o.daily && o.past === true)) delete o.past;
    return o;
  }
  const seats = (opts) => normalise(opts).players;
  // A table shared with other people is a race (but for the day's deal, played alone at a table of one).
  const shared = (opts) => (normalise(opts).daily ? opts : Object.assign({}, opts, { players: Math.max(2, normalise(opts).players) }));

  const rank = (card) => ORDER.indexOf(card[0]);
  const red = (card) => card[1] === 'H' || card[1] === 'D';
  const top = (pile) => pile[pile.length - 1];

  // ---------- the deal ----------

  // Microsoft's deal number n: its random numbers (seed * 214013 + 2531011, the top fifteen bits),
  // drawn into a deck of 52 ordered Ace to King, clubs, diamonds, hearts, spades within each rank,
  // and dealt a row at a time, left to right.
  function msDeck(n) {
    let seed = n;
    const rnd = () => { seed = (seed * 214013 + 2531011) % 2147483648; return Math.floor(seed / 65536); };
    const cards = [];
    for (let i = 51; i >= 0; i--) cards.push(i);
    for (let i = 0; i < 52; i++) { const j = 51 - (rnd() % (52 - i)); const t = cards[i]; cards[i] = cards[j]; cards[j] = t; }
    return cards.map((c) => ORDER[c >> 2] + 'CDHS'[c & 3]);
  }
  // A deal's number, at random: one that can be won.
  function randomNumber(rng) {
    let n;
    do n = 1 + Math.floor((rng || Math.random)() * DEALS); while (UNSOLVABLE.includes(n));
    return n;
  }

  // One player's cards. tab: the eight columns, bottom card first. cells: the free cells, null when
  // empty. out: 'won' or 'gaveUp'. homeAt: how far into the game they reached the cards they have
  // home. hints: hints asked for (a daily deal with any stays off the board).
  function board(deck, cells) {
    const b = { tab: Array.from({ length: COLS }, () => []), cells: Array(cells).fill(null), found: { S: [], H: [], D: [], C: [] }, moves: 0, undo: [], out: null, ms: null, homeAt: 0, hints: 0, hint: null };
    deck.forEach((card, k) => b.tab[k % COLS].push(card));
    return b;
  }

  function create(opts, names, rng) {
    opts = normalise(opts);
    const n = opts.players, day = opts.daily ? C.dayFor(opts.day, null, DAILY_SINCE) : null;
    const number = day ? null : opts.number || randomNumber(rng);
    const deck = day ? dailyDeck(day) : msDeck(number);
    const s = {
      game: 'freecell', opts, names: names.slice(0, n), n, number,
      boards: Array.from({ length: n }, () => board(deck, opts.cells)),
      t0: n > 1 && !day ? Date.now() : null, ms: null, day, past: !!day && (opts.past === true || C.pastDay(day)),
      deal: Math.floor(Math.random() * 1e9), phase: day ? 'count' : 'play', winners: null, auto: day ? C.COUNT_MS : 0, log: [], // a daily counts down first
    };
    // Safe cards going home by themselves: an Ace at the foot of a column as dealt goes at once, as
    // part of the deal. It is no move of the player's, cannot be taken back and does not start the
    // clock. (Only a board made from here on: one already saved, or a race already dealt, is kept as
    // it was, and the deal itself, which the daily deal's pins check, is unchanged.)
    if (opts.auto) for (const b of s.boards) autoHome(b, []);
    return s;
  }

  const pending = (s) => (s.phase === 'play' ? s.boards.map((b, i) => (b.out ? -1 : i)).filter((i) => i >= 0) : []);

  // ---------- the rules ----------

  const fitsFound = (b, card) => b.found[card[1]].length === rank(card);
  const fitsOn = (onto, card) => red(onto) !== red(card) && rank(onto) === rank(card) + 1;
  const freeCells = (b) => b.cells.filter((x) => !x).length;
  const emptyCols = (b) => b.tab.filter((col) => !col.length).length;
  // How many cards can move together: (free cells + 1) doubled for each empty column, not counting
  // an empty column they are going to.
  const capacity = (b, toEmpty) => (freeCells(b) + 1) * Math.pow(2, Math.max(0, emptyCols(b) - (toEmpty ? 1 : 0)));
  // A place cards come from or go to: 't0' to 't7' (columns), 'c0' to 'c3' (free cells), 'f' (the
  // foundations: as a place where cards were, 'fS', 'fH'...).
  const colOf = (b, name) => (/^t[0-7]$/.test(String(name)) ? b.tab[Number(name[1])] : null);
  const cellOf = (b, name) => (/^c[0-3]$/.test(String(name)) && Number(name[1]) < b.cells.length ? Number(name[1]) : -1);
  // How many cards from the top of a column are in order, alternating colours (the most that could move together).
  function runLength(col) {
    let k = col.length ? 1 : 0;
    while (k < col.length && fitsOn(col[col.length - k - 1], col[col.length - k])) k++;
    return k;
  }

  // The cards a move would carry, or an error.
  function lift(b, from, count) {
    const cell = cellOf(b, from);
    if (cell >= 0) {
      if (!b.cells[cell]) throw new Error('There Is No Card There');
      return [b.cells[cell]];
    }
    const col = colOf(b, from);
    if (!col) throw new Error('No Such Pile');
    count = Number(count) || 1;
    if (!Number.isInteger(count) || count < 1 || count > col.length) throw new Error('Those Cards Cannot Be Moved');
    if (count > runLength(col)) throw new Error('Only a Run Moves Together: the cards must be in order, in alternating colours.');
    return col.slice(-count);
  }

  function canMove(b, from, to, count) {
    let cards;
    try { cards = lift(b, from, count); } catch (e) { return false; }
    if (to === from) return false;
    if (to === 'f') return cards.length === 1 && fitsFound(b, cards[0]);
    const cell = cellOf(b, to);
    if (cell >= 0) return cards.length === 1 && !b.cells[cell];
    const col = colOf(b, to);
    if (!col) return false;
    if (!col.length) return cards.length <= capacity(b, true);
    return fitsOn(top(col), cards[0]) && cards.length <= capacity(b, false);
  }

  // Everywhere the cards could go: home first, then columns with cards on, empty columns, free cells.
  function targets(b, from, count) {
    const out = [];
    if (canMove(b, from, 'f', count)) out.push('f');
    const full = [], empty = [];
    for (let c = 0; c < COLS; c++) if (canMove(b, from, 't' + c, count)) (b.tab[c].length ? full : empty).push('t' + c);
    const cells = [];
    for (let c = 0; c < b.cells.length; c++) if (canMove(b, from, 'c' + c, count)) cells.push('c' + c);
    return out.concat(full, empty, cells);
  }
  // A run that would go somewhere but for its length: the most cards that could move there (to a
  // column with cards on if one would take it, else to an empty one), or 0 where length is not
  // what stops it. For the table to say why a run will not go.
  function tooMany(b, from, count) {
    let cards;
    try { cards = lift(b, from, count); } catch (e) { return 0; }
    if (cards.length < 2 || targets(b, from, count).length) return 0;
    const onto = b.tab.some((col, c) => 't' + c !== from && col.length && fitsOn(top(col), cards[0]));
    if (onto) return capacity(b, false);
    return b.tab.some((col, c) => 't' + c !== from && !col.length) ? capacity(b, true) : 0;
  }
  // Where a tap sends cards: home if they can go; to the one column with cards on that takes them
  // (more than one: every place lights up for a choice); else a single card to a free cell, and a
  // run, or a card with no free cell, to an empty column. [] if nowhere, several for a choice.
  function sendTo(b, from, count) {
    const t = targets(b, from, count);
    if (!t.length || t[0] === 'f') return t.slice(0, 1);
    const full = t.filter((x) => x[0] === 't' && b.tab[Number(x[1])].length);
    if (full.length) return full.length === 1 ? full : t;
    const cell = t.find((x) => x[0] === 'c'), empty = t.find((x) => x[0] === 't');
    if (cellOf(b, from) >= 0) return empty ? [empty] : [];
    return [count === 1 && cell ? cell : empty || cell];
  }

  // Move n cards from one place to another, as they lie (the foundations by their suit, 'fS').
  function shift(b, from, to, n) {
    let cards;
    if (from[0] === 'c') { cards = [b.cells[Number(from[1])]]; b.cells[Number(from[1])] = null; }
    else if (from[0] === 'f') cards = b.found[from[1]].splice(-n, n);
    else cards = b.tab[Number(from[1])].splice(-n, n);
    if (to[0] === 'c') b.cells[Number(to[1])] = cards[0];
    else if (to[0] === 'f') b.found[to[1]].push(...cards);
    else b.tab[Number(to[1])].push(...cards);
  }

  const homeCount = (b) => SUITS.reduce((t, x) => t + b.found[x].length, 0);

  // A card that no card still out could need, so it can go home by itself: an Ace or a 2, or one
  // whose two cards of the other colour a rank below are home already.
  const safe = (b, card) => rank(card) <= 1 || (red(card) ? ['S', 'C'] : ['H', 'D']).every((x) => b.found[x].length >= rank(card));
  // Send every safe card home, the free cells first; each goes on the list of what was done.
  function autoHome(b, ops) {
    for (let more = true; more;) {
      more = false;
      for (let c = 0; c < b.cells.length && !more; c++) {
        const card = b.cells[c];
        if (card && fitsFound(b, card) && safe(b, card)) { shift(b, 'c' + c, 'f' + card[1], 1); ops.push(['c' + c, 'f' + card[1], 1]); more = true; }
      }
      for (let c = 0; c < COLS && !more; c++) {
        const card = top(b.tab[c]);
        if (card && fitsFound(b, card) && safe(b, card)) { shift(b, 't' + c, 'f' + card[1], 1); ops.push(['t' + c, 'f' + card[1], 1]); more = true; }
      }
    }
  }

  // Every column in order downwards (each card no higher than the one beneath it): nothing is in the
  // way of any card any more, and the rest can play itself out.
  const canFinish = (b) => !b.out && homeCount(b) < 52 && b.tab.every((col) => col.every((card, i) => !i || rank(card) <= rank(col[i - 1])));

  // ---------- no more moves ----------

  // Could a card ever go home again? The positions that can be reached a card at a time are looked
  // through, up to a few thousand, for one where a card goes home. Only when there are none at all is
  // the player told; too many to look through counts as a way on. Worked out once for each position.
  const LOOK = 2500, looked = new WeakMap();
  function stuck(b) {
    if (b.out) return false;
    const st = pack(b), sig = keyOf(st);
    const was = looked.get(b);
    if (was && was.sig === sig) return was.stuck;
    let res = true;
    const seen = new Set([sig]), todo = [st];
    search: for (let n = 0; todo.length; n++) {
      if (n >= LOOK) { res = false; break; }
      const x = todo.pop();
      for (let c = 0; c < x.cells.length; c++) if (x.cells[c] && homes(x, x.cells[c])) { res = false; break search; }
      for (const col of x.cols) if (col && homes(x, col[col.length - 1])) { res = false; break search; }
      for (const m of singleMoves(x)) {
        const y = apply(x, m), k = keyOf(y);
        if (!seen.has(k)) { seen.add(k); todo.push(y); }
      }
    }
    looked.set(b, { sig, stuck: res });
    return res;
  }
  const noMoves = (s, b) => !!s.opts.stuck && s.phase === 'play' && !b.out && stuck(b);

  // ---------- the computer: positions packed small ----------
  // A card is one character (code 65 + suit * 13 + rank); a column is a string of them, bottom
  // first; cells an array of characters ('' when empty); found the cards home in each suit.
  const CH = {}, CARD = {}, R = [], S = [], RED = [];
  SUITS.forEach((x, si) => { for (let r = 0; r < 13; r++) { const k = 65 + si * 13 + r, ch = String.fromCharCode(k); CH[ORDER[r] + x] = ch; CARD[ch] = ORDER[r] + x; R[k] = r; S[k] = si; RED[k] = si === 1 || si === 2; } });
  const pack = (b) => ({ cols: b.tab.map((col) => col.map((c) => CH[c]).join('')), cells: b.cells.map((c) => (c ? CH[c] : '')), found: SUITS.map((x) => b.found[x].length) });
  const keyOf = (st) => st.cols.slice().sort().join('|') + '/' + st.cells.slice().sort().join('');
  const homes = (st, ch) => { const k = ch.charCodeAt(0); return st.found[S[k]] === R[k]; };
  const onto = (under, ch) => { const a = under.charCodeAt(0), c = ch.charCodeAt(0); return RED[a] !== RED[c] && R[a] === R[c] + 1; };
  // A move: [from, to, count], places as the game names them ('t3', 'c0', 'f').
  function apply(st, m) {
    const y = { cols: st.cols.slice(), cells: st.cells.slice(), found: st.found.slice() };
    const [from, to, n] = m;
    let cards;
    if (from[0] === 'c') { cards = y.cells[+from[1]]; y.cells[+from[1]] = ''; }
    else { const i = +from[1], col = y.cols[i]; cards = col.slice(col.length - n); y.cols[i] = col.slice(0, col.length - n); }
    if (to === 'f') y.found[S[cards.charCodeAt(0)]]++;
    else if (to[0] === 'c') y.cells[+to[1]] = cards;
    else y.cols[+to[1]] += cards;
    return y;
  }
  // Every move of one card (enough to reach every position: a run moves a card at a time).
  function singleMoves(st) {
    const out = [], cell = st.cells.indexOf(''), empty = st.cols.indexOf('');
    const fits = (ch) => { const r = []; st.cols.forEach((col, d) => { if (col && onto(col[col.length - 1], ch)) r.push(d); }); return r; };
    st.cells.forEach((ch, c) => {
      if (!ch) return;
      for (const d of fits(ch)) out.push(['c' + c, 't' + d, 1]);
      if (empty >= 0) out.push(['c' + c, 't' + empty, 1]);
    });
    st.cols.forEach((col, i) => {
      if (!col) return;
      const ch = col[col.length - 1];
      for (const d of fits(ch)) if (d !== i) out.push(['t' + i, 't' + d, 1]);
      if (empty >= 0 && col.length > 1) out.push(['t' + i, 't' + empty, 1]);
      if (cell >= 0) out.push(['t' + i, 'c' + cell, 1]);
    });
    return out;
  }
  const stSafe = (st, k) => R[k] <= 1 || (RED[k] ? [0, 3] : [1, 2]).every((x) => st.found[x] >= R[k]);
  // Safe cards home, as autoHome does it; the moves made are added to `made`.
  function stAuto(st, made) {
    for (let more = true; more;) {
      more = false;
      for (let c = 0; c < st.cells.length && !more; c++) {
        const ch = st.cells[c];
        if (ch && homes(st, ch) && stSafe(st, ch.charCodeAt(0))) { st.cells[c] = ''; st.found[S[ch.charCodeAt(0)]]++; made.push(['c' + c, 'f', 1]); more = true; }
      }
      for (let i = 0; i < st.cols.length && !more; i++) {
        const col = st.cols[i];
        if (!col) continue;
        const ch = col[col.length - 1];
        if (homes(st, ch) && stSafe(st, ch.charCodeAt(0))) { st.cols[i] = col.slice(0, -1); st.found[S[ch.charCodeAt(0)]]++; made.push(['t' + i, 'f', 1]); more = true; }
      }
    }
  }
  const stCap = (st, toEmpty) => (st.cells.filter((x) => !x).length + 1) * Math.pow(2, Math.max(0, st.cols.filter((x) => !x).length - (toEmpty ? 1 : 0)));
  const stRun = (col) => { let k = col ? 1 : 0; while (k < col.length && onto(col[col.length - k - 1], col[col.length - k])) k++; return k; };
  // The moves the solver tries: cards home that are not safe yet, runs onto columns (as many cards
  // as needed), runs and single cards into an empty column, a card into a free cell, a card out of one.
  function solverMoves(st) {
    const out = [], cell = st.cells.indexOf(''), empty = st.cols.indexOf('');
    st.cells.forEach((ch, c) => {
      if (!ch) return;
      if (homes(st, ch)) out.push(['c' + c, 'f', 1]);
      st.cols.forEach((col, d) => { if (col && onto(col[col.length - 1], ch)) out.push(['c' + c, 't' + d, 1]); });
      if (empty >= 0) out.push(['c' + c, 't' + empty, 1]);
    });
    const capFull = stCap(st, false), capEmpty = stCap(st, true);
    st.cols.forEach((col, i) => {
      if (!col) return;
      const ch = col[col.length - 1], run = stRun(col);
      if (homes(st, ch)) out.push(['t' + i, 'f', 1]);
      st.cols.forEach((dest, d) => {
        if (d === i || !dest) return;
        // The card the column will take: a rank below its top, the other colour; is it in the run?
        const under = dest.charCodeAt(dest.length - 1);
        for (let k = 1; k <= run && k <= capFull; k++) {
          const head = col.charCodeAt(col.length - k);
          if (R[head] === R[under] - 1 && RED[head] !== RED[under]) { out.push(['t' + i, 't' + d, k]); break; }
        }
      });
      if (empty >= 0) for (let k = Math.min(run, capEmpty, col.length - 1); k >= 1; k--) out.push(['t' + i, 't' + empty, k]);
      if (cell >= 0) out.push(['t' + i, 'c' + cell, 1]);
    });
    return out;
  }
  // How far a position looks from solved (lower is nearer): the cards not home; the cards lying on
  // the next card each suit needs, counted twice over when there is no free cell or empty column to
  // put them in; the cards out of order on the columns; full free cells.
  function distance(st) {
    let home = 0, above = 0, breaks = 0;
    for (let x = 0; x < 4; x++) home += st.found[x];
    const want = [65 + st.found[0], 65 + 13 + st.found[1], 65 + 26 + st.found[2], 65 + 39 + st.found[3]];
    for (const col of st.cols) {
      for (let i = 0; i < col.length; i++) {
        const k = col.charCodeAt(i);
        for (let x = 0; x < 4; x++) if (st.found[x] < 13 && k === want[x]) above += col.length - 1 - i;
        if (i && !onto(col[i - 1], col[i])) breaks++;
      }
    }
    let free = 0;
    for (const c of st.cells) if (!c) free++;
    for (const col of st.cols) if (!col) free += 2;
    return (52 - home) * 2 + above * (free ? 1 : 2) + breaks * 2 + (st.cells.length - st.cells.filter((x) => !x).length);
  }

  // Solve from a player's position, best first: the position that looks nearest to solved is tried
  // next, and every position is tried once. Safe cards go home after every move, as they do at the
  // table where they go by themselves (where they are played by hand the moves are given too).
  // Returns the moves ({ from, to, count }) to the end, or null when none are found within the budget.
  // `chance` decides between moves that look as good, so two computer players need not play alike.
  // A search that runs out of budget is tried again `tries` times, choosing differently between
  // moves that look as good: a fresh look often finds a way the first missed (99 deals in 100).
  function solve(b, opts) {
    opts = opts || {};
    const tries = opts.tries || 1;
    for (let k = 0; k < tries; k++) {
      const moves = solveOnce(b, Object.assign({}, opts, { chance: opts.chance || (k ? C.seeded(k * 7919) : null) }));
      if (moves) return moves;
    }
    return null;
  }
  function solveOnce(b, opts) {
    const budget = opts.budget || 15000, rnd = opts.chance || null, byHand = opts.auto === false;
    const start = pack(b);
    const auto0 = [];
    stAuto(start, auto0);
    const nodes = [{ st: start, parent: -1, made: auto0 }]; // made: the moves into this position
    const seen = new Set([keyOf(start)]);
    // A binary heap of [distance, tie, node].
    const heap = [];
    const push = (e) => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (less(heap[p], heap[i])) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const less = (a, c) => a[0] < c[0] || (a[0] === c[0] && a[1] <= c[1]);
    const pop = () => { const t = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && !less(heap[m], heap[l])) m = l; if (r < heap.length && !less(heap[m], heap[r])) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    const done = (st) => st.found[0] + st.found[1] + st.found[2] + st.found[3] === 52;
    let n = 0, end = done(start) ? 0 : -1;
    push([distance(start), 0, 0]);
    while (heap.length && end < 0 && n < budget) {
      const [, , at] = pop();
      const st = nodes[at].st;
      for (const m of solverMoves(st)) {
        const y = apply(st, m), made = [m];
        stAuto(y, made);
        const k = keyOf(y);
        if (seen.has(k)) continue;
        seen.add(k); n++;
        nodes.push({ st: y, parent: at, made });
        if (done(y)) { end = nodes.length - 1; break; }
        push([distance(y), rnd ? rnd() : n, nodes.length - 1]);
      }
    }
    // None found: with `partial`, the way to the position with the most cards home that was seen.
    if (end < 0 && opts.partial) {
      const homeOf = (st) => st.found[0] + st.found[1] + st.found[2] + st.found[3];
      end = 0;
      nodes.forEach((x, i) => { if (homeOf(x.st) > homeOf(nodes[end].st)) end = i; });
      if (!end) return null;
    }
    if (end < 0) return null;
    const moves = [];
    for (let i = end; i >= 0; i = nodes[i].parent) {
      // The safe cards that went home after this move go by themselves at a table that sends them.
      // Those the search sent home before its first move (an Ace at the foot of a column as dealt)
      // are still out at the table: the first of them is played, and the rest follow by themselves.
      const made = byHand ? nodes[i].made : nodes[i].made.slice(0, 1);
      moves.unshift(...made.map(([from, to, count]) => ({ type: 'move', from, to, count })));
    }
    return moves;
  }

  // ---------- playing ----------

  const elapsed = (s) => (s.t0 == null ? 0 : Date.now() - s.t0);

  function finish(s, winners) {
    s.winners = winners;
    s.ms = elapsed(s);
    s.phase = 'gameOver';
    for (const b of s.boards) { b.undo = []; b.hint = null; }
  }

  // After a move or a stop: is the game decided? (As in Solitaire's race.)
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
      const level = best > 0 ? s.boards.map((b, i) => (homeCount(b) === best ? i : -1)).filter((i) => i >= 0) : [];
      const first = Math.min(...level.map((i) => s.boards[i].homeAt || 0));
      const winners = level.filter((i) => (s.boards[i].homeAt || 0) === first);
      s.log.push(winners.length ? `${winners.map((i) => s.names[i]).join(' and ')} Won the Race With ${best} of 52 Cards Home` : 'Nobody Got a Card Home');
      return finish(s, winners);
    }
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
    if (homeCount(b) === 52) {
      b.out = 'won';
      b.ms = elapsed(s);
      b.undo = [];
      s.log.push(s.n > 1 ? `${s.names[seat]} Got Every Card Home in ${b.moves} Moves` : `Solved in ${b.moves} Moves`);
    }
    settle(s);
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
      case 'move': {
        const from = String(a.from), to = String(a.to);
        const cards = lift(b, from, a.count);
        if (!canMove(b, from, to, cards.length)) {
          const col = colOf(b, to), fits = col && to !== from && (!col.length || fitsOn(top(col), cards[0]));
          throw new Error(cards.length > 1 && fits ? 'Not Enough Free Cells: moving that many cards takes more free cells or empty columns.' : 'That Card Cannot Go There');
        }
        const dest = to === 'f' ? 'f' + cards[0][1] : to;
        shift(b, from, dest, cards.length);
        const ops = [[from, dest, cards.length]];
        if (s.opts.auto) autoHome(b, ops);
        if (ops.some((o) => o[1][0] === 'f')) b.homeAt = elapsed(s);
        b.undo.push(ops);
        if (b.undo.length > UNDO) b.undo.shift();
        moved(s, seat);
        return;
      }
      case 'finish': { // every column in order: the rest goes home
        if (!canFinish(b)) throw new Error('There Are Still Cards in the Way');
        for (let more = true; more;) {
          more = false;
          for (let c = 0; c < b.cells.length && !more; c++) if (b.cells[c] && fitsFound(b, b.cells[c])) { shift(b, 'c' + c, 'f' + b.cells[c][1], 1); more = true; }
          for (let c = 0; c < COLS && !more; c++) if (b.tab[c].length && fitsFound(b, top(b.tab[c]))) { shift(b, 't' + c, 'f' + top(b.tab[c])[1], 1); more = true; }
        }
        b.homeAt = elapsed(s);
        moved(s, seat);
        return;
      }
      case 'undo': {
        const ops = b.undo.pop();
        if (!ops) throw new Error('There Is Nothing to Take Back');
        for (let i = ops.length - 1; i >= 0; i--) shift(b, ops[i][1], ops[i][0], ops[i][2]);
        if (ops.some((o) => o[1][0] === 'f')) b.homeAt = elapsed(s);
        b.undos = (b.undos || 0) + 1;
        b.hint = null;
        return;
      }
      case 'hint': { // the next move of a way through, found by the computer (playing alone only)
        if (s.n > 1) throw new Error('There Are No Hints in a Race');
        b.hints = (b.hints || 0) + 1;
        // A way through is found once and kept with the board: asked again where nothing has moved,
        // or after the move it gave, the answer is the same way's next move, and nothing is searched.
        // (A search is real work, and on a server it is everybody's: see LIMITS.hint in server.js.)
        const sig = sigOf(b);
        let p = ways.get(b), at = p ? p.sigs.indexOf(sig) : -1;
        if (at < 0) {
          const moves = UNSOLVABLE.includes(s.number) ? null : solve(b, { budget: 10000, tries: 4, auto: s.opts.auto });
          p = { moves: moves || [], sigs: moves ? sigsOf(b, moves, s.opts.auto) : [sig] };
          ways.set(b, p);
          at = 0;
        }
        const m = p.moves[at];
        b.hint = m ? { from: m.from, to: m.to, count: m.count } : { none: true };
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

  // The computer's game: it works out a way through from where it stands (see solve) and plays it,
  // a move at a time; when every column is in order it finishes. Each computer player finds its own
  // way, so players dealt the same cards do not play alike. Where it finds no way through it plays
  // towards the most cards home it can see, and looks again from there; with nothing more to get
  // home, it gives up. (A seat it takes over from a person is worked out afresh from where that person left it.)
  const plans = new WeakMap(), ways = new WeakMap(); // each board's plan (a computer player's), and the way through last found for a hint
  const sigOf = (b) => b.tab.map((c) => c.join('')).join('|') + '/' + b.cells.map((c) => c || '-').join('') + '/' + homeCount(b);
  // The position before each of a way's moves, and after the last: it is followed only while the board is as expected.
  function sigsOf(b, moves, auto) {
    const sim = { tab: b.tab.map((c) => c.slice()), cells: b.cells.slice(), found: Object.fromEntries(SUITS.map((x) => [x, b.found[x].slice()])) };
    const sigs = [sigOf(b)];
    for (const m of moves) {
      const cards = lift(sim, m.from, m.count), ops = [];
      shift(sim, m.from, m.to === 'f' ? 'f' + cards[0][1] : m.to, cards.length);
      if (auto) autoHome(sim, ops);
      sigs.push(sigOf(sim));
    }
    return sigs;
  }
  function bot(s, seat, chance) {
    const b = s.boards[seat || 0];
    if (canFinish(b)) return { type: 'finish' };
    let p = plans.get(b);
    const sig = sigOf(b);
    // (A plan used up, as one towards more cards home is, is looked at again from where it ended.)
    if (!p || p.at >= p.moves.length || p.sigs[p.at] !== sig) {
      // No way through found: as far as it can see towards more cards home, then a fresh look. A
      // board no way through was found for is looked at less hard the next time (two goes, not
      // six), and the one deal known to have no way through is not searched for one at all: the
      // search that fails is the dearest there is, and it would be made again every few moves.
      const lost = !!p && p.lost, tries = UNSOLVABLE.includes(s.number) ? 0 : lost ? 2 : 6;
      const whole = tries ? solve(b, { budget: 15000, tries, auto: s.opts.auto, chance: chance || Math.random }) : null;
      const moves = whole || solveOnce(b, { budget: 15000, auto: s.opts.auto, chance: chance || Math.random, partial: true });
      if (!moves || !moves.length) return { type: 'giveUp' };
      p = { moves, sigs: sigsOf(b, moves, s.opts.auto), at: 0, lost: !whole };
      plans.set(b, p);
    }
    const m = p.moves[p.at];
    p.at++;
    return m ? Object.assign({}, m) : { type: 'giveUp' };
  }
  // About the pace of somebody playing steadily.
  function botDelay(s, seat) {
    const b = s.boards[seat];
    return b && canFinish(b) ? 700 : 1200 + Math.random() * 1400;
  }

  const say = (s, seat, move) => ({ move: 'Moved a Card', finish: 'Finished the Game', giveUp: 'Gave Up', undo: 'Took a Move Back', hint: 'Asked for a Hint' }[move.type]);

  // ---------- the day's deal ----------

  const today = () => C.dayFor();
  const DAILY_SINCE = '2026-12-08'; // the first Daily FreeCell
  function hash(text) {
    let x = 2166136261;
    for (let i = 0; i < text.length; i++) x = Math.imul(x ^ text.charCodeAt(i), 16777619);
    return x >>> 0;
  }
  // Shuffled from the date, a shuffle after another until the computer finds a way through (nearly
  // always the first). Worked out once for each day and kept (see dealsKept in cards.js).
  const dealt = C.dealsKept();
  function dailyDeck(day) {
    day = String(day);
    let deal = dealt.get(day);
    if (!deal) {
      let found = null, first = null;
      for (let k = 0; k < 20 && !found; k++) {
        const deck = C.shuffle(C.deck(), C.seeded(hash(`${C.dayKey(day)}/freecell/${k}`)));
        first = first || deck;
        if (solve(board(deck, 4), { budget: 15000, tries: 3 })) found = deck;
      }
      if (!found) C.unchecked('freecell', day); // no way through any of them: the first, as it is (the server's log says so)
      deal = dealt.set(day, found || first);
    }
    return deal.slice();
  }
  // Would dealing with these rules mean looking for a day's deal that is not kept yet? (The server asks.)
  function dealToFind(opts) {
    const o = normalise(opts);
    return o.daily && !dealt.has(C.dayFor(o.day, null, DAILY_SINCE));
  }

  // ---------- what a player sees ----------
  // All of their own cards; of anyone else, how far they have got (their layout would give the
  // deal away, which is the same for all).
  function view(s, seat) {
    const b = s.boards[seat] || null;
    const v = {
      game: 'freecell', phase: s.phase, deal: s.deal, number: s.number || null, n: s.n, t0: s.t0, ms: s.ms, day: s.day || null, past: !!s.past,
      opts: s.opts, winners: s.winners, log: s.log,
      race: s.boards.map((x) => ({ home: homeCount(x), moves: x.moves, out: x.out, ms: x.ms, at: x.homeAt || 0 })),
      tab: null,
    };
    if (!b) return v;
    // Counting down: the cards on show go face down, each in its place (see DOWN in engine/cards.js).
    const shown = s.phase === 'count' ? C.hide : (cards) => cards.slice();
    return Object.assign(v, {
      tab: b.tab.map(shown), cells: shown(b.cells),
      found: SUITS.map((x) => ({ suit: x, n: b.found[x].length, top: shown([top(b.found[x]) || null])[0] })),
      moves: b.moves, out: b.out, won: b.out === 'won', home: homeCount(b), doneMs: b.ms, hints: b.hints || 0, hint: b.hint || null,
      canUndo: s.phase === 'play' && !b.out && b.undo.length > 0, canFinish: s.phase === 'play' && canFinish(b),
      stuck: noMoves(s, b), cap: capacity(b, false),
    });
  }

  return {
    id: 'freecell', name: 'FreeCell', realtime: true, defaults, normalise, seats, shared, create, act, advance, next: () => {}, pending, view, bot, botDelay, say,
    canMove, targets, sendTo, tooMany, capacity, runLength, canFinish, homeCount, stuck, solve, msDeck, board, autoHome, rank, red, SUITS, DEALS, UNSOLVABLE,
    today, since: DAILY_SINCE, dailyDeck, dealToFind, searches: true, // (a hint here is a search: see LIMITS.hint in server.js)
  };
});
