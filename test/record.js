// What a player has done here, worked out from what the browser keeps: the run of days each daily
// game has been played (on the day, not caught up later), what the share line says of it and of the
// day's board, and a player's record at each game from their finished games. js/ui.js is loaded
// against a small stand-in for the page and for localStorage.
// Run: node test/record.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// ---------- a page, as little of one as js/ui.js needs to load ----------

class Node_ {
  constructor() { this.childNodes = []; }
  append(...kids) { for (const k of kids) this.childNodes.push(typeof k === 'string' ? new Text_(k) : k); }
  get textContent() { return this.childNodes.map((c) => c.textContent).join(''); }
}
class Text_ extends Node_ { constructor(t) { super(); this.nodeType = 3; this.data = t; } get textContent() { return this.data; } }
class Element_ extends Node_ {
  constructor(tag) { super(); this.nodeType = 1; this.tagName = tag.toUpperCase(); this.attrs = {}; this.style = { setProperty() {} }; this.dataset = {}; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  addEventListener() {}
}
const document = {
  createElement: (tag) => new Element_(tag), createTextNode: (t) => new Text_(t), createDocumentFragment: () => new Node_(),
  querySelector: () => null, querySelectorAll: () => [], documentElement: { style: { setProperty() {} } }, addEventListener() {},
};
let kept = {};
const localStorage = {
  getItem: (k) => (k in kept ? kept[k] : null),
  setItem: (k, v) => { kept[k] = String(v); },
  removeItem: (k) => { delete kept[k]; },
};
const window = {
  CT: { cards: require('../engine/cards.js'), bridge: {} },
  innerWidth: 400, innerHeight: 800,
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  addEventListener() {},
};
window.window = window;
const box = { window, document, localStorage, self: window, console, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame: () => 0, Node: Node_ };
vm.createContext(box);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'ui.js'), 'utf8'), box, { filename: 'js/ui.js' });
const UI = window.CTUI, K = UI.kit;
assert(UI.dailyStreak && UI.gameRecord && UI.recordText && K.dailyBest && K.dailyBrag, 'js/ui.js gives its record helpers to the tests');

// ---------- the run of days ----------
{
  kept = {};
  const key = 'dailySol';
  assert.strictEqual(UI.dailyStreak(key, '2026-12-09'), 0, 'nothing played, no run');
  for (const day of ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08']) K.dailyBest(day, 200000, key);
  // Today's still to play: the run to yesterday stands until the day is out.
  assert.strictEqual(UI.dailyStreak(key, '2026-12-09'), 4, 'four days to yesterday, today still to play');
  K.dailyBest('2026-12-09', 190000, key);
  assert.strictEqual(UI.dailyStreak(key, '2026-12-09'), 5, 'and today makes five');
  // A day missed ends it.
  assert.strictEqual(UI.dailyStreak(key, '2026-12-11'), 0, 'a day missed and today not played: no run');
  K.dailyBest('2026-12-11', 180000, key);
  assert.strictEqual(UI.dailyStreak(key, '2026-12-11'), 1, 'a day missed, then today: a run of one');
  // A better time on a day already played changes nothing.
  K.dailyBest('2026-12-11', 170000, key);
  assert.strictEqual(UI.dailyStreak(key, '2026-12-11'), 1);
  // Across the end of a month and of a year.
  kept = {};
  for (const day of ['2026-12-30', '2026-12-31', '2027-01-01']) K.dailyBest(day, 1000, key);
  assert.strictEqual(UI.dailyStreak(key, '2027-01-01'), 3, 'over New Year');
  kept = {};
  for (const day of ['2027-02-27', '2027-02-28', '2027-03-01']) K.dailyBest(day, 1000, key);
  assert.strictEqual(UI.dailyStreak(key, '2027-03-01'), 3, 'over the end of February');
}

// ---------- a day caught up later is a gap ----------
{
  kept = {};
  const key = 'dailySpider';
  for (const day of ['2026-12-05', '2026-12-06', '2026-12-08']) K.dailyBest(day, 300000, key);
  assert.strictEqual(UI.dailyStreak(key, '2026-12-08'), 1);
  // The 7th, played on the 8th from the list of previous days: kept as that day's best, but late.
  assert.strictEqual(K.dailyBest('2026-12-07', 250000, key, true), 0);
  assert.strictEqual(UI.dailyTimes(key)['2026-12-07'], 250000, 'the time is kept');
  assert.strictEqual(UI.dailyStreak(key, '2026-12-08'), 1, 'but the run does not join up');
  // A day played on the day and played again later is still a day on the day.
  K.dailyBest('2026-12-06', 200000, key, true);
  assert.strictEqual(UI.dailyStreak(key, '2026-12-06'), 2, 'the 5th and 6th, both on the day');
  // Each daily keeps its own: another's days are not this one's.
  K.dailyBest('2026-12-07', 1000, 'dailyFreecell');
  assert.strictEqual(UI.dailyStreak(key, '2026-12-08'), 1);
  assert.strictEqual(UI.dailyStreak('dailyFreecell', '2026-12-08'), 1);
  // What is kept in an old shape, or spoilt, is read forgivingly.
  kept['ct.dailySpiderLate'] = '[1,2]';
  assert.strictEqual(UI.dailyStreak(key, '2026-12-08'), 4, 'a spoilt list of late days is no list: the 7th counts');
  kept['ct.dailySpiderLate'] = 'not json';
  assert.strictEqual(UI.dailyStreak(key, '2026-12-08'), 4);
  // The Daily Scatter's best before previous days could be played again, as { day, ms }, counts.
  kept = { 'ct.daily': JSON.stringify({ day: '2026-12-08', ms: 9000 }), 'ct.dailyDays': JSON.stringify({ '2026-12-07': 9500 }) };
  assert.strictEqual(UI.dailyStreak('daily', '2026-12-09'), 2, 'the Scatter, kept the old way and the new');
}

// ---------- what the share line says ----------
{
  kept = {};
  const key = 'dailySol', t = (ms) => UI.dayTime(ms);
  for (const day of ['2026-12-07', '2026-12-08', '2026-12-09']) K.dailyBest(day, 221000, key);
  const g = { day: '2026-12-09', past: false };
  assert.strictEqual(K.dailyBrag({ daily: true, board: { rank: 4, count: 27, improved: true, best: 221000 } }, g, key, t), ', 4th of 27 on today’s board, on a 3-day streak');
  // A run slower than this player's best today: the place is their best's, and it says so.
  assert.strictEqual(K.dailyBrag({ daily: true, board: { rank: 2, count: 27, improved: false, best: 201000 } }, g, key, t), ', 2nd of 27 on today’s board with my best of 3:21.0, on a 3-day streak');
  // Played on this device only: no board.
  assert.strictEqual(K.dailyBrag(null, g, key, t), ', on a 3-day streak');
  // A run of one is not worth saying.
  kept = {};
  K.dailyBest('2026-12-09', 221000, key);
  assert.strictEqual(K.dailyBrag({ daily: true, board: { rank: 11, count: 12, improved: true, best: 221000 } }, g, key, t), ', 11th of 12 on today’s board');
  assert.strictEqual(K.dailyBrag(null, g, key, t), '');
  // A previous day played again is on no board and in no run.
  assert.strictEqual(K.dailyBrag({ daily: false }, { day: '2026-12-01', past: true }, key, t), '');
}

// ---------- a record at each game ----------
{
  const res = (game, players, extra) => Object.assign({ id: Math.random().toString(36), game, at: 1, you: 0, players }, extra);
  const me = (score, won) => ({ name: 'Ann', score, won: !!won, bot: false });
  const bot = (score, won) => ({ name: 'Computer', score, won: !!won, bot: true });
  const list = [
    res('hearts', [me(23, true), bot(80), bot(101), bot(60)], { low: true, unit: 'Pts' }),
    res('hearts', [me(104), bot(40, true), bot(70), bot(90)], { low: true, unit: 'Pts' }),
    res('hearts', [bot(20, true), me(31), bot(102), bot(60)], { low: true, unit: 'Pts', you: 1 }),
    res('rummy500', [me(512, true), bot(300)], { unit: 'Pts' }),
    res('rummy500', [me(380), bot(505, true)], { unit: 'Pts' }),
    res('solitaire', [me(52, true)], { unit: 'Cards', ms: 221500 }),
    res('solitaire', [me(30)], { unit: 'Cards', ms: null }),
    res('solitaire', [me(52, true)], { unit: 'Cards', ms: 199000, day: '2026-12-08' }),
    res('pickup', [me(52, true)], { unit: 'Cards', ms: 14200 }),
    res('pickup', [me(30, true), bot(22)], { unit: 'Cards' }),
    res('blackjack', [me(-50)], { unit: 'Chips' }),
    res('blackjack', [me(450, true)], { unit: 'Chips' }),
    res('poker', [me(3000, true), bot(0), bot(0)], { unit: 'Chips' }),
    res('shed', [me(1, true), bot(2)], { unit: 'Place', low: true }),
    // Rummy played for penalty points lately, and for points before: the best goes by the latest way.
    res('rummy', [me(12, true), bot(80)], { unit: 'Pts', low: true }),
    res('rummy', [me(5), bot(99, true)], { unit: 'Pts', low: true }),
    res('rummy', [me(250, true), bot(80)], { unit: 'Pts', low: false }),
    // Something unreadable is passed over.
    { game: 'hearts', players: [], you: 0 }, null,
  ];
  const rec = (game) => UI.gameRecord(list, game), text = (game) => UI.recordText(game, rec(game));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(rec('hearts'))), { played: 3, won: 1, best: { score: 23, unit: 'Pts' } }, 'Hearts: low is best, and the seat that was yours');
  assert.strictEqual(text('hearts'), '3 Played · 1 Won · Best 23 Pts');
  assert.strictEqual(text('rummy500'), '2 Played · 1 Won · Best 512 Pts', 'Rummy 500: high is best');
  assert.strictEqual(text('solitaire'), '3 Played · 2 Won · Best 3:19.0', 'Solitaire: the fastest, the daily deal among them');
  assert.strictEqual(text('pickup'), '2 Played · 2 Won · Best 14.2 Seconds', '52 Pickup: the fastest alone');
  assert.strictEqual(text('blackjack'), '2 Played · 1 Won · Best 450 Ahead', 'Blackjack: the most ahead');
  assert.strictEqual(text('poker'), '1 Played · 1 Won', 'Poker: no best but winning');
  assert.strictEqual(text('shed'), '1 Played · 1 Won', 'Shed: a place is no best');
  assert.strictEqual(text('rummy'), '3 Played · 2 Won · Best 5 Pts', 'Rummy: by the way of its newest game');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(rec('gin'))), { played: 0, won: 0, best: null }, 'a game never played');
  // Nothing won and no time: played, and nothing else to say.
  assert.strictEqual(UI.recordText('freecell', UI.gameRecord([res('freecell', [me(40)], { unit: 'Cards' })], 'freecell')), '1 Played · 0 Won');
  // Below nothing, with a true minus sign; one point is a point.
  assert.strictEqual(UI.recordText('gin', UI.gameRecord([res('gin', [me(-12), bot(100, true)], { unit: 'Pts' })], 'gin')), '1 Played · 0 Won · Best −12 Pts');
  assert.strictEqual(UI.recordText('hearts', UI.gameRecord([res('hearts', [me(1, true), bot(100)], { low: true, unit: 'Pts' })], 'hearts')), '1 Played · 1 Won · Best 1 Pt');
  // Blackjack only ever behind.
  assert.strictEqual(UI.recordText('blackjack', UI.gameRecord([res('blackjack', [me(-1200)], { unit: 'Chips' })], 'blackjack')), '1 Played · 0 Won · Best 1,200 Behind');
}

console.log('record: ok');
