// Every rule a host can set, played: each choice of each setting on the new-game page, on its own
// and in random mixes, is played to the end by the computer in every seat. A game must never throw,
// stall with nobody to move, or give a view that cannot be drawn, whatever the rules chosen.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../engine/cards.js');
const { deckChoice } = require('../engine/room.js');

const GAMES = {};
for (const id of ['poker', 'hearts', 'bridge', 'rummy', 'kalooki', 'contract', 'rummy500', 'gin', 'shed', 'blackjack', 'solitaire', 'freecell', 'spider', 'pyramid', 'tripeaks', 'tripoley', 'pickup']) {
  // (Poker is the room's: stud.js's table, which plays Draw, Stud and Razz and hands the rest to poker.js.)
  GAMES[id] = id === 'poker' ? require('../engine/stud.js').table : require(`../engine/${id}.js`);
}

// The settings as the new-game page lists them, taken from the page's own code so that a setting
// added there is played here without anyone remembering to add it.
const app = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
const from = app.indexOf('const SCHEMA = {');
const to = app.indexOf('\n  };', from);
assert(from > 0 && to > from, 'the rule settings were not found in js/app.js');
const SCHEMA = new Function(`${app.slice(from, to + 5)}; return SCHEMA;`)();
assert.deepStrictEqual(Object.keys(SCHEMA).sort(), Object.keys(GAMES).sort(), 'a rule list for each game, and a game for each rule list');

const MAX_STEPS = 60000; // moves in one game before it counts as stuck
const MAX_HANDS = 60;    // hands played before a long game (Poker, Endless Bridge, Blackjack's 40) is called enough

// The rules set by one choice: a preset brings its whole set with it, and Decks follows the
// player count (Shed, Rummy), as on the page.
function withChoice(G, base, key, value) {
  const next = deckChoice(G.id, Object.assign({}, base, { [key]: value }), key);
  if (key === 'style' && G.PRESETS && G.PRESETS[value]) Object.assign(next, G.PRESETS[value]);
  return next;
}

function play(id, opts, seed) {
  const G = GAMES[id];
  const rng = C.seeded(seed);
  const o = G.normalise ? G.normalise(opts) : Object.assign({}, G.defaults, opts);
  const n = id === 'poker' ? Math.min(4, G.seats(o)) : G.seats ? G.seats(o) : o.players || 4;
  const s = G.create(opts, Array.from({ length: n }, (_, i) => 'P' + (i + 1)), rng);
  let steps = 0, hands = 0;
  const look = (seat) => { const v = G.view(s, seat); JSON.stringify(v); return v; };
  while (s.phase !== 'gameOver') {
    if (++steps > MAX_STEPS) throw new Error(`no end after ${MAX_STEPS} moves (phase ${s.phase})`);
    look(steps % n); // everyone's view, in turn, as the game goes
    if (s.phase === 'handOver') {
      for (let i = -1; i < n; i++) look(i);
      if (++hands >= MAX_HANDS) return { steps, hands, ended: false };
      G.next(s);
      continue;
    }
    if (s.auto) { G.advance(s); continue; }
    const pend = G.pending(s);
    if (!pend.length) {
      if (G.timed && G.timed(s)) { G.timeUp(s); continue; } // Shed's ten seconds to challenge, run out
      throw new Error(`nobody to move and nothing timed (phase ${s.phase})`);
    }
    const seat = pend[Math.floor(rng() * pend.length)];
    const move = G.bot(s, seat);
    if (move == null) {
      if (G.realtime) { if (G.timed && G.timed(s)) G.timeUp(s); else if (s.auto != null) G.advance(s); continue; }
      if (G.timed && G.timed(s)) {
        // Letting a timed window go (Tripoley's open bidding): anyone else may still move, or the time runs out.
        let made = null;
        const other = pend.find((i) => i !== seat && (made = G.bot(s, i)));
        if (other != null) G.act(s, other, made); else G.timeUp(s);
        continue;
      }
      throw new Error(`the computer had no move for seat ${seat} (phase ${s.phase})`);
    }
    G.act(s, seat, move);
  }
  for (let i = -1; i < n; i++) look(i);
  return { steps, hands, ended: true };
}

// Advanced Rules: random settings the game accepts (its own checks say which), and the edges.
const ADVANCED = {
  shed: (pick, k) => {
    const S = GAMES.shed;
    if (k === 0) return { ranks: 'AK-----' }; // the least: Aces go on anything, Kings burn
    if (k === 1) return { ranks: '2345678' }; // every effect on, on the low ranks
    if (k === 2) return { ranks: 'rrrrbbbbsscll' }; // effects on several ranks each
    for (;;) {
      // The old way (an effect each, on a rank or none), or the new (a power, or none, for each rank).
      const r = k % 2 ? S.EFFECTS.map((e) => (S.NEEDED.includes(e) || pick() < 0.7 ? C.RANKS[Math.floor(pick() * 13)] : '-')).join('')
        : [...C.RANKS].map(() => (pick() < 0.5 ? '-' : 'rbclusvd'[Math.floor(pick() * 8)])).join('');
      if (!S.checkRanks(r)) return { ranks: r };
    }
  },
  hearts: (pick, k) => {
    const H = GAMES.hearts;
    if (k === 0) return { points: '1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0', target: 10 }; // one point in a hand
    if (k === 1) return { points: '50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,-50', moonPts: 500, target: 1000 };
    if (k === 2) return { points: '-20,-20,-20,-20,-20,-20,-20,-20,-20,-20,-20,-20,50,50,50,50,50', target: 500 }; // bonuses nearly outweigh the penalties
    if (k === 3) return { points: C.deck().map((c) => c + (c[1] === 'C' ? -1 : 2)).join(','), target: 250 }; // every card worth something
    for (;;) {
      // Seventeen numbers, the old way, or any cards, the new.
      const p = k % 2 ? Array.from({ length: 17 }, () => (pick() < 0.4 ? 0 : Math.floor(pick() * 61) - 20)).join(',')
        : C.deck().filter(() => pick() < 0.25).map((c) => c + (Math.floor(pick() * 61) - 20)).join(',');
      if (!H.checkPoints(p)) return Object.assign({ points: p, target: [50, 100, 250, 333][k % 4] }, k % 3 ? null : { moonPts: 1 + Math.floor(pick() * 200) });
    }
  },
};

let total = 0;
const failures = [];
for (const id of Object.keys(SCHEMA)) {
  const G = GAMES[id];
  const fields = SCHEMA[id];
  const sets = [];
  // Each choice of each setting on its own, the rest as they come.
  for (const f of fields) {
    // A setting only some rule sets have (Draw's betting) is played under the first that has it.
    let base = G.defaults;
    if (f.when && !f.when(base) && fields[0].preset) {
      const style = fields[0].choices.map((c) => c[0]).find((st) => f.when(withChoice(G, base, 'style', st)));
      if (style != null) base = withChoice(G, base, 'style', style);
    }
    for (const c of f.choices) sets.push({ why: `${f.label}: ${c[1]}`, opts: withChoice(G, base, f.key, c[0]) });
    for (const c of f.shared || []) sets.push({ why: `${f.label}: ${c[1]} (shared)`, opts: withChoice(G, G.defaults, f.key, c[0]) });
  }
  // Where there is a choice of decks: every player count with two decks chosen, and the decks
  // the page sets for each count by itself, checked against what the game itself requires.
  if (G.decksFor) {
    const counts = fields.find((f) => f.key === 'players').choices.map((c) => c[0]);
    for (const n of counts) {
      const auto = withChoice(G, G.defaults, 'players', n);
      assert.strictEqual(auto.decks, G.decksFor(n), `${id}: ${n} players get ${G.decksFor(n)} deck(s) by themselves`);
      assert.strictEqual(G.normalise(auto).decks, auto.decks, `${id}: the game agrees with the page about ${n} players`);
      const two = withChoice(G, withChoice(G, G.defaults, 'decks', 2), 'players', n);
      assert.strictEqual(two.decks, 2, `${id}: Two chosen stays Two at ${n}`);
      sets.push({ why: `Players: ${n}, Decks: Two`, opts: two });
    }
    assert.strictEqual(Math.max(...counts), G.maxPlayers, `${id}: the page offers every player count the game takes`);
  }
  // And random mixes of all of them.
  const pick = C.seeded(id.length * 7919);
  for (let k = 0; k < 40; k++) {
    let o = Object.assign({}, G.defaults);
    const why = [];
    for (const f of fields) {
      if (f.when && !f.when(o)) continue;
      const c = f.choices[Math.floor(pick() * f.choices.length)];
      o = withChoice(G, o, f.key, c[0]);
      why.push(`${f.key}=${JSON.stringify(c[0])}`);
    }
    sets.push({ why: 'mix ' + why.join(' '), opts: o });
  }
  // And Advanced Rules, where a game has them (set on the page in Customise the Rules, and checked
  // by the game): random ones over random mixes of the rest, and the edges of what is allowed.
  if (ADVANCED[id]) {
    const mixes = sets.slice(-40);
    for (let k = 0; k < 30; k++) {
      const o = mixes[k].opts;
      const extra = ADVANCED[id](pick, k);
      sets.push({ why: 'advanced ' + JSON.stringify(extra), opts: Object.assign({}, o, extra) });
    }
  }
  let ended = 0, cut = 0, steps = 0;
  for (const [k, set] of sets.entries()) {
    total++;
    try {
      const r = play(id, set.opts, 1000 + k);
      steps += r.steps; r.ended ? ended++ : cut++;
    } catch (e) {
      failures.push(`${id}: ${set.why}: ${e.message}\n    ${(e.stack || '').split('\n').slice(1, 4).join('\n    ')}`);
    }
  }
  console.log(`${(id + '        ').slice(0, 9)} ${sets.length} rule sets: ${ended} played to the end, ${cut} stopped after ${MAX_HANDS} hands, ${steps} moves`);
}
if (failures.length) {
  console.error(`\n${failures.length} of ${total} rule sets failed:\n` + failures.join('\n'));
  process.exit(1);
}
console.log(`rules    ok  every setting's every choice, and random mixes: ${total} games`);
console.log('all good');
