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
console.log('all good');
