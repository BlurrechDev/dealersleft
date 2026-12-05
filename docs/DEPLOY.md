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

1. **Domain.** Register it (Route 53, or any registrar) and create a hosted zone.
2. **Instance.** Create the Lightsail instance, attach a static IP, and open ports 80 and 443 in its
   firewall. Leave 22 closed to the world and use Lightsail's browser SSH, or restrict it to your IP.
3. **DNS.** Point an `A` record for the domain at the static IP.
4. **Install.**

   ```bash
   sudo apt update && sudo apt install -y nodejs caddy git
   sudo useradd --system --create-home --shell /usr/sbin/nologin cardtable
   sudo -u cardtable git clone <your repo url> /home/cardtable/app
   ```

   Check `node --version` is 18 or newer; if the distribution's package is older, install Node from
   NodeSource instead.

5. **Service.** `/etc/systemd/system/cardtable.service`:

   ```ini
   [Unit]
   Description=Card Table
   After=network.target

   [Service]
   User=cardtable
   WorkingDirectory=/home/cardtable/app
   Environment=HOST=127.0.0.1 PORT=8377
   ExecStart=/usr/bin/node server.js
   Restart=always
   NoNewPrivileges=true
   ProtectSystem=strict
   ProtectHome=read-only

   [Install]
   WantedBy=multi-user.target
   ```

   ```bash
   sudo systemctl enable --now cardtable
   ```

6. **HTTPS.** `/etc/caddy/Caddyfile`:

   ```
   example.com {
       reverse_proxy 127.0.0.1:8377 {
           flush_interval -1
       }
   }
   ```

   `flush_interval -1` stops Caddy buffering the event streams. Then `sudo systemctl reload caddy`.

7. **Updates.** `sudo -u cardtable git -C /home/cardtable/app pull && sudo systemctl restart cardtable`.
   A restart closes open tables, so do it when nobody is playing.

## Before opening it to the internet

The server was written for a home network. These are worth doing first:

- **Wording.** The lobby says "anyone on the same network can open the link"; on a public site that
  should read "anyone with the link". The share link itself already uses the site's own address.
- **Rate limiting.** Creating tables and posting moves are unauthenticated. There is a cap on the
  number of open tables and on request size, but no per-address limit. Add one in the server or in
  front of it before publicising the address.
- **Table codes.** Private tables are protected by a six-letter code (about 148 million
  combinations), which leaves plenty of room for many tables at once. It is still guessable by a
  script with no rate limit, so add the rate limiting above; `CODE_LENGTH=8` lengthens it further.
- **Names.** Player names are free text shown to others at public tables. Decide whether you want
  any filtering.
- **Play money only.** Keep it that way: real-money poker is regulated gambling.
- **Patching.** Turn on unattended security upgrades on the instance.

## If it ever outgrows one box

Unlikely for a personal site: a table is a few kilobytes and a move is one small request. If it does,
the next step is a larger instance, not more of them. Running several servers would mean moving table
state into a shared store, which is a different design.
