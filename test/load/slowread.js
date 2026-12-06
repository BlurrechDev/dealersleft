// slowread.js <n> <path>: one address asks for a file n times at once and never reads the answers.
// The server's memory should not grow, and another visitor should still be answered at once.
const net = require('net'); const L = require('./lib.js');
const N = Number(process.argv[2]) || 300, PATH = process.argv[3] || '/og.png';
(async () => {
  const pid = L.serverPid(); const before = L.ps(pid); const socks = [];
  for (let i = 0; i < N; i++) {
    const s = net.connect({ host: '127.0.0.1', port: L.PORT }); s.pause();
    s.on('error', () => {}); s.on('connect', () => s.write(`GET ${PATH} HTTP/1.1\r\nHost: x\r\nX-Forwarded-For: 10.249.0.9\r\n\r\n`));
    socks.push(s);
  }
  await L.sleep(3000); const during = L.ps(pid);
  // then ask for an ordinary page from another address to see whether the server still answers
  const r = await L.req('GET', '/', null, { 'X-Forwarded-For': '10.249.0.10' });
  await L.sleep(7000); const later = L.ps(pid);
  for (const s of socks) s.destroy();
  await L.sleep(1500); const after = L.ps(pid);
  console.log(JSON.stringify({ n: N, path: PATH, rssBefore: before.rssMB, rssAt3s: during.rssMB, rssAt10s: later.rssMB, rssAfterClose: after.rssMB, otherVisitor: { status: r.status, ms: +r.ms.toFixed(1) } }));
  process.exit(0);
})();
