// TriPeaks: 28 cards in three peaks, three rows of face-down cards (three, six and nine) with a row
// of ten face up across the bottom, each row overlapping the one above by half a card. One card
// from the stock starts the waste. An uncovered card one higher or one lower than the waste's top
// card, of any suit, goes onto the waste and is the new top card; a face-down card is turned up
// once nothing lies over it. With no card to play, the next card of the stock is turned onto the
// waste. The stock is gone through once. Clearing all three peaks wins (Wikipedia, Tri Peaks (game);
// BVS Solitaire's rules, which Pagat points to).
//
// King and Ace (a setting): next to each other, so a King or a 2 goes on an Ace, as BVS and most
// computer TriPeaks play (on unless turned off); or not, the Ace low only. Scoring (a setting,
// playing alone): none, or streaks as BVS scores them: each card in a run from the peaks scores one
// more than the last (1, 2, 3...), a card turned from the stock costs 5 and starts the run again,
// and clearing a peak scores 15, the last of the three 30.
//
// Undo a Stock Turn (a setting, not allowed unless turned on, never on the day's deal): not allowed,
// a card turned from the stock stays turned, and the moves before it can no longer be taken back
// either, so the next stock card cannot be looked at for free and the move before taken back with it
// (as some computer TriPeaks have it); allowed, Undo takes the turn back, its points and streak too.
//
// No more moves (a setting, on unless turned off, always on for the day's deal): said as soon as no
// card on show goes on the waste, nor on any card the stock still holds. That is certain, so it is
// said at once, with cards still in the stock if none of them would help.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'), require('./patience.js'));
  else (root.CT = root.CT || {}).tripeaks = factory(root.CT.cards, root.CT.patience);
})(typeof self !== 'undefined' ? self : this, function (C, P) {
  'use strict';

  const { rank, top, free, DOWN } = P;
  const POINTS = { draw: -5, peak: 15, last: 30 };
  // The layout, top row first: the three peak cards (0 to 2), then six (3 to 8), nine (9 to 17) and
  // the ten face up (18 to 27). X is each card's middle across, in card widths, from 0 to 9.
  const ROW = [], X = [];
  for (let p = 0; p < 3; p++) { ROW.push(0); X.push(p * 3 + 1.5); }
  for (let p = 0; p < 3; p++) for (let k = 0; k < 2; k++) { ROW.push(1); X.push(p * 3 + 1 + k); }
  for (let m = 0; m < 9; m++) { ROW.push(2); X.push(m + 0.5); }
  for (let n = 0; n < 10; n++) { ROW.push(3); X.push(n); }
  // The cards lying over each: those of the next row down half a card either side.
  const OVER = ROW.map((r, i) => ROW.map((r2, j) => (r2 === r + 1 && Math.abs(X[j] - X[i]) === 0.5 ? j : -1)).filter((j) => j >= 0));
  const PEAKS = [0, 1, 2];

  const fit = (o) => {
    o.wrap = o.wrap !== false;
    o.scoring = o.scoring === 'streaks' ? 'streaks' : 'none';
    o.undoTurn = o.undoTurn === true;
    if (o.daily) { o.wrap = true; o.scoring = 'none'; o.undoTurn = false; }
    if (o.daily || o.players > 1) o.scoring = 'none'; // a race, and the day's deal, go by cards cleared and the clock
  };

  function deal(deck) {
    const lay = deck.splice(0, 28);
    return { lay, stock: deck, waste: [deck.pop()], streak: 0 };
  }

  // Does `card` go on `onto`? One higher or one lower, and King and Ace together where the table says.
  const fits = (card, onto, wrap) => { const d = Math.abs(rank(card) - rank(onto)); return d === 1 || (!!wrap && d === 12); };
  const faceUp = (lay, i) => ROW[i] === 3 || OVER[i].every((j) => lay[j] == null);

  const canDraw = (s, b) => b.stock.length > 0;

  function act(s, b, a) {
    const scored = s.opts.scoring === 'streaks';
    if (a.type === 'draw') {
      if (!b.stock.length) throw new Error('There are no cards left to turn');
      const e = ['d', b.points || 0, b.streak || 0];
      b.waste.push(b.stock.pop());
      b.streak = 0;
      if (scored) b.points = (b.points || 0) + POINTS.draw;
      if (!s.opts.undoTurn) { b.undo = []; return null; } // turned for good, and what went before with it
      return e;
    }
    if (a.type === 'move') {
      const i = Number(a.at);
      if (!Number.isInteger(i) || i < 0 || i >= 28 || !free(b.lay, OVER, i)) throw new Error('That card is covered');
      if (!fits(b.lay[i], top(b.waste), s.opts.wrap)) throw new Error('A card one higher or one lower goes on the waste');
      const e = ['m', i, b.points || 0, b.streak || 0];
      b.waste.push(b.lay[i]);
      b.lay[i] = null;
      b.streak = (b.streak || 0) + 1;
      if (scored) {
        b.points = (b.points || 0) + b.streak;
        if (PEAKS.includes(i)) b.points += PEAKS.every((p) => b.lay[p] == null) ? POINTS.last : POINTS.peak;
      }
      return e;
    }
    throw new Error('Unknown move');
  }

  function undo(s, b, e) {
    if (e[0] === 'd') { b.stock.push(b.waste.pop()); b.points = e[1]; b.streak = e[2]; }
    else { b.lay[e[1]] = b.waste.pop(); b.points = e[2]; b.streak = e[3]; }
  }

  const playable = (lay, onto, wrap) => lay.map((c, i) => (c && c !== DOWN && free(lay, OVER, i) && fits(c, onto, wrap) ? i : -1)).filter((i) => i >= 0);
  // No way on, for certain: no card on show goes on the waste, nor on any card still to come from
  // the stock (nothing else changes while only the stock is turned).
  const stuck = (s, b) => [top(b.waste)].concat(b.stock).every((onto) => !playable(b.lay, onto, s.opts.wrap).length);

  // What a player sees: the cards face up, the others as face down, the top of the waste and how
  // many cards are left to turn.
  const seen = (s, b) => ({
    lay: b.lay.map((c, i) => (c == null ? null : faceUp(b.lay, i) ? c : DOWN)), waste: b.waste.slice(-3), wasteCount: b.waste.length,
    stock: b.stock.length, streak: b.streak || 0,
  });

  // The computer's move, from what is on show: of the runs it can see (cards face up now, one on
  // another), the one that goes furthest and turns up most face-down cards, starting with its first
  // card. Nothing to play: null (it turns the stock).
  function choose(v, opts, rnd) {
    const onto = top(v.waste);
    if (!onto) return null;
    const first = playable(v.lay, onto, opts.wrap);
    if (!first.length) return null;
    let looked = 0;
    // How much a run starting with card i is worth: its length, and more for each card turned up.
    const run = (lay, i, depth) => {
      looked++;
      const card = lay[i], after = lay.slice();
      after[i] = null;
      let worth = 1;
      for (let j = 0; j < 28; j++) if (after[j] === DOWN && OVER[j].includes(i) && OVER[j].every((k) => after[k] == null)) worth += 1.5; // a card turned up (what it is, nobody knows yet)
      if (depth < 7 && looked < 3000) {
        let more = 0;
        for (const j of playable(after, card, opts.wrap)) more = Math.max(more, run(after, j, depth + 1));
        worth += more;
      }
      return worth;
    };
    let best = first[0], most = -1;
    for (const i of first) { const w = run(v.lay, i, 0) + rnd() * 0.5; if (w > most) { most = w; best = i; } }
    return { type: 'move', at: best };
  }

  const score = (s, b) => (s.opts.scoring === 'streaks' ? { kind: 'streaks', total: b.points || 0, streak: b.streak || 0 } : null);
  const words = { cleared: 'Cleared' };

  return P.make({
    id: 'tripeaks', name: 'TriPeaks', since: '2026-12-08', defaults: { wrap: true, scoring: 'none', undoTurn: false }, fit, deal, act, undo, canDraw, stuck, seen, choose, score, words,
    extra: { ROW, X, OVER, PEAKS, POINTS, fits, faceUp, say: (s, seat, move) => (move.type === 'move' ? 'Played a Card' : move.type === 'draw' ? 'Turned the Stock' : move.type === 'giveUp' ? 'Gave Up' : 'Took a Move Back') },
  });
});
