// A table: who sits where, which game is on, and the clock that moves bots and timed steps along.
// The same class runs in the browser (play against the computer) and in the Node server (LAN play).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./stud.js').table, require('./hearts.js'), require('./bridge.js'), require('./pickup.js'), require('./tripoley.js'), require('./shed.js'), require('./rummy.js'), require('./kalooki.js'), require('./contract.js'), require('./rummy500.js'), require('./gin.js'), require('./blackjack.js'), require('./solitaire.js'), require('./pyramid.js'), require('./tripeaks.js'), require('./freecell.js'), require('./spider.js'), require('./cards.js'));
  } else {
    (root.CT = root.CT || {}).room = factory(root.CT.stud.table, root.CT.hearts, root.CT.bridge, root.CT.pickup, root.CT.tripoley, root.CT.shed, root.CT.rummy, root.CT.kalooki, root.CT.contract, root.CT.rummy500, root.CT.gin, root.CT.blackjack, root.CT.solitaire, root.CT.pyramid, root.CT.tripeaks, root.CT.freecell, root.CT.spider, root.CT.cards);
  }
})(typeof self !== 'undefined' ? self : this, function (poker, hearts, bridge, pickup, tripoley, shed, rummy, kalooki, contract, rummy500, gin, blackjack, solitaire, pyramid, tripeaks, freecell, spider, C) {
  'use strict';
  // To add a game: write its engine, list it here, and describe it in js/app.js and js/ui.js.
  // (Poker is stud.js's table: it plays Five-Card Draw, Seven-Card Stud and Razz itself, and every
  // other kind of poker by poker.js.)
  const GAMES = { poker, hearts, bridge, pickup, tripoley, shed, rummy, kalooki, contract, rummy500, gin, blackjack, solitaire, pyramid, tripeaks, freecell, spider };
  const BOT_NAMES = ['Ada', 'Bertie', 'Clara', 'Dev', 'Edith', 'Felix', 'Greta', 'Hugo', 'Iris', 'Jasper', 'Kit', 'Lena'];
  // Waiting times, in milliseconds.
  const GRACE = 12000;           // a player whose connection drops mid-game is waited for this long
  const LONE_GRACE = 5 * 60000;  // but a game of Solitaire for one is waited for this long: nobody else is kept waiting, and a phone that locks should not lose the game
  const LOBBY_GRACE = 20000;     // in the lobby, a closed page keeps its seat this long (so a refresh survives)
  // A computer player's move is worked out on the one thread everybody's requests share, and some are
  // real work (a way through a FreeCell deal). At shared tables their thinking, all tables together,
  // is kept to this much of any second: past it a move waits its turn again, so a crowd of computer
  // players slows itself down and nobody else.
  const BOT_SHARE = 250;
  const think = { from: 0, spent: 0 };
  const thinking = (now) => { if (now - think.from >= 1000) { think.from = now; think.spent = 0; } return think.spent >= BOT_SHARE; };
  const thought = (since) => { think.spent += Date.now() - since; };
  const NEVER_CAME = 3000;       // somebody who asked to join and has not connected in this long gives way to the next to ask
  const NEXT_HAND = 20000;       // with a turn limit on, the next hand deals itself after this long
  const GAME_OVER = 5 * 60000;   // a finished game returns to the lobby after this long
  const GAME_OVER_EMPTY = 60000; // or after this long, once nobody is left at the table to read the result
  const ABANDONED = 10 * 60000;  // a game everyone's page has gone from stands still, and closes after this long
  const HOST_IDLE = 10 * 60000;  // a host who does nothing in the lobby for this long hands the table on
  const RESTORE_GRACE = 30000;   // after the server restarts, players get this much longer to reconnect
  const STRIKES = 3;             // turns played for a quiet player before they are treated as having left
  const TURN_LIMITS = [0, 30, 60, 120]; // seconds; 0 is no limit
  const SLOW = 2;                // a decision the game calls slow (a bid, a big bet) gets this many times the limit
  const MISSED = 16;             // how many of the moves played for an absent player are kept to show them

  const MAX_MEMBERS = 40; // players and watchers at one table
  const PACE_RUN = 12;    // a player's pace is kept as the least time this many of their moves in a row took (see paced)
  // A game by its id, from what a request says: only the games themselves ("constructor" is not one).
  const isGame = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(GAMES, id);
  // What a request, or the move in one, is made of: a few words, numbers and switches, and lists of
  // those (the cards of a meld). Nothing else is ever sent by a page, so a request carrying anything
  // else (a list within a list, an object where a card should be) is refused before any game reads
  // it: a game then never has to turn something strange into a word or a number. `but`: the fields
  // looked at where they are used (a table's `options`, a move's `action`).
  const plainValue = (v) => v == null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';
  const plainFields = (a, but) => !!a && typeof a === 'object' && !Array.isArray(a)
    && Object.keys(a).every((k) => (but && but.includes(k)) || plainValue(a[k]) || (Array.isArray(a[k]) && a[k].every(plainValue)));
  // How long a computer player takes over a move. `quick` on a table is false (Normal), 'fast'
  // (Fast: the pace Normal used to be) or true (Instant).
  const NORMAL_PACE = 1.2;
  const paceOf = (q) => (q === true || q === 'instant' ? true : q === 'fast' ? 'fast' : false);
  const LOG_LINES = 80;   // lines of a game's log that are kept

  // A game's options are a handful of switches, numbers and short words. Anything else a request
  // carries is dropped, so a table cannot be made to hold (and save, and send out) a pile of data.
  // (A word may be up to 80 characters, and Hearts' own card points, set in Advanced Rules, up to
  // 400: every card in the deck may have some.)
  function cleanOptions(options) {
    const out = {};
    if (!options || typeof options !== 'object' || Array.isArray(options)) return out;
    let kept = 0;
    for (const key of Object.keys(options)) {
      const v = options[key];
      if (!/^[A-Za-z]\w{0,23}$/.test(key)) continue;
      if (!(typeof v === 'boolean' || (typeof v === 'number' && isFinite(v)) || (typeof v === 'string' && v.length <= (key === 'points' ? 400 : 80)))) continue;
      out[key] = v;
      if (++kept >= 32) break;
    }
    return out;
  }

  // Names are free text shown to strangers at public tables, so keep them short, printable and civil:
  // letters, digits, emoji and a little punctuation only (which also leaves no room for a web address),
  // and a name built on a slur or one of a few strong words is dropped for the default.
  let PRINTABLE;
  try { PRINTABLE = new RegExp("[^\\p{L}\\p{N}\\p{Extended_Pictographic} '_!-]", 'gu'); } catch (e) { PRINTABLE = /[^A-Za-z0-9 '_!-]/g; }

  // The check reads a name the way a person would, not the way it is typed. Before looking for a
  // word it undoes the usual dodges: accents ("nïgger"), letters from other alphabets and symbols
  // that look like ours, digits for letters ("n1gg3r"), letters said twice or ten times, spaces
  // and dots between the letters, and a star in place of a letter ("f*ck").
  //
  // PART: found anywhere in the name. WHOLE: only as a word of the name, or as the whole name with
  // its spaces taken out, because it sits inside innocent ones (Montenegro, raccoon, Pakistan).
  // WORD: only as a word of the name (Hancock, grape, and "Ana L" is not "anal").
  // INNOCENT: words that hold one of the PART words and are let through when they stand alone.
  const PART = ('fuck phuck shit cunt nigg nlgg nygg nibba niglet nignog kneegrow ngger fagg retard rapist nazi hitler kike wank twat bitch btch biatch '
    + 'whore slut pussy penis vagina porno pornhub pornstar paedo pedophil pedofil chink gook wetback beaner towelhead raghead jigaboo golliwog '
    + 'tranny trannie shemale spastic mongoloid kaffir redskin chingchong zipperhead asshol arsehol dickhead cocksuck blowjob handjob dildo jizz '
    + 'cumshot bukkake molest incest siegheil sieghail holocaust whitepower killyourself hangyourself').split(' ');
  const WHOLE = ('nig nigs niga nigas nigah niger nigers nigr nggr negro negros negroes coon coons spic spics spick paki pakis wog wogs gypo gyppo '
    + 'pikey pikeys jap japs injun squaw homo homos fag fags lesbo tard spaz').split(' ');
  const WORD = 'nonce pedo pedos rape rapey cock cocks cum tits anal anus porn fck fuk fuc fuq fux fcuk fking fuking phuk kys'.split(' ');
  const STARRED = 'fuck shit cunt nigg fagg bitch whore slut twat wank'.split(' '); // also caught with a star for the letters in the middle
  const INNOCENT = new Set(('therapist therapists trappist scunthorpe nazir nazira nazim nazima nazia nazish nazif nazifa nazik nazih benazir ignazio '
    + 'ignazia ashkenazi ashkenazim kikelomo swank swanky penistone pussycat dildora harshit harshita akshit akshita rakshit rakshita lakshit '
    + 'lakshita darshit darshita dishita nishita rishit rishita ishita ashita kshitij shital yoshito toshito shittu yamashita kinoshita morishita '
    + 'matsushita miyashita takeshita iwashita shiite shiites shiitake shitake').split(' '));
  const stretch = (w) => w.replace(/[a-z]/g, '$&+'); // each letter as often as you like: "fuuuck"
  const starred = (w) => {
    const out = [];
    for (let i = 1; i < w.length - 1; i++) for (let j = i; j < w.length - 1; j++) out.push(stretch(w.slice(0, i)) + '\\*+' + stretch(w.slice(j + 1)));
    return out;
  };
  // (One word needs care: it is in "sweetwater", "nightwatch" and "Matt Watson".)
  const RUDE_PART = new RegExp(PART.map((w) => (w === 'twat' ? 't+w+a+t(?!t*(?:e+r|c+h|s+o+n|t+s|k+i+n))' : stretch(w))).concat(...STARRED.map(starred)).join('|'));
  const RUDE_WHOLE = new RegExp('^(?:' + WHOLE.map(stretch).join('|') + '|kkk|n\\*{2,}g*(?:e?r|a|ah)s?)$');
  const RUDE_WORD = new RegExp('^(?:' + WORD.map(stretch).join('|') + ')$');
  // Wishing harm on a kind of people, whichever way round it is put.
  const PEOPLE = '(?:jew|black|gay|muslim|islam|arab|asian|white|wom[ae]n|trans|mexican|indian|african|chinese|lesbian|queer|christian|hindu|sikh)';
  const HATE = new RegExp('(?:kill|gas|hate|burn|hang|lynch|rape|deathto)(?:the|all|every)?' + PEOPLE + '|' + PEOPLE + 's?(?:killer|hater|basher|slayer)');
  // What looks like one of our letters: other alphabets, small capitals, lettered emoji, symbols.
  const ALIKE = {}, SYMBOL = {};
  for (const [to, from] of [['a', 'аαᴀ\u{1F170}'], ['b', 'вβʙ\u{1F171}'], ['c', 'сϲᴄ'], ['d', 'ԁᴅđ'], ['e', 'еεᴇ'], ['f', 'ꜰ'], ['g', 'ɢ'], ['h', 'нһʜ'],
    ['i', 'іιıɪ'], ['j', 'јᴊ'], ['k', 'кκᴋ'], ['l', 'ӏʟł'], ['m', 'мᴍ'], ['n', 'ɴηпи'], ['o', 'оοᴏ\u{1F17E}ø'], ['p', 'рρᴘ\u{1F17F}'], ['q', 'ǫ'], ['r', 'гяʀ'],
    ['s', 'ѕꜱ'], ['t', 'тτᴛ'], ['u', 'υᴜцµ'], ['v', 'νᴠ'], ['w', 'ᴡшω'], ['x', 'хχ'], ['y', 'уγʏ'], ['z', 'ᴢ']]) for (const ch of from) ALIKE[ch] = to;
  for (const [ch, to] of Object.entries({ 0: 'o', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g', '@': 'a', $: 's', '!': 'i', '+': 't', '€': 'e' })) SYMBOL[ch] = to;

  // The name spelt out in plain letters, three ways: a 1 read as an i, a 1 read as an l, and the
  // digits read as digits. Words are kept apart by a space; a star stands for a missing letter.
  function spellings(raw) {
    let s = raw;
    if (s.normalize) s = s.normalize('NFKD').replace(/[̀-ͯ]/g, '');
    s = s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[A-Za-z]+/g, (w) => (INNOCENT.has(w.toLowerCase()) ? ' ' : w)).toLowerCase();
    const chars = Array.from(s), stands = (c) => c === '1' || SYMBOL[c] !== undefined;
    // Digits and symbols after the last letter are read as letters only when there is just one of
    // them: "naz1" is a word, but "Josh17" is Josh and a number, not something ending in "it".
    let last = -1;
    chars.forEach((c, i) => { if ((c >= 'a' && c <= 'z') || ALIKE[c]) last = i; });
    const tail = chars.slice(last + 1).filter(stands).length;
    const spell = (one, digits) => chars.map((c, i) => {
      if (c >= 'a' && c <= 'z') return c;
      if (ALIKE[c]) return ALIKE[c];
      if (stands(c)) return (i > last && tail > 1) || (!digits && c >= '0' && c <= '9') ? ' ' : c === '1' ? one : SYMBOL[c];
      if (c === '*' || c === '#') return '*';
      return /[\s_'-]/.test(c) ? ' ' : '';
    }).join('');
    return [spell('i', true), spell('l', true), spell('', false)];
  }
  function rude(raw) {
    if (/14\D{0,2}88/.test(raw)) return true; // a number that is a slogan
    const bare = (w) => w.replace(/^x+|x+$/g, ''); // "xXnameXx"
    for (const spelt of spellings(raw)) {
      const words = spelt.split(' ').filter(Boolean), all = words.join('');
      // Letters spaced out are read as one word ("f u c k", "sh it"), but two proper words side by
      // side are not run together: "Josh Itch" and "Glenn Iggy" are what they say.
      const run = words.reduce((sofar, w, i) => sofar + (i && w.length >= 4 && words[i - 1].length >= 4 ? '|' : '') + w, '');
      if (RUDE_PART.test(run) || HATE.test(all) || RUDE_WHOLE.test(bare(all))) return true;
      for (const w of words) if (RUDE_WHOLE.test(bare(w)) || RUDE_WORD.test(bare(w))) return true;
    }
    return false;
  }
  function cleanName(name) {
    let s = (typeof name === 'string' ? name : '').slice(0, 200); // (anything but a word is no name)
    if (s.normalize) s = s.normalize('NFKC');
    const shown = Array.from(s.replace(PRINTABLE, ' ').replace(/\s+/g, ' ').trim()).slice(0, 16).join('').trim();
    // As typed (where a star is still a star) and as it would be shown (where one has become a gap).
    return rude(s) || rude(shown) ? '' : shown;
  }

  // What each game's final state says about how it ended. low: the lowest score wins.
  const FINAL = {
    // Poker: the chips each player ended with (less any stakes bought back in with).
    // Buying back in, a player can end below where they started: scored then as chips ahead or behind (Net Chips), like Blackjack.
    poker: (s) => { const net = s.opts.rebuy === 'buy'; return { scores: s.players.map((p, i) => poker.score(s, i) - (net ? s.opts.chips : 0)), winners: s.winners || [s.winner], unit: net ? 'Net Chips' : 'Chips' }; },
    hearts: (s) => ({ scores: s.scores, winners: s.winners, unit: 'Pts', low: true }),
    // Contract bridge is scored by partnership (seats 0 and 2 against 1 and 3).
    bridge: (s) => ({ scores: s.names.map((_, i) => (s.scores.length === s.n ? s.scores[i] : s.scores[i % 2])), winners: s.winners, unit: 'Pts' }),
    // Tripoley likewise: buying back in, chips ahead or behind of all the chips each was given (Net Chips).
    tripoley: (s) => { const net = s.opts.rebuy === 'buy'; return { scores: net ? s.chips.map((_, i) => tripoley.score(s, i) - s.opts.chips) : s.chips, winners: s.winners, unit: net ? 'Net Chips' : 'Chips' }; },
    // Shed is scored by the order players went out: 1 for first out, the Shed last.
    shed: (s) => ({ scores: s.names.map((_, i) => (s.out.indexOf(i) + 1) || s.n), winners: s.winners, unit: 'Place', low: true }),
    // Rummy is won on points scored, or lost on penalty points; Kalooki is always penalty points.
    rummy: (s) => ({ scores: s.scores, winners: s.winners, unit: 'Pts', low: s.opts.scoring === 'penalty' }),
    kalooki: (s) => ({ scores: s.scores, winners: s.winners, unit: 'Pts', low: true }),
    contract: (s) => ({ scores: s.scores, winners: s.winners, unit: 'Pts', low: true }), // Contract Rummy: penalty points over all the deals
    rummy500: (s) => ({ scores: s.scores, winners: s.winners, unit: 'Pts' }), // Rummy 500: points melded, less points held, hand by hand
    // Gin Rummy: the points of the hands won, and once the game is over the bonuses with them.
    gin: (s) => ({ scores: s.totals || s.scores, winners: s.winners, unit: 'Pts' }),
    // (`played`: the time on the table's own clock, every throw's together. The Results page shows it: the time from
    // the first deal to the last, which it shows for other games, counts the Get Ready and the pause at the end as well.)
    pickup: (s) => ({ scores: s.scores, winners: s.winners, unit: s.opts.scoring === 'rank' || s.opts.mystery ? 'Pts' : 'Cards', ms: s.n === 1 ? s.ms : null, day: s.day, played: s.allMs != null ? s.allMs : s.ms }),
    // Blackjack is scored by how far ahead of their stake each player finished (behind is below nought).
    blackjack: (s) => ({ scores: s.names.map((_, i) => blackjack.net(s, i)), winners: s.winners, unit: 'Chips' }),
    // Solitaire: the cards each player brought home, all 52 for one who got out; the time only for a game that came out.
    // Played for points or Vegas dollars (one player only), the score as well: a running total is kept on the device, not here.
    solitaire: (s) => {
      const done = s.boards.find((b) => b.out === 'won'), sc = s.boards.length === 1 ? solitaire.score(s, s.boards[0], s.boards[0].ms != null ? s.boards[0].ms : s.ms) : null;
      return { scores: s.boards.map(solitaire.homeCount), winners: s.winners, unit: 'Cards', ms: done ? done.ms : null, day: s.day, points: sc ? sc.total : null };
    },
    // Pyramid and TriPeaks: the layout cards each player cleared, all 28 for one who cleared it; the time only then.
    pyramid: (s) => patienceFinal(pyramid, s),
    tripeaks: (s) => patienceFinal(tripeaks, s),
    // FreeCell likewise; Spider, the suits taken off, of eight.
    freecell: (s) => { const done = s.boards.find((b) => b.out === 'won'); return { scores: s.boards.map(freecell.homeCount), winners: s.winners, unit: 'Cards', ms: done ? done.ms : null, day: s.day }; },
    spider: (s) => {
      // (A game alone scored as Windows scores it keeps its points.)
      const done = s.boards.find((b) => b.out === 'won'), sc = s.boards.length === 1 ? spider.score(s, s.boards[0]) : null;
      return { scores: s.boards.map(spider.runsOff), winners: s.winners, unit: 'Suits', ms: done ? done.ms : null, day: s.day, ...(sc ? { points: sc.total } : null) };
    },
  };
  function patienceFinal(E, s) {
    const done = s.boards.find((b) => b.out === 'won');
    // (A game alone scored by streaks keeps its points, as Solitaire's do.)
    const sc = s.boards.length === 1 && E.score ? E.score(s, s.boards[0]) : null, points = sc ? sc.total : null;
    return { scores: s.boards.map(E.cleared), winners: s.winners, unit: 'Cards', ms: done ? done.ms : null, day: s.day, ...(points != null ? { points } : null) };
  }

  // The score sheet. Games scored a hand (a deal, a throw) at a time have what each player scored
  // in each one written down as it ends, for the table to show and the result to carry. The value
  // is what every player starts on: nothing, or in Tripoley their chips. Poker is left out: its
  // hands run to dozens, and a stack of chips after each is not a score. Shed and Solitaire are
  // one round.
  const SHEET_FROM = { hearts: 0, bridge: 0, rummy: 0, kalooki: 0, contract: 0, rummy500: 0, gin: 0, pickup: 0, blackjack: 0, tripoley: (s) => (s.opts.rebuy === 'buy' ? 0 : s.opts.chips) };
  const SHEET_MAX = 40; // a game of more hands than this is recorded without its sheet
  // (Contract Rummy counts its deals by contract: a void deal is dealt again as the same row.)
  const roundOf = (s) => (s.stage != null ? s.stage + 1 : s.handNo != null ? s.handNo : s.dealNo != null ? s.dealNo : s.roundNo != null ? s.roundNo : null);
  // The way of playing a result or an open table is listed under: Contract Rummy's contracts, the Rummoli board.
  const styleOf = (gameId, o) => (!o ? null : GAMES[gameId] && GAMES[gameId].bespoke && GAMES[gameId].bespoke(o) ? 'custom' : gameId === 'contract' ? (GAMES.contract.CONTRACTS && Object.prototype.hasOwnProperty.call(GAMES.contract.CONTRACTS, o.contracts) ? o.contracts : null) : gameId === 'tripoley' && o.layout === 'rummoli' ? 'rummoli'
    : gameId === 'solitaire' && o.scoring && o.scoring !== 'time' ? o.scoring : o.style || null);

  // Decks, where a game offers a choice of one or two (Shed, Rummy), as the rules for a new table
  // are set. `opts` has the change just made (`key`) in it already. Enough players to need two
  // decks turn Decks to Two by themselves; fewer again turn it back to One, unless the player set
  // Decks themselves, when it goes back to what they chose. That choice is kept with the rules, as
  // `decksChosen`, so that it lasts while the player count goes up and down. One cannot be chosen
  // while two are needed (the page does not offer it). A game may name other settings that change
  // what is needed (`deckKeys`: Shed's four cards each).
  function deckChoice(gameId, opts, key) {
    const G = GAMES[gameId];
    if (!G || !G.decksFor || (key !== 'players' && key !== 'decks' && !(G.deckKeys || []).includes(key))) return opts;
    const next = Object.assign({}, opts), o = G.normalise(next);
    const need = G.decksFor(o.players, o);
    if (key === 'decks') {
      if (Number(next.decks) === 1 && need > 1) return Object.assign(next, { decks: need }); // not on offer: nothing changes
      if (need === 1) next.decksChosen = Number(next.decks) === 2 ? 2 : 1; // (Two when two are needed anyway is no choice)
    }
    next.decks = Math.max(need, next.decksChosen || 1);
    return next;
  }

  // The record of a finished game: who played, what they scored, who won. Small and plain, since
  // it is kept (on the server's disk for public tables, in the browser for private ones) and has
  // to stay readable by later versions of this code.
  function finalResult(gameId, s, seats) {
    const f = FINAL[gameId](s), won = f.winners || [];
    return {
      v: 1, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
      game: gameId, style: styleOf(gameId, s.opts), at: Date.now(),
      unit: f.unit, low: !!f.low, ms: f.ms == null ? null : f.ms, day: f.day || null,
      ...(f.points != null ? { points: f.points } : null), // Solitaire's points or Vegas dollars
      ...(f.played > 0 ? { played: Math.round(f.played) } : null), // 52 Pickup: the scramble's own time, in milliseconds
      players: s.names.map((name, i) => ({ name, score: Number(f.scores[i]) || 0, won: won.includes(i), bot: !seats[i] || seats[i].kind !== 'human' })),
    };
  }

  class Room {
    constructor({ code, gameId, options, onUpdate, onResult, speed, isPublic, quick, hosted, timeScale, streamed }) {
      this.code = code || 'LOCAL';
      this.hosted = !!hosted;   // a shared table on a server, as opposed to one player against the computer
      // On a server a player is here while their page holds a connection open, and the server says
      // when it does (setConnected). Asking to join is not being here: see 'join'.
      this.streamed = !!streamed;
      this.joinSeq = 0;
      this.public = !!isPublic; // public tables are listed for anyone to join; private ones need the link
      this.gameId = isGame(gameId) ? gameId : 'hearts';
      this.options = this.fit(cleanOptions(options));
      this.onUpdate = onUpdate || function () {};
      this.onResult = onResult || function () {}; // called once with the record of each finished game
      this.result = null; this.startedAt = null;
      this.speed = speed == null ? 1 : speed;
      this.scale = timeScale || 1; // shrinks every waiting time (tests run a minute in a few milliseconds)
      this.quick = paceOf(quick); // how long computer players pause to "think": Normal, Fast, or not at all
      // What happens when someone leaves or goes quiet: the host sets these in the lobby.
      this.cover = true;        // Computer Replacement: the computer plays for a player who has gone
      this.turnLimit = this.hosted && this.public ? 60 : 0; // seconds a player has for a turn; 0 is no limit
      this.limitChosen = false; // until the host picks a limit it follows public (1 minute) or private (off)
      this.onTimeout = 'play';  // 'play': one move is made for them; 'leave': they are treated as having left
      this.members = new Map(); // pid -> { name, connected, lostAt, gone, idle, key }
      this.seats = [];          // { kind: 'human' | 'bot' | 'empty', name, pid, key, strikes, status }
      this.hostPid = null;
      this.hostSeen = Date.now();
      this.hostIdle = false;
      this.state = null;
      this.timer = null;
      this.hands = {};  // per-seat timers for games without turns, where every bot moves on its own clock
      this.clock = {};  // seat -> the time by which that player must move
      this.afk = null;  // the timer for the next thing that happens because somebody did nothing
      this.nextAt = null; this.overAt = null; this.leftAt = null;
      // When the game here was played to its end, until another is started: kept when the table goes
      // back to its lobby with the result read, so the server can tell a table that is done with
      // (a daily run finished, its page left open) from one waiting to begin (see finished in server.js).
      this.endedAt = null;
      this.notices = []; this.noticeSeq = 0; // short announcements shown to everyone at the table
      this.closed = false;
      this.touched = Date.now();
      this.resize();
    }

    get game() { return GAMES[this.gameId]; }
    // A game can ask for different rules at a table shared with other people (Solitaire is then a race).
    // And rules set in Advanced Rules are no rule set's, whatever they say: they are Custom.
    // And a table that names a rule set plays it: rules that differ from it, or a name that is no
    // rule set's, are Custom too, whatever the room is sent.
    fit(options) {
      const g = this.game, o = this.hosted && g.shared ? g.shared(options) : options, P = g.PRESETS;
      if (!P || o.style === 'custom') return o;
      const n = g.normalise ? g.normalise(Object.assign({}, o)) : o, name = o.style !== undefined ? o.style : n.style;
      const set = Object.prototype.hasOwnProperty.call(P, name) ? P[name] : null;
      const fits = (g.boardless && g.boardless(n)) || (set && Object.keys(set).every((k) => JSON.stringify(n[k]) === JSON.stringify(set[k])));
      return !fits || (g.bespoke && g.bespoke(o)) ? Object.assign({}, o, { style: 'custom' }) : o;
    }
    wait(ms) { return ms * this.scale; }
    seatOf(pid) { return this.seats.findIndex((s) => s.kind === 'human' && s.pid === pid); }
    isConnected(pid) { const m = this.members.get(pid); return !!m && m.connected; }
    isPresent(pid) { const m = this.members.get(pid); return !!m && m.connected && !m.gone; }
    isFresh(pid) { const m = this.members.get(pid); return !!m && !!m.fresh; }
    // Is a seat here kept for the browser with this secret key (see 'join'), to be taken back by
    // joining again? A seat whose player is at the table now is not: they are here, in another tab.
    keeps(key) { return typeof key === 'string' && /^[\w-]{8,64}$/.test(key) && this.seats.some((s) => s.kind === 'human' && s.key === key && !this.isPresent(s.pid)); }
    // Has just asked to join, and their page is still on its way.
    coming(pid) { const m = this.members.get(pid); return !!m && !!m.fresh && !m.gone && !this.unmet(m, Date.now()); }
    // Gone for the purposes of the game: left, timed out, or disconnected for longer than the grace period.
    // How long a player who drops out of a game is waited for before they count as gone.
    grace() { return this.wait(this.state && (['solitaire', 'freecell', 'spider'].includes(this.gameId) || this.game.lone) && this.seats.length === 1 ? LONE_GRACE : GRACE); }
    isAway(pid) { const m = this.members.get(pid); return !m || m.gone || (!m.connected && Date.now() - m.lostAt >= this.grace()); }

    notice(text) {
      this.notices.push({ seq: ++this.noticeSeq, text });
      if (this.notices.length > 8) this.notices.shift();
      const log = this.state && this.state.log;
      if (Array.isArray(log)) { log.push(text); if (log.length > LOG_LINES) log.splice(0, log.length - LOG_LINES); }
    }

    // Fit the seat list to the current game, keeping everyone who is already sitting. With fewer
    // seats than sitters the computer's players go first, the last of them first, and a person only
    // once there is no computer left to send: then the seats stay with those nearest the head of
    // the table, and each person who loses theirs is told why (see `bumped` in viewFor).
    resize() {
      const n = this.game.seats(this.options);
      const sitting = this.seats.filter((s) => s.kind !== 'empty');
      const people = sitting.filter((s) => s.kind === 'human');
      let keep = sitting;
      if (sitting.length > n) {
        let room = n - people.length; // seats left over for the computer's players
        keep = room >= 0 ? sitting.filter((s) => s.kind === 'human' || room-- > 0) : people.slice(0, n);
        for (const s of people) {
          const m = !keep.includes(s) && this.members.get(s.pid);
          // (Who did it is kept with it: the host may have changed by the time it is read.)
          const host = this.members.get(this.hostPid);
          if (m) m.bumped = { seats: n, people: people.length, by: host ? host.name : null };
        }
      }
      keep = keep.slice();
      while (keep.length < n) keep.push({ kind: 'empty' });
      this.seats = keep;
    }

    // Those who are here, whoever joined first first: players before anybody only watching.
    inLine(but) {
      const at = (id) => this.members.get(id).joined || 0;
      const here = [...this.members.keys()].filter((id) => id !== but && this.isPresent(id)).sort((a, b) => at(a) - at(b));
      return here.filter((id) => this.seatOf(id) >= 0).concat(here.filter((id) => this.seatOf(id) < 0));
    }
    // The table always belongs to someone who is actually here: when its host goes, to whoever
    // joined next.
    passHost() {
      if (this.isPresent(this.hostPid)) return;
      const next = this.inLine()[0];
      if (!next) return;
      this.hostPid = next; this.hostSeen = Date.now(); this.hostIdle = false;
      this.notice(`${this.members.get(next).name} Is Now the Host`);
    }
    // Somebody who asked to join and whose page never came for its connection: a seat or a place
    // held by nobody. (A page takes a moment to connect, so not at once.)
    unmet(m, now) { return !!m.fresh && !m.connected && now - m.lostAt >= this.wait(NEVER_CAME); }

    // Out of the lobby (or a watcher going): the seat is free again at once.
    dropMember(pid) {
      const seat = this.seatOf(pid);
      if (seat >= 0 && !this.state) this.seats[seat] = { kind: 'empty' };
      this.members.delete(pid);
      this.passHost();
    }

    // A shared table with nobody left at it is finished.
    closeIfEmpty() {
      if (!this.hosted || [...this.members.values()].some((m) => !m.gone)) return false;
      this.close();
      return true;
    }
    // Back in the lobby with nobody about: pages that closed a while ago are forgotten, and a
    // shared table left with nobody at all is finished. Returns whether the table closed.
    tidy() {
      if (!this.hosted || this.state || this.closed) return false;
      const now = Date.now();
      for (const [pid, m] of [...this.members]) if (!m.connected && now - m.lostAt >= this.wait(LOBBY_GRACE)) this.dropMember(pid);
      return this.closeIfEmpty();
    }
    close() {
      this.closed = true;
      clearTimeout(this.timer); clearTimeout(this.afk); clearTimeout(this.windowTimer);
      for (const i in this.hands) clearTimeout(this.hands[i]);
      this.timer = this.afk = null; this.hands = {}; this.state = null;
      this.onUpdate(this);
    }

    // extra: more time than usual to come back (used when it was the server that went away).
    setConnected(pid, on, extra) {
      const m = this.members.get(pid);
      if (!m || m.connected === on) return;
      extra = on ? 0 : extra || 0;
      m.connected = on; m.lostAt = Date.now() + extra;
      if (on) m.fresh = false;
      else this.missed(pid, extra);
      this.changed();
    }
    // A member's connection has gone (or has yet to come): look again once they have had their time.
    missed(pid, extra) {
      const t = setTimeout(() => {
        if (this.closed) return;
        const cur = this.members.get(pid);
        // The page was closed in the lobby and has not come back; or it never came at all, which is
        // nobody watching a game either.
        const nobody = this.state ? cur && cur.fresh && this.seatOf(pid) < 0 : true;
        if (cur && !cur.connected && nobody && Date.now() - cur.lostAt >= (this.state ? this.grace() : this.wait(LOBBY_GRACE))) {
          this.dropMember(pid);
          if (this.closeIfEmpty()) return;
        }
        this.passHost();
        this.changed();
      }, (this.state ? this.grace() : this.wait(LOBBY_GRACE)) + extra + 50);
      if (t.unref) t.unref();
    }

    handle(pid, a) {
      if (this.closed) throw new Error('That Table Has Closed');
      this.touched = Date.now();
      const isHost = pid === this.hostPid, wasIdle = this.hostIdle;
      if (isHost) { this.hostSeen = Date.now(); this.hostIdle = false; }
      const hostOnly = () => { if (!isHost) throw new Error('Only the Host Can Do That'); };
      const lobbyOnly = () => { if (this.state) throw new Error('The Game Has Already Started'); };
      if (!plainFields(a, ['options', 'action'])) throw new Error('Unknown Move');
      switch (a.type) {
        case 'join': {
          let name = cleanName(a.name) || 'Player';
          // "You" is what each page calls its own player, and what the log of a game against the
          // computer calls them: at a shared table it would read as every reader's own name.
          if (this.hosted && name.toLowerCase() === 'you') name = 'Player';
          // A secret kept by the player's browser: it, not the name, is what gets a seat back.
          const key = typeof a.key === 'string' && /^[\w-]{8,64}$/.test(a.key) ? a.key : null;
          let m = this.members.get(pid);
          const now = Date.now();
          // A full table makes room by forgetting somebody who asked to join and never came: asking
          // costs nothing, and without this a program could keep everyone else out by asking.
          if (!m && this.members.size >= MAX_MEMBERS) {
            const ghost = [...this.members].find(([id, om]) => this.unmet(om, now) && (!this.state || this.seatOf(id) < 0));
            if (ghost) this.dropMember(ghost[0]);
          }
          if (!m && this.members.size >= MAX_MEMBERS) throw new Error('This Table Is Full');
          // Two people with one name cannot be told apart around the table or in the log, so a
          // name somebody else here already has is refused. The same browser coming back (same
          // key) is the same person. A computer player in the lobby gives its name up instead.
          const same = (n) => !!n && n.toLowerCase() === name.toLowerCase();
          const theirs = (x, other) => other !== pid && !(key && x.key === key);
          const taken = () => { throw new Error(`Someone at This Table Is Already Called ${name}: choose another name.`); };
          for (const [other, om] of this.members) if (!om.gone && theirs(om, other) && same(om.name)) taken();
          this.seats.forEach((st) => {
            if (!same(st.name)) return;
            if (st.kind === 'human' && theirs(st, st.pid)) taken();
            if (st.kind === 'bot') { if (this.state) taken(); st.name = ''; st.name = this.botName(); }
          });
          if (!m) {
            // At a table on a server they are here once their page connects, and have the usual
            // time to: until then they hold their seat, and no more than that.
            m = this.streamed ? { name, connected: false, fresh: true, lostAt: now, key } : { name, connected: true, lostAt: 0, key };
            m.joined = ++this.joinSeq;
            this.members.set(pid, m);
            if (this.streamed) this.missed(pid, 0);
          } else { m.name = name; if (key) m.key = key; }
          m.gone = false; m.idle = false;
          if (!this.members.has(this.hostPid)) this.hostPid = pid;
          let seat = this.seatOf(pid);
          if (seat < 0 && key) {
            // The same browser coming back (a new tab, or the page reopened) takes its own seat back.
            seat = this.seats.findIndex((s) => s.kind === 'human' && s.key === key && !this.isPresent(s.pid));
            if (seat >= 0) {
              const old = this.seats[seat].pid, was = this.members.get(old);
              this.seats[seat].pid = pid;
              if (this.hostPid === old) this.hostPid = pid;
              if (was && was.joined) m.joined = was.joined; // the same person, so the same place in line
              this.members.delete(old);
            }
          }
          if (seat < 0 && !this.state) {
            seat = this.seats.findIndex((s) => s.kind === 'empty');
            // (No seat free, but one held by somebody who never came: theirs.)
            if (seat < 0) {
              seat = this.seats.findIndex((s) => s.kind === 'human' && this.members.has(s.pid) && this.unmet(this.members.get(s.pid), now));
              if (seat >= 0) this.dropMember(this.seats[seat].pid);
            }
            if (seat >= 0) this.seats[seat] = { kind: 'human', pid, name, key };
          } else if (seat >= 0 && !this.state) this.seats[seat].name = name;
          if (seat >= 0) { this.seats[seat].strikes = 0; delete m.bumped; } // (sitting again: no longer somebody whose seat went)
          break;
        }
        case 'leave': { // pressed back, as opposed to the connection dropping
          const m = this.members.get(pid);
          if (!m) return;
          if (!this.state || this.seatOf(pid) < 0) this.dropMember(pid);
          else { m.gone = true; m.idle = false; this.passHost(); }
          if (this.closeIfEmpty()) return;
          break;
        }
        case 'back': { // "I'm Back", after the clock ran out on a player who is still at the table
          const m = this.members.get(pid), seat = this.seatOf(pid);
          if (m) { m.gone = false; m.idle = false; }
          if (seat >= 0) this.seats[seat].strikes = 0;
          break;
        }
        // (Neither of these need be told to anybody when it changes nothing: a table's every page is
        // sent the whole of it whenever it has changed.)
        case 'here': // the host's page saying its owner is still about
          if (!this.hosted || (isHost && wasIdle)) break; // (a table that had stopped being listed is listed again)
          return;
        case 'seen': { // the returning player has read what was played for them
          const seat = this.seatOf(pid), had = seat >= 0 && this.seats[seat];
          if (!had || !(had.wasAway || had.missed)) return;
          this.forget(seat);
          break;
        }
        case 'configure':
          hostOnly(); lobbyOnly();
          if (isGame(a.gameId) && a.gameId !== this.gameId) {
            // At a public table whoever has sat down chose this game from the list, and may be a stranger:
            // once anybody but the host has a seat the game stays. Its rules may still change, and so may
            // the game at a private table, among friends; either way their pages show them what changed.
            if (this.public && this.seats.some((s) => s.kind === 'human' && s.pid !== this.hostPid)) throw new Error('The Game Cannot Be Changed Now: other players have joined this public table.');
            this.gameId = a.gameId;
          }
          this.options = this.fit(a.options && typeof a.options === 'object' ? cleanOptions(a.options) : this.options);
          if (typeof a.public === 'boolean') this.public = a.public;
          if (typeof a.quick === 'boolean' || a.quick === 'fast') this.quick = paceOf(a.quick);
          if (typeof a.cover === 'boolean') this.cover = a.cover;
          if (TURN_LIMITS.includes(a.turnLimit)) { this.turnLimit = a.turnLimit; this.limitChosen = true; }
          else if (!this.limitChosen) this.turnLimit = this.hosted && this.public ? 60 : 0;
          if (a.onTimeout === 'play' || a.onTimeout === 'leave') this.onTimeout = a.onTimeout;
          this.resize();
          break;
        case 'addBot': {
          hostOnly(); lobbyOnly();
          const i = this.seats.findIndex((s) => s.kind === 'empty');
          if (i < 0) throw new Error('This Table Is Full');
          this.seats[i] = { kind: 'bot', name: this.botName() };
          break;
        }
        case 'removeBot': {
          hostOnly(); lobbyOnly();
          let i = Number.isInteger(a.seat) ? a.seat : -1;
          if (!(this.seats[i] && this.seats[i].kind === 'bot')) i = this.seats.map((s) => s.kind).lastIndexOf('bot');
          if (i >= 0) this.seats[i] = { kind: 'empty' };
          break;
        }
        case 'remove': { // the host gives an absent player's seat to the computer for the rest of the game
          hostOnly();
          const s = Number.isInteger(a.seat) ? this.seats[a.seat] : null;
          if (!this.state || !s || s.kind !== 'human' || s.pid === pid || !this.isAway(s.pid)) throw new Error('Only a Player Who Has Gone Can Be Replaced');
          this.seats[a.seat] = { kind: 'bot', name: s.name, took: true };
          this.notice(`The Computer Has Taken ${s.name}’s Seat for the Rest of the Game`);
          break;
        }
        case 'finish': { // play the rest of the game at once, when everyone still in it is the computer
          if (this.seatOf(pid) < 0 && !isHost) throw new Error('Only Players Can Finish the Game');
          if (!this.canFinish()) throw new Error('The Game Cannot Be Finished Yet: it can only be finished once everyone still playing is the computer.');
          this.finishNow();
          break;
        }
        case 'start': hostOnly(); lobbyOnly(); this.start(); break;
        case 'again':
          hostOnly();
          if (!this.state || this.state.phase !== 'gameOver') throw new Error('The Game Is Still Going');
          // A daily game played again after the player's midnight is the new day's (but a previous
          // day's game, picked out to play again, stays that day's).
          if (this.options && this.options.daily && !this.state.past && typeof a.day === 'string' && a.day.length <= 10) this.options = Object.assign({}, this.options, { day: a.day });
          this.start();
          break;
        case 'lobby':
          hostOnly();
          // A game at a public table is played to its end: its host cannot call it off for the
          // others (a game going badly, say). A host who leaves hands the table to whoever joined next.
          if (this.hosted && this.public && this.state && this.state.phase !== 'gameOver' && this.seats.some((x) => x.kind === 'human' && x.pid !== pid)) throw new Error('The Game Is Still Going: at a public table it is played to its end.');
          this.toLobby();
          break;
        case 'next':
          if (this.seatOf(pid) < 0 && !isHost) throw new Error('Only Players Can Deal the Next Hand');
          if (this.state && this.state.phase === 'handOver') this.game.next(this.state);
          break;
        case 'game': {
          const seat = this.seatOf(pid), move = a.action == null ? {} : a.action;
          if (!plainFields(move)) throw new Error('Unknown Move');
          if (!this.state || seat < 0) throw new Error('You Are Not Playing at This Table');
          // (A game may let a player it is not waiting on take back what they have done while it
          // waits on the others: Ready in Shed, the cards passed in Hearts.)
          if (!this.game.pending(this.state).includes(seat) && !(this.game.mayAlso && this.game.mayAlso(this.state, seat, move))) {
            if (this.game.realtime) return; // a grab that arrives a moment late is simply too slow
            throw new Error('It Is Not Your Turn');
          }
          this.game.act(this.state, seat, move);
          this.paced(seat, move);
          this.seats[seat].strikes = 0;
          if (!this.seats[seat].wasAway) this.forget(seat); // they were watching: nothing to tell them
          delete this.clock[seat]; // a fresh allowance if it is still (or again) their turn
          break;
        }
        default: throw new Error('Unknown Move');
      }
      this.changed();
    }

    forget(seat) {
      const s = this.seats[seat];
      delete s.missed; delete s.missedCount; delete s.missedHand; delete s.wasAway;
    }

    // How fast a player's own moves have come at a shared table, kept with the seat: how many cards
    // they have moved (or picked up), and the least time any PACE_RUN of those in a row took. A
    // day's board has a use for it (see PACE in server.js): hands cannot do what a program can.
    // Turning the stock and taking a move back are not counted: a stock can be clicked through as
    // fast as a finger will go.
    paced(seat, move) {
      if (!this.hosted || (move.type !== 'move' && move.type !== 'grab')) return;
      const s = this.seats[seat], now = Date.now(), p = s.pace || (s.pace = { n: 0, at: [], run: null });
      p.n++;
      p.at.push(now);
      if (p.at.length > PACE_RUN) p.at.shift();
      if (p.at.length === PACE_RUN && (p.run == null || now - p.at[0] < p.run)) p.run = now - p.at[0];
    }

    // Would starting now (or with this request, "again") mean looking for a day's deal that is not
    // kept yet? Asked by the server before it lets the request through.
    dealToFind(a) {
      const g = this.game;
      if (!g.dealToFind || !a || (a.type !== 'start' && a.type !== 'again')) return false;
      let o = this.options;
      if (a.type === 'again' && o && o.daily && this.state && !this.state.past && typeof a.day === 'string' && a.day.length <= 10) o = Object.assign({}, o, { day: a.day });
      try { return !!g.dealToFind(o); } catch (e) { return false; }
    }

    botName() {
      const used = this.seats.map((s) => s.name);
      return BOT_NAMES.find((n) => !used.includes(n)) || 'Bot ' + (used.length + 1);
    }

    toLobby() {
      clearTimeout(this.timer); this.timer = null;
      this.state = null; this.clock = {};
      // Seats the computer took over mid-game are free again, and so are those of players who went.
      this.seats.forEach((s, i) => {
        if (s.took || (s.kind === 'human' && this.hosted && !this.isPresent(s.pid))) {
          if (s.kind === 'human') this.members.delete(s.pid);
          this.seats[i] = { kind: 'empty' };
        }
      });
      this.passHost();
      this.resize();
    }

    start() {
      clearTimeout(this.timer); this.timer = null;
      this.clock = {};
      // Anyone who is not actually here when the game starts loses the seat.
      this.seats.forEach((s, i) => {
        if (s.took) this.seats[i] = { kind: 'bot', name: this.botName() };
        else if (s.kind === 'human' && this.hosted && !this.isPresent(s.pid) && !this.coming(s.pid)) { this.members.delete(s.pid); this.seats[i] = { kind: 'empty' }; }
      });
      let seats = this.seats;
      if (this.gameId === 'poker') {
        seats = seats.filter((s) => s.kind !== 'empty');
        if (seats.length < 2) throw new Error('Poker Needs at Least Two Players: add a computer player, or wait for someone to join.');
        this.seats = seats;
      } else {
        this.resize();
        this.seats.forEach((s, i) => { if (s.kind === 'empty') this.seats[i] = { kind: 'bot', name: this.botName() }; });
      }
      // Two people with the same name would make the log unreadable.
      const seen = {};
      for (const s of this.seats) {
        const key = s.name.toLowerCase();
        seen[key] = (seen[key] || 0) + 1;
        if (seen[key] > 1) s.name = `${s.name} ${seen[key]}`;
        s.strikes = 0; s.status = 'here'; delete s.missed; delete s.missedCount; delete s.missedHand; delete s.wasAway; delete s.helped; delete s.pace;
      }
      this.state = this.game.create(this.options, this.seats.map((s) => s.name));
      this.startedAt = Date.now(); this.result = null; this.sheet = null; this.endedAt = null;
    }

    // Write the hand just finished on the score sheet: what each player's score moved by. It is
    // taken from the same totals the result is, so the sheet always adds up to the final scores.
    tally() {
      const s = this.state, from = SHEET_FROM[this.gameId];
      if (!s || from === undefined || (s.phase !== 'handOver' && s.phase !== 'gameOver')) return;
      const no = roundOf(s);
      if (no == null) return;
      let now;
      try { now = FINAL[this.gameId](s).scores.map((x) => Number(x) || 0); } catch (e) { return; }
      if (!this.sheet) this.sheet = { no: 0, totals: now.map(() => (typeof from === 'function' ? Number(from(s)) || 0 : from)), rounds: [] };
      const sheet = this.sheet, moved = now.map((x, i) => x - (sheet.totals[i] || 0));
      if (no !== sheet.no) {
        if (sheet.rounds.length <= SHEET_MAX) sheet.rounds.push(moved);
        sheet.no = no;
      } else if (moved.some((x) => x)) {
        // Something settled after the hand was written down (a bonus as the game ends): it belongs to that hand.
        const last = sheet.rounds[sheet.rounds.length - 1];
        if (last) moved.forEach((x, i) => { last[i] += x; });
      }
      sheet.totals = now;
    }

    // Does the computer move for this seat? Its own seats always; a player's only with replacement on.
    botControls(seat) {
      const s = this.seats[seat];
      return !!s && (s.kind === 'bot' || (s.kind === 'human' && this.cover && this.isAway(s.pid)));
    }
    // Is a move made for this seat without waiting? The computer's, or one with no choice in it, which the
    // game makes for whoever it falls to (g.forced: a player's last card at Hearts and Bridge, where the
    // table plays it so), at the computer's pace.
    isForced(seat) { const g = this.game, s = this.state; return !!(g.forced && s && g.forced(s, seat)); }
    mayMove(seat) { return this.botControls(seat) || this.isForced(seat); }
    // The move made for a seat the computer controls: the forced one where there is one, or the computer's own.
    botMove(s, seat) { const g = this.game; return (g.forced && g.forced(s, seat)) || g.bot(s, seat); }

    // Can the rest of the game be played out at once? Only in a game that says who is still in it,
    // and only when every one of them is the computer's.
    canFinish() {
      const s = this.state, g = this.game;
      if (!s || !g.stillIn || s.phase === 'gameOver') return false;
      const left = g.stillIn(s);
      return left.length > 0 && left.every((i) => this.seats[i] && this.seats[i].kind === 'bot');
    }

    // Every remaining move made straight away, timed windows closed as if their time were up.
    finishNow() {
      const g = this.game, s = this.state;
      clearTimeout(this.timer); this.timer = null;
      if (this.windowTimer) { clearTimeout(this.windowTimer); this.windowTimer = null; }
      for (let steps = 0; s.phase !== 'gameOver' && steps < 100000; steps++) {
        if (s.auto) { s.auto = 0; g.advance(s); continue; }
        if (s.phase === 'handOver') { g.next(s); continue; }
        const pend = g.pending(s);
        if (pend.length) {
          const bots = pend.filter((k) => this.mayMove(k));
          if (!bots.length && !(g.timed && g.timed(s))) break; // somebody who is not the computer has a say after all
          // (A bot may have no move to make: one letting a timed window run out, as in an open bidding.)
          let moved = false;
          for (const i of bots) { const move = this.botMove(s, i); if (move) { this.playFor(i, move); moved = true; break; } }
          if (moved) continue;
        }
        if (g.timed && g.timed(s)) { g.timeUp(s); continue; }
        break;
      }
    }

    // Make a move for a seat. When the seat is a person's, what was done is kept in a few words, so
    // they can be told on their return what was played in their name.
    playFor(i, move) {
      const g = this.game, s = this.state, seat = this.seats[i];
      // (A forced move, the last card, is the player's own: they are not told of it, nor is the game marked as helped.)
      const own = g.forced && g.forced(s, i);
      if (own && seat.kind === 'human' && !(this.cover && this.isAway(seat.pid))) { g.act(s, i, move); return; }
      let line = null;
      if (seat.kind === 'human') seat.helped = true; // this game is no longer all their own work
      if (seat.kind === 'human' && g.say) { try { line = g.say(s, i, move); } catch (e) { line = null; } }
      const hand = line && g.handName ? g.handName(s) : null;
      g.act(s, i, move);
      if (!line) return;
      const lines = seat.missed || [];
      if (hand && hand !== seat.missedHand) { lines.push(hand + ':'); seat.missedHand = hand; }
      lines.push(line);
      seat.missed = lines.slice(-MISSED);
      seat.missedCount = (seat.missedCount || 0) + 1;
    }

    // Schedule whatever should happen next without a human: a timed step, or a bot's move.
    // Is anybody watching? A member whose page is connected and has not left; one the clock ran out
    // on is still at the table, watching.
    anyoneHere() { return [...this.members.values()].some((m) => m.connected && (!m.gone || m.idle)); }

    tick() {
      if (this.timer || !this.state) return;
      // A shared table everyone has gone from (pages closed, connections lost) stops where it is: the
      // computer players do not play on to nobody. It carries on when someone comes back, and a table
      // nobody comes back to is forgotten by the server in time. (Pressing Back closes it at once.)
      if (this.hosted && !this.anyoneHere()) return;
      const g = this.game, s = this.state;
      if (s.auto) {
        this.timer = setTimeout(() => { this.timer = null; if (this.state === s && s.auto) g.advance(s); this.changed(); }, s.auto * this.speed);
        return;
      }
      if (s.phase === 'handOver' || s.phase === 'gameOver') return;
      const pend = g.pending(s);
      if (g.realtime) {
        // No turns: each computer player (or covered seat) keeps its own pace. With nobody left
        // playing for themselves, the computer gets on with it: there is only the result to wait for.
        const hurry = pend.every((i) => this.botControls(i)) ? 0.2 : 1;
        for (const i of pend) {
          if (this.hands[i] || !this.botControls(i)) continue;
          this.hands[i] = setTimeout(() => {
            this.hands[i] = null;
            if (this.state !== s || !g.pending(s).includes(i) || !this.botControls(i)) return this.tick();
            const began = Date.now();
            if (this.hosted && thinking(began)) return this.tick(); // (see BOT_SHARE)
            try { this.playFor(i, this.botMove(s, i)); } catch (e) { console.error('bot move failed', e); return; } finally { thought(began); }
            this.changed();
          }, g.botDelay(s, i) * this.speed * hurry);
        }
        return;
      }
      // A computer player with no move to make (letting an open bid go) is not asked again until the
      // game's timed window starts afresh, as it does with each new bid.
      const w = g.timed ? g.timed(s) : null, key = w ? w.id : null;
      if (!this.passed || this.passed.s !== s || this.passed.key !== key) this.passed = { s, key, seats: [] };
      const seat = pend.find((i) => this.mayMove(i) && !this.passed.seats.includes(i));
      if (seat == null) return;
      const own = g.botWait ? g.botWait(s, seat) : null; // the game may set its own pace for a move
      // (Instant and Fast are for somebody playing: a shared table with only the computer in its
      // seats and someone looking on plays at the ordinary pace, not as fast as the server can.)
      const quick = !this.hosted || this.seats.some((x) => x.kind === 'human' && this.isPresent(x.pid)) ? this.quick : false;
      const delay = quick === true ? 40 : own != null ? own * this.speed
        : (pend.length > 1 ? 350 : 700 + Math.random() * 500) * (quick === 'fast' ? 1 : NORMAL_PACE) * this.speed;
      this.timer = setTimeout(() => {
        this.timer = null;
        if (this.state === s && g.pending(s).includes(seat) && this.mayMove(seat)) {
          let move;
          const began = Date.now();
          if (this.hosted && thinking(began)) return this.tick(); // (see BOT_SHARE)
          try { move = this.botMove(s, seat); } catch (e) { console.error('bot move failed', e); return; } finally { thought(began); }
          if (move == null) {
            const now = g.timed ? g.timed(s) : null;
            if (this.passed.s === s && this.passed.key === (now ? now.id : null)) this.passed.seats.push(seat);
            return this.tick(); // nothing has changed: the next computer player, if any, is asked
          }
          try { this.playFor(seat, move); } catch (e) { console.error('bot move failed', e); return; }
        }
        this.changed();
      }, delay);
    }

    // Keep track of who is here, who the computer is playing for, and whose clock is running.
    sync() {
      const now = Date.now(), s = this.state, g = this.game;
      for (const seat of this.seats) {
        if (seat.kind !== 'human') continue;
        const m = this.members.get(seat.pid);
        const status = !s || !this.isAway(seat.pid) ? 'here' : this.cover ? 'covered' : 'away';
        if (status === (seat.status || 'here')) continue;
        seat.status = status;
        if (!s) continue;
        if (status !== 'here') seat.wasAway = true;
        const idle = m && m.idle; // still at the table, but the clock ran out on them
        if (status === 'covered') this.notice(idle ? `${seat.name} Ran Out of Time: The Computer Is Playing for Them` : `The Computer Is Playing for ${seat.name}`);
        else if (status === 'away') this.notice(idle ? `${seat.name} Ran Out of Time: The Game Is Waiting for Them` : `${seat.name} Has Left: The Game Is Waiting for Them`);
        else this.notice(`${seat.name} Is Back`);
      }
      // A turn clock runs for each player the game is waiting on. It stops while cards are being
      // dealt or a trick is cleared, between hands, and in games without turns.
      const live = this.hosted && s && !s.auto && s.phase !== 'handOver' && s.phase !== 'gameOver';
      // (Nor while a move is anyone's who can make it, as in Tripoley's rummy when anyone can jump in: a clock would say whose it is.)
      const pend = live && this.turnLimit && !g.realtime && !(g.open && g.open(s)) ? g.pending(s) : [];
      this.seats.forEach((seat, i) => {
        const ticking = pend.includes(i) && seat.kind === 'human' && !this.isAway(seat.pid);
        if (!ticking) delete this.clock[i];
        // Some decisions deserve longer than following suit: the game says which (a bid, a big bet).
        else if (!this.clock[i]) this.clock[i] = now + this.wait(this.turnLimit * 1000 * (g.slow && g.slow(s, i) ? SLOW : 1));
      });
      // The next hand deals itself only while somebody is actually playing: a table of sleepers stops here.
      const awake = this.seats.some((seat) => seat.kind === 'human' && !this.isAway(seat.pid));
      this.nextAt = this.hosted && s && s.phase === 'handOver' && this.turnLimit && awake ? this.nextAt || now + this.wait(NEXT_HAND) : null;
      const over = this.hosted && s && s.phase === 'gameOver';
      this.overAt = over ? this.overAt || now + this.wait(GAME_OVER) : null;
      // A finished game that everyone has walked away from does not wait the full time.
      const here = [...this.members.values()].some((m) => m.connected && !m.gone);
      this.leftAt = over && !here ? this.leftAt || now + this.wait(GAME_OVER_EMPTY) : null;
      // A game still in play that everyone has gone from stands still (see tick), and is closed if
      // nobody has come back after a while: the computer never plays it out to nobody.
      this.goneAt = this.hosted && s && !over && !this.anyoneHere() ? this.goneAt || now + this.wait(ABANDONED) : null;

      clearTimeout(this.afk); this.afk = null;
      const due = Object.values(this.clock);
      if (this.nextAt) due.push(this.nextAt);
      if (this.overAt) due.push(this.overAt);
      if (this.leftAt) due.push(this.leftAt);
      if (this.goneAt) due.push(this.goneAt);
      if (this.hosted && !s && !this.hostIdle) due.push(this.hostSeen + this.wait(HOST_IDLE));
      if (!due.length) return;
      this.afk = setTimeout(() => { this.afk = null; this.expire(); }, Math.max(0, Math.min(...due) - now) + 5);
      if (this.afk.unref) this.afk.unref();
    }

    // Somebody's time is up.
    expire() {
      if (this.closed) return;
      const now = Date.now(), s = this.state, g = this.game;
      if (s && this.goneAt && this.goneAt <= now && !this.anyoneHere()) return this.close();
      if (s) {
        for (const key of Object.keys(this.clock)) {
          const i = Number(key), seat = this.seats[i];
          if (this.clock[i] > now) continue;
          delete this.clock[i];
          if (!seat || seat.kind !== 'human' || !g.pending(s).includes(i)) continue;
          seat.strikes = (seat.strikes || 0) + 1;
          if (this.onTimeout === 'leave' || seat.strikes >= STRIKES) {
            // From here it is handled exactly as if they had left; "I'm Back" undoes it.
            const m = this.members.get(seat.pid);
            if (m) { m.gone = true; m.idle = true; }
          } else {
            try {
              this.playFor(i, g.idleMove ? g.idleMove(s, i) : g.bot(s, i));
              this.notice(`Time Ran Out: The Computer Played for ${seat.name}`);
            } catch (e) { console.error('timed move failed', e); }
          }
        }
        if (this.nextAt && this.nextAt <= now && s.phase === 'handOver') g.next(s);
        // (Whether anyone is here is asked afresh: a page can come back without the table hearing a word.)
        const here = [...this.members.values()].some((m) => m.connected && !m.gone);
        if (s.phase === 'gameOver' && ((this.overAt && this.overAt <= now) || (this.leftAt && this.leftAt <= now && !here))) {
          this.toLobby();
          if (this.tidy()) return; // everyone had gone: the table is finished
        }
      } else if (this.hosted && !this.hostIdle && now >= this.hostSeen + this.wait(HOST_IDLE)) {
        // The host has done nothing in the lobby for a long while: someone else who is here takes over.
        const next = this.inLine(this.hostPid)[0];
        if (next) { this.hostPid = next; this.hostSeen = now; this.notice(`${this.members.get(next).name} Is Now the Host`); }
        else this.hostIdle = true; // nobody to hand it to: the table stops being listed until the host stirs
      }
      this.changed();
    }

    // A window the game has opened for a set time (in Shed, the ten seconds in which a missed go may
    // be challenged). It runs alongside the players' own moves, and its length is the same whatever
    // the speed of the computer players.
    watch() {
      const g = this.game, s = this.state;
      const w = s && g.timed ? g.timed(s) : null;
      if (this.windowTimer && (!w || w.id !== this.windowId)) { clearTimeout(this.windowTimer); this.windowTimer = null; }
      if (!w) { this.windowId = null; this.windowAt = null; return; }
      if (this.windowTimer) return;
      this.windowId = w.id; this.windowAt = Date.now() + this.wait(w.ms);
      this.windowTimer = setTimeout(() => {
        this.windowTimer = null;
        const now = this.state === s ? g.timed(s) : null;
        if (now && now.id === w.id) g.timeUp(s);
        this.changed();
      }, this.wait(w.ms));
      if (this.windowTimer.unref) this.windowTimer.unref();
    }

    changed() {
      if (this.closed) return;
      // A player playing as "You": the log reads "You Win", not "You Wins", as it is kept and saved.
      if (this.state && Array.isArray(this.state.names) && this.state.names.includes('You')) C.youLog(this.state.log);
      this.sync();
      this.watch();
      this.tick();
      this.tally();
      this.record();
      this.onUpdate(this);
    }

    // A game has just finished: make its record, once. Public tables with at least two people at
    // them are listed for everyone (the server keeps those); every other game is the players' own.
    record() {
      const s = this.state;
      if (!s || s.phase !== 'gameOver') { this.result = null; return; }
      if (this.result) return;
      this.endedAt = Date.now();
      try {
        const r = finalResult(this.gameId, s, this.seats);
        r.secs = this.startedAt ? Math.round((Date.now() - this.startedAt) / 1000) : null;
        r.listed = this.hosted && this.public && this.seats.filter((x) => x.kind === 'human').length >= 2;
        // The score sheet goes with it when the game ran to more than one hand.
        const rounds = this.sheet ? this.sheet.rounds : [];
        r.rounds = rounds.length >= 2 && rounds.length <= SHEET_MAX ? rounds.map((x) => x.slice()) : null;
        // A Daily Scatter or Daily Solitaire run counts for the day's board when it was played
        // here, on the server's clock, by one person from the first card to the last (and, for
        // Solitaire, came out: only then is there a time). A previous day's game played again
        // does not: the board is for those who played on the day.
        const one = this.seats[0];
        r.daily = !!(this.hosted && (['pickup', 'solitaire', 'freecell', 'spider'].includes(this.gameId) || this.game.dailyBoard) && s.opts.daily && s.n === 1 && s.day && !s.past && r.ms > 0 && one && one.kind === 'human' && !one.helped && !(s.boards && s.boards[0].hints)); // (a hint in Solitaire, FreeCell or Spider is the computer's help too)
        if (this.gameId === 'pickup' && s.opts.flutter) r.flutter = true; // the Daily Flutter, with a board of its own
        this.result = r;
        this.onResult(r, this);
      } catch (e) { console.error('could not record the result', e); this.result = { v: 1, id: 'none', listed: true, players: [] }; }
    }

    // Carry on a game kept from an earlier visit, in place of the one just dealt. Only for a game
    // played alone on the player's own device, which is where such a game is kept.
    resume(state) {
      if (this.hosted || !this.state || !state || typeof state !== 'object' || state.game !== this.state.game || state.phase === 'gameOver') return false;
      try { this.game.view(state, 0); if (!this.game.pending(state).length) return false; } catch (e) { return false; }
      this.state = state;
      this.changed();
      return true;
    }

    // Everything needed to carry this table across a restart of the server, as plain data.
    // Timers and connections are not saved: restore() starts them afresh.
    snapshot() {
      if (this.closed) return null;
      return {
        v: 1, code: this.code, gameId: this.gameId, options: this.options, public: this.public, quick: this.quick,
        hosted: this.hosted, speed: this.speed, cover: this.cover, turnLimit: this.turnLimit, limitChosen: this.limitChosen,
        onTimeout: this.onTimeout, hostPid: this.hostPid, hostIdle: this.hostIdle,
        members: [...this.members].map(([pid, m]) => [pid, { name: m.name, key: m.key || null, gone: !!m.gone, idle: !!m.idle }]),
        seats: this.seats, state: this.state, notices: this.notices.slice(-6), noticeSeq: this.noticeSeq,
        startedAt: this.startedAt, endedAt: this.endedAt, result: this.result, sheet: this.sheet || null,
      };
    }

    // The table as it was when snapshot() was taken (after a trip through JSON). At a shared table
    // everyone starts out disconnected, with extra time to come back before the computer covers for
    // them. A game against the computer (kept in the player's browser, see keepGame in js/app.js) is
    // the player's page itself, so the player is simply there. hooks.away: how long the table was
    // put away, in milliseconds; a clock that measures play (a race at Solitaire, a throw at 52
    // Pickup) stood still meanwhile, and so does the game's own length.
    // Returns null for anything that is not a snapshot this version understands.
    static restore(data, hooks) {
      if (!data || data.v !== 1 || !isGame(data.gameId) || !Array.isArray(data.seats) || !Array.isArray(data.members)) return null;
      const r = new Room(Object.assign({}, hooks, {
        code: data.code, gameId: data.gameId, options: data.options, isPublic: data.public, quick: data.quick,
        hosted: data.hosted, speed: data.speed,
      }));
      r.cover = data.cover !== false;
      r.turnLimit = TURN_LIMITS.includes(data.turnLimit) ? data.turnLimit : 0;
      r.limitChosen = !!data.limitChosen;
      r.onTimeout = data.onTimeout === 'leave' ? 'leave' : 'play';
      r.seats = data.seats;
      r.hostPid = data.hostPid; r.hostIdle = !!data.hostIdle; r.hostSeen = Date.now();
      r.state = data.state || null;
      if (r.state) r.state.rng = Math.random; // the one thing in a game's state that is not data
      r.notices = Array.isArray(data.notices) ? data.notices : [];
      r.noticeSeq = Number(data.noticeSeq) || 0;
      r.startedAt = data.startedAt || null;
      r.endedAt = Number(data.endedAt) || null;
      r.result = data.result || null;
      r.sheet = data.sheet && Array.isArray(data.sheet.rounds) && Array.isArray(data.sheet.totals) ? data.sheet : null;
      for (const [pid, m] of data.members) r.members.set(pid, { name: m.name, key: m.key || undefined, gone: !!m.gone, idle: !!m.idle, connected: true, lostAt: 0, joined: ++r.joinSeq });
      if (r.state) { r.game.view(r.state, 0); r.game.pending(r.state); } // throws here, not later, if the state is unusable
      const away = hooks && hooks.away > 0 ? hooks.away : 0;
      if (away && r.state && typeof r.state.t0 === 'number') r.state.t0 += away;
      if (away && r.startedAt) r.startedAt += away;
      const extra = (hooks && hooks.grace != null ? hooks.grace : RESTORE_GRACE) * r.scale;
      if (r.hosted) for (const pid of [...r.members.keys()]) r.setConnected(pid, false, extra);
      r.changed();
      return r;
    }

    // One line for the list of open tables.
    summary() {
      const host = this.members.get(this.hostPid);
      let here = 0;
      for (const m of this.members.values()) if (m.connected && !m.gone) here++;
      return {
        code: this.code, gameId: this.gameId, style: styleOf(this.gameId, this.options),
        host: host ? host.name : null, here, idle: this.hostIdle,
        players: this.seats.filter((s) => s.kind === 'human').length,
        seats: this.seats.length, started: !!this.state,
      };
    }

    viewFor(pid) {
      const seat = this.seatOf(pid), now = Date.now(), mine = this.seats[seat];
      const host = this.members.get(this.hostPid);
      let watchers = 0;
      for (const [id, m] of this.members) if (m.connected && !m.gone && this.seatOf(id) < 0) watchers++;
      const clock = {};
      for (const i in this.clock) clock[i] = Math.max(0, this.clock[i] - now); // milliseconds left, as of now
      return {
        code: this.code, gameId: this.gameId, public: this.public, quick: this.quick, hosted: this.hosted,
        cover: this.cover, turnLimit: this.turnLimit, onTimeout: this.onTimeout,
        options: this.game.normalise ? this.game.normalise(this.options) : Object.assign({}, this.game.defaults, this.options),
        // (The rules as the host set them, for the host's Change Rules panel: tidied by normalise, a
        // setting another has forced off would stick when the host changed something else.)
        rules: pid === this.hostPid ? this.options : undefined,
        host: pid === this.hostPid, hostName: host ? host.name : null, you: seat, watchers,
        // Their seat went when the host cut the number of seats: how many seats there are now, and how
        // many people were sitting. Said on their page until they sit again or the game starts.
        bumped: seat < 0 && !this.state && this.members.has(pid) && this.members.get(pid).bumped || undefined,
        // Nobody else is at this table (those who have left it do not count): it closes when this one leaves.
        alone: this.hosted && ![...this.members].some(([id, m]) => id !== pid && !m.gone),
        seats: this.seats.map((s) => ({
          kind: s.kind, name: s.name || null, host: s.kind === 'human' && s.pid === this.hostPid,
          connected: s.kind !== 'human' || this.isConnected(s.pid) || this.isFresh(s.pid), // (somebody who has just asked to join is on their way: not shown as lost)
          // 'covered': the computer is playing for them; 'away': the game is waiting for them
          status: s.kind === 'human' ? s.status || 'here' : null,
          idle: s.kind === 'human' && !!(this.members.get(s.pid) || {}).idle,
          took: !!s.took, // a computer player that took over from someone who went
        })),
        notices: this.notices.slice(-6),
        clock, nextIn: this.nextAt ? Math.max(0, this.nextAt - now) : null,
        windowIn: this.windowAt && this.windowTimer ? Math.max(0, this.windowAt - now) : null,
        started: !!this.state, result: this.result,
        canFinish: seat >= 0 && this.canFinish() && !(this.game.stillIn(this.state).includes(seat)), // out of the game, with only the computer left playing
        // The score sheet so far: one line for each hand finished, a number for each seat.
        rounds: this.state && this.sheet && this.sheet.rounds.length <= SHEET_MAX ? this.sheet.rounds : null,
        // For a player who is back: what the computer played for them, newest last.
        missed: mine && mine.wasAway && (mine.status || 'here') === 'here' && mine.missed && this.state
          ? { lines: mine.missed, count: mine.missedCount } : null,
        game: this.state ? this.game.view(this.state, seat) : null,
      };
    }
  }

  return { Room, GAMES, cleanName, TURN_LIMITS, finalResult, deckChoice, plainFields };
});
