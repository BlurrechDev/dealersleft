// What a screen reader is told at a table (sayPlan, in js/app.js), without a browser: a quick trick
// is heard whole, a play the log tells of runs on with the rest, lines about one player go together,
// and the line above the hand is heard again whenever it has changed since it was last heard, even
// if it has changed back.
// Run: node test/say.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

// The function as the page has it, taken from the page's own code.
const app = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
const from = app.indexOf('  function sayPlan(');
const to = app.indexOf('\n  }\n', from);
assert(from > 0 && to > from, 'sayPlan was not found in js/app.js');
const sayPlan = new Function(`${app.slice(from, to + 4)}; return sayPlan;`)();

const NAMES = ['North', 'West', 'East', 'You'].sort((a, b) => b.length - a.length);
const plan = (queue, prompt = '', last = '', moved = false) => sayPlan(queue, NAMES, prompt, last, moved, 6);

// A Hearts trick the computer plays quickly: every card, then who took it and what it cost.
assert.deepStrictEqual(plan([
  { who: 'West', card: '7 of Hearts' }, { who: 'North', card: 'Queen of Hearts' }, { who: 'East', card: 'King of Hearts' },
  'East Takes the Trick', 'East Takes 3 Points',
], 'Your Turn', 'Waiting for West'), ['West 7 of Hearts, North Queen of Hearts, East King of Hearts', 'East Takes the Trick, Takes 3 Points', 'Your Turn']);

// One play on its own keeps its words.
assert.deepStrictEqual(plan([{ who: 'West', card: '2 of Clubs' }]), ['West Plays the 2 of Clubs']);

// A busy moment: a trick, the next one led, all of it heard (the old way kept only the last three).
const busy = plan([
  { who: 'West', card: '7♥' }, { who: 'North', card: 'Q♥' }, 'Hearts Are Broken', { who: 'East', card: 'K♥' },
  'East Takes the Trick', 'East Takes 3 Points', { who: 'East', card: '3♣' }, { who: 'South', card: '5♣' },
], 'Your Turn', 'Your Turn', true);
assert.deepStrictEqual(busy, ['West 7♥, North Q♥', 'Hearts Are Broken', 'East Plays the K♥', 'East Takes the Trick, Takes 3 Points', 'East 3♣, South 5♣', 'Your Turn']);

// Past the most at once, the oldest lines go, and the line above the hand is still heard.
const many = plan(['Hand 2: Pass 3 Left', 'A', 'B', 'C', 'D', 'E', 'F'], 'Choose 3 Cards to Pass');
assert.strictEqual(many.length, 6);
assert.deepStrictEqual(many.slice(-2), ['F', 'Choose 3 Cards to Pass']);

// Plays the log tells of (Shed), with the others; a line with more to it than the play stays apart.
assert.deepStrictEqual(plan(['West Played 7♥', 'North Played 8♣', 'East Played 9♦: North Misses a Go']),
  ['West 7♥, North 8♣', 'East Played 9♦: North Misses a Go']);
assert.deepStrictEqual(plan(['The Q♠ Breaks Hearts']), ['The Q♠ Breaks Hearts']);

// Lines about one player, one after another, go together; about another, apart; and not a name
// that only begins a word.
assert.deepStrictEqual(plan(['West Draws', 'West Discards the 7♥', 'North Draws', 'Westerly Winds']),
  ['West Draws, Discards the 7♥', 'North Draws', 'Westerly Winds']);
assert.deepStrictEqual(plan(['You Take the Trick', 'You Take 2 Points']), ['You Take the Trick, Take 2 Points']);

// The line above the hand: heard when it is new; not again when it is the same and has not moved;
// again when it went away and came back (Your Turn, Waiting, Your Turn, all in one moment).
assert.deepStrictEqual(plan([], 'Your Turn', 'Waiting for West'), ['Your Turn']);
assert.deepStrictEqual(plan([], 'Your Turn', 'Your Turn'), []);
assert.deepStrictEqual(plan([{ who: 'West', card: '4♠' }], 'Your Turn', 'Your Turn', true), ['West Plays the 4♠', 'Your Turn']);
// (Who is to play next is left unsaid after a play: the next play says it.)
assert.deepStrictEqual(plan([{ who: 'West', card: '4♠' }], 'Waiting for North', 'Your Turn', true), ['West Plays the 4♠']);
assert.deepStrictEqual(plan([], 'Waiting for North', 'Your Turn', true), ['Waiting for North']);

console.log('say ok');
