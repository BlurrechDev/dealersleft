// A table: who sits where, which game is on, and the clock that moves bots and timed steps along.
// The same class runs in the browser (play against the computer) and in the Node server (LAN play).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./poker.js'), require('./hearts.js'), require('./bridge.js'), require('./pickup.js'));
  } else {
    (root.CT = root.CT || {}).room = factory(root.CT.poker, root.CT.hearts, root.CT.bridge, root.CT.pickup);
  }
})(typeof self !== 'undefined' ? self : this, function (poker, hearts, bridge, pickup) {
  'use strict';
  // To add a game: write its engine, list it here, and describe it in js/app.js and js/ui.js.
  const GAMES = { poker, hearts, bridge, pickup };
  const BOT_NAMES = ['Ada', 'Bertie', 'Clara', 'Dev', 'Edith', 'Felix', 'Greta', 'Hugo', 'Iris', 'Jasper', 'Kit', 'Lena'];
  const GRACE = 12000; // how long a dropped player is waited for before a bot covers their turns

  const MAX_MEMBERS = 40; // players and watchers at one table

  // Names are free text shown to strangers at public tables, so keep them short, printable and civil:
  // letters, digits, emoji and a little punctuation only (which also leaves no room for a web address),
  // and a name built on one of a few strong words is dropped for the default.
  let PRINTABLE;
  try { PRINTABLE = new RegExp("[^\\p{L}\\p{N}\\p{Extended_Pictographic} '_!-]", 'gu'); } catch (e) { PRINTABLE = /[^A-Za-z0-9 '_!-]/g; }
  const RUDE = /fuck|shit|cunt|nigg|fagg|retard|rapist|nazi|hitler|kike|wank|twat|bitch|whore|slut|pussy|penis|vagina|porn|paedo/;
  const LOOKALIKE = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '!': 'i' };
  function cleanName(name) {
    let s = String(name || '');
    if (s.normalize) s = s.normalize('NFKC');
    s = Array.from(s.replace(PRINTABLE, ' ').replace(/\s+/g, ' ').trim()).slice(0, 16).join('').trim();
    const plain = s.toLowerCase().replace(/[013457!]/g, (c) => LOOKALIKE[c]).replace(/[^a-z]/g, '');
    return RUDE.test(plain) ? '' : s;
  }

  class Room {
    constructor({ code, gameId, options, onUpdate, speed, isPublic, quick }) {
      this.code = code || 'LOCAL';
      this.public = !!isPublic; // public tables are listed for anyone to join; private ones need the link
      this.gameId = GAMES[gameId] ? gameId : 'hearts';
      this.options = options || {};
      this.onUpdate = onUpdate || function () {};
      this.speed = speed == null ? 1 : speed;
      this.quick = !!quick; // computer players move at once instead of pausing to "think"
      this.members = new Map(); // pid -> { name, connected, lostAt }
      this.seats = [];
      this.hostPid = null;
      this.state = null;
      this.timer = null;
      this.hands = {}; // per-seat timers for games without turns, where every bot moves on its own clock
      this.touched = Date.now();
      this.resize();
    }

    get game() { return GAMES[this.gameId]; }
    seatOf(pid) { return this.seats.findIndex((s) => s.kind === 'human' && s.pid === pid); }
    isConnected(pid) { const m = this.members.get(pid); return !!m && m.connected; }
    isAway(pid) { const m = this.members.get(pid); return !m || (!m.connected && Date.now() - m.lostAt >= GRACE); }

    // Fit the seat list to the current game, keeping everyone who is already sitting.
    resize() {
      const n = this.game.seats(this.options);
      const keep = this.seats.filter((s) => s.kind !== 'empty').slice(0, n);
      while (keep.length < n) keep.push({ kind: 'empty' });
      this.seats = keep;
    }

    setConnected(pid, on) {
      const m = this.members.get(pid);
      if (!m || m.connected === on) return;
      m.connected = on; m.lostAt = Date.now();
      if (!on) {
        setTimeout(() => {
          if (this.isAway(this.hostPid)) { // hand the table to someone who is still here
            for (const [id, mem] of this.members) if (mem.connected) { this.hostPid = id; break; }
          }
          this.changed();
        }, GRACE + 50);
      }
      this.changed();
    }

    handle(pid, a) {
      this.touched = Date.now();
      const isHost = pid === this.hostPid;
      const hostOnly = () => { if (!isHost) throw new Error('Only the host can do that'); };
      const lobbyOnly = () => { if (this.state) throw new Error('The game has already started'); };
      switch (a && a.type) {
        case 'join': {
          const name = cleanName(a.name) || 'Player';
          let m = this.members.get(pid);
          if (!m && this.members.size >= MAX_MEMBERS) throw new Error('This table is full');
          if (!m) { m = { name, connected: true, lostAt: 0 }; this.members.set(pid, m); } else m.name = name;
          if (!this.hostPid) this.hostPid = pid;
          let seat = this.seatOf(pid);
          if (seat < 0 && !this.state) {
            seat = this.seats.findIndex((s) => s.kind === 'empty');
            if (seat >= 0) this.seats[seat] = { kind: 'human', pid, name };
          } else if (seat < 0) {
            // Mid-game, a returning player takes back the seat that carries their name.
            seat = this.seats.findIndex((s) => s.kind === 'human' && s.name.toLowerCase() === name.toLowerCase() && !this.isConnected(s.pid));
            if (seat >= 0) this.seats[seat].pid = pid;
          } else if (!this.state) {
            this.seats[seat].name = name;
          }
          break;
        }
        case 'configure':
          hostOnly(); lobbyOnly();
          if (GAMES[a.gameId]) this.gameId = a.gameId;
          if (a.options && typeof a.options === 'object') this.options = a.options;
          if (typeof a.public === 'boolean') this.public = a.public;
          if (typeof a.quick === 'boolean') this.quick = a.quick;
          this.resize();
          break;
        case 'addBot': {
          hostOnly(); lobbyOnly();
          const i = this.seats.findIndex((s) => s.kind === 'empty');
          if (i < 0) throw new Error('The table is full');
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
        case 'start': hostOnly(); lobbyOnly(); this.start(); break;
        case 'again':
          hostOnly();
          if (!this.state || this.state.phase !== 'gameOver') throw new Error('The game is still going');
          this.start();
          break;
        case 'lobby':
          hostOnly();
          clearTimeout(this.timer); this.timer = null;
          this.state = null; this.resize();
          break;
        case 'next':
          if (this.seatOf(pid) < 0 && !isHost) throw new Error('Only players can deal the next hand');
          if (this.state && this.state.phase === 'handOver') this.game.next(this.state);
          break;
        case 'game': {
          const seat = this.seatOf(pid);
          if (!this.state || seat < 0) throw new Error('You are not playing at this table');
          if (!this.game.pending(this.state).includes(seat)) {
            if (this.game.realtime) return; // a grab that arrives a moment late is simply too slow
            throw new Error('It is not your turn');
          }
          this.game.act(this.state, seat, a.action || {});
          break;
        }
        default: throw new Error('Unknown request');
      }
      this.changed();
    }

    botName() {
      const used = this.seats.map((s) => s.name);
      return BOT_NAMES.find((n) => !used.includes(n)) || 'Bot ' + (used.length + 1);
    }

    start() {
      clearTimeout(this.timer); this.timer = null;
      let seats = this.seats;
      if (this.gameId === 'poker') {
        seats = seats.filter((s) => s.kind !== 'empty');
        if (seats.length < 2) throw new Error('Poker needs at least two players: add a computer player or wait for someone to join');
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
      }
      this.state = this.game.create(this.options, this.seats.map((s) => s.name));
    }

    botControls(seat) {
      const s = this.seats[seat];
      return !!s && (s.kind === 'bot' || (s.kind === 'human' && this.isAway(s.pid)));
    }

    // Schedule whatever should happen next without a human: a timed step, or a bot's move.
    tick() {
      if (this.timer || !this.state) return;
      const g = this.game, s = this.state;
      if (s.auto) {
        this.timer = setTimeout(() => { this.timer = null; if (this.state === s && s.auto) g.advance(s); this.changed(); }, s.auto * this.speed);
        return;
      }
      if (s.phase === 'handOver' || s.phase === 'gameOver') return;
      const pend = g.pending(s);
      if (g.realtime) {
        // No turns: each computer player (or covered seat) keeps its own pace.
        for (const i of pend) {
          if (this.hands[i] || !this.botControls(i)) continue;
          this.hands[i] = setTimeout(() => {
            this.hands[i] = null;
            if (this.state !== s || !g.pending(s).includes(i) || !this.botControls(i)) return this.tick();
            try { g.act(s, i, g.bot(s, i)); } catch (e) { console.error('bot move failed', e); return; }
            this.changed();
          }, g.botDelay(s, i) * this.speed);
        }
        return;
      }
      const seat = pend.find((i) => this.botControls(i));
      if (seat == null) return;
      const delay = this.quick ? 40 : (pend.length > 1 ? 350 : 700 + Math.random() * 500) * this.speed;
      this.timer = setTimeout(() => {
        this.timer = null;
        if (this.state === s && g.pending(s).includes(seat) && this.botControls(seat)) {
          try { g.act(s, seat, g.bot(s, seat)); } catch (e) { console.error('bot move failed', e); return; }
        }
        this.changed();
      }, delay);
    }

    changed() { this.tick(); this.onUpdate(this); }

    // One line for the list of open tables.
    summary() {
      const host = this.members.get(this.hostPid);
      let here = 0;
      for (const m of this.members.values()) if (m.connected) here++;
      return {
        code: this.code, gameId: this.gameId, style: this.options.style || null,
        host: host ? host.name : null, here,
        players: this.seats.filter((s) => s.kind === 'human').length,
        seats: this.seats.length, started: !!this.state,
      };
    }

    viewFor(pid) {
      const seat = this.seatOf(pid);
      const host = this.members.get(this.hostPid);
      let watchers = 0;
      for (const [id, m] of this.members) if (m.connected && this.seatOf(id) < 0) watchers++;
      return {
        code: this.code, gameId: this.gameId, public: this.public, quick: this.quick,
        options: this.game.normalise ? this.game.normalise(this.options) : Object.assign({}, this.game.defaults, this.options),
        host: pid === this.hostPid, hostName: host ? host.name : null, you: seat, watchers,
        seats: this.seats.map((s) => ({
          kind: s.kind, name: s.name || null, host: s.kind === 'human' && s.pid === this.hostPid,
          connected: s.kind !== 'human' || this.isConnected(s.pid),
        })),
        started: !!this.state,
        game: this.state ? this.game.view(this.state, seat) : null,
      };
    }
  }

  return { Room, GAMES, cleanName };
});
