# Roadmap

Things to do before, and after, putting Dealer's Left on the public internet.

## Plans

What comes next, by kind. Each item is a choice for the owner. Sizes: **S** is an option in one
engine with its setting and hint; **M** needs a new step at the table or new computer play;
**L** is a new engine and table. Popularity comes from Pagat, Wikipedia, PokerNews, CardPlayer and
the Las Vegas Advisor (the house-rules review of 7 December 2026).

### Live 9 December 2026 (15ab36b and 39c84f8)

- [x] **Accessibility, from the site audit:** what happens at a table is told to a screen reader
      through one live region outside the app (plays, trick winners, the log, the prompt); text on
      the felt at least 4.5 to 1; reduced motion stops the turn clock's pulse and the called card's
      glow, and the smooth scroll to Join With a Code; the table's title an `h1`, the drawer's an
      `h2`, Rules and Log with `aria-expanded`, the foot outside `main`; 44-pixel touch targets.
      Checked in a browser with the screen reader's text, not with a real screen reader.
- [x] **Continue and Today** on the front page: a game in progress, Play Again with the last game
      and rules, and every daily with today's time and streak, a tap each; none for a first visit.
      The game in progress is the patience games' kept game for now (`todayStrip` in js/app.js
      marks where any other game kept to resume goes).
- [x] **Daily streaks**: days running on the day per daily (a previous day caught up later is a
      gap), on the game's page, the front page and in the share line with today's place on the board.
- [x] **Your Record** per game (played, won, best) on each game's page and at the top of Your Games.
      Counted from the latest 200 games the browser keeps; a running total kept apart from the list
      would count past that.

### Built and Live (8 December 2026, in 7064ad5)

- [x] **Rummy 500**; **Five-Card Draw, Seven-Card Stud and Razz**; **Omaha Hi-Lo, Pineapple and
      Crazy Pineapple**; **FreeCell and Spider** and **Pyramid and TriPeaks**, each with a daily deal
      and kept to resume when played alone; **Spanish 21** for Blackjack. Each with its page, and each
      reviewed and its findings fixed (entries below).

### Built and Live (8 December 2026, in e95b957)

- [x] **Every New Rules item** below: Hearts, Shed, Poker, Blackjack, Solitaire, Rummy and Kalooki,
      Tripoley and Bridge, each reviewed and its findings fixed (entries below).
- [x] **Contract Rummy** (Liverpool, Shanghai, Jamaican Kalooki) and **Pontoon**, with their pages.
- [x] `npm test` runs the engine and table tests once, against the minified engines players get.

### Built and Live (7 December 2026, in 34c7b6f)

- [x] **Gin Rummy**, with Oklahoma Gin, Big Gin and the undercut bonus as settings (entry below).
- [x] **Bridge scoring**: Chicago, Duplicate by Board, Honours and a score sheet (entry below).
- [x] **Two decks** for Shed and Rummy, up to eight players (entry below).
- [x] **Search engines, fourth pass**: pages for card games by number of players, a page for an
      address not found, shorter titles (entry below). Still to do: a preview picture of its own
      for each number-of-players page (`deploy/og.js`).

### New Games

- [x] **Contract Rummy** (L): one game that gives Liverpool (7 deals), Shanghai (10 deals) and
      Jamaican Kalooki (9 deals), built on Kalooki's buying, two packs and Jokers. Built 7 December
      2026, tested, live by e95b957 (entry below).
- [x] **Rummy 500** (M): melds score for you; any card may be taken from deep in the discard pile.
      Built 8 December 2026, tested, live by 7064ad5 (entry below).
- [x] **Omaha Hi-Lo** (M): the pot split between the best and the lowest hand (eight or better).
      Built 8 December 2026, tested, live by 7064ad5 (entry below).
- [x] **FreeCell** (L): the cheapest new patience game, all cards face up; reuses Solitaire's
      tapping, undo, races and daily deal. Built 8 December 2026 with **Spider**, tested, live by
      7064ad5 (entry below).
- [x] **Pyramid and TriPeaks** (L): two patience games on one shared engine, with Solitaire's
      tapping, undo, races and a daily deal each. Built 8 December 2026, tested, live by 7064ad5
      (entry below).
- [x] **Pontoon** (M): the British game as a Blackjack rule set: the dealer wins ties, a pontoon
      and a five card trick pay 2 to 1, stand only on 15 or more. A `/pontoon` page. Built
      7 December 2026, tested, live by e95b957 (entry below).
- [x] **Five-Card Draw, Seven-Card Stud, Razz** (L): poker without a shared board. Built
      8 December 2026, tested, live by 7064ad5 (entry below).
- [x] **Pineapple and Crazy Pineapple** (M): three hole cards, one thrown away. Built 8 December
      2026, tested, live by 7064ad5 (entry below).
- [ ] **Hokm** (L): the Persian trick-taking game, asked for by players (11 December 2026). Four
      in two partnerships, 13 cards each; the ruler (hakem) sees their first five cards and names
      trumps; follow suit; the first side to seven tricks takes the deal, and seven deals win the
      game; taking all seven without reply (a kot) counts more. The ruler's side keeps the deal
      while it wins. Nearest to what is built: Bridge's partners and trick play, without an auction
      or a dummy. To settle before building: play runs anticlockwise, which no table here does yet;
      what a kot counts (two, or three against the ruler); the two- and three-handed games. Check
      every rule against Pagat first: this entry is from memory.
- [ ] **Murlan** (L): the Albanian climbing game, asked for by players (11 December 2026). Four
      players (two or three can play), 54 cards with both Jokers, ranking 3 low up through the Ace
      and the 2 to the black Joker and the red; lead a single, a pair, three of a kind or a run of
      five or more, and each player beats it with a higher play of the same kind or passes; four
      of a kind is a bomb that beats anything else; first out of cards wins the hand, with points
      by the order out, to a target (21 is usual). A new engine; nearest to what is built: Shed's
      hand, pile and order out. To settle before building: the points for each place and the
      target, whether the last hand's loser gives cards to its winner, and what may beat a bomb.
      Check every rule against Pagat first: this entry is from memory.

### New Rules

The top ten for what they give against the work:

1. [x] **Hearts, Moon Scoring: Whichever Is Better for the Shooter** (S). Pagat calls it the
       standard. Built 7 December 2026 (entry below).
2. [x] **Hearts: the Q♠ breaks hearts; a tie for lowest plays another hand** (S each). Built
       7 December 2026.
3. [x] **Blackjack: Doubling After a Split (Allowed / Not Allowed); splitting up to four hands;
       Split Aces rules** (S to M). Closes a gap the README lists. Built 7 December 2026 (entry
       below).
4. [x] **Shed: Eights See-Through; Sevens strictly lower; Change Direction on Nines; Tens not on a
       picture card** (S to M, one shared change: the power cards as data). Built 7 December 2026,
       with the Shed items below (entry under Before launch).
5. [x] **Poker: 5-Card and 6-Card Omaha rule sets** (S), with pages. Built 7 December 2026.
6. [x] **Tripoley, At the End: the leftover layout played for with a last poker hand** (S to M).
       Built 7 December 2026.
7. [x] **Solitaire, Scoring: Standard Points and Vegas** (with a running total) (S to M). Built
       7 December 2026.
8. [x] **Blackjack: Five-Card Charlie** (S), then the Pontoon rule set above. Both built
       7 December 2026 (entry below).
9. [x] **Hearts: Spot Hearts (face value) and Reaching the Target Exactly** (S to M), with a
       `/spot-hearts` page. Built 7 December 2026.
10. [x] **Poker: straddle and bomb pots** (S to M). Built 7 December 2026.

The rest, by game:

- [x] **Hearts:** Shooting the Sun (every trick); the 10♣ doubles the taker's points; five players
  (M). Built 7 December 2026.
- [x] **Shed:** two Jokers (change direction, or the next player takes the pile) (M); four cards
  each in the hand, face up and face down (M); jumping in with the same card (L). Built 7 December
  2026. (Six players already came with two decks; Jokers do not stretch one deck to six.)
- [x] **Poker:** run it twice (M); big-blind ante (S); buying back in (S to M). Built 7 December
  2026, with the straddle and bomb pots.
- **Blackjack:** built 7 December 2026 (entry below): side bets, Perfect Pairs and 21+3; early
  surrender; eight decks; tens split only as the same rank; Free Bet Blackjack.
- [x] **Blackjack: Spanish 21** (L), with a `/spanish-21` page. Built 8 December 2026, tested, live by 7064ad5 (entry below).
- [x] **Solitaire:** any card in an empty column (S to M). Built 7 December 2026.
- [x] **Rummy and Kalooki:** runs round the corner, Q K A 2 (S to M); laying off only once you have
  melded (S); the discards reshuffled every time (S); Kalooki's buying back in once, two cards at
  most on one end of a run, calling at three cards (S to M each). Built 7 December 2026, tested,
  live by e95b957 (entry below).
- [x] **Tripoley:** the sequence stake 7-8-9 or 6-7-8 (S); Nobody Swaps (S); the Rummoli layout
  (M, and a `/rummoli` page). Built, 7 December 2026.
- [x] **Bridge:** Singapore, calling your own card to play alone (S); trumps led at any time (S);
  Minibridge, no bidding (M). Built, 7 December 2026.
- **52 Pickup:** nothing worth adding.

### At the Table

- [x] **The lobby for friends in the same room** (live 9 December 2026): the table's code
      large, the link as a QR code (`js/qr.js`, tested against Core Image's codes in `test/qr.js`),
      and Share Link the main button on a phone.
- [x] **Hint the same in all five patience games** (live 9 December 2026): Pyramid and
      TriPeaks count hints on the button and ring the move green, as the other three do. None of the
      five offers a hint on the day's deal or in a race; the FreeCell guide now says so.
- [ ] **The poker hands guide's icon**: a fan of four cards with a ? on the front one, chosen by
      the owner from a sheet of options "for now" (7 December 2026); worth another look later.
- [x] **Every game against the computer kept to resume** (9 December 2026, on a branch, not yet
      live): Hearts, Bridge, Tripoley, Rummy, Poker, a race at Solitaire and the rest are kept on the
      device as the whole table (`Room.snapshot()` / `Room.restore()`), so a phone that drops a tab
      in the background loses nothing; the game's page offers Resume Your Game. Daily deals are not
      kept. Tested in Node (test/restart.js: every game kept mid-play, read back, played to the end);
      still to try on a phone: a tab thrown away in the background, and the Resume sheet's line.
- [ ] **Continue on the home page**: `gamesInProgress()` / `gameInProgress()` in js/app.js say what
      is kept, for a strip on the front page (another branch).
- [ ] **A table for real cards** (L), asked for by players (11 December 2026), and wanted: the
      people sit round a real pack and the site keeps the chips or the score. A host opens a table
      as now and everyone joins it on their phone by its link or code. For a betting game each
      phone has its stack and the bet buttons (blinds, check, call, raise, fold, the pot and side
      pots worked out), and the host says who won at the showdown; for a game scored by the hand
      (Hearts, Rummy, Gin, Bridge, Shed's order out) somebody enters each hand's points and the
      table of scores, the dealer's turn and the game's end are kept. A game with bidding (Bridge,
      Singapore Bridge, a contract game) can take its auction on the phones, then the tricks made.
      What is built already: the lobby, seats, the bet row and its pots, each game's scoring and
      its table of scores. New: a table with no cards dealt, entering a result by hand (and
      putting a wrong one right), and who may enter it. To settle first: which games to start
      with (Poker's chips are the plainest case), and whether results from such a table are kept
      apart from games played here.
- [ ] **Your Turn notifications** (M), a possible entry: put off by the owner on 12 December 2026
      ("Not Now"), and kept here to come back to. A player at a shared table whose phone is locked
      or on another app is told when it is their turn, as the ten-second Your Turn box does while
      the page is open. What is there already: the web app manifest and its icons (live 12 December
      2026, in 0c5d8e5), so the site can be added to a Home Screen, which an iPhone needs before
      it will show a site's notifications (iOS 16.4 and later); Android's Chrome needs no install.
      New: a service worker, Web Push with a key pair of the site's own (no paid service), the
      server keeping each device's push address for as long as it sits at a table and sending one
      notice when the table waits on that seat, and a button at the table (Notify Me When It's My
      Turn) that asks the browser's permission only when pressed, never on arrival. To settle
      first: shared tables only, or games against the computer too (which wait for ever and need
      none); whether a notice is sent again when a turn runs long; and the About page's privacy
      text, which must say that a device's push address is kept, for how long and why, since
      nothing like it is kept now.

### Search and Sharing

- [ ] Search Console and Bing Webmaster Tools: verify, and submit the sitemap (the owner's to do).
- [ ] Run a few pages through Google's Rich Results Test (the fourth pass is live).
- [ ] After a few weeks, see which "card games for N players" searches bring visitors, and add
      pages like them only where they do.
- [x] Pages for new rule sets as they are built: `/omaha-hi-lo` (live, with its preview picture). (`/rummy-500` built 8 December 2026; `/spot-hearts`, `/pontoon`,
      `/rummoli`, and Contract Rummy's `/contract-rummy`, `/liverpool-rummy` and `/shanghai-rummy`
      built 7 December 2026, with their preview pictures; `/spanish-21` 8 December 2026, with its own.)
- [x] **Search, from the site audit of 9 December 2026** (built 9 December 2026, tested): a page for
      every daily game, `/daily-pyramid`, `/daily-tripeaks`, `/daily-freecell`, `/daily-spider`,
      `/daily-scatter` and `/daily-flutter` beside `/daily-solitaire`, each with its words, questions,
      today's board, preview picture and a Play button that opens the day's game (`#/daily/freecell`);
      game pages typed `VideoGame` and `WebApplication`; the site's other names and an
      `Organization` with the logo; every way of playing listed under its game on the
      number-of-players pages it suits, and Rummoli on the page for groups; sitemap dates from each
      page's own words, not the shared lists of games; `http://www` to the bare name in one redirect;
      a new `og.png` naming every game, drawn by `deploy/og.js` like the others.

## Before launch

- [x] **Buy Me a Coffee link.** The tipping page exists (`https://buymeacoffee.com/blurrech`). The
      link sits in the footer of the game list and shows once the server is given it as `TIP_URL`,
      which the deployment does. It links out rather than embedding the service's script, so the
      site stays free of third-party code and tracking. Seen on the live site on 6 December 2026.
- [x] Register the domain. The site is called **Dealer's Left** and `dealersleft.com` was registered
      through Route 53 on 6 December 2026, for a year with auto-renew on (it renews in December
      2027). It sits in the new AWS account made for the launch, not the first one tried.
- [ ] **Cancel AWS Business Support on the other account** (owner's job, in that account's
      console under Support plans). It was the first account tried for the launch and is no
      longer used for the site.
- [x] Deploy: live at `https://dealersleft.com` since 6 December 2026, on a 1 GB Lightsail
      instance in London made by Terraform ([DEPLOY.md](DEPLOY.md)). Checked on the day: the page
      and its redirects, the certificate, `/api/status`, a table made over the API, files arriving
      compressed through Caddy, the service, Caddy, the watchdog timer and the swap file. The
      registrant's address for the domain has been verified (owner, 6 December 2026).
- [x] **Warnings by email, 6 December 2026.** Four, all free ([DEPLOY.md](DEPLOY.md), "One
      machine"): the site not answering for three minutes (a function in London asks once a
      minute; tried by making it fail on purpose), the instance failing its status checks, the
      burst allowance under a fifth, and a spending budget of 20 US dollars a month. The address
      they go to has to be confirmed from two emails, one from Lightsail and one from AWS
      Notifications (owner). Route 53's health checks were tried first for the site check and
      given up: their alarm has to live in us-east-1, where this account's AWS organization
      allows neither SNS nor EventBridge.
- [ ] **A check of the site from other countries.** The check above runs in London, beside
      the site. If it matters, a free outside service asking for `/api/status` would cover
      London being cut off; it needs an account with that service (owner).
- [x] **Hardening, 6 December 2026.** `Strict-Transport-Security` for a year, live (Caddyfile;
      `deploy/check.sh` now looks for it). The processor measured on the live instance with
      `test/load/live.js`: about ten new visitors a second for ever, about a hundred while the
      burst allowance lasts ([DEPLOY.md](DEPLOY.md), "A sudden crowd"). That measurement found
      Ubuntu's Node spinning the processor after every look at a file (io_uring); fixed in
      `server.js` and `dealersleft.service`, tested on the instance beside the live server, and
      live since then (the running service was seen with `UV_USE_IO_URING=0` on 6 December 2026).
- [x] **Speed and strictness, 6 December 2026.** HTTP/3 now reaches the site: Caddy had offered
      it all along, but the firewall let only TCP through on 443 (UDP 443 opened, and in
      `terraform/main.tf`); a new connection gets the page in about 50 ms. BBR and no slow start
      after idle on the instance (`install.sh`). Caddy no longer names itself.
      Deployed the same day with the rest (commit 4280beb): a Content-Security-Policy starting from
      `default-src 'none'` with Trusted Types, the cross-origin isolation headers, a
      Permissions-Policy, and posts from other sites refused. `deploy/check.sh` looks for HTTP/3
      and the policy.
- [x] **The rest of that list, 6 December 2026, all live.** A CAA record: only Let's Encrypt and
      ZeroSSL may issue certificates for the domain. Caddy 2.11.9 from Caddy's own package
      source in place of Ubuntu's 2.6.2 of 2022, with its updates taken automatically
      (`install.sh` does the same on a new machine). IPv6: the instance is dual-stack, the three
      web ports are open over IPv6 (SSH is not), and both names have AAAA records.
- [ ] **Security review, 9 December 2026** (no high-severity issues; built and tested, not yet
      live). One address may hold 20 open tables (its own deserted one makes way), 40 event
      streams and 4 for one player at a table, where 200 streams and any number of tables had let
      a couple of dozen addresses fill the server. Posts must be JSON and, by `Origin` too, from
      the site. A fault in the server (a TypeError from a request body of `null`, say) is logged
      and answered "Something Went Wrong: Try Again"; the engines' own words still reach players.
      `/api/status` says only `{"ok":true}` without `STATUS_TOKEN`. The service and the watchdog
      are walled in further by systemd: going live needs the unit files copied and
      `systemctl daemon-reload` before the restart, then the journal and `deploy/check.sh` looked at.
- [ ] **DNSSEC.** Written in `terraform/main.tf` behind two switches, `dnssec` and
      `dnssec_publish`, both off: [terraform/README.md](../deploy/terraform/README.md) says what
      each does and how to back out. Not turned on: it needs a KMS key at about a dollar a month,
      and once published it is slow to undo. Step one was tried for a few minutes on
      6 December 2026 and taken off again, which showed that both directions work and that the
      key can be made in us-east-1 from this account.
- [x] **Small things, 6 December 2026.** Solitaire, solved: the piles fly apart, kings first,
      each card bouncing off across the felt and leaving its picture behind (a canvas over the
      felt; a tap stops it; left out for anyone who has asked their device for less motion), with
      four rising notes and a flick for each card. A Share button in the top bar of every table
      and every game's page: a shared table passes on its own link, anything else the link to
      the game. Leaving a table leads to the game's own page, not back to the rules. The footer
      and the link preview say "No accounts, no nonsense." Seen at desktop and phone sizes in
      the browser; the sound was scheduled but not listened to. On a touch screen a game's tile
      no longer lights up under a finger (it lit at the start of a scroll); under a mouse it
      still does. The phone's share sheet: a double tap asks once, a tap made while the phone
      still thinks the last sheet is up is asked again a moment later, and our own panel comes
      up only if the phone still refuses. Tried against a stand-in for the sheet, not on an
      iPhone.
- [x] **The host's page, 6 December 2026.** Changing the game and its rules took up most of
      the page for something done rarely. The host now sees the game's name and three tabs, all
      shut: Rules (what is being played, read only), Change Rules (with what happens when a
      player leaves) and Change Game. On a phone the page went from about four screens to one
      and a third. Also: the small penalty cards beside a Hearts player always stack in order
      (one just taken used to sit on top of its neighbour). At a public table, once anybody but
      the host has a seat the game itself cannot be changed (the table refuses it, and Change
      Game says why): whoever sat down chose that game from the list. At a private table it
      still can. Wherever the game or the rules change, every other player's page shows a box
      listing what changed and what it was, which stays until they press Got It, follows
      further changes, and goes if they are undone. It also shows over the table if the game
      starts before it is read. Tried with a second player over the API; `test/room.js` covers
      the refusal at a public table and the change at a private one.
- [x] **Every game can be played from the keyboard, 6 December 2026.** Cards and places on
      the table that are pressed (a hand, the Bridge dummy, Shed's table cards, Solitaire's
      piles, the 52 Pickup floor, Tripoley's corners) are buttons to the keyboard and to screen
      readers: each row is one stop for Tab, the arrow keys move along it, Enter or Space
      presses, and each card is read by name ("Queen of Spades, Face Up on the Table"), with
      chosen cards said to be chosen. The focus stays in the row as cards are played or picked
      up. Checked with the keyboard in Hearts, Shed, Solitaire, Rummy, 52 Pickup, Bridge and
      Tripoley; not yet with a real screen reader. The focus is kept through redraws only for
      someone using the keyboard: with a mouse or a finger it was leaving a ring on a button
      pressed rounds before. And no choice is shown as made before it is: the Bridge bidding box
      opens each turn at the lowest level with nothing chosen, the partner card is picked afresh
      each deal, and Blackjack no longer marks last hand's bet in gold.
- [x] **Bridge calls are confirmed, 6 December 2026.** In the bidding box a bid, Pass, Double or
      Redouble is chosen first and only made with the button beneath ("Bid 3♠", "Pass"), so a
      slip of the finger can be put right; changing the level keeps the suit chosen.
- [x] **A swapped hand is shown, 6 December 2026.** When anyone takes the face-down hand in
      three-handed Bridge, or the dealer takes the spare hand in Tripoley, the table is told in a
      notice ("Clara Swapped Their Hand", "The dealer took the spare hand, unseen"): Bridge waits
      2.6 seconds before the bidding and Tripoley 1.6 seconds longer before the hearts are paid.
      The player keeps a blue "⇄ Swapped" tag beside their cards for the rest of the deal. Nobody
      swapping is shown the same way, with the same pause: "Nobody Swapped" in Bridge once all
      three have kept their hands, "Bertie Kept Their Hand" in Tripoley. The
      keyboard focus on a card now looks as the mouse does: a card that can be played rises, with
      the site's own gold focus outline.
- [x] **The called card in Singapore Bridge, and keyboard focus, 6 December 2026.** When the
      bidder calls a card it is shown large to the whole table for a few seconds before the lead,
      with what it means for each player: the bidder is told the holder is their partner, the
      others that they are defending, and the holder, in gold, that they are the partner (their
      copy of the card glows in the hand until they play it). Who holds it stays a secret from
      everyone else until it is played, which a test now checks in every deal. And pressing a
      button with Enter or Space no longer sends the keyboard focus back to the top of the page:
      the focus stays on that button through every redraw, goes into a box that opens and comes
      back when it closes.
- [x] **Counted on a phone too, and a tidier front page, 6 December 2026.** A phone shows one
      tab at a time and stops the rest, so a game there was never counted while its player
      looked at the list of games. Now a game against the computer says "away" once as its tab
      is hidden and is counted for five minutes more, and a daily run's table is counted for
      five minutes after its connection closes with the game unfinished; the count also
      appears within a second and the list is asked for every ten seconds. On the front page
      the line "Traditional card games. No accounts, no nonsense." sits under the logo, About
      and Privacy is a button beside Results, and Tripoley, Kalooki and 52 Pickup are the last
      three games. Every top bar has a drawn back arrow and its title in the same type as the
      buttons. And a game left open with nothing done for ten minutes is no longer counted,
      until its player moves again. Tested in `test/server.js` and in Chrome; not yet on a
      real phone.
- [x] **Previous days can be played again, 6 December 2026.** Each daily game lists the days
      before today back to its first, with this device's best time on each; a day played again
      is timed but stays off that day's board. And a test now pins the deal and scatter of
      known days, so a change to the code that makes them cannot slip through.
- [x] **The daily games go by the player's own date, 6 December 2026.** The Daily Solitaire
      and the Daily Scatter changed at midnight in Greenwich: seven in the evening in New York,
      eleven in the morning in Sydney, one in the morning in a British summer. Now the page
      says what the date is where it is, the server deals that day's game if the date could be
      true somewhere on Earth, and the board shown is that date's.
- [x] **A stronger name filter, 6 December 2026.** Names built on a slur or a strong word were
      already replaced by "Player", but only when typed plainly. The check (`cleanName` in
      `engine/room.js`) now reads a name the way a person would: accents, look-alike letters
      from other alphabets, digits and symbols for letters, stretched spellings, spaced-out
      letters and a star for a letter are all undone first, and the list is longer (racial and
      other slurs, slogans). Words that sit inside innocent names are matched only as whole
      words, and a short list of real names is let through (Scunthorpe, Nazir, Ishita). No list
      catches everything: the way to remove a name that gets through is in DEPLOY.md.
- [x] **Who is playing, and a drop-down for the game, 6 December 2026.** Each game's tile says
      how many people are playing it against the computer as well as how many tables are open,
      so a hundred people playing alone no longer look like nobody. The page says so to the
      server every half minute while such a game is on screen (`/api/solo`, a random mark,
      held in memory for 75 seconds, never written down); the About page tells people. On the
      Results page the row of eleven game buttons became one drop-down list of our own.
- [x] **Results and the score sheet, 6 December 2026.** The Results page was a block of
      eleven buttons and then one long list in which every game looked the same. Now: two
      compact rows of choices, a heading for each day, a card for each game with places, and on
      a wide screen two cards across. Hearts and the other games scored a hand at a time carry a
      score sheet (hand by hand, a column a player, totals beneath), shown at the table when a
      hand or the game ends, in the drawer during the game, and on the game's card. Not for
      Poker. Older results have no sheet. Not tried on a real phone yet.
- [x] **Daily Solitaire, 6 December 2026.** One deal a day, the same for everyone, in the
      style of the Daily Scatter: a sheet on the Solitaire page with Today's Fastest, played at
      a table of one on the server so the server keeps the time, and a board of each player's
      best time that day (`data/daily-solitaire.jsonl`, `/api/daily?game=solitaire`). Turning
      one card, as often as you like. The day's deal can always be solved: shuffles are made
      from the date until the computer player gets one out. A time under twenty seconds is taken
      for a script and left off the board. A lone Solitaire player whose connection drops (a
      phone that locks) is waited for five minutes, not twelve seconds, before the computer
      plays the game out. Not tried on a real phone yet.
- [x] **Page speed, 6 December 2026** (live, commit b6c9259). Measured on the
      live site: 136 KB over the wire for the whole page, no layout shift, no long tasks, text
      contrast and tap sizes pass. What an audit marks down was that every file was asked about
      again on every visit. The page now names each file by its fingerprint
      (`js/app.js?v=3f2a...`) and a file asked for by fingerprint is kept for a year, so a
      returning visitor asks for the page and nothing else. Also a `main` landmark and a canonical
      link. And the scripts and the style sheet are minified as the server reads them
      (`minify.js`): comments and spare white space out, nothing renamed, every line where it was,
      so there is still no build step and a browser's line numbers are the file's. The whole page
      goes from 135 KB over the wire to 107 KB. `test/minify.js` runs the engines' own tests
      against minified engines. `MINIFY=off` sends the files as written. Not done: joining the
      fifteen scripts into one.
- [x] **Lighter pages, 9 December 2026** (live 9 December 2026). The page's 26 scripts go out as
      one file, `js/all.js`, which the server makes from index.html's list as it reads the files
      (each minified as before, in order, one fingerprint): 1 request instead of 26, and 202 KB
      with brotli instead of 236 KB. Loaded with `defer`, as are the separate files index.html
      still names for opening from disk. `test/scope.js` holds every script to one self-running
      function, which is what lets them share a file; `BUNDLE=off` loads them one by one.
      Not done: loading a game's engine only when it is played (engine/room.js is made from
      every engine at once, and js/app.js reads every game's defaults, rule sets and `normalise`
      as it starts, for the rules kept on the device; each engine would first have to be split
      into what describes it and what plays it), and leaving the words the server wrote on a
      game's page in place on first load (the app's game page is a different page, with the
      rules, Play and Join a Table; to be measured in a browser before anything is changed).
- [ ] Delete the unused Lightsail key pair in the first AWS account (the one no longer used).
      It needs that account signed in: `aws login --profile dealersleft`.
- [ ] **Make the GitHub repository private.** Three things relied on it being public; the first
      still has to change beforehand, or the site breaks:
      - The server fetches its code from GitHub with no credentials (`deploy/install.sh` clones
        and pulls the HTTPS address, and so does `terraform/bootstrap.sh.tftpl` on a new
        instance). It needs a read-only deploy key on the server and an SSH address;
        `repo_url` in `terraform/variables.tf` only accepts `https://` today.
      - Done 6 December 2026: the About page no longer says "The code is open" or links to the
        repository, and its "Removing a Public Result" section (which sent people to the
        repository's issues page) is gone, at the owner's choice, with no other way to ask.
      Copies already cloned or forked while it was public stay where they are.
- [x] **Shared tables did not open on the live site** (found and fixed on the first day). Caddy's
      `encode gzip` compressed the event stream and held it back, so "Host a Table" made the table
      and the page never heard about it. Playing the computer was unaffected, and none of the
      tests go through Caddy. The line is gone from `deploy/Caddyfile`, and `deploy/check.sh`
      now checks a table's stream from outside after each deployment.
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
- [x] **Tripoley: corners bet all at once and in any amount, any next suit, and the last player passed for, 7 December 2026** (asked
      for by the owner; live in df617c6). Rummy Next Suit: Any Suit (the default; the suit just
      played may start the next run) or A Different Suit. Corner Bets: Any Amount (the default) or One Chip.
      The Corner Aces are bet by everyone at once, each on
      the table's turn clock, the cards dealt when all have answered (a game saved mid-round in turn
      carries on). In the rummy, whoever played the last card and lacks the next is passed for.
- [x] **The Daily Flutter, every suit at once, 7 December 2026** (asked for by the owner: it was too
      strict; tested, live by 34c7b6f). Each suit is still picked up in order, Ace to King, but all four
      go along together: the next card of any suit may be taken, so the 2♥ once the A♥ is in,
      whatever the spades have reached. It had been one suit finished before the next was begun.
- [x] **The poker hands guide as an icon, and two rules for it, 7 December 2026** (asked for by the
      owner; tested, live by 34c7b6f). The Hand Ranks button is now an icon, a fan of four cards with a
      question mark on the front one (the owner's pick from a sheet of options),  in the top bar
      left of the menu; in Tripoley from the deal until the rummy. Poker and Tripoley each gain Poker Hands Guide (Shown, the default, or Hidden:
      no button at the table) and Your Own Hand (Named for You, the default, or Not Named: the table
      neither names the hand you hold nor marks its cards, and the guide marks none). Not Named is
      kept out of the view the server sends, so it cannot be read from the page; at the showdown
      every hand is named, as at a real table. test/sim.js checks both rules in both games.
- [x] **Hand Ranks on the felt, and no game played out to nobody, 7 December 2026** (asked for by
      the owner; live in 52ddb06). The poker hands button is now Hand Ranks, on the felt beside
      the pot (in Tripoley, under the board until the rummy). A shared table everyone's page has gone
      from stands still instead of the computer playing on, picks up when someone comes back, and
      closes after ten minutes with nobody back; test/room.js checks it, 52 Pickup included.
- [x] **Tripoley on a laptop's short, wide window, 7 December 2026** (found by a player on a Mac;
      live in 52ddb06). The board was centred in the felt whatever the seats, so on a short,
      wide window the seat at the top, its tags and cards ran into it, and it stayed small. On any
      screen wider than a phone it is now the largest board clear of every seat, the corner Aces and
      the rummy sequence (which sits just under it), one size through the deal, placed again once
      drawn for the felt as it turns out. Dragging a corner bet's slider no longer turns its button
      into "Put ,1, on the ,[object HTMLSpanElement]". test/layout.js checks both, in npm test.
- [x] **Tripoley: Fold in the spare-hand bidding, and a tap plays at once in the rummy, 7 December 2026**
      (asked for by the owner; live in ae574e1; outbid computers fold, live in 52ddb06). A player who does not want the spare folds and
      is out of that bidding; once nobody may bid it closes at once. A computer that will not go higher,
      outbid or never wanting it, folds as soon as it is asked. In the rummy a tap on a lit card plays it (and the cards
      below it in a run) on a touch screen too, with no Play to confirm.
- [x] **Bridge scoring: Chicago, duplicate by board, honours and a score sheet, 7 December 2026**
      (asked for by the owner; tested, live by 34c7b6f). The contract figures were checked against
      the Laws of Duplicate Bridge 2017 and the rubber laws (trick scores, overtricks, the
      fourth-and-later undertricks, the bonus for making a doubled contract, game, part-score,
      slam and rubber bonuses, honours) and were all right; every table is now pinned in
      `test/sim.js`. Scoring has two more choices: Chicago (sets of four deals, part scores carried
      towards game within the set, 300 or 500 a game, 100 for a part score on the fourth deal, a
      deal passed out dealt again by the same dealer) and Duplicate, by Board (dealer and
      vulnerability as on boards 1 to 16). Honours: Counted or Not Counted, for rubber and Chicago.
      The default and every saved game are unchanged. Contract Bridge has its own score sheet:
      a rubber above and below the line, Chicago in fours, duplicate deal by deal with running
      totals; checked in the browser at phone width and on a desktop. Left as they were: Chicago's
      second and third deals make the dealer's side vulnerable (Pagat gives the other side as the
      modern way), and a rubber always plays to its end, so the unfinished-rubber bonuses never
      come up.
- [x] **Two decks for Shed and Rummy, 7 December 2026** (asked for by the owner; tested, live by 34c7b6f). A Decks setting, One or Two. Shed now takes two to eight players (six or more need two
      decks) and Rummy two to eight (seven or eight need two). Choosing that many players turns
      Decks to Two by itself and fewer turn it back to One, unless the player set Decks themselves;
      either game may choose Two at any count. The same card twice is handled throughout: played
      together, burning as four of a kind, and on the table the copy tapped is the one that goes.
      Shed's seats on a phone go three along the top and two down each side at seven or eight;
      checked in a browser at 360, 375 and 1024 to 1280 wide. Left out: Hearts (two-deck Hearts is
      rare and changes the scoring), Blackjack (it already has a shoe of 1 to 6 decks), 52 Pickup
      (the name, the score and the daily boards are all 52 cards), Kalooki (already two), and
      Tripoley, Poker, Bridge and Solitaire (one deck is the game). Games saved before have no Decks
      and play on with one.
- [x] **Shed house rules: see-through 8s, lower than 7, 9s, tens, Jokers, four each and jumping in,
      7 December 2026** (from the house-rules review; tested, live by e95b957). Sevens: Next Player
      Goes Lower Than 7 as a third choice. Eights: See-Through, Play on the Card Beneath (an 8 goes
      on anything and is looked through, a 7 beneath it still counting; the challenge is only for
      8s that skip). Change Direction: On Jacks, On Nines or Off, replacing Jacks. Tens: Burn, Not
      on a Picture Card (still on an Ace). Jokers: None, Two Change Direction (see-through as well),
      or Two Next Player Takes the Pile (the Joker then leaves the game: handed on, it went round
      for ever in simulated games); two to a deck, so four with two decks. Cards Dealt: 3 or 4 Each,
      and four each need two decks from five players (Decks follows, as with the player count).
      Jumping In, With the Same Card: four seconds after a play, timed by the table like the
      challenge, for anyone holding the same rank; the next player is not held up, a computer
      player whose turn it is waits, and the window opens only when somebody could jump in (which a
      pause can give away). The old settings keep their values (an 8 or a Jack that is true is
      what it was), both presets are unchanged, and a game saved before plays move for move as
      it did (`test/sim.js`). Power words under the cards follow the rules (See-Through, Give the
      Pile, Reverse under a 9). Checked in a browser at 375 and 1280 wide with two and eight
      players, four each.
- [x] **Poker house rules, 7 December 2026** (from the house-rules review; tested, live by e95b957).
      Two rule sets, 5-Card Omaha and 6-Card Omaha (pot-limit, exactly two of your own), Hole
      Cards up to 6 (six seat seven at most), and pages at `/5-card-omaha` and `/6-card-omaha`
      with link-preview pictures. Five settings, none of them on unless chosen, and a game saved
      before them plays exactly as it did (pinned in `test/sim.js` with marks taken from the
      engine before the change): Ante gains Big Blind Antes for Everyone; Straddle (Under the Gun,
      Every Hand: two big blinds, the straddler acts last before the flop; not heads-up, nor by a
      player with two big blinds or less); Bomb Pots (Every 10 Hands, or Once Round the Table:
      everyone antes two big blinds, no blinds, straight to the flop); All-In Before the River
      (Run It Twice: two boards, each pot halved between them, the second board drawn under the
      first); Running Out of Chips (Buy Back In: staked again, nobody out, the game runs to a
      Length of 30, 60 or 100 hands, and the result is the chips less the buy-backs). Five or six
      hole cards fan closer at the other seats, to take no more room than four. Checked in a
      browser at 375 by 812 and 1280 by 800 (six hole cards with seven players, two boards with
      eight). For the owner to look at: the bomb pot's two big blinds; the straddle skipped for a
      short stack; the second board dealt without burning; the Length setting that comes with
      buying back in.
- [x] **Advanced Rules as cards, 9 December 2026** (asked for by the owner; live from 9 December 2026).
      Shed: every rank shown as a card with its power under it, each power in a colour of its own;
      choosing a card opens a list of what it can do instead, with a line on each, and any power
      may now go on several ranks or none (`ranks` is thirteen letters, one a rank; the earlier
      seven-character tables are still read). Lower Only is a power of its own beside the Same or
      Lower, card by card (asked for by the owner: 7s the same or lower and 6s lower only). Hearts: the whole deck suit by suit with each card's
      points under it, and any card may now score (`points` as "QS13,JD-10"; the earlier seventeen
      numbers are still read; up to 400 characters in a table's options); choosing a card opens a
      stepper and quick values under its suit. The gold button rows gave way to pills. Checked in a
      browser at desktop width and 375 by 812, and against the computer with 5s and 10s burning.
- [x] **Customising the rules, and Advanced Rules, 8 December 2026** (asked for by the owner;
      tested, live from 9 December 2026). Everyday: Rules and Players on the page, the rest under Customise the
      Rules, which counts and lists what differs from the rule set (or the nearest one, for Custom)
      with a Back to (rule set) button; a game without rule sets says how many settings differ from
      its usual rules, with Back to the Usual Rules; headings for the long lists; long hints cut to
      their first sentence and More; seven small buttons to a row on a phone; the lobby and the
      table's menu start their rules with what changed. Advanced Rules, shut at the foot of
      Customise the Rules: Shed's seven card effects on any rank or none (a rank does one thing; a
      card that goes on anything and one that burns are needed), Hearts' points for each heart, the
      Q♠, K♠, A♠ and J♦ (−50 to 50; penalties must outweigh bonuses), a moon worth a set amount,
      and any target from 10 to 1,000. Checked by the engines (`normalise`), so a hosted table gets
      only what can be played; anything set there makes the table Custom, in its name and its
      result. The computer plays both. A game saved before plays card for card as it did, by
      fingerprints in `test/sim.js`; `test/rules.js` plays random Advanced Rules too. Fixed
      alongside, from review: Shed's four of a kind with copying 3s, skips coming round to the
      player who made them, a see-through 8 changing direction; Hearts' computer and the J♦, the
      2♣ holder's moon, minus signs in hand points; Hearts' First Trick hint and When the Moon Is
      Shot wording; Shed's Standard (Wikipedia's) and How to Play text. Checked in a browser at
      375 by 812 and at desktop width, against the computer and at a hosted table (Shed with Aces
      burning; Hearts five-handed with points of its own and Penalty Cards Taken shown). For the
      owner to look at: the name Advanced Rules (Shed already has a rule set called House Rules);
      a moon not tried by the computer with points of a table's own; the target slider's range.
      Penalty Cards Taken, Hands Guide and Your Own Hand are help at the table, not rules: they
      leave a rule set as it is and are not counted as changes. Next: Rummy and Kalooki card values,
      Blackjack payouts (any ratio), Tripoley's paying cards and stakes, Poker's blind levels,
      and a short note of what differs kept with a result.
- [x] **Omaha Hi-Lo, Pineapple and Crazy Pineapple, 8 December 2026** (tested, live by 7064ad5). Three
      Poker rule sets and two settings behind them, neither on in any rule set from before, so a
      game saved before plays exactly as it did (`test/sim.js`). Pot: Split High and Low, Eight or
      Better (half to the best hand, half to the best low of five different ranks eight or under,
      Aces low, straights and flushes no bar; no low, the high hand takes it all; ties quarter it;
      the odd chip to the high half; side pots and both boards run twice split alike). Throw One
      Card Away: Before Any Betting (Pineapple, as Pagat and Wikipedia time it), Before the Flop
      (after the first betting, as some home games play it), Before the Turn (Crazy Pineapple),
      everyone at once. The computer weighs its share of a split pot and throws away the card it
      needs least. Pages at `/omaha-hi-lo`, `/pineapple-poker` and `/crazy-pineapple` with
      link-preview pictures. For the owner to look at: Omaha Hi-Lo pot-limit rather than the card
      rooms' fixed-limit; Pineapple's throw before the first betting rather than after it; all-in
      players still choosing a card to throw.
- [x] **House rules for Tripoley, Solitaire and Bridge, 7 December 2026** (asked for by the
      owner; tested, live by e95b957). Tripoley: At the End (Layout Shared Out, or Played for With a
      Last Poker Hand: five cards each from a fresh deck, the hands shown under the result);
      Sequence Stake (8, 9 and 10; 7, 8 and 9; 6, 7 and 8); The Spare Hand gains Nobody Swaps;
      Layout, Tripoley or Rummoli, the stakes now data, Rummoli's cards as Wikipedia's Rummoli
      article gives them (10♠, J♦, Q♣, K♥, A♠, A♦ with K♦, 7-8-9), with a `/rummoli` page and
      preview picture. Solitaire: Scoring (Time; Standard Points as in Windows; Vegas, $52 a deal
      and $5 a card; Vegas with a running total kept on the device), for one player only: races
      and the Daily Solitaire stay timed. Empty Columns: Kings Only or Any Card, the computer and
      the No More Moves check following it. Bridge: Singapore's Calling Your Own Card (Not
      Allowed, or Allowed: Play Alone, secret until the card is played) and Leading Trumps (Once
      Broken, or At Any Time); Minibridge (No Bidding) as a Contract Bridge rule set: points
      announced, the side with more declares and chooses the contract after seeing the dummy,
      scored as duplicate with nobody vulnerable, 20 each dealt again. Every default is as it was,
      and a game saved before plays on as before. Checked in a browser at phone width and on a
      desktop (Tripoley also in a short laptop window).
- [x] **Rummy and Kalooki house rules, 7 December 2026** (from the house-rules review; tested, live by
      e95b957). Rummy: Aces, Round the Corner (Q K A 2, K A 2 3; thirteen cards at most); Laying
      Off, Only Once You Have Melded (a meld of your own down, earlier or the same turn). Rummy and
      Kalooki: When the Stock Runs Out, Reshuffled Every Time (ten times at most in one hand, so a
      hand always ends; then as the second time with Reshuffled Once). Kalooki, from Pagat's
      Kalookie page: Going Past the Limit, Buy Back In Once (on the highest score still within the
      limit; automatic, as there are no stakes; Pagat allows twice), Adding to a Run, Two at Most
      on One End in a Turn, and Three Cards or Fewer, Must Be Called (the Discard button calls for
      you; a discard made when the time runs out does not, and bars going out next turn). Every
      default is as it was, the engine was checked move for move against the old one on 105 games,
      and a game saved before the settings plays as before (`test/sim.js`).
- [x] **Pyramid and TriPeaks, 8 December 2026** (from the plans; tested, live by 7064ad5). Two new
      games for one to four, each with its own tile, on one shared engine (`engine/patience.js`,
      with `engine/pyramid.js` and `engine/tripeaks.js`) and one table file (`js/patience.js`, which
      borrows `js/ui.js`'s helpers rather than adding to it). Solitaire's tapping, Undo, clock,
      race bars, No More Moves notice and results, a Hint for a game alone, and a Daily Pyramid and
      Daily TriPeaks, each with its own board on the server. Pyramid: pairs making 13, Kings alone,
      the card just turned and the waste's top card both in play (Wikipedia); clearing the pyramid
      wins (Microsoft's rule, Wikipedia's Relaxed Pyramid); Times Through the Stock, Three (BVS
      Solitaire's two redeals, which Pagat links to, and most computer versions), Two or Once.
      TriPeaks: one higher or lower onto the waste, the stock once; King and Ace Next to Each Other
      (BVS, on by default) or Ace Low Only; Scoring by Time or Streaks (BVS: 1, 2, 3... a run, 5 off a
      stock card, 15, 15 and 30 for the peaks). No More Moves is said as soon as it is certain
      (worked out exactly in both games, and checked against a full search in `test/patience.js`).
      The computer plays only on what a person can see. Pages `/pyramid-solitaire` and `/tripeaks`
      with How to Play, tips, questions, structured data, pictures and sitemap entries, and on the
      page of games for one. Checked in a browser at 375 by 812 and 1280 by 800, alone, racing two
      computer players and on the day's deal. For the owner to look at: clearing the pyramid wins
      with cards left in the stock; TriPeaks' ten across are about 35 pixels wide on a phone. Left
      out: dragging cards and a win animation beyond the fanfare. (A game for one is kept to resume,
      as Solitaire's is, since the review.)
- [x] **Rummy 500, 8 December 2026** (from the plans; tested, live by 7064ad5). A new game for two to
      eight on Rummy's engine, as Pagat's 500 Rum page gives it: thirteen cards each for two, seven for
      more; one deck to four players, two for five or more. The whole discard pile is spread, oldest
      first, and any card in it may be taken with every card above it, the deepest going straight
      into a meld or onto one (refused if it would go nowhere; put back until it is down). Melds score
      for whoever lays them and lay-offs for whoever lays them off; at the end of a hand everyone
      scores what they put down less what they hold (aces 15, 1 low in A 2 3); the stock is never
      remade, and drawing from it empty ends the hand; to 500 or more, the highest winning and a tie
      played off. Settings: Play To (250, 500), The Top Discard (Must Be Used at Once, as the books
      have it, or May Be Kept, Pagat's main rule), Going Out (On Any Card, Pagat's, or Only on a
      Discard) and Jokers (None, or Two that are never swapped out). The table lights the cards that
      may be taken, lifts the chosen one with all above it, shows each player's melded points by
      their name and underlines your own cards in the melds. The computer weighs what it could put
      down against what it would hold, the held cards dearer as the hand nears its end, and takes
      from deep only when that beats the stock by a margin. A `/rummy-500` page with How to Play,
      tips, questions, structured data, picture and sitemap entry, and on the pages for two, three,
      four and groups. Rummy, Kalooki and Contract Rummy were checked move for move against the old
      engine on 80 games. Checked in a browser at 375 and 1280 wide. Left out: calling "Rummy!",
      floating, partnerships and 5000 Rummy.
- [x] **Contract Rummy, 7 December 2026** (from the plans; tested, live by e95b957). A new game for
- [x] **FreeCell and Spider, 8 December 2026** (from the plans; tested, live by 7064ad5). Two new
      patience games on Solitaire's table, each its own game and tile, alone or raced on the same
      deal by two to four, with tapping and dragging, undo, a timer, No More Moves, the finish and
      the result. FreeCell (`engine/freecell.js`): Microsoft's deals 1 to 32,000 by the same
      generator, playable by number (deal 1 and 617 checked card for card; 11982, which cannot be
      won, never dealt at random), supermoves, two to four free cells, safe cards home by
      themselves or by hand, a Hint from a best-first solver that gets about 99 deals in 100 out,
      and the computer racing on the same solver. Spider (`engine/spider.js`): two packs in ten
      columns, one, two or four suits, a row dealt only with no column empty, runs King to Ace off
      by themselves, Windows points as a setting (500, a point a move, 100 a run). A Daily FreeCell
      (a shuffle from the date checked by the solver) and a Daily Spider (one suit, a deal the
      computer got out), each with its own board, file and previous days; a FreeCell daily got out
      with a hint stays off the board. Pages `/freecell` and `/spider-solitaire` with How to Play,
      tips, questions, structured data and pictures, on the card-games-for-one page (and a
      FreeCell race on the one for two). Checked in a browser at 375 and 1280 wide. Left out:
      daily pages of their own like
      `/daily-solitaire`, and a Spider computer that plays two or four suits well (it gets few out).
      A game for one is kept to resume, as Solitaire's is, since the review.
- [x] **Five-Card Draw, Seven-Card Stud and Razz, 8 December 2026** (from the plans; tested, live by 7064ad5). Poker without a shared board, as three more Rules on Poker's tile: the room's
      Poker engine is now `engine/stud.js`'s table, which plays these and hands every other game
      to poker.js (a saved Hold'em game plays move for move as before). poker.js gained exports
      and one hook (the street's bet as `betUnit`); the hands and the betting are its own. Draw:
      blinds or antes, one draw of up to three or four keeping an ace (or three, or five), the
      discards reshuffled when the stock runs out, fixed-limit, pot-limit or no-limit. Stud: antes,
      the bring-in from the lowest up card (clubs lowest on a tie), completing, the best hand
      showing first from fourth street, the open pair's big bet on fourth, a shared seventh card
      for eight players. Razz: the lowest hand, the K♠ brings in, the lowest showing first, its own
      hands guide. Fixed-limit only for Stud and Razz. The computer folds poor starting hands,
      draws as players do, and weighs the rest against the cards it can see. A table that fits
      eight seats of seven cards on a phone; pages `/five-card-draw`, `/seven-card-stud`, `/razz`
      with How to Play, tips, questions, structured data and pictures. Checked in a browser at 375
      and 1280 wide, eight players to a shared seventh card. Left out: Jacks or better to open,
      burnt cards, Stud Hi-Lo and Pot-Limit Stud, and the pages for numbers of players.
- [x] **Contract Rummy, 7 December 2026** (from the plans; tested, live by e95b957). A new game for
      three to eight on Rummy's engine, with Kalooki's buying, two packs and Jokers, and Kalooki's
      40-point first meld turned into a check of each deal's contract. Contracts: Liverpool (seven
      deals, Pagat), Shanghai (ten, the commonest list, with Pagat's scores where they differ: Joker
      50, ace 15, one Joker a meld, ace high only) or Jamaican Kalooki (nine, ASAJ 2025: nine cards
      rising to sixteen, runs of one contract in different suits, Jokers never discarded, the
      stock only once down, more melds after the contract). The contract is laid in one turn,
      exactly as asked, the sets of different ranks; Liverpool's last deal goes out all at once with
      no discard; three buys a deal with a penalty card, none once down; two packs up to four
      players, three to six, four to eight. The computer plans its contract by an exact search,
      buys and takes only what brings it nearer, and lays off once down. Pages `/contract-rummy`,
      `/liverpool-rummy` and `/shanghai-rummy` with How to Play, tips, questions, structured data,
      pictures and sitemap entries, and on the pages for three, four and groups. Checked in a
      browser at 375 and 1280 wide with three and eight players. Left out: Jamaica's moving a Joker
      to the end of a run, and a `/jamaican-kalooki` page.
- [x] **Gin Rummy, 7 December 2026** (asked for by the owner; tested, live by 34c7b6f). A new game for
      two, against the computer or a friend: the upcard offered to the non-dealer then the dealer,
      knocking with 10 or less, gin for 25, undercuts, laying off, the hand drawn at two stock
      cards, and the game to 100 with the game, box and shutout bonuses. Settings: Play To (100,
      150, 250), Big Gin (31), Oklahoma and an undercut bonus of 25 or 10. A page at `/gin-rummy`
      and one for Oklahoma Gin at `/oklahoma-gin`, with How to Play, tips, questions, structured
      data and link-preview pictures, both in the sitemap. Not yet seen on a real phone.
- [x] **Hearts house rules and five players, 7 December 2026** (from the house-rules review;
      tested, live by e95b957). Every Hearts rule in the review, each a setting that starts as the game
      always played, in both presets: Moon Scoring gains Whichever Is Better for the Shooter (the
      others take the points unless that makes one of them the winner, alone or sharing, then the
      shooter takes them off; chosen for them); Leading Hearts gains Once a Heart or the Q♠ Has Been
      Played; A Tie for Lowest (Shared Win, or Play Another Hand); Reaching the Target Exactly (No
      Effect, Score Halved, Score Back to Zero: half the target rather than Pagat's fixed 50, so it
      holds at any target); Heart Values (1 Each, or Face Value: Spot Hearts, hearts 2 to 14 and the
      Q♠ 25, with the moon counted from the cards, never a fixed 26) and Play To 250 and 500; Shooting
      the Sun (Off, or Counts Double: every trick scores the moon twice, and a hand where the moon
      ends play goes on while the shooter has every trick); Ten of Clubs (Ordinary, or Doubles the
      Taker's Points, whatever they scored, after the moon and the J♦). Five players: the 2♦ and 2♣
      out, ten cards each, the 3♣ leads, passing across turned into two places left then two right
      (Left, Right, Two Left, Two Right, Hold), and Pagat's eight-hand pattern as a choice; the seats
      checked in a browser at 375 by 812 and 1280 by 800. The computer players pass and throw high
      hearts sooner at face value, treat a doubling 10♣ as a small penalty card, and try to take a
      trick off a player going for the sun. A `/spot-hearts` page with its preview picture, and
      Hearts on the page for groups. test/sim.js checks each rule, and that a game saved before
      them (options without them) plays move for move as before. Not checked: a whole five-player
      hand to its end in the browser, and the end-of-hand lines for the sun, a tie and the target
      exactly, which were only checked through the engine.
- [x] **Blackjack's house rules, Free Bet Blackjack and Pontoon, 7 December 2026** (from the
      house-rules review; tested, live by e95b957). Blackjack now has Rules: Casino Blackjack (the game
      exactly as it was, and what every game and every set of rules saved before plays), Pontoon,
      Free Bet Blackjack or Custom, and new settings: Doubling After a Split; Splitting Once or Up
      to Four Hands; Split Aces One Card Each, One Card Each and May Split Again, or Played as Normal
      Hands; Splitting Tens, any two or the same rank only; Five-Card Charlie, off, at evens or at
      2 to 1; Surrender Off, Late or Early (a step before the dealer looks, as insurance is); Side
      Bets, Perfect Pairs (25, 12 and 6 to 1) or 21+3 (100, 40, 30, 10 and 5 to 1), a second bet
      of 10 to 50 chosen above the bets; eight decks; Blackjack Pays 2 to 1; Ties With the Dealer;
      Standing only on 15 or more; Free Bets (free doubles on a hard 9 to 11, free splits but for
      tens, the dealer's 22 a push); the dealer's two cards both face down; and Buying Cards instead
      of doubling. Split hands are called First to Fourth, and four of them fit a phone's width.
      Pontoon is those settings together, with British words at its table (the Banker; Twist,
      Stick, Buy; a pontoon and a five card trick) and its own page at `/pontoon` with How to Play,
      tips, questions, structured data and a preview picture; a Pontoon table's drawer tells
      Pontoon's rules. Kept from Pagat: the banker wins ties, both banker's cards face down and
      checked for pontoon, sticking on 15 or more, buying until the first twist (no bought fifth
      card that cannot bust, one of Pagat's variations), splitting only cards of the same rank up to
      four hands, and a pontoon or a five card trick paid 2 to 1. Simplified: the computer is always
      the banker (no bank passing on a pontoon); a banker's pontoon takes one stake, not two
      (another of Pagat's variations); the banker draws to 17 like a dealer and has no five card
      trick of its own; a buy is always the first bet again, rather than any amount up to twice it;
      bets go down before the first card is seen; a 21 in two cards after a split is an ordinary 21.
      Spanish 21 was left out: its 48-card shoe needs a basic strategy of its own for the computer
      players, and its rules (a player's 21 always winning, doubling on any number of cards and
      the double-down rescue, five-, six- and seven-card 21 bonuses, the 6-7-8 and 7-7-7 bonuses)
      are a game's worth of new steps, not settings over this one. The computer players play each
      rule: free splits and doubles always, early surrender by the chart, towards a five-card
      charlie on four cards, and against hidden cards a strategy found by playing Pontoon a few
      hundred thousand hands each way; they never take side bets or insurance. Over long runs they
      get back about 99.7% at Casino Blackjack, 98.8% at Free Bet Blackjack and 97.9% at Pontoon.
      `test/sim.js` checks every rule, and that a game with the old options plays card for card as
      before; checked in a browser at 375 wide and on a desktop.
- [x] **Spanish 21, 8 December 2026** (the rule set left out of Blackjack's house rules; tested, live by 7064ad5). Rules gains Spanish 21, after the Wizard of Odds' Spanish 21 page, and five new
      settings make it, each usable on its own: Cards in a Deck, 52 or 48 (Spanish decks, the four
      10s out, the picture cards kept); Doubling, Any Number of Cards (one card more, after any
      number taken, a split hand included); Double-Down Rescue (a doubled hand short of 21 may then
      stand or be given up, the first bet lost and the double taken back); Your 21, Always Wins
      (against the dealer's 21 too, and a blackjack beats the dealer's blackjack); and Bonuses on 21
      (five cards 3 to 2, six 2 to 1, seven or more 3 to 1; 6-7-8 and 7-7-7 3 to 2, 2 to 1 in one
      suit, 3 to 1 in spades; not after doubling). With them the set has late surrender, splitting
      to four hands, Aces included, split Aces played as normal hands, the dealer looking for
      blackjack, and the dealer hitting a soft 17, as at most tables (Stands is a setting); six decks,
      as every new game has, or eight. Chosen between versions: the bonuses are not paid on a split
      hand, as at most casinos, though the Wizard says the game was meant to pay them (about 0.01%);
      the suited 7-7-7 super bonus against a dealer's 7 is left out, a fixed 1,000 or 5,000 dollars
      with an envy bonus for the table, which chips worth nothing cannot carry, and worth about 0.03%;
      no redoubling. The computer players play the Wizard of Odds' two Spanish 21 charts, by the
      number of cards in the hand and with the 6-7-8 plays (not on split hands, where nothing is
      paid), and rescue a doubled 12 to 16 against an 8 or more and a doubled 17 against an Ace; they
      split suited 7s against a 7, which the Wizard hits only for the super bonus. Over 16 million
      flat-bet hands each way they get back about 99.2% of their first bets with the dealer hitting a
      soft 17 and 99.6% with it standing, against the Wizard's 0.76% and 0.40% house edges with the
      super bonus. The table says Rescue, Take Back and the bonus by name (Five-Card 21, 6-7-8 in
      Spades), and its drawer tells Spanish 21's rules; a page at `/spanish-21` with How to Play,
      tips, questions, structured data and a preview picture. Every other set, and a game saved
      before this, plays card for card as before: `test/sim.js` checks each rule and the charts,
      plays games saved without the new options against the same games with them off, and plays
      Spanish 21 in its long run; a fingerprint of 200 seeded games across every other rule set was
      the same before and after.
- [x] **Poker hands, best to worst, 7 December 2026** (asked for by the owner; live in df617c6). A button above your cards in Poker and Tripoley's poker opens the hands in
      order with an example of each, your own marked; Short-Deck's order where it differs.
- [x] **Claim, passes, No More Moves, the Daily Flutter and a countdown, 7 December 2026** (asked
      for by the owner; tested, live by 34c7b6f). Hearts and Bridge offer Claim on your lead only when
      your cards must take every trick left, from what you can see; the tricks are given at once and
      the hand claimed with is shown. Tripoley's rummy has Pass for a card you do not hold (everyone
      passing stops the run), and a run stopped by a card already played says so. Solitaire says
      No More Moves (a setting, on by default, always on for the daily) with Undo Last Move and
      Give Up. 52 Pickup counts 3, 2, 1, Go before the clock starts; the Daily Flutter (Kings
      first, picked up a suit at a time, Ace to King) has its own board; a previous day opens to
      show that day's fastest and a button to play it.
- [x] **Tripoley corners paid in the rummy, any-card leads, and taps that light, 7 December 2026**
      (asked for by the owner; tested, live by 34c7b6f). A Corner Ace is taken by a bettor who plays
      that Ace in the rummy, not by whoever is dealt it. Rummy Leads: Your Lowest Card of the Suit
      (the default) or Any Card. On a touch screen the game tiles, the tip link and the Results
      sort buttons light only once a tap is confirmed (the browser's click, which a scroll never
      sends), and a tile opens a tenth of a second later so the light is seen; with a mouse,
      hover lights them as before. Tried at phone size in the browser, not on a real phone.
- [x] **No-limit poker in Tripoley, and one way to choose an amount, 7 December 2026** (asked for
      by the owner; tested, live by 34c7b6f). Tripoley's Poker Betting has No-Limit, the default for a
      new game: any bet up to what the shortest stack still in can match, raised as often as
      anyone likes; Fixed Bets and Any Amount to a Limit stay. Every bet and bid (Poker, Tripoley's
      poker, the spare hand) uses the same control: a slider; Min, ½ Pot, Pot, Max; a row of steps
      (chips in Tripoley, big blinds in Poker); and the move's button.
- [x] **Tripoley hearts paid in the rummy, and the rummy played by hand, 6 December 2026** (asked
      for by the owner; both new settings, both on by default). Hearts Stakes: Paid When Played
      in the Rummy (a stake goes to whoever plays its card; K♥ with Q♥ to whoever plays both, the
      8-9-10 to whoever plays all three of one suit; a card left in a hand or the spare wins
      nothing) or Paid to Whoever Holds Them (as before). Rummy Play: Play Each Card Yourself
      (ten seconds for each card or lead, timed by the table like Shed's challenge window; too
      slow and the chance is missed, as the owner set out: the card stays in the hand and the run
      stops, or the lead passes to the left; cards that follow on may be played together) and a
      third setting, Rummy Order: Anyone Can Jump In (the default: the table names the card wanted,
      not its holder, runs no turn clock for it, and a miss names nobody; a card in the spare hand is
      asked for the same way and left to time out, so its place is never revealed) or In Turn or Automatic (as before). A game saved before this plays on as it
      was. Tested in `test/sim.js` and checked in the browser against the computer at phone width;
      not at a shared table.
- [ ] **Search engines (asked for on 6 December 2026).** Getting the new site found on Google and
      the others. There from the start: a description, a canonical address, link-preview tags
      with a picture, a `robots.txt` that allows everything but `/api/`, and an `<h1>` on the game
      list (the logo, named "Dealer's Left"). The easy wins, done on 6 December 2026 (tested in
      `test/server.js`, live by 34c7b6f):
      - [x] A `sitemap.xml`, named in `robots.txt`, both written with the site's address.
      - [x] A longer page title ("Dealer's Left: Free Card Games Online, No Sign-Up"), a title for
        each screen, structured data (`WebSite` and `WebApplication`), and a no-JavaScript
        paragraph naming the games.
      - [x] Shared result pages (`/?r=` and an id) are marked `noindex`; the table addresses are
        `#` addresses, which search engines do not treat as pages of their own.
      Still to do:
      - [ ] Add the site to Google Search Console and Bing Webmaster Tools (owner: each proves
        the domain with a DNS TXT record, which goes in through Terraform like the other records;
        then submit `https://dealersleft.com/sitemap.xml`).
        Google: the verification TXT record is live (7 December 2026, `aws_route53_record.verify`
        in `deploy/terraform/main.tf`); pressing Verify and submitting the sitemap is the owner's.
        Bing: its verification CNAME (a name of its choosing pointed at verify.bing.com,
        `aws_route53_record.verify_bing`) is live too, the same day; pressing Verify is the owner's.
      - [x] A page of its own for each game that a search engine can read without running the
        script (6 December 2026, tested in `test/server.js`, live by 34c7b6f). Every game had been
        drawn by the script at `#/game` addresses, which Google treats as one page, so "play
        Tripoley online" had nothing to land on. Now each game is at `/tripoley` (`/52-pickup`
        for 52 Pickup), sent with its own title, description and canonical address and with the
        game written into the page: what it is, how many play, How to Play and links to the other
        games. The game list links to each, and all are in the sitemap. The words live in
        `engine/guide.js`, shared by the page and the server; Poker, Hearts, Bridge and 52 Pickup
        were given How to Play for it, which now shows at their tables too.
      - [x] SEO pass against the owner's checklist (7 December 2026, tested, live by 34c7b6f): pages
        for six ways of playing (`/british-hearts`, `/singapore-bridge`, `/solitaire-race`,
        `/daily-solitaire`, `/pot-limit-omaha`, `/short-deck-poker`), with the app showing their
        How to Play and starting with their rules; Play With Friends and Set Your Own Rules on every
        game page; `VideoGame` and breadcrumb structured data; 301s from other spellings of an
        address; `lastmod` in the sitemap. Invite links were checked to need no sign-up.
      - [ ] Outreach (the owner's): Pagat's places-to-play lists, Show HN, Curlie, AlternativeTo,
        r/WebGames, and links to dead Flash and Java card games. Drafts were written, nothing sent.
      - [x] Second SEO pass (7 December 2026, tested, live by 34c7b6f): other names (Shithead, Palace,
        Karma, Tripoli, Michigan Rummy, Kaluki, Klondike, Patience) on the pages and in
        `alternateName`; `/omnibus-hearts`; a share picture for each page; IndexNow
        (`deploy/indexnow.js`); the app's game screen has its heading, and the game tiles are links.
      - [x] Third SEO pass (7 December 2026, tested, live by 34c7b6f): Tips for Winning and Questions
        About each game (with `FAQPage` data); the app's game screen keeps the server's sections and
        links (other ways of playing, other games), and the game list links every way of playing;
        `/daily-solitaire` carries the day's date and fastest times. Solitaire's Turning One is now
        Draw One (and Draw Three), the words people search for.
      - [x] Fourth SEO pass (7 December 2026, tested in `test/server.js` and in a browser, live by 34c7b6f): pages for card games by number of players (`/card-games-for-one`, `-two`,
        `-three`, `-four`, `-groups`), each saying how every game that suits that number plays
        with it, sent without the app and linked from the game list and from each game's page;
        a page for a page not found (status 404, `noindex`, links to every game) where there was
        two words of plain text; titles carrying the name people search for (Texas Hold'em Poker,
        Shed (Shithead), Klondike Solitaire, Tripoley (Michigan Rummy), Kalooki (Kaluki), Black
        Maria), every title 60 characters or fewer and every description 160 or fewer (the game
        list's was 181); structured data tidied to schema.org's rules (the site one `@id`
        everywhere, `playMode` as schema.org's own addresses, an `Offer` on the web application);
        and the game list's heading, the logo, has the site's name in words. Checked and left as
        they are: one `h1` and heading order on every page, `robots.txt`, canonical addresses and
        301s, no web fonts, scripts at the end of the page and named by fingerprint, no layout
        shift as the app takes over (measured in the browser), no `<img>` without words. hreflang
        does not apply: the site is in one language.
      - [ ] After a few weeks, read Search Console for what people search to find the site and
        what it fails on.
- [x] **Shareable results, 6 December 2026.** Every result has a Share button; a public game has
      its own page (`/?r=` and its id) with a link preview naming the winner and everyone's score,
      and the end of a public game shares that link. Games against the computer or at private
      tables are only in the players' browsers, so they go as words with the game's link. Tested
      in `test/server.js` and in a browser at phone width; live by 34c7b6f, and the previews not yet
      seen in a real messaging app.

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
- [x] **Blackjack and Solitaire.** Built 6 Dec 2026 (`engine/blackjack.js`, `engine/solitaire.js`),
      live the same day. Blackjack: one to five players against a computer dealer over a set number
      of hands, with Double, one Split to a hand, optional Surrender, and settings for the decks,
      soft 17 and what a blackjack pays; the score is chips ahead of the stake. Solitaire is
      Klondike, turning one card or three, played by tapping (a card goes where it can; with two
      places to go they light up), with Undo and Finish. For one player the game is kept on the
      device as it is played and can be resumed; for two to four it is a race on the same deal,
      each on their own cards, with a bar for each player's cards home (first to finish wins,
      else the most cards home, else whoever got there first). Tested in `test/sim.js` (rule checks with rigged
      shoes and deals, undo round trips, whole games by the computer) and played in a browser at
      desktop and phone sizes. Left out of Blackjack: splitting twice (insurance was added on 6 Dec). Solitaire's cards
      can be dragged as well as tapped (pointer events, so mouse and touch alike; tried with a
      mouse and with made-up pointer events in a desktop browser, not yet with a finger on a
      real phone). The link-preview picture (`deploy/og.svg`, `og.png`) names all ten games.
- [x] Phone fixes, 6 Dec 2026, live the same day: the turn clock stays inside a name plate (on
      its own line on a phone); tiles and buttons take their hover colour only where there is a
      pointer that hovers, and a pressed colour on touch; in Shed the other players' cards are as
      large as the screen allows (36 to 44px wide for two or three players on a phone, 28 to 36
      for four or five; they were 26), with the pile moved down to make room; the line under the
      logo on the front page is gone.
- [x] **Rummy and Kalooki.** Built 6 Dec 2026 as one engine (`engine/rummy.js`; `engine/kalooki.js`
      is the same engine with the other rules). Rummy is the basic game as Pagat gives it; Kalooki
      is the British game from Pagat's "Kalookie in Britain". Tested in `test/sim.js` (rule checks
      and whole games with every card counted after each move) and played against the computer in
      a browser at desktop and phone widths. Not yet played at a shared table or on a real phone.
      Choices made in the build, for the owner to confirm: Rummy allows any number of melds in a
      turn and reuses the discards once; Kalooki by default ends when the first player passes 150
      (playing on to the last player is a setting), has no stakes or buy-ins, does not limit how
      many cards go on one end of a run in a turn, and does not make players call their last
      cards. The computer player never holds cards back to go out in one turn.
- [x] **Ready for a sudden crowd** (6 Dec 2026). The site's files are served from memory, already
      compressed; a finished table everyone has left closes after a minute; a full server closes
      the table deserted longest instead of refusing a new one; a Daily Scatter run the server
      cannot host is played on the device; per-address allowances fit an office behind one
      address; the day's board and the table list are cheap however busy it gets; `/api/status`
      shows how the server is doing. Measured before and after: see "A sudden crowd" in
      [DEPLOY.md](DEPLOY.md). Since measured behind Caddy on the live instance (`test/load/live.js`). The instance is
      to be the 1 GB plan (`micro_3_0`: checked with `aws lightsail get-bundles`, 1 GB, 2 vCPUs,
      US$7 a month). The scripts that did the measuring are kept in `test/load/` and run with
      `npm run load`.
- [x] **Computer Speed has three settings** (6 Dec 2026): Normal is a fifth slower than it was,
      Fast is the old Normal, Instant is unchanged.
- [x] **Hands shown face down.** Every other player's hand is drawn as its cards, face down and
      packed tightly, beside the count (in Shed as well, where it shows what is left at a glance).
      The cards the Shed is left holding are laid out overlapping at the end, so a very large hand
      no longer pushes the Game Over panel off the table.
- [x] **A logo** (6 Dec 2026): the pack with its top card dealt to the left, beside the name in
      engraved capitals. The letters are outlines, so it looks the same on every device. It lives in
      `js/logo.js` (drawn inline, there with the first paint); the script that drew it is in the
      history, `design/logo-build.js` at commit 474477b. The favicon is the same pack without the name, drawn bolder (four thick
      cards, a heavier diamond) so it still reads at tab size. The link preview picture (`og.png`)
      carries the logo too, lists every game (ten since Blackjack and Solitaire), and is 100 KB
      where it was 678 KB. LEFT was first spaced wide under DEALERS; since 6 December it is
      closed up to the same spacing and set in a little from the left edge (owner's choice
      from three), in `js/logo.js` and the preview picture alike. The same day the name gained its
      apostrophe, Dealer's Left, in the logo and wherever the site says it. And its alignment:
      on a phone the logo sits in the middle of the page (it sat at the left with a gap beside
      it; owner's choice from four), and on wider screens it starts exactly where the first
      tile starts. The domain, the
      repository and the service keep `dealersleft`.
- [x] **The list of games, five across.** Ten tiles sit 5 and 5 on a desktop (the page is 860
      wide there). Where the count does not divide into even rows, the short last row is
      centred: 4, 4 and 2 on a tablet. Two columns on a phone, as before.
- [x] **One name per table.** Joining with a name somebody at the table already has is refused,
      and the player is asked for another; the same browser coming back is still let in, and a
      computer player in the lobby gives its name up to a person who wants it.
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
        miss a go). It is never one of a four of a kind and it breaks one up: a burn needs four
        of the same card strictly in a row (the owner's ruling of 6 Dec 2026, replacing the
        earlier one that a 3 among them did not stop the burn).
      - 7: the next player plays a 7 or lower. 8: the next player misses a go. Jack: play
        changes direction (with two players it does nothing extra).
      - Several 8s or Jacks together each count. After a burn the same player goes again.
      - Before play everyone may swap hand and face-up cards; the dealer's left plays first.
      - Stuck on your face-up cards: you take the pile and the face-up cards you tried (several
        of one rank can be tried together).
      - Play goes on until one player is left: the Shed.
      Checked in a browser against the computer at desktop and phone widths, and at a shared
      table with a second person. Not tried on real phones.
      Details the owner did not rule on at first and confirmed on 5 Dec 2026: two 8s with three players
      come back round to the player; face-up cards cannot be added to the last cards from a hand.
      Added 6 Dec 2026 at the owner's request, as a setting that is on in House Rules: a missed
      go can be challenged. The skipped players get ten seconds in which one may play an 8 or
      a 3 of their own. The builder's reading of what the challenge does, open to correction:
      play carries on from the challenger as if the card had been played in turn, so the miss
      passes to whoever follows them, who may challenge in turn; the players skipped before the
      challenger stay skipped. A skipped player can let it go early; a 3 only challenges where
      3s copy what a card does. The server does the timing (`test/room.js`). Checked in a
      browser against the computer (challenge, let go, time running out); not at a shared table.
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
      Tested in `test/sim.js`; played against the computer in a browser, and at a shared table
      with a second person (a computer's swap and a person's swap announced to both, the partner
      revealed, the face-down hand shown at the end). The owner confirmed these details on
      6 Dec 2026. Not tried on a phone.
- [x] **Table polish asked for by the owner on 6 Dec 2026.** Shed: a burn flares up; cards in
      the hand that do something carry a word beneath them (Neutralise, Copy, Lower, Skip, Burn,
      Reverse; not in a hand big enough to need several rows); with the hand gone, the face-up
      or face-down cards to play are lit up and "Your Turn" sits where the hand was; after a
      pick-up the cards tried (or the card that could not be beaten) are held up in the middle
      and then stay beside that player until their next move. Every game: the dealer's marker
      says "Dealer". Tripoley: the layout is drawn as the round board, the Pot in the middle
      and the other eight stakes in a ring. All checked in a browser against the computer at
      desktop width (the Tripoley board at phone width too); none on a real phone.
- [x] **Tripoley rules corrected, 6 December 2026**, checked against Pagat ("Tripoli", the
      three-in-one family) and Card Game Heaven's Tripoley page, which agree on these. After a
      Michigan run stops, the next lead is any suit but the one just played (it had been the
      other colour, a variant Pagat advises against); the lead passes left from a player with no
      other suit, and if nobody has one the deal ends with nobody out, each player putting a chip
      in the Kitty for each card held (before, the same player could lead anything). Tied poker
      winners: the one nearest the dealer's left starts the rummy. Still simplified on purpose,
      as the owner chose on 5 December: one fixed bet size with at most two raises (the sources
      let players bet any amount up to an agreed limit, with no cap on raises), no auction of the
      spare hand, and the layout shared out at the end instead of played for with a last poker
      hand. `test/rules.js` (new) plays every rule setting of every game to the end.
      Same day, at the owner's request: everyone antes the nine stakes at the start of each deal
      (this always happened; the table now shows a "+n" on each stake and says so while waiting),
      and the corner Aces were reworked so every player in turn, from the dealer's left with the
      dealer last, may put one chip on any corner or pass.
- [x] **Five missing rules added as settings, 6 December 2026** (owner's go-ahead), each off or
      unchanged by default. Rummy: two wild Jokers. Kalooki: buying the discard a player passes
      over, with a penalty card from the stock. Hearts: the Jack of Diamonds taking 10 off, and a
      moon scored as the shooter going down instead of everyone else going up. Blackjack:
      insurance and even money against a dealer's Ace, and the European no-hole-card dealer (a
      dealer blackjack then takes doubles and splits; the computer plays it more cautiously).
      Contract Bridge: rubber scoring (games of 100 below the line, honours, vulnerability by
      games, the 700 or 500 rubber bonus, a game of 1, 2 or 3 rubbers). Tested in `test/sim.js`
      and `test/rules.js`, and checked in the browser against the computer at phone width; not
      at a shared table. The computer does not yet bid with a part score in mind at rubber
      bridge, and never takes insurance (correct play).
- [x] **Four more asked for on 6 December 2026.** Tripoley: the dealer may sell the spare hand
      at auction (a setting, Dealer May Swap or Sell; bids from the dealer's left, a pass is
      final, the buyer pays the dealer and swaps unseen, and an unsold hand leaves the dealer
      free to swap or keep), and poker bets of any size up to a limit of 5, 10 or 20 (a setting;
      a slider with Min and Max, still a bet and two raises at most). Hearts: the computer shoots
      the moon with a strong enough hand and stops a player shooting it, leading high hearts,
      winning a trick with points in it when it can and holding penalty cards back; a greedy
      shooter got the moon in about 34% of hands against the old computer players and about 5%
      against the new, and ordinary play scores the same (6.68 points a hand against 6.64).
      A player named You no longer reads "You Discards": the verb and "Their" are put right in
      the prompt line and the Log. Shed: once you are out and only computer players are left,
      Finish the Game Now plays every remaining turn at once. Tested in `test/sim.js` and
      `test/room.js`, and checked in the browser against the computer at phone width; not at a
      shared table.
- [x] **Tripoley corner Aces** (built 6 Dec 2026 to the owner's go-ahead; a setting, off by
      default). Before the deal each player in turn, the dealer last, may put a chip on any one
      of four corner Aces (at first only the dealer chose and the others matched); a bettor dealt that Ace (after the dealer's keep or swap) takes the
      corner, otherwise the chips stay; leftovers are shared out at the end. On a narrow screen
      the corners sit in the corners of the table instead of the board. Checked against the
      computer at desktop and phone width; not at a shared table, not on a real phone.
- [x] **More asked for by the owner on 6 Dec 2026.** Tripoley shows which of its three games is
      on (Hearts, Poker, Rummy) above the prompt. Hearts: a glass-breaking sound when hearts are
      broken (made in the page, no audio file; checked that it is produced once and does not
      clip, but not listened to), the Queen of Spades alone is the spade penalty in both presets
      (K♠ and A♠ are a setting), a Left, Right, Hold passing pattern, and no Across patterns
      offered with three players. Hands are ordered low to high, with a High to Low switch and
      Sound on/off under Your Settings in the table menu. Sharing a result opens the phone's own
      share sheet on iPhone and Android (HTTPS only, so not over a home network; untested on a
      device), and the lobby has Share Link beside Copy Link. Lobby buttons wrap instead of
      clipping, and the table code box has correction, completion and spell-checking off.
      Later the same day: the cards passed to a Hearts player, ringed in blue for the first
      trick, now carry a line saying so and who passed them (the owner's table could not tell
      what the rings meant); and Hearts rules saved as Custom with the K♠ and A♠ penalties
      (made from the old British preset) are reset once to the Queen of Spades alone.
      Also: on a touch screen a second tap on a lifted card puts it back, and only the Play
      button plays it (people tap again to deselect). Hearts has a Penalty Cards Taken rule
      (Points Only, or Cards Shown): shown, the hearts and other penalty cards each player has
      taken in the hand lie face up beside them, the player's own at the near edge of the
      table. Both checked against the computer at desktop and phone width. And a default
      Hearts rule, confirmed by the owner as ending the hand (not the game): the moment one
      player has taken every penalty card the hand stops and is scored as a moon; a table can
      have it played out instead.
      The cards passed in Hearts are no longer ringed in blue: for the first trick a line
      above the hand reads "You Were Passed" with the cards as small icons and who passed them.
      The tip link is in three places, each kept to one line (smaller type on a narrow
      screen): one button in the footer ("Enjoying the games? Show your appreciation" and a
      coffee cup), the About page (a few words in the first person, button "Buy Me a Coffee")
      and beside the Game Over buttons ("Show Your Appreciation: Buy Me a Coffee"); all three
      stay hidden until TIP_URL is set.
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
working name, Card Table, to Dealer's Left. The rest is kept for reference.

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

## Fixed After Review (9 December 2026), tested, live from 9 December 2026

- Settings review: the More in a long hint runs on in its sentence; each rule set says what it is, and Bridge no longer describes Minibridge for all three; Custom is a state, not a button; the changes box lists only what changed in Shed's cards and Hearts' points, and a gold dot marks each changed setting; Hearts says where its everyday points went; a 2 not dealt for three or five players counts for nothing in the editor's totals; quick taps on a stepper in the lobby all count, and the players see the result, not each step; Shed's What the Cards Do is the card grid (with which other cards have each power, and Move Here for the only card that goes on anything or burns); Hearts' editor sits under the deck, a suit at a time on a phone, with more quick values and moon steps; Play To has Other in place of a slider; ordinary cards no longer look disabled; games without rule sets show the players and decks and put the rest under Customise the Rules; Rummy's settings have headings; a chosen choice is cream, not gold; Shed's settings that follow the card that skips, reverses or copies read the new thirteen-letter cards correctly (they had read the old seven-character places since 9 December).
- Site audit: names people search for (/klondike, /texas-holdem, /black-maria, /contract-bridge, /minibridge, /shithead and some forty more) go to the page that is here under its own name, /privacy to About and Privacy and /results to the Results; a favicon.ico for browsers and crawlers that ask for one, and an icon for Add to Home Screen, drawn from favicon.svg by deploy/icons.js; every face-up card on the felt is named to a screen reader, a card played to a trick with who played it; sitting down at a table puts the keyboard focus in your hand; Contract Rummy's and the groups page's titles fit in a search result.
- Rules on a game's page: its rule sets and players are shown above the Play button, to choose from there, with custom rules saying what they changed ("House Rules, with 1 change: Cards Dealt"), and Customise the Rules for the rest. A tapped choice stays where it is on the screen when the page is drawn again: the list of what changed, growing above it or appearing with the first change, had moved the page under the finger as if it scrolled (on the New Game page and in the lobby).
- Taps that keep still, after the owner's iPhone: a tapped setting is found again in its own group and line (rows of the same buttons, one for each suit; words that change when chosen; Move Here), the page is held at its height while it is drawn again and then keeps only the room at its foot it needs (Chrome on an iPhone, on WebKit, scrolled a page that got shorter a moment later, after the correction), and so do Hearts' card points and Shed's card powers when a card is chosen or put back; a game's page shows the rules as the New Game page does, Customise the Rules shut beneath the rule sets and players and opening where it is, not a gold link to another page with a second Customise the Rules to open (Change Rules on a way of playing's page opens them on the New Game page, brought up the screen). Hearts' card points say the same words whatever a card is worth (a penalty, and a bonus that comes off and plays no part in the moon), and the hand's total always gives both its penalty points and its bonuses, so that nothing below moves as a value crosses nothing. Show Previous Days on the Daily Scatter keeps its own section still instead of jumping to the Daily Flutter's button of the same name, and each daily's list of previous days opens and stays open on its own. The score sheet test allows a Tripoley game that ends early, with one player left with chips.
- **Seven-Card Stud: Open Pair on Fourth Street, 9 December 2026** (asked for by the owner, from the review's open question): Small or Big Bets (the default, Robert's Rules: every bet and raise small or big until a big one is made), The First Bet Sets the Size (some card rooms: a small first bet keeps the raises small) or Small Bets Only. Tested in `test/sim.js`.
- **Daily Deals page, 9 December 2026** (asked for by the owner, who did not like the dailies on the front page): `/daily`, every daily game a card with today's time, streak and the day's fastest, Play and Past Days; the front page has a Daily Deals link beside Results, and its row keeps the daily tiles on a phone only (wider, only games to carry on). Tested in `test/server.js`.
- **TriPeaks: Undo a Stock Turn, 9 December 2026** (asked for by the owner): Not Allowed by default and always on the Daily TriPeaks (a turned stock card stays turned, and the moves before it with it, so the next card cannot be peeked at and undone for free), or Allowed, as before. Tested in `test/patience.js`.
- **Every daily counts down, 9 December 2026** (asked for by the owner: "a common theme across the dailies"): Daily Solitaire, FreeCell, Spider, Pyramid and TriPeaks count 3, 2, 1, Go with the cards covered, as 52 Pickup's scramble does, and the clock starts on Go instead of at the first move, so nobody studies the deal off the clock. One `COUNT_MS` in engine/cards.js for all of them.
- Copy audit, the words: decks, never packs; Undo with Undo Last Move (Z) as its tooltip; Change Players or Rules in place of Back to Lobby; five-card trick; Hold’em with a curly apostrophe; whoever has gained the most chips wins; tile lines without full stops (their preview pictures drawn again); Bridge's and Solitaire's Scoring explain only the choice made; Hearts for three to five on the two-player page; empty tables and results say what to do next; one home tagline, the same before and after the page loads.
- Fifth review, Bridge: the computer opener answers partner's negative double of an overcall up to the two level (it passed, leaving it in for penalties); a takeout doubler's 1NT now shows 18 or more (a 14-point doubler with a 4-4 major fit had bid 1NT and been raised to 3NT); a long suit of the responder's own is no fit with an opener who has shown none of it.
- Fifth review, Blackjack: a 6 to 5 blackjack pays in whole chips (50 paid 60.000000000000014).
- Fifth review, Hearts: with one card costing points, Reaching the Target Exactly is off, as a game could never end.
- Fifth review, Contract Rummy: a table's contract that is not one of the game's own shows as Contract Rummy in the open tables and the lobby, not as code.
- Fifth review, clean: Customise the Rules, Shed, Hold'em and Omaha, Draw, Stud and Razz, the rummy games, Tripoley and 52 Pickup, and the patience games.
- Site review: Back at a table opens Leave This Game? (sitting down adds a history entry; a reload there opens the game's page or the invitation), and the in-page back buttons step back rather than piling up entries; focus goes to each new page's heading, now an h1 on every page; invitation links are `/?t=CODE`, previewed as "Join Paul's Hearts Table", with the game, host and seats on the invitation (`/api/table`, rate-limited like guessing codes) and a closed table said at once; a game's page deals against the computer in one tap with the last rules (Change Rules and Host a Table beside it), shows the logo in its bar and a facts line; a row of links under the home tagline, a second tagline, shorter tiles on a phone, and a foot with About and Privacy, Results and the tip link ("Enjoying the Games? Buy Me a Coffee"); `/about` written by the server and in the sitemap, saying every daily board and everything the browser keeps; each sitemap page has its own date; "1 Pt" and "2 Hr 47 Min"; the home page's preview title; label-styled lines under headings; How to Play and the other long words load after the page (engine/guidetext.js).
- Patience review: Solitaire, FreeCell and Spider size their cards by the height as well as the width (a phone on its side shows the whole board; up to 130-wide cards on a big screen), with one step down every column that spreads out where there is room; Spider's corners larger on a phone; Solitaire shows Pass 2 of 3 and The Stock Is Used Up, a tap on a foundation only picks its card up, Finish comes as soon as the rest can play out (stock included), and Cards Go Home (by hand, the default, or by themselves) is a setting; Hint in Solitaire and Spider, and none on any daily deal (a hinted daily stays off the board); FreeCell sends an Ace showing at the deal home (new deals only) and says when a run is too long for the free cells; cards that cannot go shake; the win's flourish holds the result five seconds at most; No More Moves sits low on the felt; keys Z, Space or D, and H; Really Give Up? clears on any tap; FreeCell's hinted cards no longer drop 10 pixels (the site's .hint style).
- Table review: the controls keep their height through a phase (a greyed "Waiting for Ada" Play button on touch screens in Hearts and Bridge, Bridge's bid box greyed on others' calls, Tripoley's rummy row with an Auto-Pass switch); Poker and Stud show each seat's last action, Total Pot with main and side pots, a winner's banner and the cards that played lit, and Stud what the up cards show; Rummy lays off several cards at once, outlines the cards that lay off, shows the hand as melds, captions each meld and lists what happened since your turn (one meld a row on a phone); Blackjack says why each hand came out as it did, with Rebet and big Hit and Stand; Gin's deadwood after the best discard; Bridge reads "Bertie's 3♦ Doubled", lists how the score was made, shows all four hands after a deal and lays dummy out in suit columns on a phone, and Minibridge's picker gives each target's level and tricks; Hearts says what each player took, outlines the cards passed in and shows the target; Shed's Ace says which cards go on it, face-up cards carry their power word, the swap is explained and the face-down cards are in the result; 52 Pickup's shouts on a dark pill and a big haul stacked on a phone; panels opaque, red suits red on gold buttons, room above the hand for a lifted card, the phone top bar keeps the game's name.

## Fixed After Review (8 December 2026), tested, live from 9 December 2026

- Second review, Hearts: no moon with fewer than two cards that cost points; with points of a table's own a moon always goes to everyone else, and a set moon outweighs the bonus cards (each had let games go on for ever); the computer no longer throws the J♦ under a winning card or onto a would-be shooter's trick; rules saved as Custom only for Penalty Cards Taken match their rule set again.
- Second review, Shed with Advanced Rules: a card copying the value only, on a moved card that goes on anything, is just that card; the burning card follows a goes-on-anything picture card where tens never go on picture cards; the settings' wording no longer names the 8, 3 or 10 once effects move; the rules summary says when copying is of the card only and how low the lowering card sends.
- Second review, Poker, Stud and Draw: two short all-ins in a row that add up to a full raise let the player who bet raise again (one who called the first still may not); "Completes to" only for a raise to exactly the whole bet; the straddle's raise in fixed-limit is three big blinds.
- Second review, Blackjack: a lost free-split hand says Free Bet Lost, not Push; Both Cards Face Down turns insurance off, so Pontoon stays Pontoon; a split J and K is "a Pair of Tens"; the insurance hint says a blackjack is paid in full where a 21 always wins.
- Second review, Tripoley: in Rummy Order, once everyone has passed the run stops at once (Paul's call: the card must be in the spare hand, and waiting out a card nobody can play wastes time), and the hints and How to Play now say so instead of claiming a spare card always times out; under an old spare-hand sale the first to bid is the first player still in the game; the ante on each stake counts only the players whose chips reached it; the Running Out of Chips texts say bets are capped at the shortest stack.
- Second review, Customise the Rules: Draw, Stud and Razz are measured against their own usual rules, not Hold'em's (Back to no longer turns them into Hold'em); a setting hidden by another (Hearts' moon rules with the moon off, Shed's stacking with no jokers, Pontoon's insurance) no longer stops the rules matching their set; which game it is (Singapore Bridge, Shanghai Rummy, Rummoli) is not a change and Back to keeps it; Blackjack's decks count as a change; games without rule sets are no longer called "(Custom Rules)" in the open tables and results; Hearts' Penalty Cards Taken has its default again, under Help at the Table; a hosted table naming a rule set it does not play, or any other name, is Custom; option values such as "constructor" no longer stop 52 Pickup, Contract Rummy or Hearts.
- Second review, Stud and Rummy: the only player who can still bet is not made to bring it in against nobody; the open pair's bets after a short all-in say Bets or Raises; the computer's starting hands and the shared seventh card described as they are; a timed-out Rummy turn taken back shows in the "while you were away" list; Rummy 500 says when a discard would leave no card to throw; the README says only Kalooki puts a taken discard back on a timeout.
- Third review, Hearts: the computer no longer throws the J♦ under a higher diamond on a trick worth nothing (it wins with the higher one), leads it into higher diamonds, or plays it onto a would-be shooter's trick.
- Third review, Shed and Rummy: How to Play at a table with card effects moved points to Card Effects instead of naming the 2s and 10s; a 10 under Not on a Picture Card no longer goes on a value-only copy of a picture card that goes on anything; Kalooki no longer lets a player throw back the discard just taken (only a twin already held); the two-deck Rummy text says neither the card taken nor its twin may go straight back.
- Third review, Customise the Rules: the host's Change Rules panel in the lobby edits the rules as set, not as tidied, so Minibridge goes back to Contract Bridge, Shed's House Rules survive a round trip through the Eights, and 52 Pickup and Singapore keep their settings; Hearts points that leave no moon hide the moon settings, and the changes list shows rules as played; rules saved as Custom that a rule set covers once hidden settings are left out load as that set; a made-up rule set name at a Blackjack table is Custom.
- Third review, Stud and Draw: with nobody left to bet against, the log says so and no Bring-In is shown; in Draw with blinds the computer no longer folds a big pair to a single raise; How to Play wording.
- Third review, Bridge: a second bid with partner silent or near-blank is read as about 19 points at most, not 23 (a 3-point partner no longer bids game over the opener's 2NT); a two-level bid over partner's 1NT overcall is a sign-off, as over an opening; a weak-two opener or a player answering partner's takeout double is not forced to bid 2NT, and a takeout doubler does not bid a new suit like a responder.
- Third review, Poker and Solitaire: "Completes to" only for a raise to the whole bet, not an all-in short of it; a comment in Solitaire's look-ahead no longer hides part of its position key (no change in play).
- Fourth review, Bridge: a 2NT answer to partner's 1NT is an invitation again, not a sign-off (a 17-point 1NT bids 3NT); a two-level sign-off over the computer's 1NT no longer forces it to bid 2NT when the opponents bid.
- Fourth review, Hearts: the computer ducks the J♦ only under a trick worth more than the 10 it takes off, and never to a would-be shooter (the 10♣ in the trick included).
- Fourth review, Customise the Rules: a table setting changed in the lobby (Who Can Join, speed, time limit, Start With 3 Players) sends back the rules as the host set them too, not as tidied, so round 3's lobby fix holds.
- Fourth review, Shed: How to Play says a 10 may not go on a picture card at some tables.
- Fourth review, Kalooki: the twin already held may go even after a copy of it was melded that turn; the rule on throwing back the discard taken is in the README and How to Play.
- Fourth review, Poker: the "while you were away" summary words a completion as the log does, and a Stud bring-in too short to complete who goes all-in is logged as a bet, not a raise.
- Bridge, the computer's bidding: two of a suit over partner's 1NT is a sign-off, and the opener passes it (it had read it as 10 points and bid 3NT on about 21 between the hands); no-trump targets count high cards only; a suit slam needs 31 high-card points between the hands and a grand 35; six of a major plays in the major, not 3NT; a passed hand's raise shows 11 at most; an opener with 18 or more bids again over the opponents, and 16 or more doubles an opening bid whatever the shape.
- Bridge, after a second review: doubles up to the three level read as takeout on both sides; the opener's reopening double is answered, and a redoubled takeout double is run from; a penalty double of 1NT is left in; a game-level new suit or a pull of 3NT reads as to play; slams need 32 high-card points between the hands (36 for a grand); a forced rebid only when partner bid again after us; a hand void in the suit led no longer ruffs partner's winner.
- Singapore Bridge for three: a player who swapped never calls a partner card from the face-down hand, their own old one.
- Minibridge: a minor fit without the points for five plays 3NT with 25 to 28 points, not a one-level part score.
- Rubber score sheet: a passed-out deal no longer leaves a blank row below the line.
- Solitaire: No More Moves looks further in Kings Only too (cards brought down from the foundations, columns emptied for a waiting King); about 1 notice in 25 had come on a deal that could still be played. The look-ahead treats columns as interchangeable and never moves a whole bare column to an empty one, so it finishes in a few milliseconds and no longer gives up (and misses a stuck game) at its limit.
- Resume: giving up a fresh, untouched deal no longer deletes the game kept on the device.
- Text: who declares in Bridge, the Chicago passed-out deal, Minibridge's tie order, Spider's dealing with fewer than ten cards out, Pyramid's passes chosen by a player alone too, and the patience pages no longer speak of a host for settings a player alone chooses.
- [x] Blackjack: a shoe that runs dry mid-hand is the discards shuffled, leaving out the cards on
      the table (one deck and five players dealt a card already showing in about 12 of 8,000 hands).
      Basic strategy: 11 against an Ace hit with 4+ decks where the dealer stands on soft 17; the
      no-double-after-split pair changes; with the dealer hitting soft 17, soft 19 v 6 and soft 18 v
      2 doubled and 15 and 17 v Ace surrendered. Free Bet: a dealer's 22 is logged and shown as a
      push, the Game Over line names Free Bet Blackjack, and its drawer has its own How to Play
      (from Blackjack's guide entry; no page of its own). "an Eight-Card 21". Hints: surrender with
      no hole card comes before the dealer's second card; Your 21 Always Wins except against a
      dealer blackjack; no even money where a 21 always wins; Pontoon's page says to choose 1 deck.
- [x] Rummy, Kalooki and Contract Rummy: a turn that runs out of time with cards down that cannot
      stay (a first meld short of the 40, part of a contract, a loose Joker) puts them back and
      plays the turn out from the stock in the same move, so it costs one strike, not two; with
      Kalooki buying, the card put back is no longer offered round (the quiet turn skipped its
      discard); and the card thrown for a quiet player is never a Joker while another can go.
- [x] Rummy 500, Going Out Only on a Discard: a discard that could go down only with every card
      left (5♠ 6♠ with the 7♠ on top) is no longer lit or taken by the computer, and the table
      says why it is refused.
- [x] Gin Rummy: as Pagat scores it, the higher total after the game and box bonuses wins, by the
      difference, even over the player who reached the target (the box bonuses could leave them
      lower, 700 to 774, yet named the winner); equal totals are a draw. The panel, the log, the
      result and the guide say so.
- [x] Contract Rummy's guide: aces high only in Shanghai; only a player a passed-over discard could
      help is offered it.
- [x] Poker, fixed-limit: a short all-in bet or raise no longer reopens the betting or counts
      towards the cap (it was judged after the chips went in, when every all-in looked full); the
      half-bet rule, and completing a short all-in bet. No raise cap once only two can act.
- [x] Poker: Short-Deck with three or more hole cards (Any) ranks a hand with both a flush and a
      full house as the flush; with two flushes in ten cards or more, the better one counts.
- [x] Poker, Stud and Draw: a folded player's dead money in the last side pot is shown and logged
      as won, and only the part above everyone else's stake as given back.
- [x] Poker, Stud and Draw: with Buy Back In, the blinds (stakes) stop doubling once the big blind
      (small bet) is a quarter of the starting chips; said in the hint.
- [x] Stud and Razz: a short bring-in no longer lets others in for less than the bring-in; a
      bring-in player all-in from the ante passes the bring-in on; open-pair raises may be small
      or big until a big bet (no more two identical Bet buttons); odd chip by highest (Razz:
      lowest) card by suit.
- [x] Stud and Draw computer: raises or completes strong starting hands (it almost never did at a
      full table) and does not fold them to a single bet.
- [x] Text: Your Own Hand hint for Poker, the Real Money FAQ with Buy Back In, Draw's deck-runs-out
      FAQ (folded hands go in too), the stock log line, and Draw's top bar showing the bets.
- [x] Tripoley: chips never go below nought. A player short pays what they have (the ante, the
      cards left, the Kitty when nobody goes out); fixed bets and bets to a limit are capped at the
      shortest stack still in, as No-Limit was; no corner bet with no chips; a player with no chips
      sits out the poker. One player at nought no longer freezes No-Limit betting for the rest of
      the game (it did in 267 of 400 four-player games by deal 12). New setting, Running Out of
      Chips, as Poker's: Out of the Game (default, and for saved games) drops a player with no
      chips from later deals and ends the game once one player has chips; Buy Back In stakes them
      again, the game won and recorded on chips less buy-backs (Net Chips).
- [x] Tripoley: the holder of the card wanted can no longer Pass on it (a hand-made request ended
      the run at once); playing it is compulsory, as Pagat has it.
- [x] Tripoley: Rummy Next Suit has a third choice, The Other Colour (Wikipedia's Rummoli), set
      when Rummoli is chosen under Layout and by the /rummoli page.
- [x] Tripoley text: At the End says tied last hands share; the held stakes are paid once any
      bidding for the spare is over; a capital after every colon in the rummy prompts and logs.
- [x] 52 Pickup: alone (and a day's scatter) is one throw, Length hidden, so the time on the
      result card, the share text and the best kept on the device is the whole game's, and nothing
      says "Your First Time on This Device" between throws; a game of several throws is won in all
      their times together.
