# Deploying to a personal AWS account

A plan, not yet carried out. Nothing here has been run against AWS.

## What needs hosting

One Node process (`server.js`, no dependencies, no build step) that serves the static files and
keeps the open tables in memory. Two properties decide the design:

- **Long-lived connections.** Each player holds a Server-Sent Events stream open for the whole game.
- **State lives in the process.** There is no database. Two copies of the server would not see each
  other's tables. A restart does not end the games in progress: the tables are written to disk
  when the service stops and read back when it starts.

So the right shape is exactly one small always-on machine. Serverless options fit badly: Lambda
would need the state moved into DynamoDB and the transport rewritten for API Gateway WebSockets, and
App Runner cuts requests off at 120 seconds, which would break the event streams every two minutes.

## Recommended stack

| Piece | Choice | Why |
| --- | --- | --- |
| Compute | One Lightsail instance, 1 GB, with both an IPv4 and an IPv6 address (one size up from the smallest; see "A sudden crowd") | Fixed monthly price, static IP and firewall included, no VPC to design |
| OS | Ubuntu LTS | Node and Caddy both install from standard packages |
| App | `node server.js` under systemd, bound to 127.0.0.1 | Restarts on crash and on boot |
| HTTPS | Caddy as a reverse proxy | Gets and renews Let's Encrypt certificates on its own |
| DNS | Route 53 hosted zone (or Lightsail's free DNS zone) | One A record to the static IP |

That is two processes on one box. No load balancer, no container registry, no CloudFront, no
database. Expect roughly the price of the 1 GB Lightsail plan per month plus the domain; check
current Lightsail and Route 53 pricing before committing, as these figures were not verified.

A plain EC2 `t4g.micro` with an Elastic IP is an equivalent alternative if you would rather stay in
EC2; Lightsail is simply fewer decisions.

## Steps

The files for this are in [`deploy/`](../deploy): the systemd unit, the settings file, the Caddy
configuration, and `install.sh`, which does steps 4 to 6 in one go. [`deploy/terraform/`](../deploy/terraform)
does steps 2 to 6 with Terraform instead of by hand: see its README. This is how the live site at
`https://dealersleft.com` was made, on 6 December 2026.

1. **Domain.** Register it (Route 53, or any registrar) and create a hosted zone.
2. **Instance.** Create the Lightsail instance (Ubuntu LTS), attach a static IP, and open ports 80
   and 443 in its firewall: 443 for both TCP and UDP. HTTP/3 runs over UDP, and Caddy offers it
   whether or not the firewall lets it through. Leave 22 closed to the world and use Lightsail's browser SSH, or restrict
   it to your IP.
3. **DNS.** Point `A` records for the domain and `www` at the static IP.
4. **Install.** Push this repository somewhere the instance can clone it, then on the instance:

   ```bash
   git clone <your repo url> dealersleft && sudo dealersleft/deploy/install.sh example.com <your repo url>
   ```

   The script installs Node, Caddy and unattended security upgrades, adds 1 GB of swap, creates a
   `dealersleft` service user, clones the app to `/home/dealersleft/app`, writes
   `/etc/dealersleft.env`, installs the service, a once-a-minute check that restarts the server if
   it has stopped answering, and the Caddy configuration, and starts them. It stops if the distribution's Node is older than 18;
   install a newer one from NodeSource and run it again.

5. **Settings.** `/etc/dealersleft.env` (from `deploy/dealersleft.env.example`):

   | Setting | Meaning |
   | --- | --- |
   | `HOST=127.0.0.1`, `PORT=8377` | listen only to Caddy on the same machine |
   | `PUBLIC_URL=https://example.com` | the site's address, used in link previews |
   | `TRUST_PROXY=1` | take each visitor's address from Caddy, so limits apply per visitor |
   | `TIP_URL=` | the Buy Me a Coffee link (footer, About page, Game Over); hidden everywhere while this is empty |
   | `CODE_LENGTH`, `MAX_ROOMS`, `RATE_LIMIT=off` | optional: table code length (6), tables at once (5000, about 30 KB of memory each in play), limits off |
   | `DATA_DIR` | optional: where finished public games are kept. Leave it unset: the service file provides `/var/lib/dealersleft` |
   | `STATUS_TOKEN` | optional, 16 characters or more: `/api/status` with `Authorization: Bearer` and this gives the tables, connections, memory and uptime; without it, only `{"ok":true}`, which is all the uptime check reads |

   After changing it: `sudo systemctl restart dealersleft`.

6. **HTTPS.** Nothing to do: Caddy gets and renews the certificate once the DNS record resolves.
   `flush_interval -1` in the Caddyfile stops it buffering the event streams, and the Caddyfile
   has no `encode` line on purpose. Caddy's compression holds an event stream back, so a shared
   table is made but never appears in the page; this broke every shared table on the first day
   live. The site's own server already sends its files compressed, so nothing is lost.
   The Caddyfile also sends `Strict-Transport-Security` for a year, so a browser that has been
   once goes straight to HTTPS afterwards. It covers the site's name and `www` only, with no
   `includeSubDomains` and no `preload`: both are hard to take back.
   Caddy comes from its own package source, not Ubuntu's, which stays on the release it
   shipped with; `install.sh` adds the source and lets its updates install automatically.
   Caddy speaks HTTP/1.1, HTTP/2 and HTTP/3 with no configuration; `deploy/check.sh` confirms
   that UDP 443 answers. `header -Server` and `header -Via` stop it naming itself in every answer.
   `install.sh` also sets two kernel options: BBR for congestion control, which keeps its speed
   on a phone's patchy connection, and no slow start after a quiet spell, so a table that has
   been waiting for a move answers at full speed.
   The site's own server sends the rest of the headers (`SECURE` in `server.js`): a
   Content-Security-Policy that allows the page's own files and nothing else, nothing inline, and
   Trusted Types, so the page can write markup as text only through its one named policy (the
   logo); `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy`; a `Permissions-Policy`
   switching off what a card table never uses; and it refuses a post that a browser says came
   from another site.

7. **Updates.** Run `install.sh` again with the same arguments. Tables in play carry on after the
   restart and recorded results are not affected: see the next two sections.

8. **Check it.** After every deployment or change to the Caddyfile, from any machine:

   ```bash
   deploy/check.sh https://example.com
   ```

   It fetches the page, makes a private table and listens to its event stream through the proxy,
   which is the one path the tests in `test/` cannot cover.

## Recorded results and redeploying

Finished games at public tables (two or more people) are written to one file,
`/var/lib/dealersleft/results.jsonl`, one game per line. Private games are never sent to the server
for keeping: each player's browser keeps its own.

The Daily Scatter boards (each player's name and best time for a day, kept three weeks) are in
`daily.jsonl` in the same folder, and the Daily Solitaire's in `daily-solitaire.jsonl`. Both are
looked after the same way.

- **Updating the code or restarting** does not touch the file. It is outside the code folder, and
  each result is written to disk the moment the game ends, so there is nothing unsaved to lose
  when the service stops.
- **A crash mid-write** can at worst leave one damaged line, which is skipped on the next start.
- **Going back to an older version** is safe too: lines a version does not understand are left in
  the file, not deleted.
- **If the folder cannot be written to**, the server says so when it starts ("Results will not be
  saved"), carries on, and keeps results in memory until it is restarted.
- **The newest 2,000 games are kept**; older ones are dropped.
- **What is not protected:** the file lives on the one instance. Destroying or replacing the
  instance loses it. Copy it off now and then
  (`scp ubuntu@<address>:/var/lib/dealersleft/results.jsonl .`, which needs read access: run it as a
  user in the `dealersleft` group or with `sudo cat`), or switch on Lightsail's daily snapshots.
- **Removing a result** (an offensive name that got past the filter, say): stop the service, delete
  that line from the file, start the service.

## Tables in play and restarting

Open tables are kept in `/var/lib/dealersleft/tables.json`, beside the results file.

- **A normal stop** (an update, `systemctl restart`, a reboot) writes every open table as the
  service goes down. The new process reads them back, and each player's page, which has been
  showing "Connection Lost. Reconnecting…", joins again by itself; it keeps trying for about a
  minute. The table gets a notice, "The Server Restarted: The Game Carries On".
- **Nobody loses their seat for it.** After a restart every player gets an extra 30 seconds to
  reconnect before the computer covers for them (or the game starts waiting for them).
- **A crash or a power cut** cannot write on the way down, so the file is also written once a
  minute while anything has changed. At worst a table goes back up to a minute.
- **Tables older than 15 minutes are not restored.** After a long outage the players have gone;
  the file is ignored and they host again.
- **A table that cannot be read back** (a damaged file, or one written by a version whose rules
  have since changed in a way the saved game does not fit) is dropped on its own; the other tables
  and the results are not affected.
- This is tested for every game in `test/restart.js`, including stopping and killing the real
  server mid-game, and was checked in a browser with a Bridge table (5 December 2026).

## What is already in place for a public site

- **Per-address limits.** Creating tables, moves, event streams and page loads each have an
  allowance per visitor address (an IPv6 /64 counts as one). Asking for tables that do not exist is
  limited hardest, and once that allowance is spent every lookup from the address is refused for a
  while, so table codes cannot be guessed by brute force. The allowances are sized for a crowd
  behind one address (an office, a campus, a phone network): 30 new tables at once and one more
  every three seconds, 20 tables open at once (the address's own table deserted longest makes way
  for a new one, and a table whose game is over, a daily run done, does not count, up to 40 in all),
  40 event streams, 4 of them for one player at one table (a fifth closes that player's oldest
  rather than being refused, since the old ones are usually dead connections). A table holds at most
  40 people, and one nobody connects to is dropped after a minute.
- **Files kept by browsers.** The page is asked for on every visit and names each of its files
  by fingerprint (`css/style.css?v=...`). A file asked for by its fingerprint is sent with a
  year's `immutable` lifetime, so a returning visitor downloads nothing and asks about nothing
  but the page; a changed file gets a new name, so nobody is left with a stale one. A file asked
  for plainly, as when the page is opened from disk or by an old copy of the page, is checked
  each time as before.
- **Smaller files, no build step.** The server takes the comments and spare white space out of
  the scripts and the style sheet as it reads them (`minify.js`), then compresses them. Nothing
  is renamed and every line break stays, so a line number in a browser's error is the line in
  the file. A script that would not parse afterwards is sent as written, with a line in the log.
  `MINIFY=off` in `/etc/dealersleft.env` sends everything as written.
- **Table codes.** Six letters, about 148 million combinations; `CODE_LENGTH=8` lengthens them.
- **Names.** Reduced to letters, digits, emoji and a little punctuation, 16 characters at most,
  which leaves no room for markup or a web address; a name built on one of a short list of strong
  words is replaced with "Player". The list is in `engine/room.js` and is deliberately short.
- **Wording.** The lobby says "anyone with the link can join" when the site is not on a home network.
- **Headers.** A content security policy that allows only the site's own files, no framing by other
  sites, no content-type sniffing.
- **Posts.** JSON only (said in `Content-Type`), and refused when the browser says they come from
  another site (`Sec-Fetch-Site`, or `Origin` in older browsers). A fault in the server is logged
  and answered "Something Went Wrong: try again.", never with the error itself.
- **The service, walled in.** `dealersleft.service` takes away everything the server does not use:
  privileges, devices, kernel settings, other processes, sockets other than the network's, system
  calls outside an ordinary service's. The watchdog (`dealersleft-watch.service`, root) gets the
  same minus the privilege and system-call limits. A change to either file reaches the machine
  only by copying it: `sudo cp /home/dealersleft/app/deploy/dealersleft*.service /etc/systemd/system/`,
  `sudo systemctl daemon-reload`, `sudo systemctl restart dealersleft` (`install.sh` does the same).
- **Link previews.** Open Graph tags and `og.png`, drawn from `deploy/og.svg`: rendered at
  1200 x 630 with headless Chrome (`--screenshot`), then reduced to 256 colours (`pngquant` does
  it), which takes it from about 450 KB to about 100 KB with no visible change.
- **No third parties.** No scripts, fonts, images or analytics from anywhere else.
- **The site's numbers.** The server counts visits, page views and games by day itself (`stats.js`):
  counts only, with no address, cookie or mark for a visitor, as About and Privacy says. They are
  shown at `/stats/<key>`, a page nothing links to. The key is made the first time the server
  starts and kept in the data folder beside the numbers; on the server,
  `sudo cat /var/lib/dealersleft/stats-key` prints it (the folder is the service's `StateDirectory`).
  To change the key, delete that file and restart the service.
- **The daily deals' secret.** Each day's deal is shuffled from the date and a secret only the
  server has, so that nobody can work a deal out before Go (`daily-secret.json` in the data folder,
  made the first time the server starts, for the days from two days later on). Keep it with the
  boards when moving the data folder: without it the days since get different deals.

## A sudden crowd

What happens if a link to the site lands on a busy front page. Measured on a development machine
on 6 December 2026, talking to the server directly (no Caddy, no TLS, and a much faster processor
than a small instance has), so the figures show the shape, not what the live site will do.
The scripts that measured it are in `test/load/`; `npm run load` runs them all again.

- **The files are served from memory.** Each is read once, compressed once (Brotli and gzip, as
  small as they go) and the same bytes handed to every visitor. A first visit is about 110 KB on
  the wire in place of 417 KB, and Caddy has nothing left to compress. 46,000 requests a second
  with memory flat at about 90 MB; 500 visitors at once asking for the preview picture, or one
  address asking 300 times and never reading the answers, add nothing (these took the old code to
  674 MB and killed it). The picture and the icon may be kept by browsers and link previewers for
  a day; everything else is asked for each time and answered "not changed". A file edited on disk
  is picked up within a second.
- **Deserted tables go.** Every Daily Scatter run is a table of one. A table whose game has
  finished and whose players have all gone closes after a minute (it used to stand for three
  hours, so about 2,000 closed tabs filled the server and everybody else was refused). 2,200
  abandoned tables were all gone within 100 seconds. A Daily Solitaire run is a table of one
  too, and one walked away from in the middle stands longer: its player is waited for five
  minutes, then the computer plays it out and it closes like the rest (about six and a half
  minutes in all). This has not been load tested.
- **A full server makes room.** At `MAX_ROOMS` the table that has stood deserted longest is closed
  for the new one. A new table is refused only when every table has somebody connected to it. If
  the server cannot make a table for a Daily Scatter or Daily Solitaire run, the run is played on the visitor's own
  device, with a note that it stays off the board: nobody is turned away.
- **Play is cheap.** 2,000 scatters being cleared at once (4,900 grabs a second) took a third of
  one processor core, with new visitors still served in a few milliseconds. The day's board costs
  the same to read however long it is, and a finished run is ranked by counting, not sorting.
- **Idle pages are quiet.** The list of open tables is asked for every 10 seconds, only by pages
  that are showing it and only while they are visible, and is worked out once for everybody.
- **A page that stops reading is cut off.** An event stream more than 1 MB behind is closed; the
  page reconnects and is sent the table afresh.
- **Watching it.** `/api/status` gives tables open, connections held, memory in MB and uptime:
  nothing about anybody. Open it on a phone to see how the server is doing.
- **If the server does stop.** systemd restarts it on a crash and when it passes its memory
  ceiling (65% of the machine's), and `dealersleft-watch.timer` restarts it if it has not
  answered for most of a minute. Tables in play are saved every minute and carry on.

What this does not cover, and is still a single machine's worth of risk:

- **The processor.** Measured on the live instance on 6 December 2026 with
  `test/load/live.js`, from one address and so inside one address's allowance (the figures are in
  `test/load/README.md`). The plan (`micro_3_0`, two cores) may use a tenth of its processor
  for as long as it likes: 200 ms of processor time in every second. Above that it spends a
  burst allowance, which holds about two and a half hours of flat-out work when full and
  refills at that same tenth. A new visitor costs about 20 ms: 1.5 ms for Caddy's TLS handshake
  and about 1 ms for each of the page's 18 files (Caddy 0.7 ms, the server 0.3 ms). So about
  ten new visitors a second can be served for ever, and about a hundred a second while the
  burst allowance lasts. 200 new connections a second were answered in 55 ms each with nothing
  dropped and more than four fifths of the processor idle.
- **io_uring, found by that measurement.** Ubuntu's Node (libuv 1.48) does asynchronous file
  work through io_uring with a polling thread that spins for 10 ms after every call. The server
  looked at each file on disk once a second that way, so any steady traffic cost a quarter of
  a core for nothing: more than the tenth the plan allows for long. The look is now a plain
  blocking call, and `dealersleft.service` sets `UV_USE_IO_URING=0`. On the instance that took
  20 file checks and 20 requests for missing files from 290 ms of processor to 60 ms.
- **The size is settled before the first `terraform apply`.** Changing `bundle_id` afterwards
  replaces the instance, and with it the recorded results (see the Terraform README).
- **One machine.** No second copy, no CDN. Four warnings go out by email (set up on
  6 December 2026; the Terraform README says how each is made):
  - `dealersleft-site-not-answering`: `https://dealersleft.com/api/status` has not answered
    properly for three minutes. A small function run by AWS in London asks once a minute, by
    name and over HTTPS like a visitor, so it catches whatever is wrong: the machine, Caddy, the
    game server, the certificate, the DNS. The reason for each failure is in the log group
    `/aws/lambda/dealersleft-uptime`. Another email when the site is back. Tried on the day by
    pointing the function at a page that is not there: the alarm rang after three and a half
    minutes and cleared within two of putting it right.
  - `dealersleft-instance-failing`: the instance has failed AWS's own status checks, or sent no
    figures at all, for two of the last three five-minute periods. Another email when it is well
    again.
  - `dealersleft-burst-capacity-low`: the processor's burst allowance is under a fifth, for ten
    minutes. This is the early sign of a crowd or of something spinning: when the allowance
    reaches nothing the instance is held to a tenth of its processor.
  - `dealersleft-month`: the month's bill has reached four fifths of 20 US dollars, or is
    forecast to pass it. Nothing is stopped; it is only told.

  All four cost nothing. What none of them sees is London itself cut off from the rest of the
  world: the check runs in the same AWS region as the site. A check from several countries
  needs either Route 53's health checks, whose alarm must live in us-east-1 (which the AWS
  organization this account belongs to forbids), or a service outside AWS.
- **If a CDN is ever put in front**, the visitor's address is no longer the last entry of
  `X-Forwarded-For` as Caddy passes it on, and every visitor would share one allowance: the
  address handling in `server.js` must change first.

## Still to do before opening it to the internet

- **Run it for real.** The install script, the Caddy configuration and the limits have only been
  exercised on a development machine (`npm test` covers the server's side of it).
- **Play money only.** Keep it that way: real-money poker is regulated gambling.
- **Abuse reports.** There is no way to remove a player or a public table short of restarting the
  service. Fine for a small site; worth a host "remove player" button if public tables get busy.
- **Privacy note.** Done: the site has an About and Privacy page (linked from the foot of the game
  list) saying what is and is not kept. Keep it true. The server keeps no accounts and no log of
  visits; Caddy writes an access log only if a `log` directive is added to the Caddyfile, and ours
  has none (its own start-up and error messages still go to the system journal). What the server
  does keep: the names (as typed) and scores of finished public games, shown on the Results page,
  and the open tables while they last. The lobby says so when a table is public. It also holds,
  in memory only and for about a minute, a count of the pages playing each game against the
  computer (a random mark from each page, nothing about the person); the About page says so.

## If it ever outgrows one box

Unlikely for a personal site: a table is a few kilobytes and a move is one small request. If it does,
the next step is a larger instance, not more of them. Running several servers would mean moving table
state into a shared store, which is a different design.
