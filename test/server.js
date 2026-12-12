// Server checks: starts the real server on a spare port and talks to it over HTTP.
'use strict';
const assert = require('assert');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const { cleanName } = require('../engine/room.js');

function start(port, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(port), HOST: '127.0.0.1', DATA_DIR: require('fs').mkdtempSync(path.join(require('os').tmpdir(), 'dealersleft-test-')) }, env) });
    child.stdout.on('data', (d) => { if (String(d).includes('is running')) resolve(child); });
    // (What the server logs is kept, for the checks that it logged something; quiet: kept and not shown.)
    child.log = '';
    child.stderr.on('data', (d) => { child.log += d; if (!child.quiet) process.stderr.write(d); });
    child.on('exit', (code) => reject(new Error('server exited ' + code)));
  });
}

async function main() {
  // ---------- names ----------
  assert.strictEqual(cleanName('  Paul  '), 'Paul');
  assert.strictEqual(cleanName('Zoë 🎉'), 'Zoë 🎉');
  assert.strictEqual(cleanName("O'Brien-Smith"), "O'Brien-Smith");
  assert.strictEqual(cleanName('<b>x</b>'), 'b x b', 'markup characters are dropped');
  assert(!/[./:]/.test(cleanName('go to www.spam.com/now')), 'no room for a web address');
  assert.strictEqual(cleanName('sh1thead'), '', 'look-alike digits do not get a rude name through');
  assert.strictEqual(cleanName('Dick'), 'Dick', 'ordinary names survive');
  // A name built on a slur or a strong word is dropped, however it is dressed up...
  for (const bad of ['nigger', 'Nigga', 'n1gg3r', 'N I G G E R', 'n.i.g.g.e.r', 'niiiggggger', 'nïggér', 'nіgger' /* a Cyrillic i */, 'ɴɪɢɢᴇʀ', 'ｎｉｇｇｅｒ', '𝓷𝓲𝓰𝓰𝓮𝓻', 'ⓝⓘⓖⓖⓐ',
    'n*gger', 'n**ga', 'n****r', 'ni🅱🅱a', 'xXnigaXx', 'niga99', 'ni99er', 'nlgger', 'ni gger', 'nig ger', 'n i g a', 'sand nigger', 'kneegrow', 'negro',
    'f*ck', 'f**k', 'fu ck', 'fuuuuck', 'fck', 'sh!t', '5h1t', 'sh17head', 'b1tch', 'c0ck', 'c*nt', 'c u n t', 'wh0re', '$lut', 'f@ggot', 'fag', 'f4g', 'twat', 'twats', 'big twat',
    'TheRapist', 'the rapist', 'naz1', 'h1tl3r', 'k1k3', 'sp1c', 'p4k1', 'c00n', 'chink', 'tranny', 'retard', 'pedo', 'nonce', 'rape', 'kkk', 'KYS',
    'Bob1488', '14/88', 'gas the jews', 'kill jews', 'ihatewomen', 'gaybasher']) assert.strictEqual(cleanName(bad), '', 'dropped: ' + bad);
  // ...and the names of real people and places that happen to hold one are not.
  for (const good of ['Nigel', 'Nigella', 'Nigeria', 'Hancock', 'Peacock', 'Cockburn', 'Montenegro', 'Raccoon', 'Pakistan', 'Japan', 'Spice', 'Grape', 'Homer', 'Analyst', 'Cumbria',
    'Titus', 'Fukuda', 'Essex', 'Scunthorpe', 'Therapist', 'Trappist', 'Rapper', 'Nazir', 'Benazir', 'Ignazio', 'Ashkenazi', 'Ishita', 'Harshit123', 'Yamashita', 'Shiitake', 'Siriporn',
    'Kikelomo', 'Dildora', 'Swanky', 'Sweetwater', 'Nightwatch', 'Matt Watson', 'Kat Watts', 'Josh17', 'Ash17', 'Trish 17', 'Josh Itch', 'Glenn Iggy', 'Anna L', 'Ana L', 'Fu K',
    'Knight', 'Bigger', 'Ginger', 'Trigger', 'Jungkook', 'Bassett', 'Никита', '田中', 'J.F.K.', 'A.J. Smith', 'C#Dev', 'Hi!!', 'Player 2', 'xXSlayerXx', 'Bob1975', 'Agent47',
    'M1ke', 'L33t', 'Sp4rky', 'Sh1rley', 'Björk', 'Łukasz', 'Søren', 'Αλέξης', 'Игорь', 'Ash-Tray', 'Reggie', 'Maggie', 'Ziggy', 'Negroni', 'Jagger']) {
    assert.notStrictEqual(cleanName(good), '', 'kept: ' + good);
  }
  assert.strictEqual(Array.from(cleanName('a'.repeat(40))).length, 16);
  console.log('names    ok');

  // ---------- a home-network server ----------
  const A = 'http://127.0.0.1:18377';
  let child = await start(18377, { TIP_URL: '', PUBLIC_URL: '', TRUST_PROXY: '', SOLO_AWAY_MS: '2000' });
  try {
    const post = (p, body, headers) => fetch(A + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers), body: JSON.stringify(body) });
    let res = await fetch(A + '/');
    const html = await res.text();
    assert.strictEqual(res.status, 200);
    const csp = res.headers.get('content-security-policy');
    for (const rule of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "connect-src 'self'", "frame-ancestors 'none'", "require-trusted-types-for 'script'", 'trusted-types logo words']) assert(csp.includes(rule), rule);
    assert(!/unsafe|\*|https?:/.test(csp), 'nothing inline, nothing from elsewhere');
    assert.strictEqual(res.headers.get('x-content-type-options'), 'nosniff');
    assert.strictEqual(res.headers.get('x-frame-options'), 'DENY');
    assert.strictEqual(res.headers.get('cross-origin-opener-policy'), 'same-origin');
    assert.strictEqual(res.headers.get('cross-origin-resource-policy'), 'same-origin');
    assert(res.headers.get('permissions-policy').includes('camera=()'));
    assert(html.includes(`property="og:image" content="${A}/og.png"`), 'the preview picture is a full address');
    assert(html.includes(`property="og:url" content="${A}/"`));
    assert(html.includes(`rel="canonical" href="${A}/"`));
    // The top of the game list as the app draws it, so that nothing moves when the app takes over: the
    // logo as the heading, and a tile for each game, a link to its page.
    assert(/<main id="app"><div class="screen home wide">\n<div class="brand"><h1><svg aria-hidden="true" [^]*<span class="vh">Dealer’s Left<\/span><\/h1>/.test(html), 'the logo, as the heading');
    assert(html.includes('<div class="gamegrid pre"><a class="gamecard g-poker" href="poker"><span class="logo" aria-hidden="true"><div class="card black l1" data-card="AS">'), 'each game a tile');
    assert(html.includes('<i>♠\uFE0E</i></span><span class="pip">♠\uFE0E</span>') && !/[♠♥♦♣](?!\uFE0E)/.test(/<div class="gamegrid pre">.*?<\/a><\/div>/.exec(html)[0]), 'each suit with the mark that keeps it a letter on a phone, as the app writes it');
    // Join With a Code leads to the box for a code, by an address the app cannot take for a table's
    // code (four to eight letters); the box is there, in a sheet as the app draws it, and so are the
    // words and links under the tiles.
    assert(html.includes('<a href="#join-with-a-code">Join With a Code</a>') && html.includes('<div class="sheet" id="join-with-a-code"><form class="codejoin"><span class="flabel">Have a Table Code?</span>'), 'Join With a Code leads to the code box');
    assert(!html.includes('id="friends"') && /<div class="sheet">\n<h2>More Ways to Play<\/h2>[^]*<h2>Card Games by Number of Players<\/h2>[^]*<h2>Play With Friends<\/h2>\n<p class="howto">/.test(html), 'the rest of the game list, in a sheet as the app draws it');
    // The style sheet centres a short last row of tiles on the server's page for as many columns as fit
    // at each width (.gamegrid.pre), which is what the app sets (gridColumns in js/app.js) so long as
    // evening out the rows never takes a column away: true of the games there are now.
    const games = require('../engine/guide.js').GAMES.length;
    for (const fit of [2, 3, 4, 5]) assert.strictEqual(Math.ceil(games / Math.ceil(games / fit)), fit, `with ${games} games the app sets ${fit} columns where ${fit} fit: else .gamegrid.pre in css/style.css needs the columns the app sets`);
    // The page names each of its files by fingerprint. Asked for that way a file may be kept for a year;
    // asked for plainly, or by a fingerprint that is no longer the file's, the browser must check each time.
    const linked = Array.from(html.matchAll(/(?:src|href|data-words)="((?:css|js|engine)\/[\w.-]+|favicon\.svg|apple-touch-icon\.png)\?v=([0-9a-f]{16})"/g));
    assert.strictEqual(linked.length, 5, 'the style sheet, the scripts as one file, the long words and the two icons each carry a fingerprint');
    assert(/<body data-words="engine\/guidetext\.js\?v=\w+">/.test(html) && !/<script src="engine\/guidetext/.test(html), 'how to play each game is named for the app to load once the page is drawn, not loaded with it');
    assert(!/(?:src|href|data-words)="(?:css|js|engine)\/[\w.-]+"/.test(html), 'none is left without one');
    {
      // The app's Trusted Types policy for that one address (js/app.js) passes it, with the fingerprint
      // the server gave it or without, and nothing else; it holds the pattern itself and never reads the page.
      const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
      const at = /const WORDS_AT = (\/.+\/);/.exec(app), policy = /createPolicy\('words', \{ createScriptURL: (.+) \}\);/.exec(app);
      assert(at && policy && !/document|dataset/.test(policy[1]), 'the policy looks at nothing on the page');
      const pass = vm.runInNewContext(`const WORDS_AT = ${at[1]}; (${policy[1]})`);
      const words = /<body data-words="([^"]+)">/.exec(html)[1];
      assert.strictEqual(pass(words), words, 'the address the server wrote');
      assert.strictEqual(pass('engine/guidetext.js'), 'engine/guidetext.js', 'and the file by its plain name, as when the page is opened from disk');
      for (const no of ['https://elsewhere.example/engine/guidetext.js', '//elsewhere.example/engine/guidetext.js?v=abc', 'engine/guidetext.js?v=abc&x=1', 'engine/guidetext.js?v=xyz', 'engine/guidetext.js?v=', 'engine/guidetext.js#x',
        'engine/other.js', 'js/app.js', 'data:text/javascript,1', 'engine/guidetext.js\n//elsewhere.example', '', null, ['engine/guidetext.js']]) assert.strictEqual(pass(no), 'about:blank', JSON.stringify(no));
    }
    const [, name, v] = linked.find((m) => m[1] === 'js/all.js');
    res = await fetch(`${A}/${name}?v=${v}`, { headers: { 'Accept-Encoding': 'identity' } });
    assert.strictEqual(res.headers.get('cache-control'), 'public, max-age=31536000, immutable');
    // Every script index.html names, in its order, each as it is sent alone
    // (made smaller, every line kept), with a line naming it before it. Nothing else is loaded.
    const all = await res.text(), page = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const names = Array.from(page.matchAll(/<script src="([^"]+)" defer><\/script>/g), (m) => m[1]);
    assert(names.length >= 20 && names[names.length - 1] === 'js/app.js');
    const alone = await Promise.all(names.map((n) => fetch(`${A}/${n}`, { headers: { 'Accept-Encoding': 'identity' } }).then((r) => r.text())));
    assert.strictEqual(all, names.map((n, i) => `;// ${n}\n${alone[i]}\n`).join(''), 'js/all.js is the scripts, one after another');
    assert.strictEqual((html.match(/<script src=/g) || []).length, 1, 'and the page loads that, no more');
    assert(/<script src="js\/all\.js\?v=\w+" defer fetchpriority="high"><\/script>\n/.test(html), 'deferred, so the page is drawn without waiting for it');
    // Run in order, the engines, the table, the guide and the logo leave themselves where the page's
    // own scripts look for them (which need a page to run: test/layout.js loads js/ui.js against one).
    const box = { console, setTimeout, clearTimeout, setInterval, clearInterval };
    box.self = box.window = box;
    vm.runInNewContext(all.slice(0, all.indexOf(';// js/ui.js\n')), box, { filename: 'js/all.js' });
    for (const id of ['cards', 'poker', 'stud', 'hearts', 'bridge', 'rummy', 'gin', 'blackjack', 'solitaire', 'freecell', 'spider', 'room', 'guide', 'logo']) assert(box.CT[id], 'window.CT.' + id);
    assert.deepStrictEqual(Object.keys(box.CT.room.GAMES).sort(), Object.keys(require('../engine/room.js').GAMES).sort(), 'every game, as on the server');
    assert.strictEqual((await fetch(`${A}/${name}?v=0123456789abcdef`)).headers.get('cache-control'), 'no-cache', 'a stale fingerprint is not kept');
    assert.strictEqual((await fetch(`${A}/css/style.css?v=${linked.find((m) => m[1] === 'css/style.css')[2]}`)).headers.get('cache-control'), 'public, max-age=31536000, immutable');

    res = await fetch(A + '/og.png');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get('cross-origin-resource-policy'), 'cross-origin', 'a link preview may show the picture');
    assert.strictEqual(res.headers.get('content-type'), 'image/png');
    const stamp = res.headers.get('last-modified');
    await res.arrayBuffer();
    assert.strictEqual((await fetch(A + '/og.png', { headers: { 'If-Modified-Since': stamp } })).status, 304);
    assert(/max-age=\d+/.test(res.headers.get('cache-control')), 'the preview picture may be kept for a while');
    // Text is sent compressed, each form with its own tag, and not sent again to a browser that has it.
    for (const coding of ['br', 'gzip', 'identity']) {
      res = await fetch(A + '/js/app.js', { headers: { 'Accept-Encoding': coding } });
      const body = await res.text(), tag = res.headers.get('etag');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers.get('content-encoding'), coding === 'identity' ? null : coding, coding);
      assert.strictEqual(res.headers.get('vary'), 'Accept-Encoding');
      assert.strictEqual(res.headers.get('cache-control'), 'no-cache');
      assert(body.includes('use strict') && body.length > 50000, 'the whole script arrives, readable, as ' + coding);
      // Without its comments and indentation, and with every line where it is in the file.
      const written = require('fs').readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
      assert(!/^[ \t]|^\/\/|[ \t]$/m.test(body) && body.length < written.length * 0.85, 'minified');
      assert.strictEqual(body.split('\n').length, written.split('\n').length, 'line for line');
      if (coding !== 'identity') assert(Number(res.headers.get('content-length')) < body.length / 2.5, 'and much smaller on the wire as ' + coding);
      assert.strictEqual((await fetch(A + '/js/app.js', { headers: { 'Accept-Encoding': coding, 'If-None-Match': tag } })).status, 304);
      assert.strictEqual((await fetch(A + '/js/app.js', { headers: { 'Accept-Encoding': coding, 'If-None-Match': '"something-else"' } })).status, 200);
    }
    res = await fetch(A + '/', { headers: { 'Accept-Encoding': 'br' } });
    assert.strictEqual((await fetch(A + '/', { headers: { 'Accept-Encoding': 'br', 'If-None-Match': res.headers.get('etag') } })).status, 304, 'the page itself too');
    res = await fetch(A + '/css/style.css', { method: 'HEAD' });
    assert(res.status === 200 && Number(res.headers.get('content-length')) > 1000 && (await res.text()) === '', 'HEAD gives the headers alone');
    // Whether the server is up, and nothing more: how busy it is, is for whoever holds STATUS_TOKEN (see the full server below).
    assert.deepStrictEqual(await (await fetch(A + '/api/status')).json(), { ok: true });
    assert.deepStrictEqual(await (await fetch(A + '/api/status', { headers: { Authorization: 'Bearer some-guess-at-a-token' } })).json(), { ok: true }, 'none is set here');
    for (const p of ['/server.js', '/package.json', '/test/sim.js', '/css/../server.js', '/.git/config']) assert.strictEqual((await fetch(A + p)).status, 404, p + ' is not served');

    const info = await (await fetch(A + '/api/info')).json();
    assert.strictEqual(info.tip, null, 'no tip link until one is configured');
    assert(Array.isArray(info.addresses));

    // A page on another site cannot post here through a visitor's browser.
    for (const from of ['cross-site', 'same-site']) assert.strictEqual((await post('/api/create', { gameId: 'pickup' }, { 'Sec-Fetch-Site': from })).status, 403, from);
    assert.strictEqual((await post('/api/action', { room: 'ZZZZZZ', pid: 'x', action: { type: 'here' } }, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
    // Nor through an older browser, which says where a post came from only in Origin.
    for (const origin of ['https://elsewhere.example', 'http://127.0.0.1:9999', 'null']) assert.strictEqual((await post('/api/create', { gameId: 'pickup' }, { Origin: origin })).status, 403, origin);
    assert.strictEqual((await post('/api/solo', { id: 'mark-aaaaaaaa-0009', game: null }, { Origin: A })).status, 200, 'its own address is this site');
    // Nor with a form: every post is JSON, and says so.
    for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x', 'application/jsonp', null]) {
      const r = await fetch(A + '/api/solo', { method: 'POST', headers: type ? { 'Content-Type': type } : {}, body: type ? JSON.stringify({ id: 'mark-aaaaaaaa-0009', game: null }) : undefined });
      assert.strictEqual(r.status, 415, 'refused as ' + type);
    }
    assert.strictEqual((await post('/api/solo', { id: 'mark-aaaaaaaa-0009', game: null }, { 'Content-Type': 'application/json; charset=utf-8' })).status, 200, 'JSON with its character set');
    // A request that is not one object is refused in so many words; a game that is no game is the default game.
    for (const body of [null, [], 5, 'room']) assert.deepStrictEqual(await (await post('/api/action', body)).json(), { error: 'Bad Request' }, JSON.stringify(body));
    const odd = (await (await post('/api/create', { gameId: 'constructor' })).json()).code;
    assert.strictEqual((await (await fetch(`${A}/api/table?code=${odd}`)).json()).gameId, 'hearts');
    const { code } = await (await post('/api/create', { gameId: 'pickup', options: { players: 2 } }, { 'Sec-Fetch-Site': 'same-origin' })).json();
    assert(/^[A-Z]{6}$/.test(code), 'six-letter table code: ' + code);
    const pid = 'testplayer0001';
    assert.strictEqual((await fetch(`${A}/api/events?room=${code}&pid=${pid}`)).status, 403, 'no updates before joining');
    assert.strictEqual((await post('/api/action', { room: code, pid, action: { type: 'join', name: 'sh1t <b>' } })).status, 200);
    // A move refused is told to the player as the game says it. So is a request with the wrong kind of
    // thing in it (a name, a table code or a card no string can be made of, a list a thousand deep):
    // refused in plain words, 400, and never a fault here (which would be answered 500, and logged).
    assert.deepStrictEqual(await (await post('/api/action', { room: code, pid, action: { type: 'game', action: { type: 'grab' } } })).json(), { error: 'You Are Not Playing at This Table' });
    {
      const no = { toString: 1, valueOf: 1 }, deep = JSON.parse('['.repeat(1000) + ']'.repeat(1000)), was = child.log.length;
      for (const [body, error] of [
        [{ room: code, pid: 'testplayer0009', action: { type: 'join', name: no } }, 'Unknown Move'],
        [{ room: code, pid: 'testplayer0009', action: { type: 'join', name: 'Ann', key: deep } }, 'Unknown Move'],
        [{ room: no, pid, action: { type: 'join', name: 'Ann' } }, 'Bad Table Code'],
        [{ room: [code], pid, action: { type: 'join', name: 'Ann' } }, 'Bad Table Code'],
        [{ room: code, pid: no, action: { type: 'join', name: 'Ann' } }, 'Bad Player ID'],
        [{ room: code, pid, action: no }, 'Unknown Move'],
        [{ room: code, pid, action: [{ type: 'start' }] }, 'Unknown Move'],
        [{ room: code, pid, action: { type: 'remove', seat: no } }, 'Unknown Move'],
        [{ room: code, pid, action: { type: 'game', action: { type: 'grab', card: no } } }, 'Unknown Move'],
        [{ room: code, pid, action: { type: 'game', action: { type: 'grab', card: deep } } }, 'Unknown Move'],
        [{ room: code, pid, action: { type: 'game', action: 'grab' } }, 'Unknown Move'],
      ]) {
        res = await post('/api/action', body);
        assert.deepStrictEqual([res.status, await res.json()], [400, { error }], JSON.stringify(body).slice(0, 90));
      }
      assert.strictEqual((await post('/api/action', { room: code, pid, action: { type: 'configure', options: { players: no, pace: deep } } })).status, 200, 'rules that are no rules are dropped, as ever');
      assert.strictEqual((await fetch(`${A}/api/events?room=${code}&pid=testplayer0009`)).status, 403, 'and nobody was seated by any of it');
      assert.strictEqual(child.log.slice(was), '', 'nothing of it is a fault for the log');
    }
    const stream = await fetch(`${A}/api/events?room=${code}&pid=${pid}`);
    assert.strictEqual(stream.status, 200);
    const reader = stream.body.getReader();
    let text = '';
    while (!text.includes('data: ')) text += Buffer.from((await reader.read()).value).toString();
    await reader.cancel();
    const view = JSON.parse(text.slice(text.indexOf('data: ') + 6).split('\n')[0]);
    assert.strictEqual(view.seats[0].name, 'Player', 'a rude name falls back to the default');
    assert.strictEqual(view.gameId, 'pickup');

    // People playing the computer: the page says so, the list of games counts them, and they are forgotten when they stop.
    {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const soloNow = async () => { await wait(600); return (await (await fetch(A + '/api/rooms')).json()); };
      let list = await soloNow();
      assert.deepStrictEqual(list.solo, {}, 'nobody yet: ' + JSON.stringify(list.solo));
      assert.strictEqual(list.soloEvery, 30000, 'the page is told how often to say so');
      assert.strictEqual(list.soloIdle, 600000, 'and how long without a move is no longer playing');
      const marks = ['mark-aaaaaaaa-0001', 'mark-aaaaaaaa-0002', 'mark-aaaaaaaa-0003'];
      assert.strictEqual((await post('/api/solo', { id: marks[0], game: 'hearts' }, { 'Sec-Fetch-Site': 'same-origin' })).status, 200);
      await post('/api/solo', { id: marks[1], game: 'hearts' });
      await post('/api/solo', { id: marks[2], game: 'rummy' });
      await post('/api/solo', { id: marks[0], game: 'hearts' }); // the same page again is still one player
      assert.deepStrictEqual((await soloNow()).solo, { hearts: 2, rummy: 1 });
      await post('/api/solo', { id: marks[1], game: 'shed' });   // a page that starts another game moves
      assert.deepStrictEqual((await soloNow()).solo, { hearts: 1, rummy: 1, shed: 1 });
      for (const bad of [{ id: 'short', game: 'hearts' }, { id: marks[0] + ' <b>', game: 'hearts' }, { game: 'hearts' }, { id: marks[0], game: 'nosuchgame' }, { id: marks[0], game: 'constructor' }, { id: marks[0], game: 7 }]) {
        assert.strictEqual((await post('/api/solo', bad)).status, 400, 'refused: ' + JSON.stringify(bad));
      }
      assert.strictEqual((await post('/api/solo', { id: marks[0], game: 'hearts' }, { 'Sec-Fetch-Site': 'cross-site' })).status, 403, 'not from another site');
      // A table here with one person at it and a game going is somebody playing the computer too.
      const alone = (await (await post('/api/create', { gameId: 'solitaire', options: { players: 1 } })).json()).code, me = 'testplayer0002';
      await post('/api/action', { room: alone, pid: me, action: { type: 'join', name: 'Ann' } });
      const watching = await fetch(`${A}/api/events?room=${alone}&pid=${me}`), feed = watching.body.getReader();
      await feed.read();
      await post('/api/solo', { id: marks[2], game: null }); // and one who stops is gone at once
      assert.deepStrictEqual((await soloNow()).solo, { hearts: 1, shed: 1 }, 'a table not yet started is nobody playing');
      assert.strictEqual((await post('/api/action', { room: alone, pid: me, action: { type: 'start' } })).status, 200);
      await post('/api/solo', { id: marks[2], game: 'rummy' });
      assert.deepStrictEqual((await soloNow()).solo, { hearts: 1, rummy: 1, shed: 1, solitaire: 1 });
      // A phone turned to another tab stops the page and closes its connection: the player has
      // looked away, not stopped, and is counted a few minutes more (two seconds, in this test).
      await feed.cancel();
      assert.deepStrictEqual((await soloNow()).solo, { hearts: 1, rummy: 1, shed: 1, solitaire: 1 }, 'a table whose page has gone quiet is still counted');
      await wait(2000);
      await post('/api/solo', { id: marks[2], game: null });
      assert.deepStrictEqual((await soloNow()).solo, { hearts: 1, shed: 1 }, 'but only for a while');
      // The day's games are played at a table of one here, so they are counted the same way:
      // today's Daily Scatter, today's Daily Solitaire, and a previous day played again.
      const first = 'testplayer0003', runs = [];
      for (const [gameId, options] of [['pickup', { players: 1, rounds: 1, daily: true }], ['solitaire', { players: 1, daily: true }], ['pickup', { players: 1, rounds: 1, daily: true, day: '2026-12-05', past: true }]]) {
        const made = (await (await post('/api/create', { gameId, options })).json()).code;
        await post('/api/action', { room: made, pid: first, action: { type: 'join', name: 'Bea' } });
        const stream = await fetch(`${A}/api/events?room=${made}&pid=${first}`), read = stream.body.getReader();
        await read.read();
        assert.strictEqual((await post('/api/action', { room: made, pid: first, action: { type: 'start' } })).status, 200);
        runs.push(read);
      }
      await post('/api/solo', { id: marks[2], game: null });
      await soloNow();
      // A table starting (or its player going) is seen in the list within a second, not at the list's next five-second turn.
      const late = (await (await post('/api/create', { gameId: 'solitaire', options: { players: 1, daily: true } })).json()).code;
      await post('/api/action', { room: late, pid: 'testplayer0004', action: { type: 'join', name: 'Cal' } });
      const held = await fetch(`${A}/api/events?room=${late}&pid=testplayer0004`), hold = held.body.getReader();
      await hold.read();
      await post('/api/action', { room: late, pid: 'testplayer0004', action: { type: 'start' } });
      assert.deepStrictEqual((await soloNow()).solo, { hearts: 1, shed: 1, pickup: 2, solitaire: 2 }, 'the daily games count as playing alone, as soon as they start');
      await post('/api/action', { room: late, pid: 'testplayer0004', action: { type: 'leave' } });
      assert.deepStrictEqual((await soloNow()).solo, { hearts: 1, shed: 1, pickup: 2, solitaire: 1 }, 'and stop counting as soon as the player leaves the table');
      await hold.cancel();
      // A game against the computer in a tab going to the background says so once ("away") and is
      // counted for the same while, with no more heard from it.
      assert.strictEqual((await post('/api/solo', { id: marks[2], game: 'rummy', away: true })).status, 200);
      for (const read of runs) await read.cancel();
      assert.deepStrictEqual((await soloNow()).solo, { hearts: 1, shed: 1, rummy: 1, pickup: 2, solitaire: 1 }, 'pages in the background are still counted');
      await wait(2000);
      await post('/api/solo', { id: marks[1], game: null });
      assert.deepStrictEqual((await soloNow()).solo, { hearts: 1 }, 'for a while: the page that is still saying so every half minute is the one left');
      for (const m of marks) await post('/api/solo', { id: m, game: null });
      list = await soloNow();
      assert.deepStrictEqual(list.solo, {}, 'everybody stopped, and the table with nobody watching it is not counted: ' + JSON.stringify(list.solo));
    }

    // An invitation: what the table is, for the page its link opens, and a link preview naming the host
    // and the game, kept out of search engines. A code that is no table says nothing more.
    let invited;
    {
      invited = (await (await post('/api/create', { gameId: 'hearts', options: { style: 'american', players: 4 } })).json()).code;
      await post('/api/action', { room: invited, pid: 'hostplayer0009', action: { type: 'join', name: "Ann O'Brien" } });
      const facts = await (await fetch(`${A}/api/table?code=${invited.toLowerCase()}`)).json();
      assert.deepStrictEqual([facts.code, facts.gameId, facts.style, facts.host, facts.players, facts.seats, facts.started, facts.over], [invited, 'hearts', 'american', "Ann O'Brien", 1, 4, false, false]);
      assert.deepStrictEqual(await (await fetch(`${A}/api/table?code=ZZZZZZ`)).json(), { error: 'There Is No Table With That Code' });
      const page = await (await fetch(`${A}/?t=${invited}`)).text();
      assert(page.includes(`<meta property="og:title" content="Join Ann O'Brien’s Hearts Table">`) && page.includes(`<title>Join Ann O'Brien’s Hearts Table · Dealer’s Left</title>`), 'the preview names the host and the game');
      assert(page.includes('<meta name="robots" content="noindex">') && page.includes(`property="og:url" content="${A}/?t=${invited}"`) && page.includes(`content="${A}/og/hearts.png"`));
      assert(page.includes('1 of 4 seated'), 'and how many are seated');
      const none = await (await fetch(`${A}/?t=QQQQQQ`)).text();
      assert(none.includes('<meta property="og:title" content="Join a Table at Dealer’s Left">') && none.includes('noindex') && !none.includes('og/hearts.png'), 'a code that is no table');
    }

    // Tables can only be created so fast from one address.
    // (Each is left at once, which closes it: this is about how fast, not how many. That is the public server's, below.)
    const made = [];
    for (let i = 0; i < 36; i++) {
      const r = await post('/api/create', { gameId: 'hearts' }), made1 = r.status === 200 && (await r.json()).code;
      made.push(r.status);
      if (made1) for (const type of ['join', 'leave']) await post('/api/action', { room: made1, pid: 'ratetest00001', action: { type, name: 'Rae' } });
    }
    assert(made.includes(429) && made.filter((s) => s === 200).length <= 30, 'creating tables is limited: ' + made);
    assert(made.slice(0, 20).every((s) => s === 200), 'but a crowd behind one address is let in: ' + made);

    // Guessing codes is cut off, and then even a right guess is refused for a while.
    const guesses = [];
    for (let i = 0; i < 26; i++) guesses.push((await post('/api/action', { room: 'ZZZZZ' + 'ABCDEFGHJKMNPQRSTUVWXYZABC'[i], pid, action: { type: 'join', name: 'x' } })).status);
    assert.strictEqual(guesses[0], 404);
    assert.strictEqual(guesses[25], 429, 'guessing table codes is cut off: ' + guesses);
    assert.strictEqual((await post('/api/action', { room: code, pid: 'testplayer0777', action: { type: 'join', name: 'x' } })).status, 429);
    // But somebody already at the table they name is no guesser: they play on, whatever else their address is up to.
    assert.strictEqual((await post('/api/action', { room: code, pid, action: { type: 'here' } })).status, 200, 'a player at their own table is not put out by the guessing');
    // So is looking tables up for an invitation, and an invitation's preview no longer looks.
    assert.strictEqual((await fetch(`${A}/api/table?code=${invited}`)).status, 429, 'looking up a table, once guessing is cut off');
    assert((await (await fetch(`${A}/?t=${invited}`)).text()).includes('content="Join a Table at Dealer’s Left"'), 'an invitation\'s preview, once guessing is cut off');
    console.log('server   ok  home network: files, headers, table codes, invitations, name filter, players against the computer and at the daily games, limits, JSON and Origin only, the wrong kind of thing refused and no fault');
  } finally { child.kill(); }

  // ---------- a public server behind a proxy ----------
  const B = 'http://127.0.0.1:18378';
  // A finished public game already on file, to be shared by its link.
  const dataB = require('fs').mkdtempSync(path.join(require('os').tmpdir(), 'dealersleft-test-'));
  require('fs').writeFileSync(path.join(dataB, 'results.jsonl'), JSON.stringify({ v: 1, id: 'abc123def456', game: 'tripoley', at: Date.now(), unit: 'Chips',
    players: [{ name: 'Ada', score: 180, won: false }, { name: 'Tom & "Jo" <b>', score: 268, won: true }] }) + '\n'
    + JSON.stringify({ v: 1, id: 'pts111def456', game: 'hearts', at: Date.now(), unit: 'Pts', low: true, players: [{ name: 'Kit', score: 1, won: true }, { name: 'Lou', score: 26, won: false }] }) + '\n'
    // (Names as they might be in a file from before names were tidied: a "$" must be nothing but a "$".)
    + JSON.stringify({ v: 1, id: 'usd111def456', game: 'hearts', at: Date.now() - 86400000, unit: 'Pts', low: true, players: [{ name: "$1 $& $' Sam", score: 3, won: true }, { name: 'Big $$ Lou', score: 40, won: false }] }) + '\n');
  // And a time on today's Daily Solitaire board, for that game's page.
  const today = new Date().toISOString().slice(0, 10);
  require('fs').writeFileSync(path.join(dataB, 'daily-solitaire.jsonl'), JSON.stringify({ v: 1, day: today, who: 'k1', name: '<i>Ada</i>', ms: 185300, at: Date.now(), id: 'd1' }) + '\n');
  require('fs').writeFileSync(path.join(dataB, 'daily-freecell.jsonl'), JSON.stringify({ v: 1, day: today, who: 'k2', name: 'Bea', ms: 241000, at: Date.now(), id: 'd2' }) + '\n');
  child = await start(18378, { TIP_URL: 'https://example.com/tip', PUBLIC_URL: 'https://cards.example', TRUST_PROXY: '1', DATA_DIR: dataB, EVICT_MS: '1500' });
  try {
    const html = await (await fetch(B + '/')).text();
    assert(html.includes('property="og:image" content="https://cards.example/og.png"'));
    // A game, in a page's structured data, is a VideoGame and a WebApplication at once.
    const isGame = (x) => [].concat(x['@type']).includes('VideoGame');
    // For search engines: a sitemap named in robots.txt, and what the site is, with its address.
    const robots = await (await fetch(B + '/robots.txt')).text();
    assert(/Disallow: \/api\//.test(robots) && robots.includes('Sitemap: https://cards.example/sitemap.xml'), robots);
    const map = await fetch(B + '/sitemap.xml');
    const mapText = await map.text();
    assert(/xml/.test(map.headers.get('content-type')) && mapText.includes('<loc>https://cards.example/</loc>'));
    assert(mapText.includes('<loc>https://cards.example/tripoley</loc>') && mapText.includes('<loc>https://cards.example/52-pickup</loc>'), 'every game\'s own page is in the sitemap');
    // Each game's own page: the page itself, with its own title, description and address, and the
    // game's words written in where the app will go, readable without running a script.
    const trip = await fetch(B + '/tripoley'), tripText = await trip.text();
    assert.strictEqual(trip.status, 200);
    assert(tripText.includes("<title>Play Tripoley (Michigan Rummy) Online, Free · Dealer’s Left</title>"), 'its own title, with the other name people search for');
    assert(tripText.includes('rel="canonical" href="https://cards.example/tripoley"') && tripText.includes('property="og:url" content="https://cards.example/tripoley"'));
    assert(/<meta name="description" content="Play Tripoley \(Tripoli, or Michigan Rummy\) free online[^"]*">/.test(tripText) && !tripText.includes('noindex'));
    // The other names a game goes by: on its page, and in its structured data.
    assert(tripText.includes('<p class="leadlabel aka">Also Known As Tripoli and Michigan Rummy</p>'), 'its other names, on the page');
    const shedText = await fetch(B + '/shed').then((r) => r.text());
    assert(shedText.includes('Also Known As Shithead, Palace and Karma'));
    const shedLd = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(shedText)[1]);
    assert.deepStrictEqual(shedLd['@graph'].find(isGame).alternateName, ['Shithead', 'Palace', 'Karma']);
    // Omnibus Hearts: a way of playing Hearts with a page of its own.
    const omni = await fetch(B + '/omnibus-hearts'), omniText = await omni.text();
    assert.strictEqual(omni.status, 200);
    assert(omniText.includes('<h1>Play Omnibus Hearts Online</h1>') && omniText.includes('rel="canonical" href="https://cards.example/omnibus-hearts"'));
    assert.deepStrictEqual(require('../engine/guide.js').byPath('omnibus-hearts').options, { style: 'american', jack: true });
    // Each game page's link preview shows that game, and the picture is served.
    assert(tripText.includes('property="og:image" content="https://cards.example/og/tripoley.png"') && tripText.includes('name="twitter:image" content="https://cards.example/og/tripoley.png"'));
    const pic = await fetch(B + '/og/tripoley.png');
    assert.strictEqual(pic.status, 200);
    assert.strictEqual(pic.headers.get('content-type'), 'image/png');
    assert.strictEqual((await fetch(B + '/og/nothing.png')).status, 404);
    // IndexNow: the key search engines check, served as the plain file it is.
    const key = await fetch(B + '/indexnow.txt');
    assert.strictEqual(key.status, 200);
    assert.strictEqual((await key.text()).trim(), fs.readFileSync(path.join(__dirname, '..', 'indexnow.txt'), 'utf8').trim());
    assert(/<main id="app"><div class="screen home lobby">\n<header class="bar"><a class="icon back homelink" href="\.\/"[\s\S]*<h1>Play Tripoley Online<\/h1>[\s\S]*<div class="sheet">\n<h2>How to Play Tripoley<\/h2>\n<p class="leadlabel">3 to 7 Players\. [\s\S]*<p class="howto">[\s\S]*<span class="sH">♥\uFE0E<\/span>/.test(tripText), 'how to play, written in, in a sheet as the app draws it');
    // New Game as the app first draws it, from panels.json (node deploy/panels.js): the rules, then the
    // buttons, links the app acts on as it starts; then Join a Table. Every game's page has one kept.
    assert(/<div class="sheet"><h2>New Game<\/h2><div class="options"><div class="field"><span class="flabel">[^]*?<details class="custom"><summary>Customise the Rules<\/summary><\/details><\/div><div class="cta"><a class="btn primary big" href="#\/tripoley\/new">Play Against the Computer<\/a><a class="btn big" href="#\/tripoley\/new">Host a Table for Friends<\/a><\/div><\/div>\n<div class="sheet"><h2>Join a Table<\/h2><p class="hint">No open Tripoley tables right now\. Host one above, or join a private table with its code below\.<\/p><form class="codejoin">/.test(tripText), 'New Game and Join a Table, as the app draws them');
    const panels = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'panels.json'), 'utf8')).pages;
    for (const g of require('../engine/guide.js').GAMES.concat(require('../engine/guide.js').VARIANTS)) assert(panels[g.path] && panels[g.path].play && typeof panels[g.path].panel === 'string', `a New Game panel kept for /${g.path}: run node deploy/panels.js`);
    assert(tripText.includes('<div class="more"><a class="btn" href="./#/results">Tripoley Results</a></div>'), 'and the way to its results');
    assert(tripText.includes('<a href="52-pickup">52 Pickup</a>') && !tripText.includes('<a href="tripoley">'), 'links to the other games');
    assert(/src="js\/all\.js\?v=\w+"/.test(tripText), 'and the app, to play');
    assert.strictEqual((await fetch(B + '/52-pickup')).status, 200);
    // (A game's short name as an address: no page of its own, so the game has one address only. Some are sent
    // on to the game, as /gin always was and /pickup, /stud, /pineapple and /draw are since 12 December 2026.)
    assert.strictEqual((await fetch(B + '/rummy500')).status, 404, 'a game\'s page is at its own address only');
    for (const [from, to] of [['/pickup', '/52-pickup'], ['/52pickup', '/52-pickup'], ['/stud', '/seven-card-stud'], ['/pineapple', '/pineapple-poker'], ['/draw', '/five-card-draw']]) {
      const r = await fetch(B + from, { redirect: 'manual' });
      assert.deepStrictEqual([r.status, r.headers.get('location')], [301, to], `${from} is sent on to ${to}`);
    }
    // The site can be added to a home screen: a manifest every page links to, with its icons, allowed by the page's policy.
    const man = await fetch(B + '/manifest.webmanifest'), manifest = await man.json();
    assert(/^application\/manifest\+json/.test(man.headers.get('content-type')), 'the manifest is sent as one');
    assert.deepStrictEqual([manifest.start_url, manifest.display, manifest.icons.map((i) => i.sizes).join()], ['/', 'standalone', '192x192,512x512,512x512,any']);
    for (const i of manifest.icons) assert.strictEqual((await fetch(B + '/' + i.src)).status, 200, `the manifest's icon ${i.src} is there`);
    assert(html.includes('<link rel="manifest" href="manifest.webmanifest">') && tripText.includes('<link rel="manifest" href="manifest.webmanifest">'), 'linked from the game list and from a game\'s page');
    assert((await fetch(B + '/')).headers.get('content-security-policy').includes("manifest-src 'self'"), 'and the policy lets the browser fetch it');
    assert.strictEqual((await fetch(B + '/nosuchgame')).status, 404);
    assert(require('../engine/guide.js').GAMES.every((g) => html.includes(`<a class="gamecard g-${g.id}" href="${g.path}">`)), 'the game list links to every game\'s page');
    assert(html.includes('"@type": "WebSite", "name": "Dealer’s Left", "url": "https://cards.example/"') && !html.includes('noindex'));
    // Structured data on every page parses, and says what is there: the site and its games on the game
    // list, the game itself (a VideoGame, for how many, free) and where it sits on each game's page.
    const lds = (text) => Array.from(text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g), (m) => JSON.parse(m[1]));
    const homeLd = lds(html);
    assert(homeLd.some((d) => d['@graph'] && d['@graph'].some((x) => x['@type'] === 'WebApplication')), 'the site, as a web application');
    // The site by its other names, and who makes it, with its logo as a full address.
    const homeGraph = homeLd.find((d) => d['@graph'])['@graph'];
    const siteNode = homeGraph.find((x) => x['@type'] === 'WebSite'), org = homeGraph.find((x) => x['@type'] === 'Organization');
    assert.deepStrictEqual([siteNode.alternateName, siteNode.publisher], [['Dealers Left', 'dealersleft.com'], { '@id': 'https://cards.example/#org' }], 'the site\'s other names, and its publisher');
    assert.deepStrictEqual([org['@id'], org.url, org.logo], ['https://cards.example/#org', 'https://cards.example/', 'https://cards.example/apple-touch-icon.png'], 'who makes it, with the logo');
    assert.strictEqual((await fetch(B + '/apple-touch-icon.png')).status, 200, 'and the logo is there');
    const gameList = homeLd.find((d) => d['@type'] === 'ItemList');
    assert(gameList && gameList.itemListElement.some((x) => x.url === 'https://cards.example/52-pickup') && gameList.itemListElement.some((x) => x.url === 'https://cards.example/british-hearts'), 'and its games');
    const tripLd = lds(tripText);
    assert.deepStrictEqual(tripLd.map((d) => d['@type'] || 'graph'), ['graph', 'FAQPage'], 'the game, then its questions, as structured data on its page');
    const tripGame = tripLd[0]['@graph'].find(isGame);
    assert(tripGame && tripGame.name === 'Tripoley' && tripGame.url === 'https://cards.example/tripoley' && tripGame.isAccessibleForFree === true);
    assert.deepStrictEqual(tripGame['@type'], ['VideoGame', 'WebApplication'], 'a game played in the browser');
    assert(tripGame.applicationCategory === 'GameApplication' && tripGame.operatingSystem && tripGame.offers.price === '0' && !tripGame.aggregateRating, 'what a web application needs, and no ratings made up');
    assert.deepStrictEqual(tripLd[0]['@graph'].find((x) => x['@type'] === 'WebSite').alternateName, ['Dealers Left', 'dealersleft.com'], 'the site by its other names on every page');
    assert.deepStrictEqual([tripGame.numberOfPlayers.minValue, tripGame.numberOfPlayers.maxValue], [3, 7]);
    assert.deepStrictEqual(tripLd[0]['@graph'].find((x) => x['@type'] === 'BreadcrumbList').itemListElement.map((x) => x.item), ['https://cards.example/', 'https://cards.example/tripoley']);
    // A page for each way of playing a game that people look for by name, with its own words, and a
    // link to the game whose rules it is played with.
    const GUIDE = require('../engine/guide.js');
    assert(GUIDE.VARIANTS.length >= 4);
    for (const v of GUIDE.VARIANTS) {
      assert(mapText.includes(`<loc>https://cards.example/${v.path}</loc>`), 'in the sitemap: ' + v.path);
      assert(html.includes(`<li><a href="${v.path}">`), 'linked from the game list: ' + v.path);
      const page = await fetch(B + '/' + v.path), text = await page.text(), game = GUIDE.byId(v.id);
      assert.strictEqual(page.status, 200, v.path);
      assert(text.includes(`<title>${GUIDE.title(v)} · Dealer’s Left</title>`), 'its own title: ' + v.path);
      assert(text.includes(`rel="canonical" href="https://cards.example/${v.path}"`) && text.includes(`property="og:url" content="https://cards.example/${v.path}"`), 'its own address: ' + v.path);
      assert((text.match(/<h1>/g) || []).length === 1 && text.includes(v.daily ? `<h1>Play the ${v.name} Online</h1>` : `<h1>Play ${v.name} Online</h1>`), 'one heading: ' + v.path);
      assert(text.includes('<meta name="description" content="' + v.about.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"'), 'its own description: ' + v.path);
      assert(text.includes(`<a href="${game.path}">${game.name}</a>`), 'a link to its game: ' + v.path);
      const g = lds(text)[0]['@graph'].find(isGame);
      assert(g.name === v.name && g.url === 'https://cards.example/' + v.path && g.numberOfPlayers.maxValue === v.players[1], 'its structured data: ' + v.path);
      assert(/src="js\/all\.js\?v=\w+"/.test(text), 'and the app, to play: ' + v.path);
    }
    // Each game's page has tips for winning it and questions about it (a way of playing without its
    // own has its game's), the questions in structured data too.
    for (const g of GUIDE.GAMES) {
      assert(g.tips && g.tips.length >= 3 && g.faq && g.faq.length >= 3, 'tips and questions for ' + g.id);
      const text = await fetch(B + '/' + g.path).then((r) => r.text());
      assert(text.includes(`<h2>Tips for Winning at ${g.name}</h2>`) && text.includes(`<h2>Questions About ${g.name}</h2>`), 'tips and questions on ' + g.path);
      assert.strictEqual((text.match(/<h3>/g) || []).length, g.faq.length, 'a heading per question on ' + g.path);
      const faq = lds(text).find((x) => x['@type'] === 'FAQPage');
      assert(faq && faq.mainEntity.length === g.faq.length && faq.mainEntity[0].name === g.faq[0][0], 'the questions as structured data on ' + g.path);
    }
    // Gin Rummy, for two, with its other name, its own picture and the sitemap entry.
    const ginText = await fetch(B + '/gin-rummy').then((r) => r.text());
    const ginGame = lds(ginText)[0]['@graph'].find(isGame);
    assert.deepStrictEqual([ginGame.name, ginGame.alternateName, ginGame.numberOfPlayers.minValue, ginGame.numberOfPlayers.maxValue, ginGame.image],
      ['Gin Rummy', ['Gin'], 2, 2, 'https://cards.example/og/gin-rummy.png'], 'gin rummy\'s structured data');
    assert(mapText.includes('<loc>https://cards.example/gin-rummy</loc>') && ginText.includes('<a href="oklahoma-gin">Oklahoma Gin</a>'), 'gin rummy in the sitemap, with Oklahoma Gin linked');
    // Contract Rummy, for three to eight, with its other names, its picture, and its two ways of playing.
    const conText = await fetch(B + '/contract-rummy').then((r) => r.text());
    const conGame = lds(conText)[0]['@graph'].find(isGame);
    assert.deepStrictEqual([conGame.name, conGame.alternateName, conGame.numberOfPlayers.minValue, conGame.numberOfPlayers.maxValue, conGame.image],
      ['Contract Rummy', ['Liverpool Rummy', 'Shanghai Rummy'], 3, 8, 'https://cards.example/og/contract-rummy.png'], 'contract rummy\'s structured data');
    assert(['contract-rummy', 'liverpool-rummy', 'shanghai-rummy'].every((p) => mapText.includes(`<loc>https://cards.example/${p}</loc>`)), 'contract rummy and its two ways of playing in the sitemap');
    assert(conText.includes('<a href="liverpool-rummy">Liverpool Rummy</a>') && conText.includes('<a href="shanghai-rummy">Shanghai Rummy</a>'), 'and linked from its page');
    // Omaha Hi-Lo, Pineapple and Crazy Pineapple: their pages, pictures and sitemap entries, linked from Poker's page.
    const pokerText = await fetch(B + '/poker').then((r) => r.text());
    for (const [p, name] of [['omaha-hi-lo', 'Omaha Hi-Lo'], ['pineapple-poker', 'Pineapple Poker'], ['crazy-pineapple', 'Crazy Pineapple']]) {
      const text = await fetch(B + '/' + p).then((r) => r.text());
      const vg = lds(text)[0]['@graph'].find(isGame);
      assert.deepStrictEqual([vg.name, vg.image], [name, `https://cards.example/og/${p}.png`], name + "'s structured data");
      assert(mapText.includes(`<loc>https://cards.example/${p}</loc>`) && pokerText.includes(`<a href="${p}">${name}</a>`), name + ' in the sitemap and linked from Poker');
      assert(fs.existsSync(path.join(__dirname, '..', 'og', p + '.png')), name + "'s picture");
    }
    // Spanish 21, a way of playing Blackjack, with its other name, its picture, the sitemap entry and a link from Blackjack's page.
    const s21Text = await fetch(B + '/spanish-21').then((r) => r.text());
    const s21Game = lds(s21Text)[0]['@graph'].find(isGame);
    assert.deepStrictEqual([s21Game.name, s21Game.numberOfPlayers.minValue, s21Game.numberOfPlayers.maxValue, s21Game.image],
      ['Spanish 21', 1, 5, 'https://cards.example/og/spanish-21.png'], 'spanish 21\'s structured data');
    assert(s21Text.includes('Spanish Blackjack') && s21Text.includes('<a href="blackjack">Blackjack</a>'), 'its other name, and its game');
    const bjText = await fetch(B + '/blackjack').then((r) => r.text());
    assert(mapText.includes('<loc>https://cards.example/spanish-21</loc>') && bjText.includes('<a href="spanish-21">Spanish 21</a>'), 'spanish 21 in the sitemap, linked from Blackjack');
    // Pyramid and TriPeaks, for one to four, with their other names, pictures, sitemap entries, and on the page of games for one.
    const oneText = await fetch(B + '/card-games-for-one').then((r) => r.text());
    for (const [path, name, alt] of [['pyramid-solitaire', 'Pyramid', ['Pyramid Solitaire']], ['tripeaks', 'TriPeaks', ['Tri Peaks', 'Three Peaks']]]) {
      const text = await fetch(B + '/' + path).then((r) => r.text());
      const game = lds(text)[0]['@graph'].find(isGame);
      assert.deepStrictEqual([game.name, game.alternateName, game.numberOfPlayers.minValue, game.numberOfPlayers.maxValue, game.image],
        [name, alt, 1, 4, `https://cards.example/og/${path}.png`], name + '\'s structured data');
      assert(mapText.includes(`<loc>https://cards.example/${path}</loc>`) && oneText.includes(`<a href="${path}">${name}</a>`), name + ' in the sitemap and on the page of games for one');
      assert((await fetch(B + `/og/${path}.png`)).status === 200, name + '\'s picture');
    }
    // Rummy 500, for two to eight, with its other names, its picture, and on the pages for two, three, four and groups.
    const r5Text = await fetch(B + '/rummy-500').then((r) => r.text());
    const r5Game = lds(r5Text)[0]['@graph'].find(isGame);
    assert.deepStrictEqual([r5Game.name, r5Game.alternateName, r5Game.numberOfPlayers.minValue, r5Game.numberOfPlayers.maxValue, r5Game.image],
      ['Rummy 500', ['500 Rum', 'Pinochle Rummy'], 2, 8, 'https://cards.example/og/rummy-500.png'], 'rummy 500\'s structured data');
    assert(mapText.includes('<loc>https://cards.example/rummy-500</loc>') && r5Text.includes('<title>Play Rummy 500 (500 Rum) Online, Free · Dealer’s Left</title>'), 'rummy 500 in the sitemap, with its own title');
    assert.deepStrictEqual(GUIDE.hubsOf('rummy500').map((x) => x.count), [2, 3, 4, 5], 'and on the pages for two, three, four and groups');
    // FreeCell and Spider, for one to four, each with its picture, in the sitemap; Spider by its other name.
    for (const [p, name, aka] of [['freecell', 'FreeCell', undefined], ['spider-solitaire', 'Spider', ['Spider Solitaire']]]) {
      const text = await fetch(B + '/' + p).then((r) => r.text());
      const g = lds(text)[0]['@graph'].find(isGame);
      assert.deepStrictEqual([g.name, g.alternateName, g.numberOfPlayers.minValue, g.numberOfPlayers.maxValue, g.image], [name, aka, 1, 4, `https://cards.example/og/${p}.png`], `${name}'s structured data`);
      assert(mapText.includes(`<loc>https://cards.example/${p}</loc>`) && html.includes(`" href="${p}"><span class="logo"`), `${name} in the sitemap and the game list`);
      assert.strictEqual((await fetch(B + `/og/${p}.png`)).status, 200, `${name}'s picture`);
    }
    // Their daily boards, each its own.
    const board = (game) => fetch(B + '/api/daily?game=' + game).then((r) => r.json());
    const [fcBoard, spBoard] = await Promise.all([board('freecell'), board('spider')]);
    assert.deepStrictEqual([fcBoard.game, fcBoard.count, fcBoard.top.map((e) => [e.name, e.ms])], ['freecell', 1, [['Bea', 241000]]], 'the Daily FreeCell\'s board');
    assert.deepStrictEqual([spBoard.game, spBoard.count], ['spider', 0], 'the Daily Spider\'s, empty');
    // Five-Card Draw, Seven-Card Stud and Razz: ways of playing Poker, each with its page and picture.
    const studText = await fetch(B + '/seven-card-stud').then((r) => r.text());
    const studGame = lds(studText)[0]['@graph'].find(isGame);
    assert.deepStrictEqual([studGame.name, studGame.alternateName, studGame.numberOfPlayers.minValue, studGame.numberOfPlayers.maxValue, studGame.image],
      ['Seven-Card Stud', ['7-Card Stud'], 2, 8, 'https://cards.example/og/seven-card-stud.png'], 'seven-card stud\'s structured data');
    assert(['five-card-draw', 'seven-card-stud', 'razz'].every((p) => mapText.includes(`<loc>https://cards.example/${p}</loc>`)), 'draw, stud and razz in the sitemap');
    assert(['<a href="five-card-draw">Five-Card Draw</a>', '<a href="seven-card-stud">Seven-Card Stud</a>', '<a href="razz">Razz</a>'].every((x) => pokerText.includes(x)), 'and linked from Poker\'s page');
    assert((await fetch(B + '/razz').then((r) => r.text())).includes('5-4-3-2-A'), 'razz says how it plays');
    // The Daily Solitaire's page has today's date and fastest times in it, names written safely.
    const dayText = await fetch(B + '/daily-solitaire').then((r) => r.text());
    const dateText = new Date(today + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
    // (As the app draws the day's game: its name, what it is, the button, the day and its fastest.)
    const dayHead = (n) => `<h3 class="bhead">Today’s Fastest<small>${dateText}${n ? ` · ${n} Player${n === 1 ? '' : 's'}` : ''}</small></h3>`;
    assert(dayText.includes('<div class="sheet"><h2 class="dhead">Daily Solitaire</h2>\n<p class="hint lead">The same deal for everyone, new every day') && dayText.includes(dayHead(1)), 'today\'s date on the daily page');
    assert(dayText.includes('<ol class="dboard"><li><span class="bn">1</span><span class="bname">&lt;i&gt;Ada&lt;/i&gt;</span><span class="bt">3:05.3</span></li></ol>'), 'today\'s times on the daily page');
    // The boards again as data, for the app to draw the same page without asking for them.
    const boardsOf = (text) => JSON.parse(/<script type="application\/json" id="boards">(.*?)<\/script>/.exec(text)[1]);
    assert(dayText.includes('"name":"\\u003ci>Ada\\u003c/i>"') && boardsOf(dayText).solitaire.day === today && boardsOf(dayText).solitaire.top[0].ms === 185300 && boardsOf(dayText).solitaire.count === 1, 'and the board as data, names written safely');
    const solText = await fetch(B + '/solitaire').then((r) => r.text());
    assert(solText.includes(dayHead(1)) && solText.indexOf('<h2 class="dhead">Daily Solitaire</h2>') > solText.indexOf('<h2>New Game</h2>') && dayText.indexOf('<h2 class="dhead">Daily Solitaire</h2>') < dayText.indexOf('<h2>New Game</h2>'), 'on its game\'s page too, after New Game, as the app has it; first on its own');
    assert.deepStrictEqual(Object.keys(boardsOf(await fetch(B + '/52-pickup').then((r) => r.text()))), ['pickup', 'flutter'], '52 Pickup\'s page has both its boards');
    assert(!tripText.includes('id="boards"'), 'and a game with no daily has none');
    assert(mapText.includes(`<loc>https://cards.example/daily-solitaire</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq>`), 'the sitemap says the daily page changes daily');
    // And so has every other daily game's page (/daily-freecell): its own words with the countdown,
    // its questions, a Play button that opens the day's game, its picture, in the sitemap as changing
    // daily, and linked from its game's page.
    const dailies = GUIDE.VARIANTS.filter((v) => v.daily);
    assert.deepStrictEqual(dailies.map((v) => [v.path, v.daily]), [['daily-solitaire', 'solitaire'], ['daily-pyramid', 'pyramid'], ['daily-tripeaks', 'tripeaks'],
      ['daily-freecell', 'freecell'], ['daily-spider', 'spider'], ['daily-scatter', 'pickup'], ['daily-flutter', 'flutter']], 'a page for each daily game');
    for (const v of dailies) {
      const text = await fetch(B + '/' + v.path).then((r) => r.text()), game = GUIDE.byId(v.id);
      assert(text.includes(`<h2 class="dhead">${v.name}</h2>\n<p class="hint lead">${v.lead}</p>`) && text.includes(`<h3 class="bhead">Today’s Fastest<small>${dateText}`), 'today\'s date: ' + v.path);
      assert(text.includes('<p class="dall"><a class="btn small" href="daily">All Daily Deals</a></p>'), 'the way to Daily Deals: ' + v.path);
      assert.deepStrictEqual(lds(text)[0]['@graph'].find((x) => x['@type'] === 'BreadcrumbList').itemListElement.map((x) => [x.name, x.item]),
        [["Dealer’s Left", 'https://cards.example/'], ['Daily Deals', 'https://cards.example/daily'], [v.name, 'https://cards.example/' + v.path]], 'found from Daily Deals: ' + v.path);
      assert(text.includes(`<a class="btn primary big" href="#/daily/${v.daily}">Play Today’s ${v.name.replace(/^Daily /, '')}</a>`), 'a Play button for the day\'s game: ' + v.path);
      assert(text.includes('<a href="card-games-for-one">') && !/card-games-for-(two|three|four|groups)/.test(text), 'one player: linked from the page of games for one only: ' + v.path);
      assert(text.includes('3, 2, 1, Go') && text.includes('<h2>How to Play the ' + v.name + '</h2>') && text.includes('<h2>Questions About the ' + v.name + '</h2>'), 'how it is played, the countdown and all, and questions: ' + v.path);
      assert(lds(text).find((x) => x['@type'] === 'FAQPage') && lds(text)[0]['@graph'].find(isGame).playMode === 'https://schema.org/SinglePlayer', 'its structured data: ' + v.path);
      assert(mapText.includes(`<loc>https://cards.example/${v.path}</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq>`), 'in the sitemap, changing daily: ' + v.path);
      assert(fs.existsSync(path.join(__dirname, '..', 'og', v.path + '.png')) && text.includes(`property="og:image" content="https://cards.example/og/${v.path}.png"`), 'its own picture: ' + v.path);
      const gameText = await fetch(B + '/' + game.path).then((r) => r.text());
      assert(gameText.includes(`<li><a href="${v.path}">${v.name}</a>`) && gameText.includes('<a class="btn small" href="daily">All Daily Deals</a>'), 'linked from its game\'s page, which links to Daily Deals: ' + v.path);
    }
    const fcDayText = await fetch(B + '/daily-freecell').then((r) => r.text());
    assert(fcDayText.includes(dayHead(1)) && fcDayText.includes('<span class="bname">Bea</span><span class="bt">4:01.0</span>'), 'the Daily FreeCell\'s board on its page');
    assert((await fetch(B + '/daily-flutter').then((r) => r.text())).includes(dayHead(0) + '\n<p class="hint">Nobody has cleared today’s Flutter yet. Be the first.</p>'), 'and the Flutter\'s, in its own words');
    assert(!tripText.includes('All Daily Deals') && !tripText.includes('class="dhead"'), 'no daily game on a page whose game has none');
    // Every page's title and description are its own.
    const dailyPage = await fetch(B + '/daily').then((r) => r.text());
    const pages = await Promise.all(['', ...GUIDE.GAMES.map((g) => g.path), ...GUIDE.VARIANTS.map((v) => v.path), ...GUIDE.HUBS.map((x) => x.path), 'about'].map((p) => fetch(B + '/' + p).then((r) => r.text())));
    const titles = pages.map((t) => /<title>([^<]*)<\/title>/.exec(t)[1]), descs = pages.map((t) => /<meta name="description" content="([^"]*)"/.exec(t)[1]);
    assert.strictEqual(new Set(titles).size, pages.length, 'titles all different: ' + titles);
    // No link on any page leads to a bare #word of four to eight letters, which the app would take for
    // a table's code (an invitation as they once were: /#ABCDEF).
    for (const t of pages.concat(dailyPage)) assert(!/href="[^"]*#[A-Za-z]{4,8}"/.test(t), 'no link the app would read as a table code: ' + (/href="[^"]*#[A-Za-z]{4,8}"/.exec(t) || [])[0]);
    assert.strictEqual(new Set(descs).size, pages.length, 'descriptions all different');
    // And short enough to be shown whole in search results: a title of 60 characters at most, the site's
    // name and all, and a description of 160.
    const unesc = (x) => x.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    for (const t of titles) assert(Array.from(unesc(t)).length <= 60, 'title too long: ' + t);
    for (const d of descs) assert(Array.from(unesc(d)).length <= 160, 'description too long: ' + d);
    // A page for each number of players people search for ("card games for two"): how each game that
    // suits it plays with that many, a link to each game's page, its own title and address, and no app
    // (there is nothing on it to play). The game list, and each game's page, link to it.
    assert(GUIDE.HUBS.length >= 4);
    for (const hub of GUIDE.HUBS) {
      const page = await fetch(B + '/' + hub.path), text = await page.text();
      assert.strictEqual(page.status, 200, hub.path);
      assert(mapText.includes(`<loc>https://cards.example/${hub.path}</loc>`), 'in the sitemap: ' + hub.path);
      assert(text.includes(`<title>${hub.title} · Dealer’s Left</title>`) && text.includes(`rel="canonical" href="https://cards.example/${hub.path}"`) && !text.includes('noindex'), 'its own title and address: ' + hub.path);
      assert((text.match(/<h1>/g) || []).length === 1 && text.includes(`<h1>${hub.name}</h1>`), 'one heading: ' + hub.path);
      // (One small script and no more: it tells the site the page was opened, for its counts.)
      assert.deepStrictEqual(Array.from(text.matchAll(/<script src="([^"]+)"/g), (m) => m[1]), ['js/seen.js'], 'no app on it: ' + hub.path);
      assert(!text.includes('<noscript>'), 'no app on it: ' + hub.path);
      assert(text.includes('<main id="app"><div class="screen home lobby">\n<header class="bar"><a class="icon back homelink" href="./" aria-label="All Games: Dealer’s Left" title="All Games"><svg') && text.includes('<span class="barlogo"><svg aria-hidden="true"'), 'the same bar as the app\'s pages, its chevron and logo leading to the game list: ' + hub.path);
      assert(/<footer class="foot sitefoot"><p><a href="about">About and Privacy<\/a> · <a href="\.\/#\/results">Results<\/a><\/p>/.test(text), 'and the same foot: ' + hub.path);
      assert(!text.includes('data-words'), 'and no app, so not the long words either: ' + hub.path);
      assert(hub.games.length >= 5, 'enough games to be worth a page: ' + hub.path);
      for (const [at, words] of hub.games) {
        const g = GUIDE.byPath(at);
        assert(g, hub.path + ' names a page that is not there: ' + at);
        assert(text.includes(`<h2><a href="${g.path}">${g.name}</a></h2>`) && words.length > 60, 'a section for ' + at + ' on ' + hub.path);
        assert(GUIDE.hubsOf(g.id).includes(hub), 'and the game knows it is on ' + hub.path);
      }
      const ld = lds(text)[0]['@graph'], list = ld.find((x) => x['@type'] === 'CollectionPage');
      assert(list && list.url === 'https://cards.example/' + hub.path && list.mainEntity.itemListElement.length === hub.games.length, 'its structured data: ' + hub.path);
      assert.deepStrictEqual(ld.find((x) => x['@type'] === 'BreadcrumbList').itemListElement.map((x) => x.item), ['https://cards.example/', 'https://cards.example/' + hub.path]);
      assert(html.includes(`<li><a href="${hub.path}">${hub.name}</a>`), 'linked from the game list: ' + hub.path);
    }
    assert(tripText.includes('<li><a href="card-games-for-three">') && !tripText.includes('<li><a href="card-games-for-two">'), 'a game links to the pages it is on, and only those');
    // Under each game on those pages, the ways of playing it that suit that many: every way of playing
    // a game is on one of them at least. Rummoli, for three to seven, has a section on the page for groups.
    const hubTexts = await Promise.all(GUIDE.HUBS.map((x) => fetch(B + '/' + x.path).then((r) => r.text())));
    const hubText = (count) => hubTexts[GUIDE.HUBS.findIndex((x) => x.count === count)];
    for (const v of GUIDE.VARIANTS) assert(hubTexts.some((t) => t.includes(`<a href="${v.path}">${v.name}</a>`)), 'on a page for a number of players: ' + v.path);
    assert(hubText(5).includes('<h2><a href="rummoli">Rummoli</a></h2>'), 'Rummoli on the page for groups');
    assert(/<h2><a href="blackjack">Blackjack<\/a><\/h2>[^]*?<h3>More Ways to Play Blackjack<\/h3>\n<ul class="glist"><li><a href="pontoon">Pontoon<\/a>[^]*?<a href="spanish-21">Spanish 21<\/a>/.test(hubText(1)), 'Pontoon and Spanish 21 under Blackjack, on the page for one');
    assert(hubText(1).includes('<li><a href="daily-freecell">Daily FreeCell</a>') && !hubText(2).includes('<a href="daily-freecell">'), 'a daily game on the page for one only');
    assert(hubText(1).includes('<h2><a href="daily">Daily Deals</a></h2>') && hubText(1).includes('<a href="daily">All Daily Deals</a>') && !hubText(2).includes('href="daily"'), 'Daily Deals linked from the page for one');
    assert(hubText(2).includes('<a href="oklahoma-gin">Oklahoma Gin</a>') && !hubText(3).includes('<a href="oklahoma-gin">'), 'Oklahoma Gin, for two, on the page for two only');
    assert(hubText(4).includes('<a href="liverpool-rummy">Liverpool Rummy</a>') && !hubText(2).includes('<a href="liverpool-rummy">'), 'Liverpool Rummy, for three to eight, not on the page for two');
    assert.strictEqual((await fetch(B + '/Card-Games-For-Two/', { redirect: 'manual' })).headers.get('location'), '/card-games-for-two', 'one address for these too');
    // A page that is not there: a page saying so, with that status, kept out of search engines, and with
    // a way to every game, its links and style sheet found from any depth. A missing file is two words.
    for (const missing of ['/nosuchgame', '/some/old/page/', '/games.html']) {
      const r = await fetch(B + missing), text = await r.text();
      assert.strictEqual(r.status, 404, missing);
      assert(/text\/html/.test(r.headers.get('content-type')) && text.includes('<h1>Page Not Found</h1>') && text.includes('<meta name="robots" content="noindex">'), 'a page saying so: ' + missing);
      assert(!text.includes('rel="canonical"') && !text.includes('og:url') && !/<script src=/.test(text), 'with no address of its own, and no app: ' + missing);
      assert(text.includes('<a href="/tripoley">Tripoley</a>') && text.includes('<a href="/card-games-for-two">') && text.includes('<header class="bar"><a class="icon back homelink" href="/"') && text.includes('<a href="/about">About and Privacy</a> · <a href="/#/results">Results</a>') && /href="\/css\/style\.css\?v=\w+"/.test(text), 'and links that work from there: ' + missing);
    }
    const noFile = await fetch(B + '/js/nothing.js');
    assert.strictEqual(noFile.status, 404);
    assert(/text\/plain/.test(noFile.headers.get('content-type')), 'a missing file is not a page');
    assert.strictEqual((await fetch(B + '/nosuchgame', { method: 'HEAD' })).status, 404);
    // Structured data that keeps to schema.org's rules: the site is one thing everywhere (its @id), and
    // the ways a game is played are schema.org's own names for them.
    const site = homeLd.find((d) => d['@graph'])['@graph'].find((x) => x['@type'] === 'WebSite');
    assert.strictEqual(site['@id'], 'https://cards.example/#site');
    assert.strictEqual(tripLd[0]['@graph'].find((x) => x['@type'] === 'WebSite')['@id'], site['@id']);
    assert.deepStrictEqual(tripGame.playMode, ['https://schema.org/SinglePlayer', 'https://schema.org/MultiPlayer']);
    assert(/<lastmod>\d{4}-\d\d-\d\d<\/lastmod>/.test(mapText), 'the sitemap says when the words last changed');
    // One address for each page: other spellings of it are sent there, for good, keeping any query.
    for (const [from, to] of [['/Tripoley', '/tripoley'], ['/tripoley/', '/tripoley'], ['/BRITISH-HEARTS/?a=1', '/british-hearts?a=1'], ['/index.html', '/'], ['/index.html?r=abc', '/?r=abc']]) {
      const r = await fetch(B + from, { redirect: 'manual' });
      assert.strictEqual(r.status, 301, from);
      assert.strictEqual(r.headers.get('location'), to, from);
    }
    assert.strictEqual((await fetch(B + '/nosuchgame/', { redirect: 'manual' })).status, 404, 'a page that is not there is not there, however it is spelt');
    // Other names for a page (what people search for or link to) are sent to it, for good, keeping any query.
    for (const [from, to] of [['/klondike', '/solitaire'], ['/Texas-Holdem', '/poker'], ['/black-maria/', '/british-hearts'], ['/shithead?a=1', '/shed?a=1'], ['/privacy', '/about'], ['/results?a=1', '/?a=1#/results']]) {
      const r = await fetch(B + from, { redirect: 'manual' });
      assert.strictEqual(r.status, 301, from);
      assert.strictEqual(r.headers.get('location'), to, from);
    }
    // The icons asked for by name, whatever the page says: /favicon.ico and the home-screen icon.
    const ico = await fetch(B + '/favicon.ico'), touch = await fetch(B + '/apple-touch-icon.png');
    assert(ico.status === 200 && ico.headers.get('content-type') === 'image/x-icon', 'a favicon.ico');
    assert(touch.status === 200 && touch.headers.get('content-type') === 'image/png', 'an icon for Add to Home Screen');
    await ico.arrayBuffer(); await touch.arrayBuffer();
    // A shared result: its own link preview, its words made safe, kept out of search engines.
    const shared = await (await fetch(B + '/?r=abc123def456')).text();
    assert(shared.includes('<meta property="og:title" content="Tom &amp; &quot;Jo&quot; &lt;b&gt; Won at Tripoley">'), 'the preview names the winner, safely');
    assert(shared.includes('content="Tom &amp; &quot;Jo&quot; &lt;b&gt;: 268 Chips · Ada: 180 Chips"'), 'and everyone\'s score, the winner first');
    assert(shared.includes('property="og:url" content="https://cards.example/?r=abc123def456"') && shared.includes('<meta name="robots" content="noindex">'));
    assert(!(await (await fetch(B + '/?r=notkeptanymore')).text()).includes('noindex'), 'a result no longer kept is just the page');
    assert((await (await fetch(B + '/?r=pts111def456')).text()).includes('content="Kit: 1 Pt · Lou: 26 Pts"'), 'one point is a Pt');
    {
      const usd = await (await fetch(B + '/?r=usd111def456')).text();
      assert(usd.includes(`<title>$1 $&amp; $' Sam Won at Hearts · Dealer’s Left</title>`) && usd.includes(`<meta property="og:title" content="$1 $&amp; $' Sam Won at Hearts">`), 'a "$" in a name is written as it is');
      assert(usd.includes(`<meta name="description" content="$1 $&amp; $' Sam: 3 Pts · Big $$ Lou: 40 Pts">`) && usd.includes(`<meta property="og:description" content="$1 $&amp; $' Sam: 3 Pts · Big $$ Lou: 40 Pts">`), 'in the title and in the scores');
    }
    // About and Privacy: a plain page written by the server, in the sitemap, linked from the foot of
    // the game list and of each game's page, saying what the server and the browser keep. It is set
    // out as the app draws it when it is opened from the game list: the bar, with the chevron and the
    // logo leading to the game list and its name as the heading, and a sheet for each part.
    const about = await fetch(B + '/about'), aboutText = await about.text();
    assert.strictEqual(about.status, 200);
    assert(aboutText.includes("<title>About and Privacy · Dealer’s Left</title>") && aboutText.includes('rel="canonical" href="https://cards.example/about"') && !aboutText.includes('noindex'));
    assert((aboutText.match(/<h1[ >]/g) || []).length === 1 && Array.from(aboutText.matchAll(/<script src="([^"]+)"/g), (m) => m[1]).join() === 'js/seen.js', 'one heading, and no app');
    assert(aboutText.includes('<main id="app"><div class="screen home lobby">\n<header class="bar"><a class="icon back homelink" href="./"') && aboutText.includes('</a><h1 class="title">About and Privacy</h1></header>'), 'the bar, as the app draws it');
    assert(['About Dealer’s Left', 'What the Site Does Not Do', 'What the Server Keeps', 'What Your Browser Keeps'].every((x) => aboutText.includes(`<div class="sheet prose"><h2>${x}</h2>`)) && aboutText.includes('<div class="sheet"><h2>Card Games</h2>'), 'a sheet for each part');
    assert(/<footer class="foot sitefoot"><p><a href="\.\/#\/results">Results<\/a><\/p>/.test(aboutText), 'its foot without a link to itself');
    for (const words of ['Daily Flutter', 'Daily Pyramid', 'Daily TriPeaks', 'Daily FreeCell', 'Daily Spider', 'Games in progress.', 'Your best times.', 'Your preferences at the table.']) assert(aboutText.includes(words), 'the about page says: ' + words);
    assert(aboutText.includes('<span class="tipwrap"><a class="tip" href="https://example.com/tip" target="_blank" rel="noopener noreferrer">Buy Me a Coffee <span aria-hidden="true">\u2615</span><span class="vh"> (opens in a new tab)</span></a></span>'), 'and has the tip link');
    assert(mapText.includes('<loc>https://cards.example/about</loc>'), 'the about page is in the sitemap');
    assert.strictEqual((await fetch(B + '/About/', { redirect: 'manual' })).headers.get('location'), '/about');
    // Daily Deals: every daily game on one page, written by the server as the app draws it (the bar,
    // a card for each in the app's order with the day's fastest, a link that plays it and a link to
    // its page, and under them each one's own sentence for searching), with the day's boards as data
    // for the app, and in the sitemap.
    const daily = await fetch(B + '/daily'), dailyText = await daily.text();
    assert.strictEqual(daily.status, 200);
    assert(dailyText.includes(`<title>${GUIDE.DAILY_DEALS.title} · Dealer’s Left</title>`) && dailyText.includes('rel="canonical" href="https://cards.example/daily"'));
    assert(dailyText.includes('<main id="app"><div class="screen home lobby wide">\n<header class="bar"><a class="icon back homelink" href="./"') && dailyText.includes('</a><h1 class="title">Daily Deals</h1></header>\n<p class="hint dlead">' + GUIDE.DAILY_DEALS.lead + '</p>'), 'the bar and the line under it, as the app draws them');
    const order = [['daily-solitaire', 'solitaire'], ['daily-freecell', 'freecell'], ['daily-spider', 'spider'], ['daily-pyramid', 'pyramid'], ['daily-tripeaks', 'tripeaks'], ['daily-scatter', 'pickup'], ['daily-flutter', 'flutter']];
    assert.deepStrictEqual(GUIDE.DAILY_DEALS.order, order.map((x) => x[1]), 'the order of Daily Deals, the app\'s and the server\'s');
    let from = 0;
    for (const [at, id] of order) {
      const v = GUIDE.byPath(at), card = dailyText.indexOf(`<li class="sheet dcard"><h2 class="dhead">${v.name}</h2><p class="dstat">Not Played Yet</p><p class="hint">${v.lead}</p>`, from);
      assert(card > from, 'a card for each daily game, in the app\'s order: ' + at);
      from = card;
      assert(dailyText.includes(`<a class="btn primary" href="#/daily/${id}" aria-label="Play: Today’s ${v.name.replace(/^Daily /, '')}">Play</a><a class="btn" aria-label="Previous Days: ${v.name}" href="${at}">Previous Days</a>`), 'a link that plays it and one to its page: ' + at);
      assert(dailyText.includes(`<li><a href="${at}">${v.name}</a> <span>${v.about.replace(/&/g, '&amp;')}</span></li>`), 'its own sentence, for searching: ' + at);
    }
    assert(dailyText.includes('<p class="hint dboard">Fastest Today: &lt;i&gt;Ada&lt;/i&gt;, 3:05.3 · 1 Player</p>') && dailyText.includes('<p class="hint dboard">Nobody has cleared today’s Flutter yet. Be the first.</p>'), 'the day\'s fastest on each card');
    assert.deepStrictEqual(Object.keys(boardsOf(dailyText)), order.map((x) => x[1]), 'and all seven boards as data');
    assert.deepStrictEqual(lds(dailyText)[0]['@graph'].find((x) => x['@type'] === 'CollectionPage').mainEntity.itemListElement.map((x) => x.url), order.map((x) => 'https://cards.example/' + x[0]), 'listed in that order');
    assert(dailyText.includes('"@type":"CollectionPage"') && /<script src=/.test(dailyText), 'a collection, and the app to draw it');
    assert(mapText.includes('<loc>https://cards.example/daily</loc>'), 'Daily Deals is in the sitemap');
    for (const text of [html, tripText, dailyText]) assert(/<\/main>\n(?:<noscript>[^]*?<\/noscript>\n)?<footer class="foot sitefoot"><p><a href="about">About and Privacy<\/a> · <a href="\.\/#\/results">Results<\/a><\/p><a class="tip line" href="https:\/\/example\.com\/tip" target="_blank" rel="noopener noreferrer">Enjoying the Games\? Buy Me a Coffee /.test(text), 'a foot with About and Privacy, Results and the tip link, as the app draws it');
    assert(html.includes('<meta property="og:title" content="Dealer’s Left: Free Card Games Online, No Sign-Up">'), 'the game list\'s preview title');
    assert.strictEqual((await (await fetch(B + '/api/result?id=abc123def456')).json()).result.players[1].score, 268);
    assert.strictEqual((await fetch(B + '/api/result?id=nope')).status, 404);
    const info = await (await fetch(B + '/api/info')).json();
    assert.strictEqual(info.tip, 'https://example.com/tip');
    assert.deepStrictEqual(info.addresses, [], 'a public site does not reveal the machine\'s own addresses');
    // Each visitor behind the proxy has their own allowance.
    const postB = (p, body, from, headers) => fetch(B + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', 'X-Forwarded-For': from }, headers), body: JSON.stringify(body) });
    const create = async (from) => { const r = await postB('/api/create', { gameId: 'hearts' }, from); return Object.assign({ status: r.status }, await r.json()); };
    const one = [], two = [];
    for (let i = 0; i < 34; i++) one.push(await create('203.0.113.7'));
    for (let i = 0; i < 3; i++) two.push((await create('spoofed, 203.0.113.8')).status);
    // Twenty tables open from one address at most, and then only so many tries a minute.
    assert(one.slice(0, 20).every((r) => r.status === 200), 'one visitor may open twenty tables: ' + one.map((r) => r.status));
    assert.deepStrictEqual(one[20], { status: 429, error: 'Too Many Tables Are Open From Your Network: leave one and try again.' });
    assert.deepStrictEqual(one[33], { status: 429, error: 'Too Many Requests: wait a moment and try again.' });
    assert.deepStrictEqual(two, [200, 200, 200], 'another visitor is unaffected: ' + two);
    // When all twenty are open, the visitor's own table everybody has left makes way, as on a full server (EVICT_MS here is a second and a half).
    const three = [];
    for (let i = 0; i < 21; i++) three.push((await create('203.0.113.9')).status);
    assert.strictEqual(three.lastIndexOf(200), 19, 'twenty: ' + three);
    await new Promise((r) => setTimeout(r, 1600));
    assert.strictEqual((await create('203.0.113.9')).status, 200, 'a deserted one of their own makes way');
    // Event streams: four for one player at one table (a page open in a few tabs), forty for one address.
    // A fifth for the same player closes that player's oldest rather than being refused (the old ones
    // are usually dead, after a phone changed network), and so does one for an address at its limit
    // when the same player holds one of the address's streams; anybody else is refused.
    {
      const from = '203.0.113.10', table = (await create(from)).code, other = (await create(from)).code, open = [];
      const listen = async (pid, at) => { const r = await fetch(`${B}/api/events?room=${at || table}&pid=${pid}`, { headers: { 'X-Forwarded-For': from } }); if (r.status === 200) open.push(r); else await r.text(); return r.status; };
      const pids = Array.from({ length: 11 }, (_, i) => 'streamtest' + String(i).padStart(4, '0'));
      for (const pid of pids) assert.strictEqual((await postB('/api/action', { room: table, pid, action: { type: 'join', name: 'S' + pid.slice(-2) } }, from)).status, 200);
      assert.strictEqual((await postB('/api/action', { room: other, pid: pids[9], action: { type: 'join', name: 'Other' } }, from)).status, 200);
      const tabs = [];
      for (let i = 0; i < 5; i++) tabs.push(await listen(pids[0]));
      assert.deepStrictEqual(tabs, [200, 200, 200, 200, 200], 'a fifth tab for one player is let in');
      const ended = await open.shift().text();
      assert(ended.endsWith('retry: 60000\n\n'), 'and the oldest is closed, told to wait before asking again');
      for (const pid of pids.slice(1, 9)) for (let i = 0; i < 4; i++) assert.strictEqual(await listen(pid), 200);
      assert.strictEqual(await listen(pids[9], other), 200);
      for (let i = 0; i < 3; i++) assert.strictEqual(await listen(pids[9]), 200);
      assert.strictEqual(open.length, 40);
      const r = await fetch(`${B}/api/events?room=${table}&pid=${pids[10]}`, { headers: { 'X-Forwarded-For': from } });
      assert.deepStrictEqual([r.status, await r.json()], [429, { error: 'Too Many Tables Are Open From Your Network: leave one and try again.' }], 'forty for one address');
      // The same player as one of the forty, at a table where they hold fewer than four: their oldest
      // stream from this address (at the other table) makes way.
      const was = open.findIndex((x) => x.url.includes(other));
      assert.strictEqual(await listen(pids[9]), 200, 'a player holding one of the forty is let in');
      assert((await open.splice(was, 1)[0].text()).endsWith('retry: 60000\n\n'), 'by closing their own oldest');
      assert.strictEqual((await fetch(`${B}/api/table?code=${other}`).then((x) => x.json())).code, other, 'the table it was at is still there');
      assert.strictEqual((await fetch(`${B}/api/events?room=${table}&pid=${pids[10]}`, { headers: { 'X-Forwarded-For': '203.0.113.11' } }).then((x) => { open.push(x); return x.status; })), 200, 'but not for the next address');
      for (const x of open) await x.body.cancel();
    }
    // A table whose game is over (a daily run done) does not count towards the twenty: behind one
    // address, a classroom playing one after another is not turned away. (Each table here keeps its
    // page connected, so none is deserted and made to give way.)
    {
      const from = '203.0.113.20', held = [], made = [];
      const act = async (room, pid, action) => {
        for (let i = 0; ; i++) {
          const x = await postB('/api/action', { room, pid, action }, from);
          if (x.status !== 429 || i > 400) return x.status;
          await x.text(); await new Promise((ok) => setTimeout(ok, 25)); // (the allowance for moves refills)
        }
      };
      for (let i = 0; i < 20; i++) {
        const c = await create(from), pid = 'finishtest' + String(i).padStart(4, '0');
        assert.strictEqual(c.status, 200);
        assert.strictEqual(await act(c.code, pid, { type: 'join', name: 'F' + i }), 200);
        const st = await fetch(`${B}/api/events?room=${c.code}&pid=${pid}`, { headers: { 'X-Forwarded-For': from } });
        assert.strictEqual(st.status, 200);
        held.push(st); made.push([c.code, pid]);
      }
      // (A table made for Hearts is changed to one throw of 52 Pickup for one, the quickest game to end.)
      for (const [code, pid] of made) {
        assert.strictEqual(await act(code, pid, { type: 'configure', gameId: 'pickup', options: { players: 1, rounds: 1 } }), 200);
        assert.strictEqual(await act(code, pid, { type: 'start' }), 200);
      }
      const live = await create(from);
      assert.deepStrictEqual(live, { status: 429, error: 'Too Many Tables Are Open From Your Network: leave one and try again.' }, 'twenty games going are the most');
      await new Promise((ok) => setTimeout(ok, 5800)); // the throw and the count down
      const cards = []; for (const rank of 'A23456789TJQK') for (const suit of 'SHDC') cards.push(rank + suit);
      await Promise.all(made.map(async ([code, pid]) => { for (const card of cards) assert.strictEqual(await act(code, pid, { type: 'game', action: { type: 'grab', card } }), 200); }));
      for (const [code] of made) assert.strictEqual((await fetch(`${B}/api/table?code=${code}`).then((x) => x.json())).over, true);
      const spare = await create(from);
      assert.strictEqual(spare.status, 200, 'a finished table does not count');
      for (const [code] of made) assert.strictEqual((await fetch(`${B}/api/table?code=${code}`)).status, 200, 'and nobody’s finished table was taken away for it');
      // After five minutes a finished table goes back to its lobby by itself (here its host sends it):
      // with its one player's page still open it is finished still, and does not count either.
      // (New tables are let in only so fast from one address: these wait their turn.)
      const createSoon = async () => { for (let i = 0; ; i++) { const c = await create(from); if (c.status !== 429 || !/Too Many Requests/.test(c.error) || i > 90) return c; await new Promise((ok) => setTimeout(ok, 1000)); } };
      const sit = async (code, pid, name) => {
        assert.strictEqual(await act(code, pid, { type: 'join', name }), 200);
        const st = await fetch(`${B}/api/events?room=${code}&pid=${pid}`, { headers: { 'X-Forwarded-For': from } });
        assert.strictEqual(st.status, 200, 'a stream for ' + name);
        return st;
      };
      for (const [code, pid] of made) assert.strictEqual(await act(code, pid, { type: 'lobby' }), 200);
      for (const [code] of made) assert.deepStrictEqual(await fetch(`${B}/api/table?code=${code}`).then((x) => x.json()).then((t) => [t.started, t.over]), [false, false], 'back in its lobby');
      const fillers = [await createSoon()];
      assert.strictEqual(fillers[0].status, 200, 'a finished table back in its lobby does not count either: ' + JSON.stringify(fillers[0]));
      held.push(await sit(fillers[0].code, 'fillertest0000', 'L0'));
      // Forty in all is the most. One more finished table (the spare one, played out with its page
      // open) and eighteen more waiting to start make forty, none of them deserted.
      const spareSeat = 'finishtest0020';
      let watching = await sit(spare.code, spareSeat, 'F20');
      assert.strictEqual(await act(spare.code, spareSeat, { type: 'configure', gameId: 'pickup', options: { players: 1, rounds: 1 } }), 200);
      assert.strictEqual(await act(spare.code, spareSeat, { type: 'start' }), 200);
      await new Promise((ok) => setTimeout(ok, 5800));
      for (const card of cards) assert.strictEqual(await act(spare.code, spareSeat, { type: 'game', action: { type: 'grab', card } }), 200);
      assert.strictEqual((await fetch(`${B}/api/table?code=${spare.code}`).then((x) => x.json())).over, true);
      for (let i = 1; i < 19; i++) {
        const c = await createSoon();
        assert.strictEqual(c.status, 200, `table ${22 + i} of forty: ${JSON.stringify(c)}`);
        fillers.push(c);
        held.push(await sit(c.code, 'fillertest' + String(i).padStart(4, '0'), 'L' + i));
      }
      // The forty-first: a finished table makes way, and of those the one nobody is watching (its
      // page just closed, so not yet deserted), not one whose player still has the result on screen,
      // though all of theirs ended before it.
      let extra;
      for (let i = 0; i < 90; i++) {
        await watching.body.cancel();
        await new Promise((ok) => setTimeout(ok, 150));
        extra = await create(from);
        if (extra.status !== 429 || !/Too Many Requests/.test(extra.error)) break;
        watching = await fetch(`${B}/api/events?room=${spare.code}&pid=${spareSeat}`, { headers: { 'X-Forwarded-For': from } }); // (still waiting its turn: the page is back meanwhile)
        assert.strictEqual(watching.status, 200);
        await new Promise((ok) => setTimeout(ok, 1000));
      }
      assert.strictEqual(extra.status, 200, 'at forty a finished table makes way: ' + JSON.stringify(extra));
      assert.strictEqual((await fetch(`${B}/api/table?code=${spare.code}`, { headers: { 'X-Forwarded-For': from } })).status, 404, 'the one nobody was watching');
      for (const [code] of made) assert.strictEqual((await fetch(`${B}/api/table?code=${code}`)).status, 200, 'and not one whose player is still there');
      for (const c of fillers) assert.strictEqual((await fetch(`${B}/api/table?code=${c.code}`)).status, 200, 'nor one waiting to start');
      for (const x of held) await x.body.cancel();
    }
    // The daily boards: one address may put five lines on a day's board, so that one program cannot
    // fill it under invented names. A sixth player from it is timed and told why the time is not
    // there; a player from anywhere else is unaffected; and one of the five may still better their own.
    {
      const from = '203.0.113.30', cards = [], full = 'Five Players From Your Network Are on This Board Today: this time stays off it.';
      for (const rank of 'A23456789TJQK') for (const suit of 'SHDC') cards.push(rank + suit);
      const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
      const boardNow = async () => (await fetch(`${B}/api/daily`, { headers: { 'X-Forwarded-For': from } })).json();
      const seat = async (name, at) => {
        const made = await postB('/api/create', { gameId: 'pickup', options: { players: 1, rounds: 1, daily: true } }, at).then((x) => x.json());
        const p = { code: made.code, pid: 'boardtest-' + name.toLowerCase(), at, view: null, ctl: new AbortController() };
        assert.strictEqual((await postB('/api/action', { room: p.code, pid: p.pid, action: { type: 'join', name, key: 'key-board-' + name.toLowerCase() } }, at)).status, 200);
        fetch(`${B}/api/events?room=${p.code}&pid=${p.pid}`, { headers: { 'X-Forwarded-For': at }, signal: p.ctl.signal }).then(async (st) => {
          let buf = '';
          for await (const chunk of st.body) {
            buf += Buffer.from(chunk).toString();
            for (let i; (i = buf.indexOf('\n\n')) >= 0; buf = buf.slice(i + 2)) { const m = /^data: (.*)$/m.exec(buf.slice(0, i)); if (m) p.view = JSON.parse(m[1]); }
          }
        }).catch(() => {});
        return p;
      };
      // Each clears the day's scatter a card at a time, evenly, in a little over `ms`.
      const run = async (p, ms, type) => {
        assert.strictEqual((await postB('/api/action', { room: p.code, pid: p.pid, action: { type } }, p.at)).status, 200);
        for (let i = 0; !(p.view && p.view.game && p.view.game.phase === 'play'); i++) { assert(i < 500, 'no Go'); await sleep(20); }
        const t0 = Date.now();
        for (let i = 0; i < 52; i++) {
          await sleep(Math.max(0, ((i + 1) * ms) / 52 - (Date.now() - t0)));
          assert.strictEqual((await postB('/api/action', { room: p.code, pid: p.pid, action: { type: 'game', action: { type: 'grab', card: cards[i] } } }, p.at)).status, 200);
        }
        for (let i = 0; !(p.view.result && p.view.game.phase === 'gameOver'); i++) { assert(i < 200, 'no result arrived'); await sleep(20); }
        return p.view.result;
      };
      const before = (await boardNow()).count, five = [], names = ['Uma', 'Vic', 'Wyn', 'Xan', 'Yul'];
      for (const name of names) five.push(await seat(name, from));
      const sixth = await seat('Zed', from), elsewhere = await seat('Quin', '203.0.113.31');
      const [late, other, ...first] = await Promise.all([run(sixth, 7400, 'start'), run(elsewhere, 7400, 'start')].concat(five.map((p, i) => run(p, 6200 + i * 60, 'start'))));
      assert(first.every((r) => r.daily && r.board && !r.off), 'five from one address are on the board: ' + JSON.stringify(first.map((r) => r.board)));
      assert.deepStrictEqual([late.daily, late.board, late.off], [true, null, full], 'the sixth is timed, kept off, and told why');
      assert(late.ms >= 7400, 'its time is still the server\'s');
      assert(other.daily && other.board && !other.off, 'a player from somewhere else is on it');
      assert.strictEqual((await boardNow()).count, before + 6);
      const [again, still] = await Promise.all([run(five[0], 6050, 'again'), run(sixth, 6400, 'again')]);
      assert(again.board && again.board.improved && !again.off, 'one of the five betters their own line');
      assert.deepStrictEqual([still.board, still.off], [null, full], 'and the sixth is still off it');
      const end = await boardNow();
      assert(end.count === before + 6 && !end.top.some((e) => e.name === 'Zed') && names.every((n) => end.top.some((e) => e.name === n)));
      for (const p of five.concat(sixth, elsewhere)) p.ctl.abort();
    }
    // A game id that is not even a name is refused (one that names no game is the default game).
    for (const gameId of [{ a: 1 }, ['hearts'], 7, true]) {
      const x = await postB('/api/create', { gameId }, '203.0.113.21');
      assert.deepStrictEqual([x.status, await x.json()], [400, { error: 'No Such Game' }], JSON.stringify(gameId));
    }
    // A post naming this site's public address as where it came from is this site's; any other is not.
    assert.strictEqual((await postB('/api/solo', { id: 'mark-bbbbbbbb-0001', game: null }, '203.0.113.12', { Origin: 'https://cards.example' })).status, 200);
    assert.strictEqual((await postB('/api/solo', { id: 'mark-bbbbbbbb-0001', game: null }, '203.0.113.12', { Origin: 'https://elsewhere.example' })).status, 403);
    console.log('server   ok  public: preview address, sitemap and robots, each game\'s own page, each way of playing one and each number of players, structured data, one address per page, a page for a page not found, a shared result\'s page, tip link, per-visitor limits behind a proxy (tables, finished tables and those back in their lobbies, forty in all and which makes way, streams, the oldest stream making way, five lines on a daily board), a game id that is no name, Origin');
  } finally { child.kill(); }

  // Each page's own date in the sitemap: what each page says is kept in DATA_DIR with the day it was
  // first seen. A page that says the same keeps its day; one that says something new has today's.
  {
    const kept = JSON.parse(fs.readFileSync(path.join(dataB, 'page-dates.json'), 'utf8'));
    assert(kept.v === 1 && kept.pages.tripoley && kept.pages.about && kept.pages[''] && !kept.pages['daily-solitaire'], 'a record for each page');
    kept.pages.tripoley.day = '2020-01-02';
    kept.pages.hearts = { mark: 'not what it says', day: '2020-01-03' };
    fs.writeFileSync(path.join(dataB, 'page-dates.json'), JSON.stringify(kept));
    child = await start(18382, { TIP_URL: 'https://example.com/tip', PUBLIC_URL: 'https://cards.example', DATA_DIR: dataB });
    try {
      const map = await (await fetch('http://127.0.0.1:18382/sitemap.xml')).text(), today = new Date().toISOString().slice(0, 10);
      assert(map.includes('<loc>https://cards.example/tripoley</loc><lastmod>2020-01-02</lastmod>'), 'a page saying the same keeps its day');
      assert(map.includes(`<loc>https://cards.example/hearts</loc><lastmod>${today}</lastmod>`), 'a page saying something new has today\'s');
      assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dataB, 'page-dates.json'), 'utf8')).pages.hearts.day, today, 'and that is kept');
      // What a page says is its own words: not the list of every other game, which changes on every
      // page when a game is added.
      const trip = await (await fetch('http://127.0.0.1:18382/tripoley')).text();
      assert(trip.includes('<h2>More Card Games</h2>'));
      const own = [/<title>[^<]*<\/title>/, /<meta name="description" content="[^"]*"/, /<main id="app">[\s\S]*<\/main>/].map((re) => re.exec(trip)[0]).join('\n')
        .replace(/<h2>More Card Games<\/h2>\n<ul class="glist">.*?<\/ul>\n/, '');
      assert.strictEqual(kept.pages.tripoley.mark, require('crypto').createHash('sha256').update(own).digest('hex').slice(0, 16), 'a page\'s mark is its own words alone');
      console.log('server   ok  sitemap: each page\'s own date, kept');
    } finally { child.kill(); }
  }

  // A bad TIP_URL is ignored rather than shown.
  // (And BUNDLE=off: the page names its scripts one by one, as index.html does, and there is no js/all.js.)
  child = await start(18379, { TIP_URL: 'javascript:alert(1)', BUNDLE: 'off' });
  try {
    assert.strictEqual((await (await fetch('http://127.0.0.1:18379/api/info')).json()).tip, null);
    const one = await (await fetch('http://127.0.0.1:18379/hearts')).text();
    assert(/<script src="engine\/cards\.js\?v=\w+" defer>/.test(one) && /<script src="js\/app\.js\?v=\w+" defer>/.test(one) && !one.includes('js/all.js'), 'the scripts one by one');
    assert.strictEqual((await fetch('http://127.0.0.1:18379/js/all.js')).status, 404);
  } finally { child.kill(); }

  // ---------- a full server ----------
  // Room for three tables. A new one is refused only while every table has somebody at it (or was
  // only just left): otherwise the one deserted longest makes way.
  const C = 'http://127.0.0.1:18380';
  child = await start(18380, { MAX_ROOMS: '3', EVICT_MS: '300', RATE_LIMIT: 'off', STATUS_TOKEN: 'status-token-for-the-tests' });
  try {
    const post = (p, body) => fetch(C + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const make = async () => { const r = await post('/api/create', { gameId: 'hearts', options: { players: 4, junk: 'x'.repeat(5000), deep: { a: 1 } } }); return { status: r.status, code: (await r.json()).code }; };
    const there = async (code) => (await post('/api/action', { room: code, pid: 'someoneelse01', action: { type: 'join', name: 'Peek' } })).status === 200;
    const first = await make(), second = await make(), third = await make();
    assert.deepStrictEqual([first.status, second.status, third.status], [200, 200, 200]);
    assert.strictEqual((await make()).status, 503, 'full, and nothing has stood empty long enough yet');
    // Somebody sits at the first table and stays connected.
    await post('/api/action', { room: first.code, pid: 'stayingplayer1', action: { type: 'join', name: 'Stay' } });
    const stream = await fetch(`${C}/api/events?room=${first.code}&pid=stayingplayer1`);
    const reader = stream.body.getReader();
    let text = '';
    while (!text.includes('data: ')) text += Buffer.from((await reader.read()).value).toString();
    const view = JSON.parse(text.slice(text.indexOf('data: ') + 6).split('\n')[0]);
    assert(view.options.players === 4 && !('junk' in view.options) && !('deep' in view.options), 'only plain settings are kept from what a request sends: ' + JSON.stringify(view.options).slice(0, 80));
    await new Promise((r) => setTimeout(r, 400));
    const fourth = await make();
    assert.strictEqual(fourth.status, 200, 'a deserted table makes way');
    // (How many tables are open is in the status, for whoever has STATUS_TOKEN.)
    const status = await (await fetch(C + '/api/status', { headers: { Authorization: 'Bearer status-token-for-the-tests' } })).json();
    assert(status.ok && status.tables === 3 && status.room === 3 && status.connected === 1 && status.memory > 0 && status.up >= 0, JSON.stringify(status));
    assert.deepStrictEqual(await (await fetch(C + '/api/status', { headers: { Authorization: 'Bearer status-token-for-the-test' } })).json(), { ok: true }, 'not for a wrong one');
    assert(await there(first.code), 'the table with somebody at it is kept');
    assert(!(await there(second.code)), 'the one deserted longest went');
    assert(await there(third.code));
    await reader.cancel();
    console.log('server   ok  full: a deserted table makes way, a table in use is kept, options trimmed, the status for its token');
  } finally { child.kill(); }
  // A table left with nothing done is not somebody playing (ten minutes; a second and a half here).
  const D = 'http://127.0.0.1:18381';
  child = await start(18381, { RATE_LIMIT: 'off', SOLO_IDLE_MS: '1500' });
  try {
    const post = (p, body) => fetch(D + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const counts = async () => { await wait(600); return (await (await fetch(D + '/api/rooms')).json()).solo; };
    const code = (await (await post('/api/create', { gameId: 'solitaire', options: { players: 1, daily: true } })).json()).code, me = 'testplayer0005';
    await post('/api/action', { room: code, pid: me, action: { type: 'join', name: 'Dee' } });
    const stream = await fetch(`${D}/api/events?room=${code}&pid=${me}`), reader = stream.body.getReader();
    await reader.read();
    await post('/api/action', { room: code, pid: me, action: { type: 'start' } });
    assert.deepStrictEqual(await counts(), { solitaire: 1 }, 'playing');
    await wait(3000); // (past the day's count down, so the move below is allowed)
    // (Somebody else's game starting and stopping: the list is worked out afresh.)
    await post('/api/solo', { id: 'abcdefabcdef000000000009', game: 'hearts' });
    assert.deepStrictEqual(await counts(), { hearts: 1 }, 'a table with its page still open but nothing done is not counted');
    assert.strictEqual((await post('/api/action', { room: code, pid: me, action: { type: 'game', action: { type: 'draw' } } })).status, 200);
    assert.deepStrictEqual(await counts(), { hearts: 1, solitaire: 1 }, 'and is again at the next move');
    await reader.cancel();
    console.log('server   ok  idle: a table with nothing done stops being counted, and counts again at the next move');
  } finally { child.kill(); }
  console.log('all good');
}

main().catch((e) => { console.error(e); process.exit(1); });
