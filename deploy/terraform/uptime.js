// Asks the site whether it is up, the way a visitor's browser would: by name, over HTTPS, through
// Caddy to the game server. AWS runs this once a minute (main.tf, "A check from outside"). It keeps
// no memory and sends nothing itself: when the site does not answer properly it fails, AWS counts
// the failure, and an alarm on that count sends the email.
'use strict';
const https = require('https');

exports.handler = () => new Promise((resolve, reject) => {
  // agent false: a new connection every time, so the name is looked up and the certificate checked afresh.
  const req = https.get(process.env.SITE_URL, { agent: false, timeout: 8000, headers: { 'User-Agent': 'dealersleft-uptime' } }, (res) => {
    let text = '';
    res.on('data', (c) => { if (text.length < 4096) text += c; });
    res.on('end', () => {
      if (res.statusCode !== 200) return reject(new Error('The site answered ' + res.statusCode));
      let status = null;
      try { status = JSON.parse(text); } catch (e) { /* not JSON: not the game server */ }
      if (!status || status.ok !== true) return reject(new Error('The answer was not the game server\'s'));
      resolve({ ok: true, tables: status.tables, up: status.up });
    });
    res.on('error', reject);
  });
  req.on('timeout', () => req.destroy(new Error('No answer in 8 seconds')));
  req.on('error', reject);
});
