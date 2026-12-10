// Gin Rummy, for two. Ten cards each and one turned up to start the discard pile. A turn is: draw
// a card (from the stock, or the top of the discard pile), then discard one. Melds are never laid
// on the table while the hand goes on: they stay in the hand until somebody knocks.
//
// Sets are three or four of a rank, runs three or more in one suit, the ace low only (A 2 3, never
// Q K A). Cards left out of the melds are deadwood: face cards 10, the ace 1, the rest their number.
// A player whose deadwood comes to 10 or less after their discard may knock: both hands go face up,
// each arranged to leave the least deadwood, and the defender lays off what they can on the
// knocker's melds. The knocker scores the difference; if the defender's count is as low or lower
// the defender scores it instead, with the undercut bonus. Knocking with no deadwood at all is gin:
// 25 and the defender's whole count, no laying off, and it can never be undercut.
//
// The first upcard is offered to the non-dealer, then the dealer; if both pass, the non-dealer
// draws from the stock. When only two stock cards are left and the player who drew the third-last
// discards without knocking, the hand is drawn: nobody scores and the same dealer deals again.
// Otherwise the winner of a hand deals the next, as Pagat gives the usual rule.
//
// The game goes to 100 (or 150 or 250). The player who gets there adds a game bonus of 100, each
// player 25 for every hand they won (the line or box bonus, which does not count towards the
// target), and one whose opponent scored nothing has their whole total doubled: a shutout, or
// schneider. Then, as Pagat has it, the higher total wins the game, by the difference.
//
// Settings: Big Gin (all eleven cards melded after the draw, knocked with no discard, for 31),
// Oklahoma (the first upcard's value is the most deadwood a player may knock with, an ace meaning
// gin only, and a spade upcard doubles the hand) and an undercut bonus of 10 in place of 25.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).gin = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const GIN = 25, BIG_GIN = 31, GAME = 100, BOX = 25;
  const TARGETS = [100, 150, 250], UNDERCUTS = [25, 10];
  const defaults = { target: 100, bigGin: false, oklahoma: false, undercut: 25 };

  function normalise(opts) {
    const o = Object.assign({}, defaults, opts || {});
    o.target = TARGETS.includes(Number(o.target)) ? Number(o.target) : defaults.target;
    o.undercut = UNDERCUTS.includes(Number(o.undercut)) ? Number(o.undercut) : defaults.undercut;
    o.bigGin = o.bigGin === true;
    o.oklahoma = o.oklahoma === true;
    o.players = 2;
    return o;
  }
  const seats = () => 2;

  function log(s, text) { s.log.push(text); if (s.log.length > 80) s.log.shift(); }
  const label = (c) => C.label(c);

  // ---------- cards and melds ----------
  // The ace is low and only low, so a card's place in a run is 1 (ace) to 13 (king).
  const RANKS = 'A23456789TJQK';
  const rank = (c) => RANKS.indexOf(c[0]) + 1;
  const worth = (c) => Math.min(10, rank(c));
  const total = (cards) => cards.reduce((t, c) => t + worth(c), 0);
  const cardAt = (r, suit) => RANKS[r - 1] + suit;
  const inOrder = (cards) => cards.slice().sort((a, b) => rank(a) - rank(b) || 'SHDC'.indexOf(a[1]) - 'SHDC'.indexOf(b[1]));

  // Every meld that can be made from these cards: each set of three or four of a rank (and each
  // three out of a four), and each stretch of three or more in a row in one suit.
  function candidates(cards) {
    const out = [], have = new Set(cards);
    const byRank = {};
    for (const c of cards) (byRank[c[0]] = byRank[c[0]] || []).push(c);
    for (const g of Object.values(byRank)) {
      if (g.length >= 3) out.push(g.slice());
      if (g.length === 4) g.forEach((_, i) => out.push(g.filter((__, j) => j !== i)));
    }
    for (const suit of C.SUITS) {
      for (let lo = 1; lo <= 11; lo++) {
        if (!have.has(cardAt(lo, suit))) continue;
        const run = [cardAt(lo, suit)];
        for (let r = lo + 1; r <= 13 && have.has(cardAt(r, suit)); r++) {
          run.push(cardAt(r, suit));
          if (run.length >= 3) out.push(run.slice());
        }
      }
    }
    return out;
  }
  const isSet = (m) => m.every((c) => c[0] === m[0][0]);
  const isMeld = (m) => m.length >= 3 && (isSet(m) ? m.length <= 4 && new Set(m.map((c) => c[1])).size === m.length
    : m.every((c) => c[1] === m[0][1]) && inOrder(m).every((c, i, a) => !i || rank(c) === rank(a[i - 1]) + 1));

  // Take cards out of a list. Returns the rest, or null if they are not all there.
  function without(list, cards) {
    const rest = list.slice();
    for (const c of cards) { const i = rest.indexOf(c); if (i < 0) return null; rest.splice(i, 1); }
    return rest;
  }

  // Every way of putting these cards into melds that cannot be bettered by adding another meld,
  // passed to visit(melds, deadwood) one at a time. Small enough for ten or eleven cards.
  function eachWay(cards, visit) {
    const cands = candidates(cards);
    const walk = (left, melds, dead) => {
      if (!left.length) return visit(melds, dead);
      const first = left[0];
      const fits = cands.filter((m) => m.includes(first) && without(left, m));
      for (const m of fits) walk(without(left, m), melds.concat([m]), dead);
      walk(left.slice(1), melds, dead.concat(first));
    };
    walk(inOrder(cards), [], []);
  }

  // The melds that leave the least deadwood: { melds, deadwood, points }.
  const memo = new Map();
  function arrange(cards) {
    const key = cards.slice().sort().join('');
    if (memo.has(key)) return memo.get(key);
    const cands = candidates(cards);
    const inner = new Map();
    const best = (left) => {
      if (!left.length) return { melds: [], deadwood: [], points: 0 };
      const k = left.join('');
      if (inner.has(k)) return inner.get(k);
      const first = left[0], rest = left.slice(1);
      const skip = best(rest);
      let res = { melds: skip.melds, deadwood: [first].concat(skip.deadwood), points: skip.points + worth(first) };
      for (const m of cands) {
        if (!m.includes(first)) continue;
        const after = without(left, m);
        if (!after) continue;
        const sub = best(after);
        if (sub.points < res.points) res = { melds: [m].concat(sub.melds), deadwood: sub.deadwood, points: sub.points };
      }
      inner.set(k, res);
      return res;
    };
    const res = best(inOrder(cards));
    if (memo.size > 5000) memo.clear();
    memo.set(key, res);
    return res;
  }
  const deadwood = (cards) => arrange(cards).points;

  // Laying off on the knocker's melds: any card that goes on the end of a run (and then any that go
  // on the end of that) or is the fourth of a set. A card may fit two melds (the 3♣ on a set of threes
  // or on the run 4♣ 5♣ 6♣), and where it goes decides what can follow it (the 2♣ only after the 3♣ is
  // on the run), so every choice is tried and the one leaving the least is kept. A few loose cards at
  // most, so the search is small. Returns { laid: [{ card, meld }], left }.
  function layOff(melds, cards) {
    const fits = (m, c) => (isSet(m) ? m.length < 4 && m[0][0] === c[0]
      : m[0][1] === c[1] && (rank(c) === rank(m[0]) - 1 || rank(c) === rank(m[m.length - 1]) + 1));
    let best = { laid: [], left: cards.slice(), points: total(cards) };
    const seen = new Set(); // the same cards on the same melds, reached in another order
    const go = (grown, left, laid) => {
      const key = grown.map((m) => m.join('')).join('|') + '/' + left.slice().sort().join('');
      if (seen.has(key)) return;
      seen.add(key);
      const points = total(left);
      if (points < best.points) best = { laid, left, points };
      for (const c of left) for (let i = 0; i < grown.length; i++) {
        if (!fits(grown[i], c)) continue;
        const next = grown.slice();
        next[i] = isSet(grown[i]) ? grown[i].concat(c) : inOrder(grown[i].concat(c));
        go(next, without(left, [c]), laid.concat({ card: c, meld: i }));
        if (best.points === 0) return;
      }
    };
    go(melds.map((m) => m.slice()), cards.slice(), []);
    return { laid: best.laid, left: best.left };
  }

  // The defender's answer to a knock: their own melds and what they lay off, together leaving the
  // least deadwood. Melds that leave more deadwood of their own can still come out ahead once cards
  // are laid off, so every way of melding is tried. After gin nothing may be laid off.
  function defend(cards, knockerMelds, gin) {
    if (gin) { const a = arrange(cards); return { melds: a.melds, deadwood: a.deadwood, points: a.points, laid: [] }; }
    let best = null;
    eachWay(cards, (melds, dead) => {
      const r = layOff(knockerMelds, dead), points = total(r.left);
      if (!best || points < best.points) best = { melds, deadwood: r.left, points, laid: r.laid };
    });
    return best;
  }

  // ---------- the game ----------

  const handName = (s) => 'Hand ' + s.handNo;
  const other = (seat) => 1 - seat;

  function create(opts, names, rng) {
    opts = normalise(opts);
    rng = rng || Math.random;
    const s = {
      game: 'gin', opts, names: names.slice(0, 2), n: 2, rng, log: [],
      scores: [0, 0], won: [0, 0], dealer: Math.floor(rng() * 2), handNo: 0,
      winners: null, final: null, totals: null,
    };
    deal(s);
    return s;
  }

  // What the first upcard says under Oklahoma: the most deadwood a knock may have (an ace: gin only),
  // and whether the hand counts double (a spade).
  function knockLimit(card, o) {
    if (!o.oklahoma) return 10;
    return card[0] === 'A' ? 0 : worth(card);
  }

  function deal(s) {
    s.handNo++;
    const deck = C.shuffle(C.deck(), s.rng);
    s.hands = [deck.splice(0, 10), deck.splice(0, 10)];
    s.upcard = deck.pop();
    s.discard = [s.upcard];
    s.stock = deck;
    s.limit = knockLimit(s.upcard, s.opts);
    s.double = s.opts.oklahoma && s.upcard[1] === 'S';
    s.taken = [[], []]; // cards each player took from the discard pile this hand, which the other saw them take
    s.handResult = null; s.auto = 0;
    s.phase = 'offer'; s.turn = other(s.dealer); s.passes = 0;
    s.firstDraw = false; // both passed the upcard: the non-dealer's draw is from the stock
    clearTurn(s);
    log(s, `${handName(s)}: ${s.names[s.dealer]} Deals, and the ${label(s.upcard)} Is Turned Up`);
    if (s.opts.oklahoma) {
      log(s, (s.limit ? `Knock With ${s.limit} or Less` : 'An Ace: Gin Only, No Knocking') + (s.double ? ', and a Spade: This Hand Counts Double' : ''));
    }
  }

  function clearTurn(s) {
    s.took = null; // the card taken from the discard pile this turn, which cannot be thrown straight back
    s.drew = null; // the card drawn this turn, shown only to the player who drew it
  }

  // Why this card cannot be the one thrown (or knocked with) this turn, or null if it can.
  function blocked(s, seat, card) {
    if (!s.hands[seat].includes(card)) return 'You Do Not Hold That Card';
    if (s.took === card) return 'You Cannot Discard the Card You Have Just Taken';
    return null;
  }

  function act(s, seat, a) {
    if (!['offer', 'draw', 'play'].includes(s.phase)) throw new Error('The Hand Is Over');
    if (seat !== s.turn) throw new Error('It Is Not Your Turn');
    const hand = s.hands[seat], name = s.names[seat], type = a && a.type;
    if (s.phase === 'offer') {
      if (type === 'pass') {
        s.passes++;
        log(s, `${name} Passes the ${label(s.upcard)}`);
        if (s.passes === 1) s.turn = s.dealer;
        else { s.turn = other(s.dealer); s.phase = 'draw'; s.firstDraw = true; }
        return;
      }
      if (type !== 'draw' || a.from !== 'discard') throw new Error('Take the Upcard or Pass');
    }
    if (type === 'draw') {
      if (s.phase === 'play') throw new Error('You Have Already Drawn');
      let card;
      if (a.from === 'discard') {
        if (s.firstDraw) throw new Error('Draw From the Stock: you both passed the upcard.');
        if (!s.discard.length) throw new Error('There Is No Card to Take');
        card = s.discard.pop(); s.took = card; s.taken[seat].push(card);
        log(s, s.phase === 'offer' ? `${name} Takes the Upcard, the ${label(card)}` : `${name} Takes the ${label(card)}`);
      } else {
        card = s.stock.pop();
        log(s, `${name} Draws`);
      }
      hand.push(card); s.drew = card; s.phase = 'play'; s.firstDraw = false;
      return;
    }
    if (s.phase !== 'play') throw new Error('Draw a Card First');
    if (type === 'discard') {
      const card = String(a.card || ''), why = blocked(s, seat, card);
      if (why) throw new Error(why);
      hand.splice(hand.indexOf(card), 1);
      s.discard.push(card);
      log(s, `${name} Discards the ${label(card)}`);
      clearTurn(s);
      // Two cards left in the stock and no knock: the hand is drawn.
      if (s.stock.length <= 2) return endDrawn(s);
      s.turn = other(seat); s.phase = 'draw';
      return;
    }
    if (type === 'knock') {
      if (a.big) {
        if (!s.opts.bigGin) throw new Error('This Table Does Not Play Big Gin');
        if (deadwood(hand)) throw new Error('Big Gin Needs All Eleven Cards in Melds');
        return knock(s, seat, null);
      }
      const card = String(a.card || ''), why = blocked(s, seat, card);
      if (why) throw new Error(why);
      const rest = without(hand, [card]), dw = deadwood(rest);
      if (dw > s.limit) {
        throw new Error(s.limit ? `You Cannot Knock Yet: your deadwood would come to ${dw}, and you can knock with ${s.limit} or less.` : 'This Hand Is Gin Only: knock with no deadwood at all.');
      }
      hand.splice(hand.indexOf(card), 1);
      s.discard.push(card);
      return knock(s, seat, card);
    }
    throw new Error('Unknown Move');
  }

  // A knock: both hands go face up and the hand is scored. card: the knocker's discard (none for Big Gin).
  function knock(s, seat, card) {
    const o = s.opts, def = other(seat), name = s.names[seat];
    const k = arrange(s.hands[seat]);
    const big = card === null, gin = k.points === 0;
    const d = defend(s.hands[def], k.melds, gin);
    const kind = big ? 'bigGin' : gin ? 'gin' : 'knock';
    let winner, points, bonus = 0, undercut = false;
    if (gin) { winner = seat; bonus = big ? BIG_GIN : GIN; points = d.points + bonus; }
    else if (k.points < d.points) { winner = seat; points = d.points - k.points; }
    else { winner = def; undercut = true; bonus = o.undercut; points = k.points - d.points + bonus; }
    if (s.double) points *= 2;
    const gained = [0, 0];
    gained[winner] = points;
    s.scores[winner] += points; s.won[winner]++;
    log(s, big ? `${name} Goes Big Gin` : gin ? `${name} Goes Gin` + (card ? ` and Discards the ${label(card)}` : '') : `${name} Knocks With ${k.points} and Discards the ${label(card)}`);
    if (d.laid.length) log(s, `${s.names[def]} Lays Off the ${d.laid.map((x) => label(x.card)).join(', ').replace(/, ([^,]*)$/, ' and $1')}`);
    if (undercut) log(s, `${s.names[def]} Undercuts With ${d.points}: ${points} Points`);
    else log(s, `${name} Scores ${points}${s.double ? ', Doubled for the Spade' : ''}`);
    const melds = [], dead = [], counts = [];
    melds[seat] = k.melds.map(inOrder); dead[seat] = inOrder(k.deadwood); counts[seat] = k.points;
    melds[def] = d.melds.map(inOrder); dead[def] = inOrder(d.deadwood); counts[def] = d.points;
    s.handResult = {
      kind, knocker: seat, winner, undercut, bonus, points, double: s.double, discard: card,
      melds, deadwood: dead, counts, laid: d.laid, gained, hands: s.hands.map((h) => inOrder(h)),
    };
    s.phase = 'handOver'; s.turn = null;
    clearTurn(s);
    if (s.scores[winner] >= o.target) finish(s, winner);
  }

  function endDrawn(s) {
    log(s, 'Two Cards Left in the Stock: The Hand Is Drawn, and Nobody Scores');
    s.handResult = {
      kind: 'draw', knocker: null, winner: null, undercut: false, bonus: 0, points: 0, double: s.double, discard: null,
      melds: s.hands.map((h) => arrange(h).melds.map(inOrder)), deadwood: s.hands.map((h) => inOrder(arrange(h).deadwood)),
      counts: s.hands.map(deadwood), laid: [], gained: [0, 0], hands: s.hands.map((h) => inOrder(h)),
    };
    s.phase = 'handOver'; s.turn = null;
    clearTurn(s);
  }

  // The target is reached: the bonuses go on, and a shutout doubles the total of the player who reached it.
  function finish(s, winner) {
    const loser = other(winner), box = s.won.map((w) => w * BOX), game = [0, 0];
    game[winner] = GAME;
    const shutout = s.scores[loser] === 0;
    const totals = s.scores.map((x, i) => x + box[i] + game[i]);
    if (shutout) totals[winner] *= 2;
    // As Pagat has it, the higher total after the bonuses wins, by the difference: the box bonuses
    // can carry a player who did not reach the target past one who did. Equal totals are a draw.
    const top = Math.max(...totals), winners = [0, 1].filter((i) => totals[i] === top);
    s.final = { points: s.scores.slice(), box, game, shutout, totals, reached: winner, margin: Math.abs(totals[0] - totals[1]) };
    s.totals = totals;
    s.winners = winners;
    s.phase = 'gameOver';
    log(s, `${s.names[winner]} Reaches ${s.opts.target}` + (shutout ? ': A Shutout, and the Total Is Doubled' : ''));
    if (winners.length > 1) log(s, `The Game Is Drawn, ${top} Each`);
    else log(s, `${s.names[winners[0]]} Wins the Game by ${s.final.margin}, ${top} to ${totals[other(winners[0])]}`);
  }

  function advance(s) { s.auto = 0; }

  function next(s) {
    if (s.phase !== 'handOver') return;
    // The winner of a hand deals the next; after a drawn hand the same dealer deals again.
    if (s.handResult && s.handResult.winner != null) s.dealer = s.handResult.winner;
    deal(s);
  }

  const pending = (s) => (['offer', 'draw', 'play'].includes(s.phase) && s.turn != null ? [s.turn] : []);

  function view(s, seat) {
    const mine = seat === 0 || seat === 1, myTurn = mine && s.turn === seat, playing = s.phase === 'play';
    return {
      game: 'gin', phase: s.phase, opts: s.opts, n: 2, handNo: s.handNo, dealer: s.dealer, turn: s.turn,
      hand: mine ? s.hands[seat] : [], counts: s.hands.map((h) => h.length),
      scores: s.scores, won: s.won,
      stock: s.stock.length, top: s.discard.length ? s.discard[s.discard.length - 1] : null, pile: s.discard.length,
      upcard: s.upcard, limit: s.limit, double: s.double, firstDraw: s.firstDraw, passes: s.passes,
      took: playing ? s.took : null, drew: myTurn && playing ? s.drew : null,
      handResult: s.handResult, winners: s.winners || null, final: s.final || null,
      log: s.log.slice(-40),
    };
  }

  // ---------- the computer ----------
  // It sees what a player at the table sees: its own hand, every card thrown, and which discards
  // the other player took.

  // Cards it has not seen anywhere, which may yet come from the stock (or be in the other hand).
  function unseen(s, seat) {
    const seen = new Set(s.hands[seat].concat(s.discard, s.taken[other(seat)]));
    return new Set(C.deck().filter((c) => !seen.has(c)));
  }

  // How promising ten cards are, lower being better: the deadwood, less something for each unseen
  // card that would turn two loose cards into a meld or add to a meld already held.
  function rate(cards, live) {
    const a = arrange(cards), dead = a.deadwood;
    let outs = 0;
    const counts = (list) => list.filter((c) => c && live.has(c)).length;
    for (let i = 0; i < dead.length; i++) for (let j = i + 1; j < dead.length; j++) {
      const x = dead[i], y = dead[j];
      if (x[0] === y[0]) outs += counts(C.SUITS.filter((u) => u !== x[1] && u !== y[1]).map((u) => x[0] + u));
      else if (x[1] === y[1]) {
        const lo = Math.min(rank(x), rank(y)), hi = Math.max(rank(x), rank(y)), at = (r) => (r >= 1 && r <= 13 ? cardAt(r, x[1]) : null);
        if (hi - lo === 1) outs += counts([at(lo - 1), at(hi + 1)]);
        else if (hi - lo === 2) outs += counts([at(lo + 1)]);
      }
    }
    for (const m of a.melds) {
      if (isSet(m)) { if (m.length === 3) outs += 0.5 * counts(C.SUITS.map((u) => m[0][0] + u)); }
      else outs += 0.5 * counts([rank(m[0]) > 1 ? cardAt(rank(m[0]) - 1, m[0][1]) : null, rank(m[m.length - 1]) < 13 ? cardAt(rank(m[m.length - 1]) + 1, m[0][1]) : null]);
    }
    return a.points - 0.8 * Math.min(outs, 10);
  }

  // A card the other player seems to be collecting: one of a rank, or next to a card in a suit,
  // that they took from the discard pile.
  const feeds = (s, seat, c) => s.taken[other(seat)].some((t) => t[0] === c[0] || (t[1] === c[1] && Math.abs(rank(t) - rank(c)) <= 2));

  // The best card to throw from eleven: { card, score }.
  function pickDiscard(s, seat) {
    const hand = s.hands[seat], live = unseen(s, seat);
    let best = null;
    for (const c of new Set(hand)) {
      if (c === s.took) continue;
      const score = rate(without(hand, [c]), live) + (feeds(s, seat, c) ? 3 : 0) - worth(c) * 0.05;
      if (!best || score < best.score) best = { card: c, score };
    }
    return best;
  }

  // Is the top discard worth taking? When it goes straight into a meld, or makes the hand clearly better.
  function wantsTop(s, seat) {
    const top = s.discard[s.discard.length - 1], hand = s.hands[seat];
    if (!top || s.firstDraw) return false;
    const live = unseen(s, seat);
    let after = null;
    for (const c of new Set(hand)) {
      const rest = without(hand.concat(top), [c]);
      const score = rate(rest, live);
      if (!after || score < after.score) after = { score, rest };
    }
    const melded = arrange(after.rest).melds.some((m) => m.includes(top));
    if (melded && deadwood(after.rest) < deadwood(hand)) return true;
    return rate(hand, live) - after.score >= 6 && worth(top) <= 4;
  }

  // Knock now? Always for gin. Otherwise early in a hand any knock will do, and the longer the hand
  // goes on, the lower the deadwood had better be, since the other hand will be tidier by then.
  function knockWith(s, seat) {
    const hand = s.hands[seat];
    let best = null;
    for (const c of new Set(hand)) {
      if (c === s.took) continue;
      const dw = deadwood(without(hand, [c]));
      if (!best || dw < best.dw || (dw === best.dw && worth(c) > worth(best.card))) best = { card: c, dw };
    }
    if (!best || best.dw > s.limit) return null;
    if (best.dw === 0) return best.card;
    const drawn = 31 - s.stock.length; // cards drawn from the stock this hand, by both players
    const last = s.stock.length <= 2;    // a discard now ends the hand drawn
    const dare = last ? s.limit : drawn <= 6 ? s.limit : drawn <= 12 ? 7 : drawn <= 18 ? 4 : 2;
    return best.dw <= dare ? best.card : null;
  }

  function bot(s, seat) {
    if (s.phase === 'offer') return wantsTop(s, seat) ? { type: 'draw', from: 'discard' } : { type: 'pass' };
    if (s.phase === 'draw') return { type: 'draw', from: wantsTop(s, seat) ? 'discard' : 'stock' };
    if (s.opts.bigGin && deadwood(s.hands[seat]) === 0) return { type: 'knock', big: true };
    const k = knockWith(s, seat);
    if (k) return { type: 'knock', card: k };
    return { type: 'discard', card: pickDiscard(s, seat).card };
  }

  // What is played for someone who has run out of time: pass the upcard, draw from the stock, and
  // throw the card the computer would (but never knock for them).
  function idleMove(s, seat) {
    if (s.phase === 'offer') return { type: 'pass' };
    if (s.phase === 'draw') return { type: 'draw', from: 'stock' };
    return { type: 'discard', card: pickDiscard(s, seat).card };
  }

  function say(s, seat, a) {
    if (a.type === 'pass') return 'Passed the Upcard';
    if (a.type === 'draw') return a.from === 'discard' ? 'Took the Top Discard' : 'Drew a Card';
    if (a.type === 'discard') return 'Discarded the ' + label(a.card);
    if (a.type === 'knock') return a.big ? 'Went Big Gin' : 'Knocked';
    return null;
  }

  return {
    id: 'gin', name: 'Gin Rummy', minPlayers: 2, maxPlayers: 2, defaults, normalise, seats,
    create, act, advance, next, pending, view, bot, idleMove, say, handName,
    arrange, deadwood, defend, layOff, candidates, isMeld, worth, rank, label, knockLimit,
    GIN, BIG_GIN, GAME, BOX,
  };
});
