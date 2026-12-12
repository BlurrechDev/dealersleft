// Drawing the table: cards, seats, and the per-game felt and controls.
(function () {
  'use strict';
  const CT = window.CT, C = CT.cards, bridge = CT.bridge;
  // U+FE0E keeps the suit marks as text glyphs instead of emoji on phones.
  const SYM = { C: '♣︎', D: '♦︎', H: '♥︎', S: '♠︎', N: 'NT' };
  const isTouch = () => !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const sizes = { cw: 80, narrow: false };

  // ---------- small helpers ----------

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const k in props || {}) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') for (const p in v) { if (p.startsWith('--')) el.style.setProperty(p, v[p]); else el.style[p] = v[p]; }
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k in el) el[k] = v;
      else el.setAttribute(k, v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }

  const fmt = (n) => Number(n).toLocaleString('en-GB');
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const cap = (word) => word.charAt(0).toUpperCase() + word.slice(1);
  // A number with a true minus sign: −10, not -10. (signed, below, gives it its sign either way.)
  const minus = (n) => (n < 0 ? '−' + -n : String(n));
  // A score with its word, and chips with theirs: "12 Pts", "1 Pt", "−1 Pt", "−51 Pts"; "1,200 Chips", "1 Chip".
  // (Every score is written through these: Rummy's wrote a hyphen for a minus, and a score of one was "1 Pts".)
  const pts = (n) => `${minus(n)} ${Math.abs(n) === 1 ? 'Pt' : 'Pts'}`;
  const chipsText = (n) => `${fmt(n)} ${n === 1 ? 'Chip' : 'Chips'}`;
  const ordinal = (n) =>n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');

  // A player who has not given a name plays as "You": the verbs after it are put right (engine/cards.js).
  const youLine = C.youLine;
  // A log line, put right for a player named "You" when there is one at the table.
  const logLine = (T, text) => (T.v.seats && T.v.seats.some((x) => x && x.name === 'You') ? youLine(text) : text);

  // Text with suit marks coloured, e.g. log lines and option labels.
  function rich(text) {
    const frag = document.createDocumentFragment();
    for (const part of String(text).split(/([♠♥♦♣])/)) {
      if (!part) continue;
      const st = { '♠': 'S', '♥': 'H', '♦': 'D', '♣': 'C' }[part];
      frag.append(st ? h('span', { class: 's' + st }, SYM[st]) : part);
    }
    return frag;
  }

  function measure() {
    const w = window.innerWidth, ht = window.innerHeight;
    sizes.cw = Math.round(Math.max(46, Math.min(92, w * 0.15, ht * 0.15)));
    sizes.narrow = w < 640;
    // A phone on its side, or a window as short and wide: Solitaire, FreeCell and Spider put their
    // buttons in the bar and keep one line for a dock (see renderTable), the cards having the rest.
    sizes.low = ht <= 500 && w > ht;
    // What a phone keeps clear at the foot of the screen (its home bar), which the dock stands above.
    sizes.foot = 0; sizes.edgeL = 0; sizes.edgeR = 0; // (and at its left and right edges when it is on its side: its camera, its corners)
    if (document.body && window.getComputedStyle) {
      const probe = h('div', { style: { position: 'fixed', visibility: 'hidden', paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' } });
      document.body.append(probe);
      const cs = window.getComputedStyle(probe);
      sizes.foot = parseFloat(cs.paddingBottom) || 0;
      sizes.edgeL = parseFloat(cs.paddingLeft) || 0; sizes.edgeR = parseFloat(cs.paddingRight) || 0;
      probe.remove();
    }
    sizes.w = w; sizes.h = ht;
    const st = document.documentElement.style;
    st.setProperty('--cw', sizes.cw + 'px');
    st.setProperty('--tw', Math.round(sizes.cw * 0.86) + 'px');
    st.setProperty('--mw', Math.round(Math.max(28, sizes.cw * 0.52)) + 'px');
    // (As measured: a table laid out sideways is drawn from sizes of its own, and these are put back once it is drawn.)
    sizes.side = false; sizes.hw = w; sizes.fh = 0;
    screenSizes = { w, h: ht, cw: sizes.cw, narrow: sizes.narrow, hw: w, fh: 0, side: false };
  }

  // A phone on its side, or a window as short and wide, at a game played round a table. The hand
  // and the buttons, laid under the felt, take as much height there as on a tall screen, and the
  // felt is left with between nothing and 130 pixels. So the table is laid out sideways: the dock
  // is a column down the right-hand side, the felt has the full height beside it, and each is drawn
  // as a phone's is: the felt as on a phone as wide as the felt, the hand as on a phone as wide as
  // the column (sizes.w and sizes.hw). A game with no such layout, or a screen too small for it,
  // says so over the table and asks for the phone to be turned (see renderTable). Solitaire,
  // FreeCell, Spider, Pyramid and TriPeaks have a low layout of their own (js/patience.js).
  // (52 Pickup is laid out sideways with the rest: left the width of the screen, its felt was 195
  // pixels tall over the room kept for the cards picked up, and 143 for the result at the end.)
  // For each game laid out sideways: the least height of screen (inside what a phone keeps clear at
  // its foot) at which everything on its table has been seen to fit, under a finger and with a
  // mouse (whose buttons are shorter, but the sizes tried were not the same), and the most players.
  // Poker's slider and rows of amounts fill the column of a screen 375 tall. Poker with seven or
  // eight has three seats down each side, and three hands shown at the end, each named, are taller
  // than a felt this short. Rummy and Kalooki with five or more have seats low down each side,
  // where the melds would want the width. The games that ask to be turned, and what stood in the
  // way of each: Bridge (a declarer's dummy at the top, four cards to a suit, reaches the seat
  // beside it and the trick), Seven-Card Stud (from fifth street a seat's cards reach the pot),
  // Rummy 500 and Contract Rummy (under the spread of discards, or with two melds a player, the
  // melds are left a strip less than one meld tall), Tripoley (its betting is 25 pixels taller
  // than the column) and Shed (whose seats and words lie over one another on a felt this small,
  // upright as well). Pontoon is one of Blackjack's ways of playing: see tableShape.
  const SIDEWAYS = { poker: [375, 390, 6], hearts: [375, 390, 8], rummy: [375, 390, 4], kalooki: [375, 390, 4], gin: [375, 390, 2], blackjack: [375, 390, 8], pickup: [375, 390, 8] };
  const SIDE_LEAST = 640; // and the least width: a felt and a column each as wide as the smallest phone
  const OWN_LOW = ['solitaire', 'freecell', 'spider', 'pyramid', 'tripeaks'];
  let screenSizes = null; // what measure found, kept while a sideways table has sizes of its own
  const sideBar = () => (isTouch() ? 47 : 39); // the bar at the top, with the line under it
  // How wide the column is: 44% of the screen, and never under a phone's width. On a short window
  // wider than some 1,140 the felt would no longer be a phone's (SIDE_FELT, the width below which a
  // table is drawn as a phone's is): it is kept just under that, and the column has the rest. (Every
  // table used to ask for such a window to be made taller, the ones with a sideways layout as well.)
  const SIDE_FELT = 640;
  const sideDock = (w) => Math.round(Math.max(320, w * 0.44, w - (SIDE_FELT - 1)));
  // 'side' for a table to be laid out sideways, 'turn' for one that asks to be turned, null on any other screen.
  function tableShape(game, n, opts) {
    const s = screenSizes;
    if (!s || !(s.h <= 500 && s.w > s.h) || OWN_LOW.includes(game)) return null;
    // (Pontoon, and Blackjack with a five-card hand that wins: the words under such a hand, Five-Card Trick, reach the dealer's cards.)
    const long = game === 'blackjack' && !!opts && (opts.style === 'pontoon' || !!opts.charlie);
    const need = long ? null : SIDEWAYS[game], w = s.w - (sizes.edgeL || 0) - (sizes.edgeR || 0), ht = s.h - (sizes.foot || 0);
    return need && w >= SIDE_LEAST && ht >= need[isTouch() ? 0 : 1] && n <= need[2] ? 'side' : 'turn';
  }
  // The sizes a sideways table is drawn from, or the screen's own again.
  function sideSizes(on) {
    const s = screenSizes;
    if (!s) return;
    if (!on) { Object.assign(sizes, s); return; }
    const w = s.w - (sizes.edgeL || 0) - (sizes.edgeR || 0), dock = sideDock(w), fw = w - dock, fh = s.h - sideBar() - (sizes.foot || 0);
    const cw = Math.round(Math.max(46, Math.min(92, dock * 0.15, fw * 0.15)));
    // (h: Shed reckons its felt as the screen's height less the bar, 44, and the hand under it, 1.4 cards and 145. Here the felt's own height comes back out of that sum.)
    Object.assign(sizes, { side: true, w: fw, hw: dock, fh, cw, narrow: fw < 640, h: Math.round(fh + 44 + cw * 1.4 + 145) });
  }

  const JOKER = 'XX'; // Kalooki's wild card
  const DOWN = '--'; // a face-down card in a patience game's view (as DOWN in engine/cards.js), drawn as a back
  // A face-up card is a picture to a screen reader, named ("Queen of Spades"), wherever it lies: played
  // to a trick, on a meld, in the pot. One that can be pressed is made a button by pressable, below.
  function cardEl(card, cls) {
    if (!card || card === DOWN) return h('div', { class: 'card back ' + (cls || '') });
    if (card === JOKER) return h('div', { class: 'card joker ' + (cls || ''), 'data-card': card, role: 'img', 'aria-label': 'Joker' }, h('span', { class: 'idx' }, h('b', null, '\u2605')), h('span', { class: 'jname' }, 'Joker'), h('span', { class: 'pip' }, '\u2605'));
    const red = card[1] === 'H' || card[1] === 'D';
    return h('div', { class: `card ${red ? 'red' : 'black'} ${cls || ''}`, 'data-card': card, role: 'img', 'aria-label': cardName(card) },
      h('span', { class: 'idx' }, h('b', null, card[0] === 'T' ? '10' : card[0]), h('i', null, SYM[card[1]])),
      h('span', { class: 'pip' }, SYM[card[1]]));
  }
  const cardText = (card) => h('span', { class: 'ctext s' + card[1] }, (card[0] === 'T' ? '10' : card[0]) + SYM[card[1]]);
  const bidText = (level, strain) => h('span', { class: 'ctext s' + strain }, level + SYM[strain]);

  // A card (or a place on the table) that does something when pressed is a button to the keyboard
  // too: Tab reaches it, Enter or Space presses it, a screen reader names it ("Queen of Spades"),
  // and the arrow keys step to the next or previous one in the same row (a hand, the table), Home
  // and End to its first and last. A card that cannot be pressed just now (not your turn) can still
  // be reached and read.
  const RANK_NAME = { A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack', T: '10' };
  const SUIT_NAME = { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' };
  const cardName = (c) => (!c || c === DOWN ? 'Face-Down Card' : c === JOKER ? 'Joker' : `${RANK_NAME[c[0]] || c[0]} of ${SUIT_NAME[c[1]]}`);
  // A bid, a call and a strain as they are said: "1 Club", "3 No Trumps"; "Pass", "Double"; and a
  // call as it is made, after the player's name: "Bids 1 Club", "Passes" ("Bid", "Pass" after You).
  const STRAIN_NAME = Object.assign({ N: 'No Trumps' }, SUIT_NAME);
  const bidName = (level, strain) => `${level} ${Number(level) === 1 ? STRAIN_NAME[strain].slice(0, -1) : STRAIN_NAME[strain]}`;
  const callName = (c) => ({ P: 'Pass', X: 'Double', XX: 'Redouble' }[c] || bidName(c[0], c[1]));
  const callSaid = (c, you) => (c === 'P' ? (you ? 'Pass' : 'Passes') : c === 'X' || c === 'XX' ? callName(c) + (you ? '' : 's') : `${you ? 'Bid' : 'Bids'} ${bidName(c[0], c[1])}`);
  function pressable(el, label, press, opts) {
    opts = opts || {};
    el.setAttribute('role', 'button'); el.tabIndex = 0; el.dataset.press = '';
    el.setAttribute('aria-label', label);
    if (opts.pressed != null) el.setAttribute('aria-pressed', opts.pressed ? 'true' : 'false');
    if (!press) el.setAttribute('aria-disabled', 'true');
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault(); e.stopPropagation();
        if (press && !e.repeat) press();
        return;
      }
      const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key], end = e.key === 'Home' || e.key === 'End';
      if ((!step && !end) || e.ctrlKey || e.metaKey || e.altKey) return;
      // (The card the key was pressed on, which is not always el: a redraw keeps the focused card
      // on the page and gives it this drawing's listeners. See keepFocus in app.js.)
      const me = e.currentTarget, row = me.closest('[data-keys]') || me.parentElement, all = Array.from(row.querySelectorAll('[data-press]'));
      const next = me.closest('.scols, .stop') ? columnKey(me, e.key) : end ? all[e.key === 'Home' ? 0 : all.length - 1] : all[all.indexOf(me) + step];
      e.preventDefault();
      if (next && next !== me) { me.tabIndex = -1; next.tabIndex = 0; next.focus(); }
    });
    return el;
  }
  // A patience board laid out in columns under a top row (Solitaire, FreeCell, Spider) is one stop
  // for Tab with as many as 60 cards in it, so its arrow keys go the way they point: Up and Down
  // along a column, Left and Right to the column beside it, on the card nearest across, Home and End
  // to the column's first and last card. Up from the head of a column is the place in the top row
  // nearest above it, and Down from there the head of the column nearest below; along the top row,
  // Left and Right step and Home and End go to its ends.
  function columnKey(me, key) {
    const press = (box) => Array.from(box.querySelectorAll('[data-press]')), mid = (x) => { const r = x.getBoundingClientRect(); return (r.left + r.right) / 2; };
    const nearest = (list, far) => list.reduce((best, x) => (!best || far(x) < far(best) ? x : best), null);
    const across = (list) => { const at = mid(me); return nearest(list, (x) => Math.abs(mid(x) - at)); };
    const col = me.closest('.scol'), board = me.closest('.sol');
    if (!col) {
      const top = press(me.closest('.stop')), at = top.indexOf(me);
      if (key === 'ArrowDown') return across(Array.from(board.querySelectorAll('.scol'), (c) => press(c)[0]).filter(Boolean));
      return key === 'Home' ? top[0] : key === 'End' ? top[top.length - 1] : key === 'ArrowUp' ? null : top[at + (key === 'ArrowLeft' ? -1 : 1)];
    }
    const mine = press(col), at = mine.indexOf(me);
    if (key === 'Home' || key === 'End') return mine[key === 'Home' ? 0 : mine.length - 1];
    if (key === 'ArrowDown') return mine[at + 1];
    if (key === 'ArrowUp') return at ? mine[at - 1] : across(press(board.querySelector('.stop')));
    // (The column beside it that has something to press: one of face-down cards only is passed over.)
    const cols = Array.from(board.querySelectorAll('.scol')), way = key === 'ArrowLeft' ? -1 : 1, top = me.getBoundingClientRect().top;
    for (let i = cols.indexOf(col) + way; i >= 0 && i < cols.length; i += way) {
      const there = press(cols[i]);
      if (there.length) return nearest(there, (x) => Math.abs(x.getBoundingClientRect().top - top));
    }
    return null;
  }

  function callEl(call) {
    if (call === 'P') return h('span', { class: 'call pass' }, 'Pass');
    if (call === 'X') return h('span', { class: 'call dbl' }, 'Dbl');
    if (call === 'XX') return h('span', { class: 'call rdbl' }, 'Rdbl');
    return h('span', { class: 'call' }, bidText(call[0], call[1]));
  }

  // Alternate colours, with trumps (if any) on the left.
  const suitOrder = (trump) => ({ H: 'HSDC', D: 'DSHC', C: 'CHSD' }[trump] || 'SHCD');

  // On a phone a poker table hugs the edges, to leave the middle column clear for the board.
  function edgePos(r, n) {
    const X0 = 13, X1 = 87, Y0 = 10, Y1 = 86, half = 26, side = Y1 - Y0, top = 52;
    let t = (r / n) * (2 * half + 2 * side + top);
    if (t < half) return { x: 50 - (t / half) * (50 - X0), y: Y1 + 4 };
    t -= half;
    if (t < side) return { x: X0, y: Y1 - t };
    t -= side;
    if (t < top) return { x: X0 + (t / top) * (X1 - X0), y: Y0 };
    t -= top;
    if (t < side) return { x: X1, y: Y0 + t };
    return { x: X1 - ((t - side) / half) * (X1 - 50), y: Y1 + 4 };
  }

  // Tripoley on a phone: the board as big as the felt allows. The other players sit in a row along
  // the top (from six players, the two either side of you sit in the lower corners), and the board
  // is the largest circle below them that keeps clear of every seat, with room at the foot for the
  // rummy sequence. A seat is reckoned with one tag (Swapped, a bid, a bet) under its name, and a
  // seat in a corner with two. Given k seats to place; worked out once for each size of felt.
  const T_LAYOUT = new Map();
  function tripoleyLayout(fw, fh, k, corners) {
    const key = [fw, fh, k, corners].join();
    if (T_LAYOUT.has(key)) return T_LAYOUT.get(key);
    const top = 16, half = 42, tall = 91, low = 119, foot = 44, edge = 8, gap = 6; // top: room for a Dealer tag above a name
    const row = k >= 5 ? k - 2 : k;
    const slots = k === 2 ? [1 / 8, 7 / 8] : Array.from({ length: row }, (_, i) => (i + 0.5) / row);
    const seats = [];
    if (k >= 5) seats.push({ x: 12.5, bottom: edge });
    for (const x of slots) seats.push({ x: x * 100, top });
    if (k >= 5) seats.push({ x: 87.5, bottom: edge });
    const rects = seats.map((s) => {
      const x = (s.x / 100) * fw;
      return s.top != null ? [x - half, s.top, x + half, s.top + tall] : [x - half, fh - edge - low, x + half, fh - edge];
    });
    const clear = (x, y, r, [a, b, c, d]) => (Math.max(a, Math.min(x, c)) - x) ** 2 + (Math.max(b, Math.min(y, d)) - y) ** 2 >= (r + gap) ** 2;
    const apart = (l, t, s, [a, b, c, d]) => l + s + gap <= a || l >= c + gap || t + s + gap <= b || t >= d + gap;
    const cx = fw / 2;
    let out = null; // nothing fits: the usual layout
    search: for (let D = Math.floor(Math.min(fw - 2 * edge, fh - top - foot, 420)); D >= 150; D -= 2) {
      const r = D / 2, cs = (3.1 * Math.max(10.5, D / 20)); // a corner Ace's box, in the board's type size
      for (let t = top; t + D <= fh - foot; t += 2) {
        if (!rects.every((q) => clear(cx, t + r, r, q))) continue;
        if (corners && ![[0.03, 0.03], [0.97, 0.03], [0.03, 0.97], [0.97, 0.97]].every(([u, w]) => {
          const l = cx - r + u * D - cs / 2, tt = t + w * D - cs / 2;
          return l >= 2 && l + cs <= fw - 2 && tt >= 2 && tt + cs <= fh - 2 && rects.every((q) => apart(l, tt, cs, q));
        })) continue;
        out = { size: D, top: t, seats };
        break search;
      }
    }
    T_LAYOUT.set(key, out);
    return out;
  }

  // Tripoley on a wider screen: the players sit round the oval as usual, and the board is the largest
  // circle on the middle line that keeps clear of each of them (a name plate with the Dealer tag
  // above it, and under it two tags and the backs of the cards held), and of the rummy sequence at
  // its foot (in the rummy: given foot), never larger than cap. A short, wide window (a laptop) has room across but not down,
  // so the board goes below the seat at the top rather than under it. Given the seats' centres in
  // pixels; null when nothing fits. Worked out once for each size of felt.
  const T_WIDE = new Map();
  const WIDE_SEAT = { half: 50, above: 38, below: 88 }; // a seat's reach from its centre
  const WIDE_FOOT = 88; // the rummy sequence: a row of small cards with names under them
  function tripoleyWide(fw, fh, pts, corners, cap, foot) {
    const key = [fw, fh, corners, cap, foot, pts.map((q) => q.x + ':' + q.y).join(' ')].join();
    if (T_WIDE.has(key)) return T_WIDE.get(key);
    const pad = 8, gap = 8, cx = fw / 2;
    const rects = pts.map((q) => [q.x - WIDE_SEAT.half, q.y - WIDE_SEAT.above, q.x + WIDE_SEAT.half, q.y + WIDE_SEAT.below]);
    const clear = (x, y, r, [a, b, c, d]) => (Math.max(a, Math.min(x, c)) - x) ** 2 + (Math.max(b, Math.min(y, d)) - y) ** 2 >= (r + gap) ** 2;
    // (A box sz across, and sz tall or as tall as given, clear of a seat.)
    const apart = (l, t, sz, [a, b, c, d], tall = sz) => l + sz + gap <= a || l >= c + gap || t + tall + gap <= b || t >= d + gap;
    const runW = Math.min(0.78 * fw, 13 * 46); // the sequence at its longest: thirteen small cards
    let out = null;
    for (let D = Math.floor(Math.min(cap, fw - 2 * pad, fh - pad - foot)); D >= 150 && !out; D -= 2) {
      const r = D / 2, cs = 3.1 * Math.max(10.5, D / 20); // a corner Ace's box, in the board's type size
      const off = corners ? Math.max(6, Math.ceil(0.97 * D + cs / 2 - D + 4)) : 6; // the sequence starts under the lower corners
      const fits = [];
      for (let t = pad; t + D + (foot ? off + foot : 0) <= fh; t += 2) {
        if (!rects.every((q) => clear(cx, t + r, r, q))) continue;
        if (foot && !rects.every((q) => apart(cx - runW / 2, t + D + off, runW, q, foot))) continue;
        if (corners && ![[0.03, 0.03], [0.97, 0.03], [0.03, 0.97], [0.97, 0.97]].every(([u, w]) => {
          const l = cx - r + u * D - cs / 2, tt = t + w * D - cs / 2;
          return l >= 2 && l + cs <= fw - 2 && tt >= 2 && tt + cs <= fh - 2 && rects.every((q) => apart(l, tt, cs, q));
        })) continue;
        fits.push(t);
      }
      // Of the places it fits, the one nearest where the board usually sits (41% of the way down).
      if (fits.length) {
        const t = fits.reduce((a, b) => (Math.abs(b + r - 0.41 * fh) < Math.abs(a + r - 0.41 * fh) ? b : a));
        out = { size: D, top: t, run: t + D + off };
      }
    }
    T_WIDE.set(key, out);
    return out;
  }

  function seatPos(r, n, edges) {
    if (edges && sizes.narrow) return edgePos(r, n);
    const a = (2 * Math.PI * r) / n;
    const A = sizes.narrow ? 37 : 41, B = sizes.narrow ? 39 : 37;
    return { x: 50 - A * Math.sin(a), y: 50 + B * Math.cos(a) };
  }

  // Shed: the other players' three table cards are drawn as wide as this screen and this many players leave
  // room for, and never smaller than they always were (26). A seat above the pile sits hard against the top
  // of the felt, and the pile moves down from the middle to make room under it, as far as the player's own
  // table cards allow. On a phone the seats at the sides go beside the pile, below the stock.
  // The heights are estimates of the table as it will be drawn, a little on the safe side.
  // Seven or eight players (two decks) on a phone: a row of seats along the top and two seats down
  // each side, one above the other, so three seats' height has to fit down the felt.
  // `k`: the places each player has on the table, three or (four cards each) four.
  function shedRoom(n, k = 3) {
    // (More room kept under the felt than one row of buttons, once a challenge has offered two, one over
    // the other on a phone: see `held`. The felt is that much shorter from then on. It was not reckoned
    // with, and the player's own table cards, which stand on that room, rose over the pile's wording.)
    const more = held.key.startsWith('shed') ? Math.max(0, held.h - (8 + (isTouch() ? 44 : 42))) : 0;
    // (The felt as it was last drawn, where it has been: the reckoning of the hand and the buttons under it
    // was some 15px short on the smallest phone, and the pile lay over the seat above it and under the
    // player's own table cards. Sideways the felt's height is given.)
    const drawn = !sizes.side && document.querySelector('.screen.table.game-shed > .felt');
    const cw = sizes.cw, nar = sizes.narrow, fh = drawn && drawn.clientHeight > 120 ? drawn.clientHeight : sizes.h - 44 - (cw * 1.4 + 145) - more; // the felt: the bar above it, the player's own hand below
    const plate = nar ? 68 : 58; // a name plate (on a phone with its clock on a line of its own) and the gaps under it
    const fit = (height) => (height - plate) / 2.42; // a hand's backs over three table cards: 2.42 widths tall
    const size = (...limits) => Math.round(Math.max(26, Math.min(...limits)));
    const row = 1.2 * cw, pileH = row + 68; // the stock and the pile side by side; with the wording under them
    const midTop = 0.43 * fh - (0.6 * cw + 26); // the top of the pile where the style sheet puts it
    let lowest = fh - (0.87 * cw + 14) - pileH - 4; // the pile resting on the player's own table cards
    // Is anybody seated straight above the pile? With an even number of players there is always a seat at the
    // top in the middle. On a wide table three players are clear of the pile, and five and seven given the width.
    const over = nar || n % 2 === 0 || (n === 5 && sizes.w < 980) || (n === 7 && sizes.w < 1200);
    const above = over ? fit(lowest - 22) : 99;
    const stacked = nar && n >= 7 ? fit((fh - 32) / 3) : 99; // the top row and two seats down each side
    const mw = !nar ? size(40, above, n >= 5 ? fit((fh - 24) / 2) : 99) // five or more: one seat above another at each side
      : n === 2 ? size(44, above)
        : n === 3 ? size(44, (sizes.w / 2 - 18) / k, above)
          : size(36, (sizes.w * 0.3 - 14) / k, above, fit((fh - 38 - row) / 2), stacked); // a seat above the pile and seats beside it
    // A screen too short even for the smallest cards: the others' hands are not drawn (their plates give the
    // count), and the pile's wording is trusted to stay on one line.
    const fan = above >= 26 && stacked >= 26;
    if (!fan) lowest += 17;
    const blockH = fan ? plate + 2.42 * mw : plate - 4 + 1.4 * mw;
    const pileTop = over ? Math.max(midTop, Math.min(lowest, blockH + 22)) : midTop;
    return { mw, fh, fan, block: blockH, pileTop, placed: nar || pileTop > midTop + 1, row, pileEnd: pileTop + pileH, mid: ((pileTop + pileH / 2 - 9) / fh) * 100 };
  }
  // Where a Shed seat goes, given where the round table would put it (r: how far round from the player).
  // Given in pixels: px across, and the top of the plate. The plate hangs from a place given in
  // pixels from the top of the felt: the felt's height is only estimated here, and whatever a plate gains
  // (the cards somebody tried before picking up) then grows downwards instead of pushing the name off the top.
  function shedSeat(p, n, r, k = 3) {
    const R = shedRoom(n, k), nar = sizes.narrow;
    const half = Math.max(k * R.mw + 3 * (k - 1), nar ? 108 : 150) / 2 + 4;
    const upper = p.y < 35, last = R.fh - 4 - R.block; // the lowest a seat's top can be
    let px = nar && !upper ? (p.x < 50 ? half : sizes.w - half) : Math.min(Math.max((p.x / 100) * sizes.w, half), sizes.w - half);
    let top = (p.y / 100) * R.fh - R.block / 2; // the top of the plate; the dealer's badge stands 10 above it
    if (nar && n >= 6) {
      // Six to eight on a phone: the seats along the top share the width evenly, and at each side
      // the seats go one under another, starting beside the pile, below the top row.
      const others = Array.from({ length: n - 1 }, (_, k) => ({ r: k + 1, q: seatPos(k + 1, n) }));
      const row = others.filter((o) => o.q.y < 35), side = others.filter((o) => o.q.y >= 35 && o.q.x < 50 === p.x < 50).sort((a, b) => a.q.y - b.q.y);
      if (upper) {
        const k = row.findIndex((o) => o.r === r);
        px = Math.min(Math.max(((k + 0.5) / row.length) * sizes.w, half), sizes.w - half);
        top = 16;
      } else if (side.length > 1) top = 16 + R.block + 6 + side.findIndex((o) => o.r === r) * (R.block + 6);
      else top = R.pileEnd + 4 <= last ? R.pileEnd + 4 : Math.min(R.pileTop + R.row + 12, last);
    } else if (nar) top = upper ? 16 : R.pileEnd + 4 <= last ? R.pileEnd + 4 : Math.min(R.pileTop + R.row + 12, last); // at the side: under the pile's wording if there is room, or else beside it
    else if (n === 5 && !upper) top = Math.min(Math.max(top, 16 + R.block + 4), last);
    return { px, top: Math.max(16, Math.min(top, last)), half };
  }
  // Every other seat at a Shed table, by how far round from the player it is. Six to eight on a wide
  // screen: a seat that would sit on top of another nearer the top of the felt (the two lowest at
  // each side, with seven) goes down below it, as far as the felt allows.
  function shedSeats(n, places = 3) {
    const R = shedRoom(n, places), at = {};
    const list = Array.from({ length: n - 1 }, (_, k) => Object.assign({ r: k + 1 }, shedSeat(seatPos(k + 1, n), n, k + 1, places)));
    if (!sizes.narrow && n >= 6) {
      const last = R.fh - 4 - R.block;
      list.sort((a, b) => a.top - b.top).forEach((s, i) => {
        for (const o of list.slice(0, i)) if (Math.abs(s.px - o.px) < s.half + o.half) s.top = Math.min(Math.max(s.top, o.top + R.block + 6), last);
      });
    }
    for (const s of list) at[s.r] = { x: (s.px / sizes.w) * 100, y: ((s.top + R.block / 2) / R.fh) * 100, top: Math.round(s.top) };
    return at;
  }

  // The player's own cards. opts: legal (playable cards, or null), onTap, selected, marks, order.
  // With two decks a hand can hold the same card twice, and then `selAt` (places in the hand, which
  // must be shown as it is, `asIs`) says which are chosen, where `selected` (cards) would light
  // both; `base` is where these cards start in the whole hand, and onTap is told the place too.
  const signed = (x) => (x > 0 ? '+' + x : x < 0 ? '−' + -x : '0');
  // How far apart the cards of a hand of n sit, left edge to left edge.
  function handStep(n) {
    const avail = Math.min(sizes.hw || sizes.w, 980) - 20; // (hw: sideways, the hand is in a column narrower than the felt)
    return n > 1 ? Math.min(n > 6 ? sizes.cw * 0.6 : sizes.cw + 8, (avail - sizes.cw) / (n - 1)) : sizes.cw;
  }
  // The player's own settings (kept on their device): which way a hand is ordered, and sound.
  let PREFS = {};
  // A hand for display: grouped by suit, each suit running low to high unless the player prefers high first.
  function sortShown(cards, order) {
    order = order || 'SHCD';
    const dir = PREFS.highFirst ? -1 : 1;
    return cards.slice().sort((a, b) => order.indexOf(a[1]) - order.indexOf(b[1]) || dir * (C.rv(a) - C.rv(b)));
  }

  // ---------- sound ----------
  // Sounds are made here from scratch: there are no audio files.
  let audio = null;
  function audioCtx() {
    const A = window.AudioContext || window.webkitAudioContext;
    // (Nothing is sounded with the page out of sight: a phone keeps it and plays it on coming back.)
    if (!A || document.hidden) return null;
    try {
      if (!audio) audio = new A();
      // (Not running: asleep until the page is touched, or, on an iPhone, "interrupted" by a call or
      // by a look at another app, which nothing woke again: after sending an invitation from
      // Messages the table was silent for the rest of the game.)
      if (audio.state !== 'running' && audio.state !== 'closed') { const p = audio.resume(); if (p && p.catch) p.catch(() => {}); }
    } catch (e) { return null; }
    return audio;
  }
  // A phone only lets a page make sound once it has been touched, so wake the sound up on each
  // touch. On a touch screen it is the finger lifting that counts as a touch for this, not its
  // landing (a landing may be the start of a scroll): with pointerdown alone an iPhone that had not
  // typed anything never made a sound at all.
  if (typeof document !== 'undefined') {
    const wake = () => { if (PREFS.sound !== false) audioCtx(); };
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'click']) document.addEventListener(type, wake, { passive: true, capture: true });
    document.addEventListener('keydown', wake, true);
  }
  // Your turn: one low, soft note that is gone in a fifth of a second, like a knuckle on the table.
  // (It was two bright notes ringing for half a second, at every turn: "incredibly annoying", said
  // the player who had asked for it, the day it went live. `soft`: quieter, for a table of computer
  // players.)
  function chime(soft) {
    const ac = PREFS.sound === false ? null : audioCtx();
    if (!ac) return false;
    // (Still waking: played once it has woken, if that is soon enough to mean anything.)
    if (ac.state !== 'running') {
      const asked = Date.now();
      try { const p = ac.resume(); if (p && p.then) p.then(() => { if (ac.state === 'running' && Date.now() - asked < 1500) chime(soft); }, () => {}); } catch (e) { /* not now */ }
      return false;
    }
    const t = ac.currentTime + 0.02, out = ac.createGain();
    out.gain.value = soft ? 0.1 : 0.18; out.connect(ac.destination);
    for (const [f, share] of [[392, 1], [784, 0.12]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * share, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.23);
    }
    return true;
  }
  // The turn coming round to this player (asked for by players, 11 December 2026: it was easy to miss).
  // As it arrives, every time, it is seen and not heard: a gold bar over their own cards that glows,
  // a wash of gold (see .dock.turn and .dock.turnin in the style sheet), and YOUR TURN flashed up
  // for a second and a half, low on the felt; with other people at the table, or the page out of
  // sight, a short buzz too on a phone that can give one (an iPhone cannot). Then, if ten seconds
  // go by with nothing touched, the nudge below, which is heard. Sound and buzz follow the Sound
  // setting. With other people at the table the tab's title leads with Your Turn (see pageTitle in
  // js/app.js).
  // (All settled with the player who asked, in one afternoon. The sound: at first only with people,
  // and tried alone it was taken for broken; then two bright notes at every turn, "incredibly
  // annoying"; then one soft note but only after a wait of six seconds, which did not make sense to
  // them; then the soft note at every turn; and then none as the turn arrives, only with the nudge.
  // The cards themselves gave a wiggle as the turn came, for an hour: that was turned off too.)
  // (`says`: what to flash up in place of Your Turn, and a line to go under it, where the table is
  // waiting on this player but it is not their turn. In Shed a player being made to miss a go, who
  // may answer it, was told YOUR TURN as they were skipped. A turn that follows straight on from
  // such a question, or the other way about, begins afresh and is said in its own words.)
  let turnWas = { id: '', mine: false, told: false, at: 0, kind: '' };
  function turnBegins(v, g, myTurn, says) {
    const id = (v.code || '') + ':' + g.game, kind = says ? says[0] : '';
    const began = myTurn && !(turnWas.id === id && turnWas.mine && turnWas.kind === kind);
    const company = v.seats.some((seat, i) => i !== v.you && seat.kind === 'human');
    turnWas = { id, mine: myTurn, told: myTurn && company, at: began ? Date.now() : turnWas.at, kind };
    if (!myTurn) nudgeOff();
    else if (began) { nudgeArm(company, says || null); nudge.flash = setTimeout(nudgeFlash, 40); }
    // (No buzz as the turn arrives: it comes in silence, and the buzz is kept for the box that comes after ten seconds untouched.)
    return began;
  }
  // (A browser gives no buzz, and writes a complaint, until the page has been touched.)
  function buzz(pattern) {
    try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(pattern); } catch (e) { /* not allowed here */ }
  }
  // The nudge: a turn left untouched for ten seconds is said again, and loudly. A box, YOUR TURN,
  // drops onto the middle of the felt and throbs there, the note is played at full
  // strength and the phone buzzes twice. Asked for in these words: "an aggressive popup after 10
  // seconds so the player knows it's their go". It takes no touches, so nothing under it
  // is out of reach; any touch or key sends it away and starts the ten seconds again, so a player
  // who is choosing cards is left alone and one who has wandered off is told as often as it takes.
  // It lives outside the table's own drawing, which is made afresh at every change and would cut it
  // short, so it looks for itself whether the turn is still this player's, and goes when it is not.
  // With the page out of sight nothing is shown and nothing sounded: a phone holds a hidden page's
  // sounds and its clocks back and lets them all go at once when the page is opened again, which
  // was a burst of notes on coming back to the tab. A player who comes back to their turn is shown
  // the flash, quietly, and the ten seconds start again from there.
  const NUDGE_AFTER = 10000;
  let nudge = { timer: 0, watch: 0, flash: 0, el: null, company: false, says: null, armed: 0 };
  const turnDock = () => document.querySelector('.screen.table .dock.turn');
  function nudgeOff() {
    if (!nudge.timer && !nudge.el && !nudge.flash) return;
    clearTimeout(nudge.timer); clearTimeout(nudge.flash); clearInterval(nudge.watch);
    if (nudge.el) nudge.el.remove();
    nudge = { timer: 0, watch: 0, flash: 0, el: null, company: nudge.company, says: nudge.says, armed: 0 };
  }
  // The flash as the turn arrives: the same words, smaller, and gone of themselves. (A moment
  // after the turn begins, not as it does: the table is still being drawn then, with nothing to measure.)
  // Where the flash goes: at the top of the screen, over the bar with the table's name in it, where
  // there is never a card. (It began at the foot of the felt, which in Shed is where the player's
  // own three cards on the table are; then at the lowest place on the felt that lay over nothing,
  // which on a short phone was nowhere, and the place that covered least was the deck and the
  // pile: "just as problematic as covering the shed". Nothing on the felt is covered now, in any
  // game, at any size.) The style sheet puts it there: nothing is measured, so a page still
  // settling as the table opens cannot send it anywhere else.
  // Something else said the same way, to everyone at the table: in Shed, who plays again after a
  // burn. It is its own thing and not the nudge's, which goes the moment the turn is someone else's.
  let said = { el: null, timer: 0 };
  function tableFlash(title, sub) {
    setTimeout(() => {
      const felt = document.querySelector('.screen.table .felt');
      if (!felt || document.hidden || document.querySelector('.modal')) return;
      clearTimeout(said.timer);
      if (said.el) said.el.remove();
      if (nudge.el && nudge.el.classList.contains('brief')) { nudge.el.remove(); nudge.el = null; }
      const el = said.el = h('div', { class: 'turnnudge brief said', 'aria-hidden': 'true' }, h('b', null, title), sub ? h('span', null, sub) : null);
      document.body.append(el);
      said.timer = setTimeout(() => { el.remove(); if (said.el === el) said.el = null; }, 2000);
    }, 40);
  }
  function nudgeFlash() {
    nudge.flash = 0;
    const felt = document.querySelector('.screen.table .felt');
    if (!turnDock() || !felt || nudge.el || document.hidden || document.querySelector('.modal')) return;
    if (said.el) { said.el.remove(); said.el = null; }
    const el = nudge.el = h('div', { class: 'turnnudge brief' + (nudge.says && nudge.says[1] ? ' said' : ''), 'aria-hidden': 'true' },
      h('b', null, nudge.says ? nudge.says[0] : 'Your Turn'), nudge.says && nudge.says[1] ? h('span', null, nudge.says[1]) : null);
    document.body.append(el);
    nudge.flash = setTimeout(() => { nudge.flash = 0; if (nudge.el === el) { el.remove(); nudge.el = null; } }, nudge.says && nudge.says[1] ? 2000 : 1500);
  }
  function nudgeArm(company, says) {
    nudgeOff();
    if (company != null) { nudge.company = company; nudge.says = says || null; }
    nudge.armed = Date.now();
    nudge.timer = setTimeout(nudgeShow, NUDGE_AFTER);
  }
  // Back to the page, and it is this player's turn: the flash, and ten seconds more.
  function nudgeBack() {
    if (!turnDock()) return;
    nudgeArm();
    nudge.flash = setTimeout(nudgeFlash, 40);
  }
  // The largest clear rectangle of the felt that a box w by h fits in, or null: clear of everything
  // drawn on the felt (a seat's name, a tag, a card, chips, a button, and every
  // word, measured as written and not as its line is wide), by 6px or more. The felt is taken in
  // squares of 4px, and the largest rectangle of clear squares found row by row.
  function clearPlace(felt, w, h) {
    const fb = felt.getBoundingClientRect(), C = 4, GAP = 6;
    const cols = Math.floor(felt.clientWidth / C), rows = Math.floor(felt.clientHeight / C);
    if (cols < 1 || rows < 1 || !window.getComputedStyle || !document.createRange) return null;
    const full = new Uint8Array(cols * rows);
    const mark = (r) => {
      if (!r || !(r.width > 0) || !(r.height > 0)) return;
      const x0 = Math.max(0, Math.floor((r.left - GAP - fb.left) / C)), x1 = Math.min(cols, Math.ceil((r.right + GAP - fb.left) / C));
      const y0 = Math.max(0, Math.floor((r.top - GAP - fb.top) / C)), y1 = Math.min(rows, Math.ceil((r.bottom + GAP - fb.top) / C));
      for (let y = y0; y < y1; y++) full.fill(1, y * cols + x0, y * cols + Math.max(x0, x1));
    };
    const walk = (el) => {
      for (const kid of el.children) {
        if (kid.classList.contains('ring')) continue; // (the line round the table: nothing to read)
        const cs = window.getComputedStyle(kid);
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue;
        const whole = kid.matches('.card, .badge, svg, button, img');
        // (The outline of a place with no card in it yet, as Poker's board before the flop, hides nothing.)
        if (kid.matches('.card.slot') && !kid.textContent.trim()) continue;
        if (whole || kid.matches('.pbox')) mark(kid.getBoundingClientRect());
        if (whole) continue;
        for (const t of kid.childNodes) if (t.nodeType === 3 && t.data.trim()) { const range = document.createRange(); range.selectNodeContents(t); mark(range.getBoundingClientRect()); }
        walk(kid);
      }
    };
    walk(felt);
    const tall = new Uint16Array(cols); // how many clear squares stand over each square of this row, itself included
    let best = null;
    for (let y = 0; y < rows; y++) {
      const open = []; // columns still growing leftwards: where each began, and how tall
      for (let x = 0; x <= cols; x++) {
        if (x < cols) tall[x] = full[y * cols + x] ? 0 : tall[x] + 1;
        const now = x < cols ? tall[x] : 0;
        let from = x;
        while (open.length && open[open.length - 1].h >= now) {
          const o = open.pop(), rw = (x - o.x) * C, rh = o.h * C;
          from = o.x;
          if (rw >= w && rh >= h && (!best || rw * rh > best.w * best.h)) best = { left: fb.left + o.x * C, top: fb.top + (y + 1 - o.h) * C, w: rw, h: rh };
        }
        if (now) open.push({ x: from, h: now });
      }
    }
    return best;
  }
  function nudgeShow() {
    nudge.timer = 0;
    const dock = turnDock(), felt = document.querySelector('.screen.table .felt');
    if (!dock || !felt) return;
    // (Behind a box that is open, the rules say, it would only be in the way: it waits its turn.)
    if (document.querySelector('.modal') || document.hidden) { nudge.armed = Date.now(); nudge.timer = setTimeout(nudgeShow, NUDGE_AFTER); return; }
    // (A clock that went off long after its time was held back while the page was away.)
    if (Date.now() - nudge.armed > NUDGE_AFTER + 2500) { nudgeBack(); return; }
    if (nudge.el) nudge.el.remove();
    const el = nudge.el = h('div', { class: 'turnnudge', role: 'alert' },
      h('b', null, nudge.says ? nudge.says[0] : 'Your Turn'), nudge.company ? h('span', null, 'The table is waiting for you.') : null);
    document.body.append(el);
    // Where it goes: the middle of the largest place on the felt that is clear of every seat, card,
    // pile and word, with room for it as it throbs and for the glow round it. Where the felt has no
    // such place (Shed with eight on a phone), the bar at the top, as the flash, where there is
    // never a card: smaller there (.onbar in the style sheet), and still throbbing.
    // (It dropped onto the middle of the felt whatever was there: in Rummy the foot of the stock
    // and the discard pile and the words under them, in Shed the deck, in Blackjack the dealer's
    // cards, in Hearts the line that says which way to pass.)
    // And it is put again whenever the table is drawn afresh under it (someone else has passed, a
    // card has come) or the window changes size, since what was a clear place may no longer be one.
    nudgePlace(true);
    if (PREFS.sound !== false) { chime(false); buzz([90, 70, 90]); }
    nudge.watch = setInterval(() => {
      if (!turnDock()) return nudgeOff();
      const now = document.querySelector('.screen.table .felt');
      if (now && (now !== nudge.on || nudge.size !== window.innerWidth + 'x' + window.innerHeight)) nudgePlace();
    }, 300);
  }
  // (The room it needs is measured as it first stands on the felt, and again at another size of
  // window: on the bar it is smaller.)
  function nudgePlace(fresh) {
    const el = nudge.el, felt = document.querySelector('.screen.table .felt');
    if (!el || el.classList.contains('brief') || !felt) return;
    const size = window.innerWidth + 'x' + window.innerHeight;
    if (fresh || nudge.size !== size) { el.classList.remove('onbar'); nudge.need = [el.offsetWidth * 1.07 + 20, el.offsetHeight * 1.07 + 20]; }
    nudge.on = felt; nudge.size = size;
    const place = clearPlace(felt, nudge.need[0], nudge.need[1]);
    if (place) { el.classList.remove('onbar'); el.style.left = Math.round(place.left + place.w / 2) + 'px'; el.style.top = Math.round(place.top + place.h / 2) + 'px'; }
    else { el.style.left = el.style.top = ''; el.classList.add('onbar'); }
  }
  if (typeof document !== 'undefined') {
    const touched = () => { if ((nudge.timer || nudge.el) && turnDock()) nudgeArm(); else if (nudge.el) nudgeOff(); };
    document.addEventListener('pointerdown', touched, { passive: true, capture: true });
    document.addEventListener('keydown', touched, true);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && (nudge.timer || nudge.el)) nudgeBack(); });
  }
  // What the tab's title leads with while the table waits for this player: the table's own words for it (You Miss a Go, Jump In?), or Your Turn; else nothing.
  const yourTurn = () => (turnWas.told ? turnWas.kind || 'Your Turn' : '');
  // How long ago this turn began, in milliseconds. The table is drawn afresh at every change, and one
  // comes a quarter of a second into most turns: the wash is carried on from where
  // it had got to (see --tin in the style sheet), where it used to be cut off half done.
  const turnAge = () => (turnWas.mine ? Date.now() - turnWas.at : Infinity);

  // Glass breaking, for the moment hearts are broken: a sharp crack, then the shards ringing as they fall.
  function shatter() {
    const ac = PREFS.sound === false ? null : audioCtx();
    if (!ac || ac.state !== 'running') return false;
    const t0 = ac.currentTime + 0.03, out = ac.createGain();
    out.gain.value = 0.42; out.connect(ac.destination);
    const len = Math.floor(ac.sampleRate * 0.7), buf = ac.createBuffer(1, len, ac.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
    const noise = ac.createBufferSource(), high = ac.createBiquadFilter(), ng = ac.createGain();
    noise.buffer = buf; high.type = 'highpass'; high.frequency.value = 2400;
    ng.gain.setValueAtTime(1, t0); ng.gain.exponentialRampToValueAtTime(0.25, t0 + 0.07); ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.65);
    noise.connect(high); high.connect(ng); ng.connect(out); noise.start(t0);
    // The first knock, lower and duller.
    const knock = ac.createOscillator(), kg = ac.createGain();
    knock.type = 'triangle'; knock.frequency.setValueAtTime(520, t0); knock.frequency.exponentialRampToValueAtTime(140, t0 + 0.09);
    kg.gain.setValueAtTime(0.5, t0); kg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
    knock.connect(kg); kg.connect(out); knock.start(t0); knock.stop(t0 + 0.13);
    for (let k = 0; k < 18; k++) {
      const ping = ac.createOscillator(), g = ac.createGain();
      const t = t0 + (k < 3 ? 0.01 * k : 0.03 + Math.random() * 0.5), f = 1900 + Math.random() * 5600, ring = 0.1 + Math.random() * 0.32;
      ping.type = 'sine'; ping.frequency.setValueAtTime(f, t); ping.frequency.exponentialRampToValueAtTime(f * 0.95, t + ring);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 + Math.random() * 0.13, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
      ping.connect(g); g.connect(out); ping.start(t); ping.stop(t + ring + 0.02);
    }
    return true;
  }

  // Solitaire solved: four notes climbing to a held chord, then a soft flick for every card as it
  // leaves its pile (times: when each goes, in seconds from now). Returns how to cut it short.
  function fanfare(times) {
    const ac = PREFS.sound === false ? null : audioCtx();
    if (!ac || ac.state !== 'running') return () => {};
    const t0 = ac.currentTime + 0.04, out = ac.createGain();
    out.gain.value = 0.5; out.connect(ac.destination);
    const note = (f, t, len, vol) => {
      for (const [type, mult, share] of [['triangle', 1, 1], ['sine', 2, 0.35], ['sine', 3, 0.12]]) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type; o.frequency.value = f * mult;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * share, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.05);
      }
    };
    [523.25, 659.25, 783.99].forEach((f, i) => note(f, t0 + i * 0.12, 0.5, 0.2));
    [523.25, 659.25, 783.99, 1046.5].forEach((f) => note(f, t0 + 0.36, 1.7, 0.14));
    // One stretch of hiss, shaped and pitched differently for each card.
    const len = Math.floor(ac.sampleRate * 0.06), buf = ac.createBuffer(1, len, ac.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    (times || []).forEach((at, i) => {
      const src = ac.createBufferSource(), band = ac.createBiquadFilter(), g = ac.createGain(), t = t0 + at;
      src.buffer = buf; src.playbackRate.value = 0.8 + (i % 13) * 0.045;
      band.type = 'bandpass'; band.frequency.value = 2200 + (i % 13) * 160; band.Q.value = 0.9;
      g.gain.value = 0.16;
      src.connect(band); band.connect(g); g.connect(out); src.start(t);
    });
    return () => { try { out.gain.setTargetAtTime(0, ac.currentTime, 0.04); } catch (e) { /* already gone */ } };
  }

  function handEl(cards, opts) {
    opts = opts || {};
    const sorted = opts.asIs ? cards.slice() : sortShown(cards, opts.order);
    const n = sorted.length;
    const step = handStep(n);
    const el = h('div', { class: 'hand' + (opts.legal ? ' choosing' : ''), 'data-keys': '', style: { '--step': step + 'px' } });
    sorted.forEach((c, k) => {
      const ok = opts.onTap && (!opts.legal || opts.legal.includes(c));
      const at = (opts.base || 0) + k, chosen = opts.selAt ? opts.selAt.includes(at) : !!opts.selected && opts.selected.includes(c);
      const cls = [
        ok ? 'ok' : '', opts.legal && !ok ? 'dim' : '',
        chosen ? 'sel' : '',
        opts.marks && opts.marks.includes(c) ? 'mark' : '',
        opts.called === c ? 'called' : '',
      ].join(' ');
      const ce = cardEl(c, cls);
      if (opts.tags && opts.tags[c] != null) ce.append(h('span', { class: 'ctag' + (opts.tags[c] < 0 ? ' bad' : '') }, signed(opts.tags[c])));
      if (ok) ce.addEventListener('click', () => opts.onTap(c, at));
      // (Pressed or not only where a press chooses a card, to pass, swap or throw away, or lifts it under
      // a finger for the Play button: a card that is played by its press has no such state.)
      pressable(ce, cardName(c), ok ? () => opts.onTap(c, at) : null, { pressed: opts.onTap && (opts.selected || opts.selAt) ? chosen : null });
      // Cards on their way to the hand (a pile being picked up) stay out of sight until they land.
      if (opts.arrive && (opts.arrive.at ? opts.arrive.at.includes(at) : opts.arrive.cards.includes(c))) { ce.classList.add('arrive'); ce.style.setProperty('--ad', opts.arrive.delay + 'ms'); }
      el.append(ce);
    });
    return el;
  }

  // With a mouse, a click plays the card. On a touch screen a tap lifts it and only the Play button
  // plays it, which forgives a fat finger; tapping the lifted card again puts it back, as people expect.
  function tapToPlay(T, card, play) {
    const ui = T.ctx.ui;
    if (!isTouch()) { ui.sel = []; return play(card); }
    ui.sel = ui.sel[0] === card ? [] : [card];
    T.ctx.rerender();
  }
  // Whether a press lifts a card (for the Play button) or plays it: only a lifted card is a pressed one.
  const lifting = (ui) => isTouch() || ui.sel.length > 0;

  // The mark for passing something on: an arrow rising out of a tray. Drawn here, as the page's
  // policy allows no pictures from elsewhere and no markup written as text.
  // The way back, at the left of every top bar: an arrow drawn the same on every phone (the
  // character it replaces came out small and off-centre in some fonts).
  function backButton(label, onclick) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', 'M14.5 5 7.5 12l7 7');
    svg.append(path);
    return h('button', { class: 'icon back', type: 'button', 'aria-label': label, title: label, onclick }, svg);
  }

  function shareIcon() {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', 'M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12v8h14v-8');
    svg.append(path);
    return svg;
  }

  // Three cards fanned, an "i" on the front one: the poker hands, best to worst.
  // A hand of four cards fanned out, a question mark on the front one: the poker hands, best to worst.
  function ranksIcon() {
    const NS = 'http://www.w3.org/2000/svg', el = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
    const svg = el('svg', { viewBox: '0 0 32 28', 'aria-hidden': 'true', class: 'ranksicon' });
    for (const turn of [-24, -8, 8]) svg.append(el('rect', { x: 10, y: 3.5, width: 12, height: 17, rx: 2, transform: `rotate(${turn} 16 25)`, class: 'back' }));
    const front = el('g', { transform: 'rotate(24 16 25)' });
    front.append(el('rect', { x: 10, y: 3, width: 12, height: 17, rx: 2, class: 'front' }), el('path', { d: 'M13.7 9.4a2.4 2.4 0 1 1 3.6 2.1c-.8.5-1.2 1-1.2 1.8v.6' }), el('circle', { cx: 16, cy: 17, r: 1.1, class: 'dot' }));
    svg.append(front);
    return svg;
  }

  // A button that names a card shows it as a card is printed, "Discard the 6♣", which a screen
  // reader would read as a six and whatever name the sign has: it is given the words too, "Discard
  // the 6 of Clubs". (named: again, for a button whose words are changed after it is made.)
  const SUIT_OF = { '♠': 'S', '♥': 'H', '♦': 'D', '♣': 'C' };
  const cardWords = (text) => text.replace(/[\uFE0E\uFE0F]/g, '').replace(/(10|[2-9AKQJ])?([♠♥♦♣])/g, (all, r, su) => (r ? cardName((r === '10' ? 'T' : r) + SUIT_OF[su]) : SUIT_NAME[SUIT_OF[su]]))
    .replace(/(of (?:Spades|Hearts|Diamonds|Clubs))(?=[A-Za-z0-9])/g, '$1 ').replace(/\s+/g, ' ').trim();
  function named(el) { if (/[♠♥♦♣]/.test(el.textContent)) el.setAttribute('aria-label', cardWords(el.textContent)); return el; }
  function button(label, onclick, cls, disabled) {
    return named(h('button', { class: 'btn ' + (cls || ''), onclick, disabled: !!disabled, type: 'button' }, label));
  }
  // The button the keys start from when it is your turn, where that is not the main one: Poker's
  // Check or Call, and not its Raise (see tableMain in js/app.js).
  const startHere = (el) => { el.dataset.start = ''; return el; };

  function trickEls(T, trick, winner) {
    const felt = document.querySelector('.felt');
    const fw = felt ? felt.clientWidth : window.innerWidth, fh = felt ? felt.clientHeight : window.innerHeight * 0.6;
    return trick.map((t) => {
      const p = T.pos(t.seat);
      // (Sideways the felt is short, and the seat at the top reaches further down it: the trick lies a little lower, clear of that seat's cards.)
      const x = 50 + (p.x - 50) * 0.34, y = (sizes.side ? 55 : 48) + (p.y - 50) * 0.42;
      const fresh = T.isNew('t' + t.card);
      const el = cardEl(t.card, 'tcard' + (fresh ? ' enter' : '') + (winner != null ? ' collect' : '') + (winner === t.seat ? ' winner' : '') + (T.g.partnerCard === t.card ? ' called' : ''));
      el.setAttribute('aria-label', `${cardName(t.card)}, Played by ${T.name(t.seat)}`);
      el.style.left = x + '%'; el.style.top = y + '%';
      el.style.setProperty('--fx', ((p.x - x) / 100) * fw * 0.8 + 'px');
      el.style.setProperty('--fy', ((p.y - y) / 100) * fh * 0.8 + 'px');
      if (winner != null) {
        const w = T.pos(winner);
        el.style.setProperty('--wx', ((w.x - x) / 100) * fw * 0.8 + 'px');
        el.style.setProperty('--wy', ((w.y - y) / 100) * fh * 0.8 + 'px');
      }
      return el;
    });
  }

  // Another player's hand: its cards face down, packed tightly, so how much they hold can be seen
  // at a glance as well as read. A very large hand packs tighter still, and past thirty cards the
  // number alone says the rest. bare: without the number (when the seat already gives it in words).
  // (room: with no cards left, the fan's room all the same, unseen: a seat that has played its last
  // card is no shorter for it, and does not move, till the next deal.)
  function backsEl(count, bare, room) {
    if (!count) return room ? h('div', { class: 'backs gone', 'aria-hidden': 'true' }, h('span', { class: 'bfan' }, h('span', { class: 'card back tiny' })), bare ? null : '\u00a0') : null;
    const drawn = Math.min(count, 30), step = drawn > 1 ? Math.min(4, 58 / (drawn - 1)) : 0;
    const fan = h('span', { class: 'bfan', style: { '--bs': step.toFixed(2) + 'px' } }, Array.from({ length: drawn }, () => h('span', { class: 'card back tiny' })));
    return h('div', { class: 'backs', title: plural(count, 'Card') }, fan, bare ? null : String(count));
  }

  // ---------- the score sheet ----------
  // What each player scored in each hand of a game, with the totals beneath. It is shown at the
  // table when a hand or the game ends, in the drawer while the game goes on, and with a result
  // on the Results page. The table keeps it (Room.tally), a line for each hand and a number for
  // each seat.
  const ROUND_WORD = { hearts: 'Hand', rummy: 'Hand', kalooki: 'Hand', contract: 'Deal', rummy500: 'Hand', gin: 'Hand', blackjack: 'Hand', bridge: 'Deal', tripoley: 'Deal', pickup: 'Throw' };
  const roundWord = (game) => ROUND_WORD[game] || 'Round';
  // cols: the players in the order to show them, [{ i (their seat), name, win }].
  function sheetEl(game, rounds, cols) {
    // Bridge partners score together: one column for each side.
    if (game === 'bridge' && cols.length === 4 && rounds.every((line) => line[0] === line[2] && line[1] === line[3])) {
      const at = (i) => cols.find((c) => c.i === i);
      cols = [0, 1].map((i) => ({ i, name: `${at(i).name} & ${at(i + 2).name}`, win: at(i).win })).sort((a, b) => (b.win ? 1 : 0) - (a.win ? 1 : 0));
    }
    // Chips are won and lost, so they carry a sign; points are counted.
    const chips = game === 'tripoley' || game === 'blackjack';
    const show = (x) => (chips ? signed(x) : x < 0 ? '\u2212' + (-x).toLocaleString() : x.toLocaleString());
    const cell = (x, tag) => h(tag || 'td', { class: x === 0 ? 'zero' : chips && x < 0 ? 'neg' : '' }, show(x));
    const total = (i) => rounds.reduce((t, line) => t + (Number(line[i]) || 0), 0);
    return h('div', { class: 'rsheetwrap' + (cols.length > 4 ? ' many' : '') },
      h('table', { class: 'rsheet' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, roundWord(game)), cols.map((c) => h('th', { scope: 'col', class: c.win ? 'win' : '', title: c.name }, c.name)))),
        h('tbody', null, rounds.map((line, k) => h('tr', null, h('th', { scope: 'row' }, k + 1), cols.map((c) => cell(Number(line[c.i]) || 0))))),
        h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, chips ? 'Net' : 'Total'), cols.map((c) => h('td', { class: c.win ? 'win' : '' }, show(total(c.i))))))));
  }
  // A button that opens and shuts a score sheet, with the sheet under it when open.
  // extra: more buttons to sit beside it (a result's Share).
  function sheetToggle(game, open, onToggle, sheet, extra) {
    const word = roundWord(game);
    return h('div', { class: 'rsheetbox' },
      h('div', { class: 'rbtns' }, h('button', { type: 'button', class: 'rsort', 'aria-expanded': String(!!open), onclick: onToggle }, open ? `Hide the ${word}s` : `${word} by ${word}`), extra || null),
      open ? sheet() : null);
  }
  // At the table: the sheet so far, under the standings when a hand or the game ends. Open at the
  // end of the game, a tap away between hands.
  function tableSheet(T) {
    const { g, v, ctx } = T, over = g.phase === 'gameOver';
    const won = (i) => over && !!(v.result && v.result.players && v.result.players[i] && v.result.players[i].won);
    const cols = v.seats.map((seat, i) => ({ i, name: T.name(i), win: won(i) }));
    const open = ctx.ui.sheet == null ? over : ctx.ui.sheet;
    const toggle = () => { ctx.ui.sheet = !open; ctx.rerender(); if (!open) intoSight('tsheet'); };
    if (bridgeSheetShown(g)) {
      return h('div', { class: 'rsheetbox tsheet' },
        h('div', { class: 'rbtns' }, h('button', { type: 'button', class: 'rsort', 'aria-expanded': String(!!open), onclick: toggle }, open ? 'Hide the Score Sheet' : 'Score Sheet')),
        open ? bridgeSheet(T) : null);
    }
    const box = sheetToggle(g.game, open, toggle, () => sheetEl(g.game, v.rounds, cols));
    box.classList.add('tsheet');
    return box;
  }
  // What a button in the panel at a hand's end has just opened under itself is brought into sight:
  // the panel scrolls, on a phone, and the button may be at its foot. (In Bridge, with the four
  // hands showing, Score Sheet opened below the foot of the panel and nothing was seen to happen.)
  function intoSight(cls) {
    const el = document.querySelector('.felt > .panel .' + cls);
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: stillOnly() ? 'auto' : 'smooth' });
  }

  // ---------- Contract Bridge's score sheet ----------
  // Laid out the way each method is scored: a rubber above and below the line, Chicago in its sets
  // of four deals with the vulnerability and the part scores carried, duplicate a line for each
  // deal (or board) with the running totals. It reads the deals the game keeps (g.history); a game
  // saved before that was kept starts its sheet part-way, and what came before shows as one line.
  const bridgeSheetShown = (g) => g.game === 'bridge' && g.style === 'contract' && !!(g.history && g.history.length);
  function bridgeSheet(T) {
    const { g, seated, me } = T, H = g.history;
    const a = seated ? me % 2 : 0, b = 1 - a;
    const side = (t) => (seated ? (t === a ? 'We' : 'They') : t === 0 ? 'N–S' : 'E–W');
    const pairNames = (t) => `${T.name(t)} & ${T.name(t + 2)}`;
    const head = (t) => h('th', { scope: 'col', title: pairNames(t) }, side(t));
    const vulText = (v) => (v[0] && v[1] ? 'Both' : v[a] ? side(a) : v[b] ? side(b) : 'None');
    const contractBits = (e) => (e.contract
      ? [bidText(e.contract.level, e.contract.strain), e.contract.doubled ? h('span', { class: 'dbltag' }, e.contract.doubled === 2 ? '××' : '×') : null,
        ' ', bridge.COMPASS[e.declarer][0], ' ', h('b', { class: e.diff < 0 ? 'down' : '' }, e.diff === 0 ? '=' : e.diff > 0 ? '+' + e.diff : '−' + -e.diff)]
      : [h('span', { class: 'dimtx' }, 'Passed Out')]);
    const contractCell = (e) => h('td', { class: 'c' }, contractBits(e));
    const num = (x) => (x ? fmt(x) : '');
    // Whatever the sheet does not show (deals from before it was kept), as a line of its own.
    const sum = (list) => list.reduce((t, e) => [t[0] + e.score[0], t[1] + e.score[1]], [0, 0]);
    const all = sum(H), earlier = [g.scores[0] - all[0], g.scores[1] - all[1]];
    const earlierRow = (cols) => (earlier[0] || earlier[1]
      ? h('tr', { class: 'earlier' }, h('th', { scope: 'row', class: 'k', colspan: cols }, 'Earlier Deals'), h('td', null, num(earlier[a])), h('td', null, num(earlier[b]))) : null);
    const totalRow = (label, cols, pts) => h('tr', null, h('th', { scope: 'row', class: 'k', colspan: cols }, label), h('td', null, fmt(pts[a])), h('td', null, fmt(pts[b])));
    const wrap = (cls, ...kids) => h('div', { class: 'rsheetwrap' }, h('table', { class: 'bsheet ' + cls }, kids));

    if (g.scoring === 'rubber') {
      // The rubber of the latest deal, as it would be written on paper: everything above the line
      // piled up from it, the trick scores below it game by game, and a line under each game won.
      const no = H[H.length - 1].rubberNo;
      const deals = H.filter((e) => e.rubberNo === no);
      const label = (it, e) => (it.what === 'insult' ? (e.contract.doubled === 2 ? 'Redoubled, Made' : 'Doubled, Made')
        : it.what === 'slam' ? (e.contract.level === 7 ? 'Grand Slam' : 'Small Slam')
          : { contract: '', over: 'Overtricks', under: 'Undertricks', honours: 'Honours', rubber: 'Rubber' }[it.what] || '');
      const above = [[], []], below = [];
      for (const e of deals) {
        const game = below[e.gameNo - 1] || (below[e.gameNo - 1] = { items: [[], []], won: null });
        for (const it of e.items || []) (it.line === 'above' ? above : game.items)[it.team].push({ pts: it.pts, what: label(it, e) });
        if (e.game != null) game.won = e.game;
      }
      const cell = (x) => h('td', null, x ? [x.what ? h('small', null, x.what) : null, fmt(x.pts)] : null);
      const rows = [];
      const up = Math.max(above[0].length, above[1].length);
      for (let k = up - 1; k >= 0; k--) rows.push(h('tr', null, cell(above[a][k]), cell(above[b][k])));
      if (!up) rows.push(h('tr', { class: 'blank' }, h('td', null), h('td', null)));
      let lined = false; // the line goes over the first row below it (a rubber resumed mid-way may start at game 2)
      below.forEach((game, k) => {
        if (!game) return;
        const n = Math.max(game.items[0].length, game.items[1].length); // a passed-out deal leaves a game with nothing in it
        for (let j = 0; j < n; j++) { rows.push(h('tr', { class: lined ? '' : 'line' }, cell(game.items[a][j]), cell(game.items[b][j]))); lined = true; }
        if (game.won != null) rows.push(h('tr', { class: 'gameline' }, h('td', { colspan: 2 }, `Game ${k + 1} to ${side(game.won)}`)));
      });
      if (!lined) rows.push(h('tr', { class: 'line blank' }, h('td', null), h('td', null)));
      const mine = sum(deals);
      const before = [...new Set(H.map((e) => e.rubberNo))].filter((x) => x != null && x !== no);
      const won = (x) => { const e = H.find((d) => d.rubberNo === x && d.rubberWon != null); return e ? e.rubberWon : null; };
      return h('div', null,
        wrap('rubber',
          h('thead', null, h('tr', null, head(a), head(b))),
          h('tbody', null, rows),
          h('tfoot', null, h('tr', null, h('td', { class: won(no) === a ? 'win' : '' }, fmt(mine[a])), h('td', { class: won(no) === b ? 'win' : '' }, fmt(mine[b]))))),
        h('p', { class: 'bsnote' }, `Rubber ${no}${won(no) != null ? `: ${side(won(no))} Won` : ', So Far'}. Tricks bid and made go below the line, everything else above it.`),
        before.length || earlier[0] || earlier[1] ? wrap('',
          h('thead', null, h('tr', null, h('th', { class: 'k', scope: 'col' }, 'Rubber'), head(a), head(b))),
          h('tbody', null, earlierRow(1), before.map((x) => { const t = sum(H.filter((e) => e.rubberNo === x)); return h('tr', null, h('th', { scope: 'row', class: 'k' }, x + (won(x) != null ? ' · ' + side(won(x)) : '')), h('td', null, fmt(t[a])), h('td', null, fmt(t[b]))); }),
            h('tr', null, h('th', { scope: 'row', class: 'k' }, no), h('td', null, fmt(mine[a])), h('td', null, fmt(mine[b])))),
          h('tfoot', null, totalRow('Total', 1, g.scores))) : null);
    }

    if (g.scoring === 'four') {
      // Chicago: each set of four deals with the vulnerability it was played at, what each side
      // scored, and the part scores carried towards game; then the set's total.
      const sets = [...new Set(H.map((e) => e.chicagoNo))];
      return wrap('chicago',
        h('thead', null, h('tr', null, h('th', { class: 'k', scope: 'col' }, 'Deal'), h('th', { class: 'k', scope: 'col' }, 'Vul'), h('th', { class: 'c', scope: 'col' }, 'Contract'), head(a), head(b))),
        h('tbody', null, earlierRow(3), sets.map((no) => {
          const deals = H.filter((e) => e.chicagoNo === no), t = sum(deals);
          return [
            h('tr', { class: 'set' }, h('th', { scope: 'rowgroup', colspan: 5 }, `Chicago ${no}`)),
            deals.map((e) => h('tr', null, h('th', { scope: 'row', class: 'k' }, (e.no - 1) % 4 + 1), h('td', { class: 'k' }, vulText(e.vul)),
              h('td', { class: 'c' }, contractBits(e),
                e.carry && (e.carry[0] || e.carry[1]) && (e.no - 1) % 4 !== 3 ? h('small', null, `Part Scores ${e.carry[a]}–${e.carry[b]}`) : null,
                e.game != null ? h('small', { class: 'gold' }, `Game, ${e.bonus}`) : (e.items || []).some((it) => it.what === 'part') ? h('small', { class: 'gold' }, 'Part Score, 100') : null),
              h('td', null, num(e.score[a])), h('td', null, num(e.score[b])))),
            h('tr', { class: 'sub' }, h('th', { scope: 'row', class: 'k', colspan: 3 }, deals.length === 4 || (g.chicago && no !== g.chicago.no) ? `Chicago ${no}` : `Chicago ${no}, So Far`), h('td', null, fmt(t[a])), h('td', null, fmt(t[b]))),
          ];
        })),
        h('tfoot', null, totalRow('Total', 3, g.scores)));
    }

    // Duplicate: a line for each deal or board, with its vulnerability, and the totals as they ran.
    const run = earlier.slice();
    return wrap('dup',
      h('thead', null, h('tr', null, h('th', { class: 'k', scope: 'col' }, g.scoring === 'duplicate' ? 'Board' : 'Deal'), h('th', { class: 'k', scope: 'col' }, 'Vul'), h('th', { class: 'c', scope: 'col' }, 'Contract'), head(a), head(b))),
      h('tbody', null, earlierRow(3), H.map((e) => {
        run[0] += e.score[0]; run[1] += e.score[1];
        const pts = (t) => h('td', null, num(e.score[t]) || '\u00a0', h('small', null, fmt(run[t]))); // the deal's score, the running total under it
        return h('tr', null, h('th', { scope: 'row', class: 'k' }, e.board || e.no), h('td', { class: 'k' }, vulText(e.vul)), contractCell(e), pts(a), pts(b));
      })),
      h('tfoot', null, totalRow('Total', 3, g.scores)));
  }

  // A table of scores is read from the top: the leader first, after every hand and not only the
  // last. From the second hand on each line says how that player's place moved with the hand just
  // played, an arrow up or down, worked out from the score sheet the table keeps (v.rounds: what
  // each seat's score moved by, hand by hand). Players level on score share a place.
  // rows: [{ i: the seat, n: the score they are ranked on }]; low: the lowest score leads.
  function placed(T, rows, low) {
    const way = low ? 1 : -1, R = T.v.rounds;
    rows.sort((a, b) => way * (a.n - b.n) || a.i - b.i);
    if (R && R.length >= 2 && (T.g.phase === 'handOver' || T.g.phase === 'gameOver')) {
      const totals = (hands) => rows.map((r) => { let t = 0; for (let k = 0; k < hands; k++) t += (R[k] && R[k][r.i]) || 0; return t; });
      const places = (tot) => tot.map((x) => 1 + tot.filter((y) => way * (y - x) < 0).length);
      const was = places(totals(R.length - 1)), now = places(totals(R.length));
      rows.forEach((r, k) => { r.move = was[k] - now[k]; });
    }
    return rows;
  }
  // The arrow's cell, first on the line; null where the table has no places to compare yet.
  function moveEl(rows, r) {
    if (!rows.some((x) => x.move !== undefined)) return null;
    const by = Math.abs(r.move || 0), said = by ? `${r.move > 0 ? 'Up' : 'Down'} ${plural(by, 'Place')}` : null;
    return h('td', { class: 'pmove' }, by ? h('span', { class: r.move > 0 ? 'up' : 'down', role: 'img', 'aria-label': said, title: said }, (r.move > 0 ? '\u25b2' : '\u25bc') + (by > 1 ? by : '')) : null);
  }

  function standings(T, rows, unit) { // rows: [{label, value, win, extra}], and a place moved (see placed)
    return h('table', { class: 'scores' }, rows.map((r) =>
      h('tr', { class: r.win ? 'win' : '' }, moveEl(rows, r), h('td', null, r.label), r.extra != null ? h('td', { class: 'num dimtx' }, r.extra) : null, h('td', { class: 'num nobr' }, r.value, unit ? ' ' + (/^[−+-]?1$/.test(String(r.value)) ? unit.replace(/s$/, '') : unit) : ''))));
  }

  // Buttons shown when a hand or the whole game has finished. shareText, when there is something
  // worth telling people, adds a Share Result button for the player it is about.
  function endControls(T, nextLabel, shareText) {
    const { g, v, ctx } = T;
    const share = shareText && T.seated ? button('Share Result', () => ctx.share(shareText)) : null;
    if (g.phase === 'handOver') {
      return T.seated || v.host ? [button(nextLabel, () => ctx.send({ type: 'next' }), 'primary'), share] : null;
    }
    return [
      v.host ? button('Play Again', () => ctx.send({ type: 'again', day: localDay() }), 'primary') : h('span', { class: 'wait' }, `Waiting for ${v.hostName || 'the host'}`),
      v.host && !ctx.local ? button('Change Players or Rules', () => ctx.send({ type: 'lobby' })) : null,
      share,
      // When a game is over, and only where the site has been given a tip page.
      ctx.tip && ctx.tip() ? h('a', { class: 'btn tipbtn', href: ctx.tip(), target: '_blank', rel: 'noopener noreferrer' }, 'Show Your Appreciation: Buy Me a Coffee \u2615') : null,
    ];
  }

  // ---------- Hearts ----------

  // A claim, Hearts and Bridge: offered on your lead only when your cards must take every trick left.
  // (On a touch screen it shares its row with the Play button, so it is said shorter and the line
  // that explains it is left to its title: see renderTable.)
  function claimButton(T) {
    const n = T.g.hand.length, why = 'These cards take every trick left, whatever anyone holds.';
    if (isTouch()) return h('button', { class: 'btn claimbtn', type: 'button', title: why, 'aria-label': n === 1 ? 'Claim the Last Trick' : `Claim the Last ${n} Tricks`, onclick: () => T.ctx.act({ type: 'claim' }) }, n === 1 ? 'Claim the Last Trick' : `Claim the Last ${n}`);
    return h('div', { class: 'actions claimrow' },
      button(n === 1 ? 'Claim the Last Trick' : `Claim the Last ${n} Tricks`, () => T.ctx.act({ type: 'claim' })),
      h('span', { class: 'hint' }, why));
  }
  // After a claim: who claimed, and the hand they claimed with, face up.
  function claimShown(T, claim, order) {
    if (!claim) return null;
    const who = claim.by != null ? claim.by : claim.seat, dummy = claim.by != null && claim.by !== claim.seat;
    return h('div', { class: 'sleft' }, h('div', { class: 'sgroup wide' },
      `${T.name(who)} Claimed the Last ${claim.tricks} Tricks${dummy ? ' With Dummy\u2019s Cards' : ''}`,
      h('div', { class: 'scards' }, (order ? sortShown(claim.hand, order) : claim.hand).map((x) => cardEl(x, 'mini')))));
  }

  // Hearts passing: how many seats to the left each pass goes, its arrow, and its words.
  const PASS_WAY = { left: [1, '←', 'Left'], right: [-1, '→', 'Right'], across: [2, '↑', 'Across'], left2: [2, '←←', 'Two Places Left'], right2: [-2, '→→', 'Two Places Right'] };

  function heartsUI(T) {
    const { g, v, me, seated, ctx, n } = T, ui = ctx.ui;
    const way = PASS_WAY[g.passDir] || [0, '', ''], off = (way[0] + n) % n;
    const out = { felt: [], plates: {}, info: [`Hand ${g.handNo} \u00b7 To ${g.opts.target}`], prompt: '', controls: null, hand: null, panel: null };
    const myTurn = seated && g.phase === 'play' && g.turn === me;
    // Where the table shows them: the penalty cards a player has taken this hand, as small face-up
    // cards, the spades first and then the hearts from the lowest.
    const pens = (i) => {
      const cards = g.takenPen && g.phase !== 'pass' ? g.takenPen[i] : null;
      if (!cards || !cards.length) return null;
      const shown = cards.slice().sort((a, b) => (a[1] === 'H') - (b[1] === 'H') || C.rv(a) - C.rv(b));
      return h('div', { class: 'pens', title: 'Penalty Cards Taken This Hand' }, shown.map((c) =>
        h('span', { class: 'pen s' + c[1] + (c[1] === 'S' ? ' big' : '') + (T.isNew('pen' + g.handNo + c) ? ' enter' : '') },
          h('b', null, c[0] === 'T' ? '10' : c[0]), h('i', null, SYM[c[1]]))));
    };
    for (let i = 0; i < n; i++) {
      out.plates[i] = {
        sub: [pts(g.scores[i]), g.handPoints[i] && g.phase !== 'handOver' && g.phase !== 'gameOver' ? h('span', { class: 'plus' }, ` ${signed(g.handPoints[i])}`) : null,
          g.phase === 'pass' && g.waitingOn.includes(i) && !(seated && i === me) ? h('span', { class: 'choosing' }, ' \u00b7 Choosing') : null], // (still choosing the cards to pass)
        cls: (g.turn === i ? 'turn ' : '') + (g.phase === 'pass' && g.waitingOn.includes(i) ? 'thinking' : ''),
        badges: i === g.dealer ? [{ t: 'Dealer', title: 'Dealer', cls: 'word' }] : [],
        extra: [backsEl(g.counts[i], false, g.phase === 'play' || g.phase === 'handOver'), pens(i)],
      };
    }
    // Our own penalty cards lie where our seat would be, at the near edge of the table.
    if (seated && g.takenPen && g.takenPen[me].length) out.felt.push(h('div', { class: 'mypens' }, h('span', null, 'You Took'), pens(me)));
    // Hearts being broken is heard, once, by everyone at the table who was there when it happened.
    let cracked = false;
    if (ctx.ui.hbHand !== g.handNo) { ctx.ui.hbHand = g.handNo; ctx.ui.hbWas = !!g.heartsBroken; }
    else if (g.heartsBroken && !ctx.ui.hbWas) { ctx.ui.hbWas = true; ctx.ui.hbAt = Date.now(); shatter(); }
    if (ctx.ui.hbAt && Date.now() - ctx.ui.hbAt < 1200) cracked = true;
    if (g.heartsBroken && g.phase === 'play') out.info.push(h('span', { class: 'tag' + (cracked ? ' crack' : '') }, rich('♥ Broken')));
    out.felt.push(...trickEls(T, g.trick, g.trickWinner));

    if (g.phase === 'pass') {
      const arrow = way[1];
      out.felt.push(h('div', { class: 'note' }, `Pass ${plural(g.passCount, 'Card')} ${way[2]} ${arrow}`));
      if (!seated) out.prompt = 'Players Are Choosing Cards to Pass';
      else if (g.passed) {
        // The cards chosen stand raised in the hand, and can be taken back while anyone is still choosing.
        const mine = g.passing || [];
        out.prompt = 'Waiting for the Others to Pass';
        out.hand = handEl(g.hand, { selected: mine });
        out.controls = [button('Change Cards', () => { ui.sel = mine.slice(); ctx.act({ type: 'unpass' }); })];
      }
      else {
        out.asked = true; // everyone passes at once: the table is waiting on us
        ui.sel = ui.sel.filter((c) => g.hand.includes(c)).slice(0, g.passCount);
        out.prompt = `Choose ${plural(g.passCount, 'Card')} to Pass ${way[2]} to ${v.seats[(me + off) % n].name}`;
        const ready = ui.sel.length === g.passCount;
        out.controls = [button(`Pass ${arrow}  ${ui.sel.length}/${g.passCount}`, () => {
          const cards = ui.sel.slice(); ui.sel = [];
          ctx.act({ type: 'pass', cards });
        }, 'primary', !ready)];
        out.hand = handEl(g.hand, {
          selected: ui.sel,
          onTap: (c) => {
            if (ui.sel.includes(c)) ui.sel = ui.sel.filter((x) => x !== c);
            else if (ui.sel.length < g.passCount) ui.sel.push(c);
            ctx.rerender();
          },
        });
      }
    } else if (g.phase === 'play') {
      if (myTurn) {
        // (The 3♣ with five players, who play without the 2♣. A game from before `opening` has none.)
        const opening = g.opening !== undefined ? g.opening : g.legal.length === 1 && g.legal[0] === '2C' ? '2C' : null;
        // (Hearts that may not be led yet are dimmed in the hand: the prompt says why.)
        const unbroken = !g.heartsBroken && g.hand.some((c) => c[1] === 'H' && !g.legal.includes(c));
        if (!g.trick.length) out.prompt = opening ? rich(`Your Lead: The ${C.label(opening)} Starts`) : unbroken ? rich('Your Lead: ♥ Not Broken') : 'Your Lead';
        else {
          const st = g.trick[0].card[1], follow = g.hand.some((c) => c[1] === st);
          out.prompt = follow ? ['Your Turn: Follow ', h('span', { class: 's' + st }, SYM[st])] : ['Your Turn: No ', h('span', { class: 's' + st }, SYM[st]), ', Play Anything'];
        }
      } else if (g.turn != null) out.prompt = `Waiting for ${v.seats[g.turn].name}`;
      else if (g.trickWinner != null) out.prompt = `${T.name(g.trickWinner)} ${g.trickWinner === v.you ? 'Take' : 'Takes'} the Trick`;
      if (myTurn) out.play = { legal: g.legal, go: (card) => ctx.act({ type: 'play', card }) };
      else if (seated) out.waitPlay = g.turn != null ? `Waiting for ${v.seats[g.turn].name}` : g.trickWinner != null ? `${T.name(g.trickWinner)} ${g.trickWinner === v.you ? 'Take' : 'Takes'} the Trick` : 'Waiting';
      if (g.mayClaim) out.controls = [claimButton(T)];
      if (seated) {
        // For the first trick, the cards this player was passed are outlined in the hand, and a line
        // above it says what they were and who passed them.
        const got = g.received || [];
        out.hand = handEl(g.hand, {
          legal: myTurn ? g.legal : null, selected: myTurn && lifting(ui) ? ui.sel : null, marks: got,
          onTap: myTurn ? (c) => tapToPlay(T, c, out.play.go) : null,
        });
        if (got.length) {
          const from = (me - off + n) % n;
          const shown = got.slice().sort((a, b) => 'SHCD'.indexOf(a[1]) - 'SHCD'.indexOf(b[1]) || C.rv(a) - C.rv(b));
          T.say(`${v.seats[from].name} Passed You: ${shown.map(cardName).join(', ')}`, `pass${g.handNo}`); // (heard, once, as they arrive)
          out.hand = h('div', { class: 'handwrap' },
            h('div', { class: 'handkey' }, 'You Were Passed',
              h('span', { class: 'passed' }, shown.map((c) => h('span', { class: 'pen s' + c[1] }, h('b', null, c[0] === 'T' ? '10' : c[0]), h('i', null, SYM[c[1]])))),
              `by ${v.seats[from].name}`), out.hand);
        }
      }
    } else {
      const over = g.phase === 'gameOver';
      const rows = v.seats.map((s, i) => ({ label: T.name(i), extra: signed(g.handResult.points[i]), value: g.scores[i], win: over && g.winners.includes(i), i, n: g.scores[i] }));
      placed(T, rows, true); // the fewest points lead
      const r = g.handResult, moon = r.moon, how = r.how || g.opts.moonScore;
      const exact = (r.exact || []).map((i) => `${T.name(i)} ${i === v.you ? 'Land' : 'Lands'} on ${g.opts.target} Exactly: Back to ${g.scores[i]}`);
      out.panel = h('div', { class: 'panel' },
        h('h2', null, over ? 'Game Over' : `Hand ${g.handNo}`),
        moon != null ? h('p', { class: 'gold' }, `${T.name(moon)} Shot the ${r.sun ? 'Sun, Every Trick' : 'Moon'}!` + (how === 'self' ? ` ${moon === v.you ? 'Your' : 'Their'} Score Goes Down Instead` : '')) : null,
        exact.map((line) => h('p', null, line)),
        r.tie ? h('p', null, 'A Tie for the Fewest Points: Another Hand Is Played') : null,
        g.handResult.early ? h('p', null, `Every Penalty Card Was Taken, So the Hand Ended With ${plural(g.handResult.early, 'Trick')} Unplayed`) : null,
        claimShown(T, g.claim),
        tookLines(T),
        over ? h('p', null, `${g.winners.map(T.name).join(' and ')} ${g.winners.length > 1 || g.winners[0] === v.you ? 'Win' : 'Wins'} With the Fewest Points`) : null,
        standings(T, rows, 'Pts'));
      out.prompt = over ? 'Game Over' : 'Hand Finished';
      let tell = null;
      if (over && seated) {
        const place = 1 + g.scores.filter((x) => x < g.scores[me]).length;
        tell = g.winners.includes(me) ? `I won at Hearts with ${g.scores[me]} points, the fewest at the table.` : `I came ${ordinal(place)} of ${n} at Hearts with ${g.scores[me]} points.`;
      } else if (moon === v.you) tell = r.sun ? 'I shot the sun at Hearts: every trick in one hand.' : 'I shot the moon at Hearts: every penalty card in one hand.';
      out.controls = endControls(T, 'Deal Next Hand', tell);
    }
    // A hand with a pass in it says over the cards, through the first trick, what was passed. The
    // line keeps its room from the pass to the last trick, so the table does not shift as it comes
    // and goes (a hand kept as dealt has no such line, and no room for one).
    if (g.phase === 'pass') ctx.ui.hkHand = g.handNo;
    if (seated && out.hand && ctx.ui.hkHand === g.handNo && (g.phase === 'pass' || g.phase === 'play') && !out.hand.classList.contains('handwrap')) {
      out.hand = h('div', { class: 'handwrap' },
        h('div', { class: 'handkey hold', 'aria-hidden': 'true' }, '\u00a0', h('span', { class: 'passed' }, h('span', { class: 'pen sS' }, h('b', null, 'A'), h('i', null, SYM.S)))), out.hand);
    }
    // The Pass button's row keeps its room too, as bare felt, once the cards are passed and (with a
    // mouse, which has no Play button) through the tricks: see renderTable.
    if (seated) out.hold = 'row';
    return out;
  }

  // The end of a hand of Hearts: what each player took, at this table's own card points ("Q♠ 13 ·
  // 4 Hearts 4"). Hearts are counted together, any other card worth something is named.
  function tookLines(T) {
    const g = T.g;
    if (!g.took) return null;
    const rows = g.took.map((cards, i) => {
      const hearts = cards.filter(([c]) => c[1] === 'H'), rest = cards.filter(([c]) => c[1] !== 'H');
      const hp = hearts.reduce((t, x) => t + x[1], 0);
      const bits = rest.map(([c, p]) => [cardText(c), c === 'TC' && !p ? ' Doubles' : ` ${minus(p)}`]);
      if (hearts.length) bits.unshift([plural(hearts.length, 'Heart'), hp !== hearts.length ? ` ${minus(hp)}` : '']);
      return h('div', { class: 'tookrow' }, h('b', null, T.name(i)), ' ', bits.length ? bits.map((b, k) => [k ? ' \u00b7 ' : '', b]) : h('span', { class: 'dimtx' }, 'No Point Cards'));
    });
    return h('div', { class: 'took' }, rows);
  }

  // ---------- Bridge ----------

  function auctionEl(T) {
    const { g, me, v } = T;
    const n = T.n;
    const order = Array.from({ length: n }, (_, k) => (me + k + 1) % n); // clockwise from my left, ending with me
    const heads = order.map((seat) => h('div', { class: 'ahead' + (g.style === 'contract' && g.vul[seat % 2] ? ' vul' : ''), role: 'columnheader' }, T.name(seat)));
    const calls = new Array(order.indexOf(g.dealer)).fill(null).concat(g.auction.map((a) => a.call));
    if (g.phase === 'auction') calls.push('?');
    // To a screen reader a table, a row for each round of the bidding and a column for each player,
    // each call in words ("1 No Trump", not "1NT").
    const cell = (c) => h('div', { class: 'acell', role: 'cell' }, c == null ? '' : c === '?' ? h('span', { class: 'pulse', 'aria-hidden': 'true' }, '…')
      : [h('span', { 'aria-hidden': 'true' }, callEl(c)), h('span', { class: 'vh' }, callName(c))]);
    const rows = [];
    for (let i = 0; i < calls.length; i += n) rows.push(h('div', { class: 'arow', role: 'row' }, calls.slice(i, i + n).map(cell)));
    return h('div', { class: 'auction', role: 'table', 'aria-label': 'The Bidding', style: { '--an': n } }, h('div', { class: 'arow', role: 'row' }, heads), rows);
  }

  // On another player's call the box stays, greyed, at the level the bidding has reached, so the
  // table does not jump each time the call comes round. (waiting: whose call it is.)
  function bidBox(T, waiting) {
    const { g, ctx } = T, ui = ctx.ui;
    let legal = g.legalCalls;
    if (!legal) {
      const last = g.auction.slice().reverse().find((a) => bridge.isBid(a.call));
      legal = ['P'];
      for (let r = last ? bridge.bidRank(last.call) + 1 : 0; r < 35; r++) legal.push((Math.floor(r / 5) + 1) + bridge.STRAINS[r % 5]);
    }
    const bids = legal.filter(bridge.isBid);
    const minLevel = bids.length ? Number(bids[0][0]) : 8;
    if (!(ui.level >= minLevel && ui.level <= 7)) ui.level = Math.min(minLevel, 7);
    // A call is chosen first and only made when confirmed, so a slip of the finger on the wrong
    // suit (or on Pass) can be put right before the table sees it.
    if (ui.bid && !legal.includes(ui.bid)) ui.bid = null;
    const choose = (c) => { ui.bid = ui.bid === c ? null : c; ctx.rerender(); };
    const confirm = () => { const c = ui.bid; ui.bid = null; ctx.act({ type: 'call', call: c }); };
    const pick = (el, c) => { el.setAttribute('aria-pressed', String(ui.bid === c)); if (ui.bid === c) el.classList.add('on'); return el; };
    const chosen = ui.bid, named = { P: 'Pass', X: 'Double', XX: 'Redouble' };
    // (To a screen reader: the level chosen is a pressed button in a row named Level, and each bid
    // is named in words, "1 Club", as is the button that makes it.)
    const go = waiting ? button(waiting, null, 'primary confirm', true)
      : button(!chosen ? 'Choose a Call' : named[chosen] ? 'Confirm ' + named[chosen] : ['Bid ', bidText(chosen[0], chosen[1])], confirm, 'primary confirm', !chosen);
    if (!waiting && chosen && !named[chosen]) go.setAttribute('aria-label', 'Bid ' + bidName(chosen[0], chosen[1]));
    return h('div', { class: 'bidbox' },
      h('div', { class: 'brow', role: 'group', 'aria-label': 'Level' }, [1, 2, 3, 4, 5, 6, 7].map((lv) =>
        h('button', { type: 'button', class: 'bid lvl' + (lv === ui.level ? ' on' : ''), 'aria-pressed': String(lv === ui.level), disabled: !!waiting || lv < minLevel, onclick: () => {
          // A new level keeps the suit already chosen, where that bid can be made.
          if (chosen && bridge.isBid(chosen)) ui.bid = g.legalCalls.includes(lv + chosen[1]) ? lv + chosen[1] : null;
          ui.level = lv; ctx.rerender();
        } }, lv))),
      h('div', { class: 'brow', role: 'group', 'aria-label': 'Bid' }, bridge.STRAINS.map((st) =>
        pick(h('button', { type: 'button', class: 'bid strain s' + st, 'aria-label': bidName(ui.level, st), disabled: !!waiting || !legal.includes(ui.level + st), onclick: () => choose(ui.level + st) }, bidText(ui.level, st)), ui.level + st))),
      h('div', { class: 'brow' },
        pick(button('Pass', () => choose('P'), 'pass', !!waiting), 'P'),
        g.style === 'contract' ? pick(button('Double', () => choose('X'), 'dbl', !!waiting || !legal.includes('X')), 'X') : null,
        g.style === 'contract' ? pick(button('Redouble', () => choose('XX'), 'rdbl', !!waiting || !legal.includes('XX')), 'XX') : null),
      h('div', { class: 'brow' }, go));
  }

  // The end of a deal of Contract Bridge or Minibridge: how its score was made, from the deal as the
  // score sheet keeps it ("Tricks 120 · Overtrick 30 · Insult 50 · Game 300 = 500").
  function scoreHow(T) {
    const g = T.g, e = g.history && g.history[g.history.length - 1];
    if (g.style !== 'contract' || !e || !e.contract || e.no !== g.dealNo || e.diff == null) return null;
    const c = e.contract, team = e.declarer % 2, vul = !!e.vul[team];
    const p = bridge.scoreParts(c.level, c.strain, c.doubled, vul, 6 + c.level + e.diff);
    const sheet = !!(g.rubber || g.chicago); // (rubber and Chicago: the game and part-score bonuses are said on lines of their own)
    if (!p.made) return h('p', { class: 'dimtx bscore' }, `${plural(-p.diff, 'Undertrick')}${c.doubled ? (c.doubled === 2 ? ', Redoubled' : ', Doubled') : ''}${vul ? ', Vulnerable' : ''}: ${fmt(p.under)} to the Defenders`);
    const parts = [['Tricks', p.trick], [p.diff === 1 ? 'Overtrick' : 'Overtricks', p.over], ['Insult', p.insult], [c.level === 7 ? 'Grand Slam' : 'Small Slam', p.slam]];
    if (!sheet) parts.push(p.trick >= 100 ? ['Game', vul ? 500 : 300] : ['Part Score', 50]);
    const shown = parts.filter((x) => x[1]), total = shown.reduce((t, x) => t + x[1], 0);
    return h('p', { class: 'dimtx bscore' }, shown.map((x) => `${x[0]} ${fmt(x[1])}`).join(' \u00b7 ') + (shown.length > 1 ? ` = ${fmt(total)}` : ''));
  }
  // Once a deal is over, every hand may be seen: a button under the result shows them, as dealt.
  function allHands(T, order) {
    const { g, ctx } = T, ui = ctx.ui;
    if (!g.dealt) return null;
    const open = ui.allHands === g.dealNo;
    const toggle = () => { ui.allHands = open ? null : g.dealNo; ctx.rerender(); if (!open) intoSight('dealt'); };
    // (Each hand has the panel's whole width and closes up to fit it, thirteen cards in one row:
    // a row was as wide as its cards wanted, 390px in a panel of 357, and the last card was cut off.)
    return h('div', { class: 'rsheetbox dealt' },
      h('div', { class: 'rbtns' }, h('button', { type: 'button', class: 'rsort', 'aria-expanded': String(open), onclick: toggle }, open ? 'Hide the Hands' : g.n === 4 ? 'Show All Four Hands' : 'Show All the Hands')),
      open ? h('div', { class: 'sleft allhands' }, g.dealt.map((cards, i) => h('div', { class: 'sgroup wide' },
        T.name(i) + (g.style === 'contract' ? ` (${bridge.COMPASS[i]})` : '') + (i === g.declarer ? ' \u00b7 Declarer' : i === g.dummy ? ' \u00b7 Dummy' : ''),
        shedFan(sortShown(cards, order))))) : null); // (each hand overlapping in a row, as it is held)
  }

  // Minibridge: declarer, with dummy in view, chooses the strain and how high: a part score at the
  // one level, game (3NT, 4♥ or 4♠, 5♣ or 5♦) or a slam. Chosen first, made with the button beneath.
  const TARGETS = [['part', 'Part Score'], ['game', 'Game'], ['small', 'Small Slam'], ['grand', 'Grand Slam']];
  function contractPicker(T) {
    const { ctx } = T, ui = ctx.ui;
    const level = (st, t) => (t === 'part' ? 1 : t === 'game' ? bridge.GAME[st] : t === 'small' ? 6 : 7);
    const call = ui.mSt && ui.mTo ? level(ui.mSt, ui.mTo) + ui.mSt : null;
    const pick = (el, on) => { el.setAttribute('aria-pressed', String(on)); if (on) el.classList.add('on'); return el; };
    const play = button(call ? ['Play ', bidText(call[0], call[1])] : 'Choose a Contract', () => { ui.mSt = null; ui.mTo = null; ctx.act({ type: 'contract', call }); }, 'primary confirm', !call);
    if (call) play.setAttribute('aria-label', 'Play ' + bidName(call[0], call[1]));
    return h('div', { class: 'bidbox' },
      h('div', { class: 'brow', role: 'group', 'aria-label': 'Trumps' }, bridge.STRAINS.map((st) =>
        pick(h('button', { type: 'button', class: 'bid strain s' + st, 'aria-label': STRAIN_NAME[st], onclick: () => { ui.mSt = st; ctx.rerender(); } }, h('span', { class: 'ctext s' + st }, SYM[st])), ui.mSt === st))),
      // (Two by two on a phone, where four in a row do not fit.)
      // (Once a strain is chosen, each says what it comes to: "Game · 4♠ · 10 Tricks".)
      h('div', { class: sizes.narrow ? 'brow wrap' : 'brow', role: 'group', 'aria-label': 'Contract' }, TARGETS.map(([k, label]) => {
        const lv = ui.mSt ? level(ui.mSt, k) : null;
        const b = pick(button(lv ? [label, h('small', { class: 'tgt' }, bidText(lv, ui.mSt), ` \u00b7 ${6 + lv} Tricks`)] : label, () => { ui.mTo = k; ctx.rerender(); }), ui.mTo === k);
        if (lv) b.setAttribute('aria-label', `${label}: ${bidName(lv, ui.mSt)}, ${6 + lv} Tricks`);
        if (sizes.narrow) b.style.flexBasis = '40%';
        return b;
      })),
      h('div', { class: 'brow' }, play));
  }

  function partnerPicker(T) {
    const { g, ctx } = T, ui = ctx.ui;
    if (!ui.pSuit) ui.pSuit = g.trump || 'S';
    // (Where the table allows the bidder to call their own card, every card can be called.)
    const self = !!T.v.options && T.v.options.self === true;
    const held = (c) => !self && g.hand.includes(c);
    // The card offered first is the highest not in the hand, even where the bidder may call their own:
    // playing alone is chosen, never one tap away by default.
    if (!ui.pRank || held(ui.pRank + ui.pSuit)) { const ranks = 'AKQJT98765432'.split(''); ui.pRank = ranks.find((r) => !g.hand.includes(r + ui.pSuit)) || ranks.find((r) => !held(r + ui.pSuit)); }
    const card = ui.pRank + ui.pSuit;
    const alone = self && g.hand.includes(card);
    const go = button(alone ? ['Call the ', cardText(card), ': Play Alone'] : ['Call the ', cardText(card), ' as Partner'], () => ctx.act({ type: 'partner', card }), 'primary');
    go.setAttribute('aria-label', `Call the ${cardName(card)}${alone ? ': Play Alone' : ' as Partner'}`);
    return h('div', { class: 'bidbox' },
      h('div', { class: 'brow', role: 'group', 'aria-label': 'Suit' }, ['S', 'H', 'D', 'C'].map((st) =>
        h('button', { type: 'button', class: 'bid strain s' + st + (st === ui.pSuit ? ' on' : ''), 'aria-label': SUIT_NAME[st], 'aria-pressed': String(st === ui.pSuit), onclick: () => { ui.pSuit = st; ctx.rerender(); } }, SYM[st]))),
      h('div', { class: 'brow wrap', role: 'group', 'aria-label': 'Rank' }, 'AKQJT98765432'.split('').map((r) =>
        h('button', { type: 'button', class: 'bid rank' + (r === ui.pRank ? ' on' : ''), 'aria-label': RANK_NAME[r] || r, 'aria-pressed': String(r === ui.pRank), disabled: held(r + ui.pSuit), onclick: () => { ui.pRank = r; ctx.rerender(); } }, r === 'T' ? '10' : r))),
      h('div', { class: 'brow' }, go));
  }

  function dummyEl(T, canPlay) {
    const { g, me, ctx } = T, ui = ctx.ui;
    const rel = (g.dummy - me + 4) % 4, p = T.pos(g.dummy);
    const el = h('div', { class: `dummy rel${rel}${canPlay ? ' live' : ''}`, 'data-keys': '', style: { left: p.x + '%', top: p.y + '%' } },
      h('div', { class: 'dlabel' + (g.turn === g.dummy ? ' turn' : '') }, g.dummy === T.v.you ? 'You Are Dummy' : [T.v.seats[g.dummy].name, h('span', { class: 'dimtx' }, ' Dummy')]));
    for (const st of suitOrder(g.trump)) {
      const cards = g.dummyHand.filter((c) => c[1] === st).sort((a, b) => C.rv(b) - C.rv(a));
      if (!cards.length) continue;
      const row = h('div', { class: 'drow' });
      for (const c of cards) {
        const ok = canPlay && g.legal.includes(c);
        const ce = cardEl(c, 'mini' + (ok ? ' ok' : canPlay ? ' dim' : '') + (canPlay && ui.sel[0] === c ? ' sel' : ''));
        if (ok) {
          const go = () => tapToPlay(T, c, (card) => ctx.act({ type: 'play', card }));
          ce.addEventListener('click', go);
          pressable(ce, `${cardName(c)}, From Dummy`, go, { pressed: lifting(ui) ? ui.sel[0] === c : null });
        }
        row.append(ce);
      }
      el.append(row);
    }
    return el;
  }

  // A whole hand swapped (for Bridge's face-down hand or Tripoley's spare), or kept by everyone
  // who could have swapped: shown to the whole table for a moment, so nobody misses whether the
  // hands being played are the ones dealt. seat is null when nobody swapped.
  // (Heard, unless the log has a line that says as much, which is heard: quiet.)
  function swapNote(T, seat, title, sub, quiet) {
    const kept = seat == null;
    return h('div', { class: 'swapnote' + (kept ? ' kept' : '') + (T.isNew('swap' + T.g.dealNo + '/' + seat) ? ' enter' : ''), 'data-say': quiet ? null : `${title}. ${sub}` },
      h('span', { class: 'swapicon', 'aria-hidden': 'true' }, cardEl(null, 'tiny'), kept ? '\u2713' : '\u21c4', kept ? null : cardEl(null, 'tiny')),
      h('b', null, title), h('small', null, sub));
  }
  const swapTitle = (T, seat) => (seat === T.v.you ? 'You Swapped Your Hand' : `${T.v.seats[seat].name} Swapped Their Hand`);
  const swappedTag = () => h('div', { class: 'pill swap', title: 'Swapped Their Hand This Deal' }, '\u21c4 Swapped');

  function bridgeUI(T) {
    const { g, v, me, seated, ctx } = T;
    const sg = g.style === 'singapore', c = g.contract;
    const out = { felt: [], plates: {}, info: [`Deal ${g.dealNo}${g.deals ? ' of ' + g.deals : ''}`], prompt: '', controls: null, hand: null, panel: null };
    const rb = g.rubber, K = g.chicago; // K: Chicago's set of four deals
    if (rb) out.info = [`Rubber ${rb.no}${rb.of ? ' of ' + rb.of : ''}`];
    else if (K) out.info = [`Chicago ${K.no}${g.deals ? ' of ' + Math.ceil(g.deals / 4) : ''}`, `Deal ${K.deal} of 4`];
    else if (g.board) out.info = [`Board ${g.board}${g.deals && g.deals <= 16 ? ' of ' + g.deals : ''}`];
    const order = suitOrder(g.trump);
    const myAct = seated && g.actor === me;
    const teamName = (t) => (seated ? (me % 2 === t ? 'We' : 'They') : t === 0 ? 'N–S' : 'E–W');
    // The partner card is chosen afresh each deal (from this deal's trumps and hand), not where it was left last time.
    if (!(g.phase === 'partner' && myAct)) { ctx.ui.pSuit = null; ctx.ui.pRank = null; }
    if (!(g.phase === 'contract' && myAct)) { ctx.ui.mSt = null; ctx.ui.mTo = null; } // (Minibridge's contract, likewise)
    const contractEl = () => [bidText(c.level, c.strain), c.doubled ? h('span', { class: 'dbltag' }, c.doubled === 2 ? ' Redoubled' : ' Doubled') : null];
    // Singapore: the bidder calls a card and its holder is their partner, in secret until it is
    // played. Each player is told plainly where that leaves them; only the holder is told who.
    const called = sg ? g.partnerCard : null;
    const bidder = g.declarer != null ? v.seats[g.declarer].name : '';
    const iBid = seated && g.declarer === me;
    const iHold = !!called && seated && g.partner === me && !iBid;
    const shown = called && g.partner != null && !iHold ? g.partner : null; // the partner, once the card has been played
    const alone = !!called && !!g.alone; // the bidder called their own card: told to them at once, to the others once it is played
    const anyTrump = !!T.v.options && T.v.options.trumps === 'any'; // Singapore: trumps may be led at any time (a setting)

    // Each call is heard as it is made, "Bertie Bids 1 Club", "You Pass". (The pass that closes the
    // bidding is not: the contract is heard in its place.)
    if (g.phase === 'auction' || g.phase === 'partner') g.auction.slice(0, g.phase === 'partner' ? -1 : undefined).forEach((a, i) => T.say(`${T.name(a.seat)} ${callSaid(a.call, a.seat === v.you)}`, `call${g.dealNo}.${i}`));

    for (let i = 0; i < T.n; i++) {
      const badges = [];
      if ((g.phase === 'auction' || g.phase === 'swap' || g.phase === 'contract') && i === g.dealer) badges.push({ t: 'Dealer', title: 'Dealer', cls: 'word' });
      if (g.declarer === i) badges.push({ t: '★', title: 'Declarer', cls: 'gold' });
      if (g.dummy === i && g.phase !== 'auction') badges.push({ t: 'Dummy', title: 'Dummy', cls: 'word' }); // (in full: it was "Dm", its meaning in a tooltip no phone shows)
      // (Whose partner: "Partner" alone, at somebody else's seat, read as the partner of whoever was looking.)
      if (sg && g.partner === i) { const whose = iBid ? 'Your Partner' : `${bidder}’s Partner`; badges.push({ t: whose, title: whose, cls: 'word gold whose' }); }
      let sub;
      if (sg) sub = g.phase === 'auction' || g.phase === 'swap' ? plural(g.scores[i], 'Win') : `${plural(g.tricks[i], 'Trick')} · ${plural(g.scores[i], 'Win')}`;
      else sub = bridge.COMPASS[i] + (g.vul[i % 2] ? ' · Vul' : '') + (g.mini && g.points ? ` · ${pts(g.points[i])}` : ''); // (Minibridge: the points announced)
      out.plates[i] = {
        sub, badges, cls: (g.turn === i ? 'turn ' : '') + (!sg && g.vul[i % 2] ? 'vul' : ''),
        extra: g.dummy === i && g.dummyHand ? null : [g.swapped === i && g.phase !== 'handOver' && g.phase !== 'gameOver' ? swappedTag() : null, backsEl(g.counts[i], false, g.phase === 'play' || g.phase === 'handOver')],
      };
    }

    if (c && (g.phase === 'play' || g.phase === 'partner')) {
      const need = 6 + c.level;
      // Declarer's contract: "Bertie's 3♦ Doubled" (put after it, the name read as whoever doubled).
      const lines = [h('div', { class: 'big' }, h('small', null, iBid ? 'Your ' : `${bidder}\u2019s `), contractEl())];
      if (sg) {
        if (called) {
          if (alone) lines.push(h('div', { class: 'side' + (iBid ? ' mine' : '') }, iBid ? 'Your Own Card: You Play Alone' : `${bidder} Called Their Own Card: Alone`), seated && !iBid ? h('div', { class: 'dimtx' }, 'You Are Defending') : null);
          else if (iHold) lines.push(h('div', { class: 'side mine' }, `You Are ${bidder}’s Partner`), h('div', { class: 'dimtx' }, g.hand.includes(called) ? ['A Secret Until You Play the ', cardText(called)] : ['You Held the ', cardText(called)]));
          else if (shown != null) lines.push(h('div', { class: 'side' }, iBid ? 'Your Partner Is ' : `${bidder}’s Partner Is `, h('b', null, v.seats[shown].name)), seated && !iBid ? h('div', { class: 'dimtx' }, 'You Are Defending') : null);
          else lines.push(h('div', { class: 'side' }, iBid ? 'Your Partner Holds the ' : `${bidder}’s Partner Holds the `, cardText(called)), seated && !iBid ? h('div', { class: 'dimtx' }, 'You Are Defending') : null);
        }
        if (g.spare && called && g.partner == null && !alone) lines.push(h('div', { class: 'dimtx' }, 'It May Be in the Face-Down Hand'));
        // The tricks each side needs, and once this player can know who is on which side, how many
        // each has: the bidder's side to make the contract, the defence to beat it. While the partner
        // is a secret only the holder of the called card (and a bidder playing alone) can add them up.
        const known = !called ? false : alone || iHold || shown != null;
        const mate = alone ? null : iHold ? g.declarer : shown;
        const side = alone ? (iBid ? 'You, Alone' : `${bidder}, Alone`)
          : iHold ? `You & ${bidder}` : shown != null ? (iBid ? `You & ${v.seats[shown].name}` : `${bidder} & ${v.seats[shown].name}`)
            : iBid ? 'You & Your Partner' : `${bidder} & Partner`;
        if (known) {
          const got = g.tricks[g.declarer] + (alone ? 0 : g.tricks[iHold ? me : mate]), all = g.tricks.reduce((a, b) => a + b, 0);
          lines.push(h('div', { class: 'needs' }, h('span', null, side), h('b', null, ` ${got}/${g.need}`)), h('div', { class: 'needs' }, h('span', null, 'Defence'), h('b', null, ` ${all - got}/${g.defenceNeed}`)));
        } else {
          lines.push(h('div', { class: 'needs' }, h('span', null, side), h('b', null, side.includes('&') ? ` Need ${g.need}` : ` Needs ${g.need}`)), h('div', { class: 'needs' }, h('span', null, 'Defence'), h('b', null, ` Needs ${g.defenceNeed}`)));
        }
        if (g.trump && g.phase === 'play' && !anyTrump) lines.push(h('div', { class: 'dimtx' }, g.trumpBroken ? 'Trumps Broken' : 'Trumps Not Broken'));
      } else {
        const d = g.declarer % 2;
        const got = [g.tricks[0] + g.tricks[2], g.tricks[1] + g.tricks[3]];
        lines.push(h('div', null, `${teamName(d)} ${got[d]}/${need} · ${teamName(1 - d)} ${got[1 - d]}/${14 - need}`));
      }
      out.felt.push(h('div', { class: 'chipbox' }, lines));
    }
    if (!sg) {
      const a = seated ? me % 2 : 0, b = 1 - a;
      out.info.push(`${teamName(a)} ${fmt(g.scores[a])} · ${teamName(b)} ${fmt(g.scores[b])}`);
      // Rubber: games won, and the part scores towards the next game.
      if (rb) out.info.push(`Games ${rb.games[a]}–${rb.games[b]}`, rb.below[a] || rb.below[b] ? `Below the Line ${rb.below[a]}–${rb.below[b]}` : null);
      // Chicago: the part scores carried towards game.
      if (K && (K.below[a] || K.below[b])) out.info.push(`Part Scores ${K.below[a]}–${K.below[b]}`);
    }

    // Three-handed Singapore: the fourth hand, face down and out of play until the deal is over.
    if (g.spare && g.phase !== 'handOver' && g.phase !== 'gameOver') {
      out.felt.push(h('div', { class: 'fdhand' }, h('span', { class: 'card back tiny' }),
        h('span', null, 'Face-Down Hand', g.swapped != null ? h('small', null, g.swapped === v.you ? ' · Your Old Hand' : ` · ${T.name(g.swapped)} Swapped`) : null)));
    }

    if (g.phase === 'swap') {
      out.felt.push(h('div', { class: 'note wrap' }, 'Before the bidding each player in turn may swap their whole hand for the face-down one, unseen. Only one swap is allowed.'));
      if (myAct) {
        out.prompt = 'Keep Your Hand, or Swap It for the Face-Down Hand?';
        out.controls = [
          button('Keep My Hand', () => ctx.act({ type: 'swap', take: false }), 'primary'),
          button('Swap Hands', () => ctx.act({ type: 'swap', take: true })),
        ];
      } else out.prompt = `Waiting for ${v.seats[g.turn].name} to Keep or Swap`;
      if (seated) out.hand = handEl(g.hand, { order });
    } else if (g.phase === 'auction') {
      out.felt.push(auctionEl(T));
      // Each turn in the bidding starts afresh: nothing chosen, at the lowest level a bid can be made.
      if (g.swapShow && g.swapped != null) {
        out.felt.push(swapNote(T, g.swapped, swapTitle(T, g.swapped), g.swapped === v.you ? 'You took the face-down hand, unseen. Nobody else may swap this deal.' : 'They took the face-down hand, unseen. Nobody else may swap this deal.', true));
        out.prompt = swapTitle(T, g.swapped);
      } else if (g.swapShow) {
        out.felt.push(swapNote(T, null, 'Nobody Swapped', 'Everyone kept the hand they were dealt. The face-down hand stays unseen.'));
        out.prompt = 'Nobody Swapped';
        ctx.ui.bid = null; ctx.ui.level = null;
      } else if (myAct) { out.prompt = 'Your Call'; out.controls = [bidBox(T)]; } else {
        out.prompt = `Waiting for ${v.seats[g.turn].name} to Call`;
        // (Kept on the screen, so the table does not jump each time the call comes round.)
        ctx.ui.bid = null; ctx.ui.level = null;
        if (seated) out.controls = [bidBox(T, `Waiting for ${v.seats[g.turn].name}`)];
      }
      if (seated) out.hand = handEl(g.hand, { order });
    } else if (g.phase === 'contract') {
      // Minibridge: no bidding. The side with more points declares; dummy is down before the contract is chosen.
      const d = g.declarer % 2, side = [g.points[0] + g.points[2], g.points[1] + g.points[3]];
      const nm = (i) => (i === v.you ? 'you' : T.name(i)), pair = d === v.you % 2 ? `you and ${nm((v.you + 2) % 4)}` : `${nm(d)} and ${nm(d + 2)}`;
      // (Below the middle, clear of the seats at the sides on a wider screen.)
      out.felt.push(h('div', { class: 'note wrap', style: { top: '66%' } }, `No bidding: ${pair} have ${side[d]} points to ${side[1 - d]}, so ${nm(g.declarer)} ${g.declarer === v.you ? 'declare' : 'declares'} and ${nm(g.dummy)} ${g.dummy === v.you ? 'are' : 'is'} dummy.`));
      if (g.dummyHand && !(seated && g.dummy === me)) { out.felt.push(dummyEl(T, false)); out.plates[g.dummy].hidden = true; }
      if (myAct) { out.prompt = 'You Declare: Choose the Contract'; out.controls = [contractPicker(T)]; }
      else out.prompt = `Waiting for ${v.seats[g.declarer].name} to Choose the Contract`;
      if (seated) out.hand = handEl(g.hand, { order });
    } else if (g.phase === 'partner') {
      out.felt.push(auctionEl(T));
      if (myAct) { out.prompt = 'You Won the Bidding: Call a Card and Its Holder Is Your Partner'; out.controls = [partnerPicker(T)]; }
      else out.prompt = `${v.seats[g.declarer].name} Is Calling a Partner Card`;
      if (seated) out.hand = handEl(g.hand, { order });
    } else if (g.phase === 'play') {
      out.felt.push(...trickEls(T, g.trick, g.trickWinner));
      // The card has just been called: it is shown to the whole table, large, before anybody leads.
      if (g.calling && called) {
        const top = iBid ? 'You Call the' : `${bidder} Calls the`;
        const sub = iBid && alone ? 'Your Own Card: You Play Alone' : iHold ? `You Are ${bidder}’s Partner` : iBid ? 'Whoever Holds It Is Your Partner' : `Whoever Holds It Is ${bidder}’s Partner`;
        out.felt.push(h('div', { class: 'callbox' + (iHold ? ' mine' : '') + (T.isNew('call' + g.dealNo + called) ? ' enter' : ''), 'data-say': sub }, // (heard after the log's line, which names the card)
          h('div', { class: 'calltop' }, top),
          cardEl(called, 'called'),
          h('div', { class: 'callsub' }, sub),
          h('div', { class: 'callhint' }, iBid && alone ? 'Nobody else knows until you play it.' : iHold ? 'You hold it. Nobody else knows until you play it.'
            : iBid ? (g.spare ? 'You will not know who until it is played. If it lies in the face-down hand, you are alone.' : 'You will not know who until it is played.')
              : seated ? 'You do not hold it: you are defending.' : 'A secret until the card is played.')));
        out.prompt = iHold ? h('span', { class: 'gold' }, `You Are ${bidder}’s Partner`) : iBid && alone ? ['You Call Your Own ', cardText(called), ': You Play Alone'] : [iBid ? 'You Call the ' : `${bidder} Calls the `, cardText(called), ' as Partner'];
      }
      const fromDummy = myAct && g.turn === g.dummy;
      const fromHand = myAct && g.turn === me;
      if (fromDummy || fromHand) out.play = { legal: g.legal, go: (card) => ctx.act({ type: 'play', card }) };
      else if (seated && !g.calling) out.waitPlay = g.actor != null ? `Waiting for ${v.seats[g.actor].name}` : 'Waiting';
      // Dummy's cards lie face up on the table, the player's own too when they are dummy, as at a real
      // table (asked for by the owner, 12 December 2026: they were left in the player's hand below).
      const meDummy = !!g.dummyHand && seated && g.dummy === me;
      if (g.dummyHand) { out.felt.push(dummyEl(T, fromDummy)); if (!meDummy) out.plates[g.dummy].hidden = true; }
      if (fromDummy) out.prompt = 'Play a Card From Dummy';
      else if (fromHand) {
        if (!g.trick.length) out.prompt = sg && g.trump && !g.trumpBroken && !anyTrump ? (sizes.narrow ? 'Your Lead: Trumps Not Broken' : 'Your Lead (Trumps Not Broken Yet)') : 'Your Lead';
        else { const st = g.trick[0].card[1]; out.prompt = ['Your Turn: ', g.hand.some((x) => x[1] === st) ? 'Follow ' : 'No ', h('span', { class: 's' + st }, SYM[st])]; }
      // (Dummy is told so: their cards are played for them all through the deal, and nothing else said it.)
      } else if (g.turn != null && seated && g.dummy === me && g.declarer != null) out.prompt = g.turn === me ? `You Are Dummy: ${v.seats[g.declarer].name} Plays Your Cards` : `You Are Dummy: Waiting for ${v.seats[g.actor].name}`;
      else if (g.turn != null) out.prompt = `Waiting for ${v.seats[g.actor].name}${g.actor !== g.turn ? ' to Play From Dummy' : ''}`;
      else if (g.trickWinner != null) out.prompt = `${T.name(g.trickWinner)} ${g.trickWinner === v.you ? 'Win' : 'Wins'} the Trick`;
      // (Not on a phone, where the line has no room for it: the tag beside the player's own name says whose partner.)
      if (iHold && !g.calling) out.prompt = [out.prompt, sizes.narrow ? null : h('span', { class: 'gold' }, `  ·  You Are ${bidder}’s Partner`)];
      if (g.mayClaim) out.controls = [claimButton(T)];
      if (meDummy) {
        out.hand = h('div', { class: 'handnote dummynote' }, h('span', null, g.declarer != null ? `Your cards are on the table, for ${v.seats[g.declarer].name} to play.` : 'Your cards are on the table.'));
      } else if (seated) {
        out.hand = handEl(g.hand, {
          order, called: iHold || (iBid && alone) ? called : null, legal: fromHand ? g.legal : fromDummy ? [] : null, selected: fromHand && lifting(ctx.ui) ? ctx.ui.sel : null,
          onTap: fromHand ? (card) => tapToPlay(T, card, (x) => ctx.act({ type: 'play', card: x })) : null,
        });
      }
    } else {
      const over = g.phase === 'gameOver', r = g.result;
      let rows;
      if (sg) rows = v.seats.map((s, i) => ({ label: T.name(i), value: plural(g.scores[i], 'Win'), win: over ? g.winners.includes(i) : r.winners && r.winners.includes(i), n: g.scores[i], i }));
      else rows = [0, 1].map((t) => ({ i: t, n: g.scores[t], label: `${T.name(t)} & ${T.name(t + 2)}`, value: fmt(g.scores[t]), win: over && g.winners.includes(t), extra: r.got ? (r.got[t] ? '+' + r.got[t] : '') : r.team === t && r.points ? '+' + r.points : '' }));
      // Rubber and Chicago: what went above and below the line this deal, any honours, the games
      // and Chicago's bonuses.
      const pair = (t) => `${T.name(t)} & ${T.name(t + 2)}`;
      const lastOfSet = K && K.deal === 4;
      const setTotal = lastOfSet ? g.history.filter((e) => e.chicagoNo === K.no).reduce((t, e) => [t[0] + e.score[0], t[1] + e.score[1]], [0, 0]) : null;
      const chicagoLines = K && !r.passedOut && r.got ? [
        r.diff >= 0 ? h('p', { class: 'dimtx' }, `${r.below} Below the Line${r.above ? `, ${r.above} Above` : ''}`) : h('p', { class: 'dimtx' }, `${r.above} to the Defenders`),
        r.honours ? h('p', null, `Honours: ${T.name(r.honours.seat)} Held ${c.strain === 'N' ? 'All Four Aces' : r.honours.count === 5 ? 'All Five Top Trumps' : 'Four of the Top Five Trumps'}, ${r.honours.points}`) : null,
        r.game != null ? h('p', { class: 'gold' }, `${pair(r.game)} Made a Game: ${r.bonus} Bonus`)
          : r.partBonus ? h('p', { class: 'gold' }, `A Part Score on the Fourth Deal: ${r.partBonus} Bonus`)
            : K.below[0] || K.below[1] ? h('p', { class: 'dimtx' }, `Part Scores Carried: ${pair(0)} ${K.below[0]}, ${pair(1)} ${K.below[1]}`) : null,
      ] : null;
      const rubberLines = rb && !r.passedOut ? [
        r.diff >= 0 ? h('p', { class: 'dimtx' }, `${r.below} Below the Line${r.above ? `, ${r.above} Above` : ''}`) : h('p', { class: 'dimtx' }, `${r.above} Above the Line to the Defenders`),
        r.honours ? h('p', null, `Honours: ${T.name(r.honours.seat)} Held ${c.strain === 'N' ? 'All Four Aces' : r.honours.count === 5 ? 'All Five Top Trumps' : 'Four of the Top Five Trumps'}, ${r.honours.points} Above the Line`) : null,
        r.rubberWon != null ? h('p', { class: 'gold' }, `${pair(r.rubberWon)} Won Rubber ${r.rubberNo}, ${rb.games[r.rubberWon]} Games to ${rb.games[1 - r.rubberWon]}: ${r.bonus} Bonus`)
          : r.game != null ? h('p', { class: 'gold' }, `${pair(r.game)} Won a Game`) : null,
      ] : null;
      out.panel = h('div', { class: 'panel' },
        h('h2', null, over ? 'Game Over' : g.board ? `Board ${g.board}` : K ? `Chicago ${K.no}, Deal ${K.deal}` : `Deal ${g.dealNo}`),
        h('p', null, rich(r.text)),
        rubberLines, chicagoLines,
        setTotal ? h('p', { class: 'gold' }, `Chicago ${K.no} Finished: ${pair(0)} ${fmt(setTotal[0])}, ${pair(1)} ${fmt(setTotal[1])}`) : null,
        claimShown(T, g.claim, order),
        r.alone && r.self ? h('p', { class: 'gold' }, 'The ', cardText(g.partnerCard), ` Was ${T.name(g.declarer)}${g.declarer === v.you ? 'r' : '’s'} Own Card`) : null,
        r.alone && !r.self && g.spareHand ? h('p', { class: 'gold' }, 'The ', cardText(g.partnerCard), ' Was in the Face-Down Hand') : null,

        scoreHow(T),
        allHands(T, order),
        g.spareHand ? h('div', { class: 'sleft' }, h('div', { class: 'sgroup' },
          'The Face-Down Hand' + (g.swapped != null ? ` (${g.swapped === v.you ? 'Your' : T.name(g.swapped) + '\u2019s'} Old Hand)` : ''),
          h('div', { class: 'scards' }, sortShown(g.spareHand, order).map((x) => cardEl(x, 'mini' + (x === g.partnerCard ? ' called' : '')))))) : null,
        standings(T, placed(T, rows)));
      out.prompt = over ? 'Game Over' : 'Deal Finished';
      let tell = null;
      if (over && seated) {
        if (sg) tell = `I ${g.winners.includes(me) ? 'won' : 'played'} a game of Singapore Bridge with ${plural(g.scores[me], 'win')}.`;
        else {
          const us = g.scores[me % 2], them = g.scores[1 - (me % 2)];
          tell = `We ${us > them ? 'won' : us < them ? 'lost' : 'tied'} at Contract Bridge, ${fmt(us)} to ${fmt(them)}.`;
        }
      } else if (seated && c && c.level >= 6 && !r.passedOut) { // a slam bid and made is worth telling people about
        const ours = sg ? g.declarer === me || g.partner === me : g.declarer % 2 === me % 2;
        if (ours && (sg ? r.made : r.diff >= 0)) {
          tell = `${sg && r.alone ? 'I' : 'We'} bid and made a ${c.level === 7 ? 'grand ' : ''}slam at Bridge: ${c.level}${{ S: '♠', H: '♥', D: '♦', C: '♣', N: 'NT' }[c.strain]}.`;
        }
      }
      out.controls = endControls(T, 'Next Deal', tell);
      if (seated && g.hand.length) out.hand = handEl(g.hand, { order });
    }
    return out;
  }

  // ---------- Poker ----------

  // ---------- poker hands, best to worst (Poker and Tripoley's poker) ----------
  // A button just above your cards opens the list, with the hand you hold now marked. Short-Deck
  // Poker ranks a flush above a full house. The examples use only Sixes and up, so they hold for both decks.
  const POKER_HANDS = [
    { key: 'royal', name: 'Royal Flush', says: 'Ace, King, Queen, Jack and 10 of one suit', cards: ['AH', 'KH', 'QH', 'JH', 'TH'], test: /^Royal/ },
    { key: 'sflush', name: 'Straight Flush', says: 'Five in a row, all one suit', cards: ['TS', '9S', '8S', '7S', '6S'], test: /^Straight Flush/ },
    { key: 'four', name: 'Four of a Kind', says: 'Four cards of the same rank', cards: ['KS', 'KH', 'KD', 'KC', '7H'], test: /^Four/ },
    { key: 'full', name: 'Full House', says: 'Three of one rank and a pair of another', cards: ['JS', 'JH', 'JD', '8C', '8S'], test: /^Full House/ },
    { key: 'flush', name: 'Flush', says: 'Any five of one suit', cards: ['AD', 'JD', '9D', '7D', '6D'], test: /^Flush/ },
    { key: 'straight', name: 'Straight', says: 'Five in a row, any suits', cards: ['TS', '9H', '8D', '7C', '6S'], test: /^Straight/ },
    { key: 'three', name: 'Three of a Kind', says: 'Three cards of the same rank', cards: ['7S', '7H', '7D', 'KC', '9S'], test: /^Three/ },
    { key: 'twopair', name: 'Two Pair', says: 'Two pairs of different ranks', cards: ['9C', '9D', '6H', '6S', 'AC'], test: /^Two Pair/ },
    { key: 'pair', name: 'One Pair', says: 'Two cards of the same rank', cards: ['TC', 'TH', 'KD', '8S', '6C'], test: /^Pair/ },
    { key: 'high', name: 'High Card', says: 'None of the above: the highest card counts', cards: ['AS', 'JD', '9C', '7H', '6S'], test: / High$/ },
  ];
  // The poker hands, best to worst, for anyone who does not know them by heart: a small button on
  // the felt (the caller puts it where the table has room), opening the list with an example of
  // each, the player's own hand marked.
  function pokerHands(T, now, short) {
    const ui = T.ctx.ui;
    const close = () => { ui.ranks = false; T.ctx.rerender(); };
    const btn = h('button', { type: 'button', class: 'icon ranksbtn', 'aria-haspopup': 'dialog', 'aria-label': 'Poker Hands, Best to Worst', title: 'Poker Hands, Best to Worst', onclick: () => { ui.ranks = true; T.ctx.rerender(); } }, ranksIcon());
    if (!ui.ranks) return { btn, modal: null };
    let list = POKER_HANDS.slice();
    if (short) { const f = list.findIndex((x) => x.key === 'flush'); [list[f - 1], list[f]] = [list[f], list[f - 1]]; }
    const yours = now ? list.find((x) => x.test.test(now)) : null;
    const modal = h('div', { class: 'modal', onclick: (e) => { if (e.target.classList.contains('modal')) close(); }, onkeydown: (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } } },
      h('div', { class: 'box ranks', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Poker Hands, Best to Worst' },
        h('h2', null, 'Poker Hands, Best to Worst'),
        h('p', null, short ? 'Short-Deck: Sixes to Aces only, and a flush beats a full house. An Ace can also count low, below the 6.'
          : 'Your best five cards count. An Ace can count high or low in a straight (A, 2, 3, 4, 5). Between two hands of the same kind, the higher cards win.'),
        h('ol', { class: 'rankings' }, list.map((x, i) => h('li', { class: x === yours ? 'yours' : null },
          h('span', { class: 'rnum' }, String(i + 1)),
          h('div', { class: 'rtext' }, h('b', null, x.name, x === yours ? h('i', null, 'You Have This') : null), h('small', null, x.says)),
          h('div', { class: 'rcards' }, x.cards.map((c) => cardEl(c, 'mini')))))),
        h('div', { class: 'cta' }, button('Close', close, 'primary big'))));
    return { btn, modal };
  }

  // ---------- what Poker, Stud and Draw share at the table ----------

  // A hand's result, pot by pot: the head ("Clara Wins 260", "You Get 40 Back") and the hand that won it
  // ("Two Pair, Queens and Fives"), if one was shown. hand(p): the words for that pot's winning hand.
  function potResults(T, res, hand) {
    const you = T.v.you;
    return res.pots.map((p) => {
      const who = p.winners.map(T.name).join(' and '), one = p.winners.length === 1 && p.winners[0] !== you;
      if (p.returned) return { head: `${who} ${one ? 'Gets' : 'Get'} ${fmt(p.amount)} Back`, hand: '' };
      if (p.scoop && p.winners.length === 1) return { head: `${who} ${one ? 'Scoops' : 'Scoop'} ${p.pot != null ? `${p.pot === 0 ? 'the Main Pot' : p.of > 2 ? `Side Pot ${p.pot}` : 'the Side Pot'}, ` : ''}${fmt(p.amount)}`, hand: hand(p) };
      // (With more than one pot to win, each is named as it was while the hand was played: "Bertie Wins
      // the Main Pot, 600" and "Bertie Wins Side Pot 1, 750", which read "Bertie Wins 600 · Bertie Wins 750".)
      const which = p.pot != null ? `${p.pot === 0 ? 'the Main Pot' : p.of > 2 ? `Side Pot ${p.pot}` : 'the Side Pot'}, ` : '';
      // (A pot shared is Split: "Clara and Dev Win 1,440" read as 1,440 each.)
      return { head: `${who} ${p.winners.length > 1 ? 'Split' : one ? 'Wins' : 'Win'} ${which}${fmt(p.amount)}`, hand: hand(p) };
    });
  }
  // The middle of a poker table above the cards. While the hand is played: the whole pot, bets in front
  // of the players included, with the main and side pots under it when someone is all-in, and the last
  // thing anyone did. Once the hand has a result: who won each pot, and with what, in its place.
  function potEl(T, wins) {
    const g = T.g;
    if (wins) {
      return h('div', { class: 'pot won' }, wins.map((w) => h('div', { class: 'pwin' }, h('b', null, w.head), w.hand ? h('small', null, w.hand) : null)));
    }
    const side = g.pots ? g.pots.map((x, k) => `${k ? (g.pots.length > 2 ? `Side ${k}` : 'Side') : 'Main'} ${fmt(x)}`).join(' \u00b7 ') : null;
    // (The last thing anyone did: not the cards that came, which the log has as well and the board shows.)
    const said = (g.log || []).filter((l) => !/^(?:Flop|Turn|River): /.test(l)), last = said.length ? said[said.length - 1] : '';
    return [h('div', { class: 'pot' }, g.pot > 0 ? chipsEl(g.pot, 'big', 3, 6, sizes.narrow ? 21 : 24, 6) : null, h('span', null, 'Total Pot ', h('b', null, fmt(g.pot)))),
      side ? h('div', { class: 'pots' }, side) : null,
      // (On a phone the hand's first line is who has the button, or the bring-in: its number and the
      // blinds are in the bar, and there is no room here for both.)
      h('div', { class: 'slast plast' }, last ? rich(logLine(T, sizes.narrow ? last.replace(/^Hand \d+: (?:.*, )?/, '') : last)) : '\u00a0')];
  }
  // At a showdown, the cards that play for the winners lit, and the rest of a winner's (or the board's) dimmed.
  function lightCards(els, lit) {
    if (!lit) return;
    for (const el of els) if (el.dataset.card) el.classList.add(lit.includes(el.dataset.card) ? 'lit' : 'unlit');
  }
  // Chips, drawn (asked for by players, 11 December 2026): a bet or a pot as little stacks beside its
  // number, in a casino's colours (1 white, 5 red, 25 green, 100 black, 500 purple, 1,000 gold, then
  // orange and blue). A picture of the amount and not a count of it: the biggest chips that make it
  // up, a few to a stack and a few stacks, and one big chip changed for smaller ones where there
  // would be fewer than three (six in a pot), so that a bet looks like a bet. The stacks stand on a line of fixed
  // height and grow upwards over what is above them, so nothing moves as they come and go; the number
  // is still there to be read, and a screen reader is told only the number.
  const CHIPS = [100000, 25000, 5000, 1000, 500, 100, 25, 5, 1];
  function chipStacks(amount, stacks, high, fewest) {
    let left = Math.max(1, Math.round(Number(amount) || 0));
    const got = [];
    for (const d of CHIPS) { const k = Math.floor(left / d); if (k) { got.push([d, k]); left -= k * d; } }
    const count = () => got.reduce((sum, x) => sum + x[1], 0);
    while (count() < (fewest || 3) && got[0][0] > 1) {
      const d = got[0][0], lower = CHIPS[CHIPS.indexOf(d) + 1];
      if (--got[0][1] === 0) got.shift();
      const there = got.find((x) => x[0] === lower);
      if (there) there[1] += d / lower; else got.splice(got[0] && got[0][0] === d ? 1 : 0, 0, [lower, d / lower]);
    }
    return got.slice(0, stacks).map(([d, k]) => [d, Math.min(k, high)]);
  }
  // [the face, the edge, the marks on both] of each chip.
  const CHIP_INK = { 1: ['#f4f0e4', '#cbc5b3', '#3c6fb8'], 5: ['#dc4039', '#a12621', '#fff3f1'], 25: ['#1fa868', '#13703f', '#effff6'], 100: ['#343a43', '#14171b', '#e9c069'],
    500: ['#8a5fe0', '#54349a', '#f4edff'], 1000: ['#ecc467', '#b08526', '#fffaf0'], 5000: ['#ee8a44', '#a5511a', '#fff2e8'], 25000: ['#4f9be2', '#235c97', '#eff7ff'], 100000: ['#e066aa', '#933267', '#fff1f8'] };
  // Drawn as a picture: each stack a column of discs seen from a little above, the edge of each
  // marked as a casino chip's is, the marks of one chip between those of the next, the top one's
  // face with its ring; lit from the left, with a thin dark line round it to lift it off the felt.
  // (`w`: how wide a chip is, in pixels.)
  function chipsEl(amount, cls, stacks, high, w, fewest) {
    const NS = 'http://www.w3.org/2000/svg', el = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
    const n2 = (x) => Math.round(x * 100) / 100;
    const cols = chipStacks(amount, stacks || 2, high || 5, fewest), rx = w / 2, ry = w * 0.18, t = w * 0.135, gap = w * 0.1, pad = 1;
    const tall = Math.max(...cols.map((c) => c[1])), W = cols.length * w + (cols.length - 1) * gap + pad * 2, H = pad + 2 * ry + tall * t + 2;
    const svg = el('svg', { viewBox: `0 0 ${n2(W)} ${n2(H)}`, width: n2(W), height: n2(H), focusable: 'false' });
    cols.forEach(([d, k], j) => {
      const [face, edge, mark] = CHIP_INK[d], cx = pad + rx + j * (w + gap), base = H - 2 - ry, top = base - k * t;
      const arc = (y) => `M${n2(cx - rx)} ${n2(y)}A${n2(rx)} ${n2(ry)} 0 0 0 ${n2(cx + rx)} ${n2(y)}`;
      // The point at an angle round a chip whose face is centred at height y (`in`: how far out from the centre, 1 the rim).
      const pt = (y, a, inn) => `${n2(cx + (inn || 1) * rx * Math.sin(a * Math.PI / 180))} ${n2(y + (inn || 1) * ry * Math.cos(a * Math.PI / 180))}`;
      // (Its shadow on the felt: a sliver under the stack, no wider than it.)
      svg.append(el('ellipse', { cx: n2(cx), cy: n2(base + 1), rx: n2(rx), ry: n2(ry), fill: 'rgba(0,0,0,.3)' }));
      svg.append(el('path', { d: `${arc(base)}V${n2(top)}H${n2(cx - rx)}Z`, fill: edge }));
      for (let i = 0; i < k; i++) {
        const yt = base - (i + 1) * t;
        // Its marks: six round the edge, those of one chip between those of the next. Each is the
        // piece of the edge between two angles round the chip (0 is the front, 90 the right-hand
        // side), so its top and bottom follow the edge's curve and it narrows as it goes round the
        // side: it wraps round the chip, where a plain rectangle lay flat across it.
        for (let a = (i % 2 ? 30 : 0) - 120; a <= 120; a += 60) {
          const a1 = Math.max(-90, a - 15), a2 = Math.min(90, a + 15);
          if (a2 > a1) svg.append(el('path', { d: `M${pt(yt, a1)}A${n2(rx)} ${n2(ry)} 0 0 0 ${pt(yt, a2)}L${pt(yt + t, a2)}A${n2(rx)} ${n2(ry)} 0 0 1 ${pt(yt + t, a1)}Z`, fill: mark }));
        }
        if (i < k - 1) svg.append(el('path', { d: arc(yt), fill: 'none', stroke: 'rgba(0,0,0,.42)', 'stroke-width': n2(Math.max(0.4, w * 0.028)) }));
      }
      // The light, and the shade, down the two sides of the column.
      // (Each a strip of the column's side between two angles round it, as a mark is, so it ends on
      // the stack's own curve top and bottom and runs out to its very edge: a plain rectangle stood
      // a little in from the edge with square ends, which read as a second, crooked outline.)
      for (const [a1, a2, ink] of [[-90, -62, 'rgba(255,255,255,.14)'], [-74, -50, 'rgba(255,255,255,.2)'], [38, 90, 'rgba(0,0,0,.12)'], [58, 90, 'rgba(0,0,0,.14)'], [74, 90, 'rgba(0,0,0,.14)']]) {
        svg.append(el('path', { d: `M${pt(top, a1)}A${n2(rx)} ${n2(ry)} 0 0 0 ${pt(top, a2)}L${pt(base, a2)}A${n2(rx)} ${n2(ry)} 0 0 1 ${pt(base, a1)}Z`, fill: ink }));
      }
      // The top chip's face: its marks round the rim, and its ring.
      svg.append(el('ellipse', { cx: n2(cx), cy: n2(top), rx: n2(rx), ry: n2(ry), fill: face }));
      // (The same six marks carry on over the rim onto the face, each meeting its own on the edge below.)
      for (let m = 0, a = (k - 1) % 2 ? 30 : 0; m < 6; m++, a += 60) {
        svg.append(el('path', { d: `M${pt(top, a - 15)}A${n2(rx)} ${n2(ry)} 0 0 0 ${pt(top, a + 15)}L${pt(top, a + 15, 0.72)}A${n2(rx * 0.72)} ${n2(ry * 0.72)} 0 0 1 ${pt(top, a - 15, 0.72)}Z`, fill: mark }));
      }
      svg.append(el('ellipse', { cx: n2(cx), cy: n2(top), rx: n2(rx * 0.5), ry: n2(ry * 0.5), fill: 'none', stroke: mark, 'stroke-opacity': '.75', 'stroke-width': n2(Math.max(0.6, w * 0.04)) }));
      svg.append(el('path', { d: `${arc(base)}V${n2(top)}A${n2(rx)} ${n2(ry)} 0 0 0 ${n2(cx - rx)} ${n2(top)}Z`, fill: 'none', stroke: 'rgba(4,16,12,.6)', 'stroke-width': n2(Math.max(0.5, w * 0.03)), 'stroke-linejoin': 'round' }));
    });
    return h('span', { class: 'chips ' + (cls || ''), 'aria-hidden': 'true' }, svg);
  }
  // The chips a player has, pictured small beside their number: under a name, and in the player's own bar.
  const purse = (amount, mine) => (amount > 0 ? chipsEl(amount, 'mini', 2, mine ? 4 : 3, mine ? 13 : 11) : null);
  // A bet: its chips and its number. (`seat`: in front of a seat, where on the smallest phones there is
  // no room for chips beside the number: a seat at the edge would push them off the screen.)
  const stakeEl = (tag, amount, title, text, seat) => h(tag, { class: 'stake' }, seat && (sizes.w <= 340 || sizes.side) ? null : chipsEl(amount, '', 2, sizes.narrow ? 4 : 5, sizes.narrow ? 15 : 17), h('span', { class: 'pill', title }, text == null ? fmt(amount) : text));

  // The player's own bet, in their bar: after the chips they have left, a line between the two and
  // the word for which it is, so the two numbers are not read as one. (The chips come first, so they
  // stay where they are as a bet comes and goes. On the smallest phones the bet is its number alone,
  // as a seat's is: with its chips, two amounts in the thousands and a Dealer badge ran past the edge.)
  // To stay in: Call 20, or, where the call takes every chip the player has, All-In 990, as a raise
  // that does the same is named. (It read Call 990, which did not say that it was everything.)
  const callText = (toCall, chips) => (chips != null && toCall >= chips ? `All-In ${fmt(toCall)}` : `Call ${fmt(toCall)}`);
  const myBet = (bet) => (bet > 0 ? h('span', { class: 'mybet' }, h('span', { class: 'mybetl' }, 'Bet'), stakeEl('span', bet, 'Your Bet This Round', null, true)) : null);

  // Under a seat's name: its chips, and All-In. On a phone All-In is a tag on the seat's corner, as
  // Dealer is on the other: written beside the chips ("2,100 All-In") it made the seat 108px wide
  // where the rest are 70 or so, and a seat at the side then lay over the first card of the board.
  // (`over`: the hand has its result. All-In is no longer said then, on any screen: a seat that had
  // won the pot read "1,350 All-In", beside chips it was no longer all-in with.)
  const chipsSub = (p, badges, own, over) => {
    const allIn = p.allIn && !over, tag = allIn && sizes.narrow;
    if (tag && !own) badges.push({ t: 'All-In', title: 'All-In', cls: 'word gold', lead: true });
    return [purse(p.chips), fmt(p.chips), allIn && !tag ? h('span', { class: 'allin' }, ' All-In') : null];
  };

  // Under a seat: the bet in front of it, and what the player did last this betting round.
  // (`short`: beside the bet itself the word alone, "Call" and not "Call 20", "Raise" and not "Raise to 60",
  // where the room is a seat's width.)
  const betRow = (p, showDid, short) => (p.bet > 0 || (showDid && p.did) ? h('div', { class: 'betrow' },
    p.bet > 0 ? stakeEl('span', p.bet, 'Bet This Round', null, true) : null,
    showDid && p.did ? h('span', { class: 'did' + (p.did === 'All-In' ? ' allin' : ''), title: p.did }, short && p.bet > 0 ? p.did.replace(/ [\d,.]+$/, '').replace(/ to$/, '') : p.did) : null) : null);
  // A seat's bet and its cards. On a phone the bet lies on the backs of the cards, at their foot, so
  // the seat is no taller for it and nothing on the table moves as bets come and go. Cards on view
  // (a showdown, Stud's up cards) are never covered: the bet stands over them, as on a wider screen.
  const betAndCards = (p, showDid, cards, backs) => {
    const over = !!(cards && backs && sizes.narrow), row = betRow(p, showDid, over);
    return row && over ? [h('div', { class: 'betover' }, cards, row)] : [row, cards];
  };

  // On a phone the hand you hold is named on a line of its own over your cards: beside your chips
  // it pushed the words of your turn onto a second line, and the table up with them. The line keeps
  // its room through a hand, so nothing moves as it comes and changes.
  // (`close`: cards that are never lifted out of the hand need no room over them, and give it to the line.)
  const madeLine = (hand, text, close) => h('div', { class: 'handwrap' + (close ? ' close' : '') }, h('div', { class: 'handkey mymade' + (text ? '' : ' hold') }, text || '\u00a0'), hand);

  function pokerUI(T) {
    const { g, v, me, seated, ctx, n } = T, ui = ctx.ui;
    // A bomb pot has no blinds, only everyone's ante; a game of buying back in has a length.
    // (On a phone the bar has room for the numbers and not the word: "10/20", both blinds whole.)
    const stakes = g.bomb ? `Bomb Pot · Ante ${fmt(g.bomb)}` : `${sizes.narrow ? '' : 'Blinds '}${fmt(g.sb)}/${fmt(g.bb)}${g.ante ? ' · Ante ' + fmt(g.ante) : ''}${g.bbAnte ? (sizes.narrow ? ' · BB Ante ' : ' · Big Blind Ante ') + fmt(g.bbAnte) : ''}`;
    const out = { felt: [], plates: {}, info: [`Hand ${g.handNo}${g.hands ? ' of ' + g.hands : ''}`, stakes], prompt: '', controls: null, hand: null, panel: null };
    const res = g.result;
    // Run twice, each player's hand on each board; Hi-Lo, their low under it where they have one.
    const made = (i) => (res.hands2 ? [['First: ', res.hands[i], res.lows && res.lows[i]], ['Second: ', res.hands2[i], res.lows2 && res.lows2[i]]] : [['', res.hands[i], res.lows && res.lows[i]]])
      .flatMap(([at, hi, lo]) => [h('div', { class: 'made' }, at + hi), lo ? h('div', { class: 'made' }, at + lo) : null]);
    const won = new Set();
    if (res) for (const p of res.pots) if (!p.returned) p.winners.forEach((i) => won.add(i));

    for (let i = 0; i < n; i++) {
      const p = g.players[i];
      const badges = [];
      if (i === g.button && !p.out) badges.push({ t: 'Dealer', title: 'Dealer Button', cls: 'word' });
      // (Throwing a card away before the flop is still before the flop.)
      const pre = g.phase === 'preflop' || (g.phase === 'discard' && !g.board.length);
      if (i === g.sbSeat && pre) badges.push({ t: 'SB', title: 'Small Blind' });
      if (i === g.bbSeat && pre) badges.push({ t: 'BB', title: 'Big Blind' });
      if (i === g.straddleSeat && pre) badges.push({ t: 'Str', title: 'Straddle' });
      let cards = null;
      const holes = 'holes' + (p.cards > 4 ? ' many' : '');
      if (p.hole && i !== v.you) cards = h('div', { class: holes }, p.hole.map((c) => cardEl(c, 'mini')));
      else if (p.cards && !p.folded && !p.out && i !== v.you) cards = h('div', { class: holes }, p.hole ? null : Array.from({ length: p.cards }, () => cardEl(null, 'mini')));
      // (Folded: the cards go and their room stays to the end of the hand, so the name does not drop into it.)
      else if (p.cards && p.folded && !p.out && i !== v.you) cards = h('div', { class: holes + ' mucked', 'aria-hidden': 'true' }, cardEl(null, 'mini'));
      const sub = p.out ? 'Out' : p.folded ? 'Folded' : chipsSub(p, badges, i === v.you, !!res);
      if (cards && g.lit && g.lit[i]) lightCards(cards.children, g.lit[i]);
      out.plates[i] = {
        sub, badges, tagRoom: true, extra: [betAndCards(p, !res && !p.folded && !p.out, cards, !p.hole), res && res.hands[i] && i !== v.you ? made(i) : null],
        cls: (g.turn === i || p.toss ? 'turn ' : '') + (p.folded || p.out ? 'folded ' : '') + (won.has(i) ? 'won' : ''),
      };
    }

    // The poker hands: a button in the top bar, beside the menu.
    // (A table may turn it off; and one that does not name your hand does not mark it in the list either.)
    const told = !g.opts || g.opts.tellHand !== false;
    const ph = g.opts && g.opts.guide === false ? { btn: null, modal: null } : pokerHands(T, (seated && told && (g.myHand || (res && res.hands[me]))) || null, g.opts && g.opts.deck === 'short');
    out.modal = ph.modal;
    out.ranks = ph.btn;
    const twoMine = seated && told && g.board2 ? (g.myHand2 ? [g.myHand, g.myHand2, g.myLow, g.myLow2] : res && res.hands2 && res.hands2[me] ? [res.hands[me], res.hands2[me], res.lows && res.lows[me], res.lows2 && res.lows2[me]] : null) : null;
    // Run twice, the second board goes under the first, its cards under the places they were dealt to
    // (the cards dealt before both boards are shared, so the second row leaves them out).
    // At a showdown the board's cards that play for a winner are lit, and the rest dimmed.
    const boardLit = g.lit ? [].concat(...Object.values(g.lit)) : null;
    const row = (cards, from, two) => h('div', { class: 'bcards' + (two ? ' two' : '') }, [0, 1, 2, 3, 4].map((i) => (i < from ? h('div', { class: 'card bcard bgap', 'aria-hidden': 'true' })
      : cards[i] ? cardEl(cards[i], 'bcard' + (T.isNew('b' + cards[i]) ? ' flip' : '') + (boardLit ? (boardLit.includes(cards[i]) ? ' lit' : ' unlit') : '')) : h('div', { class: 'card slot bcard' }))));
    // Who won each pot, shown over the cards (run twice: what each player took from both boards together).
    let wins = null;
    if (res && res.hands2) {
      wins = Object.keys(res.took).map(Number).map((i) => ({ head: `${T.name(i)} ${i === v.you ? 'Win' : 'Wins'} ${fmt(res.took[i])}`, hand: '' }))
        .concat(res.pots.filter((p) => p.returned).map((p) => ({ head: `${T.name(p.winners[0])} ${p.winners[0] === v.you ? 'Get' : 'Gets'} ${fmt(p.amount)} Back`, hand: '' })));
    } else if (res) {
      // Hi-Lo: the low half named by its low, a scoop by both hands, and a pot nobody had a low for says so.
      wins = potResults(T, res, (p) => {
        const w = p.winners[0], lo = res.lows && res.lows[w];
        return !res.showdown || !res.hands[w] ? '' : p.half === 'low' ? lo : p.scoop ? `${res.hands[w]} and ${lo}` : `${res.hands[w]}${p.noLow ? ', No Low' : ''}`;
      });
    }
    out.felt.push(h('div', { class: 'board' + (g.board2 ? ' two' : '') },
      potEl(T, wins),
      row(g.board, 0), g.board2 ? row(g.board2, g.shared, true) : null,
      // Your own hand on each board goes under them, where there is room for two (the line under the felt has none).
      twoMine ? h('div', { class: 'bmine' }, h('div', null, 'You, First: ' + twoMine[0] + (twoMine[2] ? ', ' + twoMine[2] : '')), h('div', null, 'Second: ' + twoMine[1] + (twoMine[3] ? ', ' + twoMine[3] : ''))) : null));
    // The board is heard as it is dealt, "Flop: Ace of Spades, 7 of Hearts, 2 of Clubs", then the
    // turn and the river; run twice, the second board's own cards after them.
    const street = (cards, from, to, word, key) => { if (cards.length >= to) T.say(`${word}: ${cards.slice(from, to).map(cardName).join(', ')}`, `board${g.handNo}${key}`, true); };
    street(g.board, 0, 3, 'Flop', 'f'); street(g.board, 3, 4, 'Turn', 't'); street(g.board, 4, 5, 'River', 'r');
    if (g.board2) {
      if (g.shared < 3) street(g.board2, 0, 3, 'Second Flop', 'f2');
      if (g.shared < 4) street(g.board2, 3, 4, 'Second Turn', 't2');
      street(g.board2, 4, 5, 'Second River', 'r2');
    }

    const mine = seated ? g.players[me] : null;
    if (mine && mine.hole) out.hand = handEl(mine.hole, { order: 'SHCD' });
    if (mine && mine.hole) out.hand.classList.toggle('faded', mine.folded);
    // Room kept for the buttons all through a hand (see renderTable): the slider where there is one.
    if (mine && !mine.out) out.hold = g.opts.limit === 'fixed' ? 'row' : 'raise';
    if (mine && mine.hole && g.lit && g.lit[me]) lightCards(out.hand.children, g.lit[me]);

    const L = g.actions;
    if (g.phase === 'discard') {
      // Pineapple: everyone throws a card away at once. Tap one to lift it, then the button throws it.
      if (mine && g.players[me].toss) {
        out.asked = true; // everyone throws at once: the table is waiting on us
        if (!mine.hole.includes(ui.toss)) ui.toss = null;
        out.prompt = 'Throw Away One of Your Cards';
        out.hand = handEl(mine.hole, { order: 'SHCD', selected: ui.toss ? [ui.toss] : [], onTap: (c) => { ui.toss = ui.toss === c ? null : c; ctx.rerender(); } });
        out.controls = [h('div', { class: 'actions' }, button(ui.toss ? ['Throw Away the ', cardText(ui.toss)] : 'Tap a Card to Throw Away',
          () => { const c = ui.toss; ui.toss = null; ctx.act({ type: 'discard', card: c }); }, 'primary', !ui.toss))];
      } else {
        out.prompt = mine && !mine.folded && !mine.out ? 'Waiting for the Others to Throw Away a Card' : 'Players Are Throwing Away a Card';
        // (The card thrown away can be taken back while anyone else is still choosing theirs.)
        if (mine && mine.tossed) out.controls = [h('div', { class: 'actions' }, button(['Take Back the ', cardText(mine.tossed)], () => { ui.toss = null; ctx.act({ type: 'undiscard' }); }))];
      }
    } else if (L) {
      const raiseLabel = (amt) => (amt >= L.maxTo && L.maxTo === mine.bet + mine.chips ? `All-In ${fmt(amt)}` : `${L.complete ? 'Complete to' : L.isBet ? 'Bet' : 'Raise to'} ${fmt(amt)}`);
      const stay = [L.canCheck ? null : button('Fold', () => ctx.act({ type: 'fold' }), 'danger'),
        startHere(L.canCheck ? button('Check', () => ctx.act({ type: 'check' })) : button(callText(L.toCall, mine.chips), () => ctx.act({ type: 'call' })))];
      out.prompt = L.toCall ? `Your Turn: ${fmt(L.toCall)} to Call` : 'Your Turn';
      out.controls = L.canRaise
        ? amountControls(T, { key: `${g.handNo}/${g.phase}/${g.currentBet}`, min: L.minTo, max: L.maxTo, start: L.minTo, label: raiseLabel,
          go: (x) => ctx.act({ type: 'raise', amount: x }), before: stay, steps: [1, 2, 5, 10, 25].map((x) => x * g.bb), pot: { to: g.currentBet, pot: L.pot, call: L.toCall } })
        : [h('div', { class: 'actions' }, stay)];
    } else if (res) {
      // (Short: the hands that won are named over the pot, and at the seats.)
      out.prompt = (res.hands2 ? 'Run Twice: ' : '') + wins.map((w) => w.head).join(' · ');
      if (g.phase === 'gameOver' && g.rebuys) {
        // Buying back in: each player's chips, less the stakes they bought back in with.
        const net = (i) => g.players[i].chips - g.rebuys[i] * g.opts.chips, tops = g.winners || [g.winner];
        const rows = v.seats.map((s, i) => ({ label: T.name(i), value: fmt(net(i)) + (g.rebuys[i] ? ` (${g.rebuys[i]} Buy-Back${g.rebuys[i] > 1 ? 's' : ''})` : ''), win: tops.includes(i), n: net(i) })).sort((a, b) => b.n - a.n);
        const most = tops.length > 1 ? `${tops.map(T.name).join(' and ')} Finish Level` : `${T.name(tops[0])} ${tops[0] === v.you ? 'Finish' : 'Finishes'} Furthest Ahead`;
        out.panel = h('div', { class: 'panel' }, h('h2', null, 'Game Over'), h('p', null, most), standings(T, rows));
      } else if (g.phase === 'gameOver') {
        const rows = v.seats.map((s, i) => ({ label: T.name(i), value: fmt(g.players[i].chips), win: i === g.winner, n: g.players[i].chips })).sort((a, b) => b.n - a.n);
        out.panel = h('div', { class: 'panel' }, h('h2', null, 'Game Over'), h('p', null, `${T.name(g.winner)} ${g.winner === v.you ? 'Have' : 'Has'} All the Chips`), standings(T, rows));
      }
      let tell = null;
      if (g.phase === 'gameOver' && seated && g.rebuys) {
        tell = (g.winners || [g.winner]).includes(me) ? `I finished furthest ahead at ${ctx.title(v)} against ${plural(n - 1, 'player')}.` : `${v.seats[g.winner].name} finished furthest ahead of me at ${ctx.title(v)}. Rematch?`;
      } else if (g.phase === 'gameOver' && seated) {
        tell = g.winner === me ? `I took every chip at ${ctx.title(v)} against ${plural(n - 1, 'player')}.` : `${v.seats[g.winner].name} took every chip from me at ${ctx.title(v)}. Rematch?`;
      }
      out.controls = endControls(T, 'Deal Next Hand', tell);
    } else if (g.turn != null) {
      out.prompt = `Waiting for ${v.seats[g.turn].name}`;
    } else out.prompt = 'Dealing';
    if (mine && mine.out && g.phase !== 'gameOver') {
      out.prompt = ['You Are Out of Chips', out.prompt ? ' · ' : '', out.prompt];
      if (ctx.local) out.controls = (out.controls || []).concat(button('New Game', ctx.newGame));
    }
    const named = !mine || twoMine ? null : g.myHand ? g.myHand + (g.myLow ? ' · ' + g.myLow : '') : res && res.hands[me] ? res.hands[me] + (res.lows && res.lows[me] ? ' · ' + res.lows[me] : '') : null;
    if (mine) out.mine = mine.out ? 'Out' : [purse(mine.chips, true), chipsText(mine.chips), named && !sizes.narrow ? h('span', { class: 'gold' }, ' · ' + named) : null, myBet(mine.bet)];
    if (sizes.narrow && told && out.hand) out.hand = madeLine(out.hand, named, true);
    return out;
  }

  // ---------- Five-Card Draw, Seven-Card Stud and Razz (engine/stud.js) ----------

  // Razz's hands, best to worst, in place of the poker hands: the lowest five cards win.
  const RAZZ_HANDS = [
    { name: 'Wheel', says: '5-4-3-2-A, the best hand there is', cards: ['5D', '4C', '3H', '2S', 'AD'], test: /^Wheel/ },
    { name: 'Six Low', says: 'Highest card a Six, as 6-4-3-2-A', cards: ['6S', '4H', '3C', '2D', 'AH'], test: /^Six Low/ },
    { name: 'Seven Low', says: 'Highest card a Seven, as 7-5-3-2-A', cards: ['7C', '5D', '3S', '2H', 'AC'], test: /^Seven Low/ },
    { name: 'Eight Low', says: 'Highest card an Eight, as 8-6-4-2-A', cards: ['8H', '6C', '4D', '2S', 'AS'], test: /^Eight Low/ },
    { name: 'Nine to King Low', says: 'Five different ranks, the highest a Nine or more', cards: ['KD', 'JS', '9H', '5C', '3D'], test: /^(Nine|Ten|Jack|Queen|King) Low/ }, // (a start of Five Low or less marks no row)
    { name: 'A Pair or Worse', says: 'Any hand without a pair beats any hand with one', cards: ['4S', '4D', '7C', '3H', 'AD'], test: /^(Pair|Two|Three|Full|Four)/ },
  ];
  function razzHands(T, now) {
    const ui = T.ctx.ui;
    const close = () => { ui.ranks = false; T.ctx.rerender(); };
    const btn = h('button', { type: 'button', class: 'icon ranksbtn', 'aria-haspopup': 'dialog', 'aria-label': 'Razz Hands, Best to Worst', title: 'Razz Hands, Best to Worst', onclick: () => { ui.ranks = true; T.ctx.rerender(); } }, ranksIcon());
    if (!ui.ranks) return { btn, modal: null };
    const yours = now ? RAZZ_HANDS.find((x) => x.test.test(now)) : null;
    const modal = h('div', { class: 'modal', onclick: (e) => { if (e.target.classList.contains('modal')) close(); }, onkeydown: (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } } },
      h('div', { class: 'box ranks', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Razz Hands, Best to Worst' },
        h('h2', null, 'Razz Hands, Best to Worst'),
        h('p', null, 'The lowest five of your seven cards win. Aces are low, and straights and flushes do not count. Between two hands, compare the highest cards first: 7-6-4-3-2 beats 7-6-5-2-A.'),
        h('ol', { class: 'rankings' }, RAZZ_HANDS.map((x, i) => h('li', { class: x === yours ? 'yours' : null },
          h('span', { class: 'rnum' }, String(i + 1)),
          h('div', { class: 'rtext' }, h('b', null, x.name, x === yours ? h('i', null, 'You Have This') : null), h('small', null, x.says)),
          h('div', { class: 'rcards' }, x.cards.map((c) => cardEl(c, 'mini')))))),
        h('div', { class: 'cta' }, button('Close', close, 'primary big'))));
    return { btn, modal };
  }

  function studUI(T) {
    const { g, v, me, seated, ctx, n } = T, ui = ctx.ui, E = window.CT.stud;
    const draw = g.style === 'draw', razz = g.style === 'razz';
    const bets = `Bets ${fmt(g.small)}/${fmt(g.big)}`;
    // (Short, for the top bar on a phone: Stud's bring-in is said in the middle of the table, and
    // the first pair of numbers stands there without its word, "10/20", as Hold'em's blinds do.
    // Blinds and bets both: the blinds go up beside the hand's number, the bets under them.)
    const kind = g.opts.limit === 'pot' ? 'Pot-Limit' : g.opts.limit === 'no' ? 'No-Limit' : null, short = sizes.narrow;
    const blinds = `${short ? '' : 'Blinds '}${fmt(g.sb)}/${fmt(g.bb)}`;
    const stakes = draw && g.opts.forced !== 'ante' ? (kind ? `${blinds} · ${kind}` : short ? [blinds, bets] : `${blinds} · ${bets}`)
      : kind ? `Ante ${fmt(g.ante)} · ${kind}` : `${short ? bets.slice(5) : bets} · Ante ${fmt(g.ante)}`;
    const out = { felt: [], plates: {}, info: [`Hand ${g.handNo}${g.hands ? ' of ' + g.hands : ''}`].concat(stakes), prompt: '', controls: null, hand: null, panel: null };
    const res = g.result, over = g.phase === 'handOver' || g.phase === 'gameOver';
    const won = new Set();
    if (res) for (const p of res.pots) if (!p.returned) p.winners.forEach((i) => won.add(i));

    // A seat's cards: in Draw five backs (faces once shown); in Stud and Razz the cards dealt down
    // (backs, close together) and those dealt up (faces), as the table sees them.
    const cardsOf = (p, i) => {
      // (Folded: the cards go and their room stays to the end of the hand, as in Hold'em, so the seat does not move.)
      if (!p.count && p.folded && !p.out && i !== v.you) return h('div', { class: (draw ? 'holes many' : 'studcards') + ' mucked', 'aria-hidden': 'true' }, cardEl(null, 'mini'));
      if (!p.count || i === v.you) return null;
      if (draw) return h('div', { class: 'holes many' }, p.cards.map((c) => cardEl(c, 'mini')));
      const downs = p.cards.filter((c, k) => !p.up[k]), ups = p.cards.filter((c, k) => p.up[k]);
      return h('div', { class: 'studcards' },
        downs.length ? h('div', { class: 'sd' + (downs.some(Boolean) ? ' open' : '') }, downs.map((c) => cardEl(c, 'mini'))) : null,
        ups.length ? h('div', { class: 'su' }, ups.map((c) => cardEl(c, 'mini' + (T.isNew('s' + c) ? ' flip' : '')))) : null);
    };
    for (let i = 0; i < n; i++) {
      const p = g.players[i];
      const badges = [];
      if (i === g.button && !p.out) badges.push({ t: 'Dealer', title: draw ? 'Dealer Button' : 'Dealer', cls: 'word' });
      if (draw && g.phase === 'before' && i === g.sbSeat) badges.push({ t: 'SB', title: 'Small Blind' });
      if (draw && g.phase === 'before' && i === g.bbSeat) badges.push({ t: 'BB', title: 'Big Blind' });
      if (i === g.bringSeat) badges.push({ t: 'Bring-In', title: 'Brings It In', cls: 'word' });
      const sub = p.out ? 'Out' : p.folded ? 'Folded' : chipsSub(p, badges, i === v.you, !!res);
      const drew = draw && p.drew != null && !p.folded && !over ? h('div', { class: 'made' }, p.drew ? `Drew ${p.drew}` : 'Stood Pat') : null;
      const cards = cardsOf(p, i);
      if (cards && g.lit && g.lit[i]) lightCards(cards.querySelectorAll('.card'), g.lit[i]);
      out.plates[i] = {
        sub, badges, tagRoom: true,
        extra: [betAndCards(p, !res && !p.folded && !p.out, cards, draw && !(p.cards || []).some(Boolean)), drew,
          // Stud and Razz: what the up cards show, read for the player (they are on view to everyone).
          p.showing && i !== v.you ? h('div', { class: 'made showing' }, `Showing ${p.showing}`) : null,
          res && res.hands[i] && i !== v.you ? h('div', { class: 'made' }, res.hands[i]) : null],
        cls: (g.turn === i ? 'turn ' : '') + (p.folded || p.out ? 'folded ' : '') + (won.has(i) ? 'won' : ''),
      };
    }

    // The hands guide: the poker hands, or in Razz the low ones.
    const told = g.opts.tellHand !== false;
    const now = (seated && told && (g.myHand || (res && res.hands[me]))) || null;
    const ph = g.opts.guide === false ? { btn: null, modal: null } : razz ? razzHands(T, now) : pokerHands(T, now, false);
    out.modal = ph.modal; out.ranks = ph.btn;

    // The middle: the pot, the street, and the card everyone shares when the deck runs short.
    const wins = res ? potResults(T, res, (p) => (res.showdown && res.hands[p.winners[0]] ? res.hands[p.winners[0]] : '')) : null;
    out.felt.push(h('div', { class: 'board studmid' },
      potEl(T, wins),
      g.street && !over ? h('div', { class: 'street' }, g.street, g.phase === 'third' ? ` · Bring-In ${fmt(g.bringIn)}` : '') : null,
      g.board.length ? h('div', { class: 'bcards' }, g.board.map((c) => cardEl(c, 'bcard' + (g.lit ? ([].concat(...Object.values(g.lit)).includes(c) ? ' lit' : ' unlit') : ''))), h('small', null, 'Shared by All')) : null));

    const mine = seated ? g.players[me] : null;
    if (mine && !mine.out) out.hold = kind ? 'raise' : 'row'; // (room kept for the buttons through a hand: see renderTable)
    // The tallest the buttons will be in that room, for it to be as tall from the first hand: the
    // draw's hint over its button, and the hint under the two bets an open pair allows.
    const drawHint = g.opts.drawMax === 'ace' ? 'Up to three cards, or four if the card you keep is an Ace.' : `Up to ${g.opts.drawMax === 5 ? 'all five' : 'three'} cards.`;
    const pairHint = (isBet) => `An open pair is showing: you may ${isBet ? 'bet' : 'raise by'} the small bet or the big bet.`;
    if (out.hold) out.tallest = draw ? () => [h('p', { class: 'hint' }, drawHint), h('div', { class: 'actions' }, button('Stand Pat', null, 'primary'))]
      : !kind && !razz ? () => [h('div', { class: 'actions' }, button('Fold'), button('Call'), button('Raise'), button('Raise')), h('p', { class: 'hint' }, pairHint(false))] : null;
    const drawing = g.drawing;
    if (!drawing && ui.drawSel) ui.drawSel = null;
    // Stud and Razz: each street's cards are heard as they are dealt, the up-cards by whose they
    // are ("Fourth Street: Ada 7 of Hearts, You King of Clubs"); the last, dealt face down, one's own.
    if (!draw) {
      ['Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh'].forEach((word, k) => {
        const at = k + 2, key = `street${g.handNo}.${k}`;
        const ups = g.players.map((p, i) => (p.up[at] && p.cards[at] && !p.folded ? `${T.name(i)} ${cardName(p.cards[at])}` : null)).filter(Boolean);
        if (ups.length) T.say(`${word} Street: ${ups.join(', ')}`, key, true);
        else if (at === 6 && g.board.length) T.say(`Seventh Street: ${cardName(g.board[0])}, Shared by All`, key, true);
        else if (at === 6 && mine && mine.cards[at] && !mine.folded) T.say(`Seventh Street: You Get the ${cardName(mine.cards[at])}, Face Down`, key);
      });
    } else if (mine) {
      // Draw: the cards that came for those thrown away, to the player who drew them.
      if (drawing) ui.drawHad = { hand: g.handNo, cards: mine.cards.slice() };
      else if (ui.drawHad && ui.drawHad.hand === g.handNo && mine.drew) {
        const got = mine.cards.filter((c) => !ui.drawHad.cards.includes(c));
        if (got.length) T.say(`${got.length > 1 ? 'New Cards' : 'New Card'}: ${got.map(cardName).join(', ')}`, `drew${g.handNo}`);
      }
    }
    if (mine && mine.cards.length) {
      if (draw) {
        const sel = drawing ? (ui.drawSel || (ui.drawSel = [])) : [];
        const tap = (c) => { const k = sel.indexOf(c); if (k >= 0) sel.splice(k, 1); else sel.push(c); ctx.rerender(); };
        out.hand = handEl(mine.cards, { asIs: true, onTap: drawing ? tap : null, selected: drawing ? sel : null });
      } else {
        // Your own cards: those dealt down first, then those everyone can see, marked Up.
        const order = mine.cards.map((c, k) => k).sort((a, b) => mine.up[a] - mine.up[b]);
        out.hand = handEl(order.map((k) => mine.cards[k]), { asIs: true });
        Array.from(out.hand.children).forEach((el, k) => { if (mine.up[order[k]]) { el.classList.add('upcard'); el.append(h('span', { class: 'uptag' }, 'Up')); } });
      }
      out.hand.classList.toggle('faded', mine.folded);
      if (g.lit && g.lit[me]) lightCards(out.hand.children, g.lit[me]);
    }

    const L = g.actions;
    const allInLabel = (amt, text) => (amt >= L.maxTo && L.maxTo === mine.bet + mine.chips ? `All-In ${fmt(amt)}` : text);
    if (drawing) {
      const sel = ui.drawSel || [], kept = mine.cards.filter((c) => !sel.includes(c)), most = E.drawLimit(g.opts, kept);
      const ok = sel.length <= most;
      out.prompt = isTouch() ? 'Your Draw: Tap the Cards to Throw Away' : 'Your Draw: Choose the Cards to Throw Away';
      const go = () => { const cards = sel.slice(); ui.drawSel = null; ctx.act({ type: 'draw', cards }); };
      out.controls = [h('p', { class: 'hint' }, drawHint),
        h('div', { class: 'actions' },
          button(!sel.length ? 'Stand Pat' : ok ? `Draw ${sel.length}` : g.opts.drawMax === 'ace' ? 'Four Only Keeping an Ace' : `${most} Cards at Most`, go, 'primary', !ok))];
    } else if (L) {
      const stay = [L.canCheck ? null : L.bringIn != null ? null : button('Fold', () => ctx.act({ type: 'fold' }), 'danger'),
        L.bringIn != null ? button(`Bring It In for ${fmt(L.bringIn)}`, () => ctx.act({ type: 'bring' }))
          : startHere(L.canCheck ? button('Check', () => ctx.act({ type: 'check' })) : button(callText(L.toCall, mine.chips), () => ctx.act({ type: 'call' })))];
      out.prompt = L.bringIn != null ? 'Your Turn: You Bring It In' : L.toCall ? `Your Turn: ${fmt(L.toCall)} to Call` : 'Your Turn';
      if (!L.canRaise) out.controls = [h('div', { class: 'actions' }, stay)];
      else if (L.sizes) {
        // An open pair on fourth street: the bet or raise may be small or big.
        out.controls = [h('div', { class: 'actions' }, stay, L.sizes.map((x) => button(allInLabel(x, `${L.isBet ? 'Bet' : 'Raise to'} ${fmt(x)}`), () => ctx.act({ type: 'raise', amount: x }), 'primary'))),
          L.sizes.length > 1 ? h('p', { class: 'hint' }, pairHint(L.isBet)) : null];
      } else {
        const label = (amt) => allInLabel(amt, `${L.complete ? 'Complete to' : L.isBet ? 'Bet' : 'Raise to'} ${fmt(amt)}`);
        out.controls = amountControls(T, { key: `${g.handNo}/${g.phase}/${g.currentBet}`, min: L.minTo, max: L.maxTo, start: L.minTo, label,
          go: (x) => ctx.act({ type: 'raise', amount: x }), before: stay, steps: [1, 2, 5, 10, 25].map((x) => x * g.bb), pot: { to: g.currentBet, pot: L.pot, call: L.toCall } });
      }
    } else if (res) {
      out.prompt = wins.map((w) => w.head).join(' · ');
      const tops = g.winners || [g.winner];
      if (g.phase === 'gameOver' && g.rebuys) {
        const net = (i) => g.players[i].chips - g.rebuys[i] * g.opts.chips;
        const rows = v.seats.map((s, i) => ({ label: T.name(i), value: fmt(net(i)) + (g.rebuys[i] ? ` (${g.rebuys[i]} Buy-Back${g.rebuys[i] > 1 ? 's' : ''})` : ''), win: tops.includes(i), n: net(i) })).sort((a, b) => b.n - a.n);
        const most = tops.length > 1 ? `${tops.map(T.name).join(' and ')} Finish Level` : `${T.name(tops[0])} ${tops[0] === v.you ? 'Finish' : 'Finishes'} Furthest Ahead`;
        out.panel = h('div', { class: 'panel' }, h('h2', null, 'Game Over'), h('p', null, most), standings(T, rows));
      } else if (g.phase === 'gameOver') {
        const rows = v.seats.map((s, i) => ({ label: T.name(i), value: fmt(g.players[i].chips), win: i === g.winner, n: g.players[i].chips })).sort((a, b) => b.n - a.n);
        out.panel = h('div', { class: 'panel' }, h('h2', null, 'Game Over'), h('p', null, `${T.name(g.winner)} ${g.winner === v.you ? 'Have' : 'Has'} All the Chips`), standings(T, rows));
      }
      let tell = null;
      if (g.phase === 'gameOver' && seated) {
        tell = g.rebuys ? (tops.includes(me) ? `I finished furthest ahead at ${ctx.title(v)} against ${plural(n - 1, 'player')}.` : `${v.seats[g.winner].name} finished furthest ahead of me at ${ctx.title(v)}. Rematch?`)
          : g.winner === me ? `I took every chip at ${ctx.title(v)} against ${plural(n - 1, 'player')}.` : `${v.seats[g.winner].name} took every chip from me at ${ctx.title(v)}. Rematch?`;
      }
      out.controls = endControls(T, 'Deal Next Hand', tell);
    } else if (g.turn != null) {
      out.prompt = g.phase === 'draw' ? `${v.seats[g.turn].name} Is Drawing` : `Waiting for ${v.seats[g.turn].name}`;
    } else out.prompt = 'Dealing';
    if (mine && mine.out && g.phase !== 'gameOver') {
      out.prompt = ['You Are Out of Chips', out.prompt ? ' · ' : '', out.prompt];
      if (ctx.local) out.controls = (out.controls || []).concat(button('New Game', ctx.newGame));
    }
    const myMade = g.myHand || (res && res.hands[me]);
    if (mine) out.mine = mine.out ? 'Out' : [purse(mine.chips, true), chipsText(mine.chips), myMade && !sizes.narrow ? h('span', { class: 'gold' }, ' · ' + myMade) : null, myBet(mine.bet)];
    if (sizes.narrow && told && mine && out.hand) out.hand = madeLine(out.hand, myMade, !draw);
    return out;
  }

  // ---------- 52 Pickup ----------

  // The clocks on the page: the 52 Pickup stopwatch and the turn countdowns. Their elements are
  // replaced on every redraw, so one ticker writes to whatever is there now.
  const clockText = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  let clock = null, buzzed = null;
  function paintClock(el, now) {
    const left = Number(el.dataset.until) - now;
    el.textContent = clockText(left);
    el.classList.toggle('soon', left <= 10000);
    // Our own turn running out: a nudge on phones that can give one.
    if (left <= 10000 && left > 0 && el.classList.contains('turnclock') && buzzed !== el.dataset.until) {
      buzzed = el.dataset.until;
      try { if (navigator.vibrate) navigator.vibrate(200); } catch (e) { /* not allowed here */ }
    }
  }
  function runClock() {
    if (clock) return;
    clock = setInterval(() => {
      const now = performance.now();
      const sw = document.querySelector('.ptimer[data-from]');
      if (sw) sw.textContent = ((now - Number(sw.dataset.from)) / 1000).toFixed(1) + ' Seconds';
      for (const el of document.querySelectorAll('.tclock[data-until]')) paintClock(el, now);
      for (const el of document.querySelectorAll('.stimer[data-from]')) el.textContent = upText(now - Number(el.dataset.from));
      for (const el of document.querySelectorAll('.pcount[data-until]')) el.textContent = String(Math.max(1, Math.ceil((Number(el.dataset.until) - now) / 1000)));
    }, 100);
  }
  // A daily deal counts down, 3, 2, 1, and Go, before its clock starts, as 52 Pickup's scramble
  // does: the cards stay covered and the controls wait until Go, so nobody can plan on the clock's
  // time. Go bursts and is gone.
  function countDown(T, out) {
    const { g, ctx } = T, ui = ctx.ui, now = performance.now();
    if (ui.cdDeal !== g.deal) { ui.cdDeal = g.deal; ui.cdCount = null; ui.cdGo = null; }
    if (g.phase === 'count') {
      // Under the felt the board is out of reach as well as out of sight: not a card can be tabbed
      // to, pressed or named by a screen reader until Go (its cards are face down until then anyway).
      for (const el of out.felt) if (el) el.inert = true;
      if (out.hand) out.hand.inert = true;
      if (ui.cdCount == null) ui.cdCount = now;
      const until = ui.cdCount + ((CT.cards && CT.cards.COUNT_MS) || 3000);
      out.felt.push(h('div', { class: 'cdcover' }),
        h('div', { class: 'shout count' }, h('b', { class: 'pcount', 'data-until': until }, String(Math.max(1, Math.ceil((until - now) / 1000)))), h('span', null, 'Get Ready')));
      out.prompt = 'Get Ready…';
      out.counting = true;
      runClock();
    } else if (ui.cdCount != null && g.phase === 'play') {
      if (ui.cdGo == null) ui.cdGo = now;
      if (now - ui.cdGo < 700) {
        const go = h('div', { class: 'shout go' }, h('b', null, 'Go!'));
        go.style.animationDelay = -Math.round(now - ui.cdGo) + 'ms';
        out.felt.push(go);
      }
    }
  }
  // A countdown to a moment (in performance.now() time). Other players' clocks only show near the end.
  function clockEl(until, cls) {
    runClock();
    const el = h('span', { class: 'tclock ' + (cls || ''), 'data-until': until });
    paintClock(el, performance.now());
    return el;
  }

  function bestTime(ms) { // the fastest solo clear on this device
    try {
      const old = Number(localStorage.getItem('ct.pickupBest')) || 0;
      if (ms && (!old || ms < old)) localStorage.setItem('ct.pickupBest', String(ms));
      return old;
    } catch (e) { return 0; }
  }

  // Today's date where the player is, as 2026-12-06: the day a daily game belongs to.
  function localDay() {
    const d = new Date(), two = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  }
  // This device's best time on each day's scatter (or, kept under `key`, each day's Solitaire):
  // { '2026-12-06': ms }, a year and a bit of days. Before previous days could be played again
  // only the latest day's best was kept, as { day, ms }: that one is still read.
  function dailyTimes(key) {
    key = 'ct.' + (key || 'daily');
    let map = {};
    try {
      const kept = JSON.parse(localStorage.getItem(key + 'Days') || 'null'), was = JSON.parse(localStorage.getItem(key) || 'null');
      if (kept && typeof kept === 'object' && !Array.isArray(kept)) map = kept;
      if (was && typeof was.day === 'string' && was.ms > 0 && !(map[was.day] > 0 && map[was.day] <= was.ms)) map[was.day] = was.ms;
    } catch (e) { /* private mode: nothing kept */ }
    return map;
  }
  // The fastest so far on one day's game here, and, given a new time that beats it, that time kept.
  // late: the day is a previous one, played again from its list. A day first played that way is noted
  // as such, so that it does not count towards a run of days (see dailyStreak).
  function dailyBest(day, ms, key, late) {
    const map = dailyTimes(key), old = map[day] > 0 ? map[day] : 0;
    if (ms && (!old || ms < old)) {
      map[day] = ms;
      const days = Object.keys(map).sort();
      for (const d of days.slice(0, Math.max(0, days.length - 400))) delete map[d];
      try { localStorage.setItem('ct.' + (key || 'daily') + 'Days', JSON.stringify(map)); } catch (e) { /* private mode */ }
      if (late && !old) {
        const was = lateDays(key), keep = { [day]: 1 };
        for (const d of Object.keys(was)) if (map[d] > 0) keep[d] = 1; // (not a day no longer kept)
        try { localStorage.setItem('ct.' + (key || 'daily') + 'Late', JSON.stringify(keep)); } catch (e) { /* private mode */ }
      }
    }
    return old;
  }
  // The days whose first time here was a previous day played again: { '2026-12-01': 1 }.
  function lateDays(key) {
    try { const x = JSON.parse(localStorage.getItem('ct.' + (key || 'daily') + 'Late') || 'null'); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; } catch (e) { return {}; }
  }
  // '2026-12-09' as '2026-12-08'.
  const dayBefore = (day) => new Date(Date.parse(day + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);
  // How many days running a daily game has been played on the day, here: back from today, or, while
  // today's is still to play, from yesterday, so that a run is not lost before the day is out; 0 if
  // neither. A day played only later, from the list of previous days, is a gap.
  function dailyStreak(key, today) {
    const map = dailyTimes(key), late = lateDays(key), on = (d) => map[d] > 0 && !late[d];
    let day = today || localDay(), n = 0;
    if (!on(day)) day = dayBefore(day);
    while (on(day) && n < 1000) { n++; day = dayBefore(day); }
    return n;
  }
  // What a daily's share line says after the time, if anything: where the run left this player on
  // today's board, and the days running. time: how the game's times read in a sentence.
  //   ", 4th of 27 on today's board, on a 5-day streak"
  function dailyBrag(res, g, key, time) {
    if (g.past) return '';
    const b = res && res.daily && res.board, n = dailyStreak(key, g.day);
    return [b ? `${ordinal(b.rank)} of ${b.count} on today’s board${b.improved ? '' : ` with my best of ${time(b.best)}`}` : null,
      n > 1 ? `on a ${n}-day streak` : null].filter(Boolean).map((x) => ', ' + x).join('');
  }

  // A player's record at one game, from the finished games this device keeps (see myResults in
  // js/app.js): how many were played and won, and the best of them where a best means something. At
  // a game played alone against the clock (the patience games, 52 Pickup) that is the fastest; at
  // Blackjack the most ahead; where a game is scored, the lowest score where low wins and the highest
  // where high does (a game played both ways, as Rummy can be, goes by the way of its newest game).
  // Poker and Tripoley end with the winner holding every chip, and Shed is a place: no best but winning.
  // list: newest first. Gives { played, won, best: null, { ms } or { score, unit } }.
  const TIMED = ['solitaire', 'freecell', 'spider', 'pyramid', 'tripeaks', 'pickup'], NO_BEST = ['poker', 'tripoley', 'shed'];
  function gameRecord(list, game) {
    let played = 0, won = 0, ms = 0, score = null, low = null, unit = null;
    for (const r of list) {
      const me = r && r.game === game && Array.isArray(r.players) ? r.players[r.you] : null;
      if (!me) continue;
      played++;
      if (me.won) won++;
      if (TIMED.includes(game)) { if (r.players.length === 1 && r.ms > 0 && (!ms || r.ms < ms)) ms = r.ms; continue; }
      if (NO_BEST.includes(game) || (r.players.length === 1 && game !== 'blackjack') || typeof me.score !== 'number') continue;
      if (low === null) { low = !!r.low; unit = r.unit || 'Pts'; }
      if (!!r.low !== low) continue;
      if (score === null || (low ? me.score < score : me.score > score)) score = me.score;
    }
    return { played, won, best: ms ? { ms } : score !== null ? { score, unit } : null };
  }
  // A record in a line: "12 Played · 5 Won · Best 23 Pts".
  function recordText(game, rec) {
    const b = rec.best, num = (n) => (n < 0 ? '−' + (-n).toLocaleString('en-GB') : n.toLocaleString('en-GB'));
    const best = !b ? null : b.ms ? (game === 'pickup' ? `${(b.ms / 1000).toFixed(1)} Seconds` : dayTime(b.ms))
      : game === 'blackjack' ? (b.score > 0 ? `${num(b.score)} Ahead` : b.score < 0 ? `${num(-b.score)} Behind` : 'Level')
        : `${num(b.score)} ${b.unit === 'Pts' ? (Math.abs(b.score) === 1 ? 'Pt' : 'Pts') : b.unit}`;
    return [`${rec.played} Played`, `${rec.won} Won`, best ? `Best ${best}` : null].filter(Boolean).join(' · ');
  }
  // A Daily Solitaire time, to the tenth of a second: 3:41.2.
  const dayTime = (ms) => { const t = Math.max(0, Math.floor(ms / 100)); return `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`; };
  // The day's fastest on a daily board (the Daily Scatter's, or with game 'solitaire' the Daily
  // Solitaire's). mineId marks this browser's own line.
  function boardEl(d, mineId, limit, game) {
    return h('ol', { class: 'dboard' }, d.top.slice(0, limit).map((e, i) =>
      h('li', { class: e.id === mineId ? 'me' : '' },
        h('span', { class: 'bn' }, i + 1),
        h('span', { class: 'bname' }, e.name, e.id === mineId ? h('i', null, 'You') : null),
        h('span', { class: 'bt' }, game && game !== 'pickup' && game !== 'flutter' ? dayTime(e.ms) : (e.ms / 1000).toFixed(1) + ' Seconds')))); // (52 Pickup's in seconds, the deals' in minutes)
  }
  // '2026-12-05' as '5 Dec 2026'.
  function dayText(day) {
    const [y, m, d] = String(day).split('-').map(Number);
    return `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}`;
  }

  function pickupUI(T) {
    const { g, v, me, seated, ctx, n } = T, ui = ctx.ui;
    const now = performance.now();
    const byValue = g.scoring === 'rank', solo = n === 1, points = byValue || g.mystery;
    const amount = (x) => (points ? pts(x) : plural(x, 'Card'));
    const secs = (ms) => (ms / 1000).toFixed(1);
    const out = { felt: [], plates: {}, info: [], prompt: '', controls: null, hand: null, panel: null };

    // Redraws happen many times a second here, so animations are resumed from when they began.
    if (ui.pkDeal !== g.deal) { ui.pkDeal = g.deal; ui.pkThrown = g.phase === 'throw' ? now : -1e9; ui.pkPlay = null; ui.pkCount = null; ui.pkGone = {}; }
    if (g.phase === 'count' && ui.pkCount == null) ui.pkCount = now;
    if (g.phase === 'play' && ui.pkPlay == null) ui.pkPlay = now;
    if (!ui.pkSeen) { ui.pkSeen = {}; for (const x of g.grabs) ui.pkSeen[x.seq] = -1e9; }

    const lead = Math.max(...g.round);
    for (let i = 0; i < n; i++) out.plates[i] = { sub: amount(g.round[i]), hidden: true, cls: '' };
    const dk = g.flutter ? 'flutter' : 'pickup', dname = g.flutter ? 'Daily Flutter' : 'Daily Scatter';
    if (g.day) out.info.push(dname);
    if (g.rounds > 1) out.info.push(`Throw ${g.roundNo} of ${g.rounds}`);
    out.info.push(`${g.left} Left`);
    if (g.phase === 'play') { out.info.push(h('span', { class: 'ptimer', 'data-from': ui.pkPlay }, secs(now - ui.pkPlay) + ' Seconds')); runClock(); }
    else if (g.ms != null) out.info.push(h('span', { class: 'ptimer' }, secs(g.ms) + ' Seconds'));

    // Everyone's haul along the top, leaving the whole table for the mess.
    const chipX = (i) => ((i + 0.5) / n) * 100;
    if (!solo) {
      out.felt.push(h('div', { class: 'pscore' }, v.seats.map((s, i) =>
        h('div', { class: 'pchip' + (i === v.you ? ' me' : '') + (lead > 0 && g.round[i] === lead ? ' lead' : '') },
          h('span', null, s.status === 'covered' || s.took ? 'Computer for ' : '', T.name(i), s.status === 'away' ? ' (Away)' : ''), h('b', null, g.round[i]),
          g.rounds > 1 ? h('small', null, `Total ${g.scores[i] + (g.phase === 'play' || g.phase === 'throw' || g.phase === 'count' ? g.round[i] : 0)}`) : null))));
    }

    const live = seated && g.phase === 'play';
    const throwing = g.phase === 'throw';
    const elapsed = now - ui.pkThrown;
    // The Flutter is picked up each suit in order, Ace to King, all four suits at once: worked out here
    // too, counting the cards grabbed but not yet back from the table, so a wrong one shakes instead of
    // being sent.
    const flutterOk = (card) => {
      const taken = { S: 0, H: 0, D: 0, C: 0 }, mine = new Set(g.hand);
      for (const x of Object.keys(ui.pkGone)) mine.add(x);
      for (const x of mine) taken[x[1]]++;
      return taken[card[1]] < 13 && card[0] === 'A23456789TJQK'[taken[card[1]]];
    };
    for (const c of g.cards) {
      if (ui.pkGone[c.card] && now - ui.pkGone[c.card] < 1500) continue; // grabbed here, waiting for the table to agree
      // A mystery card lies face down: nobody knows what it is worth until it is picked up.
      const el = cardEl(c.down ? null : c.card, 'pcard' + (c.down ? ' mys' : '') + (throwing ? ' toss' : '') + (live ? ' ok' : ''));
      const st = el.style;
      st.setProperty('--x', c.x + '%'); st.setProperty('--y', c.y + '%'); st.setProperty('--r', c.r + 'deg');
      if (throwing) {
        st.setProperty('--mx', c.mx + '%'); st.setProperty('--my', c.my + '%');
        st.setProperty('--sx', (c.i % 2 ? 30 : -30) + 'px'); st.setProperty('--sr', (c.i % 2 ? 7 : -7) + 'deg');
        st.animationDelay = Math.round(c.i * 18 - elapsed) + 'ms';
      }
      if (live) {
        const grab = () => {
          if (ui.pkGone[c.card]) return;
          if (g.flutter && !flutterOk(c.card)) {
            el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope');
            return;
          }
          ui.pkGone[c.card] = performance.now();
          // Picked up with the keyboard: the focus moves on to the next card on the floor (it would
          // otherwise fall to the top of the page as this one vanishes).
          if (document.activeElement === el) {
            const rest = Array.from(el.parentElement.querySelectorAll('.pcard[data-press]')).filter((x) => x !== el && !x.classList.contains('gone'));
            const next = rest.find((x) => el.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING) || rest[rest.length - 1];
            if (next) { next.tabIndex = 0; next.focus({ preventScroll: true }); }
          }
          el.classList.add('gone');
          ctx.act({ type: 'grab', card: c.card });
        };
        el.addEventListener('pointerdown', (e) => { e.preventDefault(); grab(); });
        pressable(el, cardName(c.down ? null : c.card), grab);
        el.dataset.renew = ''; // (grab acts on el itself: a redraw draws it afresh, see keepFocus in app.js)
      }
      out.felt.push(el);
    }

    // A card just picked up flies off to whoever took it.
    const seen = {};
    for (const x of g.grabs) {
      seen[x.seq] = ui.pkSeen[x.seq] == null ? now : ui.pkSeen[x.seq];
      const age = now - seen[x.seq];
      if (x.down && age < 1300) { // turned over as it is taken: what it was worth, for everyone to see
        const pop = h('div', { class: 'ppop' + (x.worth < 0 ? ' bad' : x.worth === 0 ? ' nil' : '') }, signed(x.worth));
        pop.style.left = x.x + '%'; pop.style.top = x.y + '%'; pop.style.animationDelay = -Math.round(age) + 'ms';
        out.felt.push(pop);
      }
      if (age > 420) continue;
      const el = cardEl(x.card, 'pcard ghost');
      const st = el.style, mine = x.seat === v.you;
      st.setProperty('--x', x.x + '%'); st.setProperty('--y', x.y + '%'); st.setProperty('--r', x.r + 'deg');
      st.setProperty('--gx', (mine || solo ? 50 : chipX(x.seat)) + '%'); st.setProperty('--gy', mine || solo ? '108%' : '4%');
      st.animationDelay = -Math.round(age) + 'ms';
      out.felt.push(el);
    }
    ui.pkSeen = seen;

    const latest = g.grabs.filter((x) => x.seat === v.you).pop();
    // On a phone a haul of 20 or more is a squared-up stack, the last card picked up face up on it and
    // the count beside it: fanned out, that many would be slivers too thin to see.
    if (seated && sizes.narrow && g.hand.length >= 20) {
      const top = latest && g.hand.includes(latest.card) ? latest.card : g.hand[g.hand.length - 1];
      out.hand = h('div', { class: 'phaul' }, h('div', { class: 'pstack' }, cardEl(null, 'pst3'), cardEl(null, 'pst2'), cardEl(top, 'pst1')),
        h('div', { class: 'phcount' }, h('b', null, String(g.hand.length)), h('span', null, 'Cards Picked Up')));
    } else if (seated) out.hand = handEl(g.hand, { marks: latest && g.phase === 'play' ? [latest.card] : null, tags: g.bonus });

    if (throwing) {
      out.felt.push(h('div', { class: 'shout' }, h('b', null, g.flutter ? 'The Deck Flutters Down' : '52 Pickup!'), h('span', null, g.flutter ? 'Kings First, Aces on Top' : `${T.name(g.thrower)} Threw the Deck`)));
      out.prompt = 'Get Ready…';
    } else if (g.phase === 'count') {
      // 3, 2, 1, then Go: the clock starts on Go, and not a card can be picked up before it.
      const until = ui.pkCount + ((CT.pickup && CT.pickup.COUNT_MS) || 3000);
      out.felt.push(h('div', { class: 'shout count' }, h('b', { class: 'pcount', 'data-until': until }, String(Math.max(1, Math.ceil((until - now) / 1000)))), h('span', null, 'Get Ready')));
      runClock();
      out.prompt = g.flutter ? 'Each Suit in Order, Ace to King' : 'Get Ready…';
    } else if (g.phase === 'play') {
      if (now - ui.pkPlay < 700) {
        const go = h('div', { class: 'shout go' }, h('b', null, 'Go!'));
        go.style.animationDelay = -Math.round(now - ui.pkPlay) + 'ms';
        out.felt.push(go);
      }
      out.prompt = !seated ? 'Watching the Scramble' : g.flutter ? 'Each Suit in Order, Ace to King' : solo ? 'Pick Them All Up, Fast as You Can' : g.mystery ? 'Pick Them Up! Face-Down Cards Are a Gamble' : byValue ? 'Pick Them Up! Kings Are Worth the Most' : 'Pick Them Up! Every Card Is a Point';
    } else {
      const over = g.phase === 'gameOver';
      const top = v.seats.map((s, i) => i).filter((i) => g.round[i] === lead);
      let headline, line;
      if (solo) {
        // Looked up once for each throw: the page is redrawn many times while the result shows.
        // A run the server would not put on the board is not kept as a best here either.
        const refused = over && g.day && v.hosted && v.result && v.result.daily && !v.result.board;
        if (over && ui.pkBestFor !== g.deal) { ui.pkBestFor = g.deal; ui.pkBest = g.day ? dailyBest(g.day, refused ? 0 : g.ms, g.flutter ? 'dailyFlutter' : undefined, g.past) : bestTime(g.ms); }
        const old = over ? ui.pkBest : 0;
        headline = g.day ? `${dname}, ${dayText(g.day)}` : 'All Picked Up';
        line = [`52 Cards in ${secs(g.ms)} Seconds`, h('br'),
          h('span', { class: 'gold' }, !over ? `Throw ${g.roundNo} of ${g.rounds}` : g.day
            ? (refused ? '' : g.past ? (!old ? `Your First Go at This ${g.flutter ? 'Flutter' : 'Scatter'}` : g.ms < old ? `Your Best on This One! Was ${secs(old)} Seconds` : `Your Best on This One Is ${secs(old)} Seconds`)
              : !old ? `Your First Go at Today\u2019s ${g.flutter ? 'Flutter' : 'Scatter'}` : g.ms < old ? `Your Best Today! Was ${secs(old)} Seconds` : `Your Best Today Is ${secs(old)} Seconds`)
            : (!old ? 'Your First Time on This Device' : g.ms < old ? `A New Best! Was ${secs(old)} Seconds` : `Your Best Is ${secs(old)} Seconds`))];
      } else if (over) {
        headline = 'Game Over';
        line = `${g.winners.map(T.name).join(' and ')} ${g.winners.length > 1 || g.winners[0] === v.you ? 'Win' : 'Wins'} the Scramble in ${secs(g.rounds > 1 && g.allMs != null ? g.allMs : g.ms)} Seconds`; // (every throw's time together)
      } else {
        headline = `Throw ${g.roundNo} of ${g.rounds}`;
        line = `${top.map(T.name).join(' and ')} Picked Up the Most`;
      }
      const many = g.rounds > 1;
      const rows = v.seats.map((s, i) => ({
        i, label: T.name(i), n: many ? g.scores[i] : g.round[i],
        extra: many ? signed(g.round[i]) : points ? plural(g.counts[i], 'Card') : null,
        value: amount(many ? g.scores[i] : g.round[i]),
        win: over ? g.winners.includes(i) : g.round[i] === lead,
      }));
      if (many) placed(T, rows); else rows.sort((a, b) => b.n - a.n);
      // A Daily Scatter cleared at the server: where it leaves this player on the day's board.
      let board = null;
      const res = v.result;
      if (over && solo && g.day && v.hosted && res && res.daily) {
        const b = res.board, d = ctx.daily && ctx.daily(dk, g.day), listed = d && d.day === g.day && d.count ? d : null;
        board = [
          h('p', { class: 'gold' }, b ? `${ordinal(b.rank)} of ${b.count} on Today\u2019s Board${b.improved ? '' : ` With ${secs(b.best)} Seconds`}` : res.off || 'Too Fast to Count for the Board'),
          listed ? boardEl(listed, ctx.dailyMine(dk), 8) : null,
        ];
      } else if (over && solo && g.day && g.past) {
        // A previous day's scatter, played again: off the board, but shown beside it.
        const d = ctx.daily && ctx.daily(dk, g.day), listed = d && d.day === g.day && d.count ? d : null;
        board = [h('p', { class: 'dimtx' }, 'A Previous Day Played Again: It Stays Off the Board'), listed ? [h('h3', { class: 'bhead' }, 'That Day\u2019s Fastest'), boardEl(listed, null, 8)] : null];
      } else if (over && solo && g.day && !v.hosted) board = h('p', { class: 'dimtx' }, 'Played on This Device Only: No Board to Join Here');
      out.panel = h('div', { class: 'panel' }, h('h2', null, headline), h('p', null, line), board, solo ? null : standings(T, rows));
      out.prompt = over ? 'Game Over' : 'All Picked Up';
      const word = g.flutter ? 'Flutter' : 'scatter';
      const tell = !over ? null : solo && g.day ? `${dname}, ${dayText(g.day)}: I picked up all 52 cards in ${secs(g.ms)} seconds${g.flutter ? ', each suit in order from Ace to King' : ''}${dailyBrag(res, g, g.flutter ? 'dailyFlutter' : 'daily', (ms) => `${secs(ms)} seconds`)}. ${g.past ? `Anyone can play that day\u2019s ${word} again.` : `It is the same ${word} for everyone today.`} Beat that.`
        : solo ? `I picked up all 52 cards in ${secs(g.ms)} seconds at 52 Pickup. Beat that.`
        : `I picked up ${g.counts[me]} of the 52 cards at 52 Pickup${g.winners.includes(me) ? ' and won' : ''}. Your turn.`;
      out.controls = endControls(T, 'Throw Them Again', tell);
      // A table of one for the day's scatter has no lobby worth going back to.
      if (solo && g.day && out.controls) out.controls = out.controls.filter((b) => !(b && b.textContent === 'Change Players or Rules'));
    }
    return out;
  }

  // ---------- Tripoley ----------

  const STAKE_UI = [
    ['AH', () => cardText('AH')], ['KH', () => cardText('KH')], ['QH', () => cardText('QH')],
    ['JH', () => cardText('JH')], ['TH', () => cardText('TH')], ['KQ', () => [cardText('KH'), cardText('QH')]],
    ['run', () => '8·9·10'], ['kitty', () => 'Kitty'], ['pot', () => 'Pot'],
  ];

  const C_NAME = { S: 'Ace of Spades', H: 'Ace of Hearts', D: 'Ace of Diamonds', C: 'Ace of Clubs' };
  const RING = ['TH', 'JH', 'QH', 'KH', 'AH', 'KQ', 'run', 'kitty']; // round the board, clockwise from the top
  // Rummoli's board (a setting): its own cards round the ring, the Poker pot among them, and the
  // Rummoli pot (the Kitty) in the middle.
  const RUMMOLI_RING = ['TS', 'JD', 'QC', 'KH', 'AS', 'AKD', 'run', 'pot'];
  // The board's places as this table plays them (engine/tripoley.js gives them in the view): each
  // with its label, a card, two cards or words. The sequence says its three ranks: 8·9·10.
  function stakesFor(g) {
    if (!g.stakes) return STAKE_UI; // (a view from before the layout was a setting)
    const rum = g.opts.layout === 'rummoli', r = g.opts.run || 8;
    return g.stakes.map((st) => [st.id, () => (st.id === 'run' ? `${r}·${r + 1}·${r + 2}` : st.id === 'kitty' ? (rum ? 'Rummoli' : 'Kitty')
      : st.id === 'pot' ? (rum ? 'Poker' : 'Pot') : st.cards.length > 1 ? st.cards.map(cardText) : cardText(st.cards[0]))]);
  }

  // Choosing an amount, the same way for every bet and bid: Poker's raises, Tripoley's poker and the
  // spare hand. A slider; under it Min, ½ Pot and Pot (where there is a pot to measure by) and Max;
  // under those, buttons that add to the amount chosen, quicker than the slider over a wide range;
  // and the button that makes the move, after `before` (Fold, Call, Pass). The amounts are what the
  // move comes to in all (Raise to 40), from min to max. key: when it changes the slider starts
  // again at start. steps: what the step buttons add (a chip up to 50 unless said: Poker's go in big
  // blinds). pot: { to, pot, call }, the bet now, what the pot holds and what it costs
  // to call; a pot-sized raise is a call and then a raise by everything in the pot after it.
  const STEPS = [1, 5, 10, 25, 50];
  function amountControls(T, { key, min, max, start, label, go, before, steps, pot }) {
    const ui = T.ctx.ui;
    if (ui.amtKey !== key) { ui.amtKey = key; ui.amt = start; }
    const clamp = (x) => Math.max(min, Math.min(max, Math.round(x)));
    ui.amt = clamp(ui.amt);
    const goBtn = button(label(ui.amt), () => go(ui.amt), 'primary');
    // (A label may be pieces, a card among them: dragging the slider rebuilds it the same way, never as text.)
    const set = (x) => { ui.amt = clamp(x); T.ctx.rerender(); };
    const potTo = (part) => pot.to + Math.round(part * (pot.pot + pot.call));
    // (A share of the pot outside what can be chosen is no help: Min or Max is that.)
    const share = (text, part) => button(text, () => set(potTo(part)), 'small', potTo(part) < min || potTo(part) > max);
    return [
      max > min ? h('div', { class: 'raise' },
        h('input', { type: 'range', min, max, step: 1, value: ui.amt, 'aria-label': 'Amount', oninput: (e) => { ui.amt = clamp(Number(e.target.value)); goBtn.replaceChildren(...button(label(ui.amt)).childNodes); named(goBtn); } }),
        h('div', { class: 'presets' }, button('Min', () => set(min), 'small'),
          pot ? [share('\u00bd Pot', 0.5), share('Pot', 1)] : null,
          button('Max', () => set(max), 'small')),
        h('div', { class: 'presets' }, (steps || STEPS).map((d) => button('+' + fmt(d), () => set(ui.amt + d), 'small', ui.amt >= max)))) : null,
      h('div', { class: 'actions' }, before, goBtn),
    ];
  }
  function tripoleyUI(T) {
    const { g, v, me, seated, ctx, n } = T;
    const out = { felt: [], plates: {}, info: [`Deal ${g.dealNo} of ${g.deals}`], prompt: '', controls: null, hand: null, panel: null };
    const b = g.bet, pk = g.poker, res = g.result;
    const rum = g.opts.layout === 'rummoli', stakesUI = stakesFor(g), ring = rum ? RUMMOLI_RING : RING;
    const kitty = rum ? 'Rummoli Pot' : 'Kitty';
    const betting = g.phase === 'bet', show = g.phase === 'showdown', rummy = g.phase === 'rummy';
    const ended = g.phase === 'handOver' || g.phase === 'gameOver';
    const names = (list) => list.map(T.name).join(' and ');
    const verb = (list, one, many) => (list.length > 1 || list[0] === v.you ? many : one);
    // The corner Aces, where the table plays them: this deal's bets, shown all through the deal, as
    // a corner is played for in the rummy (see payCorner in engine/tripoley.js).
    const cn = g.corners && g.corner && g.corner.bets ? g.corner : null;
    const onCorner = !!cn;
    const choosing = seated && g.phase === 'corner' && !!g.mayCorner;
    // Any amount on a corner: the corner is picked first, then how many chips.
    const cornerAny = choosing && g.mayCorner.max > 1;
    if (!choosing || ctx.ui.cornerDeal !== g.dealNo) { ctx.ui.cornerDeal = g.dealNo; ctx.ui.cornerSuit = null; }
    const pickCorner = (su) => (cornerAny ? (ctx.ui.cornerSuit = su, ctx.rerender()) : ctx.act({ type: 'corner', suit: su }));

    for (let i = 0; i < n; i++) {
      const folded = b && !b.live[i] && (betting || show);
      // Running out of chips: out of the game, or with no chips this deal, sitting out the poker.
      const gone = !!(g.out && g.out[i]), sits = folded && b.sitOut && b.sitOut[i];
      out.plates[i] = {
        sub: gone ? 'Out' : sits ? 'Sits Out' : folded ? 'Folded' : [purse(g.chips[i]), fmt(g.chips[i])],
        badges: i === g.dealer ? [{ t: 'Dealer', title: 'Dealer', cls: 'word' }] : [],
        extra: [
          (i === g.dealer && g.swapped === true) || (g.sale && g.sale.buyer === i) ? (!ended ? swappedTag() : null) : null,
          (g.phase === 'auction' || g.phase === 'bidding') && g.sale.bidder === i ? h('div', { class: 'pill', title: 'Highest Bid for the Spare Hand' }, 'Bid ' + fmt(g.sale.high)) : null,
          g.phase === 'auction' && g.sale.out.includes(i) ? h('div', { class: 'made' }, 'Passed') : null,
          g.phase === 'bidding' && (g.sale.folded || []).includes(i) ? h('div', { class: 'made' }, 'Folded') : null,
          onCorner && cn.bets[i] ? h('div', { class: 'pill', title: 'Has Chips on This Corner' }, 'A' + SYM[cn.bets[i]] + (cn.amounts && cn.amounts[i] > 1 ? ' ' + fmt(cn.amounts[i]) : '')) : null,
          betting && b.paid[i] > 0 ? stakeEl('div', b.paid[i], 'Bet on the Poker Hand', null, true) : null,
          backsEl(g.counts[i]),
        ],
        cls: (g.turn === i ? 'turn ' : '') + (folded || gone ? 'folded ' : '') + ((show && pk.winners.includes(i)) || (ended && res.winner === i) ? 'won' : ''),
      };
    }

    // The layout, as the round board it is played on: the Pot in the middle and the other eight
    // stakes in a ring around it, each growing until somebody wins it.
    const feltEl = document.querySelector('.felt');
    // (Sideways, the felt's size is known before it is drawn, and nothing under it changes its height.)
    const fw = sizes.side ? sizes.w : feltEl ? feltEl.clientWidth : window.innerWidth, fh = sizes.side ? sizes.fh : feltEl ? feltEl.clientHeight : window.innerHeight * 0.6;
    // On a phone the felt is reckoned at its height with the most below it (a two-line prompt, and a
    // slider if the table bets any amount or bids for the spare hand), so the board keeps its size as
    // the controls come and go.
    const slider = g.opts.betting === 'limit' || g.opts.betting === 'nolimit' || g.opts.spare === 'auction' || g.opts.spare === 'bid' || (g.corners && g.opts.cornerBet === 'any');
    // (The allowance is for the steps above the prompt and the slider's two rows of buttons: it was
    // 60px short, and the foot of the board was cut off while betting.)
    const steady = sizes.side ? fh : Math.round(Math.min(feltEl ? fh : Infinity, sizes.h - 46 - (1.4 * sizes.cw + (slider ? 260 : 190))));
    const usualAt = (height) => Math.round(Math.max(150, Math.min(250, fw * (n >= 6 ? 0.5 : 0.56), height * 0.38))); // a full table sits closer in
    const phone = sizes.narrow ? tripoleyLayout(fw, steady, seated ? n - 1 : n, !!g.corners) : null;
    const usual = usualAt(fh);
    const L = phone && phone.size > usualAt(steady) + 10 ? phone : null; // only where it gives a clearly bigger board
    if (L) T.pos = (seat) => L.seats[seated ? (seat - me + n) % n - 1 : (seat - me + n) % n];
    // Wider screens: the board clear of the seats, as large as the felt allows at its shortest (so it
    // keeps its size as the controls under the felt come and go): with a slider under it while
    // betting or bidding, or with the rummy sequence at its foot in the rummy, never both. Placed
    // for the felt as it is now.
    let W = null, wide = null;
    if (!L && !sizes.narrow && feltEl) {
      const others = Array.from({ length: n }, (_, i) => i).filter((i) => !seated || i !== me);
      const at = (height) => others.map((i) => { const p = T.pos(i); return { x: Math.round((p.x / 100) * fw), y: Math.round((p.y / 100) * height) }; });
      const fit = (height, foot) => { const hh = Math.round(height); return tripoleyWide(fw, hh, at(hh), !!g.corners, 380, foot); };
      const below = sizes.h - 46 - 1.4 * sizes.cw; // the felt and the controls under it
      const most = slider ? [fit(below - 160, WIDE_FOOT), fit(below - 215, 0)] : [fit(below - 160, WIDE_FOOT)];
      const cap = most.every(Boolean) ? Math.min(...most.map((x) => x.size)) : 150; // (too short for a clear board: the smallest)
      W = tripoleyWide(fw, Math.round(fh), at(Math.round(fh)), !!g.corners, cap, rummy ? WIDE_FOOT : 0);
      // The felt is measured before this drawing changes the controls under it: once drawn, the board
      // is placed again for the felt as it turns out (keepSeatsIn), from the seats as they stand.
      if (W) wide = JSON.stringify({ pts: others.map((i) => T.pos(i)), corners: !!g.corners, cap, foot: rummy ? WIDE_FOOT : 0 });
    }
    const size = L ? L.size : W ? W.size : usual;
    // At the start of each deal every player antes a chip on each stake: shown on the board until the cards are played.
    const anteing = g.phase === 'corner' || g.phase === 'swap' || g.phase === 'auction' || g.phase === 'bidding';
    // (A player short of the ante dresses the stakes in order as far as their chips go.)
    const anteOn = (k) => g.chips.filter((_, i) => !(g.out && g.out[i]) && (!g.dealFrom || g.dealFrom[i] > k)).length;
    const board = h('div', { class: 'tboard', 'data-wide': wide, style: Object.assign({ width: size + 'px', height: size + 'px', fontSize: Math.max(10.5, size / 20).toFixed(1) + 'px' }, L || W ? { top: (L || W).top + 'px', transform: 'translateX(-50%)' } : null) });
    // A stake won this deal says who took it until the next deal, so its 0 reads as won, not as never
    // dressed: gold as it is won (the hearts stakes as the cards are shown, the Pot at the showdown,
    // the Kitty when someone goes out), quieter after.
    const afterPoker = show || rummy || ended;
    const wonBy = (id) => {
      if (id === 'pot') return pk && afterPoker && pk.winners.length ? { seats: pk.winners, amount: pk.amount, now: show } : null;
      if (id === 'kitty') return ended && res && res.winner != null ? { seats: [res.winner], amount: res.kitty, now: true } : null;
      const c = anteing ? null : g.claims.find((x) => x.stake === id);
      // (Paid in the rummy: gold as the card that wins it is played.)
      const top = rummy && g.pile.length ? g.pile[g.pile.length - 1].card : null;
      return c ? { seats: c.seats, amount: c.amount, now: g.phase === 'hearts' || (!!c.played && c.played === top) } : null;
    };
    for (const [id, label] of stakesUI) {
      const took = wonBy(id), claim = took && took.now ? took : null;
      const amount = id === 'pot' && betting ? g.layout.pot + b.total : g.layout[id];
      // A small board (a phone's is some 200 across, and a stake's place on it 50): who took a stake
      // is their name alone, cut short if need be, and what they took stands where the stake's
      // count was, which is 0 by then. ("You +28" was written across the name of the stake beside
      // it, and with four or five taken the board's own names could not be read.)
      const snug = !!took && id !== 'pot' && size < 270;
      const live = (id === 'pot' && betting) || (id === 'kitty' && rummy);
      const k = ring.indexOf(id), a = ((k * 45 - 90) * Math.PI) / 180; // clockwise from the top
      if (k >= 0 && (claim || live)) board.append(h('div', { class: 'twedge', style: { background: `conic-gradient(from ${k * 45 - 22.5}deg, rgba(228, 184, 92, .3) 0 45deg, transparent 45deg)` } }));
      board.append(h('div', {
        class: 'tstake' + (k < 0 ? ' tpot' : '') + (claim ? ' paid' : '') + (live ? ' live' : ''),
        style: k < 0 ? null : { left: (50 + 34.5 * Math.cos(a)).toFixed(2) + '%', top: (50 + 34.5 * Math.sin(a)).toFixed(2) + '%' },
      }, h('span', { class: 'tl' }, label()), h('b', null, snug && amount === 0 ? `+${fmt(took.amount)}` : fmt(amount)),
      took ? h('small', { class: (claim ? '' : 'took') + (snug ? ' snug' : '') || null, title: 'Won This Deal', style: snug ? { maxWidth: Math.floor(size * 0.25) + 'px' } : null },
        snug && amount === 0 ? took.seats.map(T.name).join(', ') : `${names(took.seats)} +${fmt(took.amount)}`)
        : anteing ? h('small', { class: 'ante', title: 'The Ante: A Chip From Each Player' }, `+${anteOn(stakesUI.findIndex((x) => x[0] === id))}`) : null));
    }
    if (g.corners) {
      // One corner for each Ace, at the corners of the board. On a narrow screen without the phone
      // layout (where the players sit close in beside the board) they go out in the corners of the table.
      const far = !L && fw < 560, corners = [];
      for (const [su, x, y] of [['S', 3, 3], ['H', 97, 3], ['D', 3, 97], ['C', 97, 97]]) {
        const on = onCorner && cn.bets.includes(su), won = on ? cn.won[su] || null : null;
        const pick = choosing;
        const place = (el) => (far ? corners.push(el) : board.append(el));
        const corner = h('div', {
          class: 'tcorner' + (far ? ' far' : '') + (on ? ' on' : '') + (won && won.seat != null ? ' paid' : '') + (pick ? ' pick' : '') + (pick && ctx.ui.cornerSuit === su ? ' sel' : ''),
          style: far ? { [x < 50 ? 'left' : 'right']: '8px', [y < 50 ? 'top' : 'bottom']: y < 50 ? '8px' : '22px', fontSize: board.style.fontSize } : { left: x + '%', top: y + '%' },
          title: `The ${C_NAME[su]} Corner`,
          onclick: pick ? () => pickCorner(su) : null,
        }, h('span', { class: 'tl' }, cardText('A' + su)), h('b', null, fmt(g.corners[su])),
        won ? h('small', null, won.seat != null ? `${T.name(won.seat)} +${fmt(won.amount)}` : 'Stays') : null);
        if (pick) pressable(corner, `The ${C_NAME[su]} Corner, ${chipsText(g.corners[su])}`, () => pickCorner(su));
        place(corner);
      }
      out.felt.push(...corners);
    }
    out.felt.push(board);

    // The showdown: the best five cards of everyone still in, the winner's picked out.
    if (show && pk.shown.length) {
      out.felt.push(h('div', { class: 'tshow' }, pk.shown.map((i) =>
        h('div', { class: 'ts' + (pk.winners.includes(i) ? ' win' : '') },
          h('b', null, T.name(i)),
          h('div', { class: 'holes' }, pk.hands[i].cards.map((c) => cardEl(c, 'mini'))),
          h('span', null, pk.hands[i].text)))));
    }

    // The rummy sequence on the table, lowest card first; on a phone at the foot of the felt, under the board.
    if (rummy) {
      out.felt.push(h('div', { class: 'trun' + (L ? ' low' : '') + (L && L.seats.some((x) => x.bottom != null) ? ' between' : ''), style: W ? { top: W.run + 'px', transform: 'translateX(-50%)' } : null },
        g.pile.map((t) => h('div', { class: 'tr' + (T.isNew('p' + t.card) ? ' enter' : '') }, cardEl(t.card, 'mini'), h('span', null, T.name(t.seat)))),
        g.stopped ? h('div', { class: 'tstop' }, g.missed && !g.missed.lead ? 'Missed' : 'Stopped') : null));
    }
    // Before the rummy, poker is what the hand is weighed on (keeping, swapping, bidding, betting): the
    // poker hands are a button in the top bar, beside the menu.
    if (seated && g.opts.guide !== false && ['corner', 'swap', 'auction', 'bidding', 'hearts', 'bet'].includes(g.phase)) {
      const ph = pokerHands(T, g.myBest ? g.myBest.text : null, false);
      out.modal = ph.modal;
      out.ranks = ph.btn;
    }

    const hand = seated ? g.hand : null;
    const mineLeads = seated && rummy && g.turn === me ? g.leads : null;
    // Played by hand: the card that must come next is ours, or a lead. Any cards that follow on from
    // it in the hand may go with it: a card picks itself and those below it in the run.
    const mustPlay = mineLeads && g.mustPlay;
    const nextUp = (c) => (c[0] === 'A' ? null : '23456789TJQKA'['23456789TJQKA'.indexOf(c[0]) + 1] + c[1]);
    const chains = mineLeads ? mineLeads.map((start) => { const run = [start]; for (let c = nextUp(start); c && hand.includes(c); c = nextUp(c)) run.push(c); return run; }) : null;
    const upTo = (card) => { const run = chains.find((x) => x.includes(card)); return run ? run.slice(0, run.indexOf(card) + 1) : null; };
    const playTo = (card) => { const cards = upTo(card); if (!cards) return; ctx.ui.sel = []; ctx.act({ type: mustPlay ? 'play' : 'lead', cards }); };
    // A tap plays at once, on a touch screen too: only the cards that may go next are lit, so there is nothing to confirm.
    const tapRun = (card) => playTo(card);
    ctx.ui.passable = rummy && g.mayPass ? g.dealNo + ':' + g.wanted : null; // (what a pass made now would be for: see Auto-Pass)
    const playClock = rummy && v.windowIn != null && (g.turn != null || g.open) ? clockEl(v.at + v.windowIn, g.turn === me ? 'mine' : '') : null;
    if (g.phase === 'corner') {
      // Everyone answers at once, each on their own clock.
      const waiting = g.corner && g.corner.answered ? v.seats.map((_, i) => i).filter((i) => !g.corner.answered[i] && i !== me) : [];
      if (choosing) {
        out.asked = true;
        const su = cornerAny ? ctx.ui.cornerSuit : null, M = g.mayCorner;
        if (su) {
          out.prompt = ['How Many Chips on the ', cardText('A' + su), ' Corner?'];
          out.controls = amountControls(T, { key: `corner${g.dealNo}${su}`, min: M.min, max: M.max, start: 1,
            label: (x) => ['Put ', fmt(x), ' on the ', cardText('A' + su)],
            go: (x) => ctx.act({ type: 'corner', suit: su, amount: x }),
            before: button('Another Corner', () => { ctx.ui.cornerSuit = null; ctx.rerender(); }) });
        } else {
          out.prompt = cornerAny ? 'Put Chips on a Corner Ace?' : 'Put a Chip on a Corner Ace?';
          out.controls = [h('div', { class: 'actions' },
            ['S', 'H', 'D', 'C'].map((x) => button(cardText('A' + x), () => pickCorner(x))),
            button('No Corner Bet', () => ctx.act({ type: 'corner', suit: null }), 'primary'))];
        }
      } else {
        out.prompt = `Everyone Anted ${stakesUI.length} Chips. ` + (waiting.length > 2 ? `Waiting for ${waiting.length} Players to Bet on a Corner or Not`
          : waiting.length ? `Waiting for ${waiting.map(T.name).join(' and ')} to Bet on a Corner or Not` : 'Dealing…');
        // (A stake can be taken back, and the corners answered again, while anyone else is still to answer.)
        if (seated && waiting.length && g.corner.bets && g.corner.bets[me]) out.controls = [h('div', { class: 'actions' }, button('Take Back Your Stake', () => { ctx.ui.cornerSuit = null; ctx.act({ type: 'uncorner' }); }))];
      }
      if (seated) {
        out.hand = h('div', { class: 'handnote' }, (g.opts.cornerBet === 'any' ? 'Everyone may put chips, as many as they like, on one corner at the same time' : 'Everyone may put a chip on one corner at the same time') + '; the cards are dealt once everyone has answered. If you bet on a corner and play its Ace in the rummy, you take everything on it; otherwise the chips stay for a later deal.');
      }
    } else if (g.phase === 'swap') {
      if (seated && g.turn === me) {
        out.prompt = g.sale && g.sale.unsold ? 'Nobody Bid: Keep Your Hand, or Swap It Unseen for the Spare'
          : g.maySell ? 'You Deal: Keep Your Hand, Swap It Unseen for the Spare, or Sell the Spare'
          : g.opts.spare === 'bid' ? 'You Deal: Keep Your Hand (the Others Then Bid for the Spare), or Swap It Unseen for the Spare'
          : 'You Deal: Keep Your Hand, or Swap It Unseen for the Spare';
        out.controls = [button('Keep My Hand', () => ctx.act({ type: 'swap', take: false }), 'primary'), button('Swap for the Spare Hand', () => ctx.act({ type: 'swap', take: true })),
          g.maySell ? button('Sell the Spare Hand', () => ctx.act({ type: 'sell' })) : null];
      } else out.prompt = `Everyone Anted ${stakesUI.length} Chips. Waiting for ${v.seats[g.dealer].name} to ${g.opts.spare === 'auction' && !g.sale ? 'Keep, Swap or Sell' : 'Keep or Swap'}`;
    } else if (g.phase === 'auction') {
      const sale = g.sale, top = sale.bidder != null ? `${T.name(sale.bidder)} ${sale.bidder === v.you ? 'Bid' : 'Bids'} ${fmt(sale.high)}` : 'No Bids Yet';
      if (g.mayBid) {
        const M = g.mayBid;
        out.prompt = `${v.seats[g.dealer].name} Is Selling the Spare Hand, Unseen: ${top}. Bid, or Pass for Good`;
        out.controls = M.max >= M.min
          ? amountControls(T, { key: `sale${g.dealNo}/${sale.high}`, min: M.min, max: M.max, start: M.min, label: (x) => `Bid ${fmt(x)}`, go: (x) => ctx.act({ type: 'bid', amount: x }), before: button('Pass', () => ctx.act({ type: 'pass' })) })
          : [h('div', { class: 'actions' }, button('Pass', () => ctx.act({ type: 'pass' }), 'primary'))];
      } else out.prompt = `${g.dealer === v.you ? 'You Are' : v.seats[g.dealer].name + ' Is'} Selling the Spare Hand: ${top}. Waiting for ${v.seats[g.turn].name}`;
    } else if (g.phase === 'bidding') {
      // The dealer kept their hand: the others bid for the spare in the open, any of them at any
      // moment, and each bid starts the fifteen seconds again. Silence lets it go.
      const sale = g.sale, M = g.mayBid;
      const clock = v.windowIn != null ? clockEl(v.at + v.windowIn, 'mine') : null; // (everyone's to see)
      const top = sale.bidder == null ? 'No Bids Yet' : sale.bidder === v.you ? `Yours Is the High Bid: ${fmt(sale.high)}` : `High Bid: ${T.name(sale.bidder)}, ${fmt(sale.high)}`;
      const head = seated && g.dealer === me ? 'You Kept Your Hand: The Others Are Bidding for the Spare Hand'
        : `${v.seats[g.dealer].name} Kept Their Hand: ${M ? 'Bid' : 'The Others Are Bidding'} for the Spare Hand`;
      const iFolded = seated && (sale.folded || []).includes(me);
      out.prompt = iFolded ? ['You Folded. ', top, clock] : [head, '. ', top, clock];
      if (M && M.max >= M.min) {
        out.asked = true; // not a turn, but the table would take a bid from us
        out.controls = amountControls(T, { key: `bid${g.dealNo}`, min: M.min, max: M.max, start: M.min, label: (x) => `Bid ${fmt(x)}`, go: (x) => ctx.act({ type: 'bid', amount: x }),
          before: button('Fold', () => ctx.act({ type: 'fold' })) });
      }
    } else if (g.phase === 'hearts') {
      if (g.sale && g.sale.buyer != null) {
        const by = g.sale.buyer;
        out.felt.push(swapNote(T, by, by === v.you ? 'You Bought the Spare Hand' : `${v.seats[by].name} Bought the Spare Hand`,
          `${by === v.you ? 'You paid' : 'They paid'} ${plural(g.sale.price, 'chip')} to ${g.dealer === v.you ? 'you' : v.seats[g.dealer].name} and took it, unseen.`, true));
      } else if (g.swapped === true) out.felt.push(swapNote(T, g.dealer, swapTitle(T, g.dealer), g.dealer === v.you ? 'You took the spare hand, unseen.' : 'The dealer took the spare hand, unseen.', true));
      else if (g.swapped === false) out.felt.push(swapNote(T, null, g.dealer === v.you ? 'You Kept Your Hand' : `${v.seats[g.dealer].name} Kept Their Hand`, g.sale && g.sale.open && g.sale.unsold ? 'Nobody bid for the spare hand: it stays face down.' : 'Nobody swapped: the spare hand stays face down.', true));
      const corner = !cn ? '' : Object.keys(cn.won).map((su) => {
        const cw = cn.won[su];
        return cw.seat != null ? `${T.name(cw.seat)} ${cw.seat === v.you ? 'Take' : 'Takes'} the A${SYM[su]} Corner. ` : `Nobody Who Bet Holds the A${SYM[su]}. `;
      }).join('') || (cn && cn.bets.some(Boolean) ? 'The Corners Go to a Bettor Who Plays Their Ace in the Rummy. ' : ''); // (a corner already paid: a game saved before they waited for the rummy)
      const word = rum ? 'Card' : 'Hearts'; // (Rummoli's board pays other cards than hearts)
      out.prompt = corner + (g.opts.hearts === 'rummy' ? `The ${word} Stakes Are Paid in the Rummy, to Whoever Plays the Card`
        : g.claims.length ? `Paying the ${word} Stakes` : `No Paying ${rum ? 'Cards' : 'Hearts'}: The Stakes Stay`);
    } else if (betting) {
      const L = g.actions;
      if (L) {
        out.prompt = L.toCall ? `Poker: ${fmt(L.toCall)} to Call` : 'Poker: Your Turn';
        const stay = [L.canCheck ? null : button('Fold', () => ctx.act({ type: 'fold' }), 'danger'),
          startHere(L.canCheck ? button('Check', () => ctx.act({ type: 'check' })) : button(callText(L.toCall, g.chips[me]), () => ctx.act({ type: 'call' })))];
        if (!L.fixed && L.canRaise) {
          out.controls = amountControls(T, { key: `tp${g.dealNo}/${L.current}`, min: L.current + L.min, max: L.current + L.max, start: L.current + L.min,
            label: (x) => (x === L.current + L.max && g.opts.betting === 'nolimit' && g.bet && x === g.bet.paid[me] + g.chips[me] ? `All-In ${fmt(x)}` : `${L.isBet ? 'Bet' : 'Raise to'} ${fmt(x)}`), go: (x) => ctx.act({ type: 'raise', amount: x - L.current }), before: stay,
            pot: L.pot != null ? { to: L.current, pot: L.pot, call: L.toCall } : null });
        } else out.controls = [h('div', { class: 'actions' },
          L.canCheck ? null : button('Fold', () => ctx.act({ type: 'fold' }), 'danger'),
          startHere(L.canCheck ? button('Check', () => ctx.act({ type: 'check' })) : button(callText(L.toCall, g.chips[me]), () => ctx.act({ type: 'call' }))),
          L.canRaise ? button(`${L.isBet ? 'Bet' : 'Raise to'} ${fmt(L.raiseTo)}`, () => ctx.act({ type: 'raise' }), 'primary') : null)];
      } else out.prompt = `Poker: Waiting for ${v.seats[g.turn].name}`;
    } else if (show) {
      out.prompt = `${names(pk.winners)} ${verb(pk.winners, 'Wins', 'Win')} the Pot: ${fmt(pk.amount)}${pk.winners.length > 1 ? ' Each' : ''}${pk.shown.length ? ' With ' + pk.hands[pk.winners[0]].text : ''}`;
    } else if (rummy) {
      // Played by hand, too slow: the card stays in the hand and the run stops, or the lead passes on.
      const ms = g.missed, slow = ms ? (ms.seat == null ? null : ms.seat === v.you ? 'You' : T.name(ms.seat)) : null;
      const missedLead = ms && ms.lead ? `${slow} Missed ${ms.seat === v.you ? 'Your' : 'Their'} Lead. ` : '';
      if (g.open) {
        // Anyone can jump in: everyone is told which card is wanted, nobody whose it is (its holder sees it lit).
        // Not yours: you may pass, and once everyone has, it is missed at once (nobody else is told who passed).
        out.prompt = g.passed ? ['You Don\u2019t Have the ', cardText(g.wanted), '. Waiting for Whoever Holds It ', playClock]
          : ['Next Card: The ', cardText(g.wanted), ', Whoever Holds It ', playClock];
        if (g.mayPass) out.controls = [h('div', { class: 'actions' }, button(['Pass: I Don\u2019t Have the ', cardText(g.wanted)], () => ctx.act({ type: 'pass' }), 'primary big passbtn'))];
        // Auto-Pass, where it is on: the card wanted is not in the hand, so the pass is made for you.
        // (Made a moment later, and only if the table still takes a pass for that card by then.)
        if (g.mayPass && ctx.ui.autoPass && !hand.includes(g.wanted)) {
          const key = g.dealNo + ':' + g.wanted;
          if (ctx.ui.autoPassed !== key) {
            ctx.ui.autoPassed = key;
            setTimeout(() => { if (ctx.ui.autoPass && ctx.ui.passable === key) ctx.act({ type: 'pass' }); }, 350);
          }
        }
      } else if (mustPlay) {
        out.prompt = ['Your Card: Play the ', cardText(mustPlay), ' ', playClock];
        out.controls = [button(['Play the ', cardText(mustPlay)], () => playTo(mustPlay), 'primary playbtn')];
      } else if (mineLeads && g.leadColour) {
        // The Other Colour: a suit of the other colour from the one just played.
        const suits = g.leadColour === 'red' ? `a Red Suit, ${SYM.H} or ${SYM.D}` : `a Black Suit, ${SYM.S} or ${SYM.C}`;
        out.prompt = [missedLead, g.opts.lead === 'any' ? `Your Lead: Start ${suits}, With Any Card of It` : `Your Lead: Start ${suits}, With Its Lowest Card`, playClock ? ' ' : null, playClock];
      } else if (mineLeads) {
        out.prompt = [missedLead, g.opts.lead === 'any' ? (g.notSuit ? `Your Lead: Start Any Suit but ${SYM[g.notSuit]}, With Any Card of It` : 'Your Lead: Start Any Suit, With Any Card of It')
          : g.notSuit ? `Your Lead: Start Any Suit but ${SYM[g.notSuit]} With Its Lowest Card` : 'Your Lead: Start Any Suit With Its Lowest Card', playClock ? ' ' : null, playClock];
      } else if (g.turn != null) out.prompt = [missedLead, `Waiting for ${v.seats[g.turn].name} to ${g.leading === false ? 'Play' : 'Lead'}`, playClock ? ' ' : null, playClock];
      else if (g.stopped && ms && !ms.lead) out.prompt = ms.passed ? ['Stopped: Everyone Passed on the ', cardText(ms.card)] : slow ? ['Stopped: ', slow, ' Missed the ', cardText(ms.card)] : ['Stopped: Nobody Played the ', cardText(ms.card), ' in Time'];
      else if (g.stopped && g.stopWhy === 'ace') out.prompt = 'Stopped: The Ace Ends the Run';
      else if (g.stopped && g.stopWhy === 'played') out.prompt = g.stopCard ? ['Stopped: The ', cardText(g.stopCard), ' Has Already Been Played'] : 'Stopped: The Next Card Has Already Been Played';
      else out.prompt = g.stopped ? 'Stopped: The Next Card Is in the Spare Hand' : 'Playing in Sequence';
      // Anyone can jump in: the row of buttons stays all through the rummy, so the table does not jump
      // as the pass comes and goes, with the Auto-Pass switch at its end (this table's, for this player only).
      if (seated && g.opts.play === 'manual' && g.opts.order === 'open') {
        const main = g.mayPass ? button(['Pass: I Don\u2019t Have the ', cardText(g.wanted)], () => ctx.act({ type: 'pass' }), 'primary big passbtn')
          : mustPlay ? button(['Play the ', cardText(mustPlay)], () => playTo(mustPlay), 'primary big')
          : button(g.passed ? 'Passed' : mineLeads ? (isTouch() ? 'Tap a Lit Card to Lead' : 'Choose a Lit Card to Lead') : 'Waiting', null, 'primary big', true);
        const auto = button(ctx.ui.autoPass ? 'Auto-Pass On' : 'Auto-Pass Off', () => { ctx.ui.autoPass = !ctx.ui.autoPass; ctx.ui.autoPassed = null; ctx.rerender(); }, 'big autopass' + (ctx.ui.autoPass ? ' on' : ''));
        auto.setAttribute('aria-pressed', String(!!ctx.ui.autoPass));
        auto.title = 'Pass at once whenever the card wanted is not in your hand';
        out.controls = [h('div', { class: 'actions trow' }, main, auto)];
      }
    } else {
      const over = g.phase === 'gameOver';
      // Each player's cards left, what the whole deal won or lost them (the ante, the hearts stakes,
      // the poker and the rummy together) and the chips they have now, under headings.
      // Buying back in, the game is won on chips less the starting chips given again (as in Poker).
      const net = (i) => (over && g.rebuys ? g.chips[i] - g.rebuys[i] * g.opts.chips : g.chips[i]);
      const rows = v.seats.map((s, i) => ({
        i, label: T.name(i), n: net(i),
        // (No cards left and not the one who went out: out of the game, and not dealt in.)
        left: i === res.winner ? 'Out' : !res.left[i] ? '\u2014' : fmt(res.left[i]),
        moved: g.dealFrom ? g.chips[i] - g.dealFrom[i] : null,
        win: over ? g.winners.includes(i) : res.winner != null && i === res.winner,
      }));
      placed(T, rows);
      const signed = (x) => (x > 0 ? '+' + fmt(x) : x < 0 ? '−' + fmt(-x) : '0');
      const table = h('table', { class: 'scores tdeal' },
        h('tr', null, rows.some((r) => r.move !== undefined) ? h('th', null, '') : null, h('th', null, ''), h('th', { class: 'num' }, 'Cards Left'), g.dealFrom ? h('th', { class: 'num' }, over ? 'Last Deal' : 'This Deal') : null, h('th', { class: 'num' }, over && g.rebuys ? 'Less Buy-Backs' : 'Chips')),
        rows.map((r) => h('tr', { class: r.win ? 'win' : '' },
          moveEl(rows, r),
          h('td', null, r.label),
          h('td', { class: 'num dimtx' }, r.left),
          r.moved != null ? h('td', { class: 'num ' + (r.moved > 0 ? 'up' : r.moved < 0 ? 'down' : 'dimtx') }, signed(r.moved)) : null,
          h('td', { class: 'num' }, fmt(r.n), over && g.rebuys && g.rebuys[r.i] ? h('span', { class: 'dimtx' }, ` (${plural(g.rebuys[r.i], 'Buy-Back')})`) : null))));
      const outTook = res.winner != null ? res.kitty + res.paid : 0;
      // At the End, played for with a last poker hand: everyone's five cards, the winners' in gold.
      const last = over && res.last ? res.last : null;
      const lastEl = last ? [
        h('p', { class: 'gold' }, `${names(last.winners)} ${verb(last.winners, 'Takes', 'Take')} the ${plural(last.rest, 'Chip')} Left on the Layout With the Last Poker Hand${last.winners.length > 1 ? `: ${fmt(last.amount)} Each` : ''}`),
        // (A player out of the game was dealt no last hand.)
        h('div', { class: 'sleft' }, last.hands.map((x, i) => (!x ? null : h('div', { class: 'sgroup' + (last.winners.includes(i) ? ' under' : '') },
          `${T.name(i)}: ${x.text}`, h('div', { class: 'scards' }, x.cards.map((c) => cardEl(c, 'mini'))))))),
      ] : null;
      out.panel = h('div', { class: 'panel' },
        h('h2', null, over ? 'Game Over' : `Deal ${g.dealNo}`),
        h('p', null, res.blocked
          ? `Nobody Could Start Another Suit, So Nobody Went Out: ${plural(res.paid, 'Chip')} Went Into the ${kitty}, One for Each Card Left`
          : logLine(T, `${T.name(res.winner)} Went Out and Took ${plural(outTook, 'Chip')}: ${fmt(res.kitty)} From the ${kitty} and ${fmt(res.paid)} for the Cards Left`)),
        over && res.shared ? h('p', null, res.sharedTo && res.sharedTo.length === 1 ? `${T.name(res.sharedTo[0])} ${verb(res.sharedTo, 'Takes', 'Take')} the Rest of the Layout: ${fmt(res.shared)}`
          : `The Rest of the Layout Was Shared Out${res.sharedTo ? ' Among Those Still In' : ''}: ${fmt(res.shared)} Each`) : null,
        lastEl,
        over ? h('p', { class: 'gold' }, g.rebuys ? `${names(g.winners)} ${verb(g.winners, 'Finishes', 'Finish')} Furthest Ahead`
          : g.dealNo < g.deals ? `${names(g.winners)} ${verb(g.winners, 'Has', 'Have')} All the Chips` : `${names(g.winners)} ${verb(g.winners, 'Wins', 'Win')} With the Most Chips`) : null,
        table);
      out.prompt = over ? 'Game Over' : 'Deal Finished';
      let tell = null;
      if (over && seated) {
        const place = 1 + v.seats.filter((_, i) => net(i) > net(me)).length, less = g.rebuys ? ' less buy-backs' : '';
        tell = g.winners.includes(me) ? `I won at Tripoley with ${fmt(net(me))} chips${less} after ${g.dealNo} deals.` : `I came ${ordinal(place)} of ${n} at Tripoley with ${fmt(net(me))} chips${less}.`;
      }
      out.controls = endControls(T, 'Next Deal', tell);
    }

    // Which of the deal's three games is being played, always in view above the prompt.
    const at = { hearts: 0, bet: 1, showdown: 1, rummy: 2, handOver: 3, gameOver: 3 }[g.phase];
    out.steps = h('div', { class: 'tsteps', role: 'list', 'aria-label': 'The Three Games of a Deal' },
      [rum ? 'Stakes' : 'Hearts', 'Poker', 'Rummy'].map((name, k) => h('span', {

        class: at === k ? 'now' + (T.isNew('round' + g.dealNo + name) ? ' enter' : '') : at > k ? 'done' : '', role: 'listitem',
        'aria-current': at === k ? 'step' : null,
      }, h('i', null, at > k ? '✓' : String(k + 1)), name)));

    if (hand && g.phase !== 'corner') {
      // Marked: the cards that are paying this player now, or the five that make their poker hand.
      let paying = g.phase === 'hearts' ? g.claims.filter((c) => c.seats.includes(me)).flatMap((c) => c.cards || []) : null;
      if (paying && cn) for (const su of Object.keys(cn.won)) if (cn.won[su].seat === me) paying.push('A' + su);
      // In the rummy, where the stakes are paid there: the cards in the hand that would still take one.
      let payRum = false;
      if (rummy && g.opts.hearts === 'rummy') {
        const mine = (c) => hand.includes(c) || g.pile.some((t) => t.card === c && t.seat === me);
        const taken = (id) => g.claims.some((c) => c.stake === id);
        const R = [6, 7, 8].includes(g.opts.run) ? g.opts.run : 8;
        const runs = ['S', 'H', 'D', 'C'].map((su) => [0, 1, 2].map((k) => C.RANKS[R + k - 2] + su));
        const sets = (window.CT.tripoley.LAYOUTS[rum ? 'rummoli' : 'tripoley'] || []).filter((st) => st.cards && !taken(st.id) && g.layout[st.id]).map((st) => st.cards)
          .concat(!taken('run') && g.layout.run ? runs : []);
        const live = sets.filter((cards) => cards.every(mine)).flat().filter((c) => hand.includes(c));
        if (live.length) { paying = [...new Set(live)]; payRum = true; }
      }
      const marks = paying && paying.length ? paying : (betting || show) && g.myBest ? g.myBest.cards : null;
      out.hand = handEl(hand, {
        order: 'SHCD', marks, legal: chains ? chains.flat() : null,
        onTap: mineLeads ? tapRun : null,
      });
      out.mine = g.out && g.out[me] ? 'Out of the Game' : [purse(g.chips[me], true), chipsText(g.chips[me]), (betting || show) && g.myBest ? h('span', { class: 'gold' }, ' · ' + g.myBest.text) : null,
        payRum ? h('span', { class: 'dimtx' }, ' · Outlined: Takes a Stake') : null];
    }
    return out;
  }

  // ---------- shed ----------

  const rankName = (r) => RANK_NAME[r] || r;

  // A player's cards on the table: face-down ones, with the face-up ones lying on top of them.
  // opts: legal, selAt (which face-up cards are chosen, by their place in `up`), onUp (tap a
  // face-up card: given the card and that place), onDown (tap a face-down one), cls
  // A player's cards on the table: three places, each a face-down card with a face-up one on top.
  // A card that has been played leaves its place empty and the others stay where they are, as real
  // cards would. opts.upAt / downAt say which place each card is in; opts.reveal (the game is over)
  // gives the face-down cards themselves, to be turned over where they lie.
  function shedTable(up, down, opts) {
    opts = opts || {};
    const el = h('div', { class: 'stable ' + (opts.cls || ''), 'data-keys': '' });
    if (opts.width) el.style.setProperty('--mw', opts.width + 'px');
    if (!up.length && !down) return el;
    const good = (at, len) => (at && at.length === len && at.every((k) => k >= 0) ? at : Array.from({ length: len }, (_, k) => k));
    const upAt = good(opts.upAt, up.length), downAt = good(opts.downAt, down);
    const places = Math.max(opts.places || 3, ...upAt.map((k) => k + 1), ...downAt.map((k) => k + 1));
    const flip = (i) => h('div', { class: 'sflip', style: { '--d': (0.9 + i * 0.8 - (opts.gone || 0)).toFixed(2) + 's' } }, cardEl(null, 'mini'), cardEl(opts.reveal[i], 'mini'));
    let stacked = false;
    for (let k = 0; k < places; k++) {
      const ui = upAt.indexOf(k), di = downAt.indexOf(k), c = ui >= 0 ? up[ui] : null;
      if (!c && di < 0) { el.append(h('div', { class: 'sslot gone' }, h('div', { class: 'card mini' }))); continue; }
      if (!c && opts.reveal) { el.append(h('div', { class: 'sslot' }, flip(di))); continue; }
      const ok = c ? opts.onUp && (!opts.legal || opts.legal.includes(c)) : !!opts.onDown;
      const chosen = !!c && !!opts.selAt && opts.selAt.includes(ui);
      const ce = cardEl(c || null, 'mini ' + (ok ? 'ok ' : c && opts.onUp ? 'dim ' : '') + (chosen ? 'sel' : ''));
      if (ok) {
        const go = () => (c ? opts.onUp(c, ui) : opts.onDown(di));
        ce.addEventListener('click', go);
        pressable(ce, c ? `${cardName(c)}, Face Up on the Table` : 'Face-Down Card on the Table', go, { pressed: c && opts.selAt ? chosen : null });
      }
      const under = !c || di < 0 ? null : opts.reveal ? h('div', { class: 'under shown' }, flip(di)) : h('div', { class: 'card back mini under' });
      if (under && opts.reveal) stacked = true;
      const word = c && opts.note ? opts.note(c) : null; // (opts.note: what the card does, in a word)
      if (word) el.classList.add('noted');
      el.append(h('div', { class: 'sslot' }, under, ce, word ? h('span', { class: 'snote' }, word) : null));
    }
    if (stacked) el.classList.add('stacked');
    if (opts.reveal) el.classList.add('final');
    return el;
  }

  let notesTwo = 0; // the width of screen at which Shed's words under the hand have needed two lines
  function shedHand(cards, opts, note) {
    const avail = Math.min(sizes.hw || sizes.w, 980) - 20;
    const perRow = Math.max(6, Math.floor((avail - sizes.cw) / (sizes.cw * 0.34)) + 1);
    const rows = Math.ceil(cards.length / perRow) || 1, each = Math.ceil(cards.length / rows);
    if (rows === 1) {
      // A word under each card that does something, centred under the part of the card that
      // shows. Cards of one rank side by side share a word, and in a crowded hand the words take
      // turns on two lines so they do not run together.
      const hand = handEl(cards, opts), step = handStep(cards.length), marks = [];
      let prev = null;
      cards.forEach((c, i) => {
        const t = note ? note(c) : null;
        if (t && t === prev) marks[marks.length - 1].k++; else if (t) marks.push({ i, t, k: 1 });
        prev = t;
      });
      // (Where the rules give some cards something to do, the words' room is kept under a hand that has
      // none of them just now, and two lines' room once a crowded hand has needed it: so the felt above,
      // and the pile on it, do not move as such cards come and go.)
      if (!marks.length && !opts.keepNotes) return hand;
      for (const m of marks) {
        const last = m.i + m.k === cards.length;
        m.w = (m.k - 1) * step + (last ? sizes.cw : Math.min(step, sizes.cw));
        m.mid = m.i * step + m.w / 2;
      }
      const tight = marks.some((m, k) => k && m.mid - marks[k - 1].mid < Math.max(m.w + marks[k - 1].w, (m.t.length + marks[k - 1].t.length) * 6.4) / 2 + 6);
      if (tight) notesTwo = sizes.w;
      hand.classList.add('noted');
      return h('div', { class: 'handwrap' }, hand,
        h('div', { class: 'cnotes' + (tight || (opts.keepNotes && notesTwo === sizes.w) ? ' two' : ''), style: { width: sizes.cw + (cards.length - 1) * step + 'px' } },
          // Each word hangs from a bracket: a line exactly as wide as the part of its card (or cards)
          // that shows, turned up at both ends, so it is plain which cards the word belongs to.
          marks.map((m, k) => [
            h('i', { class: 'cmark', style: { left: m.mid - m.w / 2 + 1 + 'px', width: Math.max(6, m.w - 2) + 'px' } }),
            // (Centred under its bracket, but never so near an end of the row that the word runs past it,
            // and off the screen: under a first card's sliver, "Neutralise" is wider than what shows.)
            h('span', { class: 'cnote' + (tight && k % 2 ? ' low' : ''), style: { left: Math.max(m.t.length * 3.3 + 2, Math.min(sizes.cw + (cards.length - 1) * step - m.t.length * 3.3 - 2, m.mid)) + 'px' } }, m.t),
          ])));
    }
    return h('div', { class: 'hands' }, Array.from({ length: rows }, (_, r) => handEl(cards.slice(r * each, (r + 1) * each), Object.assign({}, opts, { base: r * each }))));
  }

  // The end of the game: what the Shed was left with, and the pile as it finished (so the last
  // card played can be seen). The Shed's cards are shown as they sat on the table: each face-down
  // card turns over, one after another, behind the face-up card that lay on it, with the hand under
  // them. (They were three flat rows of small cards, the face-down ones told from the others by a
  // blue outline and a line of words saying so: "we don't like the game over view of the final
  // shed". The cards turn over on the table itself too, at the same moments, but on a phone the
  // panel lies over them.)
  function shedLeft(T) {
    const { g, v } = T, left = g.left;
    const burned = !g.pile.length && g.last && g.last.burn ? g.last.cards : null;
    const pile = burned || g.pile.slice(-6);
    const n = left ? left.hand.length + left.up.length + left.down.length : 0;
    if (!pile.length && !n) return null;
    const rev = n && left.down.length ? shedReveal(T) : null;
    const label = (...words) => h('div', { class: 'swl' + (words.length > 1 ? ' two' : '') }, words.map((w) => h('span', null, w)));
    const wide = n > 0 && left.hand.length > 5; // a big hand has the whole width, its name over it
    return h('div', { class: 'swhat' },
        n && (left.up.length || left.down.length) ? h('div', { class: 'swrow' },
          label(...(left.down.length ? ['Face Down'] : []), ...(left.up.length ? ['Face Up'] : [])),
          shedTable(left.up, left.down.length, { cls: 'shown', places: g.opts.dealt === 4 ? 4 : 3, upAt: g.upAt && g.upAt[g.shed], downAt: g.downAt && g.downAt[g.shed], reveal: left.down.length ? left.down : null, gone: rev ? rev.gone : 0 })) : null,
        n && left.hand.length ? h('div', { class: 'swrow' + (wide ? ' wide' : '') }, label(wide ? `In Hand: ${left.hand.length}` : 'In Hand'), h('div', { class: 'swhand' }, shedFan(left.hand))) : null,
        pile.length ? h('div', { class: 'swrow pile' }, label(burned ? 'Burned the Pile' : 'Pile at the End'),
          h('div', { class: 'scards' }, pile.map((c, i) => cardEl(c, 'mini' + (i === pile.length - 1 || burned ? ' last' : ''))))) : null);
  }
  // A hand laid out the way it is held: overlapping, each card's corner showing, in one row that
  // closes up to fit however many there are (and a second row once one would be too tight to read).
  function shedFan(cards) {
    const rows = Math.ceil(cards.length / 20), per = Math.ceil(cards.length / rows), out = [];
    for (let i = 0; i < cards.length; i += per) out.push(h('div', { class: 'scards fan' }, cards.slice(i, i + per).map((c) => h('span', { class: 'fc' }, cardEl(c, 'mini')))));
    return out;
  }

  // When the Shed's face-down cards started turning over, so a redraw part-way through carries on.
  function shedReveal(T) {
    const { g, ctx } = T, left = g.left;
    if (!left) return null;
    const key = g.shed + ':' + left.down.join('');
    if (!ctx.ui.shedLeft || ctx.ui.shedLeft.key !== key) ctx.ui.shedLeft = { key, at: Date.now() };
    return { cards: left.down, gone: (Date.now() - ctx.ui.shedLeft.at) / 1000 };
  }

  // The cards in `now` that were not in `before`, counting a card that is there twice.
  function added(now, before) {
    const left = before.slice();
    return now.filter((c) => { const k = left.indexOf(c); if (k < 0) return true; left.splice(k, 1); return false; });
  }
  // Where in `now` the cards `cards` are: a card there twice over takes its last places.
  function placesOf(now, cards) {
    const left = cards.slice(), at = [];
    for (let k = now.length - 1; k >= 0 && left.length; k--) { const j = left.indexOf(now[k]); if (j >= 0) { at.push(k); left.splice(j, 1); } }
    return at;
  }

  // What the next card in Shed has to be, from the card on top and what each rank does at this table.
  // On an Ace, the cards that go on anything go too: "Ace, or a 2, 3 or 10" (it once said "Ace Only").
  function shedNeed(top, fx, lower, o) {
    if (!top || (fx.by[top.rank] === 'reset' && !top.copied)) return 'Anything Goes';
    if (lower) return fx.by[top.rank] === 'under' ? `Lower Than ${rankName(top.rank)}` : `${rankName(top.rank)} or Lower`;
    if (top.rank !== 'A') return rankName(top.rank) + ' or Higher';
    const wild = C.RANKS.split('').filter((r) => r !== 'A' && ['reset', 'burn', 'copy', 'see'].includes(fx.by[r])).map(rankName);
    if (o.jokers === 'reverse' || o.jokers === 'take') wild.push('Joker');
    if (!wild.length) return 'Ace Only';
    return 'Ace, or ' + (/^[A8]/.test(wild[0]) ? 'an ' : 'a ') + (wild.length > 1 ? wild.slice(0, -1).join(', ') + ' or ' + wild[wild.length - 1] : wild[0]);
  }

  function shedUI(T) {
    const { g, v, me, seated, ctx, n } = T;
    const out = { felt: [], plates: {}, info: [g.stock ? `Stock: ${g.stock}` : 'Stock Gone', g.burnt ? `Burned: ${g.burnt}` : null], prompt: '', controls: null, hand: null, panel: null };
    const over = g.phase === 'gameOver', swapping = g.phase === 'swap';
    const place = (i) => g.out.indexOf(i) + 1;
    const my = seated ? g.my : null;
    const hand = seated ? g.hand : [], ups = seated ? g.up[me] : [];
    // What the player has chosen: places in their hand or among their face-up cards, not cards,
    // since with two decks the same card can be there twice. Forgotten once the cards there change.
    const poolOf = (from) => (from === 'hand' ? hand : ups);
    const selKey = (from) => from + ':' + poolOf(from).join();
    const ss = ctx.ui.ssel && ctx.ui.ssel.key === selKey(ctx.ui.ssel.from) ? ctx.ui.ssel : (ctx.ui.ssel = null);
    const chosenAt = (from) => (ss && ss.from === from ? ss.at : []);

    // A player who picked the pile up: what they tried on it (or the card they could not beat)
    // stays on show at their seat for a few seconds, or until their next move if that is sooner. It
    // lies over the backs of their hand, where there is room for it whatever is seated below. (At a
    // table of eight a whole round is a long while, and under the seat it lay across the next.)
    const pk = over ? null : g.picked, NOTED = 7000;
    if (pk && (!ctx.ui.took || ctx.ui.took.key !== pk.no)) { ctx.ui.took = { key: pk.no, at: Date.now() }; setTimeout(() => ctx.rerender(), NOTED + 60); }
    const noted = !!pk && Date.now() - ctx.ui.took.at < NOTED;
    const shown = pk ? (pk.tried.length ? pk.tried : pk.top ? [pk.top] : []) : [];
    const how = pk ? (pk.tried.length ? (pk.from === 'down' ? 'Turned Over' : 'Tried') : pk.from === 'joker' ? 'Took the Pile' : 'Could Not Beat') : '';
    const rev = over ? shedReveal(T) : null;
    // The others' cards are drawn as large as this screen and this many players leave room for.
    const places = g.opts.dealt === 4 ? 4 : 3, room = shedRoom(n, places), otherW = room.mw;
    const tookEl = (i) => (noted && pk.seat === i && shown.length
      ? h('div', { class: 'stook', title: `Picked Up ${plural(pk.took, 'Card')}`, style: { '--mw': Math.max(14, Math.min(22, Math.round(otherW * 0.6))) + 'px' } },
        h('span', null, how), h('span', { class: 'stcards' }, shown.map((c) => cardEl(c, 'mini')))) : null);
    const drawn = !over && room.fan; // the others' hands are drawn as backs
    const othersBacks = (i) => { const el = backsEl(g.counts[i], true); if (el) el.style.setProperty('--bw', Math.round(otherW * 0.73) + 'px'); return el; };
    for (let i = 0; i < n; i++) {
      out.plates[i] = {
        sub: swapping ? (g.ready[i] ? 'Ready' : 'Choosing') : place(i) ? ordinal(place(i)) + ' Out' : g.shed === i ? 'The Shed'
          : g.counts[i] ? plural(g.counts[i], 'Card') + ' in Hand' : g.up[i].length ? 'On Face-Up Cards' : 'On Face-Down Cards', // (not "0 Cards in Hand")
        badges: i === g.dealer ? [{ t: 'Dealer', title: 'Dealer', cls: 'word' }] : [],
        extra: [drawn ? h('div', { class: 'sover' }, othersBacks(i), tookEl(i)) : null, shedTable(g.up[i], g.down[i], { places, width: over ? 0 : otherW, upAt: g.upAt && g.upAt[i], downAt: g.downAt && g.downAt[i], reveal: rev && i === g.shed ? rev.cards : null, gone: rev ? rev.gone : 0 }), drawn ? null : tookEl(i)],
        cls: (g.turn === i || (g.grace && g.grace.waiting.includes(i)) ? 'turn ' : '') + (place(i) && !over ? 'folded ' : '') + (over && place(i) === 1 ? 'won' : ''),
      };
    }

    // What the next card has to be.
    const top = g.top;
    // Which card does what: from the game (a game saved before it said has the usual cards).
    // What each rank does (by), and the ranks with each effect, as the engine says (effects in engine/shed.js).
    const fx = g.fx && g.fx.by ? g.fx : window.CT.shed.effects(g.opts);
    const need = shedNeed(top, fx, g.lower, g.opts);
    const burned = !g.pile.length && g.last && g.last.burn ? g.last.cards : null;
    // A pick-up: the cards tried (or the one that could not be beaten) are held up in the middle
    // for a moment, then go to that player with the pile.
    // It begins when the pick-up is first seen, with nothing played since, and then runs to its end
    // whatever happens: the next player (the computer above all) may play within a second, and that
    // used to cut it off part-way, so that the cards stood in the hand before they had come down to
    // it. Now they fly on over whatever has been played (`flying`), and land when they were going to.
    // The hand of the player picking up waits for them as well: it stays as it was, the same cards in
    // the same places, until the pile reaches it (`landing`), and only then makes room and takes
    // them in. (It used to make room at once, two seconds early: the hand jumped into its new shape,
    // with gaps where the cards would be, while the pile was still held up in the middle.)
    const HELD = 1564, LAND = 2200; // milliseconds from the pick-up: held up in the middle until (68% of the 2.3 seconds it lasts, see `taken` in the styles), and reaching the hand
    let taken = null, arrive = null, flying = false, landing = null;
    const held = seated ? g.hand : [];
    const fresh = !g.pile.length && !!g.last && g.last.took != null; // nobody has played since the pick-up
    const takeKey = pk && shown.length ? 'take' + pk.no : null;
    if (takeKey && fresh && (!ctx.ui.take || ctx.ui.take.key !== takeKey)) {
      ctx.ui.take = { key: takeKey, at: Date.now() };
      // (Drawn afresh as it lands, for the hand to take the cards in, and once more when they are in,
      // so that nothing of the flight is left lying over the pile.)
      setTimeout(() => ctx.rerender(), LAND + 20);
      setTimeout(() => ctx.rerender(), LAND + 420);
    }
    if (takeKey && ctx.ui.take && ctx.ui.take.key === takeKey) {
      const take = ctx.ui.take, mine = seated && pk.seat === me;
      // Somebody has played on while it was still held up in the middle: it is held up no longer,
      // and sets off for the hand at once, so it is not left lying over the cards just played.
      if (!fresh && !take.sped && Date.now() - take.at < HELD) {
        take.sped = true; take.at = Date.now() - HELD;
        setTimeout(() => ctx.rerender(), LAND - HELD + 20);
        setTimeout(() => ctx.rerender(), LAND - HELD + 420);
      }
      const gone = Date.now() - take.at;
      if (mine && !take.cards) take.cards = ctx.ui.shedPrev ? added(held, ctx.ui.shedPrev) : [];
      if (gone < 2400) {
        flying = !fresh;
        const felt = document.querySelector('.felt'), p = T.pos(pk.seat);
        const fw = felt ? felt.clientWidth : window.innerWidth, fh = felt ? felt.clientHeight : window.innerHeight * 0.6;
        // To the player picking up, the cards fall straight down to the hand, and land in it.
        taken = { '--bd': -gone + 'ms', '--wx': mine ? '0px' : ((p.x - 50) / 100) * fw * 0.8 + 'px', '--wy': mine ? fh * 0.6 + 'px' : ((p.y - room.mid) / 100) * fh * 0.8 + 'px' };
        if (mine) taken['--me'] = 1;
      }
      if (mine && take.cards.length && gone < LAND + 400) {
        const at = placesOf(held, take.cards);
        // (A hand that was empty has nothing to keep as it was: its cards are out of sight where they will lie.)
        if (gone < LAND && at.length < held.length) landing = at;
        else arrive = { cards: take.cards, at, delay: Math.round(LAND - gone) };
      }
    }
    ctx.ui.shedPrev = held.slice();
    const heap = burned || (taken && !flying ? shown : g.pile.slice(-5));
    const mineTaken = !!taken && !!taken['--me'];
    // A burn flares up once. The time is kept from the first draw, so a redraw part-way through
    // carries the flames on from where they were instead of starting them again.
    let ablaze = null;
    if (burned) {
      const key = 'burn' + g.burnt;
      if (!ctx.ui.burn || ctx.ui.burn.key !== key) {
        ctx.ui.burn = { key, at: Date.now() };
        // Whoever burned the pile goes again, where the table's rules say so: said out loud, since
        // nothing else marks it (the turn does not change hands, so there is no Your Turn) and the
        // player who had burned it sat waiting for someone else. Asked for by a player, 11 December
        // 2026. (Not at a table just opened or come back to, where the burn is old news.)
        if (ctx.seen && g.phase === 'play' && g.opts.burnAgain && g.turn === g.last.seat) tableFlash(seated && g.last.seat === me ? 'Play Again' : `${T.name(g.last.seat)} Plays Again`, 'The pile is burned.');
      }
      const gone = Date.now() - ctx.ui.burn.at;
      if (gone < 1300) ablaze = { '--bd': -gone + 'ms' };
    }
    // A phone, with seats at the sides: the width clear between them, whatever the names (a seat is
    // 108px at its widest). The words in the middle keep to it; and with seven or eight, who have a
    // seat each side level with the stock and the pile, so does that row (`close`, and .spile.close
    // in the style sheet): how many cards there are and which way play goes are written across the
    // foot of the pile, not beside it, and the pile shows as many of its top cards as there is room
    // for (`show`, their left edges `step` apart), as near five as may be.
    // (Beside it, they and the stock went under the seats as the pile fanned out to five cards; and
    // the hint for the swap ran under the seats' face-up cards at both ends, with four or more.)
    const between = sizes.narrow && n > 3 ? Math.round(sizes.w - 2 * (Math.max(places * otherW + 3 * (places - 1), 108) + 10)) : 0;
    const close = sizes.narrow && n >= 7 ? (() => {
      const tw = Math.round(sizes.cw * 0.86), mw = Math.round(Math.max(28, sizes.cw * 0.52)); // (--tw and --mw: see measure)
      const spare = between + 8 - mw - 8 - tw; // beside the stock and its gap, and past the pile's first card
      const step = Math.min(Math.round(tw * 0.3), Math.max(Math.round(tw * 0.22), Math.floor(spare / 4)));
      return { step, show: Math.max(1, Math.min(5, 1 + Math.floor(spare / step))) };
    })() : null;
    if (!over) {
      out.felt.push(h('div', { class: 'spile' + (room.placed ? ' placed' : '') + (close ? ' close top' + close.show : ''), style: Object.assign({}, room.placed ? { top: Math.round(room.pileTop) + 'px' } : null, close ? { '--hstep': close.step + 'px' } : null) },
        h('div', { class: 'srow' },
          h('div', { class: 'sstock', title: 'Stock' }, g.stock ? [cardEl(null, 'mini'), String(g.stock)] : null),
          h('div', { class: 'sheap' + (burned ? ' burnt' : '') + (ablaze ? ' ablaze' : '') + (taken && !flying ? ' taken' : '') + (mineTaken && !flying ? ' mine' : ''), style: ablaze || (flying ? null : taken) },
            // (Somebody has played on already: what was picked up flies on over their cards. First in
            // the pile's box, and out of its flow, so the pile's own cards are counted as they were.)
            flying ? h('div', { class: 'sfly' + (mineTaken ? ' mine' : ''), style: taken, 'aria-hidden': 'true' }, shown.map((c) => cardEl(c))) : null,
            ablaze ? h('div', { class: 'sflame' }) : null,
            heap.length ? heap.map((c, i) => cardEl(c, i === heap.length - 1 && !burned && T.isNew('pile' + g.pileCount + c) ? 'enter' : '')) : h('div', { class: 'card slot' })),
          h('div', { class: 'sside' },
            (fx.reverse.length || g.opts.jokers === 'reverse') && n > 2 ? h('span', { class: 'sdir', title: 'Direction of Play' }, g.dir === 1 ? '↻' : '↺') : null,
            g.pileCount > 1 ? h('span', null, plural(g.pileCount, 'Card')) : null)),
        swapping ? null : h('div', { class: 'sneed' + (ablaze ? ' hot' : '') + (taken && !flying ? ' bad' : '') }, burned ? 'Burned' : taken && !flying ? `${T.name(pk.seat)} ${how}` : need),
        // The swap: how it is done, and what to tap next once a card is chosen. (In fewer words where
        // the seats leave it little width: on the smallest phones the long form ran to six lines,
        // down behind the player's own cards. The line over the hand says which cards.)
        swapping && seated && !g.ready[me] ? h('div', { class: 'slast shint', style: between ? { maxWidth: between + 'px' } : null }, between && between < 130 ? (!ss ? 'Tap two cards to swap them.' : ss.from === 'hand' ? 'Now tap a face-up card.' : 'Now tap a card in your hand.')
          : !ss ? 'Tap a card in your hand, then one of your face-up cards, to swap them.'
            : ss.from === 'hand' ? 'Now tap one of your face-up cards to swap them.' : 'Now tap a card in your hand to swap them.') : null,
        g.log.length && !swapping ? h('div', { class: 'slast', style: between ? { maxWidth: between + 'px' } : null }, rich(logLine(T, g.log[g.log.length - 1]))) : null));
    }

    if (!g.grace) ctx.ui.graceNow = null;
    // Cards played from the table say which places they were in, so that of two the same, the one tapped goes.
    // A jump says which chance it was for, so one that arrives too late is refused, never played as a turn.
    const go = (from, at) => { ctx.ui.ssel = null; ctx.act(Object.assign({ type: 'play', cards: at.map((i) => poolOf(from)[i]) }, from === 'up' ? { at } : null, seated && g.jumpIn ? { jump: g.jumpIn.id } : null)); };
    // Tap to choose; cards of one rank can be chosen together. With a mouse, a card with no twin is played at once.
    const pick = (from, direct) => (card, i) => {
      const pool = poolOf(from), cur = chosenAt(from);
      if (direct && !isTouch() && pool.filter((c) => c[0] === card[0]).length === 1) return go(from, [i]);
      const at = cur.includes(i) ? cur.filter((x) => x !== i) : cur.length && pool[cur[0]][0] === card[0] ? cur.concat(i) : [i];
      ctx.ui.ssel = at.length ? { from, key: selKey(from), at } : null;
      ctx.rerender();
    };
    // The places chosen there that may be played (any, if `can` is not given), and the cards in them.
    const chosen = (from, can) => chosenAt(from).filter((i) => !can || !can.length || can.includes(poolOf(from)[i]));
    const cardsAt = (from, at) => at.map((i) => poolOf(from)[i]);
    const texts = (cards) => cards.map((c) => [' ', c === JOKER ? 'Joker' : cardText(c)]);
    let handOpts = { asIs: true }, tableOpts = { cls: 'me' };
    const mySlots = seated ? { places, upAt: g.upAt && g.upAt[me], downAt: g.downAt && g.downAt[me], reveal: rev && me === g.shed ? rev.cards : null, gone: rev ? rev.gone : 0 } : {};

    if (swapping) {
      if (seated && !g.ready[me]) {
        out.asked = true; // everyone swaps at once: the table is waiting on us
        out.prompt = 'Swap Cards Between Your Hand and Your Face-Up Cards';
        // One card from the hand and one face-up card, either first, change places.
        const swap = (from) => (card, i) => {
          if (ss && ss.from !== from) {
            const h = from === 'hand' ? i : ss.at[0], u = from === 'up' ? i : ss.at[0];
            ctx.ui.ssel = null;
            return ctx.act({ type: 'swap', hand: hand[h], up: ups[u], upAt: u });
          }
          ctx.ui.ssel = ss && ss.at[0] === i ? null : { from, key: selKey(from), at: [i] };
          ctx.rerender();
        };
        handOpts = { asIs: true, selAt: chosenAt('hand'), onTap: swap('hand') };
        tableOpts = { cls: 'me', selAt: chosenAt('up'), onUp: swap('up') };
        out.controls = [button('Ready', () => { ctx.ui.ssel = null; ctx.act({ type: 'ready' }); }, 'primary')];
      } else {
        out.prompt = 'Waiting for the Others to Choose Their Cards';
        // Ready can be taken back for as long as somebody else is still choosing (asked for by a
        // player, 11 December 2026: a card seen too late could not be swapped).
        if (seated) out.controls = [button('Not Ready', () => { ctx.ui.ssel = null; ctx.act({ type: 'unready' }); })];
      }
    } else if (over) {
      const order = g.out.concat(g.shed);
      out.panel = h('div', { class: 'panel' },
        h('div', { class: 'shead' }, h('h2', null, 'Game Over'), h('p', { class: 'gold' }, `${T.name(g.shed)} ${g.shed === v.you ? 'Are' : 'Is'} the Shed`)),
        shedLeft(T),
        standings(T, order.map((i, k) => ({ label: T.name(i), value: i === g.shed ? 'The Shed' : ordinal(k + 1) + ' Out', win: k === 0 }))));
      out.prompt = 'Game Over';
      const tell = !seated ? null : g.shed === me ? `I was the Shed: the last of ${n} left holding cards.`
        : place(me) === 1 ? `I was first out at Shed, against ${n - 1} other${n > 2 ? 's' : ''}.` : `I came ${ordinal(place(me))} of ${n} at Shed.`;
      out.controls = endControls(T, '', tell);
    } else if (g.grace) {
      // A missed go can still be challenged: the players it skips have ten seconds to play an 8 (or a copying 3).
      const left = v.windowIn != null ? clockEl(v.at + v.windowIn, 'mine') : null;
      const an = (r) => (/^[A8]/.test(rankName(r)) ? 'an ' : 'a ') + rankName(r);
      const eight = fx.skip.map(an).join(' or ') || an('8'), or3 = fx.copyAll ? fx.copy.map((r) => ' or ' + an(r)).join('') : '';
      const ch = seated ? g.challenge : null;
      ctx.ui.graceNow = ch ? g.grace.id : null; // the window we are being asked about, if any
      if (ch) {
        out.asked = true; // it is not our turn, but the table is waiting on us
        out.turnSays = ['You Miss a Go', ch.can.length ? 'You may challenge it.' : null];
        const gotAt = chosenAt(ch.from).filter((i) => ch.can.includes(poolOf(ch.from)[i])), got = cardsAt(ch.from, gotAt);
        const miss = button('Miss My Go', () => { ctx.ui.ssel = null; ctx.act({ type: 'pass' }); }, ch.can.length ? '' : 'primary');
        if (ch.can.length) {
          out.prompt = [`You Miss a Go: Challenge With ${eight}${or3}? `, left];
          const on = pick(ch.from, false);
          if (ch.from === 'hand') handOpts = { asIs: true, legal: ch.can, selAt: gotAt, onTap: on };
          else tableOpts = { cls: 'me', legal: ch.can, selAt: gotAt, onUp: on };
          out.controls = [button(got.length ? ['Challenge With', texts(got)] : `Choose ${eight}${or3} to Challenge`, () => go(ch.from, gotAt), 'primary playbtn', !got.length), miss];
        } else {
          out.prompt = ['You Miss a Go: Nothing to Challenge With ', left];
          if (ch.from === 'hand') handOpts = { asIs: true, legal: [], selAt: [], onTap: null };
          out.controls = [miss];
          // Against the computer alone there is nobody to keep guessing, so the wait is skipped.
          if (ctx.local && ctx.ui.letGo !== g.grace.id) {
            const id = ctx.ui.letGo = g.grace.id;
            setTimeout(() => { if (ctx.ui.graceNow === id) ctx.act({ type: 'pass' }); }, 900);
          }
        }
      } else {
        const who = g.grace.waiting.map((i) => v.seats[i].name);
        out.prompt = [`${who.length > 1 ? who.slice(0, -1).join(', ') + ' and ' + who[who.length - 1] : who[0]} May Challenge the Missed Go `, left];
      }
    } else if (seated && g.jumpIn) {
      // A chance to jump in out of turn with the same rank as the card just played. The button
      // plays every card of that rank there is, unless some are chosen; with a mouse a card with no
      // twin goes at a click.
      const ji = g.jumpIn, left = v.windowIn != null ? clockEl(v.at + v.windowIn, 'mine') : null;
      const word = ji.rank === 'X' ? 'Joker' : rankName(ji.rank), what = (/^[A8]/.test(word) ? 'an ' : 'a ') + word;
      out.asked = true; // it is not our turn, but we may play
      out.turnSays = ['Jump In?', null];
      const gotAt = chosenAt(ji.from).filter((i) => ji.can.includes(poolOf(ji.from)[i]));
      const allAt = poolOf(ji.from).map((c, i) => (ji.can.includes(c) ? i : -1)).filter((i) => i >= 0);
      const useAt = gotAt.length ? gotAt : allAt;
      out.prompt = [`Jump In With ${what}? `, left];
      const on = pick(ji.from, true);
      if (ji.from === 'hand') handOpts = { asIs: true, legal: ji.can, selAt: gotAt, onTap: on };
      else tableOpts = { cls: 'me', legal: ji.can, selAt: gotAt, onUp: on };
      out.controls = [button(['Jump In With', texts(cardsAt(ji.from, useAt))], () => go(ji.from, useAt), 'primary playbtn'),
        button('Let It Go', () => { ctx.ui.ssel = null; ctx.act({ type: 'pass', jump: ji.id }); })];
    } else if (my) {
      const pickUp = (at) => button(`Pick Up ${plural(g.pileCount + (at ? at.length : 0), 'Card')}`, () => { ctx.ui.ssel = null; ctx.act(at ? { type: 'pickup', cards: cardsAt('up', at), at } : { type: 'pickup' }); }, 'primary', at && !at.length);
      if (my.from === 'down') {
        out.prompt = 'Your Turn: Turn Over One of Your Face-Down Cards';
        tableOpts = { cls: 'me', onDown: (i) => ctx.act({ type: 'flip', i }) };
      } else {
        const gotAt = chosen(my.from, my.can), got = cardsAt(my.from, gotAt);
        const where = my.from === 'up' ? ' From Your Face-Up Cards' : '';
        let opts;
        if (my.can.length) {
          out.prompt = `Your Turn: ${need}${where}`;
          opts = { legal: my.can, selAt: gotAt, on: pick(my.from, true) };
          out.controls = [button(got.length ? ['Play', texts(got)] : 'Choose a Card to Play', () => go(my.from, gotAt), 'primary playbtn', !got.length),
            my.mayTake ? button(`Pick Up ${plural(g.pileCount, 'Card')}`, () => { ctx.ui.ssel = null; ctx.act({ type: 'pickup' }); }) : null];
        } else if (my.take) {
          out.prompt = sizes.narrow ? 'No Face-Up Card Will Go: Choose One to Take Up' : 'None of Your Face-Up Cards Will Go: Choose Which to Take Up'; // (one line on a phone)
          opts = { selAt: gotAt, on: pick(my.from, false) };
          out.controls = [pickUp(gotAt)];
        } else {
          out.prompt = `You Cannot Play${where}: Pick Up the Pile`;
          opts = { legal: [], selAt: [], on: null };
          out.controls = [pickUp()];
        }
        if (my.from === 'hand') handOpts = { asIs: true, legal: opts.legal, selAt: opts.selAt, onTap: opts.on };
        else tableOpts = { cls: 'me', legal: opts.legal, selAt: opts.selAt, onUp: opts.on };
      }
    } else if (g.turn != null) out.prompt = `Waiting for ${v.seats[g.turn].name}: ${need}`;
    // Out already, with only the computer still playing: the rest can be played at once.
    if (v.canFinish && !over && !out.controls) {
      out.prompt = [`You Are ${ordinal(place(me))} Out. `, out.prompt];
      out.controls = [button('Finish the Game Now', () => ctx.send({ type: 'finish' }), 'primary')];
    }

    if (seated) {
      // What each card in the hand does at this table, in a word. ("Miss A Go" has its capital A on
      // purpose: the owner's choice for this label, where the rest of the site keeps small words small.)
      const o = g.opts;
      const DOES = { reset: 'Neutralise', burn: 'Burn', copy: 'Copy', lower: 'Lower', under: 'Lower Only', see: 'See-Through', skip: 'Miss A Go', reverse: 'Reverse' };
      const does = (c) => (c === JOKER ? (o.jokers === 'take' ? 'Give the Pile' : 'Reverse') : DOES[fx.by[c[0]]] || null);
      // With the hand gone the cards to play are up on the table: say so where the hand used to be, and light them up.
      const jumpUp = seated && g.jumpIn && g.jumpIn.from === 'up';
      const asked = (seated && g.challenge && g.challenge.from === 'up' && g.challenge.can.length > 0) || jumpUp;
      const live = (!!my && my.from !== 'hand') || asked;
      if (live) tableOpts.cls = 'me live';
      // The face-up cards say what they do too, as the hand does (above all while choosing which to keep up).
      // (Once the game is over the Shed's cards are in the panel, which on a phone lay over these.)
      if (!over) out.felt.push(shedTable(ups, g.down[me], Object.assign(tableOpts, mySlots, over ? null : { note: does })));
      const keepNotes = (o.jokers && o.jokers !== 'none') || C.RANKS.split('').some((r) => DOES[fx.by[r]]);
      // (Once the game is over the Shed's hand is in the panel, with the rest of what they were left with.)
      // (A pile on its way down to this hand: the hand is shown as it was, and nothing in it can be
      // pressed for the two seconds that lasts, since a place in it is not yet the place it will be.)
      if (hand.length && !over && landing) out.hand = shedHand(hand.filter((_, k) => !landing.includes(k)), { asIs: true, keepNotes }, does);
      else if (hand.length && !over) out.hand = shedHand(hand, Object.assign(handOpts, { arrive, keepNotes }), does);
      else if (!over && !swapping && !place(me)) {
        const down = !ups.length;
        out.hand = h('div', { class: 'handnote' + (live ? ' turn' : '') }, live
          ? [h('b', null, jumpUp ? 'Jump In?' : asked ? 'You Miss a Go' : 'Your Turn'), h('span', null, jumpUp ? 'Jump In From Your Face-Up Cards Above' : asked ? 'Challenge From Your Face-Up Cards Above' : down ? 'Turn Over One of Your Face-Down Cards Above' : 'Play From Your Face-Up Cards Above'), h('i', { 'aria-hidden': 'true' }, '\u2191')]
          : h('span', null, down ? 'Your Hand Is Empty: Your Face-Down Cards Are Next' : 'Your Hand Is Empty: Your Face-Up Cards Are Next'));
      }
      out.mine = place(me) ? ordinal(place(me)) + ' Out' : hand.length ? plural(hand.length, 'Card') + ' in Hand'
        : ups.length ? 'On Face-Up Cards' : g.down[me] ? 'On Face-Down Cards' : '';
    }
    // The Play button comes and goes with every turn: its row is kept through the game (see
    // renderTable), so the pile and the player's own table cards stay where they are; two rows once
    // a challenge has offered two.
    if (seated) out.hold = 'row';
    return out;
  }

  // ---------- Blackjack ----------

  // A plate hangs from its top edge, so that the hand under a name grows downwards and never pushes the
  // name off the top of the felt. The felt's height is estimated: the bar above it, the player's own hand below.
  function bjSeat(p) {
    const fh = sizes.side ? sizes.fh : sizes.h - 44 - (sizes.cw * 1.4 + 165);
    return { x: p.x, y: p.y, top: Math.round(Math.max(6, Math.min(fh - 150, (p.y / 100) * fh - 22))) };
  }

  // What a hand says about itself, and how it came out once the dealer has played. P: a Pontoon table.
  function bjTotal(hand, P) {
    if (hand.bust) return 'Bust';
    if (hand.natural) return P ? 'Pontoon' : 'Blackjack';
    if (hand.charlie) return P ? 'Five-Card Trick' : 'Five-Card Charlie';
    if (hand.bonus) return hand.bonus; // Spanish 21: a Five-Card 21, a 6-7-8 and so on
    return (hand.soft && hand.total < 21 ? 'Soft ' : '') + hand.total;
  }
  function bjTag(hand) {
    if (!hand.result) return hand.surrendered ? h('span', { class: 'bjres bad' }, 'Surrendered') : hand.rescued ? h('span', { class: 'bjres bad' }, 'Rescued') : hand.doubled ? h('span', { class: 'bjres' }, 'Doubled') : hand.bought ? h('span', { class: 'bjres' }, 'Bought') : null;
    if (hand.result === 'even') return h('span', { class: 'bjres good' }, `Even Money: Won ${fmt(hand.won)}`);
    return h('span', { class: 'bjres ' + (hand.won > 0 || hand.result === 'push' ? (hand.won > 0 ? 'good' : '') : 'bad') }, hand.won > 0 ? `Won ${fmt(hand.won)}` : hand.won < 0 ? `Lost ${fmt(-hand.won)}` : hand.result === 'push' ? 'Push' : 'Free Bet Lost');
  }
  // Why a hand of the player's own came out as it did, once the dealer has played: "Dealer's 20 Beats
  // Your 19", "Dealer Busts", "Push on 19". d: the dealer as the table sees it; who: Dealer or Banker.
  function bjWhy(hand, d, o, who) {
    const t = hand.total, theirs = `${who}\u2019s ${d.total}`;
    switch (hand.result) {
      case 'even': return 'Even Money';
      case 'surrender': return 'Surrendered';
      case 'rescue': return 'Double Rescued';
      case 'bust': return `Bust on ${t}`;
      case 'blackjack': return o.style === 'pontoon' ? 'Pontoon' : 'Blackjack';
      case 'charlie': return o.style === 'pontoon' ? 'Five-Card Trick' : 'Five-Card Charlie';
      case 'bonus': return hand.bonus || (hand.charlie ? 'Five-Card Charlie' : 'Bonus 21');
      case 'push': return o.free && d.total === 22 ? `${who}\u2019s 22 Pushes` : `Push on ${t}`;
      case 'win': return d.total > 21 ? `${who} Busts` : o.always21 && t === 21 ? 'Your 21 Always Wins' : `Your ${t} Beats ${theirs}`;
      case 'lose':
        if (d.natural) return hand.natural ? `${who} Wins Ties: Blackjack Each` : `${who} Has Blackjack`;
        return t === d.total ? `${who} Wins Ties on ${t}` : `${theirs} Beats Your ${t}`;
      default: return '';
    }
  }
  // A hand's bet, with any free bet the house put up beside it (Free Bet Blackjack).
  const bjBet = (hand, seat) => stakeEl('span', (hand.bet || 0) + (hand.free || 0), 'Bet', !hand.free ? fmt(hand.bet) : hand.bet ? `${fmt(hand.bet)} + ${fmt(hand.free)} Free` : `${fmt(hand.free)} Free`, seat);
  // A side bet, before and after its cards are known.
  const bjSide = (sb) => (!sb ? null : sb.won == null ? h('div', { class: 'pill', title: 'Side Bet' }, `Side ${fmt(sb.amount)}`)
    : h('span', { class: 'bjres ' + (sb.won > 0 ? 'good' : 'bad') }, sb.won > 0 ? `${sb.what}: Won ${fmt(sb.won)}` : `Side Bet Lost ${fmt(sb.amount)}`));
  // The house rules, written on the felt under the dealer.
  function bjRules(o) {
    const P = o.style === 'pontoon', who = P ? 'Banker' : 'Dealer', odds = { '3:2': '3 to 2', '6:5': '6 to 5', '2:1': '2 to 1' };
    const lines = [`${P ? 'Pontoon' : 'Blackjack'} Pays ${odds[o.pays] || '3 to 2'}`, o.soft17 === 'hit' ? `${who} Hits Soft 17` : `${who} Stands on 17`];
    if (o.holeCard === 'none') lines.push('No Hole Card');
    if (o.insurance && o.holeCard !== 'both') lines.push('Insurance Pays 2 to 1');
    if (o.charlie) lines.push(`${P ? 'Five-Card Trick' : 'Five-Card Charlie'} Pays ${o.charlie === '2:1' ? '2 to 1' : 'Evens'}`);
    if (o.ties === 'dealer') lines.push(`${who} Wins Ties`);
    if (o.free) lines.push(`${who}’s 22 Pushes`);
    if (o.standMin) lines.push(`${P ? 'Stick' : 'Stand'} on ${o.standMin} or More`);
    if (o.always21) lines.push('Your 21 Always Wins');
    if (o.bonuses) lines.push('Bonuses on 21');
    return (sizes.side ? lines.slice(0, 2) : lines).flatMap((x, i) => (i ? [h('br'), x] : [x])); // (sideways the first two: a third line is as wide as the room between the seats, and the Rules have them all)
  }
  const BJ_ORDINAL = ['First', 'Second', 'Third', 'Fourth'];

  function blackjackUI(T) {
    const { g, v, me, seated, ctx, n } = T;
    const over = g.phase === 'handOver' || g.phase === 'gameOver', betting = g.phase === 'bet';
    const P = g.opts.style === 'pontoon', who = P ? 'Banker' : 'Dealer', sides = g.sides || [];
    const out = { felt: [], plates: {}, info: [`Hand ${g.handNo} of ${g.hands}`, plural(g.decks, g.opts.deck === 'spanish' ? 'Spanish Deck' : 'Deck')], prompt: '', controls: null, hand: null, panel: null };
    const asked = (q, i) => q && q.asked.includes(i) && !q.answered[i];

    for (let i = 0; i < n; i++) {
      const hands = g.table[i];
      out.plates[i] = {
        sub: [purse(g.chips[i]), fmt(g.chips[i])], badges: [],
        extra: betting ? [g.bets[i] != null ? stakeEl('div', g.bets[i], 'Bet', null, true) : h('div', { class: 'made' }, 'Betting'), g.bets[i] != null ? bjSide(sides[i]) : null]
          : [h('div', { class: 'bjhands' }, hands.map((hand, k) =>
            h('div', { class: 'bjhand' + (g.turn === i && g.hi === k ? ' live' : '') + (hand.bust || hand.surrendered || hand.rescued ? ' dead' : '') },
              h('div', { class: 'holes' }, hand.cards.map((c) => cardEl(c, 'mini'))),
              h('div', { class: 'bjline' }, h('span', { class: 'bjt' }, bjTotal(hand, P)), bjBet(hand, true)),
              bjTag(hand))), g.insured[i] ? h('div', { class: 'pill', title: 'Insurance' }, `Insured ${fmt(g.insured[i])}`) : null, bjSide(sides[i]))],
        cls: ((betting ? g.bets[i] == null : g.early ? asked(g.early, i) : g.insure ? asked(g.insure, i) : g.turn === i) ? 'turn ' : '') + (over && g.round[i] > 0 ? 'won' : ''),
      };
    }

    // The dealer, in the middle of the table, with the house rules written on the felt.
    const d = g.dealer;
    out.felt.push(h('div', { class: 'bjdealer' },
      h('div', { class: 'bjname' }, who),
      h('div', { class: 'bjcards' + (d.cards.length > 3 ? ' many' : '') }, d.cards.length ? d.cards.map((c, i) => cardEl(c, T.isNew(`bjd${g.deal}.${i}.${c || 'x'}`) ? 'enter' : ''))
        : [h('div', { class: 'card slot' }), h('div', { class: 'card slot' })]),
      // (Free Bet: the dealer's 22 is not a bust but a push for every hand still in.)
      h('div', { class: 'bjsays' }, d.cards.length && !d.hidden ? h('span', { class: 'bjt' + (d.total > 21 && !(g.opts.free && d.total === 22) ? ' bad' : '') }, g.opts.free && d.total === 22 ? '22: Push' : d.total > 21 ? 'Bust' : d.natural ? (P ? 'Pontoon' : 'Blackjack') : (d.soft && d.total < 21 ? 'Soft ' : '') + d.total)
        // (Before the hole card is turned: what the card showing counts.)
        : d.hidden && d.total ? h('span', { class: 'bjt up' }, d.total === 11 && d.soft ? 'Shows an Ace' : `Shows ${d.total}`) : null),
      h('div', { class: 'bjrule' }, bjRules(g.opts))));

    // The player's own hand, or each of them after a split.
    if (seated) {
      const hands = g.table[me];
      const gap = hands.length > 2 ? 10 : 22;
      const avail = (Math.min(sizes.hw || sizes.w, 980) - 20 - (hands.length - 1) * gap) / Math.max(1, hands.length);
      out.hand = h('div', { class: 'hand bjmine' + (hands.length > 2 ? ' many' : '') }, hands.map((hand, k) => {
        const count = hand.cards.length;
        const step = count > 1 ? Math.min(hands.length === 1 && count <= 3 ? sizes.cw + 8 : sizes.cw * 0.5, (avail - sizes.cw) / (count - 1)) : sizes.cw;
        const live = g.turn === me && g.hi === k;
        const why = hand.result ? bjWhy(hand, d, g.opts, who) : '';
        return h('div', { class: 'bjown' + (live && hands.length > 1 ? ' live' : '') + (hands.length > 1 && !live && g.phase === 'play' ? ' waiting' : '') + (hand.bust || hand.surrendered || hand.rescued ? ' dead' : '') },
          h('div', { class: 'bjrow', style: { '--step': step + 'px' } }, hand.cards.map((c, i) => cardEl(c, T.isNew(`bjm${g.deal}.${k}.${i}`) ? 'arrive' : ''))),
          h('div', { class: 'bjline' }, h('span', { class: 'bjt' }, bjTotal(hand, P)), bjBet(hand), bjTag(hand)),
          why && hands.length > 1 ? h('div', { class: 'bjwhy' }, why) : null);
      }));
      const sb = sides[me];
      out.mine = [purse(g.chips[me], true), chipsText(g.chips[me]) + (g.insured[me] ? ` · Insured ${fmt(g.insured[me])}` : '')
        + (!sb ? '' : sb.won == null ? ` · Side Bet ${fmt(sb.amount)}` : sb.won > 0 ? ` · ${sb.what}: Won ${fmt(sb.won)}` : ' · Side Bet Lost')];
    }

    const act = (type) => () => ctx.act({ type });
    if (betting) {
      if (seated && g.bets[me] == null) {
        out.asked = true;
        out.prompt = 'Place Your Bet';
        // A side bet is chosen first (it stays chosen from hand to hand), then the main bet places both.
        // (Short of chips, the largest side bet there is that still leaves the smallest bet.)
        const side = g.opts.side !== 'off' ? [0].concat(g.sideSizes || []).filter((x) => x <= (ctx.ui.bjSide || 0) && x + g.min <= g.chips[me]).pop() || 0 : 0;
        const place = (b) => () => ctx.act(Object.assign({ type: 'bet', amount: b }, side ? { side } : null));
        // The last bet again, first and in gold; then every size, three to a row on a phone.
        const again = g.last && g.last[me] && g.last[me] + side <= g.chips[me] ? g.last[me] : null;
        const bets = [again ? h('div', { class: 'actions bjagain' }, button(`Rebet ${fmt(again)}`, place(again), 'primary')) : null,
          h('div', { class: 'bjbets', role: 'group', 'aria-label': 'Bet' }, g.betSizes.map((b) => button(fmt(b), place(b), 'betbtn', b + side > g.chips[me])))];
        out.controls = g.opts.side === 'off' ? bets : [h('div', { class: 'bjside', role: 'group', 'aria-label': 'Side Bet' },
          h('span', { class: 'bjsidel' }, g.opts.side === 'pairs' ? 'Perfect Pairs' : '21+3'),
          [0].concat(g.sideSizes || []).map((x) => button(x ? fmt(x) : 'None', () => { ctx.ui.bjSide = x; ctx.rerender(); }, 'small' + (x === side ? ' on' : ''), x + g.min > g.chips[me])))].concat(bets);
      } else {
        out.prompt = 'Waiting for the Other Bets';
        // (A bet can be taken back, and another placed, while anyone else is still to bet.)
        if (seated && g.bets[me] > 0) out.controls = [h('div', { class: 'actions' }, button('Change Your Bet', () => ctx.act({ type: 'unbet' })))];
      }
    } else if (g.phase === 'early') {
      if (seated && asked(g.early, me)) {
        out.asked = true;
        const up = d.cards[0];
        out.prompt = up ? [`The ${who} Shows `, cardText(up), ': Surrender Early?'] : 'Surrender Early?';
        out.controls = [button(`Surrender, Keep ${fmt(g.table[me][0].bet / 2)}`, () => ctx.act({ type: 'early', give: true })), button('Play On', () => ctx.act({ type: 'early', give: false }), 'primary')];
      } else out.prompt = 'Waiting for the Others to Decide on Surrender';
    } else if (g.phase === 'insure') {
      const hand = seated ? g.table[me][0] : null;
      if (seated && asked(g.insure, me)) {
        out.asked = true;
        const half = hand.bet / 2;
        if (hand.natural) {
          out.prompt = 'You Have Blackjack Against an Ace: Take Even Money?';
          out.controls = [button(`Take ${fmt(hand.bet)} Now`, () => ctx.act({ type: 'insure', take: true })), button('Play On', () => ctx.act({ type: 'insure', take: false }), 'primary')];
        } else {
          out.prompt = 'The Dealer Shows an Ace: Take Insurance?';
          out.controls = [button(`Insure ${fmt(half)} to Win ${fmt(half * 2)}`, () => ctx.act({ type: 'insure', take: true })), button('No Insurance', () => ctx.act({ type: 'insure', take: false }), 'primary')];
        }
      } else out.prompt = 'Waiting for the Others to Decide on Insurance';
    } else if (g.phase === 'play') {
      if (seated && g.turn === me) {
        const hand = g.table[me][g.hi], can = g.can;
        out.prompt = (g.table[me].length > 1 ? `${BJ_ORDINAL[g.hi]} Hand: ` : 'Your Turn: ') + bjTotal(hand, P)
          + (can.stand === false ? ` · ${P ? 'Twist' : 'Hit'} to ${g.opts.standMin} or More` : can.rescue ? ' · Stand or Rescue?' : '');
        // Hit and Stand side by side, the same size and weight, across the dock for a thumb; the rest under them.
        out.controls = [h('div', { class: 'actions bjgo' }, can.hit !== false ? button(P ? 'Twist' : 'Hit', act('hit'), 'bjbig') : null, button(P ? 'Stick' : 'Stand', act('stand'), 'bjbig', can.stand === false)),
          can.buy ? button(`Buy for ${fmt(can.buy)}`, act('buy')) : null,
          can.double ? button(can.freeDouble ? 'Free Double' : 'Double', act('double')) : null, can.split ? button(can.freeSplit ? 'Free Split' : 'Split', act('split')) : null,
          can.surrender ? button('Surrender', act('surrender')) : null,
          can.rescue ? button(`Rescue, Take Back ${fmt(can.rescueBack)}`, act('rescue')) : null];
      } else out.prompt = `${T.name(g.turn)} to Play`;
    } else if (g.phase === 'dealer') out.prompt = `The ${who}’s Turn`;
    else {
      const r = seated ? g.round[me] : 0, mineH = seated ? g.table[me] : [];
      // Why, for a single hand ("Dealer Busts: You Won 50"); after a split, each hand says so under it.
      const why = mineH.length === 1 && mineH[0].result ? bjWhy(mineH[0], d, g.opts, who) : mineH.length > 1 ? `${mineH.length === 2 ? 'Two' : mineH.length === 3 ? 'Three' : 'Four'} Hands` : '';
      out.prompt = !seated ? 'Hand Over' : (why ? why + ': ' : '') + (r > 0 ? `You Won ${fmt(r)}` : r < 0 ? `You Lost ${fmt(-r)}` : 'Your Bet Comes Back');
      let tell = null;
      if (g.phase === 'gameOver') {
        const rows = placed(T, g.net.map((x, i) => ({ i, n: x, label: T.name(i), value: signed(x), win: g.winners.includes(i), x })));
        const mine = seated ? g.net[me] : 0;
        const line = n === 1 ? (g.net[0] >= 0 ? `${T.name(0)} Finished ${fmt(g.net[0])} Ahead` : `${T.name(0)} Finished ${fmt(-g.net[0])} Behind`)
          : `${g.winners.map(T.name).join(' and ')} Finished Furthest Ahead`;
        out.panel = h('div', { class: 'panel' }, h('h2', null, 'Game Over'), h('p', null, line), n > 1 ? standings(T, rows, 'Chips') : null);
        if (seated && mine > 0) tell = `I finished ${fmt(mine)} chips ahead of the ${P ? 'banker at Pontoon' : g.opts.style === 'spanish' ? 'dealer at Spanish 21' : g.opts.style === 'freebet' ? 'dealer at Free Bet Blackjack' : 'dealer at Blackjack'}, over ${g.hands} hands.`;
      }
      out.controls = endControls(T, 'Deal Next Hand', tell);
    }
    // The buttons change with every step of a hand: the bets, then Hit and Stand, then none while the
    // others and the dealer play. Their room is kept all through it (see renderTable), as tall as the
    // bets, the tallest of them, from the first hand: so the felt is one height and the dealer's cards
    // stay where they are.
    if (seated) {
      out.hold = 'row';
      // (Two sets to measure: the bets, tallest on a phone, and Hit and Stand with Double and Split, tallest on a wider screen.)
      out.tallest = () => ({ sets: [
        [g.opts.side === 'off' ? null : h('div', { class: 'bjside' }, h('span', { class: 'bjsidel' }, '21+3'), [0].concat(g.sideSizes || []).map((x) => button(x ? fmt(x) : 'None', null, 'small'))),
          h('div', { class: 'actions bjagain' }, button('Rebet', null, 'primary')), h('div', { class: 'bjbets' }, (g.betSizes || []).map((x) => button(fmt(x), null, 'betbtn')))],
        [h('div', { class: 'actions bjgo' }, button('Hit', null, 'bjbig'), button('Stand', null, 'bjbig')), button('Double'), button('Split')]] });
    }
    return out;
  }

  // ---------- Solitaire ----------

  const upText = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  // A clock counting up from a moment given by the wall clock.
  function sinceEl(t0) {
    runClock();
    const from = performance.now() - (Date.now() - t0);
    return h('span', { class: 'stimer', 'data-from': from }, upText(performance.now() - from));
  }

  // Dragging. One drag at a time, kept outside the drawing of the table: a race redraws the board
  // whenever anybody moves, and the cards in the hand have to outlast that. A press that does not
  // move is left alone, so a tap still works as it always did.
  let solDrag = null, solQuiet = 0, solQuietSet = false;
  function solDragClear(d) {
    clearTimeout(d.kill);
    for (const t of [window, d.src]) { t.removeEventListener('pointermove', d.move); t.removeEventListener('pointerup', d.up); t.removeEventListener('pointercancel', d.up); }
    window.removeEventListener('blur', d.up);
    if (d.ghost) d.ghost.remove();
    document.documentElement.classList.remove('sdragging');
    if (solDrag === d) solDrag = null;
  }
  // d: { from, count, card (the top card of what is lifted), places, send, redraw, forget, miss (let go
  // where it cannot go: optional) }
  function solDragStart(e, d) {
    if (solDrag || e.button > 0 || e.isPrimary === false) return;
    if (!solQuietSet) { solQuietSet = true; window.addEventListener('click', (ev) => { if (performance.now() < solQuiet) { ev.stopPropagation(); ev.preventDefault(); } }, true); } // the click that ends a drag is not a tap
    solDrag = d;
    Object.assign(d, { src: e.currentTarget, id: e.pointerId, x0: e.clientX, y0: e.clientY, on: false, over: null, ghost: null, last: null });
    const board = () => document.querySelector('.sol:not(.sdrag)');
    const home = (b) => b.querySelector(`.fnd[data-suit="${d.card[1]}"]`);
    // Where the cards in the hand would land: the allowed place their top card covers most of.
    // Anywhere below a column counts as that column.
    const dropAt = () => {
      const b = board();
      if (!b || !d.ghost.firstChild) return null;
      const c = d.ghost.firstChild.getBoundingClientRect(), floor = b.getBoundingClientRect().bottom;
      let best = null, most = c.width * c.height * 0.12;
      const spots = [...b.querySelectorAll('.scol[data-drop]')].filter((el) => d.places.includes(el.dataset.drop)).map((el) => [el, el, floor]);
      if (d.places.includes('f')) for (const el of b.querySelectorAll('.fnd')) spots.push([el, home(b), 0]); // any of the four: the card knows its own
      for (const el of b.querySelectorAll('.cell[data-drop]')) if (d.places.includes(el.dataset.drop)) spots.push([el, el, 0]); // FreeCell's free cells
      for (const [el, target, low] of spots) {
        const r = el.getBoundingClientRect();
        const w = Math.min(c.right, r.right) - Math.max(c.left, r.left), t = Math.min(c.bottom, Math.max(r.bottom, low)) - Math.max(c.top, r.top);
        if (w > 0 && t > 0 && w * t > most) { most = w * t; best = target; }
      }
      return best;
    };
    const lift = () => {
      const b = board();
      const cards = b ? [...b.querySelectorAll(`[data-from="${d.from}"]`)].filter((c) => +c.dataset.count <= d.count) : [];
      if (!cards.length) return false;
      const r0 = cards[0].getBoundingClientRect();
      d.cards = cards.map((c) => c.dataset.card);
      d.ghost = h('div', { class: 'sol sdrag', style: { left: r0.left + 'px', top: r0.top + 'px', '--sw': b.style.getPropertyValue('--sw') } });
      for (const c of cards) {
        const k = c.cloneNode(true), r = c.getBoundingClientRect();
        k.classList.remove('sel', 'ok', 'enter', 'lifted');
        k.style.left = (r.left - r0.left) + 'px'; k.style.top = (r.top - r0.top) + 'px';
        d.ghost.append(k);
      }
      document.body.append(d.ghost);
      document.documentElement.classList.add('sdragging');
      d.on = true;
      // Mark the board as it stands, without redrawing it: a redraw would take away the card under the finger.
      d.forget();
      for (const el of b.querySelectorAll('.sel, .ok, .place')) el.classList.remove('sel', 'ok', 'place');
      for (const c of cards) c.classList.add('lifted');
      for (const el of b.querySelectorAll('.scol[data-drop]')) {
        if (!d.places.includes(el.dataset.drop)) continue;
        el.classList.add('place');
        const top = el.querySelector('[data-count="1"]'); if (top) top.classList.add('ok');
      }
      if (d.places.includes('f') && home(b)) home(b).classList.add('place');
      for (const el of b.querySelectorAll('.cell[data-drop]')) if (d.places.includes(el.dataset.drop)) el.classList.add('place');
      return true;
    };
    d.move = (ev) => {
      if (solDrag !== d || d.done || ev.pointerId !== d.id || ev === d.last) return;
      d.last = ev;
      if (!d.on && (Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < 7 || !lift())) return;
      d.ghost.style.transform = `translate(${ev.clientX - d.x0}px, ${ev.clientY - d.y0}px)`;
      const el = dropAt();
      if (el !== d.over) { if (d.over) d.over.classList.remove('over'); if (el) el.classList.add('over'); d.over = el; }
    };
    d.up = (ev) => {
      if (solDrag !== d || d.done || (ev.pointerId != null && ev.pointerId !== d.id)) return;
      if (!d.on) return solDragClear(d); // it never moved: a tap, and the click does the work
      d.done = true;
      solQuiet = performance.now() + 400;
      const el = ev.type === 'pointerup' ? dropAt() : null;
      if (el) {
        // The cards stay where they were let go until the table is drawn again with them in place.
        d.dropped = true;
        d.kill = setTimeout(() => { solDragClear(d); d.redraw(); }, 1500);
        d.send({ type: 'move', from: d.from, to: el.classList.contains('fnd') ? 'f' : el.dataset.drop, count: d.count });
      } else {
        // Nowhere to go: back where they came from (and the table may say why).
        if (d.miss) d.miss();
        d.ghost.style.transition = 'transform .16s ease-out';
        d.ghost.style.transform = 'translate(0, 0)';
        d.kill = setTimeout(() => { solDragClear(d); d.redraw(); }, 170);
      }
    };
    for (const t of [window, d.src]) { t.addEventListener('pointermove', d.move); t.addEventListener('pointerup', d.up); t.addEventListener('pointercancel', d.up); }
    window.addEventListener('blur', d.up);
  }

  // ---------- Solitaire: the win ----------
  // When the last card is home the four piles empty themselves, kings first: each card hops off its
  // pile and bounces away across the felt, leaving a picture of itself behind at every step. It is
  // drawn on one canvas laid over the felt, which is handed from each drawing of the table to the
  // next for as long as it lasts. A tap puts a stop to it.
  // every: seconds between cards leaving their piles, closer together where there are many (Spider's
  // 104), so that the last has gone within `most` seconds and the result is never held long.
  const SHOW = { every: 0.11, most: 4.4, gravity: 2600, bounce: 0.8, step: 1 / 60 };
  const SHOW_RANKS = 'KQJT98765432A';
  let solShow = null;
  const stillOnly = () => !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // A card's face as the style sheet draws it in Solitaire, painted once and stamped many times.
  function cardFace(card, w, ht, scale, family) {
    const cv = document.createElement('canvas'), c = cv.getContext('2d'), r = w * 0.09;
    cv.width = Math.ceil(w * scale); cv.height = Math.ceil(ht * scale);
    c.scale(scale, scale);
    c.beginPath();
    c.moveTo(r, 0.5); c.arcTo(w - 0.5, 0.5, w - 0.5, ht - 0.5, r); c.arcTo(w - 0.5, ht - 0.5, 0.5, ht - 0.5, r); c.arcTo(0.5, ht - 0.5, 0.5, 0.5, r); c.arcTo(0.5, 0.5, w - 0.5, 0.5, r);
    c.closePath();
    const paper = c.createLinearGradient(0, 0, w * 0.5, ht);
    paper.addColorStop(0, '#fffdf7'); paper.addColorStop(1, '#f1ead8');
    c.fillStyle = paper; c.fill();
    c.strokeStyle = 'rgba(0, 0, 0, .34)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = card[1] === 'H' || card[1] === 'D' ? '#c5222b' : '#171b20';
    const rank = card[0] === 'T' ? '10' : card[0], base = ht * 0.04 + w * 0.27;
    c.textBaseline = 'alphabetic';
    c.font = `700 ${w * 0.31}px ${family}`;
    if ('letterSpacing' in c) c.letterSpacing = `${-w * 0.0155}px`;
    c.fillText(rank, w * 0.05, base);
    const after = w * 0.05 + c.measureText(rank).width + 1;
    if ('letterSpacing' in c) c.letterSpacing = '0px';
    c.font = `${w * 0.26}px ${family}`;
    c.fillText(SYM[card[1]], after, base);
    c.font = `${w * 0.6}px ${family}`;
    c.textAlign = 'right';
    c.fillText(SYM[card[1]], w * 0.93, ht * 0.97 - w * 0.12);
    return cv;
  }

  function solShowStop(s, tapped) {
    if (!s || s.over) return;
    s.over = true;
    cancelAnimationFrame(s.raf);
    s.hush();
    if (tapped) { s.gone = true; s.redraw(); } // the canvas is left out of the next drawing, and the result shows at once
    else s.canvas.classList.add('done');
  }

  function solShowRun(s) {
    const cv = s.canvas, felt = cv.parentNode;
    if (!felt || !cv.isConnected) return solShowStop(s);
    const box = felt.getBoundingClientRect(), W = box.width, H = box.height, scale = Math.min(2, window.devicePixelRatio || 1);
    const piles = Array.from(felt.querySelectorAll('.fnd'), (el) => { const b = el.getBoundingClientRect(); return { suit: el.dataset.suit, x: b.left - box.left, y: b.top - box.top, w: b.width, h: b.height }; });
    if (!piles.length || !W || !H) return solShowStop(s);
    const w = piles[0].w, ht = piles[0].h, family = getComputedStyle(document.body).fontFamily;
    cv.width = Math.round(W * scale); cv.height = Math.round(H * scale);
    const c = cv.getContext('2d');
    c.scale(scale, scale);
    const waiting = [];
    for (const rank of SHOW_RANKS) for (const p of piles) waiting.push({ face: cardFace(rank + p.suit, w, ht, scale, family), x: p.x, y: p.y });
    const flying = [], floor = H - ht;
    let last = performance.now(), owed = 0, clock = 0, sent = 0, steps = 0;
    const frame = (now) => {
      if (s.over) return;
      if (!cv.isConnected) return solShowStop(s); // the table has gone
      // Every step is drawn however seldom the screen is, so a slow device shows the same picture in the same time.
      owed = Math.min(owed + (now - last) / 1000, 0.5); last = now;
      for (; owed >= SHOW.step; owed -= SHOW.step) {
        clock += SHOW.step;
        const stamp = ++steps % 2 === 0; // a picture at every other step: close enough to read as movement, far enough apart to see each card
        while (waiting.length && clock >= sent * s.every) {
          const card = waiting.shift(), side = Math.random() < 0.5 ? -1 : 1;
          // Sideways at a pace that crosses the felt in two to five seconds, with a hop or a drop to start.
          card.vx = side * W * (0.2 + Math.random() * 0.3); card.vy = -Math.random() * 520;
          flying.push(card); sent++;
        }
        for (let i = flying.length - 1; i >= 0; i--) {
          const card = flying[i];
          card.vy += SHOW.gravity * SHOW.step;
          card.x += card.vx * SHOW.step; card.y += card.vy * SHOW.step;
          if (card.y > floor) { card.y = floor; card.vy = -card.vy * SHOW.bounce; }
          if (stamp) c.drawImage(card.face, card.x, card.y, w, ht);
          if (card.x + w < 0 || card.x > W) flying.splice(i, 1);
        }
      }
      if (!waiting.length && !flying.length) return solShowStop(s);
      s.raf = requestAnimationFrame(frame);
    };
    s.raf = requestAnimationFrame(frame);
  }

  // Called at every drawing of a solved game. Gives the canvas to lay over the felt (starting the
  // show the first time the win is seen), or nothing once it has been tapped away.
  // piles: the foundations the cards fly from (Spider's eight, four elsewhere).
  function solShowFor(key, fresh, redraw, piles = 4) {
    if (solShow && solShow.key !== key) { solShowStop(solShow); solShow = null; }
    if (solShow) {
      // A screen that has changed shape under it: the picture no longer fits, so it goes.
      if (!solShow.gone && (solShow.w !== sizes.w || solShow.h !== sizes.h)) { solShowStop(solShow); solShow.gone = true; }
      return solShow.gone ? null : solShow.canvas;
    }
    if (!fresh) return null;
    const every = Math.min(SHOW.every, SHOW.most / (13 * piles));
    const times = SHOW_RANKS.split('').flatMap((_, r) => Array.from({ length: piles }, (x, p) => (r * piles + p) * every));
    if (stillOnly()) { fanfare([]); return null; }
    const s = solShow = { key, redraw, count: 13 * piles, every, w: sizes.w, h: sizes.h, at: Date.now(), over: false, gone: false, raf: 0, hush: fanfare(times) };
    s.canvas = h('canvas', { class: 'swin', 'aria-hidden': 'true', onclick: () => solShowStop(s, true) });
    requestAnimationFrame(() => solShowRun(s)); // once this drawing of the table is on the page
    return s.canvas;
  }
  // How long the result should still wait for the cards: until the last one has left its pile.
  const solShowWait = () => (solShow && !solShow.over && !solShow.gone ? Math.max(0, solShow.at + ((solShow.count || 52) * (solShow.every || SHOW.every) + 0.4) * 1000 - Date.now()) : 0);

  // Solitaire's Vegas scoring with a running total (a setting): the total is kept on this device
  // across games. base: every game before this one; deal: this game's; now: its score as last
  // drawn. A game left unfinished counts as it stood when a new deal replaced it.
  const VEGAS_KEY = 'ct.solitaire.vegas';
  // Each deal's own score is kept by its deal, so a game drawn again (resumed, or open in two tabs)
  // is never counted twice, and a deal is only charged once a move has been made in it. The oldest
  // deals fold into the base.
  function vegasTotal(deal, now, moved, reset) {
    let t = null;
    try { t = JSON.parse(localStorage.getItem(VEGAS_KEY) || 'null'); } catch (e) { /* unreadable: start again */ }
    if (!t || typeof t.base !== 'number' || !isFinite(t.base)) t = { v: 2, base: 0, deals: {}, order: [] };
    if (t.v !== 2) t = { v: 2, base: t.base, deals: t.deal != null ? { [t.deal]: Number(t.now) || 0 } : {}, order: t.deal != null ? [String(t.deal)] : [] }; // (from the first way of keeping it)
    const key = String(deal);
    if (moved && !(key in t.deals)) { t.deals[key] = now; t.order.push(key); while (t.order.length > 20) { const old = t.order.shift(); t.base += Number(t.deals[old]) || 0; delete t.deals[old]; } }
    if (key in t.deals) t.deals[key] = now;
    const sum = () => t.base + Object.values(t.deals).reduce((a, x) => a + (Number(x) || 0), 0);
    if (reset) t.base -= sum(); // from nothing again once this game is over
    try { localStorage.setItem(VEGAS_KEY, JSON.stringify(t)); } catch (e) { /* private mode */ }
    return sum() + (key in t.deals ? 0 : now); // (a deal not yet begun shows what it would cost)
  }
  const money = (x) => (x < 0 ? '−$' + fmt(-x) : '$' + fmt(x));

  // A Solitaire hint's move in words: the run picked up (from a column, or one card from the waste
  // or a foundation), and the card it goes on, its foundation, or an empty column.
  function solHintWords(g, m) {
    const col = (from) => g.tab[Number(from.slice(1))] || { up: [] };
    const cards = m.from === 'waste' ? g.waste.slice(-1) : m.from[0] === 'f' ? [(g.found.find((f) => 'f' + f.suit === m.from) || {}).top] : col(m.from).up.slice(-m.count);
    if (!cards[0]) return null;
    return hintWords(cards, m.to[0] === 'f' ? 'f' : col(m.to).up[col(m.to).up.length - 1]);
  }

  function solitaireUI(T) {
    const { g, ctx, seated, me, n } = T, ui = ctx.ui, S = CT.solitaire;
    const racing = n > 1, mine = seated && g.tab; // somebody watching a race has no cards of their own
    // Playing, and (after a daily's count down) the cards live: until Go the controls only hold their places.
    const over = g.phase === 'gameOver', playing = mine && !over && !g.out, live = playing && g.phase !== 'count';
    // With the times through the stock limited, which time this is, in place of the stock's count (as in Pyramid).
    const passText = mine && g.passLimit ? `Pass ${g.passes} of ${g.passLimit}` : null;
    const out = { felt: [], plates: {}, info: [g.day ? 'Daily Solitaire' : g.draw === 3 ? 'Draw Three' : 'Draw One', passText || (mine ? `Stock: ${g.stock}` : null)], prompt: '', controls: null, hand: null, panel: null };
    // Nobody sits round this table: in a race the others are a row of progress bars above the cards.
    for (let i = 0; i < n; i++) out.plates[i] = { sub: `${g.race[i].home} of 52 Cards Home`, badges: [], cls: '', hidden: true };
    const best = Math.max(...g.race.map((r) => r.home));
    const raceEl = () => h('div', { class: 'srace' + (n > 3 ? ' many' : ''), role: 'list', 'aria-label': 'The Race' }, g.race.map((r, i) => {
      const won = over && (g.winners || []).includes(i);
      return h('div', { class: 'sr' + (seated && i === me ? ' me' : '') + (r.out === 'gaveUp' ? ' quit' : '') + (best > 0 && r.home === best ? ' lead' : '') + (won ? ' won' : ''), role: 'listitem',
        'aria-label': `${T.name(i)}: ${r.home} of 52 Cards Home${r.out === 'gaveUp' ? ', Gave Up' : r.out === 'won' ? ', Solved' : ''}` },
        h('div', { class: 'srt' }, h('b', null, T.name(i)), h('span', null, String(r.home))),
        // Still going: a bar. Stopped: the bar gives way to the word.
        r.out ? h('div', { class: 'srs' }, r.out === 'won' ? 'Solved' : 'Gave Up') : h('div', { class: 'srb' }, h('i', { style: { width: ((r.home / 52) * 100).toFixed(1) + '%' } })));
    }));
    const names = (seats) => { const x = seats.map(T.name); return x.length > 1 ? x.slice(0, -1).join(', ') + ' and ' + x[x.length - 1] : x[0]; };
    const raceResult = () => {
      const w = g.winners || [], solved = g.race.findIndex((r) => r.out === 'won');
      const rows = g.race.map((r, i) => ({ i, label: T.name(i), value: r.home, win: w.includes(i), extra: r.out === 'won' ? `Solved in ${upText(r.ms)}` : r.out === 'gaveUp' ? 'Gave Up' : null }))
        .sort((a, b) => (b.win - a.win) || (b.value - a.value));
      const head = !w.length ? 'Nobody Won the Race' : `${names(w)} Won the Race`;
      const line = solved >= 0 ? `Every Card Home in ${plural(g.race[solved].moves, 'Move')} and ${upText(g.race[solved].ms)}`
        : w.length > 1 ? `Level on ${g.race[w[0]].home} of 52 Cards Home` : !w.length ? 'Nobody Got a Card Home'
          : `${g.race[w[0]].home} of 52 Cards Home, ${g.race.some((r, i) => i !== w[0] && r.home === g.race[w[0]].home) ? 'and There First' : 'More Than Anyone Else'}`;
      const tell = seated && w.includes(me) && w.length === 1 ? (solved === me ? `I won a Solitaire race, every card home in ${upText(g.race[me].ms)}.` : `I won a Solitaire race with ${g.race[me].home} of 52 cards home.`) : null;
      return { panel: h('div', { class: 'panel' }, h('h2', null, head), h('p', null, line), standings(T, rows, 'Cards')), tell, head };
    };
    if (!mine) {
      // Watching: the race and nothing else.
      out.felt.push(h('div', { class: 'sol watching' }, raceEl()));
      if (over) { const r = raceResult(); out.prompt = r.head; out.panel = r.panel; out.controls = endControls(T, null, null); }
      else out.prompt = ['The Race Is On', g.t0 ? [' · ', sinceEl(g.t0)] : null];
      return out;
    }

    // The table as the rules see it, rebuilt from what is on show: enough to ask where a card may go.
    const ps = {
      tab: g.tab.map((c) => ({ down: Array(c.down).fill(null), up: c.up })),
      found: Object.fromEntries(g.found.map((f) => [f.suit, Array.from({ length: f.n }, (_, i) => (i === f.n - 1 ? f.top : null))])),
      waste: g.waste, stock: Array(g.stock).fill(null),
      anyCard: !!g.opts && g.opts.empty === 'any', // any card may fill an empty column (a setting)
    };
    // The score, where the table keeps one: Standard Points, Vegas, or Vegas with a running total.
    const sc = g.score || null;
    const total = sc && sc.kind === 'running' ? vegasTotal(g.deal, sc.total, g.moves > 0) : null;
    const scoreText = !sc ? null : sc.kind === 'standard' ? plural(sc.total, 'Point') : total != null ? `${money(sc.total)} · Total ${money(total)}` : money(sc.total);
    const send = (a) => { ui.sol = null; ui.solQuit = false; ui.patDid = a.type; ctx.act(a); };
    // What the last move did, for a screen reader: "6 of Hearts to Column 3, Jack of Spades Turned".
    patienceSaid(T, g.tab.map((col, c) => ({ cards: col.up, to: `to Column ${c + 1}`, fresh: 'Turned' }))
      .concat({ cards: g.waste, to: 'to the Waste', fresh: ui.patDid === 'draw' ? 'Drawn' : null }, g.found.map(homePlace)));
    // Cards let go on a place stay in the hand until this drawing, which shows them where they went.
    const landed = solDrag && solDrag.dropped ? solDrag.cards : [];
    if (solDrag && (solDrag.dropped || !live)) solDragClear(solDrag);
    // A card arriving somewhere new grows into place, unless it was carried there by hand.
    const fresh = (key, card) => (T.isNew(key) && !landed.includes(card) ? 'enter' : '');
    const drag = solDrag && solDrag.on ? solDrag : null;
    let sel = live && ui.sol && !drag ? ui.sol : null;
    let places = sel ? S.targets(ps, sel.from, sel.count) : drag ? drag.places : [];
    if (sel && !places.length) { sel = ui.sol = null; places = []; }
    const lifted = (from, count) => (drag && drag.from === from && count <= drag.count ? 'lifted ' : '');
    // The computer's next move, while nothing is picked up: its cards ringed green, where they go lit.
    const hint = live && g.hint && !sel && !drag ? g.hint : null, hintMove = hint && hint.from ? hint : null;
    const hinted = (from, count) => (hintMove && hintMove.from === from && count <= hintMove.count ? 'chint ' : '');
    const hintCard = !hintMove || hintMove.to !== 'f' ? null : hintMove.from === 'waste' ? g.waste[g.waste.length - 1] : (g.tab[Number(hintMove.from[1])] || { up: [] }).up.slice(-1)[0];
    const hintSuit = hintCard ? hintCard[1] : null;
    // A card that can be picked up: pressing and moving drags it, with whatever lies on it.
    const grip = (ce, from, count, card) => {
      ce.dataset.from = from; ce.dataset.count = count;
      ce.addEventListener('pointerdown', (e) => solDragStart(e, { from, count, card, places: S.targets(ps, from, count), send, redraw: ctx.rerender, forget: () => { ui.sol = null; } }));
    };
    // A tap sends a card where it can go: home if it can, or to the one column that takes it. With
    // more than one column to choose from the card is lifted and the columns light up; tapping one
    // sends it there, and tapping the card again sends it to the first. A card on a foundation is
    // only ever picked up, its columns lit: brought back down it costs points, so it goes only where
    // it is sent. A card that can go nowhere shakes.
    const tap = (from, count) => {
      ui.solQuit = false; // a tap of any kind puts Give Up back as it was
      const dest = from[0] === 'f' ? 'f' : from;
      if (sel && sel.from !== from && places.includes(dest)) return send({ type: 'move', from: sel.from, to: dest, count: sel.count });
      const t = count ? S.targets(ps, from, count) : [];
      if (count && !t.length) { solNope(ui, from, count); ctx.say('No Move'); }
      if (!count) ctx.say(sel ? 'No Move' : 'Nothing Here to Move'); // (an empty place pressed: heard, as a card that cannot go is)
      if (from[0] === 'f') { ui.sol = t.length && !(sel && sel.from === from) ? { from, count } : null; return ctx.rerender(); }
      if (sel && sel.from === from && sel.count === count && t.length) return send({ type: 'move', from, to: t[0], count });
      if (t.length && (t[0] === 'f' || t.length === 1)) return send({ type: 'move', from, to: t[0], count });
      ui.sol = t.length ? { from, count } : null;
      ctx.rerender();
    };

    // Seven columns across, as large as the width and the height allow (the top row and a column of
    // ten face-up cards, closed up); a column too long for the felt closes up, and the cards get smaller for one longer still.
    const cols = g.tab.map((col) => ({ down: col.down, up: col.up.length })), st = patienceLayout(7, racing, 3.6, cols);
    const { cw, gap, pad } = st;
    const colEl = (col, c) => {
      const from = 't' + c, isPlace = ((sel || drag) && places.includes(from)) || !!(hintMove && hintMove.to === from);
      const downStep = st.steps[c].down, upStep = st.steps[c].up;
      const el = h('div', { class: 'scol' + (isPlace ? ' place' : ''), 'data-drop': from, style: { height: st.steps[c].height + 'px' } });
      if (!col.down && !col.up.length) {
        const slot = h('div', { class: 'card slot' });
        if (live) { slot.addEventListener('click', () => tap(from, 0)); pressable(slot, `Column ${c + 1}, Empty`, () => tap(from, 0)); }
        el.append(slot);
        return el;
      }
      let y = 0;
      for (let i = 0; i < col.down; i++) { const back = cardEl(null); back.style.top = y + 'px'; el.append(back); y += downStep; }
      col.up.forEach((card, j) => {
        const count = col.up.length - j, chosen = sel && sel.from === from && count <= sel.count;
        const ce = cardEl(card, (chosen ? 'sel ' : '') + hinted(from, count) + lifted(from, count) + (isPlace && count === 1 ? 'ok ' : '') + solShake(ui, from, count) + fresh(`sol${g.deal}${card}${from}`, card));
        ce.style.top = y + 'px';
        if (live) { ce.addEventListener('click', () => tap(from, count)); grip(ce, from, count, card); pressable(ce, `${cardName(card)}, Column ${c + 1}${count > 1 ? `, With ${count - 1} Below` : ''}`, () => tap(from, count), { pressed: !!chosen }); }
        el.append(ce);
        y += upStep;
      });
      return el;
    };

    // The stock, and under it which time through this is where the times are limited (as in Pyramid).
    const stockTitle = g.stock ? plural(g.stock, 'Card') + ' in the Stock' : g.canDraw ? 'Turn the Waste Over' : 'The Stock Is Used Up';
    const stock = h('div', { class: 'spot stock' + (live && g.canDraw ? ' live' : '') + (hint && hint.draw ? ' chint' : ''), title: stockTitle + (live && g.canDraw ? keyWords(' (Space or D)') : '') },
      g.stock ? [cardEl(null), h('span', { class: 'scount' }, String(g.stock))] : h('div', { class: 'card slot again' }, g.canDraw ? '↻' : ''),
      passText ? h('span', { class: 'spass' }, passText) : null);
    if (live && g.canDraw) { stock.addEventListener('click', () => send({ type: 'draw' })); pressable(stock, g.stock ? `Stock, ${plural(g.stock, 'Card')}: Draw ${g.draw === 3 ? 'Three' : 'One'}` : 'Turn the Waste Over', () => send({ type: 'draw' })); }
    const shown = g.draw === 3 ? g.waste : g.waste.slice(-1);
    const waste = h('div', { class: 'spot waste' }, shown.length ? shown.map((card, i) => {
      const topCard = i === shown.length - 1;
      const ce = cardEl(card, (sel && sel.from === 'waste' && topCard ? 'sel ' : '') + (topCard ? hinted('waste', 1) + lifted('waste', 1) + solShake(ui, 'waste', 1) : '') + fresh(`solw${g.deal}${card}`, card));
      if (live && topCard) { ce.addEventListener('click', () => tap('waste', 1)); grip(ce, 'waste', 1, card); pressable(ce, `${cardName(card)}, Waste`, () => tap('waste', 1), { pressed: !!(sel && sel.from === 'waste') }); }
      return ce;
    }) : h('div', { class: 'card slot' }));
    const homes = g.found.map((f) => {
      const from = 'f' + f.suit;
      const top = f.top ? cardEl(f.top, (sel && sel.from === from ? 'sel ' : '') + lifted(from, 1) + solShake(ui, from, 1) + fresh(`solf${g.deal}${f.top}`, f.top)) : null;
      const el = h('div', { class: 'spot fnd' + ((drag && drag.count === 1 && drag.card[1] === f.suit && places.includes('f')) || hintSuit === f.suit ? ' place' : ''), 'data-suit': f.suit }, top || h('div', { class: 'card slot suit' }, SYM[f.suit]));
      if (live) { el.addEventListener('click', () => tap(from, f.top ? 1 : 0)); pressable(el, f.top ? `${cardName(f.top)}, ${SUIT_NAME[f.suit]} Foundation` : `${SUIT_NAME[f.suit]} Foundation, Empty`, () => tap(from, f.top ? 1 : 0), { pressed: sel && sel.from === from ? true : null }); }
      if (live && top) grip(top, from, 1, f.top);
      return el;
    });
    const boardEl = h('div', { class: 'sol' + (racing ? ' racing' : '') + (g.out && !over ? ' stopped' : '') + (st.over ? ' scroll' : ''), 'data-keys': '', style: { '--sw': cw + 'px', '--sg': gap + 'px', padding: pad + 'px' } },
      racing ? raceEl() : null,
      h('div', { class: 'stop' }, stock, waste, h('div', { class: 'sgap' }), homes),
      h('div', { class: 'scols' }, g.tab.map(colEl)));
    hintNames(boardEl);
    out.felt.push(boardEl);
    // A hint is the computer's move, for a game played alone (never the day's deal, nor a race).
    const hintOn = live && n === 1 && !g.day && !g.stuck;
    patienceKeys(boardEl, !live ? {} : {
      undo: g.stuck ? (g.canUndoMove ? () => send({ type: 'undo', back: 'move' }) : null) : g.canUndo ? () => send({ type: 'undo' }) : null,
      draw: g.canDraw && !g.stuck ? () => send({ type: 'draw' }) : null,
      hint: hintOn ? () => send({ type: 'hint' }) : null,
    });

    out.mine = `${g.home} of 52 Cards Home`;
    out.low = true; // (the buttons in the bar on a phone on its side: see renderTable)
    // Every card home, by this player's own hand: the piles fly apart.
    const solved = over && (racing ? g.race[me].out === 'won' : !!g.won), showKey = `solwin${g.deal}`;
    if (solved) out.felt.push(solShowFor(showKey, T.isNew(showKey), ctx.rerender));
    else if (solShow) { solShowStop(solShow); solShow = null; }
    if (over && racing) {
      const r = raceResult();
      out.prompt = r.head; out.panel = r.panel;
      out.controls = endControls(T, null, r.tell);
    } else if (over && g.day) {
      // The day's deal. Solved at the server, it goes on the day's board: where that leaves this player.
      const v = T.v, res = v.result, counted = v.hosted && res && res.daily;
      // Looked up once for each deal: the page is redrawn while the result shows. A run the server
      // would not put on the board is not kept as a best here either.
      const refused = counted && !res.board;
      if (g.won && ui.solBestFor !== g.deal) { ui.solBestFor = g.deal; ui.solBest = dailyBest(g.day, refused ? 0 : g.ms, 'dailySol', g.past); }
      const old = g.won ? ui.solBest : 0;
      let board = null;
      if (g.won && counted) {
        const b = res.board, d = ctx.daily && ctx.daily('solitaire', g.day), listed = d && d.day === g.day && d.count ? d : null;
        board = [
          h('p', { class: 'gold' }, b ? `${ordinal(b.rank)} of ${b.count} on Today\u2019s Board${b.improved ? '' : ` With ${dayTime(b.best)}`}` : res.off || 'Too Fast to Count for the Board'),
          listed ? boardEl(listed, ctx.dailyMine('solitaire'), 8, 'solitaire') : null,
        ];
      } else if (g.won && g.past) {
        // A previous day's deal, played again: off the board, but shown beside it.
        const d = ctx.daily && ctx.daily('solitaire', g.day), listed = d && d.day === g.day && d.count ? d : null;
        board = [h('p', { class: 'dimtx' }, 'A Previous Day Played Again: It Stays Off the Board'), listed ? [h('h3', { class: 'bhead' }, 'That Day\u2019s Fastest'), boardEl(listed, null, 8, 'solitaire')] : null];
      } else if (g.won && g.hints) board = h('p', { class: 'dimtx' }, 'Played With a Hint: It Stays Off the Board');
      else if (g.won && v.hosted) board = h('p', { class: 'dimtx' }, 'The Computer Played Part of This One: It Stays Off the Board');
      else if (g.won) board = h('p', { class: 'dimtx' }, 'Played on This Device Only: No Board to Join Here');
      out.prompt = g.won ? 'Solved' : 'Game Over';
      out.panel = h('div', { class: 'panel' }, h('h2', null, `Daily Solitaire, ${dayText(g.day)}`),
        h('p', null, g.won
          ? [`All 52 Cards Home in ${dayTime(g.ms)} and ${plural(g.moves, 'Move')}`, h('br'),
            h('span', { class: 'gold' }, refused ? '' : g.past ? (!old ? 'Your First Time on This Deal' : g.ms < old ? `Your Best on This One! Was ${dayTime(old)}` : `Your Best on This One Is ${dayTime(old)}`)
              : !old ? 'Your First Time on Today\u2019s Deal' : g.ms < old ? `Your Best Today! Was ${dayTime(old)}` : `Your Best Today Is ${dayTime(old)}`)]
          : [`${g.home} of 52 Cards Home`, h('br'), h('span', { class: 'gold' }, 'It Can Be Solved: Have Another Go')]),
        board);
      out.controls = endControls(T, null, g.won ? `Daily Solitaire, ${dayText(g.day)}: I got every card home in ${dayTime(g.ms)} and ${g.moves} moves${dailyBrag(res, g, 'dailySol', dayTime)}. ${g.past ? 'Anyone can play that day\u2019s deal again.' : 'It is the same deal for everyone today.'} Beat that.` : null);
      // A table of one for the day's deal has no lobby worth going back to.
      if (out.controls) out.controls = out.controls.filter((b) => !(b && b.textContent === 'Change Players or Rules'));
    } else if (over) {
      out.prompt = g.won ? 'Solved' : 'Game Over';
      // Standard points: the moves' points, the time bonus and what the time took off. Vegas: won or
      // lost on this game, and the running total where it is kept.
      const scoreLines = !sc ? null : sc.kind === 'standard' ? [
        h('p', { class: 'gold' }, `Score: ${plural(sc.total, 'Point')}`),
        h('p', { class: 'dimtx' }, `${fmt(sc.points)} for the Moves` + (sc.bonus ? `, ${fmt(sc.bonus)} Time Bonus` : '') + (sc.penalty ? `, ${fmt(sc.penalty)} Off for the Time` : '')),
      ] : [
        h('p', { class: 'gold' }, sc.total >= 0 ? `Vegas: Won ${money(sc.total)}` : `Vegas: Lost ${money(-sc.total)}`),
        h('p', { class: 'dimtx' }, `$${S.VEGAS.cost} to Deal, ` + (sc.home ? `$${S.VEGAS.card} Back for Each of ${plural(sc.home, 'Card')} Home` : 'No Cards Home')),
        total != null ? h('p', null, `Running Total: ${money(total)} `, total !== 0 ? button('Start the Total Again', () => { vegasTotal(g.deal, sc.total, g.moves > 0, true); ctx.rerender(); }, 'small') : null) : null,
      ];
      out.panel = h('div', { class: 'panel' }, h('h2', null, g.won ? 'Solved' : 'Game Over'),
        h('p', null, g.won ? `All 52 Cards Home in ${plural(g.moves, 'Move')} and ${upText(g.ms)}` : `${g.home} of 52 Cards Home`), scoreLines);
      out.controls = endControls(T, null, g.won ? `I solved Solitaire in ${g.moves} moves and ${upText(g.ms)}${sc && sc.kind === 'standard' ? `, ${fmt(sc.total)} points` : ''}.` : null);
    } else {
      // What a hint said: the card to move and where (lit on the board as well), or what else to do.
      const said = !hint ? null : hintMove ? solHintWords(g, hintMove) : hint.finish ? 'Hint: Finish' : hint.draw ? (!g.stock ? 'Hint: Turn the Waste Over' : g.draw === 3 ? 'Hint: Turn the Stock' : 'Hint: Turn a Card From the Stock') : g.canUndo ? 'Nothing Found That Helps: Try Undo' : 'The Computer Found Nothing That Helps';
      out.prompt = [g.out ? 'You Gave Up: The Race Goes On' : plural(g.moves, 'Move'), g.t0 ? [' · ', sinceEl(g.t0)] : null, scoreText ? ' · ' + scoreText : null, said ? [' · ', said] : null];

      if (live && g.stuck) {
        // Through the stock with nothing moved, and nothing anywhere that could help (see stuck in engine/solitaire.js).
        out.prompt = 'No More Moves';
        out.panel = h('div', { class: 'panel low' }, h('h2', null, 'No More Moves'),
          h('p', null, `${g.home} of 52 Cards Home`, h('br'), h('span', { class: 'gold' }, 'Nothing in the Stock or on the Columns Can Be Played')),
          h('p', { class: 'dimtx' }, g.canUndoMove ? 'Take back your last move to try another way, or give up.' : (g.opts && g.opts.daily ? 'There is no move to take back: give up and start the same deal again.' : 'There is no move to take back: give up and deal again.')));
        out.controls = [
          g.canUndoMove ? keyTip(button('Undo Last Move', () => send({ type: 'undo', back: 'move' })), 'Undo Last Move (Z)') : null,
          button('Give Up', () => send({ type: 'giveUp' }), 'primary'),
        ];
      } else if (playing) {
        out.controls = [
          keyTip(button('Undo', () => send({ type: 'undo' }), '', !g.canUndo), 'Undo Last Move (Z)'),
          hintOn ? keyTip(button(g.hints ? `Hint (${g.hints})` : 'Hint', () => send({ type: 'hint' }), 'hintb'), 'The Computer’s Next Move (H)') : null,
          g.canFinish ? button('Finish', () => send({ type: 'finish' }), 'primary') : null,
          button(ui.solQuit ? 'Really Give Up?' : 'Give Up', () => { if (ui.solQuit) return send({ type: 'giveUp' }); ui.solQuit = true; ctx.say('Really Give Up? Press Again to Give Up'); ctx.rerender(); }, ui.solQuit ? 'danger' : ''),
        ];
      }
    }
    // The result stands back until the cards have had their moment.
    const wait = out.panel ? solShowWait() : 0;
    if (wait) { out.panel.classList.add('late'); out.panel.style.animationDelay = wait + 'ms'; }
    return out;
  }

  const GAME_UI = { stud: studUI, poker: pokerUI, hearts: heartsUI, bridge: bridgeUI, pickup: pickupUI, tripoley: tripoleyUI, shed: shedUI, rummy: rummyUI, kalooki: rummyUI, contract: rummyUI, rummy500: rummyUI, gin: ginUI, blackjack: blackjackUI, solitaire: solitaireUI, freecell: freecellUI, spider: spiderUI };

  // ---------- FreeCell and Spider ----------
  // Two more patience games drawn as Solitaire is: tapping or dragging cards, a race's bars, the
  // clock, Undo and Give Up, No More Moves, the day's deal and its board, and the piles flying apart
  // when it comes out. patienceUI does what the two share; each draws its own cards (P.board).
  // P: { total, unit ('Cards Home', 'Runs Off'), daily (the daily game's id), best (where this
  // device keeps its best times), dailyName, board(race, send, live), extra(send) (more buttons while
  // playing), won (the share line for a game that came out), sub (more words under the panel) }.
  function patienceUI(T, P) {
    const { g, ctx, seated, me, n } = T, ui = ctx.ui;
    const racing = n > 1, mine = seated && g.tab;
    // Playing, and (after a daily's count down) the cards live: until Go the controls only hold their places.
    const over = g.phase === 'gameOver', playing = mine && !over && !g.out, live = playing && g.phase !== 'count';
    const out = { felt: [], plates: {}, info: P.info, prompt: '', controls: null, hand: null, panel: null };
    const homeText = (x) => `${x} of ${P.total} ${P.unit}`;
    for (let i = 0; i < n; i++) out.plates[i] = { sub: homeText(g.race[i].home), badges: [], cls: '', hidden: true };
    const best = Math.max(...g.race.map((r) => r.home));
    const raceEl = () => h('div', { class: 'srace' + (n > 3 ? ' many' : ''), role: 'list', 'aria-label': 'The Race' }, g.race.map((r, i) => {
      const won = over && (g.winners || []).includes(i);
      return h('div', { class: 'sr' + (seated && i === me ? ' me' : '') + (r.out === 'gaveUp' ? ' quit' : '') + (best > 0 && r.home === best ? ' lead' : '') + (won ? ' won' : ''), role: 'listitem',
        'aria-label': `${T.name(i)}: ${homeText(r.home)}${r.out === 'gaveUp' ? ', Gave Up' : r.out === 'won' ? ', Solved' : ''}` },
        h('div', { class: 'srt' }, h('b', null, T.name(i)), h('span', null, String(r.home))),
        r.out ? h('div', { class: 'srs' }, r.out === 'won' ? 'Solved' : 'Gave Up') : h('div', { class: 'srb' }, h('i', { style: { width: ((r.home / P.total) * 100).toFixed(1) + '%' } })));
    }));
    const names = (seats) => { const x = seats.map(T.name); return x.length > 1 ? x.slice(0, -1).join(', ') + ' and ' + x[x.length - 1] : x[0]; };
    const raceResult = () => {
      const w = g.winners || [], solved = g.race.findIndex((r) => r.out === 'won');
      const rows = g.race.map((r, i) => ({ i, label: T.name(i), value: r.home, win: w.includes(i), extra: r.out === 'won' ? `Solved in ${upText(r.ms)}` : r.out === 'gaveUp' ? 'Gave Up' : null }))
        .sort((a, b) => (b.win - a.win) || (b.value - a.value));
      const head = !w.length ? 'Nobody Won the Race' : `${names(w)} Won the Race`;
      const line = solved >= 0 ? `All ${P.total} ${P.unit} in ${plural(g.race[solved].moves, 'Move')} and ${upText(g.race[solved].ms)}`
        : w.length > 1 ? `Level on ${homeText(g.race[w[0]].home)}` : !w.length ? P.none
          : `${homeText(g.race[w[0]].home)}, ${g.race.some((r, i) => i !== w[0] && r.home === g.race[w[0]].home) ? 'and There First' : 'More Than Anyone Else'}`;
      const tell = seated && w.includes(me) && w.length === 1 ? (solved === me ? `I won a ${P.name} race, all ${P.total} ${P.unit.toLowerCase()} in ${upText(g.race[me].ms)}.` : `I won a ${P.name} race with ${homeText(g.race[me].home).toLowerCase()}.`) : null;
      return { panel: h('div', { class: 'panel' }, h('h2', null, head), h('p', null, line), standings(T, rows, P.unit.split(' ')[0])), tell, head };
    };
    if (!mine) {
      out.felt.push(h('div', { class: 'sol watching' }, raceEl()));
      if (over) { const r = raceResult(); out.prompt = r.head; out.panel = r.panel; out.controls = endControls(T, null, null); }
      else out.prompt = ['The Race Is On', g.t0 ? [' · ', sinceEl(g.t0)] : null];
      return out;
    }
    const send = (a) => { ui.sol = null; ui.solQuit = false; ui.solNote = null; ui.patDid = a.type; ctx.act(a); };
    // A hint is the computer's move, for a game played alone (never the day's deal, nor a race).
    const hintOn = live && n === 1 && !g.day;
    const keys = {}, board = P.board(racing ? raceEl() : null, send, live, keys);
    hintNames(board);
    out.felt.push(board);
    patienceKeys(board, live ? { undo: g.canUndo ? () => send({ type: 'undo' }) : null, draw: g.stuck ? null : keys.draw, hint: hintOn && !g.stuck ? () => send({ type: 'hint' }) : null } : {});
    out.mine = homeText(g.home);
    out.low = true;
    const solved = over && (racing ? g.race[me].out === 'won' : !!g.won), showKey = `${g.game}win${g.deal}`;
    if (solved) out.felt.push(solShowFor(showKey, T.isNew(showKey), ctx.rerender, g.game === 'spider' ? 8 : 4));
    else if (solShow && solShow.key.startsWith(g.game + 'win')) { solShowStop(solShow); solShow = null; }
    const sc = g.score || null;
    if (over && racing) {
      const r = raceResult();
      out.prompt = r.head; out.panel = r.panel;
      out.controls = endControls(T, null, r.tell);
    } else if (over && g.day) {
      // The day's deal, as the Daily Solitaire's: solved at the server it goes on the day's board.
      const v = T.v, res = v.result, counted = v.hosted && res && res.daily, refused = counted && !res.board;
      if (g.won && ui.solBestFor !== g.game + g.deal) { ui.solBestFor = g.game + g.deal; ui.solBest = dailyBest(g.day, refused ? 0 : g.ms, P.best, g.past); }
      const old = g.won ? ui.solBest : 0, d = ctx.daily && ctx.daily(P.daily, g.day), listed = d && d.day === g.day && d.count ? d : null;
      let board = null;
      if (g.won && counted) board = [h('p', { class: 'gold' }, res.board ? `${ordinal(res.board.rank)} of ${res.board.count} on Today’s Board${res.board.improved ? '' : ` With ${dayTime(res.board.best)}`}` : res.off || 'Too Fast to Count for the Board'), listed ? boardEl(listed, ctx.dailyMine(P.daily), 8, P.daily) : null];
      else if (g.won && g.past) board = [h('p', { class: 'dimtx' }, 'A Previous Day Played Again: It Stays Off the Board'), listed ? [h('h3', { class: 'bhead' }, 'That Day’s Fastest'), boardEl(listed, null, 8, P.daily)] : null];
      else if (g.won && g.hints) board = h('p', { class: 'dimtx' }, 'Played With a Hint: It Stays Off the Board');
      else if (g.won && v.hosted) board = h('p', { class: 'dimtx' }, 'The Computer Played Part of This One: It Stays Off the Board');
      else if (g.won) board = h('p', { class: 'dimtx' }, 'Played on This Device Only: No Board to Join Here');
      out.prompt = g.won ? 'Solved' : 'Game Over';
      out.panel = h('div', { class: 'panel' }, h('h2', null, `${P.dailyName}, ${dayText(g.day)}`),
        h('p', null, g.won
          ? [`All ${P.total} ${P.unit} in ${dayTime(g.ms)} and ${plural(g.moves, 'Move')}`, h('br'),
            h('span', { class: 'gold' }, refused ? '' : g.past ? (!old ? 'Your First Time on This Deal' : g.ms < old ? `Your Best on This One! Was ${dayTime(old)}` : `Your Best on This One Is ${dayTime(old)}`)
              : !old ? 'Your First Time on Today’s Deal' : g.ms < old ? `Your Best Today! Was ${dayTime(old)}` : `Your Best Today Is ${dayTime(old)}`)]
          : [homeText(g.home), h('br'), h('span', { class: 'gold' }, 'It Can Be Solved: Have Another Go')]),
        board);
      out.controls = endControls(T, null, g.won ? `${P.dailyName}, ${dayText(g.day)}: I solved it in ${dayTime(g.ms)} and ${g.moves} moves${dailyBrag(res, g, P.best, dayTime)}. ${g.past ? 'Anyone can play that day’s deal again.' : 'It is the same deal for everyone today.'} Beat that.` : null);
      if (out.controls) out.controls = out.controls.filter((b) => !(b && b.textContent === 'Change Players or Rules'));
    } else if (over) {
      out.prompt = g.won ? 'Solved' : 'Game Over';
      out.panel = h('div', { class: 'panel' }, h('h2', null, g.won ? 'Solved' : 'Game Over'),
        h('p', null, g.won ? `All ${P.total} ${P.unit} in ${plural(g.moves, 'Move')} and ${upText(g.ms)}` : homeText(g.home)),
        sc ? h('p', { class: 'gold' }, `Score: ${plural(sc.total, 'Point')}`) : null, P.sub || null);
      out.controls = endControls(T, null, g.won ? P.won(sc) : null);
    } else {
      out.prompt = ui.solNote || [g.out ? 'You Gave Up: The Race Goes On' : plural(g.moves, 'Move'), g.t0 ? [' · ', sinceEl(g.t0)] : null, sc ? ' · ' + plural(sc.total, 'Point') : null, P.note || null];
      if (live && g.stuck) {
        out.prompt = 'No More Moves';
        out.panel = h('div', { class: 'panel low' }, h('h2', null, 'No More Moves'),
          h('p', null, homeText(g.home), h('br'), h('span', { class: 'gold' }, P.stuckLine)),
          h('p', { class: 'dimtx' }, g.canUndo ? 'Take back your last move to try another way, or give up.' : (g.opts && g.opts.daily ? 'There is no move to take back: give up and start the same deal again.' : 'There is no move to take back: give up and deal again.')));
        out.controls = [g.canUndo ? keyTip(button('Undo Last Move', () => send({ type: 'undo' })), 'Undo Last Move (Z)') : null, button('Give Up', () => send({ type: 'giveUp' }), 'primary')];
      } else if (playing) {
        out.controls = [keyTip(button('Undo', () => send({ type: 'undo' }), '', !g.canUndo), 'Undo Last Move (Z)'),
          hintOn ? keyTip(button(g.hints ? `Hint (${g.hints})` : 'Hint', () => send({ type: 'hint' }), 'hintb'), 'The Computer’s Next Move (H)') : null].concat(P.extra(send),
          button(ui.solQuit ? 'Really Give Up?' : 'Give Up', () => { if (ui.solQuit) return send({ type: 'giveUp' }); ui.solQuit = true; ctx.say('Really Give Up? Press Again to Give Up'); ctx.rerender(); }, ui.solQuit ? 'danger' : ''));
      }
    }
    const wait = out.panel ? solShowWait() : 0;
    if (wait) { out.panel.classList.add('late'); out.panel.style.animationDelay = wait + 'ms'; }
    return out;
  }

  // Tapping and dragging on a patience board, as in Solitaire. E: the engine; ps: the board as the
  // rules see it. A tap sends cards where E.sendTo says; with several places the cards are lifted
  // and the places light up, and a tap on one sends them there (on the cards again, to the first).
  // Cards that can go nowhere shake; why(from, count), where given, says why in the prompt (a tap,
  // or a drag let go where they will not go).
  function patienceHands(T, E, ps, send, live, why) {
    const { g, ctx } = T, ui = ctx.ui;
    const landed = solDrag && solDrag.dropped ? solDrag.cards : [];
    if (solDrag && (solDrag.dropped || !live)) solDragClear(solDrag);
    const drag = solDrag && solDrag.on ? solDrag : null;
    let sel = live && ui.sol && !drag ? ui.sol : null;
    let places = sel ? E.targets(ps, sel.from, sel.count) : drag ? drag.places : [];
    if (sel && !places.length) { sel = ui.sol = null; places = []; }
    const hint = live && g.hint && g.hint.from && !sel && !drag ? g.hint : null; // (a move: not a deal, nor none found)
    // (Heard too: why, or "No Move".)
    const say = (from, count) => { ui.solNote = why ? why(from, count) : null; ctx.say(ui.solNote || 'No Move'); };
    return {
      sel, drag, places, hint,
      fresh: (key, card) => (T.isNew(key) && !landed.includes(card) ? 'enter' : ''),
      lifted: (from, count) => (drag && drag.from === from && count <= drag.count ? 'lifted ' : ''),
      isPlace: (to) => !!((sel || drag) && places.includes(to)) || !!(hint && hint.to === to),
      chosen: (from, count) => !!(sel && sel.from === from && count <= sel.count),
      hinted: (from, count) => !!(hint && hint.from === from && count <= hint.count),
      shake: (from, count) => solShake(ui, from, count),
      grip: (ce, from, count, card) => {
        ce.dataset.from = from; ce.dataset.count = count;
        ce.addEventListener('pointerdown', (e) => solDragStart(e, { from, count, card, places: E.targets(ps, from, count), send, redraw: ctx.rerender, forget: () => { ui.sol = null; }, miss: () => say(from, count) }));
      },
      tap: (from, count) => {
        ui.solQuit = false; // a tap of any kind puts Give Up back as it was
        const dest = from[0] === 'f' ? 'f' : from;
        if (sel && sel.from !== from && places.includes(dest)) return send({ type: 'move', from: sel.from, to: dest, count: sel.count });
        if (sel && sel.from === from && sel.count === count && places.length) return send({ type: 'move', from, to: places[0], count });
        const t = count ? E.sendTo(ps, from, count) : [];
        if (t.length === 1) return send({ type: 'move', from, to: t[0], count });
        if (!count) ctx.say(sel ? 'No Move' : 'Nothing Here to Move'); // (an empty free cell, foundation or column pressed: heard, as a card that cannot go is)
        ui.sol = t.length ? { from, count } : null;
        ui.solNote = null;
        if (count && !t.length) { solNope(ui, from, count); say(from, count); }
        ctx.rerender();
      },
    };
  }

  // How big the cards can be with `cols` columns across (Solitaire's 7, FreeCell's 8, Spider's 10),
  // and how far a column may reach down. The width is one limit and the height another, as in
  // Pyramid and TriPeaks: `tall` card heights (the top row, and a column as long as the game usually
  // runs to, closed up) must fit between the bar and the dock. On a big screen the board may take
  // 70% of the width (Spider 80%), with cards up to 130 wide. most: no wider than this (a long
  // column's cards made smaller: see patienceLayout).
  function patienceSizes(cols, racing, tall, most) {
    const W = Math.min(sizes.w, Math.max(cols > 8 ? 900 : cols > 7 ? 820 : 760, sizes.w * (cols > 8 ? 0.8 : 0.7))); // (Spider's ten across a little more)
    const pad = sizes.narrow ? (cols > 8 ? 3 : cols > 7 ? 4 : 6) : sizes.low ? 6 : 12;
    const gap = Math.max(cols > 8 ? 2 : cols > 7 ? 3 : 4, Math.min(12, Math.round(W * 0.012)));
    // Under the bar (and the race), above the dock, as the style sheet draws them. A phone on its
    // side has the buttons in the bar and one line for a dock (see renderTable), which leaves the
    // cards nearly all of its height.
    const felt = sizes.h - (sizes.low ? (isTouch() ? 47 : 38) + LOW_DOCK : 47 + (isTouch() ? 97 : 95)) - (sizes.foot || 0) - (racing ? 48 : 0);
    const cw = Math.floor(Math.max(28, Math.min(most || 130, (W - 2 * pad - (cols - 1) * gap) / cols, (felt - 2 * pad - 16) / tall / 1.4))), ch = Math.round(cw * 1.4);
    const room = felt - (ch + 12) - 2 * pad - 4; // for the columns, under the top row
    return { pad, gap, cw, ch, room };
  }
  const LOW_DOCK = 30; // the dock's one line, on a phone on its side
  // How far down a card its corner comes, the rank and the suit side by side (see .sol .card .idx in
  // the style sheet: 4% of the card's height down, the rank .31 of its width in a line .95 high; big:
  // Spider's on a phone, .36). A card lying on another never starts above this, so no rank is cut.
  const patienceCorner = (cw, ch, big) => Math.ceil(ch * 0.04 + cw * (big ? 0.36 : 0.31) * 0.95);
  // The steps down the columns, each column its own (as the patience games on a computer do it): a
  // face-up card shows .3 of itself and a face-down one .11, as a table of real cards does, rather
  // than spreading out to fill a tall screen. A column too long for the felt closes up by itself, the
  // others staying as they were: its face-down cards first (down to a sliver), then its face-up
  // ones, as far as the corner and no further. cols: [{ down, up }], counts of each. Gives the same
  // list as [{ down, up, height }], the steps and how tall the column is; over: a column still runs
  // past the felt.
  function patienceSteps(ch, cols, room, corner) {
    const up0 = Math.round(ch * 0.3), down0 = Math.round(ch * 0.11);
    const upLeast = Math.min(up0, corner), downLeast = Math.min(down0, Math.max(3, Math.round(ch * 0.05)));
    const steps = cols.map((c) => {
      const ups = Math.max(0, c.up - 1);
      let up = up0, down = down0;
      if (c.down && ch + c.down * down + ups * up > room) down = Math.max(downLeast, Math.floor((room - ch - ups * up) / c.down));
      if (ups && ch + c.down * down + ups * up > room) up = Math.max(upLeast, Math.floor((room - ch - c.down * down) / ups));
      return { down, up, height: ch + c.down * down + ups * up };
    });
    return { steps, over: steps.some((x) => x.height > room) };
  }
  // The board for these columns: the cards as large as the screen allows, the columns closed up
  // where they must be; and with a column still too long at that, smaller cards: four sizes down
  // (so the board changes size now and then, not with every card), no smaller than a little over
  // half, nor than a finger and an eye can manage, 46 across. Past that the felt scrolls. big:
  // Spider's larger corner on a phone.
  function patienceLayout(n, racing, tall, cols, big) {
    const at = (most) => { const z = patienceSizes(n, racing, tall, most); return Object.assign(z, patienceSteps(z.ch, cols, z.room, patienceCorner(z.cw, z.ch, big))); };
    let z = at(0);
    const full = z.cw, least = Math.min(full, 46);
    for (const part of [0.88, 0.77, 0.66, 0.56]) if (z.over && z.cw > least) z = at(Math.max(least, Math.round(full * part)));
    return z;
  }
  // A tap on cards that can go nowhere: they shake (as in Pyramid and TriPeaks). Marked here and
  // drawn by the next drawing of the table, for a moment.
  const solNope = (ui, from, count) => { ui.solNo = { from, count, at: Date.now() }; };

  // What a patience move did, in a few words for a screen reader (ctx.say, the page's live region):
  // "6 of Hearts to Column 3, Jack of Spades Turned". Each drawing gives the face-up cards by where
  // they lie, and they are set against the drawing before: a card in another place has moved there,
  // one not seen before has been turned, one no longer on the board has been taken. Only the cards
  // themselves are compared, so it holds for a move, a draw, the computer's own tidying and Undo alike.
  // places: [{ cards, to: the words for a card arriving ("to Column 3"; none, and arrivals are not
  // said), many: for cards arriving at several places of the same words ("to the Foundations"),
  // fresh: the word for a card first seen there ("Turned"; none, and it is not said) }].
  // gone(cards, did): the words for cards that have left the board, if they are to be said.
  // (ui.patDid: what was last asked for, a move, a draw, undo: set where it is sent.)
  function patienceSaid(T, places, gone) {
    const { g, ctx } = T, ui = ctx.ui, id = g.game + '/' + g.deal, was = ui.patWas;
    if (g.phase !== 'play' || g.out) { ui.patWas = null; return; } // (nor at Go, when every card turns at once)
    const sig = JSON.stringify(places.map((p) => p.cards));
    ui.patWas = { id, sig, places };
    if (!was || was.id !== id) {
      // (A card the deal itself sent home, FreeCell's Ace at the foot of a column, before any move: told of at the start.)
      const home = g.moves ? [] : places.filter((p) => p.to === 'to Its Foundation').flatMap((p) => p.cards);
      if (home.length) T.say(home.length > 1 ? `${home.length} Cards to the Foundations` : `${cardName(home[0])} to Its Foundation`, 'home' + id, true);
      return;
    }
    if (was.sig === sig) return;
    const did = ui.patDid;
    ui.patDid = null;
    const where = (all) => { const m = new Map(); all.forEach((p, k) => p.cards.forEach((c) => { if (c && c !== DOWN) m.set(c, (m.get(c) || []).concat(k)); })); return m; };
    const a = where(was.places), b = where(places), moved = new Map(), fresh = new Map(), lost = [];
    const add = (m, key, x) => m.set(key, (m.get(key) || []).concat([x]));
    for (const [c, now] of b) {
      const left = (a.get(c) || []).slice();
      const came = now.filter((k) => { const i = left.indexOf(k); if (i >= 0) left.splice(i, 1); return i < 0; });
      for (const k of came) {
        if (left.length) { left.shift(); if (places[k].to) add(moved, places[k].to, [c, k]); }
        else if (places[k].fresh) add(fresh, k, c);
      }
      for (let i = 0; i < left.length; i++) lost.push(c);
    }
    for (const [c, left] of a) if (!b.has(c)) for (let i = 0; i < left.length; i++) lost.push(c);
    const parts = [];
    for (const [to, list] of moved) {
      const spots = new Set(list.map((x) => x[1])).size;
      parts.push(spots > 1 ? `${list.length} Cards ${places[list[0][1]].many || to}` : `${cardName(list[0][0])}${list.length > 1 ? ` and ${list.length - 1} More` : ''} ${to}`);
    }
    if (did === 'undo') return ctx.say(parts.length ? `Undone: ${parts[0]}` : 'Undone');
    const left = lost.length && gone ? gone(lost, did) : null;
    if (left) parts.push(left);
    if (fresh.size > 3) parts.push(`${[...fresh.values()].reduce((t, x) => t + x.length, 0)} Cards Dealt`);
    else for (const [k, list] of fresh) parts.push(`${cardName(list[list.length - 1])} ${places[k].fresh}`);
    if (!parts.length && did === 'draw') parts.push('Waste Turned Over');
    if (parts.length) ctx.say(parts.slice(0, 3).join(', '));
  }
  // A foundation as a place for it: every card it holds, the Ace up to the one on top.
  const homePlace = (f) => ({ cards: 'A23456789TJQK'.slice(0, f.n).split('').map((r) => r + f.suit), to: 'to Its Foundation', many: 'to the Foundations' });
  const solShake = (ui, from, count) => (ui.solNo && ui.solNo.from === from && count <= ui.solNo.count && Date.now() - ui.solNo.at < 400 ? 'nope ' : '');

  // The Tab key at a table goes from your cards to the buttons over them, and on from those past
  // the cards; Shift and Tab go back the same way. The buttons stand above the hand, and come before
  // it in the page's own order, so Tab from the cards just chosen went round to Leave Table, and
  // the button to play them had to be found going backwards. Where a table has no buttons, or no
  // hand, or a box or the drawer is open over it, the key is left as it is.
  const tabStops = (el) => Array.from(el.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]'))
    .filter((x) => x.tabIndex >= 0 && x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden' && !x.closest('[inert]'));
  let tabSet = false;
  function tabOrder() {
    if (tabSet) return;
    tabSet = true;
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const dock = document.querySelector('.screen.table > .dock'), ctl = dock && dock.querySelector(':scope > .controls'), at = document.activeElement;
      if (!ctl || !at || document.querySelector('.modal, .drawer.open')) return;
      const C = tabStops(ctl);
      if (!C.length) return;
      const after = (x) => dock.contains(x) && !ctl.contains(x) && !!(C[0].compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING);
      const H = tabStops(dock).filter(after); // the hand's own stop: the card the arrow keys start from
      if (!H.length) return;
      const all = tabStops(dock.parentElement), before = all[all.indexOf(C[0]) - 1], inHand = after(at);
      let to = null;
      if (!e.shiftKey) {
        if (inHand) to = H.indexOf(at) >= 0 && at !== H[H.length - 1] ? null : C[0];
        else if (at === before) to = H[0];
        else if (at === C[C.length - 1]) {
          // On from the last button, past the hand: for this one press the hand is out of the key's way.
          const was = H.map((x) => x.getAttribute('tabindex'));
          H.forEach((x) => { x.tabIndex = -1; });
          setTimeout(() => H.forEach((x, i) => { if (was[i] == null) x.removeAttribute('tabindex'); else x.setAttribute('tabindex', was[i]); }));
        }
      } else if (at === C[0]) to = H[H.length - 1];
      else if (inHand && H.indexOf(at) <= 0) to = before || null;
      if (to) { e.preventDefault(); to.focus(); }
    });
  }

  // Keys for the patience games: Z or Backspace takes a move back, Space or D draws from the stock
  // (Spider: deals a row), H asks for a hint where there is one. Each drawing of a patience table
  // says what they do there (keys: { undo, draw, hint }, each a function or nothing); they do
  // nothing once that board has left the page, while typing in a field, or with Space on a button.
  // They can be turned off, under Your Settings in the drawer of a patience table (patAsked: this
  // table has them), and are then not named on the buttons and the stock either (keyWords).
  let patKeys = null, patKeysSet = false, patAsked = false;
  const keyWords = (hint) => (PREFS.keys === false ? '' : hint);
  function patienceKeys(board, keys) {
    patKeys = Object.assign({ board }, keys);
    patAsked = true;
    if (patKeysSet) return;
    patKeysSet = true;
    document.addEventListener('keydown', (e) => {
      const k = patKeys, t = e.target;
      if (!k || !k.board.isConnected || PREFS.keys === false || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
      if (document.querySelector('.modal, .drawer.open')) return; // a box or the drawer open over the table has the keys
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const onButton = !!(t && t.closest && t.closest('button, a, [role="button"]'));
      const fn = key === 'z' || key === 'Backspace' ? k.undo : key === 'd' || (key === ' ' && !onButton) ? k.draw : key === 'h' ? k.hint : null;
      if (!fn) return;
      e.preventDefault();
      fn();
    });
  }
  // The keys named on the buttons and the stock, for whoever looks.
  const keyTip = (el, tip) => { if (el) el.title = PREFS.keys === false ? tip.replace(/ \([A-Z]\)$/, '') : tip; return el; };
  // A hint in words, for the line above the cards (and so for a screen reader, which hears it as it
  // changes): the cards to move and where they go, as "Hint: 7♠ Onto 8♥". cards: the run picked up,
  // its top card first, named by both its ends ("9♥ and 8♠" for two, "9♥ Down to 6♠" for more);
  // onto: the card it goes on, 'f' (its foundation), 'cell' (a free cell), or nothing (an empty column).
  const hintWords = (cards, onto) => ['Hint: ', cardText(cards[0]), cards.length > 1 ? [cards.length > 2 ? ' Down to ' : ' and ', cardText(cards[cards.length - 1])] : '',
    onto === 'f' ? ' to Its Foundation' : onto === 'cell' ? ' to a Free Cell' : onto ? [' Onto ', cardText(onto)] : ' to an Empty Column'];
  // The cards a hint rings (green, which a screen reader cannot see) are named as the hint's too: each
  // card's own button, or the place it lies in where that is the button (a free cell).
  const hintNames = (board) => {
    for (const ring of board.querySelectorAll('.chint')) {
      const el = ring.hasAttribute('data-press') ? ring : ring.parentElement.closest('[data-press]') || ring;
      if (el.hasAttribute('aria-label') && !/, Hint$/.test(el.getAttribute('aria-label'))) el.setAttribute('aria-label', el.getAttribute('aria-label') + ', Hint');
    }
  };

  // A FreeCell hint's move in words: the run picked up (from a column, or the card in a free
  // cell), and the card it goes on, its foundation, a free cell, or an empty column.
  function fcHintWords(g, m) {
    const col = (from) => g.tab[Number(from.slice(1))] || [];
    const cards = m.from[0] === 'c' ? [g.cells[Number(m.from.slice(1))]] : col(m.from).slice(-m.count);
    if (!cards[0]) return null;
    return [' · ', hintWords(cards, m.to[0] === 'f' ? 'f' : m.to[0] === 'c' ? 'cell' : col(m.to)[col(m.to).length - 1])];
  }

  function freecellUI(T) {
    const { g, n } = T, E = CT.freecell, racing = n > 1;
    const info = [g.day ? 'Daily FreeCell' : g.number ? `Deal #${g.number}` : 'FreeCell', g.opts && g.opts.cells !== 4 ? `${g.opts.cells} Free Cells` : null];
    const out = patienceUI(T, {
      name: 'FreeCell', total: 52, unit: 'Cards Home', none: 'Nobody Got a Card Home', daily: 'freecell', best: 'dailyFreecell', dailyName: 'Daily FreeCell', info,
      stuckLine: 'No Card Can Get Home From Here',
      note: T.g.hint && T.g.hint.none ? (T.g.canUndo ? ' · No Way Through Found From Here: Try Undo' : ' · The Computer Found No Way Through')
        : T.g.hint && T.g.hint.from ? fcHintWords(T.g, T.g.hint) : null,
      won: () => `I solved FreeCell ${g.number ? `deal #${g.number} ` : ''}in ${g.moves} moves and ${upText(g.ms)}.`,
      extra: (send) => [g.canFinish ? button('Finish', () => send({ type: 'finish' }), 'primary') : null],
      board: (race, send, live) => {
        const ps = { tab: g.tab, cells: g.cells, found: Object.fromEntries(g.found.map((f) => [f.suit, Array(f.n).fill(null)])) };
        // A run that would go but for its length: say how many cards the free cells and empty columns allow.
        const why = (from, count) => { const most = E.tooMany(ps, from, count); return most ? `Not Enough Free Cells: ${plural(most, 'Card')} at Most` : null; };
        const H = patienceHands(T, E, ps, send, live, why);
        patienceSaid(T, g.tab.map((col, c) => ({ cards: col, to: `to Column ${c + 1}` }))
          .concat(g.cells.map((card, c) => ({ cards: card ? [card] : [], to: `to Free Cell ${c + 1}` })), g.found.map(homePlace)));
        // The top row, and a column of nine cards closed up.
        const st = patienceLayout(8, racing, 3.8, g.tab.map((col) => ({ down: 0, up: col.length })));
        const { cw, gap, pad } = st;
        const colEl = (col, c) => {
          const from = 't' + c, run = E.runLength(col);
          const el = h('div', { class: 'scol' + (H.isPlace(from) ? ' place' : ''), 'data-drop': from, style: { height: st.steps[c].height + 'px' } });
          if (!col.length) {
            const slot = h('div', { class: 'card slot' });
            if (live) { slot.addEventListener('click', () => H.tap(from, 0)); pressable(slot, `Column ${c + 1}, Empty`, () => H.tap(from, 0)); }
            el.append(slot);
            return el;
          }
          col.forEach((card, j) => {
            const count = col.length - j, moves = count <= run;
            const ce = cardEl(card, (H.chosen(from, count) ? 'sel ' : '') + (H.hinted(from, count) ? 'chint ' : '') + H.lifted(from, count) + (H.isPlace(from) && count === 1 ? 'ok ' : '') + H.shake(from, count) + H.fresh(`fc${g.deal}${card}${from}`, card));
            ce.style.top = j * st.steps[c].up + 'px';
            if (live) {
              ce.addEventListener('click', () => H.tap(from, count));
              if (moves) H.grip(ce, from, count, card);
              pressable(ce, `${cardName(card)}, Column ${c + 1}${count > 1 ? `, With ${count - 1} Below` : ''}`, () => H.tap(from, count), { pressed: H.chosen(from, count) });
            }
            el.append(ce);
          });
          return el;
        };
        const cells = g.cells.map((card, c) => {
          const from = 'c' + c;
          const el = h('div', { class: 'spot cell' + (H.isPlace(from) ? ' place' : ''), 'data-drop': from },
            card ? cardEl(card, (H.chosen(from, 1) ? 'sel ' : '') + (H.hinted(from, 1) ? 'chint ' : '') + H.lifted(from, 1) + H.shake(from, 1) + H.fresh(`fcc${g.deal}${card}${from}`, card)) : h('div', { class: 'card slot' }));
          if (live) {
            el.addEventListener('click', () => H.tap(from, card ? 1 : 0));
            pressable(el, card ? `${cardName(card)}, Free Cell ${c + 1}` : `Free Cell ${c + 1}, Empty`, () => H.tap(from, card ? 1 : 0), { pressed: H.chosen(from, 1) ? true : null });
            if (card) H.grip(el.firstChild, from, 1, card);
          }
          return el;
        });
        const homes = g.found.map((f) => {
          const el = h('div', { class: 'spot fnd' + (H.isPlace('f') && ((H.sel && cardOf(H.sel) === f.suit) || (H.drag && H.drag.count === 1 && H.drag.card[1] === f.suit) || (H.hint && H.hint.to === 'f' && cardOf(H.hint) === f.suit)) ? ' place' : ''), 'data-suit': f.suit },
            f.top ? cardEl(f.top, H.fresh(`fcf${g.deal}${f.top}`, f.top)) : h('div', { class: 'card slot suit' }, SYM[f.suit]));
          if (live) { el.addEventListener('click', () => H.tap('f' + f.suit, 0)); pressable(el, f.top ? `${cardName(f.top)}, ${SUIT_NAME[f.suit]} Foundation` : `${SUIT_NAME[f.suit]} Foundation, Empty`, () => H.tap('f' + f.suit, 0)); }
          return el;
        });
        // The suit of what a place's selection or hint would carry (to light the right foundation).
        function cardOf(x) { const c = x.from[0] === 'c' ? g.cells[Number(x.from[1])] : g.tab[Number(x.from[1])][g.tab[Number(x.from[1])].length - 1]; return c ? c[1] : null; }
        return h('div', { class: 'sol fc' + (racing ? ' racing' : '') + (g.out && g.phase !== 'gameOver' ? ' stopped' : '') + (st.over ? ' scroll' : ''), 'data-keys': '', style: { '--sw': cw + 'px', '--sg': gap + 'px', '--sn': 8, padding: pad + 'px' } },
          race,
          h('div', { class: 'stop' }, cells, g.cells.length < 4 ? h('div', { class: 'sgap' }) : null, homes), // (four cells and four homes fill the row)
          h('div', { class: 'scols' }, g.tab.map(colEl)));
      },
    });
    // A deal chosen by its number is dealt again by Play Again: the button says so.
    if (g.phase === 'gameOver' && g.opts && g.opts.number && out.controls) for (const b of out.controls) if (b && b.textContent === 'Play Again') b.textContent = `Play Deal #${g.number} Again`;
    return out;
  }

  const SUITS_TEXT = { 1: 'One Suit', 2: 'Two Suits', 4: 'Four Suits' };
  // A Spider hint's move in words: the run picked up, and the card it goes on or
  // an empty column.
  function spHintWords(g, m) {
    const up = (from) => (g.tab[Number(from.slice(1))] || { up: [] }).up;
    const cards = up(m.from).slice(-m.count);
    return cards[0] ? [' · ', hintWords(cards, up(m.to)[up(m.to).length - 1])] : null;
  }

  function spiderUI(T) {
    const { g, n, ctx } = T, E = CT.spider, racing = n > 1, ui = ctx.ui;
    return patienceUI(T, {
      name: 'Spider', total: 8, unit: 'Runs Off', none: 'Nobody Got a Run Off', daily: 'spider', best: 'dailySpider', dailyName: 'Daily Spider',
      info: [g.day ? 'Daily Spider' : SUITS_TEXT[g.suits], g.tab ? (g.deals ? `${plural(g.deals, 'Deal')} Left` : 'No Deals Left') : null],
      stuckLine: 'Nothing Can Turn a Card Over or Complete a Run',
      note: !g.hint ? null : g.hint.from ? spHintWords(g, g.hint) : g.hint.deal ? ' · Hint: Deal a Row' : g.canUndo ? ' · Nothing Found That Helps: Try Undo' : ' · The Computer Found Nothing That Helps',
      won: (sc) => `I solved Spider Solitaire (${SUITS_TEXT[g.suits]}) in ${g.moves} moves and ${upText(g.ms)}${sc ? `, ${fmt(sc.total)} points` : ''}.`,
      extra: () => [],
      board: (race, send, live, keys) => {
        const ps = { tab: g.tab.map((c) => ({ down: Array(c.down).fill(null), up: c.up })) };
        const H = patienceHands(T, E, ps, send, live);
        // (A suit complete leaves the board: "King to Ace of Spades Off".)
        patienceSaid(T, g.tab.map((col, c) => ({ cards: col.up, to: `to Column ${c + 1}`, fresh: 'Turned' })),
          (cards) => (cards.length >= 13 ? `King to Ace of ${SUIT_NAME[cards[0][1]]} Off` : null));
        // The top row, and a column of five face-down cards and eleven face-up, closed up.
        const cols = g.tab.map((col) => ({ down: col.down, up: col.up.length })), st = patienceLayout(10, racing, 4.2, cols, sizes.narrow);
        const { cw, gap, pad } = st;
        const colEl = (col, c) => {
          const from = 't' + c, run = E.runLength(ps.tab[c]);
          const el = h('div', { class: 'scol' + (H.isPlace(from) ? ' place' : ''), 'data-drop': from, style: { height: st.steps[c].height + 'px' } });
          if (!col.down && !col.up.length) {
            const slot = h('div', { class: 'card slot' });
            if (live) { slot.addEventListener('click', () => H.tap(from, 0)); pressable(slot, `Column ${c + 1}, Empty`, () => H.tap(from, 0)); }
            el.append(slot);
            return el;
          }
          let y = 0;
          for (let i = 0; i < col.down; i++) { const back = cardEl(null); back.style.top = y + 'px'; el.append(back); y += st.steps[c].down; }
          col.up.forEach((card, j) => {
            const count = col.up.length - j;
            const ce = cardEl(card, (H.chosen(from, count) ? 'sel ' : '') + (H.hinted(from, count) ? 'chint ' : '') + H.lifted(from, count) + (H.isPlace(from) && count === 1 ? 'ok ' : '') + H.shake(from, count) + H.fresh(`sp${g.deal}${card}${from}.${col.down + j}`, card));
            ce.style.top = y + 'px';
            if (live) {
              ce.addEventListener('click', () => H.tap(from, count));
              if (count <= run) H.grip(ce, from, count, card);
              pressable(ce, `${cardName(card)}, Column ${c + 1}${count > 1 ? `, With ${count - 1} Below` : ''}`, () => H.tap(from, count), { pressed: H.chosen(from, count) });
            }
            el.append(ce);
            y += st.steps[c].up;
          });
          return el;
        };
        const deal = () => {
          if (g.canDeal) return send({ type: 'deal' });
          ui.solNote = 'Fill Every Empty Column Before Dealing'; ui.sol = null; ui.solQuit = false; ctx.say(ui.solNote); ctx.rerender();
        };
        if (live && g.stock) keys.draw = deal;
        const stock = h('div', { class: 'spot stock' + (live && g.stock ? ' live' : '') + (live && g.hint && g.hint.deal ? ' chint' : ''), title: g.stock ? `${plural(g.deals, 'Deal')} Left${live ? ': Deal a Row' + keyWords(' (Space or D)') : ''}` : 'No Deals Left' },
          g.stock ? [cardEl(null), h('span', { class: 'scount' }, String(g.deals))] : h('div', { class: 'card slot' }));
        if (live && g.stock) { stock.addEventListener('click', deal); pressable(stock, `Stock: Deal a Row, ${plural(g.deals, 'Deal')} Left`, deal); }
        // The suits taken off, each as its King, in the order they came off.
        const offs = Array.from({ length: 8 }, (_, i) => (g.off[i]
          ? h('div', { class: 'spot fnd', 'data-suit': g.off[i] }, cardEl('K' + g.off[i], H.fresh(`spo${g.deal}${i}`, null)))
          : h('div', { class: 'spot' }, h('div', { class: 'card slot' }))));
        return h('div', { class: 'sol spi' + (racing ? ' racing' : '') + (g.out && g.phase !== 'gameOver' ? ' stopped' : '') + (st.over ? ' scroll' : ''), 'data-keys': '', style: { '--sw': cw + 'px', '--sg': gap + 'px', '--sn': 10, padding: pad + 'px' } },
          race,
          h('div', { class: 'stop' }, stock, h('div', { class: 'sgap' }), offs),
          h('div', { class: 'scols' }, g.tab.map(colEl)));
      },
    });
  }

  // ---------- the table screen ----------

  // ---------- Rummy, Kalooki, Contract Rummy and Rummy 500 ----------

  // A card as a small chip, rank over suit: melds on the table, and the hands shown when one ends.
  function chipEl(c, cls) {
    return c === JOKER ? h('span', { class: 'pen joker ' + (cls || '') }, h('b', null, '★'), h('i', null, 'Jkr'))
      : h('span', { class: 'pen s' + c[1] + ' ' + (cls || '') }, h('b', null, c[0] === 'T' ? '10' : c[0]), h('i', null, SYM[c[1]]));
  }

  function rummyUI(T) {
    const { g, v, me, seated, ctx, n } = T, ui = ctx.ui, E = window.CT[g.game], o = g.opts, kal = g.game === 'kalooki';
    // Contract Rummy: each deal's contract is the first meld, and the game's own rules (cr) say the rest.
    const con = g.game === 'contract', cr = con ? E.CONTRACTS[o.contracts] : null, deal = con ? `Deal ${g.stage + 1}` : `Hand ${g.handNo}`;
    const job = con ? E.contractText(g.contract) : '';
    // Rummy 500: melds score for whoever lays them, and the whole discard pile can be taken from.
    const r5 = g.game === 'rummy500';
    const over = g.phase === 'handOver' || g.phase === 'gameOver';
    const low = kal || con || o.scoring === 'penalty'; // the fewest points wins
    const out = { felt: [], plates: {}, info: con ? [`${deal} of ${g.deals}`, job] : [deal, kal ? `Limit ${o.limit}` : low ? `Ends at ${o.target}` : r5 ? `Play to ${o.target}` : `First to ${o.target}`], prompt: '', controls: null, hand: null, panel: null };
    const myTurn = seated && !over && g.turn === me;
    const ct = (c) => (c === JOKER ? 'Joker' : cardText(c));
    // Cards are chosen by where they sit in the hand, since Kalooki has two of every card.
    const key = g.hand.join('') + g.phase + g.turn;
    if (ui.rkey !== key) { ui.rkey = key; ui.rsel = []; ui.rpick = null; }
    const sel = myTurn && g.phase === 'play' ? ui.rsel || [] : [];
    const picked = sel.map((i) => g.hand[i]);
    const send = (a) => { ui.rsel = []; ui.rpick = null; ctx.act(a); };

    for (let i = 0; i < n; i++) {
      out.plates[i] = {
        // In Kalooki a player who has made their first meld is "down", and may add to any meld.
        // (Rummy 500: what each has put down this hand, melds and cards laid off, beside their score.)
        sub: g.gone[i] ? 'Out' : pts(g.scores[i]) + ((kal || con) && !over && g.opened[i] ? ' \u00b7 Down' : ''),
        // (Rummy 500's melded count is a line of its own at a seat on the smallest phone: the seat was too
        // wide for the felt beside the piles, and its words lay over the log. See .pmore.)
        ...(r5 && !over && !g.gone[i] ? { subMore: h('span', { class: 'pmore' }, h('span', { class: 'pdot' }, ' \u00b7 '), `Melded ${g.melded[i]}`) } : null),
        cls: (g.turn === i ? 'turn ' : '') + (g.gone[i] ? 'folded' : ''),
        badges: i === g.dealer ? [{ t: 'Dealer', title: 'Dealer', cls: 'word' }] : [],
        extra: over || g.gone[i] ? null : [backsEl(g.counts[i])],
      };
    }

    // The middle of the table: the stock, the discard pile, and every meld that has been laid.
    const canDraw = myTurn && g.phase === 'draw';
    // (Where only two cards may go on one end of a run in a turn, an end that has had two is no place.)
    // (Rummy 500: a card taken from the pile goes down first, so until it has, only it may go on a meld.)
    // (Several cards may go on one meld together; each end of a run is then counted card by card.)
    const owed = r5 && g.owe && !picked.includes(g.took);
    const fit = (m, i, cards) => {
      const r = E.place(m, cards, o), ends = g.ends || {};
      if (!r) return null;
      if (r.end && ends[i + r.end] >= 2) return null;
      return r.ends && o.twoEnds === true && ['lo', 'hi'].some((e) => (ends[i + e] || 0) + r.ends[e] > 2) ? null : r;
    };
    const places = picked.length && g.open && !owed ? g.melds.map((m, i) => fit(m, i, picked)) : [];
    const targets = places.map((r, i) => (r ? i : -1)).filter((i) => i >= 0);
    // The cards in your hand that would lay off on a meld on the table now, outlined as Gin outlines its knock cards.
    const layable = myTurn && g.phase === 'play' && g.open ? g.hand.map((c) => !(r5 && g.owe && c !== g.took) && g.melds.some((m, i) => fit(m, i, [c]))) : [];
    const put = (i) => send({ type: 'layoff', cards: picked, meld: i });
    const take = () => send({ type: 'draw', from: 'discard' });
    const mayTake = !!g.top && !(con && cr.downDraws && seated && g.opened[me]); // (Jamaican Kalooki: once down, the stock only)
    // Rummy 500: the discard pile, oldest first. On your draw, the cards that may be taken (the deepest
    // card must go straight into a meld) are lit; one tapped lifts with every card above it, to be taken.
    const pile = r5 ? g.pileCards : [], top = pile.length - 1;
    const mayAt = r5 && canDraw ? pile.map((_, k) => E.canTake(g.hand, pile, k, g.melds, o)) : [];
    const pick = r5 && canDraw && ui.rpick != null && mayAt[ui.rpick] ? ui.rpick : null;
    const takeAt = (k) => send({ type: 'draw', from: 'discard', at: k });
    const takeWords = (k) => (k === top ? ['Take the ', ct(pile[k])] : ['Take the ', ct(pile[k]), ` and ${plural(top - k, 'Card')} Above It`]);
    const melder = (m) => {
      // Who laid a meld, and in Rummy 500 who laid off each card on it that is not theirs.
      const off = r5 && m.own ? m.cards.map((c, j) => (m.own[j] !== m.by ? `${cardName(c)} by ${v.seats[m.own[j]].name}` : null)).filter(Boolean) : [];
      return `Laid by ${v.seats[m.by].name}` + (off.length ? `; Laid Off: ${off.join(', ')}` : '');
    };
    // Each meld with the name of whoever laid it under it (a meld laid since the table was last drawn
    // has its name lit for a moment). The melds keep their order, a layoff changing only its own.
    const meldEl = (m, i, title, chips) => h('button', {
      type: 'button', class: 'rmeld' + (targets.includes(i) ? ' ok' : '') + (T.isNew('rm' + g.handNo + ':' + i + ':' + m.cards.length) ? ' enter' : ''),
      disabled: !targets.includes(i), title, 'aria-label': `${title}: ${m.cards.map(cardName).join(', ')}`, onclick: () => put(i),
    }, h('span', { class: 'rchips' }, chips), h('span', { class: 'rby' + (T.isNew('rmby' + g.handNo + ':' + i) ? ' fresh' : '') }, T.name(m.by)));
    // What has happened since your last turn: each other player's turn on a line of its own ("Bertie
    // Takes the 9♣, Melds 9♣ 9♦ 9♠, Discards the 2♥"). Watching, the latest line.
    const lately = (() => {
      const log = g.log || [];
      if (!log.length) return null;
      const names = v.seats.map((x) => x.name).sort((a, b) => b.length - a.length);
      const whose = (line) => names.find((nm) => line.startsWith(nm + ' ')) || null;
      const mine = seated ? v.seats[me].name : null;
      let from = log.length - 1;
      if (mine) {
        // Back to the end of your last turn (your discard), or to the deal.
        from = 0;
        for (let k = log.length - 1; k >= 0; k--) {
          if (/^(Hand|Deal) \d+: /.test(log[k])) { from = k + 1; break; }
          if (whose(log[k]) === mine && / Discards the /.test(log[k])) { from = k + 1; break; }
        }
      }
      const turns = [];
      for (const line of log.slice(from)) {
        const who = whose(line), last = turns[turns.length - 1];
        if (who && last && last.who === who) last.parts.push(line.slice(who.length + 1));
        else turns.push({ who, parts: [who ? line.slice(who.length + 1) : line] });
      }
      // (Your own moves are your own to remember; and a plain draw says nothing once more has followed it.)
      const said = turns.filter((t) => !mine || t.who !== mine).map((t) => (t.who ? `${t.who} ${(t.parts.length > 1 ? t.parts.filter((x) => x !== 'Draws') : t.parts).join(', ')}` : t.parts[0]));
      const keep = said.slice(-Math.min(n, sizes.side ? 2 : sizes.narrow ? 4 : 6)); // (each other player, and a line such as the stock being remade; sideways, on a short felt, two lines, for the melds under them)
      return keep.length ? h('div', { class: 'slog' }, keep.map((line) => h('div', { class: 'slast' }, rich(logLine(T, line))))) : null;
    })();
    if (!over && r5) {
      out.felt.push(h('div', { class: 'rmid r5' + (n >= 7 ? ' crowd' : '') },
        h('div', { class: 'rrow' },
          h('button', { type: 'button', class: 'rstock' + (canDraw ? ' ok' : ''), disabled: !canDraw, 'aria-label': g.stock ? 'Draw From the Stock' : 'End the Hand', onclick: () => send({ type: 'draw', from: 'stock' }) },
            g.stock ? cardEl(null) : h('div', { class: 'card slot' }), h('span', null, g.stock ? plural(g.stock, 'Card') : 'Stock Gone'))),
        h('div', { class: 'rpile' }, pile.length ? pile.map((c, k) => h('button', {
          type: 'button', class: 'rpc' + (mayAt[k] ? ' ok' : canDraw ? ' no' : '') + (pick == null ? '' : k === pick ? ' deep' : k > pick ? ' with' : ' stays'),
          disabled: !mayAt[k], 'aria-pressed': mayAt[k] ? String(k === pick) : null,
          'aria-label': k === top ? cardName(c) : `${cardName(c)}, with ${plural(top - k, 'card')} above it`,
          onclick: () => { ui.rpick = pick === k ? null : k; ctx.rerender(); },
        }, chipEl(c, T.isNew('rp' + g.handNo + ':' + k + c) && k === top ? 'enter' : ''))) : h('span', { class: 'rnone' }, 'No Discards')),
        !pile.length ? null : h('div', { class: 'rpilekey' }, !canDraw ? `Discards, Oldest First: ${plural(pile.length, 'Card')}`
          : mayAt.some(Boolean) ? 'Tap a lit discard to take it and every card above it'
            // (Only on a Discard: a card that would meld, but leave no card to throw, is refused for that.)
            : o.lastDiscard && pile.some((_, k) => E.canTake(g.hand, pile, k, g.melds, Object.assign({}, o, { lastDiscard: false }))) ? 'A discard here would leave you no card to throw' : 'No discard would go into a meld for you now'),
        lately,
        g.melds.length ? h('div', { class: 'rmelds' }, g.melds.map((m, i) => meldEl(m, i, melder(m), m.cards.map((c, j) => chipEl(c, m.own && seated && m.own[j] === me ? 'mine' : '')))))
          : h('div', { class: 'rnone' }, 'No Melds Yet')));
    } else if (!over) {
      out.felt.push(h('div', { class: 'rmid' + (n >= 7 ? ' crowd' : '') },
        h('div', { class: 'rrow' },
          h('button', { type: 'button', class: 'rstock' + (canDraw ? ' ok' : ''), disabled: !canDraw, 'aria-label': 'Draw From the Stock', onclick: () => send({ type: 'draw', from: 'stock' }) },
            g.stock ? cardEl(null) : h('div', { class: 'card slot' }), h('span', null, g.stock ? plural(g.stock, 'Card') : g.reused && o.reshuffle !== 'always' ? 'Stock Gone' : 'To Be Shuffled')),
          h('button', { type: 'button', class: 'rtop' + (canDraw && mayTake ? ' ok' : ''), disabled: !(canDraw && mayTake), 'aria-label': 'Take the Top Discard', onclick: take },
            g.top ? cardEl(g.top, T.isNew('rtop' + g.handNo + ':' + g.pile + g.top) ? 'enter' : '') : h('div', { class: 'card slot' }), h('span', null, 'Discards'))),
        lately,
        g.melds.length ? h('div', { class: 'rmelds' }, g.melds.map((m, i) => meldEl(m, i, `Laid by ${v.seats[m.by].name}`, m.cards.map((c) => chipEl(c)))))
          // (On a phone only the first words: the contract is in the top bar and the prompt, and the rest crowded a seat.)
          : h('div', { class: 'rnone' }, 'No Melds Yet', kal ? h('span', { class: 'rwide' }, `: A First Meld Must Come to ${o.open}`) : con ? h('span', { class: 'rwide' }, `: The Contract Is ${job}`) : null)));
    }

    if (seated && !over && g.hand.length) {
      // The hand, grouped by suit or by rank as the player likes (runs show up one way, sets the other),
      // or as Gin shows it: the melds it holds, a little apart, and the cards left over after them.
      const mode = ui.rsort === 'rank' || ui.rsort === 'melds' ? ui.rsort : 'suit', dir = PREFS.highFirst ? -1 : 1;
      const at = (c) => (c[0] === 'A' && o.ace === 'low' ? 1 : C.rv(c));
      const sorter = (byRank) => (a, b) => {
        const x = g.hand[a], y = g.hand[b];
        if (x === JOKER || y === JOKER) return (x === JOKER) - (y === JOKER) || a - b;
        const suit = 'SHCD'.indexOf(x[1]) - 'SHCD'.indexOf(y[1]), rank = (at(x) - at(y)) * dir;
        return (byRank ? rank || suit : suit || rank) || a - b;
      };
      let order = g.hand.map((_, i) => i).sort(sorter(mode === 'rank'));
      const starts = new Set(), loose = new Set(); // where a group begins; the cards in no meld
      if (mode === 'melds') {
        const used = new Set(), groups = [];
        for (const m of E.bestMelds(g.hand, o, 0).melds.filter((x) => E.shapes(x.cards, o).length)) {
          const idx = m.cards.map((c) => { const k = g.hand.findIndex((x, j) => x === c && !used.has(j)); if (k >= 0) used.add(k); return k; });
          if (idx.every((k) => k >= 0)) groups.push(idx);
        }
        const rest = order.filter((k) => !used.has(k));
        rest.forEach((k) => loose.add(k));
        order = [];
        for (const grp of groups.concat(rest.length ? [rest] : [])) { if (order.length) starts.add(grp[0]); order.push(...grp); }
      }
      const canPick = myTurn && g.phase === 'play';
      const fresh = canPick && g.drew ? g.hand.lastIndexOf(g.drew) : -1;
      if (g.drew && !g.took) T.say(`You Draw the ${cardName(g.drew)}`); // (heard by whoever drew it; a card taken from the pile is in the log, for everyone)
      const hand = h('div', { class: 'hand rhand' + (starts.size ? ' ghand' : ''), 'data-keys': '', style: { '--step': handStep(order.length + starts.size * 0.75) + 'px' } }, order.map((i) => {
        const ce = cardEl(g.hand[i], (canPick ? 'ok ' : '') + (sel.includes(i) ? 'sel ' : '') + (i === fresh ? 'fresh ' : '') + (layable[i] && !sel.includes(i) ? 'mark ' : '')
          + (starts.has(i) ? 'gap ' : '') + (loose.has(i) ? 'loose' : ''));
        const pick = () => { ui.rsel = sel.includes(i) ? sel.filter((x) => x !== i) : sel.concat(i); ctx.rerender(); };
        if (canPick) ce.addEventListener('click', pick);
        pressable(ce, cardName(g.hand[i]), canPick ? pick : null, { pressed: canPick ? sel.includes(i) : null });
        return ce;
      }));
      out.hand = h('div', { class: 'handwrap' },
        h('div', { class: 'handkey' },
          kal && !g.opened[me] ? h('span', null, g.turnPts ? `First Melds: ${g.turnPts} of ${o.open}` : sizes.narrow ? `Not Down Yet: ${o.open} Needed` : `Not Down Yet: First Melds Must Come to ${o.open}`) : null, // (a phone has room for the short of it, beside the card drawn and the sorting)
          // (The contract itself is in the top bar and the prompt; a phone has room here for one note and the draw.)
          con && !g.opened[me] ? h('span', null, g.met ? 'Contract Laid' : g.fresh ? `Contract: ${g.fresh} of ${g.contract.length} Laid` : `Buys Left: ${g.buysMax - g.buys[me]}`) : null,
          r5 ? h('span', null, `Melded ${g.melded[me]} \u00b7 In Hand ${E.handWorth(g.hand, o)}`) : null,
          // (Rummy 500: after taking several from the pile, the prompt names the card to meld, and a phone has no room for more.)
          fresh >= 0 && !(r5 && g.taken > 1) ? h('span', null, g.took ? 'You Took the ' : 'You Drew the ', ct(g.drew)) : null,
          h('button', { type: 'button', class: 'rsort', onclick: () => { ui.rsort = { suit: 'rank', rank: 'melds', melds: 'suit' }[mode]; ui.rsel = []; ctx.rerender(); } },
            { suit: 'Group by Rank', rank: 'Show Melds', melds: 'Group by Suit' }[mode])),
        hand);
    }

    if (!over) {
      if (seated && g.gone[me]) out.prompt = 'You Are Out: The Others Play On';
      else if (g.phase === 'buy' && g.buy) {
        // Kalooki buying: the discard passed over is offered round the table before the draw.
        if (g.mayBuy) {
          out.prompt = [`${T.name(g.buy.drawer)} Passed Over the `, ct(g.buy.card), ': Buy It? ', v.windowIn != null ? clockEl(v.at + v.windowIn, 'mine') : null];
          out.controls = [button(['Buy the ', ct(g.buy.card)], () => send({ type: 'buy', take: true })),
            button('Let It Go', () => send({ type: 'buy', take: false }), 'primary')];
          const left = con ? g.buysMax - g.buys[me] : 0;
          out.hand = out.hand ? h('div', null, h('div', { class: 'handnote' }, 'Buying it out of turn costs a penalty card: the top of the stock comes with it.'
            + (con ? ` After this you may buy ${['no more', 'once more', 'twice more'][Math.min(2, left - 1)]} this deal.` : '')), out.hand) : out.hand;
        } else out.prompt = [`${T.name(g.buy.drawer)} Passed Over the `, ct(g.buy.card), ': It May Be Bought']; // (not by whom: that would say whose hand it suits)
      } else if (!myTurn) out.prompt = g.turn != null ? `Waiting for ${v.seats[g.turn].name}` : '';
      else if (g.phase === 'draw' && r5) {
        const end = !g.stock;
        out.prompt = pick != null ? (pick === top && o.topCard === 'free' ? ['Take the ', ct(pile[pick]), ', or Draw'] : ['The ', ct(pile[pick]), ' Must Go Straight Into a Meld'])
          : end ? 'The Stock Is Gone: Take From the Discards, or End the Hand' : 'Your Turn: Draw, or Take From the Discards';
        out.controls = [pick != null ? button(takeWords(pick), () => takeAt(pick), 'primary') : null,
          button(end ? 'End the Hand' : 'Draw From the Stock', () => send({ type: 'draw', from: 'stock' }), pick != null ? '' : 'primary'),
          pick == null && mayAt[top] ? button(takeWords(top), () => takeAt(top)) : null];
      } else if (g.phase === 'draw') {
        out.prompt = 'Your Turn: Draw a Card';
        out.controls = [button('Draw From the Stock', () => send({ type: 'draw', from: 'stock' }), 'primary'),
          mayTake ? button(['Take the ', ct(g.top)], take) : null];
      } else {
        // (Contract Rummy: once the contract is down, only laying off, unless the game allows more melds.)
        const noMore = con && (g.opened[me] || g.met) && !cr.more;
        const ways = picked.length >= 3 && !noMore && !(r5 && g.owe && !picked.includes(g.took)) ? E.shapes(picked, o) : [];
        const first = kal && !g.opened[me];
        const partial = con && !g.opened[me] && !g.met && g.fresh > 0; // part of the contract laid
        const allOut = con && g.last && g.dirty;                      // the last deal: every card or nothing
        const joker = con && cr.keepJokers && picked[0] === JOKER && g.hand.some((c) => c !== JOKER);
        const short = first && g.turnPts > 0 && g.turnPts < o.open; // a first meld that has not reached its points
        const owes = first && !!g.took && !g.open;                  // the discard taken has not been melded yet
        const place = (p, suit) => ct((p === 1 || p === 14 ? 'A' : C.RANKS[(p > 14 ? p - 13 : p) - 2]) + suit); // (past 14: round the corner)
        const way = (m) => (m.kind === 'set' ? `a Set of ${rankName(m.rank)}s` : [place(m.lo, m.suit), ' to ', place(m.lo + m.cards.length - 1, m.suit)]);
        const ctl = ways.map((m, k) => button(ways.length > 1 ? ['Meld as ', way(m)] : `Meld ${plural(picked.length, 'Card')}`,
          () => send({ type: 'meld', cards: picked, kind: m.kind, lo: m.lo }), k ? '' : 'primary'));
        if (targets.length === 1 && !ways.length) {
          ctl.push(button(places[targets[0]].how === 'swap' ? 'Swap for the Joker' : ['Lay Off the ', picked.map((c, k) => [k ? (k === picked.length - 1 ? ' and ' : ', ') : '', ct(c)])], () => put(targets[0]), 'primary'));
        }
        // Cards that each lay off, but not on the same meld: one at a time.
        const apart = picked.length > 1 && !targets.length && !ways.length && g.open && !owed && picked.every((c) => g.melds.some((m, i) => fit(m, i, [c])));
        // Kalooki, calling: down to three cards or fewer, the discard says so for the player.
        const calls = o.call === true && g.hand.length >= 2 && g.hand.length <= 4;
        if (picked.length === 1) ctl.push(button(['Discard the ', ct(picked[0]), calls ? ' and Call' : ''], () => send({ type: 'discard', card: picked[0], call: calls }), targets.length ? '' : 'primary', short || owes || g.loose > 0 || (g.barred && g.hand.length === 1) || partial || allOut || joker || (r5 && g.owe)));
        if (!picked.length) ctl.push(button(isTouch() ? 'Tap Cards to Choose Them' : 'Choose Cards', null, 'primary', true));
        else if (r5 && g.owe && !picked.includes(g.took) && !ctl.some((b) => !b.disabled)) ctl.unshift(button(['Meld the ', ct(g.took), ' First'], null, '', true));
        else if (apart) ctl.push(button('Lay Off One Card at a Time', null, '', true));
        else if (!ctl.length) ctl.push(button(picked.length === 2 ? 'Two Cards Are Not a Meld' : 'Not a Set or a Run', null, '', true));
        if (g.canUndo) ctl.push(button(g.dirty ? 'Take Cards Back' : r5 && g.taken > 1 ? 'Put the Cards Back' : ['Put the ', ct(g.took), ' Back'], () => send({ type: 'undo' })));
        out.controls = ctl;
        out.prompt = targets.length > 1 ? 'Tap a Meld on the Table to Add to It'
          : apart ? 'These Cards Go on Different Melds: Lay Them Off One at a Time'
          : g.loose ? 'The Joker Must Go Into a Meld This Turn'
            : g.barred ? 'You Did Not Call Your Last Cards: You Cannot Go Out This Turn'
            : partial ? 'Lay the Rest of Your Contract, or Take Your Cards Back'
            : allOut ? 'Lay Down Every Card, or Take Your Cards Back'
            : joker ? 'A Joker Cannot Be Discarded'
            : r5 && g.owe ? ['Meld the ', ct(g.took), ' or Lay It Off: It Must Be Used at Once']
            : con && !g.open ? (g.last ? `Last Deal: Go Down With Every Card at Once, ${job}, or Discard` : `Lay Down ${job}, or Discard`)
            : noMore ? 'Lay Off, or Discard'
            : short ? `Your First Melds Come to ${g.turnPts}: You Need ${o.open}`
              : owes ? ['Meld the ', ct(g.took), ` in a First Meld of ${o.open}, or Put It Back`]
                : first && !g.open ? `Meld ${o.open} Points or More, or Discard` : layable.some(Boolean) && !picked.length ? 'Meld, Lay Off an Outlined Card, or Discard' : 'Meld, Lay Off, or Discard';
      }
    } else {
      const r = g.handResult, done = g.phase === 'gameOver';
      const names = (list) => list.map(T.name).join(' and ');
      const ranked = placed(T, v.seats.map((_, i) => ({ i, n: g.scores[i] })), low), rows = ranked.map((x) => x.i);
      const won = done ? g.winners : [];
      out.panel = h('div', { class: 'panel rpanel' },
        h('h2', null, done ? 'Game Over' : deal),
        r.void ? h('p', null, `${o.reshuffle === 'always' ? 'The Stock Ran Out Too Often' : 'The Stock Ran Out Twice'}: The ${con ? 'Deal' : 'Hand'} Is Void and Will Be Dealt Again`) : null,
        r.winner != null ? h('p', { class: r.clean ? 'gold' : '' }, `${T.name(r.winner)} Went Out${r.clean ? (con ? ' in One Go' : kal ? ' in One Go: A Kalooki' : ' in One Go: Rummy') : ''}${r.double ? ', So the Hand Counts Double' : ''}`) : null,
        con && r.winner == null && !r.void ? h('p', null, 'The Stock Ran Out for Good: Everyone Counts What They Hold') : null,
        r5 && r.winner == null ? h('p', null, 'The Stock Ran Out: The Hand Is Over') : null,
        r5 && r.tie ? h('p', null, `Tied on ${Math.max(...g.scores)}: Another Hand Decides It`) : null,
        r.lowest ? h('p', null, `The Stock Ran Out ${o.reshuffle === 'always' ? 'Too Often' : 'Twice'}: ${names(r.lowest)} Held the Least`) : null,
        r.back && r.back.length ? h('p', null, `${names(r.back)} Went Past ${o.limit} and ${r.back.length > 1 || r.back[0] === v.you ? 'Buy' : 'Buys'} Back In`) : null,
        r.out.length ? h('p', null, `${names(r.out)} Went Past ${o.limit} and ${r.out.length > 1 || r.out[0] === v.you ? 'Are' : 'Is'} Out`) : null,
        done ? h('p', null, `${names(won)} ${won.length > 1 || won[0] === v.you ? 'Win' : 'Wins'} ${low ? 'With the Fewest Points' : `With ${g.scores[won[0]]} Points`}`) : null,
        // (Rummy 500: what each melded and what they still held, then their total.)
        h('table', { class: 'scores rscores' }, r5 ? h('tr', { class: 'dimtx' }, ranked.some((x) => x.move !== undefined) ? h('th', null) : null, h('th', null), h('th', { class: 'num' }, 'Melded'), h('th', { class: 'num' }, 'In Hand'), h('th', { class: 'num' }, 'Total')) : null,
          rows.map((i, k) => h('tr', { class: won.includes(i) ? 'win' : '' },
            moveEl(ranked, ranked[k]),
            h('td', null, T.name(i), r.hands[i].length ? h('div', { class: 'rleft' }, r.hands[i].map((c) => chipEl(c))) : null),
            r5 ? h('td', { class: 'num dimtx' }, '+' + r.melded[i]) : null,
            r5 ? h('td', { class: 'num dimtx' }, r.left[i] ? '\u2212' + r.left[i] : '0')
              : h('td', { class: 'num dimtx' }, r.gained[i] ? '+' + r.gained[i] : r.left[i] ? `${r.left[i]} in Hand` : ''),
            h('td', { class: 'num nobr' }, pts(g.scores[i]))))));
      out.prompt = done ? 'Game Over' : `${con ? 'Deal' : 'Hand'} ${r.void ? 'Void' : 'Finished'}`;
      let tell = null;
      const game = con ? 'Contract Rummy' : kal ? 'Kalooki' : r5 ? 'Rummy 500' : 'Rummy';
      if (done && seated) {
        const place = 1 + g.scores.filter((x) => (low ? x < g.scores[me] : x > g.scores[me])).length;
        tell = won.includes(me) ? `I won at ${game} with ${g.scores[me]} points${low ? ', the fewest at the table' : ''}.` : `I came ${ordinal(place)} of ${n} at ${game}.`;
      } else if (r.clean && r.winner === v.you) tell = con ? 'I went out in one go at Contract Rummy.' : kal ? 'I went out in one go at Kalooki.' : 'I went rummy: out in one go.';
      out.controls = endControls(T, r.void ? 'Deal Again' : con ? 'Next Deal' : 'Deal Next Hand', tell);
    }
    // (The buttons come and go with every turn: their room is kept through the hand, as Hearts' and Poker's is. See renderTable.)
    if (seated) out.hold = 'row';
    return out;
  }

  // ---------- Gin Rummy ----------

  // A hand's melds and deadwood as small chips, a group to each meld. laid: cards the other player
  // laid off on these melds after a knock, ringed in gold where they joined.
  function ginGroups(melds, dead, laid) {
    const on = (i) => (laid || []).filter((x) => x.meld === i).map((x) => x.card);
    const order = (cards) => cards.slice().sort((a, b) => ginRank(a) - ginRank(b) || 'SHDC'.indexOf(a[1]) - 'SHDC'.indexOf(b[1]));
    return h('div', { class: 'gmelds' },
      melds.map((m, i) => h('span', { class: 'gmeld' }, order(m.concat(on(i))).map((c) => chipEl(c, on(i).includes(c) ? 'laid' : '')))),
      dead.length ? h('span', { class: 'gmeld dead', title: 'Deadwood' }, dead.map((c) => chipEl(c))) : null);
  }
  const ginRank = (c) => 'A23456789TJQK'.indexOf(c[0]) + 1;

  function ginUI(T) {
    const { g, v, me, seated, ctx, n } = T, ui = ctx.ui, E = window.CT.gin, o = g.opts;
    const over = g.phase === 'handOver' || g.phase === 'gameOver';
    const out = { felt: [], plates: {}, prompt: '', controls: null, hand: null, panel: null,
      info: [`Hand ${g.handNo}`, `First to ${o.target}`, o.oklahoma && !over ? (g.limit ? `Knock at ${g.limit}` : 'Gin Only') : null, g.double && !over ? 'Counts Double' : null] };
    const myTurn = seated && !over && g.turn === me;
    const ct = (c) => cardText(c);
    const says = (i, one, many) => `${T.name(i)} ${i === v.you ? one : many}`; // "You Score", "Bertie Scores"
    // One card is chosen at a time: the one to discard, or to knock with.
    const key = g.hand.join('') + g.phase + g.turn;
    if (ui.gkey !== key) { ui.gkey = key; ui.gsel = null; }
    const sel = myTurn && g.phase === 'play' && g.hand.includes(ui.gsel) ? ui.gsel : null;
    const send = (a) => { ui.gsel = null; ctx.act(a); };

    for (let i = 0; i < n; i++) {
      out.plates[i] = {
        sub: pts(g.scores[i]),
        // (The hands won are a line of their own at a seat on a phone, as Rummy 500's melded count: "116 Pts ·
        // 3 Hands Won" ran out of the seat at the top of the smallest phone. See .pmore.)
        ...(g.won[i] ? { subMore: h('span', { class: 'pmore' }, h('span', { class: 'pdot' }, ' · '), `${plural(g.won[i], 'Hand')} Won`) } : null),
        cls: g.turn === i ? 'turn' : '',
        badges: i === g.dealer ? [{ t: 'Dealer', title: 'Dealer', cls: 'word' }] : [],
        extra: over ? null : [backsEl(g.counts[i])],
      };
    }

    // The middle of the table: the stock and the discard pile. Melds stay in the hands until a knock.
    const offer = g.phase === 'offer';
    const canStock = myTurn && g.phase === 'draw';
    const canTop = myTurn && !!g.top && (offer || (g.phase === 'draw' && !g.firstDraw));
    const take = () => send({ type: 'draw', from: 'discard' });
    if (!over) {
      out.felt.push(h('div', { class: 'rmid' },
        h('div', { class: 'rrow' },
          h('button', { type: 'button', class: 'rstock' + (canStock ? ' ok' : ''), disabled: !canStock, 'aria-label': 'Draw From the Stock', onclick: () => send({ type: 'draw', from: 'stock' }) },
            cardEl(null), h('span', null, plural(g.stock, 'Card'))),
          h('button', { type: 'button', class: 'rtop' + (canTop ? ' ok' : ''), disabled: !canTop, 'aria-label': offer ? 'Take the Upcard' : 'Take the Top Discard', onclick: take },
            g.top ? cardEl(g.top, T.isNew('gtop' + g.handNo + ':' + g.pile + g.top) ? 'enter' : '') : h('div', { class: 'card slot' }), h('span', null, offer ? 'Upcard' : 'Discards'))),
        g.log.length ? h('div', { class: 'slast' }, rich(logLine(T, g.log[g.log.length - 1]))) : null,
        o.oklahoma ? h('div', { class: 'rnone' }, (g.limit ? `Oklahoma: Knock With ${g.limit} or Less` : 'Oklahoma: An Ace Was Turned Up, Gin Only') + (g.double ? ', and the Spade Doubles the Hand' : '')) : null));
    }

    // Discarding which cards would leave few enough points to knock, and the least that leaves.
    const after = (c) => E.deadwood(g.hand.filter((x) => x !== c));
    const knockers = myTurn && g.phase === 'play' ? g.hand.filter((c) => c !== g.took && after(c) <= g.limit) : [];
    const least = knockers.length ? Math.min(...knockers.map(after)) : null;
    const throwable = myTurn && g.phase === 'play' ? g.hand.filter((c) => c !== g.took) : [];
    const bestLeft = throwable.length ? Math.min(...throwable.map(after)) : null;

    if (seated && !over && g.hand.length) {
      // The hand three ways: its melds together with the deadwood after them, by suit, or by rank.
      const mode = ui.gsort || 'melds', dir = PREFS.highFirst ? -1 : 1;
      const bySuit = (a, b) => 'SHCD'.indexOf(a[1]) - 'SHCD'.indexOf(b[1]) || dir * (ginRank(a) - ginRank(b));
      const byRank = (a, b) => dir * (ginRank(a) - ginRank(b)) || 'SHCD'.indexOf(a[1]) - 'SHCD'.indexOf(b[1]);
      const a = E.arrange(g.hand);
      let groups;
      if (mode === 'melds') {
        groups = a.melds.map((m) => m.slice().sort(m.every((c) => c[0] === m[0][0]) ? bySuit : byRank)).concat(a.deadwood.length ? [a.deadwood.slice().sort(bySuit)] : []);
      } else groups = [g.hand.slice().sort(mode === 'rank' ? byRank : bySuit)];
      const melded = new Set([].concat(...a.melds));
      const canPick = myTurn && g.phase === 'play';
      const fresh = canPick ? g.drew : null;
      if (g.drew && !g.took) T.say(`You Draw the ${cardName(g.drew)}`); // (as in Rummy: heard by whoever drew it)
      const gaps = groups.length - 1;
      const hand = h('div', { class: 'hand rhand ghand', 'data-keys': '', style: { '--step': handStep(g.hand.length + gaps * 0.75) + 'px' } }, groups.map((cards, k) => cards.map((c, j) => {
        const cls = [canPick && c !== g.took ? 'ok' : '', c === sel ? 'sel' : '', c === fresh ? 'fresh' : '', knockers.includes(c) && !sel ? 'mark' : '',
          k && !j ? 'gap' : '', mode === 'melds' && !melded.has(c) ? 'loose' : ''].join(' ');
        const ce = cardEl(c, cls);
        const pick = canPick && c !== g.took ? () => { ui.gsel = sel === c ? null : c; ctx.rerender(); } : null;
        if (pick) ce.addEventListener('click', pick);
        pressable(ce, cardName(c), pick, { pressed: canPick ? c === sel : null });
        return ce;
      })));
      const next = { melds: ['suit', 'Group by Suit'], suit: ['rank', 'Group by Rank'], rank: ['melds', 'Show Melds'] }[mode];
      out.hand = h('div', { class: 'handwrap' },
        h('div', { class: 'handkey' },
          // (With a card still to throw, what is left after the best discard: eleven cards counted would include it.)
          bestLeft != null ? h('span', null, `Deadwood ${bestLeft} After Best Discard`) : h('span', null, `Deadwood ${a.points}`),
          fresh && !(bestLeft != null && sizes.narrow) ? h('span', null, g.took ? 'You Took the ' : 'You Drew the ', ct(g.drew)) : null,
          h('button', { type: 'button', class: 'rsort', onclick: () => { ui.gsort = next[0]; ctx.rerender(); } }, next[1])),
        hand);
    }

    if (!over) {
      const name = g.turn != null ? v.seats[g.turn].name : '';
      if (!myTurn) out.prompt = offer ? `${name} Is Deciding Whether to Take the Upcard` : g.turn != null ? `Waiting for ${name}` : '';
      else if (offer) {
        out.prompt = g.passes ? [`${T.name(1 - me)} Passed: Take the `, ct(g.top), ' or Pass?'] : ['Take the Upcard, the ', ct(g.top), ', or Pass?'];
        out.controls = [button(['Take the ', ct(g.top)], take, 'primary'), button('Pass', () => send({ type: 'pass' }))];
      } else if (g.phase === 'draw') {
        out.prompt = g.firstDraw ? 'You Both Passed the Upcard: Draw From the Stock' : 'Your Turn: Draw a Card';
        out.controls = [button('Draw From the Stock', () => send({ type: 'draw', from: 'stock' }), 'primary'),
          g.top && !g.firstDraw ? button(['Take the ', ct(g.top)], take) : null];
      } else {
        const ctl = [];
        const big = o.bigGin && g.hand.length === 11 && E.deadwood(g.hand) === 0;
        if (big) ctl.push(button('Go Big Gin', () => send({ type: 'knock', big: true }), 'primary'));
        if (sel) {
          const dw = after(sel), can = dw <= g.limit;
          if (can) ctl.push(button(dw ? [`Knock With ${dw}: Discard the `, ct(sel)] : ['Go Gin: Discard the ', ct(sel)], () => send({ type: 'knock', card: sel }), big ? '' : 'primary'));
          ctl.push(button(['Discard the ', ct(sel)], () => send({ type: 'discard', card: sel }), can || big ? '' : 'primary'));
        } else ctl.push(button('Tap a Card to Discard It', null, big ? '' : 'primary', true));
        out.controls = ctl;
        out.prompt = big ? 'All Eleven Cards Meld: You Can Go Big Gin'
          : least === 0 ? 'You Can Go Gin: Discard an Outlined Card'
            : least != null ? `You Can Knock With ${least}: Discard an Outlined Card, or Play On`
              : 'Your Turn: Discard a Card';
      }
    } else {
      const r = g.handResult, done = g.phase === 'gameOver', k = r.knocker, d = k == null ? null : 1 - k;
      const won = done ? g.winners : [];
      const head = r.kind === 'draw' ? 'Two Cards Left in the Stock: The Hand Is Drawn'
        : r.kind === 'bigGin' ? says(k, 'Went Big Gin', 'Went Big Gin') : r.kind === 'gin' ? says(k, 'Went Gin', 'Went Gin')
          : says(k, `Knocked With ${r.counts[k]}`, `Knocked With ${r.counts[k]}`);
      const score = r.kind === 'draw' ? 'Nobody Scores, and the Same Dealer Deals Again'
        : r.undercut ? `${says(d, 'Undercut', 'Undercuts')} With ${r.counts[d]}: ${r.points} Points, With the ${r.bonus} Bonus${r.double ? ', Doubled' : ''}`
          : `${says(r.winner, 'Score', 'Scores')} ${r.points}` + (r.bonus ? `, With the ${r.bonus} for ${r.kind === 'bigGin' ? 'Big Gin' : 'Gin'}` : '') + (r.double ? ', Doubled for the Spade' : '');
      // The knocker's hand first, then the defender's with what they laid off.
      const seatsShown = k == null ? [0, 1] : [k, d];
      const rows = seatsShown.map((i) => h('div', { class: 'ghandshown' },
        h('div', { class: 'gwho' }, h('b', null, T.name(i)), ' · ',
          h('span', { class: 'dimtx' }, `Deadwood ${r.counts[i]}` + (i === d && r.laid.length ? `, After Laying Off ${plural(r.laid.length, 'Card')}` : ''))),
        ginGroups(r.melds[i], r.deadwood[i], i === k ? r.laid : null)));
      let table;
      if (done) {
        const f = g.final, cols = [0, 1];
        const line = (label, vals, cls) => h('tr', { class: cls || '' }, h('td', null, label), cols.map((i) => h('td', { class: 'num' }, vals[i])));
        table = h('table', { class: 'scores gfinal' },
          h('tr', null, h('td', null, ''), cols.map((i) => h('td', { class: 'num' + (won.includes(i) ? ' gold' : '') }, h('b', null, T.name(i))))),
          line('Points', f.points),
          line('Game Bonus', f.game),
          line('25 a Hand Won', f.box),
          f.shutout ? line('Shutout', cols.map((i) => (i === (f.reached != null ? f.reached : won[0]) ? '× 2' : ''))) : null,
          line(h('b', null, 'Total'), f.totals.map((x) => h('b', null, x))));
      } else {
        const ranked = placed(T, [0, 1].map((i) => ({ i, n: g.scores[i] })));
        table = h('table', { class: 'scores rscores' }, ranked.map(({ i }, k) => h('tr', { class: r.winner === i ? 'win' : '' },
          moveEl(ranked, ranked[k]),
          h('td', null, T.name(i)), h('td', { class: 'num dimtx' }, r.gained[i] ? '+' + r.gained[i] : ''), h('td', { class: 'num nobr' }, pts(g.scores[i])))));
      }
      out.panel = h('div', { class: 'panel gpanel' },
        h('h2', null, done ? 'Game Over' : `Hand ${g.handNo}`),
        h('p', { class: r.kind === 'gin' || r.kind === 'bigGin' || r.undercut ? 'gold' : '' }, head),
        h('p', null, score),
        rows,
        done ? h('p', { class: 'gold' }, ginResult(g, won, says, T.name)) : null,
        table);
      out.prompt = done ? 'Game Over' : r.kind === 'draw' ? 'Drawn Hand' : 'Hand Finished';
      let tell = null;
      if (done && seated) {
        const mine = g.final.totals[me], theirs = g.final.totals[1 - me];
        tell = won.length > 1 ? `I drew at Gin Rummy, ${mine} each.` : won.includes(me) ? `I won at Gin Rummy, ${mine} to ${theirs}${g.final.shutout ? ', a shutout' : ''}.` : `I lost at Gin Rummy, ${theirs} to ${mine}.`;
      } else if (seated && k === me && (r.kind === 'gin' || r.kind === 'bigGin')) tell = r.kind === 'bigGin' ? 'I went big gin at Gin Rummy.' : 'I went gin at Gin Rummy.';
      out.controls = endControls(T, r.kind === 'draw' ? 'Deal Again' : 'Deal Next Hand', tell);
    }
    if (seated) out.hold = 'row'; // (as the other rummy games)
    return out;
  }

  // Gin Rummy's result, as Pagat scores it: the higher total after the bonuses wins, by the difference,
  // even over the player who reached the target, whose game bonus the box bonuses can outweigh.
  function ginResult(g, won, says, name) {
    const f = g.final, t = f.totals;
    if (won.length > 1) return `A Drawn Game, ${t[0]} Each`;
    const w = won[0], by = `${says(w, 'Win', 'Wins')} by ${Math.abs(t[0] - t[1])}, ${t[w]} to ${t[1 - w]}` + (f.shutout ? ': A Shutout' : '');
    return f.reached != null && f.reached !== w ? `${name(f.reached)} Reached ${g.opts.target} First, but ${by}` : by;
  }

  function plateEl(T, seat, info) {
    const p = T.pos(seat), s = T.v.seats[seat], until = T.until(seat);
    // A seat the computer is playing for someone, or one the game is waiting on, says so in words.
    const tag = s.status === 'away' ? 'Waiting for' : s.status === 'covered' || s.took ? 'Computer for' : null;
    return h('div', { class: 'plate ' + (info.cls || '') + (tag ? (s.status === 'away' ? ' away' : ' covered') : '') + (p.top != null || p.bottom != null ? ' hung' : '') + (info.tagRoom ? ' tagroom' : ''), style: p.bottom != null ? { left: p.x + '%', bottom: p.bottom + 'px' } : { left: p.x + '%', top: p.top != null ? p.top + 'px' : p.y + '%' } },
      h('div', { class: 'pbox' },
        tag ? h('div', { class: 'ptag' }, tag) : null,
        h('div', { class: 'pname' }, s.name, !tag && !s.connected ? h('span', { class: 'off', title: 'Connection Lost' }, ' ⌁') : null),
        h('div', { class: 'psub' }, h('span', { class: 'pst' }, info.sub, info.subMore || null), until ? [' ', clockEl(until)] : null),
        // (`lead`: a tag for the corner on the left, Poker's All-In on a phone; the rest are on the right,
        // and drawn after it, so Dealer lies over the end of it where the two meet on a narrow seat.)
        [true, false].map((lead) => { const list = (info.badges || []).filter((b) => !!b.lead === lead); return list.length ? h('div', { class: 'badges' + (lead ? ' lead' : '') }, list.map((b) => h('span', { class: 'badge ' + (b.cls || ''), title: b.title }, b.t))) : null; })),
      info.extra);
  }

  // What the bar says beside the game's name. On a wider screen each fact stands by itself in a row;
  // on a phone they stand one above another, and more than two are shared between two lines, as
  // evenly as their lengths allow (52 Pickup's "Daily Scatter" over "52 Left · 12.3 Seconds").
  function infoLines(facts) {
    if (!sizes.narrow || sizes.side || facts.length <= 2) return facts.map((x) => [x]); // (sideways, the bar is as wide as the screen)
    const len = (list) => list.reduce((sum, x) => sum + (x.nodeType ? x.textContent : String(x)).length + 3, -3);
    let cut = 1;
    for (let k = 2; k < facts.length; k++) if (Math.max(len(facts.slice(0, k)), len(facts.slice(k))) < Math.max(len(facts.slice(0, cut)), len(facts.slice(cut)))) cut = k;
    return [facts.slice(0, cut), facts.slice(cut)];
  }

  function drawerEl(T) {
    const { g, v, ctx } = T;
    const tricks = g.trickList || (g.lastTrick ? [g.lastTrick] : []), phone = sizes.narrow, how = ctx.howTo && ctx.howTo(v);
    const LOG_SHORT = 12, lines = g.log.slice().reverse(), all = !phone || ctx.ui.logAll || lines.length <= LOG_SHORT + 3;
    // A heading that folds what is under it away: the whole line is the button.
    const fold = (title, open, toggle) => h('h3', null, h('button', { class: 'fold', type: 'button', 'aria-expanded': String(open), onclick: () => { toggle(); ctx.rerender(); } }, title, h('span', { class: 'chev', 'aria-hidden': 'true' }, open ? '▴' : '▾')));
    // Every part of the menu folds away under its heading, on every screen (asked for by a player,
    // 11 December 2026, first for the Game Log, called Log then, and How to Play, and then for the
    // rest: "Rules and Your Settings aren't collapsible properly yet". How to Play already did on
    // a phone, and nothing else anywhere). Each is open until it is shut, but for How to Play on a
    // phone, where it is long. `body` is made only when it is to be seen.
    const folds = ctx.ui.folds || (ctx.ui.folds = {});
    const part = (key, title, body, shut) => {
      const open = folds[key] == null ? !shut : !!folds[key];
      return h('section', null, fold(title, open, () => { folds[key] = !open; }), open ? body() : null);
    };
    const logEl = () => part('log', 'Game Log', () => [
      lines.length ? h('ol', { class: 'log' }, (all ? lines : lines.slice(0, LOG_SHORT)).map((line) => h('li', null, rich(logLine(T, line))))) : h('p', { class: 'dimtx' }, 'Nothing Yet'),
      all ? null : button(`Show All ${lines.length} Lines`, () => { ctx.ui.logAll = true; ctx.rerender(); }, 'small')]);
    return h('aside', { class: 'drawer' + (ctx.ui.drawer ? ' open' : ''), 'aria-label': 'Menu' },
      h('div', { class: 'dhead' }, h('h2', null, 'Menu'), h('button', { class: 'icon', type: 'button', 'aria-label': 'Close', onclick: () => { ctx.ui.drawer = false; ctx.rerender(); } }, '×')),
      // The smallest phones, at a poker table: Share is here and not in the bar, which has the poker
      // hands button to fit beside a long name ("Seven-Card Stud") and the stakes (see the style sheet).
      ctx.shareHere ? h('div', { class: 'dshare' }, h('button', { class: 'btn small', type: 'button', onclick: ctx.shareHere }, shareIcon(), ' Share')) : null,
      // Every trick of this hand, the latest first: two of them, and the rest a press away (asked for by the
      // owner, 12 December 2026; it was the last trick alone). Each says which it was and who took it.
      tricks.length ? part('trick', 'Tricks Played', () => {
        const SHORT = 2, all = ctx.ui.tricksAll || tricks.length <= SHORT + 1;
        const list = tricks.map((t, k) => ({ t, no: k + 1 })).reverse();
        return [
          (all ? list : list.slice(0, SHORT)).map(({ t, no }) => h('div', { class: 'ptrick' },
            h('p', { class: 'ptno' }, `Trick ${no}`, h('span', { class: 'dimtx' }, ` \u00b7 ${T.name(t.winner)} Took It`)),
            h('div', { class: 'lasttrick' }, t.cards.map((c) => h('div', { class: c.seat === t.winner ? 'lt win' : 'lt' }, cardEl(c.card, 'mini'), h('span', null, T.name(c.seat))))))),
          all ? (ctx.ui.tricksAll && tricks.length > SHORT + 1 ? button('Show Fewer', () => { ctx.ui.tricksAll = false; ctx.rerender(); }, 'small') : null)
            : button(`Show All ${tricks.length} Tricks`, () => { ctx.ui.tricksAll = true; ctx.rerender(); }, 'small')];
      }) : null,
      // Bridge: the bidding of this deal as a table, a column for each player and a row for each round,
      // as it stood on the felt while it was made (asked for by the owner, 12 December 2026: the felt
      // shows only the contract once play begins). Each call is in the log as well.
      g.game === 'bridge' && g.auction && g.auction.length ? part('bidding', 'Bidding', () => h('div', { class: 'dauction' }, auctionEl(T))) : null,
      // On a phone the log comes first (what just happened is what the drawer is opened for most),
      // its latest lines showing and the rest a tap away; on a wider screen it runs to the foot as before.
      phone ? logEl() : null,
      bridgeSheetShown(g) ? part('sheet', 'Score Sheet', () => bridgeSheet(T))
        : v.rounds && v.rounds.length ? part('sheet', `${roundWord(g.game)} by ${roundWord(g.game)}`, () => sheetEl(g.game, v.rounds, v.seats.map((seat, i) => ({ i, name: T.name(i) })))) : null,
      !how ? null : part('how', 'How to Play', () => how.map((line) => h('p', { class: 'howto' }, rich(line))), phone),
      part('rules', 'Rules', () => h('dl', { class: 'rules' }, ctx.rules(v).map(([k, val]) => [h('dt', null, k), h('dd', null, rich(val))]))),
      ctx.prefs ? part('prefs', 'Your Settings', () =>
        [['Cards in Your Hand', 'highFirst', [[false, 'Low to High'], [true, 'High to Low']]], ['Sound', 'sound', [[true, 'On'], [false, 'Off']]],
          // (Patience: its keys, each a single letter or Space, can be turned off, for whoever speaks to their computer or presses keys by accident.)
          patAsked ? ['Shortcut Keys (Z, D, H, Space)', 'keys', [[true, 'On'], [false, 'Off']]] : null].filter(Boolean).map(([label, key, choices]) =>
          h('div', { class: 'pref' }, h('span', null, label),
            h('div', { class: 'seg', role: 'group', 'aria-label': label }, choices.map(([val, text]) =>
              h('button', { type: 'button', class: (key === 'highFirst' ? !!ctx.prefs[key] : ctx.prefs[key] !== false) === val ? 'on' : '', 'aria-pressed': String((key === 'highFirst' ? !!ctx.prefs[key] : ctx.prefs[key] !== false) === val), onclick: () => ctx.setPref(key, val) }, text)))))) : null,
      phone ? null : logEl());
  }

  // The table, laid out for the screen it is on: as ever, sideways, or under a card that asks for
  // the phone to be turned (see tableShape). A sideways table is drawn from sizes of its own.
  function renderTable(v, ctx) {
    const shape = tableShape(v.game.game, v.seats.length, v.game.opts);
    sideSizes(shape === 'side');
    try { return drawTable(v, ctx, shape); } finally { sideSizes(false); }
  }

  function drawTable(v, ctx, shape) {
    const g = v.game, n = v.seats.length, side = shape === 'side';
    const seated = v.you >= 0, me = seated ? v.you : 0;
    const prev = ctx.seen || new Set(), keys = new Set(), says = [];
    PREFS = ctx.prefs || {};
    patAsked = false;
    tabOrder();
    const T = {
      v, g, n, me, seated, ctx,
      // Something to be heard that neither the log nor a trick tells of: a call in the bidding, the
      // flop, the card just drawn. Said once, by the page's live region (announce in js/app.js), when
      // it first shows; key: where the same words may come twice ("Ada Passes"), what tells them
      // apart; sit: heard on sitting down as well, as cards lying on the table are.
      say: (text, key, sit) => { says.push(h('span', { hidden: true, 'data-say': text, 'data-say-key': key, 'data-say-sit': sit ? '' : null })); },
      name: (i) => (i === v.you ? 'You' : v.seats[i].name),
      pos: (seat) => {
        const r = (seat - me + n) % n;
        const p = seatPos(r, n, ['poker', 'stud', 'tripoley', 'rummy', 'kalooki', 'contract', 'rummy500', 'gin', 'blackjack'].includes(g.game)); // these keep the middle clear on a phone
        if (g.game === 'blackjack' && r) return bjSeat(p);
        return g.game === 'shed' && r ? shedSeats(n, g.opts && g.opts.dealt === 4 ? 4 : 3)[r] : p;
      },
      until: (seat) => (v.clock && v.clock[seat] != null ? v.at + v.clock[seat] : null), // when that seat's turn clock runs out
      isNew: (key) => { keys.add(key); return !prev.has(key); },
    };
    if (ctx.ui.sel.length && !(g.hand || []).concat(g.dummyHand || [], (g.game === 'shed' && seated && g.up[me]) || []).some((c) => ctx.ui.sel.includes(c))) ctx.ui.sel = [];
    const out = GAME_UI[g.game](T);
    if (g.game !== 'pickup') countDown(T, out); // (52 Pickup draws its own, between the throw and the scramble)
    ctx.seen = keys;
    // The score sheet joins the result of a hand, or of the game, once there are two hands to compare.
    // Contract Bridge has a sheet of its own, from the first deal.
    if (out.panel && ((v.rounds && v.rounds.length >= 2) || bridgeSheetShown(g)) && (g.phase === 'handOver' || g.phase === 'gameOver')) out.panel.append(tableSheet(T));
    // Touch screens: a lifted card gets an explicit Play button.
    const lifted = ctx.ui.sel[0];
    if (out.play && isTouch()) {
      const ready = lifted && out.play.legal.includes(lifted);
      // Always present on your turn (disabled until a card is lifted) so the layout does not jump.
      // (A claim offered on this lead keeps its button, beside this one.)
      const also = out.controls || [];
      out.controls = [button(ready ? (out.play.label ? out.play.label(ctx.ui.sel) : ['Play the ', cardText(lifted)]) : also.length ? 'Tap a Card' : 'Tap a Card to Choose It',
        () => { const sel = ctx.ui.sel; ctx.ui.sel = []; out.play.go(lifted, sel); }, 'primary playbtn' + (also.length ? ' beside' : ''), !ready)].concat(also);
    } else if (out.waitPlay && isTouch() && !out.controls) {
      // The rest of the trick: the button keeps its room, so the table does not jump twice a trick,
      // but is not drawn: the line above it says who is to play, and need not be said twice.
      out.controls = [h('button', { class: 'btn primary playbtn hold', type: 'button', disabled: true, 'aria-hidden': 'true' }, '\u00a0')];
    }

    const playing = g.phase !== 'handOver' && g.phase !== 'gameOver';
    const myStatus = seated ? v.seats[me].status : 'here';
    if (myStatus !== 'here') {
      // The clock ran out on us. Nothing is played from here until we say we are back.
      out.play = null;
      out.prompt = myStatus === 'covered' ? 'The Computer Is Playing for You' : 'You Ran Out of Time: The Game Is Waiting for You';
      out.controls = [button("I’m Back", () => ctx.send({ type: 'back' }), 'primary')];
      if (out.hand) out.hand.classList.add('inert');
    }
    // With replacement off the game waits for a player who has gone; the host can end the wait.
    if (v.host && playing) {
      v.seats.forEach((s, i) => {
        if (s.status === 'away' && i !== v.you) out.controls = (out.controls || []).concat(button(`Let the Computer Play for ${s.name}`, () => ctx.send({ type: 'remove', seat: i })));
      });
    }
    const myClock = seated && T.until(me) && myStatus === 'here' ? clockEl(T.until(me), 'mine turnclock') : null;
    const nextClock = v.nextIn != null && g.phase === 'handOver' ? [` · Next ${ROUND_WORD[g.game] === 'Deal' ? 'Deal' : 'Hand'} in `, clockEl(v.at + v.nextIn, 'mine')] : null;

    // A phone on its side, at a board that fills the felt (Solitaire, FreeCell, Spider): the buttons
    // go in the bar while the game is played and the dock is one line, so the cards have the height
    // that two rows of chrome would take (patienceSizes counts on it).
    const low = !!out.low && sizes.low && playing && myStatus === 'here' && !!out.controls;
    // (And once the game is over, Pyramid and TriPeaks, the buttons to play again go in the box that says
    // so, not in a dock grown taller under cards laid out for one line: the waste and the stock were
    // cut off at the foot of the felt behind them.)
    const lowEnd = !!out.low && sizes.low && !playing && myStatus === 'here' && !!out.controls && !!out.panel;
    if (lowEnd) { out.panel.append(h('div', { class: 'controls inpanel' }, out.controls)); out.controls = null; }
    // Poker: the buttons come and go with every turn, and are tall (a slider and three rows on a
    // phone). The room they need is kept all through a hand, so the seats stay where they are when
    // the buttons open: while waiting it is bare felt in front of the player (a clear border at the
    // felt's foot, which the seats are placed above), and the buttons then stand in the same room.
    // As tall as the buttons have been at this table so far (see keepSeatsIn), from a first reckoning.
    // (Sideways, the buttons are in the column beside the felt and take nothing from it as they come
    // and go: no room is kept. The felt is still marked, with nothing kept at its foot, so that its
    // seats are stood clear of one another as they are on a phone: see keepSeatsIn.)
    let hold = 0;
    const apart = side && g.phase !== 'gameOver' && ((!!out.hold && seated) || g.game === 'poker' || g.game === 'stud'); // (Poker: for a player who is out, or watching, as well)
    if (side) held = { key: '', h: 0 };
    else if (out.hold && seated && playing) {
      const key = g.game + out.hold + (isTouch() ? 't' : '') + sizes.w, big = isTouch() ? 44 : 42, small = isTouch() ? 44 : 34;
      if (held.key !== key) held = { key, h: out.hold === 'raise' ? 8 + 34 + 6 + small + 6 + small + 8 + big : 8 + big, tallest: out.tallest || null };
      hold = held.h;
    }
    // The hand's end: the dock is shorter then (one button, and often no hand of cards), and the felt
    // would grow and every seat move, to move back at the deal. The dock and the room kept, as tall
    // together as they were when the hand's last card was played, are kept so until the deal: the
    // difference is bare felt at the felt's foot, set once the page is drawn (see keepSeatsIn).
    const footKey = seated && myStatus === 'here' && !side ? g.game + (isTouch() ? 't' : '') + sizes.w + 'x' + window.innerHeight : null;
    const felt = h('div', { class: 'felt' + ((hold && !out.controls) || apart ? ' holding' : ''), style: hold && !out.controls ? { borderBottomWidth: hold + 'px' } : null,
      'data-foot': footKey && playing ? footKey : null, 'data-after': footKey && g.phase === 'handOver' ? footKey : null }, h('div', { class: 'ring' }));
    for (let i = 0; i < n; i++) if (!(seated && i === me) && !out.plates[i].hidden) felt.append(plateEl(T, i, out.plates[i]));
    felt.append(...out.felt.filter(Boolean));
    if (out.panel) felt.append(out.panel);
    felt.append(...says);

    const mine = seated ? out.plates[me] : null;
    const myTurn = seated && (out.asked || (g.actor != null ? g.actor === me : g.turn === me)) && !['handOver', 'gameOver'].includes(g.phase);
    turnBegins(v, g, myTurn, out.turnSays);
    const tin = turnAge();
    const dock = h('div', { class: 'dock' + (myTurn ? ' turn' : '') + (tin < 1100 ? ' turnin' : ''), style: tin < 1100 ? { '--tin': -Math.round(tin) + 'ms' } : null },
      out.steps || null,
      h('div', { class: 'dockbar' },
        seated ? h('div', { class: 'meplate ' + (mine.cls || '') },
          h('b', null, v.seats[me].name), ' ',
          h('span', { class: 'psub' }, out.mine || [mine.sub, mine.subMore || null]),
          (mine.badges || []).map((b) => h('span', { class: 'badge ' + (b.cls || ''), title: b.title }, b.t))) : h('div', { class: 'meplate' }, 'Watching'),
        h('div', { class: 'prompt' }, out.prompt, myClock, nextClock)),
      out.controls && !low ? h('div', { class: 'controls' + (hold ? ' held' : ''), style: hold ? { minHeight: hold + 'px' } : null }, out.controls) : null,
      out.hand);

    // (A long name, 'Hearts, British (Black Maria)': on the smallest phones Share goes into the drawer to make room for it, as at a poker table.)
    const longName = String(ctx.title(v)).length > 18;
    // Sideways: the cards' sizes, the column's width and the felt's, for the style sheet (.side).
    const px = (x) => Math.round(x) + 'px';
    const vars = side ? { '--cw': px(sizes.cw), '--tw': px(sizes.cw * 0.86), '--mw': px(Math.max(28, sizes.cw * 0.52)), '--dockw': px(sizes.hw), '--fw': px(sizes.w), '--fh': px(sizes.fh) } : null;
    // A table with no layout for a screen this short: a card over it says so, and nothing under it
    // can be pressed or reached by the keys. The bar stays: Leave Table, Share and the menu.
    const touch = isTouch();
    const turn = shape !== 'turn' ? null : h('div', { class: 'turnover', role: 'status' }, h('div', { class: 'turncard' },
      h('h2', null, touch ? 'Turn Your Phone Upright' : 'Make This Window Taller'),
      h('p', null, touch ? 'This table does not fit on a screen this short.' : 'This table does not fit in a window this short.')));
    return h('div', { class: 'screen table game-' + g.game + (out.counting ? ' counting' : '') + (low ? ' lowtable' : '') + (longName ? ' longname' : '') + (side ? ' side' : '') + (turn ? ' turned' : ''), style: vars },
      h('header', { class: 'bar' },
        backButton('Leave Table', ctx.leave),
        h('h1', { class: 'title' }, ctx.title(v)),
        h('div', { class: 'info' }, infoLines(out.info.filter(Boolean)).map((line) => h('span', null, line.map((x, i) => [i ? ' · ' : null, x])))),
        low ? h('div', { class: 'barctl' }, out.controls) : null,
        ctx.shareHere ? h('button', { class: 'icon sharebtn', type: 'button', 'aria-label': 'Share', title: 'Share', onclick: ctx.shareHere }, shareIcon()) : null,
        out.ranks || null,
        h('button', { class: 'icon', type: 'button', 'aria-label': 'Menu', 'aria-expanded': String(!!ctx.ui.drawer), onclick: () => { ctx.ui.drawer = !ctx.ui.drawer; ctx.rerender(); } }, '☰')),
      felt, dock, turn, drawerEl(T), out.modal || null);
  }

  // Once the table is drawn: a seat that pokes out of the felt (a tall one placed by its middle near
  // an edge, as Hold'em's top seats on a phone with the buttons showing) is moved back in, with room
  // above it for a Dealer tag. Measured, so it holds for every game and every size of screen.
  let held = { key: '', h: 0 }; // the room kept for Poker's buttons: which table and size of screen, and how tall
  let foot = { key: '', h: 0 }; // the dock and that room together, while a hand is played: kept so at the hand's end
  let dumShift = 0; // (see keepSeatsIn: how far Bridge's trick is moved this deal, clear of dummy)
  function keepSeatsIn() {
    const felt = document.querySelector('.felt');
    if (!felt) return;
    const dock = document.querySelector('.screen.table > .dock');
    // Buttons taller than the room kept for them (a hint over them, a row that wrapped): as much is kept from now on.
    const ctl = document.querySelector('.dock > .controls.held');
    // (The tallest a game says its buttons will be, measured in the dock, unseen, the first time: so
    // the room is as tall from the first hand, and the seats do not move when those buttons come.)
    if (held.tallest && dock && (ctl || felt.classList.contains('holding'))) {
      const made = held.tallest();
      for (const set of made.sets || [made]) {
        const probe = h('div', { class: 'controls held', style: { position: 'absolute', left: '0', right: '0', top: '0', visibility: 'hidden' } }, set);
        dock.prepend(probe); // (not last in the dock, where the foot of the page is added to it)
        held.h = Math.max(held.h, probe.offsetHeight);
        probe.remove();
      }
      held.tallest = null;
      if (ctl) ctl.style.minHeight = held.h + 'px'; else felt.style.borderBottomWidth = held.h + 'px';
    }
    if (ctl && ctl.offsetHeight > held.h) held.h = ctl.offsetHeight;
    // The hand's end (see renderTable): bare felt at the felt's foot for what the dock has lost, so
    // the seats stay where they were. A sheet of scores too tall for the felt that leaves has the
    // room it needs back.
    if (dock && felt.dataset.foot) foot = { key: felt.dataset.foot, h: dock.offsetHeight + (felt.classList.contains('holding') ? parseFloat(felt.style.borderBottomWidth) || 0 : 0) };
    else if (dock && felt.dataset.after && felt.dataset.after === foot.key && foot.h > dock.offsetHeight && !felt.dataset.gave) {
      let room = foot.h - dock.offsetHeight;
      felt.classList.add('holding');
      felt.style.borderBottomWidth = room + 'px';
      const panel = felt.querySelector(':scope > .panel'), short = panel ? panel.scrollHeight - panel.clientHeight : 0;
      if (short > 0) { room = Math.max(0, room - Math.ceil(short / 0.94) - 2); felt.style.borderBottomWidth = room + 'px'; }
    }
    // (The felt inside its border: the room kept at its foot for Poker's buttons is no place for a seat.)
    const fb = felt.getBoundingClientRect(), f = { left: fb.left, right: fb.right, top: fb.top, bottom: fb.top + felt.clientHeight, height: felt.clientHeight };
    const plates = felt.querySelectorAll(':scope > .plate');
    if (!plates.length || !f.height) return;
    // Tripoley's board on a wider screen, placed again for the felt as drawn (see tripoleyWide).
    const board = felt.querySelector(':scope > .tboard[data-wide]');
    if (board) {
      const o = JSON.parse(board.dataset.wide), fw = felt.clientWidth, fh = felt.clientHeight;
      const W = tripoleyWide(fw, fh, o.pts.map((p) => ({ x: Math.round((p.x / 100) * fw), y: Math.round((p.y / 100) * fh) })), o.corners, o.cap, o.foot);
      if (W) {
        Object.assign(board.style, { top: W.top + 'px', width: W.size + 'px', height: W.size + 'px', fontSize: Math.max(10.5, W.size / 20).toFixed(1) + 'px' });
        const run = felt.querySelector(':scope > .trun');
        if (run) run.style.top = W.run + 'px';
      }
    }
    const rects = Array.from(plates, (p) => p.getBoundingClientRect()); // all read, then all written: one layout
    // (Poker's tags come and go through a hand, the blinds' after the flop: their room is always kept.)
    // (`snug`: a hand's end with cards shown all round a crowded table, where no more tags will come:
    // room is kept only for the tags that are there. See below.)
    const tagged = (p) => !!p.querySelector('.badges') || (p.classList.contains('tagroom') && !felt.classList.contains('snug')), moved = [];
    plates.forEach((p, i) => {
      const r = rects[i], top = tagged(p) ? 18 : 6;
      const dy = r.top < f.top + top ? f.top + top - r.top : r.bottom > f.bottom - 4 ? Math.max(f.top + top - r.top, f.bottom - 4 - r.bottom) : 0;
      const dx = r.left < f.left + 4 ? f.left + 4 - r.left : r.right > f.right - 4 ? f.right - 4 - r.right : 0;
      moved[i] = { dx, dy };
      rects[i] = { left: r.left + dx, right: r.right + dx, top: r.top + dy, bottom: r.bottom + dy };
    });
    // Poker on a phone, with the room for its buttons kept at the foot of the felt: seats one above
    // another at each side (two, or with seven or eight at the table three), on a felt too short
    // for them, one seat's name under another's cards. Each side's seats are stood clear of one
    // another: pushed down from the top, each below the one above, then back up from the foot of
    // the felt, each above the one below. If the topmost is then off the felt they do not fit: the
    // backs of every seat's cards are tucked under its name (.tight in the style sheet), then all
    // but their foot (.packed), each seat being shorter each time, and they are placed again.
    // Cards turned up are never tucked, by either.
    // (Only pairs were moved apart, the lower one down and the upper one up: of three, with seven
    // or eight players, one was left lying wholly under another, at any size of phone.)
    if (ctl || felt.classList.contains('holding')) {
      const shift = (i, d) => { moved[i].dy += d; rects[i] = { left: rects[i].left, right: rects[i].right, top: rects[i].top + d, bottom: rects[i].bottom + d }; };
      const order = rects.map((r, i) => i).sort((a, b) => rects[a].top - rects[b].top);
      const beside = (i, j) => rects[i].right <= rects[j].left || rects[j].right <= rects[i].left;
      const above = (j) => (tagged(plates[j]) ? 18 : 4); // (a tag stands above its seat)
      for (let b = 1; b < order.length; b++) {
        const j = order[b];
        let top = rects[j].top;
        for (let a = 0; a < b; a++) if (!beside(order[a], j)) top = Math.max(top, rects[order[a]].bottom + above(j));
        if (top > rects[j].top) shift(j, top - rects[j].top);
      }
      const fit = (foot) => {
        let off = 0; // how far the seat worst off is above the top of the felt
        for (let a = order.length - 1; a >= 0; a--) {
          const i = order[a];
          let bottom = Math.min(rects[i].bottom, foot - 4);
          for (let b = a + 1; b < order.length; b++) if (!beside(i, order[b])) bottom = Math.min(bottom, rects[order[b]].top - above(order[b]));
          if (bottom < rects[i].bottom) shift(i, bottom - rects[i].bottom);
          off = Math.max(off, f.top + (tagged(plates[i]) ? 18 : 6) - rects[i].top);
        }
        return off;
      };
      const short = fit(f.bottom), clash = short > 1;
      // The hand over, and cards turned up at a seat: whole cards, which nothing tucks away (their
      // ranks are in the corner a tuck would cover). The bare felt kept at the foot for the buttons,
      // which are not there at a hand's end, is given up first, as much of it as the seats need (a
      // seat moves about three quarters as far as the felt grows), and the seats are placed again,
      // spread down the felt. Only when it has all gone are the backs at the other seats tucked.
      // (It was the other way about: backs and faces were tucked alike, and then the room given
      // up. A showdown of eight on a phone had every rank under a name, over 120px of bare felt.)
      const kept = felt.dataset.after && felt.classList.contains('holding') ? parseFloat(felt.style.borderBottomWidth) || 0 : 0;
      const give = () => {
        felt.style.borderBottomWidth = Math.max(0, kept - Math.ceil(short / 0.7) - 4) + 'px';
        felt.dataset.gave = '1';
        return keepSeatsIn();
      };
      if (clash && kept > 0 && felt.querySelector(':scope > .plate .holes .card:not(.back)')) return give();
      // (At a hand's end one thing more, with the cards shown at three seats down a side, each with
      // its hand named under it in two or three lines: the room kept over every seat for a tag is
      // kept only where there is one, as Dealer; the blinds' tags do not come back before the deal.
      // And .packed lays a hand's name over the foot of the cards it names, clear of their ranks.)
      const tighter = clash && ['tight', 'packed'].concat(felt.dataset.after ? ['snug'] : []).find((c) => !felt.classList.contains(c));
      if (tighter) { felt.classList.add(tighter); return keepSeatsIn(); }
      // (A hand that ends with no cards shown: the seats stay as they were, tucked as in play, and
      // the room is given up only if they still do not fit.)
      if (clash && kept > 0) return give();
      // Still too many for the felt, as tight as seats go (eight players on the smallest phone):
      // nothing is left off the felt. The seats of a side that runs off the top are spread evenly
      // down it, from the top of the felt to where the lowest stands, each a little over the next.
      if (clash) {
        felt.classList.add('lapped'); // (a bet is then its number alone, with no word beside it to lie over the next seat's tag)
        const done = new Set();
        for (const first of order) {
          if (done.has(first)) continue;
          const col = order.filter((i) => i === first || (!done.has(i) && !beside(first, i)));
          col.forEach((i) => done.add(i));
          const top = f.top + (tagged(plates[col[0]]) ? 18 : 6), last = rects[col[col.length - 1]].top;
          if (col.length < 2 || rects[col[0]].top >= top - 1) continue;
          col.forEach((i, k) => shift(i, top + (k * (last - top)) / (col.length - 1) - rects[i].top));
          // (A seat lapped by the one below it: the line under its cards, Seven-Card Stud's "Showing a
          // Pair of Eights", stood out either side of the lower seat's name and lay over its chips. It
          // is not shown while it is under another seat, in play.)
          // (And its bet, and its word for what it did, which lay under the lower seat's name, half hidden for as
          // long as the bet stood, bug 45: they stand beside its cards instead, on the side towards the middle.)
          // (Clear of the seat's own edge, which is wider than its cards, as the seat below is: --bx.)
          col.forEach((i, k) => {
            if (k === col.length - 1) return;
            const right = (rects[i].left + rects[i].right) / 2 < (f.left + f.right) / 2, c = plates[i].querySelector(':scope .betover');
            plates[i].classList.add(right ? 'betr' : 'betl');
            if (c) { const cr = c.getBoundingClientRect(); plates[i].style.setProperty('--bx', Math.round(Math.max(0, right ? rects[i].right - cr.right : cr.left - rects[i].left) + 3) + 'px'); }
          });
          col.forEach((i, k) => {
            const made = !felt.dataset.after && k < col.length - 1 && plates[i].querySelector(':scope .made'); // (in play: a hand's end names every hand, below)
            if (!made) return;
            const m = made.getBoundingClientRect();
            if (m.bottom + moved[i].dy > rects[col[k + 1]].top + 2) made.classList.add('lapped');
          });
        }
      }
    }
    plates.forEach((p, i) => { const { dx, dy } = moved[i]; if (dx || dy) p.style.translate = `${Math.round(dx)}px ${Math.round(dy)}px`; });
    // The Bridge bidding history keeps clear of a seat above it, as far as the felt allows (a short
    // table on a small phone, where the seat at the top reaches down to it).
    // So does Poker's pot and board on a phone, under the seat at the top in the middle that an
    // even number of players has: the pot was written under that seat's name.
    // (And Tripoley's round board on the smallest phone, drawn at its smallest in the middle of the felt where
    // the phone's own layout finds no bigger one: the seat at the top lay over its 10♥ stake and the Kitty.)
    for (const box of felt.querySelectorAll(':scope > .auction, :scope > .board, :scope > .tboard:not([style*="top"])')) {
      const b = box.getBoundingClientRect(), mid = (b.top + b.bottom) / 2;
      const over = Math.max(0, ...rects.filter((r) => (r.top + r.bottom) / 2 < mid && r.right > b.left && r.left < b.right).map((r) => r.bottom + 4 - b.top));
      const room = Math.max(0, f.bottom - 4 - b.bottom);
      if (over) box.style.translate = `0 ${Math.round(Math.min(over, room))}px`;
    }
    // Bridge's dummy laid along the top or the foot (in suit columns on a phone): a long suit reached the
    // nearest card of the trick (bug 47). The trick moves away from dummy as far as the felt allows
    // (clear of the seat at the top when it moves up), reckoned from where dummy's own card and the
    // one opposite go, whether played yet or not, and kept for the deal: the trick does not move
    // under the cards as they come, nor as dummy's columns grow shorter.
    const dum = felt.querySelector(':scope > .dummy.rel2, :scope > .dummy.rel0'), tcs = dum ? [...felt.querySelectorAll(':scope > .tcard')] : [];
    if (!dum) dumShift = 0;
    else if (tcs.length) {
      const cw = tcs[0].offsetWidth, ch = tcs[0].offsetHeight, up = dum.classList.contains('rel2'), fw = f.right - f.left;
      // Where each seat's card of the trick goes (as trickEls has them, from the places seatPos gives four seats).
      const base = sizes.side ? 55 : 48, A = sizes.narrow ? 37 : 41, B = sizes.narrow ? 39 : 37;
      const spots = [[0, B], [-A, 0], [0, -B], [A, 0]].map(([dx, dy]) => {
        const x = f.left + fw * (50 + dx * 0.34) / 100, y = f.top + f.height * (base + dy * 0.42) / 100;
        return { left: x - cw / 2, right: x + cw / 2, top: y - ch / 2, bottom: y + ch / 2 };
      });
      const cols = [...dum.querySelectorAll(':scope > .drow, :scope > .dlabel')].map((x) => x.getBoundingClientRect());
      const pairs = spots.flatMap((sp) => cols.filter((c) => c.right > sp.left && c.left < sp.right).map((c) => [sp, c]));
      const top = Math.min(...spots.map((r) => r.top)), bot = Math.max(...spots.map((r) => r.bottom));
      let dy;
      if (up) dy = Math.min(Math.max(0, ...pairs.map(([sp, c]) => c.bottom + 4 - sp.top)), Math.max(0, f.bottom - 4 - bot));
      else {
        const roof = Math.max(f.top, ...rects.filter((r) => r.bottom < top + ch && (r.top + r.bottom) / 2 < f.top + f.height / 3 && r.right > f.left + fw * 0.3 && r.left < f.right - fw * 0.3).map((r) => r.bottom));
        dy = -Math.min(Math.max(0, ...pairs.map(([sp, c]) => sp.bottom + 4 - c.top)), Math.max(0, top - 4 - roof));
      }
      if (Math.abs(dy) > Math.abs(dumShift)) dumShift = Math.round(dy);
      if (dumShift) for (const x of tcs) x.style.translate = `0 ${dumShift}px`;
    }
    // Tripoley's poker showdown on a phone: the rows that name the hands start under the round board,
    // or as near under it as the felt has room for. (They began a little above its foot, the lowest
    // stake on it all but covered, their top corners on the cards of the seats at either side.)
    const hands = sizes.narrow ? felt.querySelector(':scope > .tshow') : null, round = hands && felt.querySelector(':scope > .tboard');
    if (round) {
      const a = hands.getBoundingClientRect(), b = round.getBoundingClientRect();
      const top = Math.min(b.bottom + 4, f.bottom - 4 - a.height);
      if (top > a.top + 0.5) hands.style.translate = `0 ${Math.round(top - a.top)}px`;
    }
    // And the Rummy family's stock and discard pile on a phone: the seat above them stands lower when
    // it has a tag over it (Dealer), and the backs of its cards then lay over the top of both piles,
    // the count of them half behind the discards. The piles and what is under them start below it, and
    // the melds, which scroll, have that much less of the felt.
    const piles = sizes.narrow ? felt.querySelector(':scope > .rmid') : null, row = piles && piles.querySelector('.rrow');
    if (row) {
      const b = row.getBoundingClientRect();
      const over = Math.max(0, ...rects.filter((r) => r.top < b.top && r.right > b.left && r.left < b.right).map((r) => r.bottom + 4 - b.top));
      if (over) {
        const top = Math.round(piles.getBoundingClientRect().top - f.top + over);
        piles.style.top = top + 'px';
        piles.style.maxHeight = Math.max(120, f.height - top - 6) + 'px';
      }
      // (Still more than the felt has room for, the smallest phone in Rummy 500, where the discards are
      // spread under the stock with a line naming them: the spread stands beside the stock, the line
      // goes, and the melds keep the top of a row, which scrolls. The log and the melds were below the
      // foot of the felt, behind the player's own bar.)
      if (piles.scrollHeight > piles.clientHeight + 2) piles.classList.add('cramped');
    }
  }

  window.CTUI = { h, rich, fmt, plural, button, cardEl, cardName, bidName, stillOnly, measure, sizes, renderTable, keepSeatsIn: () => { keepSeatsIn(); nudgePlace(); }, yourTurn, boardEl, dayTime, localDay, dailyTimes, dailyStreak, gameRecord, recordText, shareIcon, backButton, sheetEl, sheetToggle, roundWord, placed, SYM,
    amountControls, seatPos, tripoleyWide, WIDE_SEAT, WIDE_FOOT, bjWhy, shedNeed, patienceLayout, patienceCorner, tableShape, sideSizes, // (the last line for test/layout.js)
    // For tables drawn in files of their own (js/patience.js: Pyramid and TriPeaks), which add themselves to `games`.
    games: GAME_UI, kit: { lowChrome: () => (isTouch() ? 47 : 38) + LOW_DOCK, keyWords, pressable, endControls, standings, cardName, cardText, sinceEl, upText, fanfare, dailyBest, dailyBrag, dayText, ordinal, money, patienceKeys, keyTip, hintNames, patienceSaid } };
})();
