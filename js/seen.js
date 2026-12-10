// The site's numbers, on the pages that load no app (About and Privacy opened by its own address, a
// page of games for a number of players): says once that the page was opened, as the app does for
// its own pages (see count in js/app.js, and stats.js on the server). The kind of page, its address
// on this site, the name of the site that linked here and whether the screen is a phone's: nothing
// about who is looking, and nothing kept on this device.
(function () {
  'use strict';
  try {
    if (!location.protocol.startsWith('http')) return;
    const body = { page: location.pathname.replace(/\/$/, '') === '/about' ? 'about' : 'hub' };
    let from = '';
    try { from = document.referrer ? new URL(document.referrer).host : ''; } catch (e) { /* no site said */ }
    // (Reached from another page of this site, it is a page looked at, not the site opened again.)
    if (from !== location.host) body.first = { land: location.pathname, ref: from || null, narrow: Math.min(window.innerWidth, window.innerHeight) < 600 };
    fetch('/api/seen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(function () {});
  } catch (e) { /* the page is there to be read: counting it must never get in the way */ }
}());
