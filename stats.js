// The site's numbers: how often it is opened, which pages are looked at and which games are played,
// counted by day. Counts and nothing else: no address, no cookie, no mark for a visitor or a device is
// taken or kept, so nobody can be followed from one page to the next, let alone from one day to
// another. That also means the site cannot tell people apart: a "visit" is the site being opened
// once (the page loading), not a person, and somebody who opens it three times is three visits.
//
// The page says what it is showing as it goes (js/app.js, seen): the kind of page and the game, and
// with the first of them where on the site the visit began, the name of the site it came from (never
// the page there) and whether the screen is a phone's; then each game begun and each one finished.
// Everything said is checked against what the site has (a page kind, a game, a page's address), so
// nothing else can be written here by whoever sends it.
//
// Kept in DATA_DIR as stats.json, a year and a bit of days, written a minute or so after it changes
// and as the server stops. The page that shows them is /stats/<key>: the key is made the first time
// the server starts and kept beside the numbers (stats-key), and without it there is no page.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const KEEP_DAYS = 400;  // days kept
const MAX_NAMES = 80;   // different sites, or pages arrived at, counted by name in a day; the rest are "Others"
const OTHERS = '(others)';
const KINDS = ['home', 'game', 'new', 'lobby', 'play', 'daily', 'results', 'result', 'about', 'hub']; // the pages the app has, and the plain ones (js/seen.js)
const WITH_GAME = ['game', 'new', 'lobby', 'play'];
const dayOf = (now) => new Date(now == null ? Date.now() : now).toISOString().slice(0, 10);
const blank = () => ({ visits: 0, narrow: 0, played: 0, views: {}, land: {}, refs: {}, starts: {}, ends: {} });
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const bump = (o, k, cap) => {
  if (!own(o, k) && cap && Object.keys(o).length >= cap) k = OTHERS;
  o[k] = (own(o, k) ? o[k] : 0) + 1;
};
// The site a visit came from, by name: "google.com", never the page there. Null: none, or not a name.
function siteName(ref) {
  if (typeof ref !== 'string') return null;
  const host = ref.trim().toLowerCase().replace(/^www\./, '');
  return host.length <= 60 && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : null;
}

class Stats {
  // games: the ids of the games there are. isPage(path): is "/hearts" a page of the site?
  constructor({ dir, games, isPage, log }) {
    this.dir = dir;
    this.file = path.join(dir, 'stats.json');
    this.keyFile = path.join(dir, 'stats-key');
    this.games = games || [];
    this.isPage = isPage || (() => false);
    this.log = log || ((m) => console.error(m));
    this.days = {};
    this.dirty = false;
    this.saving = true;
    this.key = null;
    this.load();
  }

  load() {
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      fs.accessSync(this.dir, fs.constants.W_OK);
    } catch (e) {
      this.saving = false;
      this.log(`The site's numbers will not be saved: ${this.dir} cannot be used (${e.code || e.message}).`);
    }
    try {
      const d = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (d && d.v === 1 && d.days && typeof d.days === 'object') {
        for (const [day, kept] of Object.entries(d.days)) {
          if (!/^\d{4}-\d\d-\d\d$/.test(day) || !kept || typeof kept !== 'object') continue;
          const t = blank();
          for (const k of ['visits', 'narrow', 'played']) t[k] = Math.max(0, Math.floor(Number(kept[k]) || 0));
          for (const k of ['views', 'land', 'refs', 'starts', 'ends']) {
            if (kept[k] && typeof kept[k] === 'object') for (const [name, n] of Object.entries(kept[k])) if (Number(n) > 0) t[k][name] = Math.floor(Number(n));
          }
          this.days[day] = t;
        }
      }
    } catch (e) { /* none kept yet, or not ours to read: start from nothing */ }
    // The key to the page: kept, so that the link to it stays the same from one start to the next.
    try {
      const kept = fs.readFileSync(this.keyFile, 'utf8').trim();
      if (/^[A-Za-z0-9_-]{20,80}$/.test(kept)) this.key = kept;
    } catch (e) { /* made below */ }
    if (!this.key && this.saving) {
      const made = crypto.randomBytes(18).toString('base64url');
      try { fs.writeFileSync(this.keyFile, made + '\n', { mode: 0o600 }); this.key = made; } catch (e) { this.log(`The key to the site's numbers could not be kept (${e.code || e.message}): there is no page for them.`); }
    }
  }

  // Is this the key to the page? (Compared in the same time whatever was asked.)
  opens(asked) {
    if (!this.key || typeof asked !== 'string') return false;
    const a = crypto.createHash('sha256').update(asked).digest(), b = crypto.createHash('sha256').update(this.key).digest();
    return crypto.timingSafeEqual(a, b);
  }

  today(now) {
    const day = dayOf(now);
    if (!own(this.days, day)) {
      this.days[day] = blank();
      const all = Object.keys(this.days).sort();
      for (const old of all.slice(0, Math.max(0, all.length - KEEP_DAYS))) delete this.days[old];
    }
    return this.days[day];
  }

  // What a page said, counted. False: it made no sense, and nothing was counted.
  // host: the site's own name as the request gave it, which is never somewhere a visit "came from".
  hit(body, host, now) {
    if (!body || typeof body !== 'object') return false;
    const game = typeof body.game === 'string' && this.games.includes(body.game) ? body.game : null;
    if (body.event != null) {
      if ((body.event !== 'start' && body.event !== 'finish') || !game) return false;
      const t = this.today(now);
      bump(body.event === 'start' ? t.starts : t.ends, game);
      if (body.event === 'start' && body.one === true) t.played++; // the first game begun since the site was opened
      this.dirty = true;
      return true;
    }
    if (typeof body.page !== 'string' || !KINDS.includes(body.page)) return false;
    const withGame = WITH_GAME.includes(body.page);
    if (withGame && !game) return false;
    const t = this.today(now);
    bump(t.views, withGame ? body.page + '/' + game : body.page);
    const first = body.first;
    if (first && typeof first === 'object') { // the site, just opened
      t.visits++;
      if (first.narrow === true) t.narrow++;
      const at = typeof first.land === 'string' && first.land.length <= 80 && (first.land === '/' || this.isPage(first.land)) ? first.land : null;
      bump(t.land, at || OTHERS, MAX_NAMES);
      const from = siteName(first.ref), mine = siteName(String(host || '').replace(/:\d+$/, ''));
      if (from && from !== mine) bump(t.refs, from, MAX_NAMES);
    }
    this.dirty = true;
    return true;
  }

  // The last `count` days, oldest first, each with its numbers (a day with nothing counted is all noughts).
  last(count, now) {
    const out = [], end = Date.parse(dayOf(now) + 'T00:00:00Z');
    for (let k = count - 1; k >= 0; k--) {
      const day = new Date(end - k * 86400000).toISOString().slice(0, 10);
      out.push(Object.assign({ day }, own(this.days, day) ? this.days[day] : blank()));
    }
    return out;
  }

  flush() {
    if (!this.dirty || !this.saving) return;
    try {
      fs.writeFileSync(this.file + '.tmp', JSON.stringify({ v: 1, days: this.days }));
      fs.renameSync(this.file + '.tmp', this.file); // swapped in whole: a crash mid-write leaves the previous file
      this.dirty = false;
    } catch (e) { this.log(`The site's numbers could not be saved (${e.code || e.message}).`); }
  }
}

// ---------- the page ----------

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => Math.round(n).toLocaleString('en-GB');
const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);
const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);
function merged(days, field) {
  const all = {};
  for (const d of days) for (const [k, n] of Object.entries(d[field])) all[k] = (own(all, k) ? all[k] : 0) + n;
  return Object.entries(all).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}
const RANGES = [[7, '7 Days'], [30, '30 Days'], [90, '90 Days'], [365, 'A Year']];
const KIND_WORDS = { game: 'Its Page', new: 'Choosing the Rules', lobby: 'Waiting at a Table', play: 'Playing' };
const PAGE_WORDS = { home: 'The Game List', daily: 'Daily Deals', results: 'Results', result: 'A Shared Result', about: 'About and Privacy', hub: 'Games for a Number of Players' };

// The page of numbers, whole. names: { hearts: 'Hearts', ... }. css: where the style sheet is.
function page(stats, asked, names, now) {
  const span = (RANGES.find(([n]) => n === Number(asked)) || RANGES[1])[0];
  const days = stats.last(span, now);
  const visits = sum(days, (d) => d.visits), views = sum(days, (d) => total(d.views));
  const begun = sum(days, (d) => total(d.starts)), finished = sum(days, (d) => total(d.ends));
  const played = sum(days, (d) => d.played), narrow = sum(days, (d) => d.narrow);
  const share = (n, of) => (of ? Math.round((n / of) * 100) + '%' : '—');
  const game = (id) => (own(names, id) ? names[id] : id);
  const bar = (n, max) => `<td class="nbar"><meter min="0" max="${Math.max(1, max)}" value="${n}" aria-hidden="true"></meter></td>`;
  const table = (cls, heads, rows) => `<table class="ntable ${cls}"><thead><tr>${heads.map((x, i) => `<th scope="col"${i ? ' class="num"' : ''}>${esc(x)}</th>`).join('')}<th></th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
  const none = (what) => `<p class="hint">${esc(what)}</p>`;
  const ranked = (field, label, head, limit, empty) => {
    const rows = merged(days, field).slice(0, limit), max = rows.length ? rows[0][1] : 0;
    return rows.length ? table('', [head, 'Visits'], rows.map(([k, n]) => `<tr><th scope="row">${esc(label(k))}</th><td class="num">${num(n)}</td>${bar(n, max)}</tr>`)) : none(empty);
  };

  const tiles = [
    ['Visits', num(visits), 'Times the site was opened'],
    ['Page Views', num(views), visits ? (views / visits).toFixed(1) + ' a visit' : ''],
    ['Games Begun', num(begun), share(played, visits) + ' of visits began one'],
    ['Games Finished', num(finished), share(finished, begun) + ' of those begun'],
    ['On a Phone', share(narrow, visits), num(narrow) + ' visits on a narrow screen'],
  ].map(([k, v, note]) => `<div class="ntile"><b>${esc(v)}</b><span>${esc(k)}</span><small>${esc(note)}</small></div>`).join('');

  const shown = days.slice(-Math.min(span, 90)).reverse(), most = Math.max(1, ...shown.map((d) => d.visits));
  const byDay = table('ndays', ['Day', 'Visits', 'Page Views', 'Games Begun'], shown.map((d) => {
    const date = new Date(d.day + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
    return `<tr><th scope="row">${esc(date)}</th><td class="num">${num(d.visits)}</td><td class="num">${num(total(d.views))}</td><td class="num">${num(total(d.starts))}</td>${bar(d.visits, most)}</tr>`;
  }));

  const pageRows = merged(days, 'views'), pageMax = pageRows.length ? pageRows[0][1] : 0;
  const pageName = (k) => { const [kind, id] = k.split('/'); return id ? `${game(id)}: ${KIND_WORDS[kind] || kind}` : PAGE_WORDS[kind] || kind; };
  const pages = pageRows.length ? table('', ['Page', 'Views'], pageRows.slice(0, 60).map(([k, n]) => `<tr><th scope="row">${esc(pageName(k))}</th><td class="num">${num(n)}</td>${bar(n, pageMax)}</tr>`)) : none('No pages looked at in these days.');

  const starts = Object.fromEntries(merged(days, 'starts')), ends = Object.fromEntries(merged(days, 'ends'));
  const ids = [...new Set(Object.keys(starts).concat(Object.keys(ends)))].sort((a, b) => (starts[b] || 0) - (starts[a] || 0) || (ends[b] || 0) - (ends[a] || 0));
  const gameMax = Math.max(1, ...ids.map((id) => starts[id] || 0));
  const games = ids.length ? table('', ['Game', 'Begun', 'Finished'], ids.map((id) => `<tr><th scope="row">${esc(game(id))}</th><td class="num">${num(starts[id] || 0)}</td><td class="num">${num(ends[id] || 0)}</td>${bar(starts[id] || 0, gameMax)}</tr>`)) : none('No games begun in these days.');

  const other = (k) => (k === OTHERS ? 'Others' : k);
  const links = RANGES.map(([n, word]) => (n === span ? `<b aria-current="page">${word}</b>` : `<a href="?days=${n}">${word}</a>`)).join(' · ');
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>The Site’s Numbers · Dealer’s Left</title>
<link rel="stylesheet" href="/css/style.css">
</head>
<body>
<main class="numpage">
<h1 class="title">The Site’s Numbers</h1>
<p class="sub">The Last ${esc(RANGES.find(([n]) => n === span)[1])}, to ${esc(new Date(now == null ? Date.now() : now).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }))}</p>
<nav class="nranges" aria-label="How Far Back">${links}</nav>
<div class="ntiles">${tiles}</div>
<section><h2>By Day</h2>${byDay}</section>
<section><h2>Pages Looked At</h2>${pages}</section>
<section><h2>Games</h2>${games}</section>
<section><h2>Where Visits Began</h2>${ranked('land', other, 'Page', 40, 'No visits in these days.')}</section>
<section><h2>Where Visits Came From</h2>${ranked('refs', other, 'Site', 40, 'No visits from another site in these days.')}
<p class="hint">Only visits that followed a link from another site are listed. The rest were typed, bookmarked, opened from an app, or came from a site that does not say.</p></section>
<section><h2>What Is Counted</h2>
<p class="hint">A visit is the site being opened once, not a person: nothing is kept that could tell one visitor from another, so somebody who opens the site three times is three visits, and so is somebody who reloads it twice. A page view is a page of the app shown. A game picked up again after the site is reopened counts as begun again. Days run from midnight in Greenwich. Visitors whose browsers run no scripts, as most robots do not, are not counted at all.</p></section>
</main>
</body>
</html>
`;
}

module.exports = { Stats, page, siteName, KINDS };
