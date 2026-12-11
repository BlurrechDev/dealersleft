// Shed: get rid of every card. Each player has three face-down cards, three face-up on top of
// them, and a hand of three kept topped up from the stock. Cards are played to one pile, equal to
// or higher than the card on top; a player who cannot play picks the pile up. Once the stock and
// the hand are gone the face-up cards are played, then the face-down ones, unseen. The last player
// left holding cards is the Shed.
// Always true: a 2 goes on anything and lets anything follow, a 10 burns the pile, and four of a
// kind burns the pile. The rest are options. "House Rules" is one fixed set
// of them; "Standard" is the game as it is most often written up online (as Wikipedia has it;
// Pagat's stuck player adds a face-up card to the pile taken up): no other power cards, the lowest card starts, and a player may pick the pile up
// even when they could play.
// One deck deals nine cards to each of up to five players (twelve, four of each, to four). More
// play with two decks shuffled together, as people do, and a smaller table may choose two for a
// longer game. Two of the same card are then the same string, so cards are counted, never just
// looked for.
// Every setting added after the first ones keeps its old meaning when it is missing, since a game
// saved before it was added has none: an 8 that is true still skips, a Jack that is true still
// reverses, and no `ten`, `jokers`, `dealt` or `jump` is the game as it always was.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cards.js'));
  else (root.CT = root.CT || {}).shed = factory(root.CT.cards);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const PRESETS = {
    // 3 copies the card beneath and what it does, 7 makes the next player go lower, 8 is miss a go,
    // a Jack changes direction, and a player stuck on their face-up cards takes the ones they tried.
    // A player made to miss a go has ten seconds to challenge it with an 8 (or a copying 3) of their own.
    // seven: true (7 or lower), 'under' (lower than 7) or false. eight: true (miss a go), 'see'
    // (see-through) or false. jack, the card that changes direction: true (Jacks), '9' or false.
    house: { three: 'power', seven: true, eight: true, challenge: true, jack: true, stack: true, burnAgain: true, threeBurn: false, swap: true, first: 'left', takeUp: true, mustPlay: true, ten: 'any', jokers: 'none', dealt: 3, jump: false },
    standard: { three: 'none', seven: false, eight: false, challenge: false, jack: false, stack: true, burnAgain: true, threeBurn: false, swap: true, first: 'lowest', takeUp: false, mustPlay: false, ten: 'any', jokers: 'none', dealt: 3, jump: false },
  };
  const GRACE = 10000; // how long a missed go may be challenged, in milliseconds
  const JUMP = 4000;   // how long the others have to jump in on a card just played
  const JOKER = 'XX';
  const MAX = 8;       // players, with two decks
  const ONE_DECK = 5;  // the most one deck deals to: nine cards each (four, with twelve each)
  // The decks a table of this many needs, given the rules (`o`: four cards each need more). Jokers
  // change nothing: two more cards would just deal six exactly, with no stock. (Decks are not part
  // of a preset: a preset is how the cards behave, and the number of decks goes with the players.)
  const decksFor = (players, o) => (players > (o && o.dealt === 4 ? ONE_DECK - 1 : ONE_DECK) ? 2 : 1);
  // The settings, besides the players and Decks, that change how many decks are needed (see deckChoice in room.js).
  const deckKeys = ['dealt'];
  const BASE = { style: 'house', players: 4, decks: 1 };
  const defaults = Object.assign({}, BASE, PRESETS.house);

  // ---------- which card does what ----------
  // Each thing a card can do, and the rank that does it at the usual table. The everyday settings
  // (Threes, Sevens, Eights, Change Direction) turn these on and off on their usual cards. A table
  // may instead give each rank any one of them, or none (`ranks`, set in Advanced Rules): thirteen
  // letters, one for each rank from 2 to Ace, each a letter of CODES or '-' for an ordinary card
  // ("rc---ls-bd---" is House Rules). An effect may be on several ranks, or on none, but every game
  // needs a card that goes on anything and a card that burns. A lowering card sends the next player
  // to that card or lower ('l', lower) or lower than it ('u', under), each card as it is set, so 7s
  // may take the same or lower at a table where 6s take lower only. Then the Threes setting only
  // says how the copying cards copy (the card, or what it does too); the Sevens setting gives way.
  // (Tables set up before this said it the other way round, seven characters, a rank or '-' for
  // each of EFFECTS in order, as "2T378-J", with the Sevens setting saying how low: those are read
  // as they were and put the new way.)
  const EFFECTS = ['reset', 'burn', 'copy', 'lower', 'skip', 'see', 'reverse'];
  const POWERS = ['reset', 'burn', 'copy', 'lower', 'under', 'skip', 'see', 'reverse']; // every power a card can have, in the order they are listed
  const CODES = { reset: 'r', burn: 'b', copy: 'c', lower: 'l', under: 'u', skip: 's', see: 'v', reverse: 'd' };
  const OF_CODE = Object.fromEntries(Object.entries(CODES).map(([k, c]) => [c, k]));
  const USUAL = { reset: '2', burn: 'T', copy: '3', lower: '7', under: '7', skip: '8', see: '8', reverse: 'J' };
  const lowers = (k) => k === 'lower' || k === 'under'; // a power that sends the next player lower
  const NEEDED = ['reset', 'burn']; // without a card that goes on anything, or one that burns, a game can go round for ever
  // A table's ranks the new way, from either way of writing them, or null if they are neither.
  function asCodes(r) {
    if (typeof r !== 'string') return null;
    if (r.length === C.RANKS.length) return [...r].every((c) => c === '-' || OF_CODE[c]) ? r : null;
    if (r.length !== EFFECTS.length || ![...r].every((c) => c === '-' || C.RANKS.includes(c))) return null;
    const out = Array(C.RANKS.length).fill('-');
    for (let i = 0; i < EFFECTS.length; i++) {
      if (r[i] === '-') continue;
      const at = C.RANKS.indexOf(r[i]);
      if (out[at] !== '-') return null; // (one rank doing two things was never playable)
      out[at] = CODES[EFFECTS[i]];
    }
    return out.join('');
  }
  // A table's ranks the new way, with the Sevens setting read into them where they were set the old
  // way (Lower Than 7 then made every lowering card send the next player lower than itself).
  const codesOf = (o) => {
    const c = asCodes(o.ranks);
    return c && o.ranks.length === EFFECTS.length && o.seven === 'under' ? c.replace(/l/g, CODES.under) : c;
  };
  // Why a set of ranks cannot be played, in a few words, or null if it can.
  function checkRanks(r) {
    const codes = asCodes(r);
    if (!codes) return 'Not a Set of Card Effects';
    for (const k of NEEDED) if (!codes.includes(CODES[k])) return k === 'reset' ? 'A Card Must Go on Anything' : 'A Card Must Burn the Pile';
    if (lowers(OF_CODE[codes[0]])) return 'Nothing Is Lower Than a 2';
    return null;
  }
  // What the cards do at this table (`o` normalised). by: each rank that does something, and what
  // (a rank missing does nothing). Each effect: the ranks that have it, lowest first, none if
  // empty. copyAll: the copying cards copy what the card beneath does as well as its value.
  function effects(o) {
    const codes = codesOf(o);
    const by = {};
    if (codes) [...codes].forEach((c, i) => { if (c !== '-') by[C.RANKS[i]] = OF_CODE[c]; });
    else {
      by['2'] = 'reset'; by.T = 'burn';
      if (o.three !== 'none') by['3'] = 'copy';
      if (o.seven) by['7'] = o.seven === 'under' ? 'under' : 'lower';
      if (o.eight === true) by['8'] = 'skip'; else if (o.eight === 'see') by['8'] = 'see';
      if (o.jack) by[o.jack === '9' ? '9' : 'J'] = 'reverse';
    }
    const f = { by, copyAll: codes ? o.three !== 'value' : o.three === 'power' };
    for (const k of POWERS) f[k] = [...C.RANKS].filter((r) => by[r] === k);
    return f;
  }
  // The table's effects as thirteen letters, whichever way they were set.
  const ranksOf = (o) => { const f = effects(normalise(o)); return [...C.RANKS].map((r) => (f.by[r] ? CODES[f.by[r]] : '-')).join(''); };
  // The everyday settings, each way they can be set, and the effects each puts on the cards.
  const EVERYDAY = [];
  for (const three of ['power', 'value', 'none']) for (const seven of [true, 'under', false]) for (const eight of [true, 'see', false]) for (const jack of [true, '9', false]) {
    const plain = { three, seven, eight, jack };
    EVERYDAY.push([plain, [...C.RANKS].map((r) => { const k = effects(plain).by[r]; return k ? CODES[k] : '-'; }).join('')]);
  }
  // Rules with `ranks` that the everyday settings can say as well are put that way, so that they
  // can match a rule set again: the effects on their usual cards, with 8s skipping or see-through.
  // Ranks that cannot be played are dropped; the old way of writing them is put the new way.
  function canon(opts) {
    const r = opts.ranks;
    if (r === undefined) return opts;
    if (checkRanks(r)) { const o = Object.assign({}, opts); delete o.ranks; return o; }
    const codes = codesOf(opts), match = EVERYDAY.find(([, c]) => c === codes);
    const o = Object.assign({}, opts);
    if (!match) { o.ranks = codes; return o; }
    delete o.ranks;
    // (How copying cards copy is kept as it was set, where there are any.)
    const [plain] = match;
    o.three = plain.three === 'none' ? 'none' : opts.three === 'value' ? 'value' : 'power';
    o.seven = plain.seven;
    o.eight = plain.eight;
    o.jack = plain.jack;
    return o;
  }
  // Settings only Advanced Rules sets: a table with any of them is no rule set's.
  const ADVANCED = ['ranks'];
  const bespoke = (opts) => typeof normalise(opts).ranks === 'string';

  function normalise(opts) {
    opts = opts || {};
    const o = Object.assign({}, BASE, PRESETS[opts.style] || PRESETS.house, opts);
    o.players = Math.max(2, Math.min(MAX, Math.round(Number(o.players)) || BASE.players));
    o.dealt = Number(o.dealt) === 4 ? 4 : 3;
    // A game saved before there was a choice has no decks: it was one.
    o.decks = Math.max(decksFor(o.players, o), Number(o.decks) === 2 ? 2 : 1);
    // What the player chose on the new-game page themselves, kept so that the page can put it
    // back when fewer players no longer need two (see deckChoice in room.js).
    if (o.decksChosen !== 1 && o.decksChosen !== 2) delete o.decksChosen;
    if (!['power', 'value', 'none'].includes(o.three)) o.three = 'power';
    if (!['left', 'lowest'].includes(o.first)) o.first = 'left';
    // Three settings were on or off before they had a third choice: true is still what it was.
    const third = { seven: 'under', eight: 'see', jack: '9' };
    for (const k of ['seven', 'eight', 'challenge', 'jack', 'stack', 'burnAgain', 'threeBurn', 'swap', 'takeUp', 'mustPlay']) o[k] = third[k] && o[k] === third[k] ? o[k] : o[k] === true;
    if (o.ten !== 'notFace') o.ten = 'any';
    if (!['reverse', 'take'].includes(o.jokers)) o.jokers = 'none';
    o.jump = o.jump === 'same' ? 'same' : false;
    // Effects given to other cards: refused whole if they cannot be played, and then the table is the
    // everyday settings'. Kept, the rules are no rule set's own.
    if (o.ranks !== undefined) { if (checkRanks(o.ranks)) delete o.ranks; else { o.ranks = codesOf(o); o.style = 'custom'; } }
    const f = effects(o);
    if (!f.copy.length) o.threeBurn = false;
    if (!f.skip.length) o.challenge = false;
    return o;
  }
  const seats = (opts) => normalise(opts).players;

  const val = (rank) => C.RANKS.indexOf(rank) + 2;
  const label = (c) => (c === JOKER ? 'Joker' : C.label(c));
  const labels = (cards) => {
    const t = cards.map(label);
    return t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t[t.length - 1] : t[0];
  };
  // A rank in words, as a sentence would have it: "a 6", "an 8", "an Ace", "a Joker".
  const rankName = (r) => (r === 'X' ? 'a Joker' : r === 'A' ? 'an Ace' : r === '8' ? 'an 8' : 'a ' + (r === 'T' ? '10' : { J: 'Jack', Q: 'Queen', K: 'King' }[r] || r));
  // A rank in the plural, as a heading would have it: "8s", "10s", "Jacks".
  const ranksName = (r) => ({ T: '10s', J: 'Jacks', Q: 'Queens', K: 'Kings', A: 'Aces', X: 'Jokers' }[r] || r + 's');
  const cardsText = (x) => `${x} Card${x === 1 ? '' : 's'}`;
  // Several ranks in words: "an 8", "an 8 or a 5".
  const ranksText = (list) => list.map(rankName).join(' or ');
  function log(s, text) { s.log.push(text); if (s.log.length > 80) s.log.shift(); }

  function create(opts, names, rng) {
    opts = normalise(opts);
    rng = rng || Math.random;
    // Two Jokers come with each deck: four with two decks.
    const jokers = opts.jokers !== 'none' ? new Array(2 * opts.decks).fill(JOKER) : [];
    const n = names.length, k = opts.dealt, deck = C.shuffle(C.deck(opts.decks).concat(jokers), rng);
    const s = {
      game: 'shed', opts, names: names.slice(), n, rng,
      dealer: Math.floor(rng() * n), dir: 1,
      down: names.map(() => deck.splice(0, k)),
      up: names.map(() => deck.splice(0, k)),
      hands: names.map(() => deck.splice(0, k)),
      stock: deck, pile: [], burnt: 0,
      ready: names.map(() => !opts.swap), out: [], shed: null, winners: null,
      last: null, turn: null, grace: null, graceNo: 0, jump: null, jumpNo: 0, log: [],
    };
    if (opts.swap) { s.phase = 'swap'; log(s, 'Swap Cards Between Your Hand and Your Face-Up Cards'); } else begin(s);
    return s;
  }

  function begin(s) {
    s.phase = 'play';
    // Where each card lies on the table from here on: a card that is played leaves a gap, as it
    // would with real cards, and the others stay where they are.
    s.laid = s.up.map((u) => u.slice());
    s.under = s.down.map((d) => d.slice());
    let first = (s.dealer + 1) % s.n;
    if (s.opts.first === 'lowest') {
      // The lowest ordinary card starts: a 3 showing face up, failing that a 3 in a hand, then
      // the same for a 4 and so on. Nearest the dealer's left on a tie.
      const order = s.names.map((_, k) => (s.dealer + 1 + k) % s.n);
      const holds = (cards, r) => cards.some((c) => c[0] === r && !isWild(s, c));
      for (const r of C.RANKS) {
        const seat = order.find((i) => holds(s.up[i], r)), inHand = order.find((i) => holds(s.hands[i], r));
        if (seat != null || inHand != null) { first = seat != null ? seat : inHand; break; }
      }
    }
    s.turn = first;
    log(s, `${s.names[first]} Plays First`);
  }

  // ---------- what may be played ----------

  const fx = (s) => effects(s.opts);
  const copies = (s) => fx(s).copy.length > 0;
  // The cards the next player looks straight through, to play on the card beneath: 3s that copy,
  // 8s that are see-through, and Jokers that change direction. A 3 copies what the card does too
  // where the setting says so; an 8 or a Joker is simply not there, so a 7 beneath one still
  // sends the next player lower. Jokers that make the next player take the pile never stay on it.
  const does = (s, rank) => fx(s).by[rank] || null; // what a rank does here: an effect, or nothing
  const seeThrough = (s, rank) => { const k = does(s, rank); return k === 'copy' || k === 'see' || (rank === 'X' && s.opts.jokers !== 'take'); };
  const isWild = (s, card) => { const k = does(s, card[0]); return k === 'reset' || k === 'burn' || card === JOKER || seeThrough(s, card[0]); };
  const PICTURES = 'JQK';

  // The card the next play has to answer: the top of the pile, looking through any cards that are
  // seen through. `direct` is false when there is anything on top of it; `copied` is true when a 3
  // that copies the value only lies on it, which takes away what it does.
  function topOf(s) {
    let copied = false;
    const f = fx(s);
    for (let i = s.pile.length - 1; i >= 0; i--) {
      const r = s.pile[i][0];
      if (seeThrough(s, r)) { if (f.by[r] === 'copy' && !f.copyAll) copied = true; continue; }
      return { rank: r, direct: i === s.pile.length - 1, copied };
    }
    return null;
  }
  // Must the next card be lower (than the 7, or that or lower)?
  function goLower(s) {
    const t = topOf(s);
    return !!t && lowers(does(s, t.rank)) && !t.copied;
  }
  const lowerOnly = (s) => does(s, topOf(s).rank) === 'under'; // lower than the card on top, not that or lower
  const lowest = (s) => val(topOf(s).rank) - (lowerOnly(s) ? 1 : 0); // the highest card that goes on the lowering card on top
  function canPlay(s, card) {
    const t = topOf(s), f = fx(s), reset = t && f.by[t.rank] === 'reset' && !t.copied;
    // Tens restricted: a 10 burns, but not on a Jack, Queen or King.
    if (f.by[card[0]] === 'burn' && s.opts.ten === 'notFace' && t && !reset && PICTURES.includes(t.rank)) return false;
    if (isWild(s, card)) return true;
    if (!t || reset) return true; // a card copied for its value only is just that value
    return goLower(s) ? val(card[0]) <= lowest(s) : val(card[0]) >= val(t.rank);
  }

  // Four of a kind on top of the pile: four of the same card lying strictly one after another, so
  // a 3 among them, copying or not, breaks them up. (Four 3s in a row are four of a kind.) The
  // option `threeBurn` instead lets a copying 3 stand in as one of the four, as the card it
  // copies: the nearest card beneath it that is not a 3 (3s with nothing beneath stay 3s). A
  // see-through card or a Joker is a card of its own there, so it breaks the four up.
  // (This once counted every 3 below the top card as that card, even a 3 that copied another.)
  function fourOnTop(s) {
    const p = s.pile;
    if (p.length < 4) return false;
    if (p[p.length - 1][0] !== 'X' && p.slice(-4).every((c) => c[0] === p[p.length - 1][0])) return true; // (four Jokers do what Jokers do)
    if (!copies(s) || !s.opts.threeBurn) return false;
    const as = [];
    let below = null;
    for (const c of p) { const copy = does(s, c[0]) === 'copy'; if (!copy) below = c[0]; as.push(copy ? below || c[0] : c[0]); }
    const top = as[as.length - 1];
    if (top === 'X') return false;
    let count = 0;
    for (let i = as.length - 1; i >= 0 && as[i] === top; i--) count++;
    return count >= 4;
  }

  // Where a player's next card comes from.
  function source(s, seat) {
    if (s.hands[seat].length) return 'hand';
    if (s.up[seat].length) return 'up';
    return s.down[seat].length ? 'down' : null;
  }
  const from = (s, seat, src) => (src === 'hand' ? s.hands[seat] : src === 'up' ? s.up[seat] : s.down[seat]);
  const playable = (s, seat) => {
    const src = source(s, seat);
    return src === 'hand' || src === 'up' ? from(s, seat, src).filter((c) => canPlay(s, c)) : [];
  };
  const isIn = (s, seat) => !s.out.includes(seat);

  // The seat `steps` players on from `seat` in the direction of play, counting only players still in.
  function onFrom(s, seat, steps) {
    const passed = [];
    let at = seat;
    for (let k = 0; k < steps; k++) {
      do { at = (at + s.dir + s.n) % s.n; } while (!isIn(s, at));
      if (k < steps - 1) passed.push(at);
    }
    return { seat: at, passed };
  }

  function goOut(s, seat) {
    if (source(s, seat) || !isIn(s, seat)) return;
    s.out.push(seat);
    const left = s.n - s.out.length;
    log(s, s.out.length === 1 ? `${s.names[seat]} Is Out First` : `${s.names[seat]} Is Out`);
    if (left > 1) return;
    s.shed = s.names.findIndex((_, i) => isIn(s, i));
    s.phase = 'gameOver'; s.turn = null; s.winners = [s.out[0]];
    log(s, `${s.names[s.shed]} Is the Shed`);
  }

  // The pile comes up into a hand, with any cards that were tried on it. What was tried, and the
  // card that could not be beaten, stay on show at that seat until its next move.
  function takePile(s, seat, extra, src) {
    const took = s.pile.length + extra.length, top = s.pile.length ? s.pile[s.pile.length - 1] : null;
    s.hands[seat].push(...s.pile, ...extra);
    s.pile = [];
    s.pickNo = (s.pickNo || 0) + 1;
    s.last = { seat, took, tried: extra, from: src, top };
    s.picked = { no: s.pickNo, seat, took, tried: extra, from: src, top };
    return took;
  }

  // ---------- challenging a missed go ----------
  // With the option on, an 8 does not take effect at once. The players it would make miss a go get
  // ten seconds (timed by the table, see `timed`) in which any one of them may play an 8 of their
  // own, or a 3 that copies what the 8 does. Play then carries on from the challenger as if the
  // card had been played in turn, so the miss passes on to whoever follows them, who may challenge
  // in turn. While the window is open it is nobody's turn.

  // The cards a player could challenge with, from wherever their next card comes from.
  function challengeCards(s, seat) {
    const src = source(s, seat);
    if (src !== 'hand' && src !== 'up') return [];
    const f = fx(s);
    return from(s, seat, src).filter((c) => f.by[c[0]] === 'skip' || (f.by[c[0]] === 'copy' && f.copyAll));
  }
  function openGrace(s, by, missed, next) {
    // Cards on the table are no secret: a player down to those with nothing to answer with is not waited for.
    const waived = missed.filter((i) => source(s, i) !== 'hand' && !challengeCards(s, i).length);
    if (waived.length === missed.length) return;
    s.graceNo = (s.graceNo || 0) + 1;
    s.grace = { id: s.graceNo, by, missed, waived, next };
    s.turn = null;
  }
  function closeGrace(s) {
    if (!s.grace) return;
    s.turn = s.grace.next; s.grace = null;
  }
  const waiting = (s) => (s.grace ? s.grace.missed.filter((i) => !s.grace.waived.includes(i)) : []);

  // ---------- jumping in ----------
  // With the option on, a card just played may be answered out of turn by anyone holding the same
  // rank (another 6 on a 6), from their hand or, with the hand gone, their face-up cards. Play then
  // carries on from whoever jumped in, and the players between lose their go. The chance lasts a
  // few seconds (timed by the table) or until the player whose turn it is plays: that player is
  // not held up, though a computer player waits for the time to run, so as not to snatch it away.
  // It opens only when somebody could jump in, and is offered only to them.

  // The cards a player could jump in with, from wherever their next card comes from.
  function jumpCards(s, seat) {
    if (!s.jump || !isIn(s, seat)) return [];
    const src = source(s, seat);
    if (src !== 'hand' && src !== 'up') return [];
    return from(s, seat, src).filter((c) => c[0] === s.jump.rank && canPlay(s, c));
  }
  function openJump(s, by, rank) {
    if (s.opts.jump !== 'same' || s.phase !== 'play' || s.grace || !s.pile.length || s.turn == null) return;
    s.jump = { id: 'j' + ((s.jumpNo || 0) + 1), rank, by, can: [], waived: [] };
    s.jump.can = s.names.map((_, i) => i).filter((i) => i !== by && i !== s.turn && jumpCards(s, i).length);
    if (!s.jump.can.length) { s.jump = null; return; }
    s.jumpNo = (s.jumpNo || 0) + 1;
  }
  const jumpers = (s) => (s.jump ? s.jump.can.filter((i) => !s.jump.waived.includes(i)) : []);

  // A window the table must time: its id changes with every new one.
  const timed = (s) => (s.phase !== 'play' ? null : s.grace ? { id: s.grace.id, ms: GRACE } : s.jump ? { id: s.jump.id, ms: JUMP } : null);
  const timeUp = (s) => { if (s.grace) closeGrace(s); else s.jump = null; };

  // Cards have just gone on the pile: burn it, or apply what the card does, and move the turn on.
  // `how`: 'challenge' (a missed go challenged) or 'jump' (jumping in), or nothing for a play in turn.
  function resolve(s, seat, cards, src, how) {
    const o = s.opts, rank = cards[0][0], k = cards.length, per = o.dealt === 4 ? 4 : 3;
    while (s.hands[seat].length < per && s.stock.length) s.hands[seat].push(s.stock.pop());
    const f = fx(s);
    let power = rank;
    if (f.by[rank] === 'copy') { const t = topOf(s); power = f.copyAll && t ? t.rank : null; }
    else if (seeThrough(s, rank) && rank !== 'X') power = null; // a see-through 8 does nothing of its own
    const burn = f.by[rank] === 'burn' || fourOnTop(s);
    const last = s.last = { seat, cards, from: src, burn, passed: [], reversed: false, challenge: how === 'challenge', jump: how === 'jump' };
    if (s.picked && s.picked.seat === seat) s.picked = null;
    const what = how === 'challenge' ? `${s.names[seat]} Challenges With ${labels(cards)}`
      : how === 'jump' ? `${s.names[seat]} Jumps In With ${labels(cards)}`
        : `${s.names[seat]} Plays ${labels(cards)}${src === 'down' ? ', Unseen' : ''}`;
    if (burn) { s.burnt += s.pile.length; s.pile = []; }
    goOut(s, seat);
    if (s.phase === 'gameOver') return;
    if (burn) {
      s.turn = o.burnAgain && isIn(s, seat) ? seat : onFrom(s, seat, 1).seat;
      return log(s, `${what}: The Pile Is Burned`);
    }
    if (power === 'X' && o.jokers === 'take') {
      // The Joker goes out of the game (handed on, it would go round for ever), the next player
      // takes the pile beneath it, and their go passes on.
      s.pile.splice(-k); s.burnt += k;
      const next = onFrom(s, seat, 1).seat;
      if (next === seat) { s.turn = seat; return log(s, what); }
      const took = s.pile.length ? takePile(s, next, [], 'joker') : 0;
      s.turn = onFrom(s, next, 1).seat;
      return log(s, `${what}: ${s.names[next]} ${took ? `Takes the Pile (${cardsText(took)})` : 'Misses a Go'}`);
    }
    const times = o.stack ? k : 1;
    // (A card that does nothing changes nothing: with no card changing direction, a see-through 8,
    // or a 3 copying only the value, once turned play round for want of the first check.)
    if (((power != null && f.by[power] === 'reverse') || (power === 'X' && o.jokers === 'reverse')) && times % 2) { s.dir = -s.dir; last.reversed = true; }
    // Never round to the player who made them: at most everyone else still in misses a go. (Two 8s
    // with two players once skipped the other player and then the one who played them.)
    const others = s.names.filter((_, i) => i !== seat && isIn(s, i)).length;
    const skips = power != null && f.by[power] === 'skip' ? Math.min(times, isIn(s, seat) ? others : Math.max(0, others - 1)) : 0;
    const to = onFrom(s, seat, 1 + skips);
    s.turn = to.seat; last.passed = to.passed;
    // Whoever really loses a turn: passed over, and neither the player nor whoever plays next.
    const lose = to.passed.filter((x, i, a) => a.indexOf(x) === i && x !== seat && x !== to.seat);
    const missed = lose.map((x) => s.names[x]);
    log(s, what + (last.reversed ? ': Play Changes Direction'
      : missed.length ? `: ${missed.length > 2 ? missed.slice(0, -1).join(', ') + ' and ' + missed[missed.length - 1] : missed.join(' and ')} Miss${missed.length === 1 ? 'es' : ''} a Go${to.seat === seat ? `, and ${s.names[seat]} Plays Again` : ''}`
        : skips && to.seat === seat ? ': Plays Again' : ''));
    if (o.challenge && lose.length) openGrace(s, seat, lose, to.seat);
    openJump(s, seat, rank);
  }

  function sameRank(cards) { return cards.every((c) => c[0] === cards[0][0]); }
  // Are these cards all in the pool? With two decks a card may be named twice, and then the pool
  // must hold it twice.
  function holds(pool, cards) {
    const left = pool.slice();
    for (const c of cards) { const i = left.indexOf(c); if (i < 0) return false; left.splice(i, 1); }
    return true;
  }
  function chosen(cards, pool) {
    if (!Array.isArray(cards) || !cards.length) throw new Error('Choose a Card');
    if (!cards.every((c) => typeof c === 'string') || !holds(pool, cards)) throw new Error('You Do Not Hold Those Cards');
    if (!sameRank(cards)) throw new Error('Cards Played Together Must Be the Same Rank');
    return cards.slice();
  }
  // Take cards out of a pool, and say where in it they were. `at`, if given and true to the cards,
  // names those places: of two of the same card on the table, the one the player tapped is the
  // one to go. Otherwise the first of each.
  function drop(pool, cards, at) {
    const ok = Array.isArray(at) && at.length === cards.length && new Set(at).size === at.length
      && at.every((k, j) => Number.isInteger(k) && pool[k] === cards[j]);
    const gone = ok ? at.slice() : [];
    if (!ok) {
      const left = pool.slice();
      for (const c of cards) { const k = left.indexOf(c); gone.push(k); left[k] = null; }
    }
    gone.slice().sort((x, y) => y - x).forEach((k) => pool.splice(k, 1));
    return gone;
  }
  // The places on the table the given cards lie in, from the cards as first laid out there
  // (`places`, where a card that has gone is null). Two of the same card take the first two
  // places that hold it.
  function slotsOf(cards, places) {
    const used = new Set();
    return cards.map((c) => {
      const k = places ? places.findIndex((x, j) => x === c && !used.has(j)) : -1;
      used.add(k);
      return k;
    });
  }
  // Cards leave the table: their places are marked empty, so that a second card the same as one
  // played keeps its own place. (A game saved before places were marked still has the played
  // cards in them; with one deck they never match a card still there, so it reads the same.)
  function leaveTable(pool, places, cards, at) {
    const where = places ? slotsOf(pool, places) : null;
    const gone = drop(pool, cards, at);
    if (where) for (const k of gone) if (where[k] >= 0) places[where[k]] = null;
  }
  // Cards played or taken up from wherever the player's next card comes from.
  function take(s, seat, src, cards, at) {
    if (src === 'up') leaveTable(s.up[seat], s.laid && s.laid[seat], cards, at);
    else drop(from(s, seat, src), cards, at);
  }

  // Ready can be taken back while the table is still waiting on somebody else (the game begins the
  // moment the last player is ready, so a player who is ready and still swapping is waiting on
  // someone). The room lets this one move through from a player it is not waiting on.
  const mayAlso = (s, seat, a) => s.phase === 'swap' && !!s.ready[seat] && !!a && a.type === 'unready';

  function act(s, seat, a) {
    if (s.phase === 'swap') {
      if (a.type === 'unready') {
        if (!s.ready[seat]) throw new Error('You Are Not Ready');
        s.ready[seat] = false;
        return;
      }
      if (s.ready[seat]) throw new Error('You Are Ready');
      if (a.type === 'swap') {
        // Of two of the same face-up card, the one tapped (`upAt`) is the one that moves.
        const h = s.hands[seat].indexOf(a.hand), u = Number.isInteger(a.upAt) && s.up[seat][a.upAt] === a.up ? a.upAt : s.up[seat].indexOf(a.up);
        if (h < 0 || u < 0) throw new Error('Choose One Card From Your Hand and One Face-Up Card');
        s.hands[seat][h] = a.up; s.up[seat][u] = a.hand;
        return;
      }
      if (a.type !== 'ready') throw new Error('Unknown Move');
      if (a.up) {
        // Set all the face-up cards at once from those held (three of six, or four of eight).
        const all = s.hands[seat].concat(s.up[seat]), per = s.opts.dealt === 4 ? 4 : 3;
        if (!Array.isArray(a.up) || a.up.length !== per || !a.up.every((c) => typeof c === 'string') || !holds(all, a.up)) throw new Error(`Choose ${per === 4 ? 'Four' : 'Three'} of Your Cards`);
        drop(all, a.up);
        s.up[seat] = a.up.slice(); s.hands[seat] = all;
      }
      s.ready[seat] = true;
      if (s.ready.every(Boolean)) begin(s);
      return;
    }
    if (s.phase === 'play' && s.grace) { // a missed go may be challenged, or let go
      const gr = s.grace;
      if (!waiting(s).includes(seat)) throw new Error('It Is Not Your Turn');
      if (a.type === 'pass') {
        gr.waived.push(seat);
        if (!waiting(s).length) closeGrace(s);
        return;
      }
      const f = fx(s), what = ranksText(f.skip.concat(f.copyAll ? f.copy : [])), ok = challengeCards(s, seat);
      if (a.type !== 'play' || !ok.length) throw new Error(`Play ${what} to Challenge, or Miss Your Go`);
      const src = source(s, seat), pool = from(s, seat, src), cards = chosen(a.cards, pool);
      if (!cards.every((c) => ok.includes(c))) throw new Error(`Only ${what} Can Challenge a Missed Go`);
      s.grace = null;
      take(s, seat, src, cards, a.at); s.pile.push(...cards);
      return resolve(s, seat, cards, src, 'challenge');
    }
    if (s.phase === 'play' && s.jump && seat !== s.turn) { // jumping in on the card just played, or letting it go
      const jp = s.jump;
      if (!jumpers(s).includes(seat)) throw new Error('It Is Not Your Turn');
      if (a.jump != null && a.jump !== jp.id) throw new Error('Too Late to Jump In');
      if (a.type === 'pass') {
        jp.waived.push(seat);
        if (!jumpers(s).length) s.jump = null;
        return;
      }
      const ok = jumpCards(s, seat), name = rankName(jp.rank);
      if (a.type !== 'play') throw new Error(`Jump In With ${name}, or Let It Go`);
      const src = source(s, seat), pool = from(s, seat, src), cards = chosen(a.cards, pool);
      if (!cards.every((c) => ok.includes(c))) throw new Error(`Only ${name} Can Jump In`);
      s.jump = null;
      take(s, seat, src, cards, a.at); s.pile.push(...cards);
      return resolve(s, seat, cards, src, 'jump');
    }
    if (a.jump != null) throw new Error('Too Late to Jump In'); // a jump that arrived after its chance: never a turn's play
    if (s.phase !== 'play' || s.turn !== seat) throw new Error('It Is Not Your Turn');
    // The player whose turn it is plays: too late to jump in. (Cleared only once the move is good:
    // a refused one leaves the chance open.)
    const src = source(s, seat), can = playable(s, seat);
    if (a.type === 'play') {
      if (src === 'down') throw new Error('Turn Over One of Your Face-Down Cards');
      const pool = from(s, seat, src), cards = chosen(a.cards, pool);
      if (!canPlay(s, cards[0])) {
        const f = fx(s), low = goLower(s) ? rankName(topOf(s).rank) : '';
        throw new Error(f.by[cards[0][0]] === 'burn' ? `${rankName(cards[0][0]).replace(/^a/, 'A')} Cannot Go on a Picture Card` : goLower(s) ? `That Needs ${lowerOnly(s) ? 'Lower Than ' + low : low + ' or Lower'}` : 'That Card Is Too Low');
      }
      s.jump = null;
      take(s, seat, src, cards, a.at); s.pile.push(...cards);
      return resolve(s, seat, cards, src);
    }
    if (a.type === 'pickup') {
      if (src === 'down') throw new Error('Turn Over One of Your Face-Down Cards');
      if (!s.pile.length) throw new Error('There Is Nothing to Pick Up');
      if (can.length && s.opts.mustPlay) throw new Error('You Have a Card You Can Play');
      // Stuck on the face-up cards, the ones tried come up with the pile. Picking up by choice takes the pile alone.
      let extra = [];
      if (src === 'up' && s.opts.takeUp && !can.length) extra = chosen(a.cards, s.up[seat]);
      s.jump = null;
      if (extra.length) take(s, seat, 'up', extra, a.at);
      const took = takePile(s, seat, extra, src);
      log(s, `${s.names[seat]} ${extra.length ? `Tries ${labels(extra)} and ` : ''}Picks Up ${cardsText(took)}`);
      s.turn = onFrom(s, seat, 1).seat;
      return;
    }
    if (a.type === 'flip') {
      if (src !== 'down') throw new Error('Play the Cards You Can See First');
      const i = Math.floor(Number(a.i));
      if (!(i >= 0 && i < s.down[seat].length)) throw new Error('Choose a Face-Down Card');
      s.jump = null;
      // The place it lay in is marked empty, so a face-down card the same as it keeps its own.
      if (s.under) { const k = slotsOf(s.down[seat], s.under[seat])[i]; if (k >= 0) s.under[seat][k] = null; }
      const card = s.down[seat].splice(i, 1)[0];
      if (canPlay(s, card)) { s.pile.push(card); return resolve(s, seat, [card], 'down'); }
      const took = takePile(s, seat, [card], 'down');
      log(s, `${s.names[seat]} Turns Over ${label(card)} and Picks Up ${cardsText(took)}`);
      s.turn = onFrom(s, seat, 1).seat;
      return;
    }
    throw new Error('Unknown Move');
  }

  function advance() {}
  function next() {}
  function pending(s) {
    if (s.phase === 'swap') return s.names.map((_, i) => i).filter((i) => !s.ready[i]);
    if (s.phase === 'play' && s.grace) return waiting(s);
    return s.phase === 'play' && s.turn != null ? [s.turn].concat(jumpers(s)) : [];
  }

  // ---------- the computer ----------

  // How much a card is worth keeping: the cards that go on anything are kept longest, and a Joker
  // that hands the next player the pile longest but one. A 7 that sends the next player lower is
  // saved too: led over and over it only goes round in circles.
  const keep = (s, card) => {
    const k = does(s, card[0]);
    return k === 'burn' ? 17 : card === JOKER && s.opts.jokers === 'take' ? 16.5 : k === 'reset' ? 16
      : seeThrough(s, card[0]) ? 15 : lowers(k) ? 14.5 : val(card[0]);
  };

  function bot(s, seat) {
    if (s.phase === 'swap') {
      const all = s.hands[seat].concat(s.up[seat]).sort((a, b) => keep(s, b) - keep(s, a));
      return { type: 'ready', up: all.slice(0, s.opts.dealt === 4 ? 4 : 3) };
    }
    if (s.grace) {
      // Made to miss a go: an 8 is best spent passing it on. A 3 is worth more, so it is mostly kept.
      const ok = challengeCards(s, seat), skips = ok.filter((c) => does(s, c[0]) === 'skip');
      // (Cards played together are one rank: with several ranks that skip, the one held most of.)
      const most = skips.map((c) => c[0]).sort((a, b) => skips.filter((c) => c[0] === b).length - skips.filter((c) => c[0] === a).length)[0];
      if (most) return { type: 'play', cards: skips.filter((c) => c[0] === most) };
      if (ok.length && (from(s, seat, source(s, seat)).length <= 2 || Math.random() < 0.25)) return { type: 'play', cards: [ok[0]] };
      return { type: 'pass' };
    }
    if (s.jump) {
      // The player whose turn it is lets the others have their few seconds.
      if (seat === s.turn) return null;
      // Jumping in sheds cards for nothing, so it is mostly taken: always when it makes four of a
      // kind (the pile burns, and the jumper goes again where a burn does that), seldom with a card worth saving.
      const ok = jumpCards(s, seat), pool = from(s, seat, source(s, seat));
      let run = 0;
      for (let i = s.pile.length - 1; i >= 0 && s.pile[i][0] === s.jump.rank; i--) run++;
      if (run + ok.length >= 4) return { type: 'play', cards: ok };
      if (keep(s, ok[0]) >= 15 && pool.length > ok.length) return { type: 'pass' };
      return Math.random() < 0.85 ? { type: 'play', cards: ok } : { type: 'pass' };
    }
    return turnMove(s, seat);
  }

  // The computer's move in its turn.
  function turnMove(s, seat) {
    const src = source(s, seat);
    if (src === 'down') return { type: 'flip', i: Math.floor(Math.random() * s.down[seat].length) };
    const pool = from(s, seat, src), can = playable(s, seat);
    if (!can.length) {
      if (src !== 'up' || !s.opts.takeUp) return { type: 'pickup' };
      const low = pool.reduce((a, b) => (keep(s, b) < keep(s, a) ? b : a));
      return { type: 'pickup', cards: pool.filter((c) => c[0] === low[0]) };
    }
    // A Joker that hands the next player the pile is best kept for a pile worth handing over.
    if (s.opts.jokers === 'take' && s.pile.length >= 5 && can.includes(JOKER)) return { type: 'play', cards: [JOKER] };
    // Shed the least useful card that will go, and every copy of it unless it is one worth saving.
    // Now and then it plays something else, so no two computer players can settle into a loop.
    const best = Math.random() < 0.1 ? can[Math.floor(Math.random() * can.length)] : can.reduce((a, b) => (keep(s, b) < keep(s, a) ? b : a));
    const same = pool.filter((c) => c[0] === best[0]);
    return { type: 'play', cards: keep(s, best) >= 15 && pool.length > same.length ? [best] : same };
  }

  // The move made for a player whose time has run out. Playing is compulsory, so the computer's
  // choice stands in; before play starts their cards are left as dealt, and a missed go is not challenged.
  // A chance to jump in is let go, and the player whose turn it is plays as the computer would.
  function idleMove(s, seat) {
    return s.phase === 'swap' ? { type: 'ready' } : s.grace || (s.jump && seat !== s.turn) ? { type: 'pass' } : s.jump ? turnMove(s, seat) : bot(s, seat);
  }

  // A move in a few words, for telling a returning player what was played in their name.
  function say(s, seat, a) {
    if (a.type === 'ready') return a.up ? 'Chose Your Face-Up Cards' : 'Kept Your Cards as Dealt';
    const jumping = !s.grace && s.jump && seat !== s.turn;
    if (a.type === 'pass') return jumping ? 'Did Not Jump In' : 'Missed a Go';
    if (a.type === 'play') return (s.grace ? 'Challenged a Missed Go With ' : jumping ? 'Jumped In With ' : 'Played ') + labels(a.cards);
    if (a.type === 'pickup') return `Picked Up the Pile (${cardsText(s.pile.length + (a.cards ? a.cards.length : 0))})`;
    if (a.type === 'flip') {
      const card = s.down[seat][a.i];
      return card ? `Turned Over ${label(card)}${canPlay(s, card) ? '' : ' and Picked Up the Pile'}` : null;
    }
    return null;
  }

  // ---------- what a seat may see ----------

  const byRank = (cards) => cards.slice().sort((a, b) => val(a[0]) - val(b[0]) || 'CDHS'.indexOf(a[1]) - 'CDHS'.indexOf(b[1]));

  function view(s, seat) {
    const mine = seat >= 0 && seat < s.n;
    const t = topOf(s), myTurn = mine && s.phase === 'play' && s.turn === seat;
    const src = myTurn ? source(s, seat) : null;
    return {
      game: 'shed', phase: s.phase, opts: s.opts, fx: fx(s), n: s.n, dealer: s.dealer, turn: s.turn, dir: s.dir,
      hand: mine ? byRank(s.hands[seat]) : [],
      counts: s.hands.map((h) => h.length), up: s.up, down: s.down.map((d) => d.length),
      // Which of the places on the table (three, or four) each face-up and each face-down card is in.
      upAt: s.up.map((u, i) => (s.laid && s.phase !== 'swap' ? slotsOf(u, s.laid[i]) : u.map((c, k) => k))),
      downAt: s.down.map((d, i) => (s.under ? slotsOf(d, s.under[i]) : d.map((c, k) => k))),
      stock: s.stock.length, pile: s.pile.slice(-8), pileCount: s.pile.length, burnt: s.burnt,
      top: t ? { rank: t.rank, direct: t.direct, copied: t.copied } : null, lower: goLower(s), lowerOnly: goLower(s) && lowerOnly(s),
      ready: s.ready, out: s.out, shed: s.shed, last: s.last, picked: s.picked || null,
      // A missed go that may still be challenged: who made it, who misses, and who has yet to answer.
      grace: s.grace ? { id: s.grace.id, by: s.grace.by, missed: s.grace.missed, waiting: waiting(s) } : null,
      challenge: mine && waiting(s).includes(seat) ? { can: challengeCards(s, seat), from: source(s, seat) } : null,
      // A chance to jump in on the card just played: shown only to a player who could take it.
      jumpIn: mine && !s.grace && jumpers(s).includes(seat) ? { id: s.jump.id, rank: s.jump.rank, can: jumpCards(s, seat), from: source(s, seat) } : null,
      my: myTurn ? { from: src, can: playable(s, seat), take: src === 'up' && s.opts.takeUp, mayTake: !s.opts.mustPlay && src !== 'down' && s.pile.length > 0 } : null,
      // The game is over: the Shed's cards are turned up for all to see, the face-down ones included.
      left: s.phase === 'gameOver' && s.shed != null ? { hand: byRank(s.hands[s.shed]), up: s.up[s.shed], down: s.down[s.shed] } : null,
      winners: s.winners, log: s.log,
    };
  }

  return {
    id: 'shed', name: 'Shed', minPlayers: 2, maxPlayers: MAX, defaults, PRESETS, normalise, decksFor, deckKeys,
    EFFECTS, POWERS, CODES, USUAL, NEEDED, checkRanks, asCodes, effects, ranksOf, canon, ADVANCED, bespoke, rankName, ranksName,
    seats, create, act, mayAlso, advance, next, pending, view, bot, idleMove, say, timed, timeUp, GRACE, JUMP, JOKER,
    // While a chance to jump in is open no turn clock runs: a clock on a plate would say who holds the rank.
    open: (s) => s.phase === 'play' && !!s.jump,
    stillIn: (s) => s.names.map((_, i) => i).filter((i) => isIn(s, i)), // who is still playing: the table can finish the game at once when they are all the computer's
    canPlay, topOf, fourOnTop, source, playable, challengeCards, jumpCards,
  };
});
