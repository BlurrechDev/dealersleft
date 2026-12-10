// Shared card helpers. A card is a two-character string: rank + suit, e.g. "QS", "TH", "2C".
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.CT = root.CT || {}).cards = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SUITS = ['C', 'D', 'H', 'S'];
  const RANKS = '23456789TJQKA';
  const SYM = { C: '♣', D: '♦', H: '♥', S: '♠', N: 'NT' };
  const RANK_NAME = { T: '10', J: 'J', Q: 'Q', K: 'K', A: 'A' };
  const RANK_WORD = {
    2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight',
    9: 'Nine', 10: 'Ten', 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace',
  };

  const rv = (card) => RANKS.indexOf(card[0]) + 2; // 2..14
  const suitOf = (card) => card[1];
  const label = (card) => (RANK_NAME[card[0]] || card[0]) + SYM[card[1]];

  // One pack, or several shuffled together (Shed and Rummy for a crowd, Kalooki). Two of the same
  // card are the same string: the games count them, as a hand can hold both.
  function deck(packs) {
    const d = [];
    for (let k = 0; k < (packs || 1); k++) for (const s of SUITS) for (const r of RANKS) d.push(r + s);
    return d;
  }

  function shuffle(arr, rng) {
    rng = rng || Math.random;
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // Deterministic generator for tests and replays.
  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Sort for display: suits in the given order, high cards first within a suit.
  function sortHand(cards, order) {
    order = order || 'SHCD';
    return cards.sort((a, b) =>
      order.indexOf(a[1]) - order.indexOf(b[1]) || rv(b) - rv(a));
  }

  // trick: [{seat, card}] in play order. Returns the winning entry.
  function trickWinner(trick, trump) {
    let best = trick[0];
    for (let i = 1; i < trick.length; i++) {
      if (beats(trick[i].card, best.card, trump)) best = trick[i];
    }
    return best;
  }

  // Does `card` beat `best`, the card currently winning the trick?
  function beats(card, best, trump) {
    if (card[1] === best[1]) return rv(card) > rv(best);
    return !!trump && card[1] === trump;
  }

  // A claim: can the hand on lead take every trick left, whatever the others hold? Worked out from
  // what that player can see (their hand and the cards played) and nothing else. Trumps outstanding
  // are drawn first, so there must be enough to draw them all; then in each suit the cards are led
  // from the top. A card wins if it beats every card of its suit not yet seen, or if the others must
  // have run out of the suit by then: anyone holding it has to follow, so each lead takes at least
  // one of them. `trumpsFirst` false: trumps may not be led yet (Singapore, before they are broken).
  function winsAll(hand, played, trump, trumpsFirst) {
    const gone = new Set(hand.concat(played));
    const others = deck().filter((c) => !gone.has(c));
    const ranks = (cards, su) => cards.filter((c) => c[1] === su).map(rv).sort((a, b) => b - a);
    if (trump) {
      const theirs = others.filter((c) => c[1] === trump).length, mine = hand.filter((c) => c[1] === trump).length;
      const side = hand.length > mine;
      if (theirs && side && (mine < theirs || trumpsFirst === false)) return false;
    }
    for (const su of SUITS) {
      const mine = ranks(hand, su), theirs = ranks(others, su);
      for (let i = 0; i < mine.length && i < theirs.length; i++) if (mine[i] < theirs[0]) return false;
    }
    return true;
  }

  const lowest = (cards) => cards.reduce((a, b) => (rv(b) < rv(a) ? b : a));
  const highest = (cards) => cards.reduce((a, b) => (rv(b) > rv(a) ? b : a));

  // The day a daily game belongs to, as 2026-12-06: the date where the player is, so that the new
  // one arrives at their own midnight. The page says what the date is there, and it is believed
  // as far as it could be true: clocks around the world run from twelve hours behind Greenwich to
  // fourteen ahead, so a date outside that span is not today anywhere. Then, or with no date
  // given, it is the date in Greenwich.
  //
  // A previous day's game can be asked for again, back to the day the game began (`since`): never
  // a day that has not come yet anywhere.
  const DAY = /^\d{4}-\d\d-\d\d$/;
  const dayAt = (now, hours) => new Date((now == null ? Date.now() : now) + hours * 3600000).toISOString().slice(0, 10);
  const realDay = (day) => { try { return new Date(day + 'T00:00:00Z').toISOString().slice(0, 10) === day; } catch (e) { return false; } };
  function dayFor(asked, now, since) {
    if (typeof asked !== 'string' || !DAY.test(asked) || asked > dayAt(now, 14)) return dayAt(now, 0);
    if (asked >= dayAt(now, -12)) return asked;
    return since && asked >= since && realDay(asked) ? asked : dayAt(now, 0);
  }
  // Is this day over everywhere? A game of such a day is one played again, after the day.
  // Every daily deal counts down, 3, 2, 1, and Go, before its clock starts and a card may move.
  const COUNT_MS = 3000;
  // While it counts down a view sends no card face up: each card on show goes as DOWN, a face-down
  // card, in its own place, so the table is drawn the same and nobody can read the deal before Go.
  const DOWN = '--';
  const hide = (cards) => cards.map((c) => (c == null ? c : DOWN));
  const pastDay = (day, now) => typeof day === 'string' && day < dayAt(now, -12);
  // What a day's deal is shuffled from: the date, which is all there is to it in a browser. But this
  // code is sent to every browser, so a deal that came from the date alone could be laid out and
  // solved by anybody before Go. A server therefore adds something only it knows (see dayKeys in
  // server.js): everybody playing there still gets the same deal, and nobody can work it out first.
  let keyOf = null;
  const dayKey = (day) => (keyOf ? String(keyOf(day)) : day);
  const dayKeys = (f) => { keyOf = typeof f === 'function' ? f : null; };

  // A day's deal is looked for once and kept (see dailyDeck in the patience games). Looking is real
  // work, a tenth of a second and more for a Spider day, so a deal once found is never thrown away
  // with the rest to be found again: the days asked for most lately are kept, a year and more of
  // them, and past that the one longest unasked for goes, by itself.
  const DEALS_KEPT = 400;
  function dealsKept(most) {
    const kept = new Map(); // day -> the deal, the one asked for longest ago first
    most = most || DEALS_KEPT;
    return {
      has: (day) => kept.has(day),
      get(day) {
        const deal = kept.get(day);
        if (deal) { kept.delete(day); kept.set(day, deal); }
        return deal || null;
      },
      set(day, deal) {
        kept.delete(day);
        kept.set(day, deal);
        while (kept.size > most) kept.delete(kept.keys().next().value);
        return deal;
      },
      get size() { return kept.size; },
    };
  }
  // Every day's deal is one the computer has got out. Should none of a day's shuffles come out, the
  // first is dealt as it is, unchecked, and whoever is listening is told which game and which day:
  // the server listens (server.js) and puts a line in its log. A page has nobody listening.
  const heard = { unchecked: null };
  function unchecked(game, day) { if (typeof heard.unchecked === 'function') heard.unchecked(game, day); }
  const onUnchecked = (tell) => { heard.unchecked = tell; };

  // A player who has not given a name plays as "You", and a log line written for a name then reads
  // "You Discards the 9♥". Put the verb after "You" in the right form, and "Their" with it in that line.
  const YOU_VERB = { Has: 'Have', Is: 'Are', Was: 'Were', Does: 'Do', Goes: 'Go' };
  function youLine(text) {
    if (!/\bYou\b/.test(text)) return text;
    let out = text.replace(/\bYou ([A-Z][a-z]+)\b/g, (all, w) => {
      if (YOU_VERB[w]) return 'You ' + YOU_VERB[w];
      if (/ies$/.test(w)) return 'You ' + w.slice(0, -3) + 'y';
      if (/(ss|sh|ch|x|z)es$/.test(w)) return 'You ' + w.slice(0, -2);
      if (/[^su]s$/.test(w)) return 'You ' + w.slice(0, -1);
      return all;
    });
    out = out.replace(/\bYou['’]s\b/g, 'Your');
    // "Nobody Bid: You Keep or Swap": the second verb of a pair after You.
    out = out.replace(/(\bYou [A-Z][a-z]+ (?:or|and) )(Is|Has|Was|Takes|Swaps|Gets|Wins|Keeps|Pays|Goes|Leads|Misses|Draws|Picks)\b/g,
      (all, pre, w) => pre + (YOU_VERB[w] || (/(ss|sh|ch|x|z)es$/.test(w) ? w.slice(0, -2) : w.slice(0, -1))));
    if (/^You /.test(out)) {
      out = out.replace(/\bTheir\b/g, 'Your');
      // A second verb with the same subject: "You Bet 10 and Are All-In", "You Play the J♥: Take the Jack of Hearts".
      out = out.replace(/(: | and | or )(Is|Has|Was|Takes|Swaps|Gets|Wins|Keeps|Pays|Goes|Leads|Misses|Draws|Picks)\b/g,
        (all, pre, w) => pre + (YOU_VERB[w] || (/(ss|sh|ch|x|z)es$/.test(w) ? w.slice(0, -2) : w.slice(0, -1))));
    }
    return out;
  }
  // The same through a whole log, in place; a line already put right stays as it is.
  function youLog(log) { if (Array.isArray(log)) for (let i = 0; i < log.length; i++) if (typeof log[i] === 'string') log[i] = youLine(log[i]); }

  return { SUITS, RANKS, SYM, RANK_WORD, rv, suitOf, label, deck, shuffle, seeded, sortHand, trickWinner, beats, winsAll, lowest, highest, dayFor, pastDay, dayKey, dayKeys, dealsKept, unchecked, onUnchecked, COUNT_MS, DOWN, hide, youLine, youLog };
});
