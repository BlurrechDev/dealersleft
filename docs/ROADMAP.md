# Roadmap

Things to do before, and after, putting Dealers Left on the public internet.

## Before launch

- [ ] **Buy Me a Coffee link.** The tipping page exists (`https://buymeacoffee.com/blurrech`). The
      link sits in the footer of the game list and shows once the server is given it as `TIP_URL`,
      which the deployment does. It links out rather than embedding the service's script, so the
      site stays free of third-party code and tracking. Tick this once it is seen on the live site.
- [ ] Register the domain. The site is now called **Dealers Left** and the chosen domain is
      `dealersleft.com` (not yet registered; to be bought through Route 53).
- [ ] Deploy: create the instance and run `deploy/install.sh` ([DEPLOY.md](DEPLOY.md)). The files
      are written but have not been run against a real server.
- [x] Per-address rate limiting, guess-proofing of table codes, name filtering, public wording in
      the lobby, security headers.
- [x] A social preview image and description (`og.png`, Open Graph tags), so a shared link shows a
      card and a title rather than a bare address. Check it with a link-preview tester once the site
      is live at its real address.
- [x] **Sharing options for results.** Every game has a Share Result button when its final result
      is shown (and on a shot moon or a made slam), opening our own panel: the phone's share sheet
      where there is one, Copy Result, Copy Link, and plain links to WhatsApp, Telegram, X, Facebook
      and email. On a public site the message carries a link to that game's page.
- [x] **Recorded results.** A Results page (linked from the game list and each game's page) with
      two lists. Public Games: finished games at public tables with two or more people, kept by
      the server in one file outside the code folder, so updates, restarts and crashes do not lose
      them ([DEPLOY.md](DEPLOY.md), "Recorded results and redeploying"). Your Games: games against
      the computer and at private tables, kept only in the player's own browser. Tested in
      `test/results.js`, including stopping and restarting the real server; checked in a browser
      with 52 Pickup and Poker.
- [x] **Players who leave or go quiet.** Built: see "Leaving and going quiet" below for how it
      behaves and what has and has not been checked.
- [x] **Tables survive a restart.** Open tables are saved when the server stops (and once a minute)
      and picked up when it starts, so the site can be updated at any hour; the pages reconnect by
      themselves ([DEPLOY.md](DEPLOY.md), "Tables in play and restarting"). Tested for every game in
      `test/restart.js`; checked in a browser at a Bridge table.
- [x] **Privacy wording.** An About and Privacy page, linked from the foot of the game list, says
      what the server keeps, what the browser keeps and what the site does not do.
- [ ] Try it on real phones (iOS Safari and Android Chrome), especially the 52 Pickup scramble.
      So far it has only been driven in a desktop browser emulating a phone (375 wide, touch
      pointer, Android user agent), where the layout, the touch grabs and the animations all work.
      No real device and no iOS Safari yet: the iOS Simulator needs a full Xcode install.

## Leaving and going quiet

The aim: one player closing the page, or wandering off with it open, must not spoil the game for
the rest. This is built. The rules are in `engine/room.js` and tested in `test/room.js` (every
waiting time shrunk a thousandfold); the lobby options, notices, seat labels, countdown, I'm Back
and the host's replace button were checked in a browser at a Hearts table with two players; the
countdown, the timed-out move and the "Computer for" label at Poker and Bridge tables too. Not yet
tried: real phones, and more than two people at once.

**Room options the host sets, for any game**

| Option | Choices | Default |
| --- | --- | --- |
| Computer Replacement | On, Off | On |
| Turn Time Limit | Off, 30 Seconds, 1 Minute, 2 Minutes | 1 Minute at public tables, Off at private ones |
| When Time Runs Out | Play for Them, Treat as Left | Play for Them |

**Leaving**

- In the lobby, pressing back frees the seat at once and the host's role passes on at once. Closing
  the page does the same after a short wait (about 20 seconds), so a refresh does not lose the seat.
  A table everyone has left is closed.
- Starting the game drops anyone who is not connected: their seat goes to the computer
  (replacement on) or is removed (off).
- Mid-game, a player who disconnects is waited for briefly, as now. Then, with replacement **on**,
  the computer plays their seat until they return. With replacement **off**, the game waits and the
  table says who for; the host gets a "Let the Computer Play for (Name)" button, which hands the
  seat to the computer for the rest of the game.
- A table where everyone has left mid-game is closed, rather than the computer playing itself.

**Going quiet (still connected, not playing)**

- Slower decisions get twice the limit: a call in a bridge auction (and choosing a partner in
  Singapore Bridge), and in Poker a bet to call of half the pot or more, or one that takes 40% or
  more of the player's chips. The lobby says so under the limit.
- With a turn time limit, a player sees their own countdown throughout their turn; everyone else
  sees it on that seat for the last ten seconds, when it also turns red and the player's phone
  vibrates (where it can).
- **Play for Them:** one move is made on their behalf and they stay in. Poker: check if possible,
  otherwise fold. Hearts and Bridge: the card the computer would choose, and always a pass in a
  bridge auction, so no contract is bid in a quiet player's name. Tripoley: keep the hand dealt,
  check or fold, lead as the computer would. After three in a row they are treated as having left, so a sleeper cannot slow
  every round.
- **Treat as Left:** the first time-out is handled exactly like leaving, above.
- A player the clock ran out on sees "The Computer Is Playing for You" (or that the game is waiting
  for them) and an I'm Back button, which puts them straight back in.
- With a turn limit on, the button between hands (Deal Next Hand) presses itself after 20 seconds,
  as long as somebody at the table is still playing. A finished game returns to the lobby after
  five minutes.
- A lobby whose host has done nothing for ten minutes passes the host's role to the next connected
  player; a public table in that state stops being listed.
- 52 Pickup has no turns: a quiet player simply picks nothing up, and only leaving matters.

**Making it obvious**

- A notice to everyone when it starts ("The Computer Is Playing for Ann") and when it ends ("Ann Is
  Back"), and a line in the log.
- The seat is labelled for as long as it lasts ("Computer for Ann"), in a different colour, not
  just a mark beside the name.
- A seat the host has handed over keeps the label for the rest of the game.

**Differences from the first plan, and what is left**

- Poker: the host's replace button hands the seat to the computer, which then plays that player's
  chips, as in every other game. (The first plan was to fold them and sit them out; decided on
  5 December 2026 to keep it the same everywhere.)
- A returning player is shown a panel, While You Were Away, listing what the computer played in
  their name (the last 16 lines, by hand), and in Poker their chips now. It shows once they are
  back and goes when they press Got It. A player who stayed at the table and only ran out of time
  is not shown it. Checked in a browser at a Bridge table.
- A seat is taken back by a key kept in the browser, never by typing the same name, so it cannot
  be taken back from a different device or after clearing the browser's storage.
- The server decides every time-out; the browser only draws the countdown. The clock does not run
  while cards are being dealt or a trick is being cleared, or between hands.

## Later

- [ ] More games. Each one is an engine in `engine/`, an entry in the room's game list, a rules
      schema in `js/app.js` and a table drawing in `js/ui.js`; the game list page grows by one card.
- [x] **Tripoley.** Built: Hearts stakes on the layout, a round of poker betting, then Michigan
      rummy, for chips over 4, 8 or 12 deals, three to seven players (rules in the README). Tested
      in `test/sim.js` and played against the computer in a browser, at desktop and phone widths;
      and one deal at a shared table with a second person. Choices made in the build, which the
      owner confirmed on 5 Dec 2026: the dealer swaps for the spare hand unseen (no auction of it); one betting round
      with a fixed bet; cards that must be played in the rummy are played automatically, so the
      only rummy decision is which suit to start; after the last deal the layout is shared out
      evenly rather than played off.
- [x] **Shed** (the shedding game with three face-down and three face-up cards), for two to five
      players. Built with the owner's rules as the "House Rules" preset, each one also a setting
      of its own so a table can mix them, plus a "Standard" preset: the game as Wikipedia and
      Pagat both give it (no other power cards, lowest card starts, picking up allowed even
      when you could play). At the end the Shed's cards are shown and their face-down cards
      turned over one by one. The House Rules, as
      answered on 5 Dec 2026:
      - Always: equal or higher; a 2 goes on anything and anything follows it; a 10 goes on
        anything and burns the pile; four of a kind burns the pile; you must play if you can;
        any card can be your last; turns only, nobody jumps in.
      - 3 goes on anything and copies the card beneath, and what that card does (a 3 on an 8 is
        miss a go). It never breaks up four of a kind, but does not count as one of the four.
      - 7: the next player plays a 7 or lower. 8: the next player misses a go. Jack: play
        changes direction (with two players it does nothing extra).
      - Several 8s or Jacks together each count. After a burn the same player goes again.
      - Before play everyone may swap hand and face-up cards; the dealer's left plays first.
      - Stuck on your face-up cards: you take the pile and the face-up cards you tried (several
        of one rank can be tried together).
      - Play goes on until one player is left: the Shed.
      Checked in a browser against the computer at desktop and phone widths, and at a shared
      table with a second person. Not tried on real phones.
      Three details the owner did not rule on at first and confirmed on 5 Dec 2026: a 3 lying
      among four real cards of one rank does not stop them burning; two 8s with three players
      come back round to the player; face-up cards cannot be added to the last cards from a hand.
- [x] **Three-player Singapore Bridge, as the owner plays it** (6 Dec 2026). A fourth hand is
      dealt face down and stays out of play; each player in turn gets one chance to swap their
      whole hand for it before the bidding, and only one swap is allowed in a deal (both from the
      owner). This replaced a made-up version (2♣ set aside, 17 cards each, bidder always alone).
      No written rules were found online, so these details are the builder's and are open to
      correction: the swap goes in bidding order from the dealer; the bidder still calls a
      partner card, and is alone if it lies face down, known only at the end; a player whose
      clock runs out keeps their hand. The redeal of a hand under four points (the "wash",
      which the owner does not play) is now a setting, off unless a table turns it on, for
      three and four players alike.
      Tested in `test/sim.js`; one deal played against the computer in a browser (swap, bidding,
      play, the face-down hand shown at the end). Not tried at a shared table or on a phone.
- [x] 52 Pickup: Mystery Cards (ten land face down and score a hidden amount, shown when picked
      up) and the Daily Scatter (one fixed scatter a day for everyone, played alone against the
      clock; best time kept on the device, result can be shared). Both checked in a browser.
- [x] The Daily Scatter board. With a server the scatter is played at a table of one on it, the
      server times it, and each player's best of the day is listed for everyone with the name
      they gave (`/api/daily`, `daily.jsonl`, three weeks kept). Told apart by a hash of the
      browser's seat key. Under six seconds is refused. Known limit: a program can still play
      through the server just above that, so it is honest timing, not cheat-proof.
- [x] Poker: an unmatched all-in bet is left out of the pot shown, and when it goes back the
      table says so ("Ann Gets 300 Back") in the result line and the log.

## Domain shortlist

`dealersleft.com` was chosen from this list on 5 December 2026, and the site renamed from its
working name, Card Table, to Dealers Left. The rest is kept for reference.

No registration record was found for these on 5 December 2026 (RDAP, or whois for country codes).
That is not a guarantee they can be bought, prices were not checked, and no trademark search was done.

| Name | Notes |
| --- | --- |
| `yourlead.uk`, `yourlead.games`, `yourlead.club` | from the "Your Lead" prompt; `.com`, `.co.uk` and `.app` are taken |
| `cardtable.uk`, `cardtable.org.uk` | the old working name; `.com`, `.co.uk`, `.net`, `.org`, `.io`, `.co`, `.app`, `.games`, `.club`, `.fun`, `.live`, `.online`, `.xyz` and `.party` are taken |
| `cardtable.gg`, `cardtable.me`, `cardtable.cc`, `cardtable.lol`, `cardtable.cards`, `cardtable.game` | the working name on other endings |
| `thecardtable.uk`, `thecardtable.games`, `playcardtable.co.uk` | variants; `thecardtable.com`, `playcardtable.com`, `mycardtable.com`, `ourcardtable.com` and `cardtableclub.com` are taken |
| `greenbaize.uk`, `greenbaize.club`, `greenbaize.games`, `greenbaize.app`, `baize.club` | the cloth on a card table |
| `lasttrick.co.uk`, `lasttrick.club`, `lasttrick.games` | |
| `fourhands.games`, `dealmein.games`, `brokenhearts.games`, `dealersleft.com`, `trumpsandtricks.com`, `secondhandlow.com` | |
