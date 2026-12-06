# Load tests

What the server does when a crowd arrives: how fast it hands out the page, what a flood does to a
game in progress, how much memory a table takes, and whether deserted tables go away.

These are measurements, not pass-or-fail checks, and they are not part of `npm test`. Run them
after changing how files are served, how tables are kept or closed, or the limits in `server.js`,
and compare with the figures below.

```sh
npm run load        # the whole run, about five minutes
```

`run.sh` starts a throwaway copy of the server on port 8499 with an empty data folder of its own,
measures it and stops it. It never touches the server on 8377 or the real `data/` folder, and the
scripts refuse to run against 8377. It needs `curl`, and has been run on macOS only (it reads the
server's memory and processor time with `ps`).

## What each part shows

| Script | What it does | What to look at |
| --- | --- | --- |
| `static.js` | Fetches the page's files as fast as it can, every pass a new visitor, while one table keeps playing. Modes: `full`, `304` (returning visitors), `og` (only the preview picture). | `rps`, `serverRssMB` (should stay flat), and `gameActionDuringMs` beside `gameActionIdleMs` (what the flood costs somebody mid-game). |
| `slowread.js` | One address asks for a file 300 times at once and never reads the answers. | Memory before and after should match; `otherVisitor` should be answered in a few milliseconds. |
| `rooms.js` | 2,000 solo Daily Scatter tables, each with a player holding an event stream, measured idle and then all played at once. | `PER_ROOM` (memory per table), `IDLE` (processor with 2,000 streams open), `PLAY` (`serverCpuPct`, `grabLatencyMs`), `JOURNEY` (a brand-new visitor's whole arrival, in ms, while all that goes on). |
| the status lines after it | The 2,000 players' pages close. | `tables` should fall to 0 within about 100 seconds. |
| `fill.js` | 6,000 tables asked for from 6,000 addresses and never joined. | 5,000 accepted, then a 503: unused tables only make way once they are 10 seconds old. |
| `daily.js` | The Daily Scatter board from 1,000 to 50,000 entries. No server needed. | `top()` and `add()` should cost the same however long the board is. |
| `memory.js` | Memory per table for each kind of game. No server needed; run as `node --expose-gc test/load/memory.js`. | Heap per table. |

`lib.js` holds the shared helpers. `observe.js` is loaded into the test server by `run.sh`: it
logs the event loop's delay, the cost of the once-a-minute save and memory on request, without
changing the server's code.

Each script can be run on its own against a server started the way `run.sh` starts it.

## Figures to compare against

Measured on a development laptop on 6 December 2026, talking to the server directly: no Caddy, no
TLS, and a much faster processor than a small instance has. They show the shape, not what the
live site will do.

| Measure | Figure |
| --- | --- |
| First visit, bytes on the wire | 114 KB with Brotli, 131 KB with gzip, 429 KB uncompressed |
| Page files, 50 fetching at once | 43,000 requests a second; memory 64 MB to 96 MB and then flat; a move in a game 2.3 ms (1.2 ms idle) |
| The same, returning visitors | 33,600 requests a second, nearly all answered "not changed" |
| 300 unread requests from one address | memory 104 MB before, 105 MB after; another visitor answered in 3.4 ms |
| Memory per solo table with its stream | 26 KB (19 KB of it heap) |
| 2,000 tables idle | 3.7% of one processor core |
| 2,000 tables played at once | 4,900 grabs a second on 33% of one core; a grab answered in 0.8 ms (median), 8.5 ms (99th percentile) |
| New visitor's arrival during that | 5.7 ms (median), 16 ms (slowest) |
| Deserted tables | 2,200 held at first, 200 after 60 s, none after 100 s |
| Unjoined tables from 6,000 addresses | 5,000 accepted, then refused with a 503 |
| Board with 50,000 entries | `top()` 0.02 ms, `add()` 0.16 ms, the same as at 1,000 |

What they do not cover is in [DEPLOY.md](../../docs/DEPLOY.md), under "A sudden crowd": the
processor of a small instance, TLS, and anything behind Caddy are still to be measured on the live
site.
