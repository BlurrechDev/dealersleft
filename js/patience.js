// Drawing Pyramid and TriPeaks (engine/pyramid.js, engine/tripeaks.js). Kept out of js/ui.js, whose
// helpers it borrows (window.CTUI.kit), and added to its tables (window.CTUI.games). What they share
// with Solitaire's table: the race bars, the clock, Undo, the No More Moves notice and the results,
// the day's deal and its board.
(function () {
  'use strict';
  const CT = window.CT, UI = window.CTUI, K = UI.kit;
  const { h, button, plural, cardEl, sizes, fmt } = UI;
  const { pressable, endControls, standings, cardName, cardText, sinceEl, upText, fanfare, dailyBest, dailyBrag, dayText, ordinal, patienceKeys, keyTip, hintNames, patienceSaid } = K;

  // Each game's words: its name, the day's deal's, what a cleared card is, and the board's id.
  const WORDS = {
    pyramid: { name: 'Pyramid', daily: 'Daily Pyramid', clear: 'Clear the Pyramid' },
    tripeaks: { name: 'TriPeaks', daily: 'Daily TriPeaks', clear: 'Clear the Peaks' },
  };

  // A score, below nothing with a true minus sign: −5 Points.
  const points = (n) => `${n < 0 ? '\u2212' + fmt(-n) : fmt(n)} Point${Math.abs(n) === 1 ? '' : 's'}`;

  // What the two tables share around their own layout: the race, the result, the controls.
  function frame(T, layout, extra) {
    const { g, ctx, seated, me, n } = T, ui = ctx.ui, W = WORDS[g.game], total = g.total || 28;
    const racing = n > 1, mine = seated && g.lay;
    const over = g.phase === 'gameOver';
    const out = { felt: [], plates: {}, info: [g.day ? W.daily : null].concat(extra.info || []), prompt: '', controls: null, hand: null, panel: null };
    if (extra.low) out.low = true; // (the buttons in the bar on a phone on its side, as Solitaire's: see renderTable in js/ui.js)
    for (let i = 0; i < n; i++) out.plates[i] = { sub: `${g.race[i].home} of ${total} Cleared`, badges: [], cls: '', hidden: true };
    const best = Math.max(...g.race.map((r) => r.home));
    const raceEl = () => h('div', { class: 'srace' + (n > 3 ? ' many' : ''), role: 'list', 'aria-label': 'The Race' }, g.race.map((r, i) => {
      const won = over && (g.winners || []).includes(i);
      return h('div', { class: 'sr' + (seated && i === me ? ' me' : '') + (r.out === 'gaveUp' ? ' quit' : '') + (best > 0 && r.home === best ? ' lead' : '') + (won ? ' won' : ''), role: 'listitem',
        'aria-label': `${T.name(i)}: ${r.home} of ${total} Cards Cleared${r.out === 'gaveUp' ? ', Gave Up' : r.out === 'won' ? ', Cleared' : ''}` },
        h('div', { class: 'srt' }, h('b', null, T.name(i)), h('span', null, String(r.home))),
        r.out ? h('div', { class: 'srs' }, r.out === 'won' ? 'Cleared' : 'Gave Up') : h('div', { class: 'srb' }, h('i', { style: { width: ((r.home / total) * 100).toFixed(1) + '%' } })));
    }));
    const names = (seats) => { const x = seats.map(T.name); return x.length > 1 ? x.slice(0, -1).join(', ') + ' and ' + x[x.length - 1] : x[0]; };
    const raceResult = () => {
      const w = g.winners || [], done = g.race.findIndex((r) => r.out === 'won');
      const rows = g.race.map((r, i) => ({ i, label: T.name(i), value: r.home, win: w.includes(i), extra: r.out === 'won' ? `Cleared in ${upText(r.ms)}` : r.out === 'gaveUp' ? 'Gave Up' : null }))
        .sort((a, b) => (b.win - a.win) || (b.value - a.value));
      const head = !w.length ? 'Nobody Won the Race' : `${names(w)} Won the Race`;
      const line = done >= 0 ? `All ${total} Cleared in ${plural(g.race[done].moves, 'Move')} and ${upText(g.race[done].ms)}`
        : w.length > 1 ? `Level on ${g.race[w[0]].home} of ${total} Cleared` : !w.length ? 'Nobody Cleared a Card'
          : `${g.race[w[0]].home} of ${total} Cleared, ${g.race.some((r, i) => i !== w[0] && r.home === g.race[w[0]].home) ? 'and There First' : 'More Than Anyone Else'}`;
      const tell = seated && w.includes(me) && w.length === 1 ? (done === me ? `I won a ${W.name} race, every card cleared in ${upText(g.race[me].ms)}.` : `I won a ${W.name} race with ${g.race[me].home} of ${total} cards cleared.`) : null;
      return { panel: h('div', { class: 'panel' }, h('h2', null, head), h('p', null, line), standings(T, rows, 'Cards')), tell, head };
    };
    if (!mine) {
      // Watching a race: the bars and nothing else.
      out.felt.push(h('div', { class: 'sol watching' }, raceEl()));
      if (over) { const r = raceResult(); out.prompt = r.head; out.panel = r.panel; out.controls = endControls(T, null, null); }
      else out.prompt = ['The Race Is On', g.t0 ? [' · ', sinceEl(g.t0)] : null];
      return out;
    }

    const board = h('div', { class: 'sol pat pat-' + g.game + (racing ? ' racing' : '') + (g.out && !over ? ' stopped' : ''), 'data-keys': '', style: layout.style },
      racing ? raceEl() : null, layout.el);
    hintNames(board);
    out.felt.push(board);
    // The keys (see patienceKeys in js/ui.js): Z or Backspace, Undo; Space or D, the stock; H, a hint.
    const playing = !over && !g.out && g.phase === 'play', hintOn = playing && !racing && !g.day && !g.stuck;
    // (Counted for this deal on the button, as Solitaire's, FreeCell's and Spider's are.)
    const hints = ui.patHints && ui.patHints.deal === g.deal ? ui.patHints.n : 0;
    const hintNow = () => { ui.patQuit = false; ui.patHint = { at: `${g.deal}/${g.moves}/${g.home}`, move: extra.hint() }; ui.patHints = { deal: g.deal, n: hints + 1 }; ctx.rerender(); };
    patienceKeys(board, !playing || !extra.send ? {} : {
      undo: g.stuck ? (g.canUndoMove ? () => extra.send({ type: 'undo', back: 'move' }) : null) : g.canUndo ? () => extra.send({ type: 'undo' }) : null,
      draw: g.canDraw && !g.stuck ? () => extra.send({ type: 'draw' }) : null,
      hint: hintOn ? hintNow : null,
    });
    out.mine = `${g.home} of ${total} Cleared`;
    const sc = g.score || null;
    // Cleared by this player's own hand: a flourish, once.
    const won = over && (racing ? g.race[me].out === 'won' : !!g.won), winKey = `patwin${g.deal}`;
    if (won && T.isNew(winKey) && ui.patWon !== g.deal) { ui.patWon = g.deal; fanfare([]); }
    if (over && racing) {
      const r = raceResult();
      out.prompt = r.head; out.panel = r.panel;
      out.controls = endControls(T, null, r.tell);
    } else if (over && g.day) {
      // The day's deal. Cleared at the server, it goes on the day's board: where that leaves this player.
      const v = T.v, res = v.result, counted = v.hosted && res && res.daily, refused = counted && !res.board;
      const key = 'daily' + g.game; // this device's best times on each day's deal
      if (g.won && ui.patBestFor !== g.deal) { ui.patBestFor = g.deal; ui.patBest = dailyBest(g.day, refused ? 0 : g.ms, key, g.past); }
      const old = g.won ? ui.patBest : 0;
      const listedOf = () => { const d = ctx.daily && ctx.daily(g.game, g.day); return d && d.day === g.day && d.count ? d : null; };
      let board = null;
      if (g.won && counted) {
        const b = res.board, listed = listedOf();
        board = [h('p', { class: 'gold' }, b ? `${ordinal(b.rank)} of ${b.count} on Today’s Board${b.improved ? '' : ` With ${UI.dayTime(b.best)}`}` : res.off || 'Too Fast to Count for the Board'),
          listed ? UI.boardEl(listed, ctx.dailyMine(g.game), 8, g.game) : null];
      } else if (g.won && g.past) {
        const listed = listedOf();
        board = [h('p', { class: 'dimtx' }, 'A Previous Day Played Again: It Stays Off the Board'), listed ? [h('h3', { class: 'bhead' }, 'That Day’s Fastest'), UI.boardEl(listed, null, 8, g.game)] : null];
      } else if (g.won && v.hosted) board = h('p', { class: 'dimtx' }, 'The Computer Played Part of This One: It Stays Off the Board');
      else if (g.won) board = h('p', { class: 'dimtx' }, 'Played on This Device Only: No Board to Join Here');
      out.prompt = g.won ? 'Cleared' : 'Game Over';
      out.panel = h('div', { class: 'panel' }, h('h2', null, `${W.daily}, ${dayText(g.day)}`),
        h('p', null, g.won
          ? [`All ${total} Cleared in ${UI.dayTime(g.ms)} and ${plural(g.moves, 'Move')}`, h('br'),
            h('span', { class: 'gold' }, refused ? '' : g.past ? (!old ? 'Your First Time on This Deal' : g.ms < old ? `Your Best on This One! Was ${UI.dayTime(old)}` : `Your Best on This One Is ${UI.dayTime(old)}`)
              : !old ? 'Your First Time on Today’s Deal' : g.ms < old ? `Your Best Today! Was ${UI.dayTime(old)}` : `Your Best Today Is ${UI.dayTime(old)}`)]
          : [`${g.home} of ${total} Cleared`, h('br'), h('span', { class: 'gold' }, 'It Can Be Cleared: Have Another Go')]),
        board);
      out.controls = endControls(T, null, g.won ? `${W.daily}, ${dayText(g.day)}: I cleared it in ${UI.dayTime(g.ms)} and ${g.moves} moves${dailyBrag(res, g, key, UI.dayTime)}. ${g.past ? 'Anyone can play that day’s deal again.' : 'It is the same deal for everyone today.'} Beat that.` : null);
      if (out.controls) out.controls = out.controls.filter((b) => !(b && b.textContent === 'Change Players or Rules'));
    } else if (over) {
      out.prompt = g.won ? 'Cleared' : 'Game Over';
      out.panel = h('div', { class: 'panel' }, h('h2', null, g.won ? 'Cleared' : 'Game Over'),
        h('p', null, g.won ? `All ${total} Cleared in ${plural(g.moves, 'Move')} and ${upText(g.ms)}` : `${g.home} of ${total} Cleared`),
        sc ? h('p', { class: 'gold' }, `Score: ${points(sc.total)}`) : null);
      out.controls = endControls(T, null, g.won ? `I cleared ${W.name} in ${g.moves} moves and ${upText(g.ms)}${sc ? `, ${fmt(sc.total)} points` : ''}.` : null);
    } else {
      const send = extra.send;
      out.prompt = [g.out ? 'You Gave Up: The Race Goes On' : plural(g.moves, 'Move'), g.t0 ? [' · ', sinceEl(g.t0)] : null, extra.say ? [' · ', extra.say] : null];
      const live = !g.out;
      if (live && g.stuck) {
        out.prompt = 'No More Moves';
        out.panel = h('div', { class: 'panel low' }, h('h2', null, 'No More Moves'),
          h('p', null, `${g.home} of ${total} Cleared`, h('br'), h('span', { class: 'gold' }, extra.stuckLine)),
          h('p', { class: 'dimtx' }, g.canUndoMove ? 'Take back your last move to try another way, or give up.' : (g.opts && g.opts.daily ? 'There is no move to take back: give up and start the same deal again.' : 'There is no move to take back: give up and deal again.')));
        out.controls = [
          g.canUndoMove ? keyTip(button('Undo Last Move', () => send({ type: 'undo', back: 'move' })), 'Undo Last Move (Z)') : null,
          button('Give Up', () => send({ type: 'giveUp' }), 'primary'),
        ];
      } else if (live) {
        // A hint is the computer's move, for a game played alone (never the day's deal, nor a race).
        out.controls = [
          keyTip(button('Undo', () => send({ type: 'undo' }), '', !g.canUndo), 'Undo Last Move (Z)'),
          hintOn ? keyTip(button(hints ? `Hint (${hints})` : 'Hint', hintNow, 'hintb'), 'The Computer’s Next Move (H)') : null,
          button(ui.patQuit ? 'Really Give Up?' : 'Give Up', () => { if (ui.patQuit) return send({ type: 'giveUp' }); ui.patQuit = true; ctx.say('Really Give Up? Press Again to Give Up'); ctx.rerender(); }, ui.patQuit ? 'danger' : ''),
        ];
      }
    }
    return out;
  }

  // The hint shown, while the position it was asked for stands.
  const hintFor = (T) => { const x = T.ctx.ui.patHint, g = T.g; return x && x.at === `${g.deal}/${g.moves}/${g.home}` ? x.move || { type: 'none' } : null; };

  // How big the cards can be: `across` cards (and gaps) in the width, `tall` card heights (and
  // `gaps` gaps) in the height under the bar and above the dock. low: on a phone on its side the
  // buttons are in the bar and the dock is one line (Pyramid: see renderTable in js/ui.js), and the
  // height is what that leaves.
  function cardSize(T, across, tall, gaps, low) {
    const W = Math.min(sizes.w, 900), pad = sizes.narrow ? 4 : low ? 6 : 12;
    const gap = sizes.narrow ? 2 : Math.max(3, Math.min(8, Math.round(W * 0.008)));
    const room = sizes.h - (low ? K.lowChrome() + (sizes.foot || 0) : 44 + 104) - 2 * pad - (T.n > 1 ? 48 : 0) - gaps * gap - 8;
    const cw = Math.floor(Math.max(28, Math.min(104, (W - 2 * pad - (across - 1) * gap) / across, room / tall / 1.4)));
    return { cw, ch: Math.round(cw * 1.4), gap, pad, room };
  }

  // ---------- Pyramid ----------

  function pyramidUI(T) {
    const { g, ctx, seated } = T, ui = ctx.ui, E = CT.pyramid;
    const live = seated && g.lay && g.phase === 'play' && !g.out;
    const send = (a) => { ui.pyr = null; ui.patQuit = false; ui.patHint = null; ui.patDid = a.type; ctx.act(a); };
    if (!g.lay) return frame(T, {}, { send });
    // What the last move did, for a screen reader (patienceSaid in js/ui.js): the cards taken, the card turned.
    patienceSaid(T, [{ cards: g.lay }, { cards: g.turned ? [g.turned] : [], fresh: 'Turned' }, { cards: g.waste }],
      (cards, did) => (did === 'move' ? `${cards.map(cardName).join(' and ')} Taken` : null));
    // A phone on its side: the cards are sized from the height, and each row covers three fifths
    // of the one above, which leaves every rank on show (the suits do not matter here), so that
    // all seven rows stand in the felt. They were drawn for 300 pixels of height where there were
    // 231, and the last row, the only one that can be played at the start, was out of sight.
    const low = !!sizes.low, lap = low ? 0.4 : 0.52;
    const { cw, ch, gap, pad, room } = cardSize(T, 7, low ? 1 + 6 * lap : 4.1, 1, low);
    // Each row half covers the one above; more of each card shows where the height allows (a phone).
    const step = Math.round(Math.max(ch * lap, Math.min(ch * 0.62, (room - ch) / 6))), unit = cw + gap;
    // What may be taken, and with what.
    const open = [];
    g.lay.forEach((c, i) => { if (c && c !== CT.cards.DOWN && E.OVER[i].every((j) => g.lay[j] == null)) open.push([String(i), c]); }); // (face down while counting down)
    if (g.turned) open.push(['t', g.turned]);
    if (g.waste.length) open.push(['w', g.waste[g.waste.length - 1]]);
    const cardOf = (w) => (open.find((x) => x[0] === w) || [])[1] || null;
    const partners = (w) => { const c = cardOf(w); return c ? open.filter(([x, d]) => x !== w && E.makes13(c, d)).map((x) => x[0]) : []; };
    let sel = live && ui.pyr && ui.pyr.deal === g.deal && cardOf(ui.pyr.w) ? ui.pyr.w : null;
    const ok = sel ? partners(sel) : [];
    if (sel && !ok.length) sel = ui.pyr = null;
    const hint = live ? hintFor(T) : null, hinted = hint && hint.type === 'move' ? hint.cards : [];
    // A tap: a King goes; a card with one partner on show goes with it; with more, they light up
    // and the next tap chooses; with none, nothing happens (the card shakes).
    const tap = (w) => {
      const c = cardOf(w);
      if (!c) return;
      ui.patQuit = false; // a tap of any kind puts Give Up back as it was
      if (sel && sel !== w && ok.includes(w)) return send({ type: 'move', cards: [sel, w] });
      if (c[0] === 'K') return send({ type: 'move', cards: [w] });
      const p = partners(w);
      if (p.length === 1) return send({ type: 'move', cards: [w, p[0]] });
      ui.pyr = p.length && sel !== w ? { deal: g.deal, w } : null;
      if (!p.length) { ui.pyrNo = { w, at: Date.now() }; ctx.say('No Move'); }
      ctx.rerender();
    };
    const shake = (w) => (ui.pyrNo && ui.pyrNo.w === w && Date.now() - ui.pyrNo.at < 400 ? 'nope ' : '');
    const mark = (w) => (sel === w ? 'sel ' : '') + (ok.includes(w) ? 'ok ' : '') + (hinted.includes(w) ? 'chint ' : '') + shake(w);
    const where = (w) => (w === 't' ? 'Turned From the Stock' : w === 'w' ? 'Top of the Waste' : `Row ${E.ROW[Number(w)] + 1}`);
    const take = (el, w, c) => {
      if (!live) return el;
      el.addEventListener('click', () => tap(w));
      return pressable(el, `${cardName(c)}, ${where(w)}`, () => tap(w), { pressed: sel === w });
    };

    const pyr = h('div', { class: 'pyr', style: { width: (7 * unit - gap) + 'px', height: (ch + 6 * step) + 'px' } });
    g.lay.forEach((c, i) => {
      if (!c) return;
      const w = String(i), isOpen = !!cardOf(w);
      const ce = cardEl(c, (isOpen ? 'free ' : 'held ') + mark(w));
      ce.style.left = ((E.COL[i] + (6 - E.ROW[i]) / 2) * unit) + 'px';
      ce.style.top = (E.ROW[i] * step) + 'px';
      pyr.append(isOpen ? take(ce, w, c) : ce);
    });
    // The stock and the card turned from it in the top left corner, the waste in the top right:
    // the pyramid leaves those corners empty.
    const stockTitle = g.stock ? plural(g.stock, 'Card') + ' in the Stock' : g.canDraw ? 'Turn the Waste Over' : 'The Stock Is Used Up';
    const stock = h('div', { class: 'spot stock' + (live && g.canDraw ? ' live' : '') + (hint && hint.type === 'draw' ? ' chint' : ''), title: stockTitle + (live && g.canDraw ? K.keyWords(' (Space or D)') : ''), style: { left: '0px', top: '0px' } },
      g.stock ? [cardEl(null), h('span', { class: 'scount' }, String(g.stock))] : h('div', { class: 'card slot again' }, g.canDraw ? '↻' : ''));
    if (live && g.canDraw) { stock.addEventListener('click', () => send({ type: 'draw' })); pressable(stock, g.stock ? `Stock, ${plural(g.stock, 'Card')}: Turn One` : 'Turn the Waste Over', () => send({ type: 'draw' })); }
    const turned = h('div', { class: 'spot turned', style: { left: unit + 'px', top: '0px' } },
      g.turned ? take(cardEl(g.turned, mark('t') + (T.isNew(`pyt${g.deal}${g.turned}`) ? 'enter ' : '')), 't', g.turned) : h('div', { class: 'card slot' }));
    const wtop = g.waste[g.waste.length - 1];
    const waste = h('div', { class: 'spot waste', style: { left: (6 * unit) + 'px', top: '0px' } },
      g.waste.length > 1 ? cardEl(g.waste[g.waste.length - 2], 'under') : null,
      wtop ? take(cardEl(wtop, mark('w')), 'w', wtop) : h('div', { class: 'card slot' }));
    pyr.append(stock, turned, waste);
    const passes = h('div', { class: 'ppass', style: { left: '0px', top: (ch + 4) + 'px', width: (2 * unit - gap) + 'px', textAlign: low ? 'left' : '' } }, `Pass ${g.passes} of ${g.passLimit}`); // (in the low layout from the stock’s left edge: centred, its last letter lay on the fourth row)
    pyr.append(passes);

    // What a hint said, in words: the King or the pair to take, by name (both ringed on the layout).
    const named = hint && hint.type === 'move' ? hint.cards.map(cardOf).filter(Boolean) : [];
    const say = hint && hint.type === 'none' ? 'Nothing to Take: Give Up' : hint && hint.type === 'draw' ? (g.stock ? 'Hint: Turn a Card From the Stock' : 'Hint: Turn the Waste Over')
      : named.length === 1 ? ['Hint: Take the ', cardText(named[0])] : named.length === 2 ? ['Hint: Take the ', cardText(named[0]), ' and the ', cardText(named[1])] : null;
    return frame(T, { el: pyr, style: { '--sw': cw + 'px', '--sg': gap + 'px', padding: pad + 'px' } }, {
      send, info: [g.stock || g.canDraw ? `Stock: ${g.stock}` : null], say, low: true,
      stuckLine: 'Nothing on Show or in the Stock Makes 13',
      hint: () => E.choose(g, g.opts, Math.random) || (g.canDraw ? { type: 'draw' } : null),
    });
  }

  // ---------- TriPeaks ----------

  function tripeaksUI(T) {
    const { g, ctx, seated } = T, ui = ctx.ui, E = CT.tripeaks, DOWN = CT.patience.DOWN;
    const live = seated && g.lay && g.phase === 'play' && !g.out;
    const send = (a) => { ui.patQuit = false; ui.patHint = null; ui.patDid = a.type; ctx.act(a); };
    if (!g.lay) return frame(T, {}, { send });
    // What the last move did, for a screen reader: the card played to the waste and any it uncovered, or the card turned from the stock.
    patienceSaid(T, [{ cards: g.lay, to: 'Back to the Peaks', fresh: 'Turned' }, { cards: g.waste.slice(-1), to: 'to the Waste', fresh: ui.patDid === 'draw' ? 'Turned' : null }]);
    // (A phone on its side: the buttons in the bar, as Pyramid’s, and the cards sized from the height that
    // leaves: under the buttons the cards were 28 across on a screen 320 tall, and the stock stood 2 pixels into the dock.)
    const { cw, ch, gap, pad, room } = cardSize(T, 10, 2.6 + 1.5, 2, !!sizes.low);
    const step = Math.round(Math.max(ch * 0.5, Math.min(ch * 0.62, (room - 2.6 * ch) / 3))), unit = cw + gap;
    const wtop = g.waste[g.waste.length - 1];
    const fits = (c) => !!wtop && E.fits(c, wtop, g.opts.wrap);
    const hint = live ? hintFor(T) : null;
    const peaks = h('div', { class: 'peaks', style: { width: (10 * unit - gap) + 'px', height: (ch + 3 * step) + 'px' } });
    const tap = (i) => send({ type: 'move', at: i });
    g.lay.forEach((c, i) => {
      if (!c) return;
      const up = c !== DOWN, isFree = up && E.OVER[i].every((j) => g.lay[j] == null);
      const can = live && isFree && fits(c);
      const ce = cardEl(up ? c : null, (can ? 'free ' : '') + (hint && hint.type === 'move' && hint.at === i ? 'chint ' : '') + (up && T.isNew(`tpu${g.deal}${i}`) && E.ROW[i] < 3 ? 'turnup ' : ''));
      ce.style.left = (E.X[i] * unit) + 'px';
      ce.style.top = (E.ROW[i] * step) + 'px';
      if (live && isFree) {
        ce.addEventListener('click', () => { if (can) return tap(i); nope(ce); ctx.say('No Move'); if (ui.patQuit) { ui.patQuit = false; ctx.rerender(); } });
        pressable(ce, `${cardName(c)}${can ? '' : ', Does Not Go on the Waste'}`, can ? () => tap(i) : null);
      }
      peaks.append(ce);
    });
    // A card that does not go: a shake, and nothing else.
    const nope = (el) => { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); };

    // The stock and the waste below the peaks, larger, where a thumb reaches.
    const big = Math.round(Math.min(cw * 1.5, Math.max(cw, 76)));
    const stock = h('div', { class: 'spot stock' + (live && g.canDraw ? ' live' : '') + (hint && hint.type === 'draw' ? ' chint' : ''), title: (g.stock ? plural(g.stock, 'Card') + ' in the Stock' : 'The Stock Is Used Up') + (live && g.canDraw ? K.keyWords(' (Space or D)') : '') },
      g.stock ? [cardEl(null), h('span', { class: 'scount' }, String(g.stock))] : h('div', { class: 'card slot' }));
    if (live && g.canDraw) { stock.addEventListener('click', () => send({ type: 'draw' })); pressable(stock, `Stock, ${plural(g.stock, 'Card')}: Turn One`, () => send({ type: 'draw' })); }
    const shown = g.waste.slice(-3);
    const waste = h('div', { class: 'spot waste' }, shown.map((c, k) => cardEl(c, k === shown.length - 1 ? (T.isNew(`tpw${g.deal}${g.wasteCount}`) ? 'enter' : '') : 'under')));
    if (wtop && wtop !== DOWN) pressable(waste, `Waste: ${cardName(wtop)}`, null);
    const sc = g.score;
    const run = g.streak > 1 ? h('div', { class: 'tstreak' + (g.streak >= 5 ? ' hot' : '') }, `Run of ${g.streak}`) : null;
    const base = h('div', { class: 'tbase', style: { '--bw': big + 'px' } }, stock, waste, h('div', { class: 'tside' }, run, sc ? h('div', { class: 'tpts' }, points(sc.total)) : null));
    const el = h('div', { class: 'tri' }, peaks, base);

    // What a hint said, in words: the card to play onto the waste, by name (ringed on the layout too).
    const lit = hint && hint.type === 'move' ? g.lay[hint.at] : null;
    const say = hint && hint.type === 'none' ? 'Nothing to Play: Give Up' : hint && hint.type === 'draw' ? 'Hint: Turn a Card From the Stock'
      : lit && lit !== DOWN && wtop ? ['Hint: ', cardText(lit), ' Onto ', cardText(wtop)] : null;
    return frame(T, { el, style: { '--sw': cw + 'px', '--sg': gap + 'px', padding: pad + 'px' } }, {
      send, info: [`Stock: ${g.stock}`, g.opts.wrap ? null : 'Ace Low Only'], say, low: true,
      stuckLine: 'No Card on Show Goes on the Waste or on Any Card Left in the Stock',
      hint: () => E.choose(g, g.opts, Math.random) || (g.canDraw ? { type: 'draw' } : null),
    });
  }

  UI.games.pyramid = pyramidUI;
  UI.games.tripeaks = tripeaksUI;
})();
