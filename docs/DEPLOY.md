# Deploying to a personal AWS account

A plan, not yet carried out. Nothing here has been run against AWS.

## What needs hosting

One Node process (`server.js`, no dependencies, no build step) that serves the static files and
keeps the open tables in memory. Two properties decide the design:

- **Long-lived connections.** Each player holds a Server-Sent Events stream open for the whole game.
- **State lives in the process.** There is no database. Two copies of the server would not see each
  other's tables, and a restart ends the games in progress (players just host again).

So the right shape is exactly one small always-on machine. Serverless options fit badly: Lambda
would need the state moved into DynamoDB and the transport rewritten for API Gateway WebSockets, and
App Runner cuts requests off at 120 seconds, which would break the event streams every two minutes.

## Recommended stack

| Piece | Choice | Why |
| --- | --- | --- |
| Compute | One Lightsail instance, smallest size with IPv4 (512 MB) | Fixed monthly price, static IP and firewall included, no VPC to design |
| OS | Ubuntu LTS | Node and Caddy both install from standard packages |
| App | `node server.js` under systemd, bound to 127.0.0.1 | Restarts on crash and on boot |
| HTTPS | Caddy as a reverse proxy | Gets and renews Let's Encrypt certificates on its own |
| DNS | Route 53 hosted zone (or Lightsail's free DNS zone) | One A record to the static IP |

That is two processes on one box. No load balancer, no container registry, no CloudFront, no
database. Expect roughly the price of the smallest Lightsail plan per month plus the domain; check
current Lightsail and Route 53 pricing before committing, as these figures were not verified.

A plain EC2 `t4g.nano` with an Elastic IP is an equivalent alternative if you would rather stay in
EC2; Lightsail is simply fewer decisions.

## Steps

The files for this are in [`deploy/`](../deploy): the systemd unit, the settings file, the Caddy
configuration, and `install.sh`, which does steps 4 to 6 in one go. None of it has been run against
a real server yet, so read the script before using it.

1. **Domain.** Register it (Route 53, or any registrar) and create a hosted zone.
2. **Instance.** Create the Lightsail instance (Ubuntu LTS), attach a static IP, and open ports 80
   and 443 in its firewall. Leave 22 closed to the world and use Lightsail's browser SSH, or restrict
   it to your IP.
3. **DNS.** Point `A` records for the domain and `www` at the static IP.
4. **Install.** Push this repository somewhere the instance can clone it, then on the instance:

   ```bash
   git clone <your repo url> cardtable && sudo cardtable/deploy/install.sh example.com <your repo url>
   ```

   The script installs Node, Caddy and unattended security upgrades, creates a `cardtable` service
   user, clones the app to `/home/cardtable/app`, writes `/etc/cardtable.env`, installs the service
   and the Caddy configuration, and starts both. It stops if the distribution's Node is older than 18;
   install a newer one from NodeSource and run it again.

5. **Settings.** `/etc/cardtable.env` (from `deploy/cardtable.env.example`):

   | Setting | Meaning |
   | --- | --- |
   | `HOST=127.0.0.1`, `PORT=8377` | listen only to Caddy on the same machine |
   | `PUBLIC_URL=https://example.com` | the site's address, used in link previews |
   | `TRUST_PROXY=1` | take each visitor's address from Caddy, so limits apply per visitor |
   | `TIP_URL=` | the Buy Me a Coffee link; the footer link stays hidden while this is empty |
   | `CODE_LENGTH`, `MAX_ROOMS`, `RATE_LIMIT=off` | optional: table code length (6), tables at once (2000), limits off |

   After changing it: `sudo systemctl restart cardtable`.

6. **HTTPS.** Nothing to do: Caddy gets and renews the certificate once the DNS record resolves.
   `flush_interval -1` in the Caddyfile stops it buffering the event streams.

7. **Updates.** Run `install.sh` again with the same arguments. A restart closes open tables, so do
   it when nobody is playing.

## What is already in place for a public site

- **Per-address limits.** Creating tables, moves, event streams and page loads each have an
  allowance per visitor address (an IPv6 /64 counts as one). Asking for tables that do not exist is
  limited hardest, and once that allowance is spent every lookup from the address is refused for a
  while, so table codes cannot be guessed by brute force. A table holds at most 40 people, and one
  nobody connects to is dropped after ten minutes.
- **Table codes.** Six letters, about 148 million combinations; `CODE_LENGTH=8` lengthens them.
- **Names.** Reduced to letters, digits, emoji and a little punctuation, 16 characters at most,
  which leaves no room for markup or a web address; a name built on one of a short list of strong
  words is replaced with "Player". The list is in `engine/room.js` and is deliberately short.
- **Wording.** The lobby says "anyone with the link can join" when the site is not on a home network.
- **Headers.** A content security policy that allows only the site's own files, no framing by other
  sites, no content-type sniffing.
- **Link previews.** Open Graph tags and `og.png` (drawn from `deploy/og.svg`).
- **No third parties.** No scripts, fonts, images or analytics from anywhere else.

## Still to do before opening it to the internet

- **Run it for real.** The install script, the Caddy configuration and the limits have only been
  exercised on a development machine (`npm test` covers the server's side of it).
- **Play money only.** Keep it that way: real-money poker is regulated gambling.
- **Abuse reports.** There is no way to remove a player or a public table short of restarting the
  service. Fine for a small site; worth a host "remove player" button if public tables get busy.
- **Privacy note.** The server keeps no accounts and writes no logs of its own, but Caddy logs
  requests by default. Say so on the site, or turn the access log off.

## If it ever outgrows one box

Unlikely for a personal site: a table is a few kilobytes and a move is one small request. If it does,
the next step is a larger instance, not more of them. Running several servers would mean moving table
state into a shared store, which is a different design.
