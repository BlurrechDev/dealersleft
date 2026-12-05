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
  return {
    id, game, style: text(r.style, 20), at, secs: num(r.secs), ms: num(r.ms), day: /^\d{4}-\d\d-\d\d$/.test(r.day) ? r.day : null,
    unit: text(r.unit, 12) || 'Pts', low: r.low === true, players,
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
  latest(game, limit) {
    const out = [];
    for (let i = this.list.length - 1; i >= 0 && out.length < limit; i--) if (!game || this.list[i].game === game) out.push(this.list[i]);
    return out;
  }
}

module.exports = { Results, clean };
