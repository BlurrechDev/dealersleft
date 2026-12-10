// Spider: two packs, 104 cards, in ten columns: 54 dealt (six to each of the first four columns,
// five to the rest), only the last card of each face up, and 50 left in the stock. Cards are built
// down a rank at a time in any suit, but only a run in one suit moves together. A run of one suit
// from King down to Ace goes off the table by itself; all eight off and the game is won. Any card
// or run may fill an empty column. The stock deals a card face up onto every column at once,
// five times, but only while no column is empty (as Microsoft's Spider plays it); with fewer cards
// left on the columns than there are columns, it may deal regardless.
//
// Suits (a setting): One (eight runs of spades), Two (spades and hearts) or Four (the two packs as
// they are). Scoring (a setting, playing alone): by time, or by points as Windows Spider scores
// them: 500 to start, a point off for every move and deal, 100 for each run off; taking a move back
// does not give its point back.
//
// One player plays alone. Two to four race on the same deal: the first to get all eight runs off
// wins; if nobody does, the most runs off (level, whoever got there first). The Daily Spider is
// one deal a day, the same for everyone, played alone against the clock, one suit, and one the
// computer has got out, so it can always be solved.
//
// No More Moves (a setting, on unless turned off): once the stock is used up and nothing that can
// be done on the columns would ever turn a card over or take a run off, the player is told.
//
// Hint (playing alone): the computer's next move, from what the player can see. A daily deal
// played with a hint stays off the day's board.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).spider = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const defaults = { players: 1, suits: 1, scoring: 'time', stuck: true, daily: false };
  const ORDER = 'A23456789TJQK'; // Ace low
  const COLS = 10, RUNS = 8, UNDO = 1000, MAX_PLAYERS = 4;
  const POINTS = { start: 500, move: -1, run: 100 };

  function normalise(opts) {
    const o = Object.assign({}, defaults, opts);
    o.players = Math.max(1, Math.min(MAX_PLAYERS, Math.round(Number(o.players)) || 1));
    o.suits = [1, 2, 4].includes(Number(o.suits)) ? Number(o.suits) : 1;
    o.scoring = o.scoring === 'points' ? 'points' : 'time';
    o.stuck = o.stuck !== false;
    o.daily = o.daily === true;
    if (o.daily) { o.players = 1; o.suits = DAILY_SUITS; o.stuck = true; }
    if (o.daily || o.players > 1) o.scoring = 'time';
    if (!(o.daily && typeof o.day === 'string')) delete o.day;
    if (!(o.daily && o.past === true)) delete o.past;
    return o;
  }
  const seats = (opts) => normalise(opts).players;
  const shared = (opts) => (normalise(opts).daily ? opts : Object.assign({}, opts, { players: Math.max(2, normalise(opts).players) }));

  const rank = (card) => ORDER.indexOf(card[0]);
  const top = (pile) => pile[pile.length - 1];

  // The 104 cards for the number of suits: eight of each card in one suit, four in two, two in four.
  function deck(suits) {
    const pick = suits === 1 ? ['S'] : suits === 2 ? ['S', 'H'] : ['S', 'H', 'D', 'C'];
    const d = [];
    for (let k = 0; k < RUNS / pick.length; k++) for (const x of pick) for (const r of ORDER) d.push(r + x);
    return d;
  }

  // One player's cards. tab: ten columns of face-down and face-up cards, bottom first. stock: what
  // is left to deal (the last card is dealt first). off: the suit of each run taken off, in order.
  // points: Windows-style points (scored only where the table chooses).
  function board(cards) {
    cards = cards.slice();
    const b = { tab: Array.from({ length: COLS }, () => ({ down: [], up: [] })), stock: [], off: [], moves: 0, undo: [], out: null, ms: null, homeAt: 0, points: POINTS.start };
    for (let row = 0; row < 6; row++) for (let c = 0; c < COLS; c++) if (row < (c < 4 ? 6 : 5)) b.tab[c].down.push(cards.shift());
    for (const col of b.tab) col.up.push(col.down.pop());
    b.stock = cards;
    return b;
  }

  function create(opts, names, rng) {
    opts = normalise(opts);
    const n = opts.players, day = opts.daily ? C.dayFor(opts.day, null, DAILY_SINCE) : null;
    const cards = day ? dailyDeck(day) : C.shuffle(deck(opts.suits), rng || Math.random);
    return {
      game: 'spider', opts, names: names.slice(0, n), n,
      boards: Array.from({ length: n }, () => board(cards)),
      t0: n > 1 && !day ? Date.now() : null, ms: null, day, past: !!day && (opts.past === true || C.pastDay(day)),
      deal: Math.floor(Math.random() * 1e9), phase: day ? 'count' : 'play', winners: null, auto: day ? C.COUNT_MS : 0, log: [], // a daily counts down first
    };
  }

  const pending = (s) => (s.phase === 'play' ? s.boards.map((b, i) => (b.out ? -1 : i)).filter((i) => i >= 0) : []);

  // ---------- the rules ----------

  const follows = (under, card) => rank(under) === rank(card) + 1; // any suit
  const suited = (under, card) => follows(under, card) && under[1] === card[1];
  const colOf = (b, name) => (/^t\d$/.test(String(name)) ? b.tab[Number(name[1])] : null);
  // How many cards from the top of a column are a run in one suit (the most that move together).
  function runLength(col) {
    let k = col.up.length ? 1 : 0;
    while (k < col.up.length && suited(col.up[col.up.length - k - 1], col.up[col.up.length - k])) k++;
    return k;
  }
  function lift(b, from, count) {
    const col = colOf(b, from);
    if (!col) throw new Error('No Such Pile');
    count = Number(count) || 1;
    if (!Number.isInteger(count) || count < 1 || count > col.up.length) throw new Error('Those Cards Cannot Be Moved');
    if (count > runLength(col)) throw new Error('Only a Run in One Suit Moves Together');
    return col.up.slice(-count);
  }
  function canMove(b, from, to, count) {
    let cards;
    try { cards = lift(b, from, count); } catch (e) { return false; }
    const col = colOf(b, to);
    if (!col || to === from) return false;
    return !col.up.length ? !col.down.length : follows(top(col.up), cards[0]);
  }
  // Everywhere the cards could go: onto the same suit first, then any suit, then an empty column.
  function targets(b, from, count) {
    const same = [], other = [], empty = [];
    let head;
    try { head = lift(b, from, count)[0]; } catch (e) { return []; }
    for (let c = 0; c < COLS; c++) {
      const to = 't' + c, col = b.tab[c];
      if (!canMove(b, from, to, count)) continue;
      (!col.up.length ? empty : top(col.up)[1] === head[1] ? same : other).push(to);
    }
    return same.concat(other, empty);
  }
  // Where a tap sends cards: onto the one card of the same suit that takes them, else the one of
  // another suit, else an empty column. Several as good: every place lights up for a choice.
  function sendTo(b, from, count) {
    const t = targets(b, from, count);
    if (t.length <= 1) return t;
    const head = lift(b, from, count)[0], kind = (to) => { const col = colOf(b, to); return !col.up.length ? 2 : top(col.up)[1] === head[1] ? 0 : 1; };
    const best = t.filter((to) => kind(to) === kind(t[0]));
    return best.length === 1 ? best : t;
  }
  const tableCount = (b) => b.tab.reduce((t, col) => t + col.down.length + col.up.length, 0);
  // The stock deals only while no column is empty (or with too few cards on the columns to fill them all).
  const canDeal = (b) => b.stock.length > 0 && (b.tab.every((col) => col.up.length) || tableCount(b) < COLS);
  const runsOff = (b) => b.off.length;

  // A whole run, King to Ace in one suit, on top of a column goes off; a face-down card left on top
  // is turned over. What happened goes on the list (to be taken back with the move).
  function tidy(b, c, ops) {
    const col = b.tab[c], n = col.up.length;
    if (n >= 13 && runLength(col) >= 13 && col.up[n - 13][0] === 'K') {
      const suit = col.up[n - 1][1];
      col.up.splice(-13, 13);
      b.off.push(suit);
      ops.push(['run', c, suit]);
    }
    if (!col.up.length && col.down.length) { col.up.push(col.down.pop()); ops.push(['flip', c]); }
  }

  // ---------- no more moves ----------
  // Positions packed small: a column is [face-down count, face-up cards as a string].
  const pack = (b) => b.tab.map((col) => [col.down.length, col.up.map((c) => c[0] + c[1]).join('')]);
  const keyOf = (st) => st.map((c) => c[0] + ':' + c[1]).join('|');
  const rOf = (u, i) => ORDER.indexOf(u[i * 2]);
  const sOf = (u, i) => u[i * 2 + 1];
  const stRun = (u) => { const n = u.length / 2; let k = n ? 1 : 0; while (k < n && rOf(u, n - k - 1) === rOf(u, n - k) + 1 && sOf(u, n - k - 1) === sOf(u, n - k)) k++; return k; };
  // Every move on the columns, as [from, to, count]; `order` mixes them for the computer.
  function stMoves(st) {
    const out = [], empty = st.findIndex((c) => !c[0] && !c[1]);
    st.forEach(([down, u], i) => {
      const n = u.length / 2, run = stRun(u);
      for (let k = 1; k <= run; k++) {
        const head = rOf(u, n - k);
        st.forEach(([, v], d) => { if (d !== i && v && rOf(v, v.length / 2 - 1) === head + 1) out.push([i, d, k]); });
        if (empty >= 0 && (k < n || down)) out.push([i, empty, k]);
      }
    });
    return out;
  }
  // The position after a move, and whether it turned a card over or took a run off.
  function stApply(st, [i, d, k]) {
    const y = st.slice();
    const [down, u] = y[i], cards = u.slice(u.length - 2 * k);
    let gain = false;
    y[i] = [down, u.slice(0, u.length - 2 * k)];
    if (!y[i][1] && down) { y[i] = [down - 1, '??']; gain = true; } // a card turned over: unknown, and progress
    let v = y[d][1] + cards;
    if (v.length >= 26 && stRun(v) >= 13 && v[v.length - 26] === 'K') { v = v.slice(0, -26); gain = true; }
    y[d] = [y[d][0], v];
    return { y, gain };
  }
  // Is there anything left that would ever turn a card over or take a run off? With cards still to
  // deal there always is. Otherwise the positions the columns can reach are looked through, up to a
  // few thousand, for one; too many counts as a way on. Worked out once for each position.
  const LOOK = 2500, looked = new WeakMap();
  function stuck(b) {
    if (b.out || b.stock.length) return false;
    const st = pack(b), sig = keyOf(st), was = looked.get(b);
    if (was && was.sig === sig) return was.stuck;
    let res = true;
    const seen = new Set([sig]), todo = [st];
    search: for (let n = 0; todo.length; n++) {
      if (n >= LOOK) { res = false; break; }
      const x = todo.pop();
      for (const m of stMoves(x)) {
        const { y, gain } = stApply(x, m);
        if (gain) { res = false; break search; }
        const k = keyOf(y);
        if (!seen.has(k)) { seen.add(k); todo.push(y); }
      }
    }
    looked.set(b, { sig, stuck: res });
    return res;
  }
  const noMoves = (s, b) => !!s.opts.stuck && s.phase === 'play' && !b.out && stuck(b);

  // ---------- playing ----------

  const elapsed = (s) => (s.t0 == null ? 0 : Date.now() - s.t0);
  const score = (s, b) => (s.opts.scoring === 'points' ? { kind: 'points', total: b.points } : null);

  function finish(s, winners) {
    s.winners = winners;
    s.ms = elapsed(s);
    s.phase = 'gameOver';
    for (const b of s.boards) { b.undo = []; b.hint = null; }
  }
  const runsText = (n) => `${n} of 8 Runs`;
  function settle(s) {
    if (s.phase !== 'play') return;
    const solved = s.boards.findIndex((b) => b.out === 'won');
    if (solved >= 0) {
      if (s.n > 1) s.log.push(`${s.names[solved]} Won the Race`);
      return finish(s, [solved]);
    }
    const live = pending(s);
    if (s.n === 1) { if (!live.length) finish(s, []); return; }
    const stopped = s.boards.filter((b) => b.out).map(runsOff);
    const best = stopped.length ? Math.max(...stopped) : -1;
    if (!live.length) {
      const level = best > 0 ? s.boards.map((b, i) => (runsOff(b) === best ? i : -1)).filter((i) => i >= 0) : [];
      const first = Math.min(...level.map((i) => s.boards[i].homeAt || 0));
      const winners = level.filter((i) => (s.boards[i].homeAt || 0) === first);
      s.log.push(winners.length ? `${winners.map((i) => s.names[i]).join(' and ')} Won the Race With ${runsText(best)} Off` : 'Nobody Got a Run Off');
      return finish(s, winners);
    }
    if (live.length === 1 && runsOff(s.boards[live[0]]) > best) {
      s.log.push(`${s.names[live[0]]} Won the Race With ${runsText(runsOff(s.boards[live[0]]))} Off`);
      finish(s, [live[0]]);
    }
  }

  function moved(s, seat, ops) {
    const b = s.boards[seat];
    b.moves++;
    b.hint = null;
    if (s.t0 == null) s.t0 = Date.now();
    const runs = ops.filter((o) => o[0] === 'run').length;
    if (runs) b.homeAt = elapsed(s);
    b.undo.push({ ops, points: b.points });
    if (b.undo.length > UNDO) b.undo.shift();
    b.points += POINTS.move + runs * POINTS.run;
    if (runsOff(b) === RUNS) {
      b.out = 'won';
      b.ms = elapsed(s);
      b.undo = [];
      s.log.push(s.n > 1 ? `${s.names[seat]} Got All Eight Runs Off in ${b.moves} Moves` : `Solved in ${b.moves} Moves`);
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
        if (!canMove(b, from, to, cards.length)) throw new Error('That Card Cannot Go There');
        colOf(b, from).up.splice(-cards.length, cards.length);
        colOf(b, to).up.push(...cards);
        const ops = [['m', from, to, cards.length]];
        tidy(b, Number(to[1]), ops);
        tidy(b, Number(from[1]), ops);
        moved(s, seat, ops);
        return;
      }
      case 'deal': {
        if (!b.stock.length) throw new Error('There Are No Cards Left to Deal');
        if (!canDeal(b)) throw new Error('Fill Every Empty Column Before Dealing');
        const ops = [['d']];
        for (const col of b.tab) col.up.push(b.stock.pop());
        for (let c = 0; c < COLS; c++) tidy(b, c, ops);
        moved(s, seat, ops);
        return;
      }
      case 'undo': {
        const e = b.undo.pop();
        if (!e) throw new Error('There Is Nothing to Take Back');
        for (let i = e.ops.length - 1; i >= 0; i--) {
          const o = e.ops[i];
          if (o[0] === 'flip') { const col = b.tab[o[1]]; col.down.push(col.up.pop()); }
          else if (o[0] === 'run') { b.off.pop(); b.tab[o[1]].up.push(...ORDER.split('').reverse().map((r) => r + o[2])); }
          else if (o[0] === 'd') { for (let c = COLS - 1; c >= 0; c--) b.stock.push(b.tab[c].up.pop()); }
          else { const cards = colOf(b, o[2]).up.splice(-o[3], o[3]); colOf(b, o[1]).up.push(...cards); }
        }
        if (e.ops.some((o) => o[0] === 'run')) b.homeAt = elapsed(s);
        b.points = e.points + POINTS.move; // the move is taken back, its point is not
        b.undos = (b.undos || 0) + 1;
        b.hint = null;
        return;
      }
      case 'hint': { // the computer's next move, from what the player can see (playing alone only)
        if (s.n > 1) throw new Error('There Are No Hints in a Race');
        b.hints = (b.hints || 0) + 1;
        const m = bot(s, seat);
        b.hint = m.type === 'move' ? { from: m.from, to: m.to, count: m.count } : m.type === 'deal' && canDeal(b) ? { deal: true } : { none: true };
        return;
      }
      case 'giveUp':
        b.out = 'gaveUp';
        b.ms = elapsed(s);
        b.undo = [];
        b.hint = null;
        s.log.push(s.n > 1 ? `${s.names[seat]} Gave Up With ${runsText(runsOff(b))} Off` : `Given Up With ${runsText(runsOff(b))} Off`);
        settle(s);
        return;
      default: throw new Error('Unknown Move');
    }
  }

  // ---------- the computer ----------
  // It looks through the positions the columns can reach, a thousand or so, breadth first, and
  // heads for the one that looks best: runs off count most, then cards turned over, empty columns,
  // and cards on the next rank up, in suit far more than out of it. A card turned over is as far as
  // it looks down that line, as it cannot know the card. When nothing looks better than where it
  // stands it deals (filling an empty column first, as well as it can), and with nothing left to
  // deal it gives up. Where moves look as good it does not always choose the same one. It gets
  // about four deals in five out with one suit, and few with two or four: it does not plan far
  // enough ahead to sort two suits apart.
  function worth(st, flips, runs) {
    let v = runs * 1000 + flips * 70;
    for (const [down, u] of st) {
      if (!u && !down) { v += 45; continue; }
      for (let i = 1; i < u.length / 2; i++) {
        if (u[2 * i] === '?' || u[2 * i - 2] === '?') continue;
        if (rOf(u, i - 1) === rOf(u, i) + 1) v += sOf(u, i - 1) === sOf(u, i) ? 10 : 3;
      }
    }
    return v;
  }
  // The way to the best position is kept and followed while the cards are as it expects; it ends
  // better than it began (or with a card turned over), so going round in circles is impossible.
  const SEARCH = 1000, STEP = 2, plans = new WeakMap();
  function bot(s, seat, chance) {
    const b = s.boards[seat || 0], rnd = chance || Math.random;
    const st = pack(b), sig = keyOf(st) + '/' + b.stock.length;
    let p = plans.get(b);
    const at = p ? p.sigs.indexOf(sig, p.at) : -1;
    if (at < 0) { p = plan(b, st, rnd); p.sigs[0] = sig; plans.set(b, p); } else p.at = at;
    return Object.assign({}, p.moves[p.at]);
  }
  function plan(b, st, rnd) {
    const mix = (list) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
    const toMove = ([i, d, k]) => ({ type: 'move', from: 't' + i, to: 't' + d, count: k });
    const seen = new Set([keyOf(st)]), nodes = [{ st, parent: -1, flips: 0, runs: 0 }];
    let best = 0, bestWorth = worth(st, 0, 0), layer = [0];
    for (let n = 0; layer.length && n < SEARCH;) {
      const next = [];
      for (const at of layer) {
        const x = nodes[at];
        if (at && x.flips > nodes[x.parent].flips) continue; // a card turned over: unknown, so no further down this line
        for (const m of mix(stMoves(x.st))) {
          if (n >= SEARCH) break;
          const { y } = stApply(x.st, m);
          const k = keyOf(y);
          if (seen.has(k)) continue;
          seen.add(k); n++;
          const f = x.flips + (y[m[0]][1] === '??' ? 1 : 0), r = x.runs + ((x.st[m[1]][1].length + 2 * m[2]) - y[m[1]][1].length) / 26;
          nodes.push({ st: y, parent: at, m, flips: f, runs: r, depth: (x.depth || 0) + 1 });
          const w = worth(y, f, r) - STEP * ((x.depth || 0) + 1); // a longer way has to be worth more
          if (w > bestWorth) { bestWorth = w; best = nodes.length - 1; }
          next.push(nodes.length - 1);
        }
      }
      layer = next;
    }
    if (best) {
      const moves = [], sigs = [];
      for (let i = best; i > 0; i = nodes[i].parent) { moves.unshift(toMove(nodes[i].m)); sigs.unshift(keyOf(nodes[nodes[i].parent].st)); }
      return { moves, sigs: sigs.map((x) => x + '/' + b.stock.length), at: 0 };
    }
    if (!b.stock.length) return { moves: [{ type: 'giveUp' }], sigs: [null], at: 0 };
    // Deal: first every empty column filled, each as well as it can be, then the deal, all as one
    // plan (an empty column filled is worth less, and must not be emptied again before the deal).
    const moves = [], sigs = [];
    let x = st;
    for (let guard = 0; guard < COLS && !canDeal(b) && x.some((c) => !c[0] && !c[1]); guard++) {
      const fill = stMoves(x).filter(([i, d, k]) => !x[d][0] && !x[d][1] && (k < x[i][1].length / 2 || x[i][0]))
        .map((m) => ({ m, w: worth(stApply(x, m).y, 0, 0) })).sort((p, q) => q.w - p.w)[0];
      if (!fill) break;
      sigs.push(keyOf(x) + '/' + b.stock.length); moves.push(toMove(fill.m));
      x = stApply(x, fill.m).y;
    }
    sigs.push(keyOf(x) + '/' + b.stock.length); moves.push({ type: 'deal' });
    return { moves, sigs, at: 0 };
  }
  function botDelay(s, seat) {
    let type = 'move';
    try { type = bot(s, seat).type; } catch (e) { /* the pace of a move */ }
    return type === 'deal' ? 900 + Math.random() * 600 : 1300 + Math.random() * 1500;
  }

  const say = (s, seat, move) => ({ move: 'Moved a Card', deal: 'Dealt a Row', giveUp: 'Gave Up', undo: 'Took a Move Back', hint: 'Asked for a Hint' }[move.type]);

  // ---------- the day's deal ----------
  const today = () => C.dayFor();
  const DAILY_SINCE = '2026-12-08', DAILY_SUITS = 1;
  function hash(text) {
    let x = 2166136261;
    for (let i = 0; i < text.length; i++) x = Math.imul(x ^ text.charCodeAt(i), 16777619);
    return x >>> 0;
  }
  // Shuffles made from the date, one after another, until the computer gets one out (a few goes
  // at each, its choices made from the date too). Worked out once for each day and kept (see
  // dealsKept in cards.js).
  const DAILY_DEALS = 60, DAILY_GOES = 3, dealt = C.dealsKept();
  function comesOut(cards, chance) {
    const s = { game: 'spider', opts: normalise({ suits: DAILY_SUITS }), names: [''], n: 1, boards: [board(cards)], t0: null, ms: null, day: null, deal: 0, phase: 'play', winners: null, auto: 0, log: [] };
    for (let guard = 0; guard < 3000 && s.phase === 'play'; guard++) act(s, 0, bot(s, 0, chance));
    return s.boards[0].out === 'won';
  }
  function dailyDeck(day) {
    day = String(day);
    let deal = dealt.get(day);
    if (!deal) {
      let found = null, first = null;
      for (let k = 0; k < DAILY_DEALS && !found; k++) {
        const cards = C.shuffle(deck(DAILY_SUITS), C.seeded(hash(`${C.dayKey(day)}/spider/${k}`)));
        first = first || cards;
        for (let go = 0; go < DAILY_GOES && !found; go++) if (comesOut(cards, C.seeded(hash(`${day}/${k}/${go}`)))) found = cards;
      }
      if (!found) C.unchecked('spider', day); // none came out: the first, as it is (the server's log says so)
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
  function view(s, seat) {
    const b = s.boards[seat] || null;
    const v = {
      game: 'spider', phase: s.phase, deal: s.deal, n: s.n, suits: s.opts.suits, t0: s.t0, ms: s.ms, day: s.day || null, past: !!s.past,
      opts: s.opts, winners: s.winners, log: s.log,
      race: s.boards.map((x) => ({ home: runsOff(x), moves: x.moves, out: x.out, ms: x.ms, at: x.homeAt || 0 })),
      tab: null,
    };
    if (!b) return v;
    // Counting down: the cards on show go face down, each in its place (see DOWN in engine/cards.js).
    const shown = s.phase === 'count' ? C.hide : (cards) => cards.slice();
    return Object.assign(v, {
      tab: b.tab.map((col) => ({ down: col.down.length, up: shown(col.up) })),
      stock: b.stock.length, deals: Math.ceil(b.stock.length / COLS), off: b.off.slice(),
      moves: b.moves, out: b.out, won: b.out === 'won', home: runsOff(b), doneMs: b.ms,
      canUndo: s.phase === 'play' && !b.out && b.undo.length > 0, canDeal: s.phase === 'play' && !b.out && canDeal(b),
      stuck: noMoves(s, b), score: score(s, b), hints: b.hints || 0, hint: b.hint || null,
    });
  }

  return {
    id: 'spider', name: 'Spider', realtime: true, defaults, normalise, seats, shared, create, act, advance, next: () => {}, pending, view, bot, botDelay, say,
    canMove, targets, sendTo, runLength, canDeal, runsOff, stuck, score, deck, board, rank, POINTS,
    today, since: DAILY_SINCE, dailyDeck, dealToFind,
  };
});
