# Dealers Left

Poker, Hearts, Bridge and 52 Pickup in the browser. Play against the computer, or host a table and
share a link with people on the same network. Plain HTML, CSS and JavaScript; the server is one Node file
with no dependencies.

## Playing

The front page is the list of games. Choosing one opens that game's page, with two separate ways
on: join a table (the open ones are listed, private ones take a code), or **Start a New Game**, which
opens the rules on a page of their own. A name is only asked for when you host or join a shared table.

**On your own, against the computer:** open `index.html` in a browser. Nothing else is needed.

**With other people:**

```bash
node server.js
```

Open the address it prints. Choose a game, press **Host a Table for Friends**, and share the link
(or the six-letter code) shown in the lobby. Anyone on the same Wi-Fi or LAN can join from a phone,
tablet or computer. Set `PORT` to change the port (default 8377); the other settings, which matter
on a public site, are listed at the top of `server.js` and in [docs/DEPLOY.md](docs/DEPLOY.md).

In the lobby the host:

- picks the game and every rule (the same options as solo play),
- sets the table **Private** (link or code only) or **Public** (listed under Open Tables for
  everyone using that server),
- adds computer players, or starts and lets the computer fill the empty seats,
- can start a four-seat game with three people where the game allows it (Hearts, Singapore Bridge),
- decides what happens if a player leaves or goes quiet: **Computer Replacement** on or off, a
  **Turn Time Limit** (off, 30 seconds, 1 minute, 2 minutes), and whether running out of time means
  **Play for Them** or **Treat as Left**.

If someone leaves or drops out mid-game, everyone is told and the seat is labelled: with replacement
on the computer plays for them until they return; with it off the game waits, and the host can hand
the seat to the computer. Opening the table again in the same browser takes the seat back. A player
who lets the clock run out three times running is treated as having left until they press
**I'm Back**. A table everyone has left is closed.

**Results.** The Results page lists finished games. Games at public tables with two or more
people are kept by the server (in `data/results.jsonl`, or wherever `DATA_DIR` points) and shown to
everyone; they survive restarts and updates. Every other game, against the computer or at a
private table, is kept only in the browser of each person who played.

## The games

Each game has presets, and every rule behind a preset can be changed on its own.

### Poker

| Preset | Hole cards | Cards used | Betting | Deck |
| --- | --- | --- | --- | --- |
| Texas Hold'em | 2 | any | no-limit | 52 |
| Limit Hold'em | 2 | any | fixed-limit | 52 |
| Pot-Limit Omaha | 4 | exactly two | pot-limit | 52 |
| Short-Deck | 2 | any | no-limit, with antes | 36 (six and up; a flush beats a full house, A-6-7-8-9 is a straight) |

Also adjustable: antes, starting chips, blinds, and whether the blinds double every so often.
Two to eight players. Side pots, split pots and short all-in raises are handled. Chips are play
money only.

### Hearts

| Rule | American | British (Black Maria) |
| --- | --- | --- |
| Opening lead | 2♣ must lead | dealer's left leads any card |
| Leading hearts | only once broken | at any time |
| First trick | no penalty cards | anything goes |
| Passing | left, right, across, hold | always right |
| Spade penalties | Q♠ 13 | Q♠ 13, K♠ 10, A♠ 7 |
| Shooting the moon | on | off |

Every row is its own option, along with the number of cards passed (1–4), seven passing patterns,
the target score, and three or four players (with three, one low card is set aside).

### Bridge

- **Contract:** fixed partnerships, auction with doubles and redoubles, declarer plays dummy.
  Duplicate scoring per deal with Chicago vulnerability (none, dealer's side twice, both).
- **Singapore (floating):** no fixed partners. The winning bidder calls a card and whoever holds it
  is the secret partner until that card is played. No dummy, no doubles. Trumps cannot be led until
  broken. The player on declarer's left leads, except in no-trumps where declarer leads. A hand
  worth under four points is redealt. Each player on the winning side scores a win.
- **Singapore with three players:** a house rule, since there is no single standard. The 2♣ is set
  aside, each player holds 17 cards, and the winning bidder plays alone against the other two,
  needing six tricks plus the bid out of seventeen.

The computer players bid a simple natural system and play by rule of thumb. They are opponents for
a casual game, not experts.

### 52 Pickup

The joke game: the deck is thrown across the table and everyone grabs what they can. There are no
turns; the first click or tap on a card takes it into your hand, and at a shared table the server
decides who got there first.

- **Scoring:** one point a card, or each card's value (ace 1 up to king 13).
- **Players:** one to six. With one it is you against the clock, and your best time is kept on the
  device. Otherwise the computer takes any seat nobody fills, at a pace of Sleepy, Lively or Frantic.
- **Length:** one, three or five throws, points added up.

The result can be shared from the Game Over panel (the phone's share sheet where there is one,
otherwise it is copied).

## How it is put together

```
index.html      the page
css/style.css   styles; card faces are drawn in CSS, there are no image assets
js/ui.js        drawing the table
js/app.js       game list, each game's page, rule options, lobby, connection
engine/         cards, poker, hearts, bridge, pickup and the room, shared by browser and server
results.js      the file of finished public games (Node only)
server.js       static files plus shared tables (Server-Sent Events out, JSON POSTs in),
                per-address limits, security headers
deploy/         service unit, Caddy configuration, install script and Terraform for a public server
test/sim.js     rule checks and whole-game simulations
test/room.js    a shared table when players leave or go quiet: replacement, turn limits, host hand-over
test/results.js recorded results: each game's record, what is listed, the file surviving restarts and damage
test/server.js  the real server on a spare port: files, headers, limits, name filter, settings
```

The game engines are the single source of truth for the rules. A `Room` wraps one engine with seats,
computer players and timing; it runs inside the page for solo play and inside the server for shared
tables, so both behave identically. The server only ever sends a player what that seat may see.

```bash
npm test        # hand rankings, scoring tables, a few thousand simulated hands, then the server checks
```

To add a game: write its engine, list it in `engine/room.js`, and give it a rules schema in
`js/app.js` and a table drawing in `js/ui.js`. A game without turns sets `realtime` and supplies
`botDelay`, as 52 Pickup does.

Add `?speed=0.2` to the address to make computer players move five times faster while testing.

## Names and artwork

The games and variants here are traditional and their names are generic. All code, text and card
artwork in this repository is original, and no third-party fonts, images or libraries are used.

Deployment notes are in [docs/DEPLOY.md](docs/DEPLOY.md); what is left to do before a public launch
is in [docs/ROADMAP.md](docs/ROADMAP.md).
