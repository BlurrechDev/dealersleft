// What a screen reader is told at a table (sayPlan, in js/app.js), without a browser: a quick trick
// is heard whole, a play the log tells of runs on with the rest, lines about one player go together,
// and the line above the hand is heard again whenever it has changed since it was last heard, even
// if it has changed back. And what the table says for itself: a bid and a call in words, and a
// patience move from the cards before and after it (patienceSaid, in js/ui.js).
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
// (Shed's log is in the present, as every game's is; a game kept from before has lines in the past.)
assert.deepStrictEqual(plan(['West Plays 7♥', 'North Plays 8♣, Unseen', 'East Plays 9♦: North Misses a Go']),
  ['West Plays 7♥', 'North Plays 8♣, Unseen', 'East Plays 9♦: North Misses a Go']);
assert.deepStrictEqual(plan(['West Plays 7♥', 'North Plays 8♣']), ['West 7♥, North 8♣']);

// A line as it is heard (spoken, in js/app.js): a card by its name, and a Bridge contract as a bid,
// in the bidding and in the result alike, never as the 2 of Spades.
{
  const at = app.indexOf('  function spoken('), end = app.indexOf('\n  }\n', at);
  assert(at > 0 && end > at, 'spoken was not found in js/app.js');
  const UI = { bidName: (n, su) => 'BID(' + n + su + ')', cardName: (c) => 'CARD(' + c + ')' };
  const spoken = new Function('UI', 'SUIT_WORD', app.slice(at, end + 4) + '; return spoken;')(UI, { '♠': 'Spades', '♥': 'Hearts', '♦': 'Diamonds', '♣': 'Clubs' });
  assert.strictEqual(spoken('West Plays the 2♠'), 'West Plays the CARD(2S)');
  assert.strictEqual(spoken('Ada’s 2♠: Made Exactly (+110)'), 'Ada’s BID(2S): Made Exactly (+110)');
  assert.strictEqual(spoken('Bertie’s 1♦ Doubled: Down 1'), 'Bertie’s BID(1D) Doubled: Down 1');
  assert.strictEqual(spoken('Clara’s 3NT Redoubled: Made With 1 Overtrick'), 'Clara’s BID(3N) Redoubled: Made With 1 Overtrick');
  assert.strictEqual(spoken('Contract: 4♥ by North'), 'Contract: BID(4H) by North');
}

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

// A line the next one says again with more to it is left out: the log's "You Draw", then the card.
assert.deepStrictEqual(plan(['West Discards the 9♣', 'You Draw', 'You Draw the 7 of Hearts'], 'Meld, Lay Off, or Discard', 'Your Turn: Draw a Card'),
  ['West Discards the 9♣', 'You Draw the 7 of Hearts', 'Meld, Lay Off, or Discard']);
assert.deepStrictEqual(plan(['West Draws', 'West Discards the 9♣']), ['West Draws, Discards the 9♣']);

// The line above the hand is not heard when a line has just said it, with or without more:
// Hearts' "East Takes the Trick", Bridge's "East Wins the Trick", Poker's "East Wins 150".
assert.deepStrictEqual(plan([{ who: 'East', card: 'K♥' }, 'East Takes the Trick', 'East Takes 3 Points'], 'East Takes the Trick', 'Waiting for East'),
  ['East Plays the K♥', 'East Takes the Trick, Takes 3 Points']);
assert.deepStrictEqual(plan(['You Take the Trick'], 'You Win the Trick', 'Your Turn'), ['You Take the Trick']);
assert.deepStrictEqual(plan(['East Wins 150 With Three Aces'], 'East Wins 150', 'Dealing'), ['East Wins 150 With Three Aces']);
assert.deepStrictEqual(plan(['East Wins 150 With Three Aces'], 'Hand Finished', 'Dealing'), ['East Wins 150 With Three Aces', 'Hand Finished']);

// Nor a Waiting for the player the last line heard was about: who took the trick is known to lead.
const after = (prompt, said) => sayPlan([], NAMES, prompt, 'East Takes the Trick', true, 6, said);
assert.deepStrictEqual(after('Waiting for East', 'East'), []);
assert.deepStrictEqual(after('Waiting for East to Play From Dummy', 'East'), []);
assert.deepStrictEqual(after('Waiting for East', 'West'), ['Waiting for East']);
assert.deepStrictEqual(after('Waiting for Eastern', 'East'), ['Waiting for Eastern']);
assert.deepStrictEqual(after('Your Turn', 'East'), ['Your Turn']);

// Bridge's bidding: each call is heard, and whose call it is next is not.
assert.deepStrictEqual(plan(['You Bid 1 Club', 'West Passes', 'North Bids 1 No Trump'], 'Waiting for East to Call', 'Your Call'), ['You Bid 1 Club', 'West Passes', 'North Bids 1 No Trump']);
assert.deepStrictEqual(plan(['East Doubles'], 'Your Call', 'Waiting for East to Call'), ['East Doubles', 'Your Call']);

// Poker: the flop after the calls that brought it; at a full table the oldest calls go, and the
// flop and the line above the hand are still heard.
assert.deepStrictEqual(plan(['West Calls 10', 'Flop: Ace of Spades, 7 of Hearts, 2 of Clubs'], 'Your Turn', 'Waiting for West'),
  ['West Calls 10', 'Flop: Ace of Spades, 7 of Hearts, 2 of Clubs', 'Your Turn']);
const full = sayPlan(['A Folds', 'B Calls 20', 'C Folds', 'D Raises to 60', 'E Folds', 'F Calls 60', 'G Calls 40', 'Flop: Ace of Spades, 7 of Hearts, 2 of Clubs'], ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'You'], 'Your Turn', 'Waiting for G', true, 6);
assert.deepStrictEqual(full, ['D Raises to 60', 'E Folds', 'F Calls 60', 'G Calls 40', 'Flop: Ace of Spades, 7 of Hearts, 2 of Clubs', 'Your Turn']);

// ---------- what the table says for itself (js/ui.js) ----------

// The functions as the page has them, with the names they use.
const ui = fs.readFileSync(path.join(__dirname, '../js/ui.js'), 'utf8');
const line = (name) => { const m = new RegExp(`^  const ${name} = .*$`, 'm').exec(ui); assert(m, `${name} was not found in js/ui.js`); return m[0]; };
const pFrom = ui.indexOf('  function patienceSaid('), pTo = ui.indexOf('\n  }\n', pFrom);
assert(pFrom > 0 && pTo > pFrom, 'patienceSaid was not found in js/ui.js');
const U = new Function(`${['JOKER', 'DOWN', 'RANK_NAME', 'SUIT_NAME', 'cardName', 'STRAIN_NAME', 'bidName', 'callName', 'callSaid', 'homePlace'].map(line).join('\n')}
${ui.slice(pFrom, pTo + 4)}; return { cardName, bidName, callName, callSaid, homePlace, patienceSaid };`)();

// A bid in words, one of a suit in the singular; a call as it is made, by another and by You.
assert.deepStrictEqual([U.bidName(1, 'C'), U.bidName('1', 'N'), U.bidName(3, 'N'), U.bidName(4, 'S')], ['1 Club', '1 No Trump', '3 No Trumps', '4 Spades']);
assert.deepStrictEqual(['P', 'X', 'XX', '2H'].map(U.callName), ['Pass', 'Double', 'Redouble', '2 Hearts']);
assert.deepStrictEqual(['P', 'X', 'XX', '1D'].map((c) => U.callSaid(c, false)), ['Passes', 'Doubles', 'Redoubles', 'Bids 1 Diamond']);
assert.deepStrictEqual(['P', 'X', 'XX', '7N'].map((c) => U.callSaid(c, true)), ['Pass', 'Double', 'Redouble', 'Bid 7 No Trumps']);

// A patience board drawn again and again: what each drawing says of the one before.
function board(game) {
  const said = [], T = { g: { game, deal: 1, phase: 'play' }, ctx: { ui: {}, say: (x) => said.push(x) } };
  return { T, did: (what) => { T.ctx.ui.patDid = what; }, draw: (places, gone) => { said.length = 0; U.patienceSaid(T, places, gone); return said.slice(); } };
}
const cols = (...all) => all.map((cards, c) => ({ cards, to: `to Column ${c + 1}`, fresh: 'Turned' }));
const homes = (n) => ['S', 'H'].map((suit, k) => U.homePlace({ suit, n: n[k] }));
{
  // Solitaire: nothing at the first drawing, nor when nothing has moved; a move and the card it
  // uncovers; a run by its top card; a draw; cards home; Undo.
  const B = board('solitaire'), waste = (cards, drawn) => ({ cards, to: 'to the Waste', fresh: drawn ? 'Drawn' : null });
  assert.deepStrictEqual(B.draw(cols(['6H'], ['7S'], ['JS', 'TH']).concat(waste([]), homes([0, 0]))), []);
  assert.deepStrictEqual(B.draw(cols(['6H'], ['7S'], ['JS', 'TH']).concat(waste([]), homes([0, 0]))), []);
  B.did('move');
  assert.deepStrictEqual(B.draw(cols(['JD'], ['7S', '6H'], ['JS', 'TH']).concat(waste([]), homes([0, 0]))), ['6 of Hearts to Column 2, Jack of Diamonds Turned']);
  B.did('move');
  assert.deepStrictEqual(B.draw(cols(['JD'], ['7S', '6H'], ['QH'], ['JS', 'TH']).concat(waste([]), homes([0, 0]))), ['Jack of Spades and 1 More to Column 4, Queen of Hearts Turned']);
  B.did('draw');
  assert.deepStrictEqual(B.draw(cols(['JD'], ['7S', '6H'], ['QH'], ['JS', 'TH']).concat(waste(['AS'], true), homes([0, 0]))), ['Ace of Spades Drawn']);
  B.did('move');
  assert.deepStrictEqual(B.draw(cols(['JD'], ['7S', '6H'], ['QH'], ['JS', 'TH']).concat(waste([]), homes([1, 0]))), ['Ace of Spades to Its Foundation']);
  // (The card under the one played shows in the waste again: it was not drawn.)
  B.did('undo');
  assert.deepStrictEqual(B.draw(cols(['JD'], ['7S', '6H'], ['QH'], ['JS', 'TH']).concat(waste(['AS']), homes([0, 0]))), ['Undone: Ace of Spades to the Waste']);
  B.did('undo');
  assert.deepStrictEqual(B.draw(cols(['JD'], ['7S', '6H'], ['QH'], ['JS', 'TH']).concat(waste([]), homes([0, 0]))), ['Undone']);
  B.did('draw'); B.draw(cols(['JD'], ['7S', '6H'], ['QH'], ['JS', 'TH']).concat(waste(['AS'], true), homes([0, 0])));
  B.did('draw');
  assert.deepStrictEqual(B.draw(cols(['JD'], ['7S', '6H'], ['QH'], ['JS', 'TH']).concat(waste([], true), homes([0, 0]))), ['Waste Turned Over']);
  // Finish: cards to several foundations are counted, not named.
  B.draw(cols(['AS', 'AH'], ['2S']).concat(waste([]), homes([0, 0])));
  B.did('finish');
  assert.deepStrictEqual(B.draw(cols([], []).concat(waste([]), homes([2, 1]))), ['3 Cards to the Foundations']);
  // A daily's count down: nothing while the cards lie face down, nor at Go when they all turn.
  B.T.g.phase = 'count';
  assert.deepStrictEqual(B.draw(cols(['--'], ['--'])), []);
  B.T.g.phase = 'play';
  assert.deepStrictEqual(B.draw(cols(['6H'], ['7S'])), []);
}
{
  // Spider: two of every card, told apart by where they lie; a row dealt; a suit off.
  const B = board('spider'), off = (cards) => (cards.length >= 13 ? `King to Ace of ${{ S: 'Spades', H: 'Hearts' }[cards[0][1]]} Off` : null);
  B.draw(cols(['8S'], ['9S'], ['8S'], ['KS']), off);
  B.did('move');
  assert.deepStrictEqual(B.draw(cols(['8S'], ['9S', '8S'], ['4S'], ['KS']), off), ['8 of Spades to Column 2, 4 of Spades Turned']);
  B.did('deal');
  assert.deepStrictEqual(B.draw(cols(['8S', '2S'], ['9S', '8S', '3S'], ['4S', '5S'], ['KS', 'QS']), off), ['4 Cards Dealt']);
  const run = 'KQJT98765432A'.split('').map((r) => r + 'S');
  B.draw(cols(run.slice(0, 12), ['AS'], ['5H']), off);
  B.did('move');
  assert.deepStrictEqual(B.draw(cols(['7H'], [], ['5H']), off), ['King to Ace of Spades Off, 7 of Hearts Turned']);
}
{
  // Pyramid: the cards taken, the card turned from the stock (the one before it goes to the waste unsaid).
  const B = board('pyramid'), taken = (cards, did) => (did === 'move' ? `${cards.map(U.cardName).join(' and ')} Taken` : null);
  const lay = (cards, turned, waste) => [{ cards }, { cards: turned ? [turned] : [], fresh: 'Turned' }, { cards: waste }];
  B.draw(lay(['KS', '9C', '4D', null], null, []), taken);
  B.did('move');
  assert.deepStrictEqual(B.draw(lay([null, '9C', '4D', null], null, []), taken), ['King of Spades Taken']);
  B.did('move');
  assert.deepStrictEqual(B.draw(lay([null, null, null, null], null, []), taken), ['9 of Clubs and 4 of Diamonds Taken']);
  B.did('draw');
  assert.deepStrictEqual(B.draw(lay([null, null, null, null], '3C', []), taken), ['3 of Clubs Turned']);
  B.did('draw');
  assert.deepStrictEqual(B.draw(lay([null, null, null, null], '6D', ['3C']), taken), ['6 of Diamonds Turned']);
}
{
  // TriPeaks: the card played to the waste and the card it uncovers; a card turned from the stock.
  const B = board('tripeaks'), lay = (cards, top, drawn) => [{ cards, to: 'Back to the Peaks', fresh: 'Turned' }, { cards: [top], to: 'to the Waste', fresh: drawn ? 'Turned' : null }];
  B.draw(lay(['--', '4D', '6H'], '5C'));
  B.did('move');
  assert.deepStrictEqual(B.draw(lay(['JS', null, '6H'], '4D')), ['4 of Diamonds to the Waste, Jack of Spades Turned']);
  B.did('draw');
  assert.deepStrictEqual(B.draw(lay(['JS', null, '6H'], '7C', true)), ['7 of Clubs Turned']);
  B.did('undo');
  assert.deepStrictEqual(B.draw(lay(['JS', null, '6H'], '4D')), ['Undone']);
  B.did('undo');
  assert.deepStrictEqual(B.draw(lay(['--', '4D', '6H'], '5C')), ['Undone: 4 of Diamonds Back to the Peaks']);
}

console.log('say ok');
