// Tells search engines that take IndexNow (Bing, Yandex, Seznam, Naver and others; not Google) that the
// site's pages have changed, so they look again within days rather than whenever they next pass.
// Run it after a deployment that changes what the pages say: node deploy/indexnow.js https://dealersleft.com
// It reads the live sitemap, so it sends exactly the pages the site lists. The key in indexnow.txt is
// meant to be public: the site serves it at /indexnow.txt to prove the request is the site's own.
'use strict';
const fs = require('fs');
const path = require('path');

async function main() {
  const site = (process.argv[2] || 'https://dealersleft.com').replace(/\/+$/, '');
  const key = fs.readFileSync(path.join(__dirname, '..', 'indexnow.txt'), 'utf8').trim();
  if (!/^[0-9a-f]{8,128}$/.test(key)) throw new Error('indexnow.txt does not hold a key');
  const served = await fetch(`${site}/indexnow.txt`).then((r) => (r.ok ? r.text() : ''));
  if (served.trim() !== key) throw new Error(`${site}/indexnow.txt does not serve the key yet: deploy first`);
  const xml = await fetch(`${site}/sitemap.xml`).then((r) => { if (!r.ok) throw new Error(`sitemap.xml: ${r.status}`); return r.text(); });
  const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (!urlList.length) throw new Error('the sitemap lists no pages');
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(site).host, key, keyLocation: `${site}/indexnow.txt`, urlList }),
  });
  // 200: taken; 202: taken, the key still to be checked. Anything else is a refusal.
  if (res.status !== 200 && res.status !== 202) throw new Error(`IndexNow said ${res.status}: ${(await res.text()).slice(0, 200)}`);
  console.log(`IndexNow: ${urlList.length} pages sent (${res.status})`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
