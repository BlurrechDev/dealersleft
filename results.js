// Finished public games, kept on disk so they outlive a restart, a crash or a new version of the code.
//
// One file, results.jsonl, one game per line, only ever added to. That makes it safe in the ways
// a redeployment can go wrong:
//   - a result is on disk before anything else happens, so stopping the server loses nothing;
//   - a line cut short by a crash is skipped on the next start, and the rest of the file is kept;
//   - tidying the file (dropping the oldest games) writes a new file and swaps it in whole;
//   - a line this version does not understand is left in the file untouched, so going back to an
//     older version of the code, or forward again, never throws results away;
//   - if the folder cannot be written to, the server carries on and keeps results in memory.
'use strict';
const fs = require('fs');
const path = require('path');

const text = (x, max) => (typeof x === 'string' && x.length > 0 && x.length <= max ? x : null);
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);

// A record in the shape this version shows, or null if it is not one.
function clean(r, games) {
  if (!r || typeof r !== 'object' || !Array.isArray(r.players)) return null;
  const id = text(r.id, 40), game = text(r.game, 20), at = num(r.at);
  if (!id || !game || at == null || (games && !games.includes(game))) return null;
  if (r.players.length < 1 || r.players.length > 10) return null;
  const players = [];
  for (const p of r.players) {
    const name = p && text(p.name, 40), score = p && num(p.score);
    if (!name || score == null) return null;
    players.push({ name, score, won: p.won === true, bot: p.bot === true });
  }
  // The score sheet, if the game had one: a line for each hand, a number for each player. One that
  // is not exactly that shape is dropped, and the result kept without it.
  const sheet = Array.isArray(r.rounds) && r.rounds.length >= 2 && r.rounds.length <= 40
    && r.rounds.every((line) => Array.isArray(line) && line.length === players.length && line.every((x) => num(x) != null));
  return {
    id, game, style: text(r.style, 20), at, secs: num(r.secs), ms: num(r.ms), day: /^\d{4}-\d\d-\d\d$/.test(r.day) ? r.day : null,
    unit: text(r.unit, 12) || 'Pts', low: r.low === true, players, rounds: sheet ? r.rounds.map((line) => line.slice()) : null,
    ...(num(r.points) != null ? { points: num(r.points) } : null),
    ...(num(r.played) > 0 ? { played: num(r.played) } : null), // (52 Pickup: the scramble's own time, in milliseconds)
  };
}

class Results {
  constructor({ dir, keep, games, log }) {
    this.dir = dir;
    this.file = path.join(dir, 'results.jsonl');
    this.keep = keep || 2000;       // games kept; the oldest go first
    this.games = games || null;
    this.log = log || ((m) => console.error(m));
    this.list = [];                 // records this version understands, oldest first
    this.lines = 0;                 // lines in the file, including ones we do not understand
    this.unsaved = [];              // lines that could not be written yet
    this.saving = true;
    this.load();
  }

  load() {
    let raw = '';
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      if (fs.existsSync(this.file)) raw = fs.readFileSync(this.file, 'utf8');
      fs.accessSync(this.dir, fs.constants.W_OK);
    } catch (e) {
      this.saving = false;
      this.log(`Results will not be saved: ${this.dir} cannot be used (${e.code || e.message}). Set DATA_DIR to a folder the server can write to.`);
    }
    const kept = [];
    let torn = 0;
    for (const line of raw.split('\n')) {
      if (!line.trim()) continue;
      let r;
      try { r = JSON.parse(line); } catch (e) { torn++; continue; } // cut short by a crash mid-write
      if (!r || typeof r !== 'object') { torn++; continue; }
      kept.push(line);
      const c = clean(r, this.games);
      if (c) this.list.push(c);
    }
    this.lines = kept.length;
    if (this.list.length > this.keep) this.list = this.list.slice(-this.keep);
    const ragged = raw.length > 0 && !raw.endsWith('\n');
    if (this.saving && (torn || ragged || kept.length > this.keep)) this.rewrite(kept);
    if (torn) this.log(`Results: skipped ${torn} damaged line${torn === 1 ? '' : 's'} in ${this.file}`);
  }

  // Replace the file in one step: write a new one beside it, make sure it is on disk, swap it in.
  rewrite(lines) {
    lines = lines.slice(-this.keep);
    const tmp = this.file + '.tmp';
    try {
      const fd = fs.openSync(tmp, 'w');
      try { fs.writeSync(fd, lines.length ? lines.join('\n') + '\n' : ''); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
      fs.renameSync(tmp, this.file);
      this.lines = lines.length;
    } catch (e) {
      this.log(`Results: could not tidy ${this.file} (${e.code || e.message}); it is left as it was`);
      try { fs.unlinkSync(tmp); } catch (e2) { /* nothing to remove */ }
    }
  }

  add(result) {
    const c = clean(result, this.games);
    if (!c || this.list.some((r) => r.id === c.id)) return false;
    this.list.push(c);
    if (this.list.length > this.keep) this.list.shift();
    this.unsaved.push(JSON.stringify(Object.assign({ v: 1 }, c)));
    if (this.unsaved.length > 500) this.unsaved.shift();
    this.flush();
    return true;
  }

  // Written at once and waited for: a finished game is rare and small, and this way nothing is
  // ever "about to be saved" when the server is stopped.
  flush() {
    if (!this.saving || !this.unsaved.length) return;
    try {
      fs.appendFileSync(this.file, this.unsaved.join('\n') + '\n');
      this.lines += this.unsaved.length;
      this.unsaved = [];
      this.failed = false;
    } catch (e) {
      if (!this.failed) this.log(`Results: could not write to ${this.file} (${e.code || e.message}); will keep trying`);
      this.failed = true;
      return;
    }
    if (this.lines > this.keep * 1.5) {
      try { this.rewrite(fs.readFileSync(this.file, 'utf8').split('\n').filter((l) => l.trim())); } catch (e) { /* next time */ }
    }
  }

  // Newest first.
  // One game by its id, for a shared link to it; null once it is no longer kept.
  find(id) {
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].id === id) return this.list[i];
    return null;
  }

  latest(game, limit) {
    const out = [];
    for (let i = this.list.length - 1; i >= 0 && out.length < limit; i--) if (!game || this.list[i].game === game) out.push(this.list[i]);
    return out;
  }
}

// A daily board: each player's best time on each day's Daily Scatter, or on each day's Daily
// Solitaire, kept for a few weeks. Each game has a board of its own, in a file of its own.
//
// One file (daily.jsonl for the scatter), one line per time that beat that player's own best for the day. Like the
// results file it is only ever added to, a damaged line is skipped, and it is tidied (down to the
// bests still within the days kept) by writing a new file and swapping it in whole.
//
// A player is told apart by `who`: a short hash of the secret their browser keeps for its seat, so
// the same browser improves its own line instead of adding another. Only the hash is stored.
const DAY = /^\d{4}-\d\d-\d\d$/;
class Daily {
  // file: the board's own file in dir. minMs, maxMs: the times that can be a person's.
  constructor({ dir, days, saving, log, file, minMs, maxMs }) {
    this.file = path.join(dir, file || 'daily.jsonl');
    this.minMs = minMs || Daily.MIN_MS;
    this.maxMs = maxMs || Daily.MAX_MS;
    this.days = days || 21;
    this.saving = saving !== false;
    this.log = log || ((m) => console.error(m));
    this.byDay = new Map(); // day -> Map(who -> { name, ms, at, id })
    this.tops = new Map();  // day -> the answer top() last gave, good until that day's board changes
    this.load();
  }

  cutoff() { return new Date(Date.now() - this.days * 86400000).toISOString().slice(0, 10); }

  entry(r) {
    if (!r || typeof r !== 'object' || !DAY.test(r.day)) return null;
    const who = text(r.who, 40), name = text(r.name, 40), ms = num(r.ms), at = num(r.at), id = text(r.id, 40);
    if (!who || !name || ms == null || at == null || !(ms >= this.minMs && ms <= this.maxMs)) return null;
    return { day: r.day, who, name, ms: Math.round(ms), at, id };
  }

  // Keep it if it is that player's best for the day. Returns whether it was.
  keep(e) {
    let day = this.byDay.get(e.day);
    if (!day) this.byDay.set(e.day, day = new Map());
    const old = day.get(e.who);
    if (old && old.ms <= e.ms) return false;
    day.set(e.who, { name: e.name, ms: e.ms, at: e.at, id: e.id });
    this.tops.delete(e.day);
    return true;
  }

  load() {
    if (!this.saving) return;
    let raw = '';
    try { if (fs.existsSync(this.file)) raw = fs.readFileSync(this.file, 'utf8'); } catch (e) { this.log(`Daily board: could not read ${this.file} (${e.code || e.message})`); return; }
    const cutoff = this.cutoff();
    let lines = 0;
    for (const line of raw.split('\n')) {
      if (!line.trim()) continue;
      lines++;
      let e;
      try { e = this.entry(JSON.parse(line)); } catch (x) { continue; }
      if (e && e.day >= cutoff) this.keep(e);
    }
    let bests = 0;
    for (const day of this.byDay.values()) bests += day.size;
    if (lines > bests || (raw && !raw.endsWith('\n'))) this.rewrite();
  }

  rewrite() {
    const lines = [];
    for (const [day, map] of this.byDay) for (const [who, e] of map) lines.push(JSON.stringify(Object.assign({ v: 1, day, who }, e)));
    const tmp = this.file + '.tmp';
    try {
      const fd = fs.openSync(tmp, 'w');
      try { fs.writeSync(fd, lines.length ? lines.join('\n') + '\n' : ''); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
      fs.renameSync(tmp, this.file);
    } catch (e) {
      this.log(`Daily board: could not tidy ${this.file} (${e.code || e.message}); it is left as it was`);
      try { fs.unlinkSync(tmp); } catch (e2) { /* nothing to remove */ }
    }
  }

  // Has this player a line on that day's board already? (A better time of theirs adds no line.)
  has(day, who) {
    const board = this.byDay.get(day);
    return !!board && board.has(who);
  }

  // A finished run. Returns where it leaves that player on the day's board, or null if the run
  // does not count (a time no pair of hands could manage, or a day long gone).
  add(run) {
    const e = this.entry(run);
    if (!e || e.day < this.cutoff()) return null;
    const better = this.keep(e);
    if (better && this.saving) {
      try { fs.appendFileSync(this.file, JSON.stringify(Object.assign({ v: 1 }, e)) + '\n'); } catch (x) {
        if (!this.failed) this.log(`Daily board: could not write to ${this.file} (${x.code || x.message})`);
        this.failed = true;
      }
    }
    for (const day of [...this.byDay.keys()]) if (day < this.cutoff()) { this.byDay.delete(day); this.tops.delete(day); }
    // Their place is one more than the number of players ahead of them: counted, not sorted, so a
    // board of many thousands costs next to nothing each time somebody finishes.
    const board = this.byDay.get(e.day), mine = board.get(e.who);
    let ahead = 0;
    for (const x of board.values()) if (Daily.order(x, mine) < 0) ahead++;
    return { best: mine.ms, improved: better, rank: 1 + ahead, count: board.size };
  }

  // The day's fastest, without anything that says whose browser a line came from. The board is
  // read far more often than it changes, so the answer is kept until a time on it is beaten.
  top(day, limit) {
    const had = this.tops.get(day);
    if (had && had.limit === limit) return had.out;
    const map = this.byDay.get(day), best = []; // the fastest so far, in order, never more than the limit
    if (map && limit > 0) {
      for (const e of map.values()) {
        if (best.length >= limit && Daily.order(e, best[best.length - 1]) >= 0) continue;
        let i = best.length;
        while (i > 0 && Daily.order(e, best[i - 1]) < 0) i--;
        best.splice(i, 0, e);
        if (best.length > limit) best.pop();
      }
    }
    const out = { day, count: map ? map.size : 0, top: best.map((e) => ({ name: e.name, ms: e.ms, at: e.at, id: e.id })) };
    if (map) this.tops.set(day, { limit, out });
    return out;
  }
}
// Faster first; of two equal times, the one set earlier.
Daily.order = (a, b) => a.ms - b.ms || a.at - b.at;
Daily.MIN_MS = 6000;         // 52 cards in under six seconds is a script, not a person
Daily.MAX_MS = 30 * 60000;

module.exports = { Results, Daily, clean };
