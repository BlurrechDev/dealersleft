// Pyramid: 28 cards dealt face up in a pyramid of seven rows, each row overlapping the one above.
// Two uncovered cards adding up to 13 are taken away together (Jack 11, Queen 12, King 13, so a
// King goes alone). The rest of the pack is the stock, turned a card at a time: the card just turned
// and the top of the waste beneath it can be paired with each other or with any uncovered card
// (Wikipedia, Pyramid (solitaire)). Clearing the pyramid wins, as in Microsoft's Pyramid and the
// "Relaxed Pyramid" on Wikipedia; the stock and waste need not be cleared too.
//
// Times through the stock (a setting): three, as the rules Pagat points to (BVS Solitaire: "two
// redeals") and most computer Pyramids play; two; or once, the strictest.
//
// No more moves (a setting, on unless turned off, always on for the day's deal): said as soon as
// nothing on show, and nothing the stock can still bring up however often it is turned, makes 13
// or is a King. That is certain, so it is said at once.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'), require('./patience.js'));
  else (root.CT = root.CT || {}).pyramid = factory(root.CT.cards, root.CT.patience);
})(typeof self !== 'undefined' ? self : this, function (C, P) {
  'use strict';

  const { rank, top, free } = P;
  const ROWS = 7;
  // The pyramid, top row first: card i of row r is at r(r+1)/2 + i, and the two cards of the row
  // below at i and i + 1 lie over it.
  const at = (r, i) => (r * (r + 1)) / 2 + i;
  const ROW = [], COL = [], OVER = [];
  for (let r = 0; r < ROWS; r++) for (let i = 0; i <= r; i++) { ROW.push(r); COL.push(i); OVER.push(r < ROWS - 1 ? [at(r + 1, i), at(r + 1, i + 1)] : []); }
  // What each card holds down: the cards it lies over.
  const UNDER = OVER.map((_, j) => OVER.map((o, i) => (o.includes(j) ? i : -1)).filter((i) => i >= 0));

  const fit = (o) => {
    o.passes = [1, 2, 3].includes(o.passes) ? o.passes : 3;
    if (o.daily) o.passes = 3;
  };

  function deal(deck) {
    return { lay: deck.splice(0, 28), stock: deck, turned: null, waste: [] };
  }

  const makes13 = (a, b) => rank(a) + rank(b) === 13;

  // The cards that may be taken: the uncovered ones in the pyramid ('0' to '27'), the card just
  // turned ('t') and the top of the waste ('w').
  function open(b) {
    const out = [];
    b.lay.forEach((c, i) => { if (free(b.lay, OVER, i)) out.push([String(i), c]); });
    if (b.turned) out.push(['t', b.turned]);
    if (b.waste.length) out.push(['w', top(b.waste)]);
    return out;
  }
  const cardAt = (b, where) => (where === 't' ? b.turned : where === 'w' ? top(b.waste) || null : /^\d+$/.test(where) && Number(where) < 28 && free(b.lay, OVER, Number(where)) ? b.lay[Number(where)] : null);

  const canDraw = (s, b) => b.stock.length > 0 || ((b.waste.length > 0 || !!b.turned) && b.passes < s.opts.passes);

  function act(s, b, a) {
    if (a.type === 'draw') {
      if (b.stock.length) {
        const had = b.turned ? 1 : 0;
        if (b.turned) b.waste.push(b.turned);
        b.turned = b.stock.pop();
        return ['d', had];
      }
      if (!canDraw(s, b)) throw new Error(b.passes >= s.opts.passes ? 'That was the last time through the stock' : 'There are no cards left to turn');
      // The waste (with the card just turned) becomes the stock again, its first card back on top.
      const had = b.turned ? 1 : 0;
      if (b.turned) b.waste.push(b.turned);
      b.stock = b.waste.reverse(); b.waste = []; b.turned = null;
      b.passes++;
      return ['r', had];
    }
    if (a.type === 'move') {
      // cards: one place (a King) or two (a pair making 13).
      const where = Array.isArray(a.cards) ? a.cards.map(String) : [];
      if (!where.length || where.length > 2 || (where.length === 2 && where[0] === where[1])) throw new Error('Choose a King, or two cards that make 13');
      const cards = where.map((w) => cardAt(b, w));
      if (cards.some((c) => !c)) throw new Error('That card is covered');
      if (where.length === 1 ? cards[0][0] !== 'K' : !makes13(cards[0], cards[1])) throw new Error(where.length === 1 ? 'Only a King goes on its own' : 'Those two do not make 13');
      // Two pyramid cards where one lies over the other cannot both be uncovered, so nothing more to check.
      for (const w of where) {
        if (w === 't') b.turned = null;
        else if (w === 'w') b.waste.pop();
        else b.lay[Number(w)] = null;
      }
      return ['m', where.map((w, k) => [w, cards[k]])];
    }
    throw new Error('Unknown move');
  }

  function undo(s, b, e) {
    if (e[0] === 'd') { b.stock.push(b.turned); b.turned = e[1] ? b.waste.pop() : null; }
    else if (e[0] === 'r') { b.waste = b.stock.reverse(); b.stock = []; b.turned = e[1] ? b.waste.pop() : null; b.passes--; }
    else for (const [w, c] of e[1]) { if (w === 't') b.turned = c; else if (w === 'w') b.waste.push(c); else b.lay[Number(w)] = c; }
  }

  // Is there no way on at all? Nothing on show now pairs or is a King, and turning the stock (as
  // often as the passes allow, nothing taken meanwhile) never shows a card or a pair that does.
  function stuck(s, b) {
    const shown = b.lay.filter((c, i) => free(b.lay, OVER, i));
    const any = (extra) => {
      const all = shown.concat(extra.filter(Boolean));
      return all.some((c, k) => c[0] === 'K' || all.some((d, j) => j > k && makes13(c, d)));
    };
    if (any([b.turned, top(b.waste)])) return false;
    const x = { stock: b.stock.slice(), turned: b.turned, waste: b.waste.slice(), passes: b.passes };
    for (let guard = 0; guard < 200 && canDraw(s, x); guard++) {
      act(s, x, { type: 'draw' });
      if (any([x.turned, top(x.waste)])) return false;
    }
    return true;
  }

  // What a player sees: every card left in the pyramid, the card just turned, the top of the
  // waste, and how many cards are left to turn.
  const seen = (s, b) => ({
    lay: b.lay.slice(), turned: b.turned, waste: b.waste.slice(-2), wasteCount: b.waste.length, stock: b.stock.length,
    passes: b.passes, passLimit: s.opts.passes,
  });

  // The computer's move, from what is on show: a King at once; otherwise the pair worth most, a
  // pyramid card taken counting for more than one from the stock, and a card it uncovers more
  // again (most of all one that uncovers a King or a card's partner). Nothing to take: null.
  function choose(v, opts, rnd) {
    const lay = v.lay, places = [];
    lay.forEach((c, i) => { if (free(lay, OVER, i)) places.push([String(i), c]); });
    if (v.turned) places.push(['t', v.turned]);
    if (v.waste && v.waste.length) places.push(['w', top(v.waste)]);
    const moves = [];
    places.forEach(([w, c], k) => {
      if (c[0] === 'K') moves.push([w]);
      for (let j = k + 1; j < places.length; j++) if (makes13(c, places[j][1])) moves.push([w, places[j][0]]);
    });
    if (!moves.length) return null;
    const worth = (m) => {
      const after = lay.slice();
      let pts = 0;
      for (const w of m) if (/^\d+$/.test(w)) { after[Number(w)] = null; pts += 10 + ROW[Number(w)]; }
      const shownBefore = new Set(places.map((p) => p[0]));
      for (const w of m) {
        if (!/^\d+$/.test(w)) continue;
        for (const u of UNDER[Number(w)]) {
          if (shownBefore.has(String(u)) || !free(after, OVER, u)) continue;
          const c = after[u];
          pts += 4;
          if (c[0] === 'K' || places.some(([pw, pc]) => !m.includes(pw) && makes13(c, pc))) pts += 6;
        }
      }
      return pts + rnd() * 3;
    };
    let best = null, most = -1;
    for (const m of moves) { const x = worth(m); if (x > most) { most = x; best = m; } }
    return { type: 'move', cards: best };
  }

  const words = { cleared: 'Cleared' };

  return P.make({
    id: 'pyramid', name: 'Pyramid', since: '2026-12-08', defaults: { passes: 3 }, fit, deal, act, undo, canDraw, stuck, seen, choose, score: () => null, words,
    extra: { ROW, COL, OVER, open, makes13, say: (s, seat, move) => (move.type === 'move' ? (move.cards && move.cards.length === 1 ? 'Took a King' : 'Took a Pair') : move.type === 'draw' ? 'Turned the Stock' : move.type === 'giveUp' ? 'Gave Up' : 'Took a Move Back') },
  });
});
