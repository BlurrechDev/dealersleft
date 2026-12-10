// The site's numbers (stats.js): what is counted and what is refused, that nothing but counts is kept,
// that they survive a restart, and that the page showing them opens to its key and to nothing else.
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { Stats, page, siteName } = require('../stats.js');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'dealersleft-stats-'));
const GAMES = ['hearts', 'bridge', 'solitaire'];
const make = (dir) => new Stats({ dir, games: GAMES, isPage: (p) => ['/hearts', '/daily', '/about'].includes(p), log: () => {} });
const DAY = Date.parse('2026-12-10T12:00:00Z');

// ---------- counting ----------
{
  const dir = tmp(), s = make(dir);
  assert(/^[A-Za-z0-9_-]{20,}$/.test(s.key) && s.opens(s.key) && !s.opens(s.key + 'x') && !s.opens('') && !s.opens(null), 'a key is made, and only it opens the page');
  // A visit: the first page said, with where it began and where from.
  assert(s.hit({ page: 'game', game: 'hearts', first: { land: '/hearts', ref: 'www.Google.com', narrow: true } }, 'dealersleft.com', DAY));
  assert(s.hit({ page: 'play', game: 'hearts' }, 'dealersleft.com', DAY));
  assert(s.hit({ page: 'home', first: { land: '/', ref: null, narrow: false } }, 'dealersleft.com', DAY));
  assert(s.hit({ event: 'start', game: 'hearts', one: true }, 'dealersleft.com', DAY));
  assert(s.hit({ event: 'start', game: 'hearts' }, 'dealersleft.com', DAY));
  assert(s.hit({ event: 'finish', game: 'hearts' }, 'dealersleft.com', DAY));
  const t = s.last(1, DAY)[0];
  assert.deepStrictEqual([t.day, t.visits, t.narrow, t.played], ['2026-12-10', 2, 1, 1]);
  assert.deepStrictEqual([t.views, t.land, t.refs, t.starts, t.ends], [{ 'game/hearts': 1, 'play/hearts': 1, home: 1 }, { '/hearts': 1, '/': 1 }, { 'google.com': 1 }, { hearts: 2 }, { hearts: 1 }]);
  // Nothing that is not the site's own is taken: a page kind, a game, an address or a name it does not know.
  for (const bad of [null, 'x', [], {}, { page: 'admin' }, { page: 'play' }, { page: 'play', game: 'nosuch' }, { page: 'play', game: '__proto__' }, { page: 'constructor' }, { page: ['home'] },
    { event: 'start' }, { event: 'start', game: 'poker2' }, { event: 'cheat', game: 'hearts' }, { event: 'finish', game: { toString: () => 'hearts' } }]) {
    assert.strictEqual(s.hit(bad, 'dealersleft.com', DAY), false, 'refused: ' + JSON.stringify(bad));
  }
  assert.deepStrictEqual(s.last(1, DAY)[0].views, t.views, 'and nothing was counted for them');
  // An address that is no page of the site's, or a table's code in one, is "others"; the site itself is nowhere a visit came from; nor is anything that is not a site's name.
  s.hit({ page: 'home', first: { land: '/TYJYAK?t=SECRET', ref: 'dealersleft.com' } }, 'dealersleft.com', DAY);
  s.hit({ page: 'home', first: { land: 42, ref: 'https://evil.example/path?x=1' } }, 'dealersleft.com:443', DAY);
  s.hit({ page: 'home', first: { land: '/about', ref: '<script>' } }, 'www.dealersleft.com', DAY);
  const u = s.last(1, DAY)[0];
  assert.deepStrictEqual([u.land, u.refs], [{ '/hearts': 1, '/': 1, '(others)': 2, '/about': 1 }, { 'google.com': 1 }]);
  assert.deepStrictEqual(['WWW.Bing.com', 'duckduckgo.com', 'localhost', 'a b.com', 'x'.repeat(70) + '.com', 7].map(siteName), ['bing.com', 'duckduckgo.com', null, null, null, null]);
  // Many different names in a day: the first eighty by name, the rest together.
  for (let k = 0; k < 200; k++) s.hit({ page: 'home', first: { land: '/', ref: `site${k}.example` } }, 'dealersleft.com', DAY);
  const many = s.last(1, DAY)[0].refs;
  assert(Object.keys(many).length === 81 && many['(others)'] === 121, 'a cap on the names kept in a day: ' + Object.keys(many).length + ', ' + many['(others)']);
  // What is on disk is counts under those names, and nothing else.
  s.flush();
  const kept = JSON.parse(fs.readFileSync(path.join(dir, 'stats.json'), 'utf8'));
  assert.deepStrictEqual(Object.keys(kept), ['v', 'days']);
  assert.deepStrictEqual(Object.keys(kept.days['2026-12-10']).sort(), ['ends', 'land', 'narrow', 'played', 'refs', 'starts', 'views', 'visits']);
  assert(!/SECRET|TYJYAK|evil|script/.test(JSON.stringify(kept)), 'nothing a page sent is kept but the names the site knows');
  // The same numbers and the same key after a restart; a day of its own for the next day; old days go.
  const again = make(dir);
  assert.strictEqual(again.key, s.key);
  assert.deepStrictEqual(again.last(1, DAY)[0], s.last(1, DAY)[0]);
  again.hit({ page: 'daily', first: { land: '/daily' } }, 'dealersleft.com', DAY + 86400000);
  const two = again.last(2, DAY + 86400000);
  assert.deepStrictEqual([two[0].day, two[1].day, two[1].visits, two[0].visits], ['2026-12-10', '2026-12-11', 1, s.last(1, DAY)[0].visits]);
  for (let k = 2; k < 420; k++) again.hit({ page: 'home' }, 'dealersleft.com', DAY + k * 86400000);
  assert(Object.keys(again.days).length === 400 && !again.days['2026-12-10'], 'four hundred days are kept');
  // A torn or foreign file is no numbers, not a crash.
  fs.writeFileSync(path.join(dir, 'stats.json'), '{"v":1,"days":{"2026-12-10":{"visits":"lots","views":{"home":-4,"about":3}},"nonsense":7}');
  assert.deepStrictEqual(make(dir).days, {});
  fs.writeFileSync(path.join(dir, 'stats.json'), '{"v":1,"days":{"2026-12-10":{"visits":"lots","views":{"home":-4,"about":3}},"nonsense":7}}');
  assert.deepStrictEqual(make(dir).last(1, DAY)[0].views, { about: 3 });
  console.log('stats    ok  visits, pages, games and where from, counted by day; nothing kept but counts under the site’s own names; kept across a restart for 400 days');
}

// ---------- the page ----------
{
  const s = make(tmp());
  assert(/No visits in these days/.test(page(s, null, {}, DAY)), 'an empty page says so');
  s.hit({ page: 'game', game: 'hearts', first: { land: '/hearts', ref: 'google.com', narrow: true } }, 'x', DAY);
  s.hit({ page: 'play', game: 'hearts' }, 'x', DAY);
  s.hit({ event: 'start', game: 'hearts', one: true }, 'x', DAY);
  s.hit({ page: 'about', first: { land: '/about' } }, 'x', DAY - 3 * 86400000);
  const html = page(s, '7', { hearts: 'Hearts <i>' }, DAY);
  assert(html.includes('Hearts &lt;i&gt;: Playing') && !html.includes('<i>'), 'names are written as text');
  assert(html.includes('<b aria-current="page">7 Days</b>') && html.includes('<a href="?days=30">30 Days</a>') && html.includes('noindex'));
  assert(/<div class="ntile"><b>2<\/b><span>Visits<\/span>/.test(html) && /<b>3<\/b><span>Page Views<\/span><small>1\.5 a visit/.test(html) && html.includes('50% of visits began one') && html.includes('google.com'));
  assert(/>\w{3},? 7 Dec</.test(html) && />\w{3},? 10 Dec</.test(html) && />\w{3},? 4 Dec</.test(html) && !/>\w{3},? 3 Dec</.test(html), 'the days asked for, and no more');
  assert(page(s, 'all', {}, DAY).includes('<b aria-current="page">30 Days</b>'), 'anything else asked for is thirty days');
  assert(!/<script|style=|onclick/.test(html), 'nothing the page’s policy would refuse');
  console.log('stats    ok  the page: totals, days, pages, games, where visits began and came from, for 7, 30, 90 days or a year');
}

// ---------- the server ----------
function start(port, dir) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dir, PUBLIC_URL: '', TRUST_PROXY: '' }) });
    child.stdout.on('data', (d) => { if (String(d).includes('is running')) resolve(child); });
    child.stderr.on('data', (d) => process.stderr.write(d));
    child.on('exit', (code) => reject(new Error('server exited ' + code)));
  });
}
const stopped = (child) => new Promise((resolve) => { child.removeAllListeners('exit'); child.on('exit', resolve); child.kill('SIGTERM'); });

(async () => {
  const port = 18391, dir = tmp(), at = `http://127.0.0.1:${port}`;
  let child = await start(port, dir);
  try {
    const say = (body) => fetch(at + '/api/seen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.strictEqual((await say({ page: 'game', game: 'hearts', first: { land: '/hearts', ref: 'news.example.org', narrow: false } })).status, 200);
    assert.strictEqual((await say({ page: 'play', game: 'hearts' })).status, 200);
    assert.strictEqual((await say({ event: 'start', game: 'hearts', one: true })).status, 200);
    assert.strictEqual((await say({ page: 'nosuch' })).status, 400, 'what makes no sense is refused');
    assert.strictEqual((await fetch(at + '/api/seen', { method: 'POST', body: 'page=home' })).status, 415, 'and so is anything but JSON');
    const key = fs.readFileSync(path.join(dir, 'stats-key'), 'utf8').trim();
    // No page without the key: /stats, a wrong key and a near miss are all "no such page".
    for (const miss of ['/stats', '/stats/', '/stats/' + key.slice(0, -1), '/stats/' + key + '/x', '/stats/' + 'a'.repeat(24)]) {
      const res = await fetch(at + miss, { redirect: 'manual' });
      assert.strictEqual(res.status, 404, miss.replace(key, '<key>') + ' answered ' + res.status);
      assert(!(await res.text()).includes('Site’s Numbers'));
    }
    const res = await fetch(at + '/stats/' + key + '?days=7'), html = await res.text();
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual([res.headers.get('cache-control'), res.headers.get('x-robots-tag'), res.headers.get('referrer-policy')], ['no-store', 'noindex, nofollow', 'no-referrer']);
    assert(/content-security-policy/i.test([...res.headers.keys()].join(' ')) && html.includes('Hearts: Playing') && html.includes('news.example.org') && html.includes('/hearts'));
    // The plain pages, which load no app, say they were opened with a script of their own; a page that is not there says nothing.
    assert(/<script src="js\/seen\.js" defer><\/script>/.test(await (await fetch(at + '/about')).text()) && /js\/seen\.js/.test(await (await fetch(at + '/card-games-for-two')).text()));
    assert(!/seen\.js/.test(await (await fetch(at + '/no-such-page')).text()) && !/seen\.js/.test(await (await fetch(at + '/hearts')).text()));
    assert.strictEqual((await fetch(at + '/js/seen.js')).status, 200);
    assert.strictEqual((await say({ page: 'hub', first: { land: '/card-games-for-two', ref: null, narrow: true } })).status, 200);
    // Nothing on the site says where the page is.
    for (const file of ['/', '/robots.txt', '/sitemap.xml', '/about']) assert(!/\/stats/.test(await (await fetch(at + file)).text()), file + ' does not mention it');
    // Guessing at keys runs out.
    let refused = 0;
    for (let k = 0; k < 40; k++) if ((await fetch(at + '/stats/' + 'b'.repeat(20) + k)).status === 429) refused++;
    assert(refused > 10, 'guesses are stopped: ' + refused);
    // Written as the server stops, and there when it starts again.
    await stopped(child); child = null;
    assert.strictEqual(Object.values(JSON.parse(fs.readFileSync(path.join(dir, 'stats.json'), 'utf8')).days)[0].visits, 2, 'the two visits, to a game and to a hub page');
    child = await start(port, dir);
    assert.strictEqual(fs.readFileSync(path.join(dir, 'stats-key'), 'utf8').trim(), key, 'the same key');
    console.log('stats    ok  the server: counted from the page, shown only to the key (a page nothing links to, never kept or listed), guesses stopped, kept across a restart');
    console.log('all good');
  } finally { if (child) await stopped(child); }
})().catch((e) => { console.error(e); process.exit(1); });
