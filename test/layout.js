// The table's layout, without a browser: js/ui.js is loaded against a small stand-in for the page,
// and what it works out is checked by geometry.
//
// Tripoley's board on a wider screen (a laptop's short, wide window above all) keeps clear of every
// seat round the table, of the corner Aces and of the rummy sequence at its foot, and stays inside
// the felt; and an amount's button reads right as the slider is dragged when its label is made of
// pieces (a card among them), as a corner bet's is.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// ---------- a page, as little of one as the drawing code needs ----------

class Node_ {
  constructor() { this.childNodes = []; this.parentNode = null; }
  append(...kids) { for (const k of kids) { const n = typeof k === 'string' ? new Text_(k) : k; if (n.nodeType === 11) { for (const c of n.childNodes.slice()) this.append(c); continue; } if (n.parentNode) n.parentNode.childNodes.splice(n.parentNode.childNodes.indexOf(n), 1); n.parentNode = this; this.childNodes.push(n); } }
  replaceChildren(...kids) { for (const c of this.childNodes) c.parentNode = null; this.childNodes = []; this.append(...kids); }
  get textContent() { return this.childNodes.map((c) => c.textContent).join(''); }
  set textContent(t) { this.replaceChildren(String(t)); }
  get children() { return this.childNodes.filter((c) => c.nodeType === 1); }
  all(test, out = []) { for (const c of this.children) { if (test(c)) out.push(c); c.all(test, out); } return out; }
}
class Text_ extends Node_ { constructor(t) { super(); this.nodeType = 3; this.data = t; } get textContent() { return this.data; } }
class Frag_ extends Node_ { constructor() { super(); this.nodeType = 11; } }
class Element_ extends Node_ {
  constructor(tag) { super(); this.nodeType = 1; this.tagName = tag.toUpperCase(); this.attrs = {}; this.on = {}; this.className = ''; this.style = { setProperty(k, v) { this[k] = v; } }; this.dataset = {}; this.value = ''; this.type = ''; this.disabled = false; this.min = ''; this.max = ''; this.step = ''; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  addEventListener(type, fn) { (this.on[type] = this.on[type] || []).push(fn); }
  fire(type) { for (const fn of this.on[type] || []) fn({ target: this, type }); }
}
const document = {
  createElement: (tag) => new Element_(tag),
  createTextNode: (t) => new Text_(t),
  createDocumentFragment: () => new Frag_(),
  querySelector: () => null,
  querySelectorAll: () => [],
  documentElement: { style: { setProperty() {} } },
  addEventListener() {},
};
const window = {
  CT: { cards: require('../engine/cards.js'), bridge: {} },
  innerWidth: 1600, innerHeight: 780,
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  addEventListener() {},
};
window.window = window;
const box = { window, document, self: window, console, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame: () => 0, Node: Node_ };
vm.createContext(box);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'ui.js'), 'utf8'), box, { filename: 'js/ui.js' });
const UI = window.CTUI;
assert(UI && UI.tripoleyWide && UI.amountControls && UI.seatPos, 'js/ui.js gives its layout helpers to the tests');

// ---------- the board on a wider screen ----------

UI.sizes.narrow = false; // (seatPos reads it: the oval a wider screen seats players round)
const S = UI.WIDE_SEAT, FOOT = UI.WIDE_FOOT, GAP = 8;
// The seats a seated player sees round the felt (their own is under it, with their hand).
const seatsFor = (n, fw, fh) => Array.from({ length: n - 1 }, (_, k) => { const p = UI.seatPos(k + 1, n, true); return { x: Math.round((p.x / 100) * fw), y: Math.round((p.y / 100) * fh) }; });
const rectOf = (q) => [q.x - S.half, q.y - S.above, q.x + S.half, q.y + S.below];
const clearOf = (cx, cy, r, [a, b, c, d]) => (Math.max(a, Math.min(cx, c)) - cx) ** 2 + (Math.max(b, Math.min(cy, d)) - cy) ** 2 >= (r + GAP - 0.01) ** 2;
const apart = ([a, b, c, d], [e, f, g, k]) => c <= e || g <= a || d <= f || k <= b;

let placed = 0, tried = 0, smallest = Infinity, biggest = 0;
for (const fw of [660, 800, 1024, 1280, 1440, 1600, 1920, 2560]) {
  for (let fh = 280; fh <= 1000; fh += 30) {
    for (let n = 3; n <= 7; n++) {
      for (const corners of [false, true]) {
        for (const foot of [0, FOOT]) {
          tried++;
          const pts = seatsFor(n, fw, fh), W = UI.tripoleyWide(fw, fh, pts, corners, 380, foot);
          if (!W) continue;
          placed++;
          const what = `${fw}×${fh}, ${n} players${corners ? ', corners' : ''}${foot ? ', the rummy' : ''}`;
          const D = W.size, r = D / 2, cx = fw / 2, cy = W.top + r;
          smallest = Math.min(smallest, D); biggest = Math.max(biggest, D);
          assert(D >= 150 && D <= 380, `${what}: board ${D} between 150 and 380`);
          assert(W.top >= 0 && W.top + D <= fh, `${what}: the board inside the felt`);
          for (const q of pts) assert(clearOf(cx, cy, r, rectOf(q)), `${what}: the board clear of the seat at ${q.x},${q.y}`);
          if (corners) {
            const cs = 3.1 * Math.max(10.5, D / 20);
            for (const [u, w] of [[0.03, 0.03], [0.97, 0.03], [0.03, 0.97], [0.97, 0.97]]) {
              const l = cx - r + u * D - cs / 2, t = W.top + w * D - cs / 2, ace = [l, t, l + cs, t + cs];
              assert(t >= 0 && t + cs <= fh, `${what}: a corner Ace inside the felt`);
              for (const q of pts) { const [a, b, c, d] = rectOf(q); assert(apart(ace, [a - GAP, b - GAP, c + GAP, d + GAP]), `${what}: a corner Ace clear of a seat`); }
              if (foot) assert(t + cs <= W.run, `${what}: the rummy sequence starts below the corner Aces`);
            }
          }
          if (foot) {
            // A full run of thirteen small cards, as wide as the style sheet lets it be.
            const width = Math.min(0.78 * fw, 13 * 46), run = [cx - width / 2, W.run, cx + width / 2, W.run + FOOT];
            assert(W.run >= W.top + D && run[3] <= fh, `${what}: the rummy sequence under the board, inside the felt`);
            for (const q of pts) assert(apart(run, rectOf(q)), `${what}: the rummy sequence clear of the seat at ${q.x},${q.y}`);
          }
        }
      }
    }
  }
}
assert(placed > tried * 0.8, `a clear board found for most tables: ${placed} of ${tried}`);

// The window that showed it: a laptop, 1600 by 780, four players with Corner Aces, bidding for the
// spare hand with the slider out, so the felt is 394 high. The board used to sit at 41% of the felt
// at 150 across, under the top seat's tags and cards; now it is clear of them, and larger.
{
  const fw = 1600, fh = 394, pts = seatsFor(4, fw, fh);
  const old = { size: 150, top: 0.41 * fh - 75 };
  assert(!clearOf(fw / 2, old.top + 75, 75, rectOf(pts[1])), 'the old board ran into the seat at the top');
  const W = UI.tripoleyWide(fw, fh, pts, true, 380, 0);
  assert(W && W.size >= 200, 'a clear board, larger than before: ' + (W && W.size));
  assert(clearOf(fw / 2, W.top + W.size / 2, W.size / 2, rectOf(pts[1])));
}
// Worked out once for each size of felt.
assert.strictEqual(UI.tripoleyWide(1600, 394, seatsFor(4, 1600, 394), true, 380, 0), UI.tripoleyWide(1600, 394, seatsFor(4, 1600, 394), true, 380, 0));
console.log(`layout   ok  Tripoley's board on a wider screen: clear of the seats, the corner Aces and the rummy sequence, inside the felt (${placed} of ${tried} tables, ${smallest} to ${biggest} across)`);

// ---------- an amount's button as the slider moves ----------

{
  const T = { ctx: { ui: {}, rerender() {} } };
  const ace = UI.h('span', { class: 'sS' }, 'A♠︎');
  let went = null;
  const parts = UI.amountControls(T, { key: 'corner1S', min: 1, max: 40, start: 1, label: (x) => ['Put ', String(x), ' on the ', UI.h('span', { class: 'sS' }, 'A♠︎')], go: (x) => { went = x; } });
  const root = UI.h('div', null, parts);
  const slider = root.all((e) => e.tagName === 'INPUT')[0];
  const go = root.all((e) => e.tagName === 'BUTTON' && /^Put /.test(e.textContent))[0];
  assert(slider && go, 'a slider and a button to put the chips on');
  assert.strictEqual(go.textContent, 'Put 1 on the A♠︎');
  slider.value = '5'; slider.fire('input');
  assert.strictEqual(go.textContent, 'Put 5 on the A♠︎', 'dragged: the label is rebuilt, not run together as text');
  assert(go.all((e) => e.className === 'sS').length === 1, 'the Ace keeps its own colouring');
  slider.value = '99'; slider.fire('input');
  assert.strictEqual(go.textContent, 'Put 40 on the A♠︎', 'never more than the most');
  for (const fn of go.on.click || []) fn({});
  assert.strictEqual(went, 40);
  // A plain label still works.
  const plain = UI.h('div', null, UI.amountControls({ ctx: { ui: {}, rerender() {} } }, { key: 'bid1', min: 1, max: 9, start: 1, label: (x) => `Bid ${x}`, go() {} }));
  const s2 = plain.all((e) => e.tagName === 'INPUT')[0], b2 = plain.all((e) => e.tagName === 'BUTTON' && /^Bid /.test(e.textContent))[0];
  s2.value = '3'; s2.fire('input');
  assert.strictEqual(b2.textContent, 'Bid 3');
}
console.log('layout   ok  an amount’s button reads right as the slider moves, a card in its label included');

// ---------- Blackjack: why a hand came out as it did ----------

{
  const o = { style: 'casino' }, why = (hand, d, opts) => UI.bjWhy(hand, d, opts || o, 'Dealer');
  assert.strictEqual(why({ result: 'lose', total: 19 }, { total: 20 }), 'Dealer\u2019s 20 Beats Your 19');
  assert.strictEqual(why({ result: 'win', total: 19 }, { total: 24 }), 'Dealer Busts');
  assert.strictEqual(why({ result: 'win', total: 20 }, { total: 18 }), 'Your 20 Beats Dealer\u2019s 18');
  assert.strictEqual(why({ result: 'push', total: 19 }, { total: 19 }), 'Push on 19');
  assert.strictEqual(why({ result: 'push', total: 18 }, { total: 22 }, { free: true }), 'Dealer\u2019s 22 Pushes');
  assert.strictEqual(why({ result: 'lose', total: 18 }, { total: 18 }), 'Dealer Wins Ties on 18');
  assert.strictEqual(why({ result: 'lose', total: 20 }, { total: 21, natural: true }), 'Dealer Has Blackjack');
  assert.strictEqual(why({ result: 'bust', total: 24 }, { total: 17 }), 'Bust on 24');
  assert.strictEqual(why({ result: 'blackjack', total: 21 }, { total: 20 }, { style: 'pontoon' }), 'Pontoon');
}
console.log('layout   ok  Blackjack says why each hand won, lost or pushed');

// ---------- Shed: what the next card has to be ----------

{
  const shed = require('../engine/shed.js');
  const need = (rank, o, lower) => { const opts = shed.normalise(o); return UI.shedNeed({ rank }, shed.effects(opts), !!lower, opts); };
  assert.strictEqual(need('A', { style: 'house' }), 'Ace, or a 2, 3 or 10', 'an Ace takes the cards that go on anything, not "Ace Only"');
  assert.strictEqual(need('A', { style: 'standard' }), 'Ace, or a 2 or 10');
  assert.strictEqual(need('A', { style: 'custom', jokers: 'reverse', three: 'none', eight: 'see' }), 'Ace, or a 2, 8, 10 or Joker'); // (a see-through 8 goes on anything too)
  assert.strictEqual(need('9', { style: 'house' }), '9 or Higher');
  assert.strictEqual(need('7', { style: 'house' }, true), '7 or Lower');
  assert.strictEqual(need('7', { style: 'custom', seven: 'under' }, true), 'Lower Than 7');
  assert.strictEqual(UI.shedNeed(null, shed.effects(shed.normalise({})), false, {}), 'Anything Goes');
}
console.log('layout   ok  Shed says what the next card has to be, an Ace included');
// ---------- Solitaire, FreeCell and Spider: the steps down the columns ----------
// A card lying on another never starts above the corner of the one under it, so the rank and the
// suit of every face-up card are whole however long a column grows (the corner as the style sheet
// draws it: 4% of the card down, the rank .31 of its width, Spider's on a phone .36, in a line .95
// high). A column too long closes up by itself, the others keeping the usual step; the cards get
// smaller for one longer still, and only then does the felt scroll, which a computer's screen never
// needs for the longest column the game can make.
{
  const GAMES = [
    { name: 'Solitaire', n: 7, tall: 3.6, downs: 6, ups: 13, rest: [[0, 2], [1, 3], [2, 1], [3, 5], [4, 2], [5, 1]] },
    { name: 'FreeCell', n: 8, tall: 3.8, downs: 0, ups: 19, rest: [[0, 2], [0, 7], [0, 6], [0, 5], [0, 7], [0, 6], [0, 4]] },
    { name: 'Spider', n: 10, tall: 4.2, downs: 5, ups: 24, rest: [[5, 1], [5, 6], [4, 2], [4, 1], [3, 5], [4, 3], [4, 1], [4, 5], [4, 2]] },
  ];
  // The longest column each game can make: Solitaire's six face down under King to Ace, FreeCell's
  // seven as dealt under a run of twelve, and in Spider five face down under a whole suit.
  const LONGEST = { Solitaire: [6, 13], FreeCell: [0, 19], Spider: [5, 13] };
  const SCREENS = [[320, 568], [360, 640], [375, 812], [412, 915], [568, 320], [667, 375], [812, 375], [932, 430], [768, 1024], [1024, 768], [1280, 720], [1280, 800], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440]];
  let boards = 0, closed = 0, smaller = 0;
  for (const [w, ht] of SCREENS) {
    Object.assign(UI.sizes, { w, h: ht, narrow: w < 640, low: ht <= 500 && w > ht, foot: 0 });
    const computer = w >= 1024 && ht >= 700;
    for (const G of GAMES) {
      const big = G.n === 10 && UI.sizes.narrow;
      const open = UI.patienceLayout(G.n, false, G.tall, [[0, 1]].concat(G.rest).map(([down, up]) => ({ down, up })), big);
      assert(!open.over, `${G.name} at ${w}×${ht}: a board of short columns fits the felt`);
      for (let down = 0; down <= G.downs; down++) {
        for (let up = 1; up <= G.ups; up++) {
          const cols = [[down, up]].concat(G.rest).map(([d, u]) => ({ down: d, up: u }));
          const L = UI.patienceLayout(G.n, false, G.tall, cols, big), what = `${G.name} at ${w}×${ht}, ${down} face down and ${up} face up`;
          const corner = L.ch * 0.04 + L.cw * (big ? 0.36 : 0.31) * 0.95, usual = Math.round(L.ch * 0.3);
          boards++;
          assert.strictEqual(L.steps.length, cols.length);
          L.steps.forEach((st, i) => {
            assert(st.up >= corner, `${what}: column ${i + 1} steps ${st.up}, and the corner is ${corner.toFixed(1)} deep`);
            assert(st.up <= usual && st.down >= 3 && st.down <= Math.round(L.ch * 0.11), `${what}: column ${i + 1} no wider apart than the usual step`);
            assert.strictEqual(st.height, L.ch + cols[i].down * st.down + Math.max(0, cols[i].up - 1) * st.up);
            // A column with room keeps the usual step, whatever the one beside it has to do.
            if (i && L.ch + cols[i].down * Math.round(L.ch * 0.11) + (cols[i].up - 1) * usual <= L.room) assert(st.up === usual && st.down === Math.round(L.ch * 0.11), `${what}: column ${i + 1} has room, and keeps the usual step`);
            if (st.up < usual) closed++;
          });
          assert.strictEqual(L.over, L.steps.some((st) => st.height > L.room));
          assert(L.cw >= Math.min(open.cw, 46) && L.cw >= Math.round(open.cw * 0.56) && L.cw <= open.cw, `${what}: cards ${L.cw} across, ${open.cw} with room`);
          if (L.cw < open.cw) assert(UI.patienceLayout(G.n, false, G.tall, cols.map(() => ({ down: 0, up: 1 })), big).cw === open.cw, 'smaller cards only for a long column');
          const [ld, lu] = LONGEST[G.name];
          if (computer && down <= ld && up <= lu) assert(!L.over, `${what}: on a computer's screen the column fits without scrolling`);
          if (L.cw < open.cw) smaller++;
        }
      }
    }
  }
  // The board that showed it: a laptop at 1280 by 800, eleven face-up cards in one of Solitaire's
  // columns and two in another. Every column used to close up to 29 a card, under a corner 40 deep.
  Object.assign(UI.sizes, { w: 1280, h: 800, narrow: false, low: false, foot: 0 });
  const L = UI.patienceLayout(7, false, 3.6, [[0, 2], [1, 3], [2, 1], [3, 5], [0, 11], [1, 1], [2, 4]].map(([down, up]) => ({ down, up })));
  assert(!L.over && L.steps[4].up >= UI.patienceCorner(L.cw, L.ch) && L.steps[0].up === Math.round(L.ch * 0.3), 'eleven face up: the long column closes up no further than its corner, the short one not at all');
  // A phone on its side: the buttons are in the bar, so the cards are a size to read (they were 37 across).
  Object.assign(UI.sizes, { w: 812, h: 375, narrow: false, low: true, foot: 0 });
  const P = UI.patienceLayout(7, false, 3.6, [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1]].map(([down, up]) => ({ down, up })));
  assert(P.cw >= 50 && !P.over, 'a phone on its side: Solitaire as dealt fits, the cards 50 across or more: ' + P.cw);
  Object.assign(UI.sizes, { w: 1600, h: 780, narrow: false, low: false });
  console.log(`layout   ok  Solitaire, FreeCell and Spider: no corner cut in any column (${boards} boards on ${SCREENS.length} screens, ${closed} columns closed up, ${smaller} boards with smaller cards)`);
}

// ---------- a table of scores: the leader first, and how each place moved ----------
{
  const T = (rounds, phase) => ({ v: { rounds }, g: { phase: phase || 'handOver' } });
  const rows = (scores) => scores.map((n, i) => ({ i, n }));
  const read = (list) => list.map((r) => [r.i, r.move]);
  // Hearts, the fewest points leading: after hand 1 seat 2 led; hand 2 puts seat 0 in front.
  assert.deepStrictEqual(read(UI.placed(T([[10, 6, 0, 10], [0, 13, 13, 0]]), rows([10, 19, 13, 10]), true)), [[0, 2], [3, 2], [2, -2], [1, -2]], 'the lowest score first; level players share a place and keep seat order');
  // The most points leading: seat 1 overtakes seat 0.
  assert.deepStrictEqual(read(UI.placed(T([[5, 3, 1], [0, 4, 0]]), rows([5, 7, 1]))), [[1, 1], [0, -1], [2, 0]], 'the highest score first');
  // After the first hand there is nothing to compare: sorted, with no arrows; nor during a hand, nor with no sheet.
  assert.deepStrictEqual(read(UI.placed(T([[5, 3, 1]]), rows([5, 3, 1]))), [[0, undefined], [1, undefined], [2, undefined]], 'no arrows after the first hand');
  assert.deepStrictEqual(read(UI.placed(T([[5, 3], [0, 4]], 'play'), rows([5, 7]))), [[1, undefined], [0, undefined]], 'none during a hand');
  assert.deepStrictEqual(read(UI.placed(T(null), rows([2, 9]))), [[1, undefined], [0, undefined]], 'none without a sheet');
  console.log('layout   ok  score tables: the leader first after every hand, level players sharing a place, and each place\u2019s move from the hand before');
}
// ---------- a phone on its side, at a game played round a table ----------
{
  const real = window.matchMedia;
  const screen = (w, h, touch) => { window.innerWidth = w; window.innerHeight = h; window.matchMedia = () => ({ matches: !!touch, addEventListener() {} }); UI.measure(); };
  const TABLES = ['poker', 'stud', 'hearts', 'bridge', 'shed', 'rummy', 'kalooki', 'contract', 'rummy500', 'gin', 'blackjack', 'tripoley', 'pickup'];
  const OWN = ['solitaire', 'freecell', 'spider', 'pyramid', 'tripeaks'];
  const shape = (game, n, opts) => UI.tableShape(game, n == null ? 4 : n, opts);
  // The smallest phone laid out sideways: the felt and the column each as wide as a phone.
  screen(667, 375, true);
  for (const [game, n] of [['poker', 6], ['hearts', 4], ['rummy', 4], ['kalooki', 4], ['gin', 2], ['blackjack', 5], ['pickup', 4]]) assert.strictEqual(shape(game, n, { style: 'casino' }), 'side', game + ' is laid out sideways at 667 by 375');
  for (const game of ['stud', 'bridge', 'shed', 'contract', 'rummy500', 'tripoley']) assert.strictEqual(shape(game), 'turn', game + ' asks to be turned at 667 by 375');
  assert.strictEqual(shape('poker', 7), 'turn', 'seven at Poker ask to be turned');
  assert.strictEqual(shape('rummy', 5), 'turn', 'five at Rummy ask to be turned');
  assert.strictEqual(shape('blackjack', 3, { style: 'pontoon' }), 'turn', 'Pontoon asks to be turned');
  assert.strictEqual(shape('blackjack', 3, { style: 'casino', charlie: '2:1' }), 'turn', 'Blackjack with a Five-Card Charlie asks to be turned');
  for (const game of OWN) assert.strictEqual(shape(game, 1), null, game + ' keeps the layout of its own');
  UI.sideSizes(true);
  assert.deepStrictEqual([UI.sizes.side, UI.sizes.w, UI.sizes.hw, UI.sizes.fh, UI.sizes.cw, UI.sizes.narrow], [true, 347, 320, 328, 48, true], 'sideways at 667 by 375: a felt 347 by 328 beside a column 320 wide');
  UI.sideSizes(false);
  assert.deepStrictEqual([UI.sizes.side, UI.sizes.w, UI.sizes.h, UI.sizes.hw, UI.sizes.narrow], [false, 667, 375, 667, false], 'and the screen\u2019s own sizes put back');
  // Too small for it: every table asks to be turned.
  for (const [w, h, touch] of [[568, 320, true], [639, 360, true], [667, 374, true], [1280, 389, false]]) {
    screen(w, h, touch);
    for (const game of TABLES) assert.strictEqual(shape(game, 2, { style: 'casino' }), 'turn', `${game} asks to be turned at ${w} by ${h}`);
    for (const game of OWN) assert.strictEqual(shape(game, 1), null, `${game} keeps the layout of its own at ${w} by ${h}`);
  }
  // A bigger phone, and a short, wide window on a desk.
  for (const [w, h, touch, fw] of [[844, 390, true, 473], [844, 390, false, 473], [911, 420, false, 510], [1024, 500, false, 573]]) {
    screen(w, h, touch);
    assert.strictEqual(shape('hearts'), 'side', `Hearts is laid out sideways at ${w} by ${h}`);
    assert.strictEqual(shape('bridge'), 'turn', `Bridge asks to be turned at ${w} by ${h}`);
    UI.sideSizes(true);
    assert.strictEqual(UI.sizes.w, fw, `the felt at ${w} by ${h}`);
    assert(UI.sizes.w < 640 && UI.sizes.hw >= 320 && UI.sizes.w + UI.sizes.hw === w, `a phone\u2019s felt and a phone\u2019s column at ${w} by ${h}`);
    UI.sideSizes(false);
  }
  // A short window wider still (12 December 2026: these asked to be made taller, every table of them): the
  // games with a sideways layout have it, the felt kept just under the width at which a table stops being
  // drawn as a phone's and the column given the rest; the games without one still ask.
  for (const [w, h] of [[1142, 500], [1280, 500], [1600, 480], [2560, 500]]) {
    screen(w, h, false);
    for (const [game, n] of [['poker', 6], ['hearts', 4], ['rummy', 4], ['kalooki', 4], ['gin', 2], ['blackjack', 5], ['pickup', 4]]) assert.strictEqual(shape(game, n, { style: 'casino' }), 'side', `${game} is laid out sideways at ${w} by ${h}`);
    for (const game of ['stud', 'bridge', 'shed', 'contract', 'rummy500', 'tripoley']) assert.strictEqual(shape(game), 'turn', `${game} asks for a taller window at ${w} by ${h}`);
    assert.strictEqual(shape('poker', 7), 'turn', `seven at Poker ask for a taller window at ${w} by ${h}`);
    for (const game of OWN) assert.strictEqual(shape(game, 1), null, `${game} keeps the layout of its own at ${w} by ${h}`);
    UI.sideSizes(true);
    assert.deepStrictEqual([UI.sizes.side, UI.sizes.w, UI.sizes.hw, UI.sizes.narrow], [true, 639, w - 639, true], `a phone’s felt, 639 wide, and the rest to the column at ${w} by ${h}`);
    UI.sideSizes(false);
  }
  // Upright phones, tablets and desks: as they were.
  let upright = 0;
  for (const [w, h, touch] of [[390, 664, true], [320, 568, true], [375, 667, true], [768, 1024, true], [1024, 768, false], [1280, 800, false], [1600, 780, false], [500, 500, true], [1024, 501, false]]) {
    screen(w, h, touch);
    for (const game of TABLES.concat(OWN)) { assert.strictEqual(shape(game, 4, { style: 'pontoon' }), null, `${game} is as it was at ${w} by ${h}`); upright++; }
    UI.sideSizes(false);
    assert.deepStrictEqual([UI.sizes.side, UI.sizes.w, UI.sizes.h, UI.sizes.hw], [false, w, h, w], `the screen\u2019s own sizes at ${w} by ${h}`);
  }
  window.matchMedia = real;
  window.innerWidth = 1600; window.innerHeight = 780;
  UI.measure();
  console.log(`layout   ok  a phone on its side: the tables laid out sideways, the tables that ask to be turned, and ${upright} upright tables as they were`);
}
console.log('all good');
