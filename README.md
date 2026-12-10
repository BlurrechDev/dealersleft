# Dealer's Left

Poker, Hearts, Bridge, Rummy, Rummy 500, Gin Rummy, Contract Rummy, Kalooki, Tripoley, Shed, Blackjack, Solitaire, FreeCell, Spider, Pyramid, TriPeaks and 52 Pickup in the browser. Play against the computer, or host a table and
share a link with people on the same network. Plain HTML, CSS and JavaScript; the server is one Node file
with no dependencies.

## Playing

The front page is the list of games, with a row of links under the tagline (Join With a Code,
Results, About and Privacy) and a foot with the same links and the tip link. Choosing a game opens
its page, where **Play Against the Computer** deals at once with the rules last chosen. Above it are
the game's rule sets (American or British Hearts, House Rules or Standard Shed, every kind of poker)
and the players, as on the New Game page, with **Customise the Rules** shut beneath them, opening
where it is (a way of playing's own page, as /british-hearts, shows its rules in a line instead,
and Change Rules opens them on the New Game page, already open and brought up the screen). **Host a Table for Friends** sets up
a shared table with them, and the open tables are listed to join (private ones take a code). A name
is only asked for when you host or join a shared table, and no two people at one table can have the
same one.

**Back and the address bar.** Sitting down at a table adds an entry to the browser's history (the
table's link for a shared table, `#/hearts/play` for a game against the computer), so the browser's
or phone's Back button at a table opens Leave This Game? instead of leaving the site; leaving steps
back out of that entry. A reload at `#/hearts/play` opens Hearts' page; at a table's link, its
invitation.

**A game against the computer is kept.** Every game played here against the computer (twelve deals
of Tripoley, a Bridge rubber, Hearts to 100, a race at Solitaire) is kept on the device as it is
played (`ct.hearts.save` and so on in the browser's storage), so a phone that throws a tab away in
the background, a reload or Back loses nothing: the game's page offers **Resume Your Game**, with a
line saying how far it had got ("Tripoley · 4 Players · Deal 5 of 12 · Left 2 Hours Ago"), and
carries on with the cards, the computer players, the score sheet and any race's clock as they were
(time away is not counted). It is written a few seconds apart at most, and at once as the page goes
out of sight. Leaving such a game asks nothing and says Your Game Is Saved. A new game of the same
game takes its place once a move is made in it; finishing it clears it. A daily deal is not kept
(with a server it is the server's; without one it is played as before, and lost if left). The in-page back buttons step back through history when they go where the page came
from, so Back afterwards leaves the site rather than returning to the page just left. After any
change of page the focus goes to its heading.

**Screen readers, contrast and touch.** At a table, a screen reader is told what changes: the cards
the others play and who takes the trick, new lines of the log, a notice that goes up, and the line
above your hand, a few at a time a moment after the table settles, with cards read as words ("West
Plays the Queen of Spades"). It comes from one live region outside the app (`#say`), as the screen
is drawn afresh on every change; a patience game's moves and 52 Pickup's scramble say nothing.
Words on the bare felt are lighter than on the page (`--muted-felt`, `--gold-felt`), at least 4.5
to 1; under a finger everything to press is at least 44 pixels tall; and with reduced motion
nothing pulses or glows. The game's name in the table's bar is its heading, and the foot of the
page sits after `main`, not in it.

**On your own, against the computer:** open `index.html` in a browser. Nothing else is needed.

**With other people:**

```bash
node server.js
```

Open the address it prints. Choose a game, press **Host a Table for Friends**, and share the link
(or the six-letter code) shown in the lobby. Anyone on the same Wi-Fi or LAN can join from a phone,
tablet or computer. Set `PORT` to change the port (default 8377); the other settings, which matter
on a public site, are listed at the top of `server.js` and in [docs/DEPLOY.md](docs/DEPLOY.md).

For friends in the same room, the lobby shows the table's code large enough to read out across it
and the link as a QR code for a phone's camera (drawn by `js/qr.js`, our own small encoder). On a
phone, **Share Link** is the main button, with **Copy Link** beside it.

In the lobby the host:

- picks the game and every rule (the same options as solo play),
- sets the table **Private** (link or code only) or **Public** (listed under Open Tables for
  everyone using that server),
- adds computer players, or starts and lets the computer fill the empty seats,
- can start a four-seat game with three people where the game allows it (Hearts, Singapore Bridge),
- decides what happens if a player leaves or goes quiet: **Computer Replacement** on or off, a
  **Turn Time Limit** (off, 30 seconds, 1 minute, 2 minutes), and whether running out of time means
  **Play for Them** or **Treat as Left**. Bidding in Bridge and calling a big bet in Poker get twice
  the limit.

If someone leaves or drops out mid-game, everyone is told and the seat is labelled: with replacement
on the computer plays for them until they return; with it off the game waits, and the host can hand
the seat to the computer. The computer only plays for somebody while someone is still at the table:
once every page has closed or lost its connection the game stands still, picks up again when
someone comes back, and is closed after ten minutes with nobody back (pressing Back as the last
player closes it at once). Opening the table again in the same browser takes the seat back. A player
who lets the clock run out three times running is treated as having left until they press
**I'm Back**. A player who comes back is shown what the computer played for them (While You Were
Away). A table everyone has left is closed.

Tables in play are saved when the server stops and picked up when it starts again, so a restart or
an update does not end anyone's game: the pages reconnect by themselves.

**Results.** The Results page lists finished games. Games at public tables with two or more
people are kept by the server (in `data/results.jsonl`, or wherever `DATA_DIR` points) and shown to
everyone; they survive restarts and updates. So do the boards of the Daily Scatter, Daily Flutter, Daily Solitaire, Daily Pyramid, Daily TriPeaks, Daily FreeCell and Daily Spider (`data/daily.jsonl`, `data/daily-flutter.jsonl`, `data/daily-solitaire.jsonl`, `data/daily-pyramid.jsonl`, `data/daily-tripeaks.jsonl`, `data/daily-freecell.jsonl`, `data/daily-spider.jsonl`). Every other game, against the computer or at a
private table, is kept only in the browser of each person who played.

The page puts each day's games under a heading (Today, Yesterday, then the date), one card to a
game: the players in the order they finished, each with their place and score. At the top are
Public Games or Your Games, and under them a drop-down list to show one game or all of them (our
own list, not the browser's: arrow keys move through it, Escape or a tap elsewhere shuts it).
Your Games opens with **Your Record** at each game played here, the most played first: "12 Played ·
5 Won · Best 23 Pts". Best is the fastest at the patience games and 52 Pickup alone, the most ahead
at Blackjack, the lowest score where low wins and the highest where high does; Poker, Tripoley and
Shed have none. The same line is on each game's page, under its facts. It counts the games this
browser keeps (the latest 200), and says so once there are that many.

**Carry On and Today.** On the front page, under the row of links, someone who has played before
sees a row of small tiles: every game in progress to resume, and **Play Again** with the last game
played against the computer and its rules; on a phone, every daily game too, with today's best time
(a tick) or Not Played Yet, and its streak, the row scrolling sideways. Wider, the dailies are left
to the Daily Deals page and the row is only for carrying on. A first visit has no row.

**Daily Deals** (`/daily`, linked in the row of links on the front page). Every daily game on one
page, a card each: today's best time (a tick) or Not Played Yet, its streak, the day's fastest and
how many have played, **Play**, and **Past Days** (the game's own daily page, with the whole board
and earlier days). One column on a phone, two or three wider. The server writes the page as the app
draws it (the bar, the line under it, a card for each daily in the same order, `order` in
`DAILY_DEALS` in `engine/guide.js`, with a Play link, `#/daily/freecell`, and Past Days), with how
the daily games work and each one's own sentence under the cards for searching, and it is in the
sitemap. The day's boards go out in the page as data (`<script type="application/json" id="boards">`),
which the app reads as it starts: its first drawing is the page already there, and it asks for no
board and draws nothing twice. Boards asked for together later (coming to the page from the game
list) are drawn together, once. Each daily game's part of a page, on its own page and its game's,
ends with **All Daily Deals**, and the page of games for one links there too. Leaving a daily game
begun on Daily Deals leads back to it, at the top (one begun on its game's page, to the top of
that), and the Leave box says what is true of a game for one: the run ends and is not kept, and
the same deal can be started again. Added 9 December 2026 at the owner's request; on a phone the
dailies stay on the front page's row as well, where the owner found them handy.

**Daily streaks.** Each daily game counts the days running it has been played on the day, on this
device, to today or, while today's is still to play, to yesterday: "5-Day Streak" beside its name
on the game's page and on Daily Deals. A previous day caught up from its list keeps its time but is a
gap in the run. The share line of a daily says the place on today's board and the streak:
"Daily Solitaire, 9 Dec 2026: I got every card home in 3:41.2 and 120 moves, 4th of 27 on today's
board, on a 5-day streak. It is the same deal for everyone today. Beat that."

**Sharing a result.** Every result has a Share button, and so does the end of a game. A public
game has a page of its own at `/?r=` and its id, which is the link that goes with it: the page
shows the result with Play, Share and All Results, and a link to it previews as "Bertie Won at
Tripoley" with everyone's score. Those pages are marked `noindex`, so search engines leave them
out. A game against the computer or at a private table is only in the players' browsers, so it is
shared as words ("Bertie won a game of Tripoley with 268 chips at Dealer's Left.") with the
game's link. A link to a public game stops working once the server no longer keeps it (the most
recent 2,000 are kept), and the page then says so.

**Invitations.** A table's link is the site's address with `?t=` and its code (`/?t=ABCDEF`; older
`#ABCDEF` links still work). The server writes that page's link preview ("Join Paul's Hearts Table",
how many are seated, the game's picture) and marks it `noindex`; the page opens the invitation, which
says the game, whose table it is and how many are seated, and a line on what the site is, and says at
once if the table has gone. A typed code that is no table is said at once too, before a name is
asked for. `GET /api/table?code=` gives a table's game, host's name and seats; a code not found costs
from the same per-address allowance as joining an unknown table, so codes cannot be guessed cheaply,
and once it has run out an invitation's preview stops looking.

**About and Privacy.** `/about` is written by the server as a plain page (no app), from `ABOUT` in
`engine/guide.js`, which the app also draws at that address, and the two are set out alike (the bar
with the chevron and the small logo leading to the game list, the page's name as its heading, a
sheet for each part, the list of games and the foot): what the server keeps (names at a table,
public results, every daily board, tables in play, that somebody is playing the computer, network
addresses briefly) and what the browser keeps (choices and rules, table preferences, results, a
patience game in progress and the Vegas total, best times, the seat key). It is in the sitemap.

**Search engines.** The server answers `robots.txt` with a `Sitemap:` line and `sitemap.xml`
with the site's address (both use `PUBLIC_URL`, or the address the page was asked for). The page
names itself "Dealer's Left: Free Card Games Online, No Sign-Up", carries structured data (a
`WebSite` and a `WebApplication`), has a no-JavaScript paragraph naming the games, and each screen
sets its own title ("Play Rummy Online, Free · Dealer's Left").

**Each game's own page.** Every game has an address of its own: `/poker`, `/hearts`, `/bridge`,
`/rummy`, `/shed`, `/blackjack`, `/solitaire`, `/freecell`, `/spider-solitaire`, `/pyramid-solitaire`, `/tripeaks`, `/tripoley`, `/kalooki` and `/52-pickup`. The
server sends the page itself there, with that game's title, description, canonical address and
link-preview tags, and with the game written into the page where the app will go, as the app draws
it, sheet for sheet: its name and line from the game list, how many can play, New Game with its
buttons, Join a Table, How to Play, tips, questions, playing with friends and links to the other
games. A search engine reads all of that without running a script; the app then starts and draws
the same page in its place, so nothing moves (`node test/server.js` checks the shapes; the
positions were measured in a browser at 375, 768 and 1280 wide with scripts blocked and then on).
The game list is written in the same way: the logo, the row of links, a tile for each game (set out
by `.gamegrid.pre` in the style sheet as the app sets them, a short last row centred), the box for
a table's code and the sheet of other pages. Join With a Code, a button in the app, is a link to
that box until the app starts, `#join-with-a-code`: an address with hyphens, which the app cannot
take for a table's code as it once took `#friends`. What only the browser knows (a record, a game
in progress, rules chosen before, open tables) the app adds as it starts. All of these
addresses are in `sitemap.xml`. The words come from one file, `engine/guide.js`, which the page
also uses for the game list and for How to Play at the table (every game has How to Play now,
including Poker, Hearts, Bridge and 52 Pickup). With the server behind the page, going to a game
puts its own address in the address bar and its Share link uses it; opened from disk, a game is
still `#/tripoley`, and `#/tripoley` addresses keep working everywhere.

**Pages for ways of playing.** Twenty-eight ways of playing that people search for by name have pages of
their own, written the same way, among them `/british-hearts`, `/omnibus-hearts`, `/spot-hearts`, `/singapore-bridge`,
`/solitaire-race`, `/daily-solitaire`, `/pontoon`, `/spanish-21`, `/pot-limit-omaha`, `/5-card-omaha`, `/6-card-omaha`,
`/short-deck-poker`, `/five-card-draw`, `/seven-card-stud`, `/razz` and `/oklahoma-gin`. Each is only a way the game really
plays, with its own How to Play, a line saying which setting to choose, and a link back to its game;
the app shows the way's name and How to Play there, and Start a New Game opens with its rules
chosen. Every game and way page also says how to play with friends (a private table link, no
download or account) and which rules a host can set, links to its game's other ways and the other
games, and carries breadcrumb structured data and the game typed as both `VideoGame` and
`WebApplication` (free, in any browser; no ratings, as there are none to give). Other spellings of an address
(`/Tripoley`, `/tripoley/`, `/index.html`) are sent on to the one address with a 301, and every
entry in `sitemap.xml` has a `lastmod`: each page's own, the day its words last changed. A
fingerprint of what each page says (title, description and the words written in, not its files'
fingerprints, nor the lists of other games many pages share, so adding a game changes only the pages
that really say something new) is kept in `DATA_DIR/page-dates.json` with the day it was first seen.
The game list's structured data names the site by its other names (`alternateName`: Dealers Left,
dealersleft.com) and who makes it, an `Organization` with the logo (`apple-touch-icon.png`).

**The New Game panel in the page.** The rules under New Game (the rule sets, the players, and
Customise the Rules shut beneath them) are the app's own to draw, from `SCHEMA` in `js/app.js`,
and the Play button sits under them. So that the button is in its place before the app starts, the
server writes the panel into the page from `panels.json`, which holds what the app first draws
there for every game's page and way of playing's, for a visitor who has never been. It is drawn by
`node deploy/panels.js` (Node 22 and Google Chrome, no packages: it runs the site on a spare port
and opens each page): run it again after changing a game's rule sets, its numbers of players or
the words about them, or adding a game or a page, and commit the file. `node deploy/panels.js
--check` says whether it is out of date. A panel out of date does no harm but the one it was made
to prevent: the app draws its own and the page moves by the difference.

**The long words load last.** How to Play, tips, questions, descriptions and the rules a host can
set are in `engine/guidetext.js`, apart from the names and lines in `engine/guide.js`. The page
does not load it with the other scripts: the app does, once it has drawn the page and the browser is
idle, or as soon as a screen needs words it does not have (another game's page, the rules at a
table), and draws that screen again when they arrive. The server names it, with its fingerprint, in
`data-words` on the page's body. A game's page meanwhile shows the words the server wrote into it,
read from the page before the app draws over them, and is not drawn again for them. The server and
the tests get them through `engine/guide.js` at once. (The engines and `js/ui.js` still load on
every page: the rules settings read every engine's defaults and rule sets as the page starts.)

**Other names.** A game known by other names says so (`aka` in `engine/guide.js`): Shed is also
Shithead, Palace and Karma; Tripoley is Tripoli and Michigan Rummy; Kalooki is Kaluki and Kalookie; Contract Rummy is Liverpool Rummy and Shanghai Rummy; Rummy 500 is 500 Rum and Pinochle Rummy;
Solitaire is Klondike and Patience; Hearts is Black Lady; Blackjack is Twenty-One. The names are in
the page's description and an "Also Known As" line, on the app's game screen too, and in the
structured data as `alternateName`. In the app a game's screen has its name as the page's heading,
and the game list's tiles are links to each game's address, so they open in a new tab like any link.

**Tips, questions and the page as drawn.** Every game's page has Tips for Winning and Questions
About it, a heading for each question, the questions in `FAQPage` structured data too (`tips` and
`faq` in `engine/guide.js`; a way of playing without its own has its game's). The app replaces the
page the server wrote as it starts, and search engines read the page as drawn, so the app's game
screen says all the same things (tips, questions, Play With Friends, Set Your Own Rules) and has the
same links, to the game's other ways of playing and the other games, and the game list links every
way of playing. The links are real addresses, opened in place when clicked.

**A page for each daily game.** `/daily-solitaire`, `/daily-pyramid`, `/daily-tripeaks`,
`/daily-freecell`, `/daily-spider`, `/daily-scatter` and `/daily-flutter` (variants with `daily`, the
board's name, in `engine/guide.js`) each have their own title, description, How to Play (the 3, 2, 1,
Go countdown included), questions, preview picture and a link from their game's page, and the day's
date and fastest times written in (the server's day, UTC), so each says something new every day; the
sitemap gives them today's `lastmod` and `changefreq` daily. Their Play button, `#/daily/freecell`,
opens the day's game; the daily's own section comes first on its page, written by the server as the
app draws it (and on its game's page, after New Game), with the day beside Today's Fastest and the
board in the page as data, as on Daily Deals. Their breadcrumb data runs Dealer's Left, Daily
Deals, the game.

**Card games by number of players.** For people who know how many are playing but not which
game, `/card-games-for-one`, `/card-games-for-two`, `/card-games-for-three`, `/card-games-for-four`
and `/card-games-for-groups` (five to eight) say how each game that suits that number plays with
it (three-handed Hearts takes out a 2 and deals seventeen each; Singapore Bridge for three has a
face-down hand to swap for), each with a link to the game's page (`HUBS` in `engine/guide.js`).
They are sent without the app, as there is nothing on them to play, under the same bar as the
app's pages: the chevron and the small logo lead to the game list. (The page that says there is no
such page has it too.) They are in the sitemap, carry `CollectionPage` and breadcrumb structured data, and
are linked from the game list and from each game's page (the ones that game is on). Under each game
they list its ways of playing that suit that number (Pontoon and Spanish 21 under Blackjack, the
Omaha and Stud pages under Poker; on the page for one, all of them, the daily games too), so every
way of playing is on at least one; Rummoli has a section of its own on the page for groups.

**Titles, and a page for a page not found.** A game's title carries the name people search for
where it differs ("Play Shed (Shithead) Online, Free", "Play Tripoley (Michigan Rummy) Online,
Free", "Play Klondike Solitaire Online, Free"); every title is 60 characters or fewer with the
site's name, and every description 160 or fewer, which `test/server.js` checks. An address with
nothing at it that looks like a page (`/nosuchgame`, `/a/b/c`, `/x.html`) is answered with a page
saying so, status 404 and `noindex`, linking every game, way of playing and number of players; a
missing file (`/js/x.js`) is still two words of plain text.

**Share pictures.** Each game and way of playing has its own link-preview picture, `og/<page>.png`
(the game's name, its line and its cards on the felt), so a link to `/tripoley` shared in a chat
shows Tripoley; the game list keeps `og.png`, the logo above every game's name and the daily deals.
They are all drawn by `node deploy/og.js` (Node 22 and Google Chrome, no packages) from
`engine/guide.js`, `og.png` from `deploy/og.svg`, which it writes too: run it again after changing a
game's name, line or cards, or adding a game or a page.

**Icons.** `favicon.svg` is the tab icon. `favicon.ico` (for browsers and crawlers that ask for
that file whatever the page says) and `apple-touch-icon.png` (Add to Home Screen) are drawn from it
by `node deploy/icons.js`, also with Google Chrome: run it again after changing `favicon.svg`.

**Other addresses.** Names people search for or link to (`/klondike`, `/texas-holdem`,
`/black-maria`, `/shithead` and more) are sent on for good to the page that is here under its own
name, from `ALIASES` in `server.js`; `/privacy` goes to `/about`, and `/results` to the Results.
The www name goes to the bare one in a single redirect, from plain HTTP too (`deploy/Caddyfile`).

**IndexNow.** Search engines that take IndexNow (Bing and others, not Google) can be told at once
that pages have changed: after a deployment that changes what the pages say, run
`node deploy/indexnow.js https://dealersleft.com`. It sends every page in the live sitemap. The key
is in `indexnow.txt`, served at `/indexnow.txt`; it is meant to be public.

**Who is playing.** Each game's tile on the first page says how many of its tables are open and
how many people are playing it against the computer ("3 Playing Solo"), so the place does not
look empty when nobody happens to be at a public table. A game against the computer is played in
the browser, so the page tells the server while one is on screen: `POST /api/solo` every half
minute with the game and a random mark made when the page loaded and kept nowhere. The server
holds the marks in memory only and forgets one not heard from for 75 seconds (or at once when
the page says it has stopped). A game nobody has touched for ten minutes is a page left open,
not somebody playing: the page says it has stopped, and speaks again at the next touch or key.
A phone shows one tab at a time and stops the others, so the game
is never in front while the list of games is being looked at: as its tab is hidden the page says
so once (`away`), and the server counts it for five minutes more. To these the server adds the
tables it hosts that have one person at them, which is how a Daily Scatter or Daily Solitaire run
is counted, for as long as the player's page is connected and for five minutes after the
connection closes with the game unfinished; a table where nothing has been done for ten minutes
is not counted either. The counts come with the list of open tables (`/api/rooms`), which a
page showing the game list asks for every ten seconds; a player starting or stopping is in the
list within a second.

**The score sheet.** Games scored a hand at a time (Hearts, Rummy, Rummy 500, Kalooki, Contract Rummy, Bridge, Tripoley,
Blackjack and 52 Pickup over several throws) keep a sheet: a line for each hand, deal or throw
and a column for each player, with the totals beneath. Bridge partners share a column; chips in
Tripoley and Blackjack are shown as won or lost. The sheet is under the standings when a hand or
the game ends (open at the end of the game, behind a button between hands), in the table's
drawer while the game goes on, and behind a button on the game's card on the Results page. The
table writes it as each hand ends from the same totals the result uses, so it always adds up
(`Room.tally` in `engine/room.js`). Poker has none: its hands run to dozens and a stack of chips
is not a score. Games finished before this was added have no sheet.

**At the table (table review, 9 December 2026, not yet live).** The controls under the felt keep
their height through a phase, so the table does not jump: on a touch screen the Play button stays
greyed with "Waiting for Ada" in Hearts and Bridge, Bridge's bid box stays greyed on the others'
calls, and Tripoley's rummy keeps its row of buttons, with an Auto-Pass switch for Anyone Can Jump
In. Poker and Stud show each seat's last action, the total pot with the main and side pots, a
banner for who won each pot with what, and the cards that played lit; Stud says what each player's
up cards show. Rummy lays off several cards at once, outlines the cards in the hand that lay off,
can show the hand as its melds, captions each meld with whose it is, and says what has happened
since your last turn. Blackjack says why each hand won or lost, has Rebet and larger Hit and Stand
buttons; Gin shows the deadwood after the best discard. Bridge reads "Bertie's 3♦ Doubled" (it read
as if Bertie had doubled), lists how a deal's score was made, can show all four hands once a deal is
over, and lays dummy out in suit columns on a phone; Minibridge's picker says what each target
comes to. Hearts says what each player took, outlines the cards passed to you, and shows the
target in the top bar. Shed names the right cards on an Ace, puts the power word on the face-up
cards, explains the swap and shows the Shed's face-down cards in the result. 52 Pickup's shouts sit
on a dark pill, and a big haul on a phone is a squared-up stack with its count.

## The games

Each game has presets, and every rule behind a preset can be changed on its own.

### Customising the Rules, and Advanced Rules (8 December 2026)

The new-game page (and the host's Change Rules in the lobby, which is the same panel) shows a game
with rule sets as its **Rules** and its **Players**, and a game without them its players, decks and
which game it is (Solitaire's Draw and Spider's Suits too); everything else is under **Customise
the Rules**, shut until wanted (`optionsPanel` in `js/app.js`):

- **Rule sets.** Each set says in a line what it is (Pontoon, Razz, Black Maria), under its name
  (`about`). Custom is not a button: rules that match no set show Custom lit after the sets.
- **A chosen choice** is cream, as the pills are; gold is kept for the buttons that start a game.

- **What has changed.** The heading counts the settings that differ from the rule set chosen
  ("Customise the Rules · 2 Changes"), or for Custom rules from the rule set they are nearest
  ("Custom Rules · 3 Changes From House Rules"). Inside, a box lists them, with **Back to House
  Rules** (or American Rules, and so on), which puts every rule back as that set has it and keeps
  the players and decks, and a small gold dot marks each setting that differs. A game without rule
  sets lists its changes the same way, with **Back to the Usual Rules**. Shed's cards and Hearts'
  card points are listed by what changed only ("What 5s Do: Next Player Misses a Go", "K♠: 7
  Points, Was 0"; `advancedDiff`). The players and the decks are not counted as
  changes (except Blackjack's decks, a rule of its shoe), nor is help at the table (Penalty Cards
  Taken, Hands Guide, Your Own Hand), which changes no rule, nor which game it is where a setting
  says so (Singapore Bridge, Shanghai Rummy, Rummoli), which Back to keeps (`changesFrom`,
  `resetRules`). A setting hidden by another (Hearts' moon rules with the moon off) never stops
  the rules matching their set. Draw, Stud and Razz are measured against their own usual rules.
- **Any target.** Hearts' Play To has Other, which opens steps of 5 and 50 from 10 to 1,000.
- **In the lobby.** The host's changes show at once and go to the table once they stop for a
  moment, so quick taps on a stepper all count and the players are not shown every step.
- **Headings.** The longer lists (Poker, Hearts, Shed, Blackjack, Tripoley, Rummy) are under headings:
  Shed's The Cards, What the Cards Do and Play, for instance (`GROUPS`).
- **Shorter hints.** A hint of more than a couple of lines shows its first sentence and a **More**
  button for the rest; one opened stays open.
- **Seven across.** Choices of one or two characters (Players 2 to 8) fit seven to a row at 375
  pixels wide.
- **At the table.** The rules in the lobby and the table's menu begin with what differs from the
  rule set ("Changed From House Rules: Sevens, What the Cards Do"). A table with anything set in
  Advanced Rules is always Custom, so its name, the open-tables list and its result never claim a
  rule set it is not playing: the room makes it so whatever it is sent (`fit` and `styleOf` in
  `engine/room.js`), as the engine does (`normalise`).

**Shed's cards** are a grid under What the Cards Do, open with the rest of Customise the Rules, and
**Advanced Rules** sits at the foot of Customise the Rules, shut, for Hearts' card points. What is set
there goes to the game as options, which the game checks (`checkRanks`, `checkPoints`): a table set
up by anyone plays only what can be played, and options that cannot be are dropped, leaving the
everyday settings. A rule set chosen takes them away; settings that the everyday ones can say as
well are put their way (`canon`), so that the rules can match a rule set again. A game saved
before them has none, and plays card for card as it did (`test/sim.js`).

- **Shed: What the Cards Do.** Every rank, 2 to Ace, is shown as a card with what it does under it, each
  power in a colour of its own (the everyday Threes, Sevens, Eights and Change Direction are this grid
  now). Each power in a card's list says which other cards have it ("Also on 10s"), and a power the
  game needs that only one card has can be moved in one tap (Move Here). On a phone each power is a
  line, and only the one chosen says what it means. Choosing a card opens what it can do instead: Ordinary, Goes on
  Anything, Burns the Pile, Copies the Card Beneath, Next Player Goes the Same or Lower, Next Player
  Goes Lower Only, Next Player Misses a Go, See-Through or Changes Direction, each with a line saying
  what it means. The two lowering powers are set card by card, so 7s may take a 7 or lower at a
  table where 6s take lower than a 6 (`l` and `u`; a table set up the old way with Lower Than 7
  has every lowering card lower only). A power may go on as many
  ranks as you like (2s and 3s that both go on anything, 5s and 10s that both burn), or on none
  (`ranks`, thirteen letters from 2 to Ace, each a power's letter or `-`: "rc---ls-bd---" is House
  Rules; tables set up the earlier way, seven ranks for the seven powers, are read as they were). A
  card that goes on anything and one that burns are needed, as without them a game can go round for
  ever, so the last card with either keeps it until another card has it, and says so; nothing can
  send the next player lower than a 2. With a copying card chosen, Every Copying Card Copies (The
  Card and What It Does, or The Card Only). The everyday Threes, Sevens, Eights and Change Direction give way while
  effects are set; Tens becomes The Burning Card, and Threes in Four of a Kind, Copying Cards in Four
  of a Kind. The table names each card's effect under it, the prompts say "Queen or Lower" or
  "Challenge With a 6 or an 8", and the computer plays the effects wherever they are. **Back to the
  Usual Cards** goes back.
- **Hearts: Card Points.** The whole deck is shown suit by suit (on a phone a suit at a time, by
  suit pills that show each suit's points), each card with its points under it, penalties in red
  and bonuses in green; a 2 left out for three or five players is shown Out and counts for nothing.
  Choosing a card opens what it is worth under the deck, any whole number from −50 to 50, by steps
  or at once (−50, −10, −5, 0, 1, 2, 5, 7, 10, 13, 25, 50). Once points are set, the Points and The
  Moon headings say where the everyday ones went. A set moon has steps of 1 and 10 and quick values
  (26, 50, 100, 200): more than nothing is a
  penalty card, less a bonus, as the J♦ often is (`points`, each card worth something and its
  points, as "QS13,JD-10"; tables set up when only seventeen cards could score, as seventeen numbers,
  are read as they were). All the Hearts sets them One Each, at Face Value or to Nothing at once. At
  least one card dealt must cost points, and the penalties must outweigh the bonuses, or scores would
  never reach the target (a 2 left out for three or five players counts for nothing). A Moon Is
  Worth Every Penalty Point (taking every card worth more than nothing), or A Set Amount from 1 to
  500 (`moonPts`). There is no moon with fewer than two cards that cost points (taking the one would
  be a moon every hand), and no Reaching the Target Exactly either: every score would move by that
  one card, and a game could go round for ever. With points of the table's own a moon always goes
  to everyone else, as bonus cards can leave a hand worth little; a set moon is worth at least
  enough to outweigh the bonus cards, and where the shooter may take it off their own score (the
  everyday points), no more than the hand's penalties. Play To can be any score from 10 to 1,000 under
  Play To's Other (steps of 5 and 50). Heart Values, Spade
  Penalties and Jack of Diamonds give way while points are set. The computer passes the costliest
  cards, keeps bonus cards, leads and throws by what each card is worth, keeps high cards over a big
  penalty card still out, and does not try for the moon. **Back to the Usual Points** goes back.
- **What is not built yet**: the same for Rummy and Kalooki card values, Blackjack payouts,
  Tripoley's paying cards and Poker's blind structure (see docs/ROADMAP.md).

A word in a table's options may now be up to 80 characters (it was 32), and Hearts' card points
up to 400, as every card may have some (`cleanOptions` in `engine/room.js`).

**Fixed alongside** (these change some games against the computer, not the rules as written):
Shed's four of a kind with **Threes in Four of a Kind: Count as the Card Copied** reads each 3 as
the card beneath it (5 3 3 3 then a 6 no longer burns, nor 5 3 6 6 then a 6); several skipping
cards never come round to the player who played them (two 8s with two players: the other misses a
go and the player goes again, and the log says so); and a see-through 8 or a 3 copying only the
value no longer changes direction at a table where nothing does. Hearts' computer players never
pass the J♦ that takes 10 off, win a trick that holds it when the trick is worth less than the
bonus, never throw it away while going for the moon, and plan a moon even when their first card is
forced (the 2♣). Hand points show a true minus (−10, not +-10).

### Choosing an Amount

Every bet and bid is chosen the same way (`amountControls` in `js/ui.js`): Poker's raises,
Tripoley's poker and the bids for Tripoley's spare hand. A slider across the width; under it Min,
½ Pot, Pot and Max (the pot buttons only where there is a pot); under those, buttons that add to
the amount chosen: +1, +5, +10, +25 and +50 chips in Tripoley, and 1, 2, 5, 10 and 25 big blinds
in Poker (+20 to +500 at 10/20); and the button that makes the move, beside Fold and Call or Pass.
The amount is what the bet comes to in all (Raise to 40). A pot-sized raise is a call and then a
raise by everything in the pot after the call, as in pot-limit poker; ½ Pot is half that raise. A
pot button that would come to less than Min or more than Max is greyed out. The button says
All-In when the amount is everything the player has. Blackjack's bets are the table's bet sizes,
as buttons.

### Poker

| Preset | Hole cards | Cards used | Betting | Deck |
| --- | --- | --- | --- | --- |
| Texas Hold'em | 2 | any | no-limit | 52 |
| Limit Hold'em | 2 | any | fixed-limit | 52 |
| Pot-Limit Omaha | 4 | exactly two | pot-limit | 52 |
| 5-Card Omaha | 5 | exactly two | pot-limit | 52 |
| 6-Card Omaha | 6 (seven players at most) | exactly two | pot-limit | 52 |
| Short-Deck | 2 | any | no-limit, with antes | 36 (six and up; a flush beats a full house, A-6-7-8-9 is a straight) |
| Omaha Hi-Lo | 4 | exactly two | pot-limit | 52, each pot split high and low, eight or better |
| Pineapple | 3, one thrown away before any betting | any | no-limit | 52 |
| Crazy Pineapple | 3, one thrown away after the betting on the flop | any | no-limit | 52 |

Also adjustable: antes, starting chips, blinds, and whether the blinds double every so often.
Two to eight players. Side pots, split pots and short all-in raises are handled. Chips are play
money only.

Fixed after review (8 December 2026), as Robert's Rules of Poker have them: in fixed-limit an
all-in bet or raise of less than half a bet does not reopen the betting or count towards the cap,
and the next player may call it or complete it to the whole bet ("Completes to 20"); one of half a
bet or more counts as a whole bet or raise (after an all-in 15 into a 20 bet, the next raise is to
40). A bet and three raises at most, except when only two players could still act once the cap was
reached: then the raises have no limit. With the 36-card deck and three hole cards or more used as
Any, a hand holding both a flush and a full house is the flush, and ten cards or more holding two
flushes make the better one. A folded player's chips in the last side pot are won, not handed back
with the bet nobody could match: only the part above everyone else's stake goes back, and the pot
shown and the log say so. With Buy Back In and the blinds doubling, they stop doubling once the big
blind is a quarter of the starting chips.

House rules, none of them on unless chosen (a game saved before them plays as it always did):

- **Ante**: None, Half a Big Blind, One Big Blind, or **Big Blind Antes for Everyone**: the player
  in the big blind puts in one big blind more, dead, after the blind itself (so a short big blind
  pays the blind first).
- **Straddle**: Off, or **Under the Gun, Every Hand**: the player after the big blind puts in two
  big blinds before the cards are seen; the next player acts first, a raise goes to four big
  blinds at least (three, a whole bet more, in fixed-limit), and the straddler acts last before the flop. Never heads-up (with three, the
  button straddles), and not by a player with two big blinds or less, who would be all-in.
- **Bomb Pots**: Never, **Every 10 Hands**, or **Once Round the Table** (every time the deal has
  gone round everyone still in: every fourth hand at four players). Everyone antes two big blinds,
  there are no blinds and no betting before the flop; the betting starts on the flop, left of the
  button. The table says Bomb Pot instead of the blinds.
- **All-In Before the River**: **Run the Board Once**, or **Run It Twice**: once nobody can bet any
  more before the river and two or more are still in, the rest of the board is dealt twice (without
  burning, so it always fits in the deck; where it still would not, it is run once). Each pot,
  side pots included, is split in half, the odd chip to the first board, and each half goes to the
  best hand on its own board; a bet nobody could match goes back whole. The second board is drawn
  under the first, its cards under the places they were dealt to, and each player's hand is named
  for both.
- **Running Out of Chips**: **Out of the Game** (the last with chips wins), or **Buy Back In**: a
  player with no chips at the start of a hand is given the starting chips again, nobody is knocked
  out, and the game ends after its **Length** (30, 60 or 100 hands). Whoever is furthest ahead of
  all the chips they were given wins; the result records each player's chips less their buy-backs.

**Omaha Hi-Lo, Pineapple and Crazy Pineapple (8 December 2026).** Two settings, neither on in any
rule set from before them, so a game saved before plays exactly as it did:

- **Pot**: **Best Hand Takes It**, or **Split High and Low, Eight or Better** (not with the 36-card
  deck, which has no low). Half of each pot goes to the best hand, half to the best low: five
  different ranks, none above an 8, the Ace lowest, compared from the top card down; straights and
  flushes do not spoil a low, so A-2-3-4-5 is the best low and can be a straight for high too. In
  Omaha the low is exactly two of your own cards and three from the board, which may be different
  cards from the high hand's. With no low, the high hand takes it all (the log says No Low Hand);
  one player best both ways scoops; players tied for a half share it, so a pot can be quartered.
  The odd chip goes to the high half, and within a half to the first winner left of the button.
  Side pots, and both boards when run twice, are each split the same way. At the showdown each
  player's low is named under their high hand, the result line names the winning high hand and
  the winning low (8-6-4-3-A Low), and Your Own Hand names your low as it is made. Omaha Hi-Lo is
  pot-limit here, though card rooms often deal it fixed-limit (Pagat).
- **Throw One Card Away** (three hole cards or more): **No**, **Before Any Betting** (Pineapple,
  straight after the deal with the blinds in, as Pagat and Wikipedia have it), **Before the Flop**
  (after the first betting round, as some home games play Pineapple), or **Before the Turn** (after
  the betting on the flop: Crazy Pineapple). Everyone still in chooses at once, all-in players too;
  nobody sees the card thrown, and a bomb pot throws before its flop. At the table your cards lift
  when tapped and a Throw Away button sends the one lifted; the seats still choosing are lit. A
  player whose clock runs out has the computer's choice thrown for them, never a fold.

The computer values a low: at Hi-Lo it weighs its share of the pot, half for the best high hand and
half for the best low (all to the high hand when nobody has one), so an Ace-2 is worth more and four
middle cards less. It throws away the card whose loss leaves the best chance of winning, each
choice tried against the same deals so that luck does not decide between them.

The computer plays all of them: it treats the straddle as the price of seeing a flop cheaply, and
in a bomb pot weighs its hand against everyone still in from the flop. It tries fewer deals when
weighing six hole cards, which have fifteen pairs to try against each board.

**The poker hands guide.** A button in the top bar, left of the menu, a fan of four cards with a
question mark on the front one, in every poker game and in Tripoley until the rummy, opens the poker hands best to worst, each with an example, and marks the one you hold now.
At a Short-Deck table the list puts the flush above the full house. Two rules, in Poker and in
Tripoley, let a table play it harder: **Poker Hands Guide** (Shown or Hidden, no button) and **Your
Own Hand** (Named for You, or Not Named: the table does not name the hand you hold or mark its
cards, and the server leaves it out of what it sends; the showdown still names every hand).

### Five-Card Draw, Seven-Card Stud and Razz

Added on 8 December 2026 (tested, live by 7064ad5). Poker without a shared board, as three more
choices under Poker's **Rules** (after Short-Deck), each with a page of its own: `/five-card-draw`,
`/seven-card-stud` and `/razz`. They are on Poker's tile rather than one of their own because
people look for them as kinds of poker, and the room can hand them on cleanly: the engine the room
runs for Poker is `engine/stud.js`'s `table`, which plays a game of one of these itself and every
other by `engine/poker.js` (a game saved before them is poker.js's, move for move, which
`test/sim.js` checks). The hands are valued by poker.js and the betting is its own (`limits`, side
pots), given each street's bet as `betUnit`; poker.js gained only those exports and that one hook.
Two to eight players; of Poker's other settings they keep the starting chips, running out of chips
(and the length), the poker hands guide and your own hand named. Their own:

- **Stakes**: the small and big bets, 10/20, 20/40 (the default), 50/100 or 100/200; and **Stakes
  Double** every 8 or 15 hands, or never.
- **Five-Card Draw**: five cards each, a round of betting, one draw, a second round, the showdown.
  **Forced Bets**: **Blinds** (the default, as card rooms play it: half a small bet and a small bet;
  the player after the big blind speaks first, and after the draw the first on the dealer's left)
  or **Antes** (as at home: half a small bet each; the dealer's left speaks first, and after the
  draw whoever opened). **Cards You May Draw**: **Up to 3, or 4 Keeping an Ace** (the default, the
  commonest house rule), Up to 3, or Up to 5. **Betting**: **Fixed-Limit** (the default: the small
  bet before the draw, the big bet after it, a bet and three raises a round, no cap once only two
  can act), Pot-Limit or No-Limit.
  When the stock runs out in the draw, the cards thrown away so far and the folded hands, but not
  the drawing player's own discards, are shuffled to deal from, as card rooms do (Wikipedia,
  "Five-card draw").
- **Seven-Card Stud**: everyone antes a tenth of a small bet; two cards down and one up; the lowest
  card showing brings it in for a quarter of a small bet (rounded up), suits breaking a tie with
  clubs lowest, then diamonds, hearts, spades. The bring-in may be completed to the small bet by
  that player or the next to raise; if everyone just calls the bring-in, its player has no option
  to raise. Fourth, fifth and sixth street come face up and seventh down, a round of betting after
  each, fixed-limit only: small bets on third and fourth street, big bets from fifth, and on fourth
  street anyone showing a pair lets a player bet the big bet (as Robert's Rules and PokerStars
  have it). **Open Pair on Fourth Street** changes that: Small or Big Bets (the default, as just
  said), The First Bet Sets the Size (as in some card rooms: a small first bet keeps the raises
  small, a big one makes them big) or Small Bets Only (a pair changes nothing). From fourth street the best hand showing bets first; a tie goes to the player nearest
  the dealer's left, and the deal moves round each hand. No cards are burnt, so when eight start
  and fewer cards are left than players still in on seventh street (four left for eight), one card is dealt face up in the middle
  for everyone to use (Wikipedia, "Seven-card stud").
- **Razz**: Seven-Card Stud for the lowest hand: aces low, straights and flushes ignored,
  5-4-3-2-A the best, hands compared from the highest card down, any hand without a pair above any
  hand with one. The highest card showing brings it in (a King highest; on a tie spades are
  highest, so the K♠ always does), the lowest hand showing bets first, and there is no big bet for
  a pair on fourth street. The hands guide becomes Razz's: the wheel, six low, seven low and so on.

At the table each seat shows its cards dealt down as backs held close and those dealt up as faces
fanned to show each corner, so seven cards and eight seats fit a phone 375 pixels wide; your own
cards are those dealt down and then those dealt up, marked Up. A folded hand is taken off the
table, as online (the computer players still count its up cards as dead). In the draw you tap the
cards to throw away and press Draw, or Stand Pat; each seat then says how many it drew. The
showdown shows every hand still in, named. The server sends a player their own cards, everyone's up
cards, and at the showdown the hands shown, nothing else (checked in `test/sim.js` for every seat at
every step of whole games).

The computer plays each: it folds a starting hand not worth playing (Draw: less than a pair, or a
small pair or a draw facing a raise; Stud: no pair, three to a flush or a straight; Razz: three cards
not all different and 8 or under), and otherwise weighs its hand by dealing out the rest many
times, against what it can see: in Stud and Razz the other up cards and the dead ones, in Draw a
hand for each player that would have drawn as many cards as they did. It draws as players do:
nothing to a straight or better, one to two pair or a four-card flush or open-ended straight, two
to three of a kind, three to a pair, and to nothing four keeping an ace where allowed.

Fixed after review (8 December 2026), as Robert's Rules of Poker have them: a bring-in all-in for
less than the bring-in still makes the others come in for the whole bring-in; a bring-in player
all-in from the ante passes it to the next player who can bet, who must bring it in or complete
("Ann Is All-In From the Ante: Bob Brings It In"). With an open pair on fourth street, until a big
bet or raise is made every bet and raise may be the small or the big bet (one button where a
short stack makes both the same); after it, raises go by the big bet (with The First Bet Sets the
Size only the first bet has the choice). Fixed-limit short all-ins,
the half-bet rule, and no raise cap once only two can act, as in Poker above. A split pot's odd
chip goes, in Stud, to the player with the highest card by suit, in Razz the lowest (in Draw still
to the first winner left of the dealer). Stakes Double with Buy Back In stops once the small bet is
a quarter of the starting chips. The computer now bets its starting hand by its worth on third
street and before the draw: three of a kind always raised or completed while
no more than one raise has been made, two pair and a big pair most of the time, and neither folded to a single bet. Draw's
top bar shows the bets beside the blinds.

### Hearts

| Rule | American | British (Black Maria) |
| --- | --- | --- |
| Opening lead | 2♣ must lead | dealer's left leads any card |
| Leading hearts | only once broken | at any time |
| First trick | no penalty cards | anything goes |
| Passing | left, right, across, hold | always right |
| Spade penalties | Q♠ 13 | Q♠ 13 |
| Shooting the moon | on | off |
| When the moon is shot | the hand ends at once | (no moon) |

Every row is its own option, along with the number of cards passed (1–4), eight passing patterns
(Left, Right, Hold among them), the target score (50, 100, 150, 250 or 500), and three, four or
five players. With three, one low card is set aside, and nothing passes across: the patterns
offered are the ones that make sense. With five, the 2♦ and the 2♣ are set aside, everyone has ten
cards, the 3♣ leads where the 2♣ would, and passing across becomes two places to the left one time
and two to the right the next, so Left, Right, Across, Hold plays as Left, Right, Two Left, Two
Right, Hold; Pagat's other pattern for five, Left, Right, Two Left, Hold, Left, Right, Two Right,
Hold, is offered too. **Leading Hearts** can also be Once a Heart or the Q♠ Has Been Played: the Q♠
breaks hearts as a heart does.
The Queen of Spades is the only spade penalty unless a table adds the K♠ (10) and A♠ (7), the
fuller Black Maria count. With shooting the moon on, the hand ends the moment one player has taken
every penalty card, unless the tricks left could still change the score: while the sun counts and
that player has every trick so far, or while the J♦ (where it takes 10 off) or the 10♣ (where it
doubles) is still in someone's hand; a table can have it played out instead, and can choose how a moon is scored: everyone else takes the points, the shooter
takes them off their own score, or Whichever Is Better for the Shooter, chosen for them: the others
take the points unless that would make one of them the winner (alone or sharing it), and then the
shooter takes them off instead. **Shooting the Sun (Every Trick)** (off by default) can Count
Double: a moon made by taking every trick scores twice the points; while the shooter has every
trick so far, a hand where the moon ends play goes on until they lose one. **Jack of Diamonds** (a
setting, off by default) takes 10 off the points of whoever wins it in a trick; it is not a penalty
card, so it plays no part in a moon. **Ten of Clubs** (off by default) Doubles the Taker's Points:
whatever its taker scores for the hand, after the moon and the J♦, is doubled (nothing doubled is
nothing; a shooter taking the points off their own score takes twice as many off).

**Heart Values** can be Face Value (Spot Hearts): each heart counts its rank, 2 to 10, the J♥ 11 up
to the A♥ 14, and the Q♠ 25, 129 in a hand (146 with the K♠ and A♠); the moon is whatever every
penalty card adds up to, never a fixed 26. `/spot-hearts` starts a game that way, played to 500.
**Reaching the Target Exactly** can cut a score that lands exactly on the target at the end of a
hand to half the target (Score Halved: 50 when playing to 100) or to nothing (Score Back to Zero);
Pagat gives 50 or nothing for a game to 100, and half keeps that true at any target. The cut comes
before the game is judged over, so that player plays on unless someone else has gone past. **A
Tie for Lowest** can be Play Another Hand instead of a Shared Win: hands go on until one player is
lowest alone. Each of these rules is off in both presets, and a game saved before they existed
(its options without them) plays exactly as it did.
**Penalty Cards Taken** can be set to Cards Shown, and then the hearts
and other penalty cards each player has taken in the hand lie face up beside them. It is help
at the table, not a rule: it leaves American or British as it is (since 8 December 2026). When hearts are broken everyone at the table hears it (a glass-breaking
sound made in the page; Sound can be turned off in the table's menu).

The computer players know about the moon. Dealt a hand strong enough (the top hearts and plenty
of high cards), they try to shoot it. And when one player has taken every penalty card so far and
keeps winning tricks with hearts in them, the others notice: they lead high hearts, win a trick
with points in it when they can, and hold their penalty cards back rather than hand them over.
Against a player trying for the moon on purpose, this cut how often it succeeds from about a third
of hands to about one in twenty, without changing how well they play an ordinary hand. Where the
sun counts, a shooter with every trick so far keeps playing high, and the others lead their
highest cards and beat them whenever they can. At face value they pass and throw away high hearts
sooner, and where the 10♣ doubles they treat it as a small penalty card, passing it, keeping it off
their own tricks and throwing it on someone else's.

### Claiming the rest (Hearts and Bridge)

On your lead, a **Claim the Last N Tricks** button appears once your cards (or dummy's, when
declarer leads from it) must take every trick left, whatever anyone else holds. It is worked out
only from what the claimer can see, their hand and the cards played (`winsAll` in
`engine/cards.js`): trumps still out must be drawn first, so the claimer needs at least as many as
remain (and in Singapore Bridge, trumps must already be broken); then in each suit the cards are led
from the top, and a card wins if it beats every unseen card of the suit, or if the others must have
run out of the suit by then (anyone holding it has to follow, so each lead takes at least one).
Pressing it gives the claimer every trick left at once, shows the hand they claimed with in the
deal's result, and scores the deal. Never on the first trick of a Hearts hand, and only with two or
more tricks to go. `test/sim.js` plays each claim offered out against random defence.

### Bridge

- **Contract:** fixed partnerships, auction with doubles and redoubles, declarer plays dummy.
  Every method uses the same contract figures (`scoreParts` in `engine/bridge.js`, the Laws of
  Duplicate Bridge 2017, Law 77): a trick score of 20 a trick in clubs and diamonds, 30 in hearts
  and spades, 40 then 30 in no-trumps, twice that doubled and four times redoubled; overtricks at
  the trick's value, or 100 each doubled (200 vulnerable) and twice that redoubled; 50 for making
  a doubled contract, 100 redoubled; 500 or 750 for a small slam and 1000 or 1500 for a grand slam
  (not vulnerable or vulnerable); undertricks 50 or 100 each undoubled, and doubled 100, 200, 200
  then 300 each not vulnerable, 200 then 300 each vulnerable, twice that redoubled. **Scoring** is
  a setting, with four choices:
  - **Duplicate, Chicago Style** (the default, and how every table was scored before the others
    were added; its stored value is still `chicago`): each deal on its own, a trick score of 100
    or more earning 300 for a game (500 vulnerable) and less 50 for a part score. Vulnerability
    goes round in fours: nobody, the dealer's side, the dealer's side, both. A deal passed out
    counts and scores nothing.
  - **Duplicate, by Board** (`duplicate`): scored the same, but each deal is a board numbered 1 to
    16 (and round again), with the dealer (North, East, South, West in turn) and vulnerability
    printed on duplicate boards: 1 None, 2 N-S, 3 E-W, 4 Both, 5 N-S, 6 E-W, 7 Both, 8 None, 9 E-W,
    10 Both, 11 None, 12 N-S, 13 Both, 14 None, 15 N-S, 16 E-W. There is no other table to compare
    with, so the boards are simply added up.
  - **Chicago** (`four`), four-deal bridge as in the Laws of Rubber Bridge: sets of four deals with
    the vulnerability above. Tricks bid and made go below the line and carry towards a game of
    100 within the set; a game is worth 300, or 500 if the side is vulnerable on the deal it is
    made, and wipes out both sides' part scores. A part score made on the fourth deal that does
    not complete a game earns 100 (part scores left over from earlier deals earn nothing). A deal
    passed out does not count: the same player deals again at the same vulnerability. Each set of
    four starts with no part scores. Honours count, as in rubber bridge. The game's length is a
    number of deals, all multiples of four.
  - **Rubber** (`rubber`): tricks bid and made go below the line and add up to games of 100, which
    wipe out both sides' part scores; overtricks, slam bonuses, penalties and honours go above it;
    a side with a game is vulnerable; the first side to two games wins the rubber and 700 (or 500
    if the other side has a game). The game is 1, 2 or 3 rubbers, or endless, and the most points
    wins. A rubber is always played to its end, so the unfinished-rubber bonuses (300 for a game,
    100 for a part score) never arise.

  **Honours** (rubber and Chicago only; duplicate never counts them) can be **Counted** (the
  default, as before the setting existed) or **Not Counted**: four of the top five trumps in one
  hand score 100, all five 150, all four Aces at no-trumps 150, to whichever side holds them.
  The game keeps every deal it scores (`history`, the last 64) for the **score sheet**, shown with
  each deal's result and in the Table drawer, laid out for the method: a rubber as on paper, the
  points above the line piled up from it and the trick scores below it, game by game, with a line
  under each game won and earlier rubbers' totals beneath; Chicago in its sets of four, each
  deal's vulnerability, contract and result, what each side scored, the part scores carried, and
  each set's total; duplicate a line for each deal or board with its vulnerability and score and
  the running totals under them. A game saved before the sheet was kept starts its sheet from the
  next deal, with what came before as one Earlier Deals line, and plays on exactly as before.
- **Minibridge (No Bidding)** (a choice under Rules, `style: 'mini'`, played by the contract engine with `mini` set), the
  English Bridge Union's way into the game, as Wikipedia's Minibridge article gives it: no
  auction. Each player's high-card points (ace 4, king 3, queen 2, jack 1) are announced and
  logged; the side with more declares, and its player with more points is declarer (level within
  the side: whoever spoke first, starting with the dealer). With 20 points each the deal is thrown in
  and dealt again by the same dealer. The dummy goes face up for everyone at once, and only then
  does declarer choose the contract: a strain, then Part Score (one of it), Game (3NT, 4 of a
  major, 5 of a minor), Small Slam or Grand Slam. The player on declarer's left leads, and the
  deal is scored as duplicate with nobody vulnerable. The computer declares in a major with eight
  or more between the hands, else no-trumps (or a minor with eight or more when the hands hold 29
  points, or when a suit is short and they hold under 25), bidding game at 25 points between the hands (29 in a minor), a
  small slam at 33 and a grand slam at 37; under game it plays a part score in its longest fit.
- **Singapore (floating):** no fixed partners. The winning bidder calls a card and whoever holds it
  is the secret partner until that card is played. No dummy, no doubles. Trumps cannot be led until
  broken, unless **Leading Trumps** is set to At Any Time (Once Broken is the default, and what a
  game saved before the setting plays). The player on declarer's left leads, except in no-trumps where declarer leads. Each
  player on the winning side scores a win. Weak hands are played as dealt; a table can instead
  choose **Dealt Again**, the "wash" some groups play, where a hand worth under four points
  means the cards are thrown in and dealt again.
  **Calling Your Own Card** can be Not Allowed (the default) or Allowed: Play Alone: the bidder may
  call a card they hold, and then plays alone against everyone, needing the same tricks and
  scoring a win alone. Nobody else is told until the card is played ("Ann Called Their Own Card:
  They Play Alone"). The computer does it only with tricks enough on its own, calling its own
  trump Ace first.
- **Singapore with three players:** four hands are dealt as usual and the fourth lies face down,
  out of play, so each trick has three cards. Before the bidding each player in turn (the dealer
  first, the order they will bid in) may swap their whole hand for the face-down one, unseen;
  their old hand then lies face down, and only one swap is allowed in a deal. The winning bidder
  still calls a card: if one of the others holds it they are the secret partner, and if it is in
  the face-down hand the bidder is alone, which nobody learns until the deal ends, when the
  face-down hand is shown. The bidder's side needs six tricks plus the bid out of thirteen.

The computer players bid a simple natural system and play by rule of thumb. They are opponents for
a casual game, not experts.

### Tripoley

Three games in one deal, played for chips over 4, 8 or 12 deals, for three to seven players.

- **The layout.** Every deal each player puts one chip on each of nine stakes: A♥, K♥, Q♥, J♥, 10♥,
  K♥ with Q♥, the 8-9-10 of one suit, the Kitty and the Pot. **Sequence Stake** moves the run to
  the 7, 8 and 9 or the 6, 7 and 8 of one suit (a game saved before the setting keeps the 8, 9 and
  10). **Layout** can be Tripoley (the default) or Rummoli, the Canadian board, with the cards
  Wikipedia's Rummoli article gives (the set most often printed; boards differ): 10♠, J♦, Q♣, K♥,
  A♠, A♦ with K♦, a 7-8-9 of one suit (choosing Rummoli sets the sequence to 7, 8 and 9), the
  Poker Pot and the Rummoli Pot (the Kitty, in the middle). The stakes are data
  (`STAKES` and `RUMMOLI` in `engine/tripoley.js`): everything else plays as Tripoley, Michigan
  rummy included, and the hearts setting is called Card Stakes there. It has a page of its own,
  `/rummoli`. The whole deck is dealt, with one spare
  hand that nobody plays. The dealer may swap their hand for the spare one, unseen. With **The Spare
  Hand** set to Dealer May Swap, or Keep and the Others Bid, a dealer who keeps their hand puts the
  spare up for open bidding: any other player may bid at any moment, any number of chips above the
  high bid up to all they have, and each bid starts fifteen seconds again (no turn clock runs). When
  they run out the highest bidder pays the dealer and swaps their hand for the spare, unseen; if
  nobody bids, nobody buys it. A player who does not want it may **Fold**, and is out of that
  bidding; once nobody is left who may bid (all folded, or none with more chips than the high bid)
  it closes at once. A computer player that will not go higher, whether it has bid or not, folds as
  soon as it is asked. The bid is made with the same control as every bet (see Choosing
  an Amount, below), running up to all the player's chips. A game saved under the old Dealer May Swap or Sell, where the others bid in turn, plays on
  that way. **Nobody Swaps** leaves the spare hand face down all deal: nobody swaps or bids, and
  the deal goes straight on.
- **Hearts.** With **Hearts Stakes** set to Paid When Played in the Rummy (the default), a paying
  card's stake goes to whoever plays that card in the rummy: the K♥ with Q♥ stake to whoever plays
  both, the 8-9-10 stake to whoever plays all three of one suit. A paying card left in a hand or in
  the spare hand wins nothing. Set to Paid to Whoever Holds Them, the stakes are paid as soon as
  the dealer has kept, swapped or sold (where the others bid for the spare, once the bidding is
  over), to whoever holds the cards. Either way a stake nobody wins
  stays on the layout and grows.
- **Poker.** One round of betting on the best five cards in each hand; the best hand still in
  takes the Pot and the bets. With **Poker Betting** set to No-Limit (the default), a bet or raise
  can be any number of chips up to what the shortest stack still in the hand can match (what that
  player has, with what they have put in already), so nobody is bet out of a deal and there is
  never a side pot, and it can be raised any number of times. Fixed Bets makes every bet and raise
  the table's bet size (1, 2 or 5); Any Amount to a Limit, any number from 1 to the limit (5, 10
  or 20). Either of those allows a bet and at most two raises more. A game saved before No-Limit
  keeps the betting it was started with.
- **Michigan rummy.** The poker winner starts a suit with their lowest card of it (with **Rummy
  Leads** set to Any Card, any card of it, so low cards can be held back; the cards below the one
  led wait until that suit is started again lower down); whoever holds
  the next card up plays it, until the ace or a card in the spare hand stops the run. With **Rummy
  Play** set to Play Each Card Yourself (the default), whoever's card is next, or whoever leads,
  has ten seconds to play it (the card is lifted ready, and the clock shows beside the prompt).
  Too slow and they miss their chance: a card that comes next stays in their hand and the run stops
  there, as if the card were in the spare hand, so whoever played last starts again; a missed lead
  passes to the left. A paying heart missed wins nothing. A player holding cards that follow on
  from the one wanted may play them all at once: a click or tap on the highest plays it and those below
  it at once, with nothing to confirm. **Rummy Order** decides who is
  told: Anyone Can Jump In (the default) says only which card comes next ("Next Card: The 7♥,
  Whoever Holds It"), with no turn clock or glow at the holder's seat, and a miss names nobody;
  a card in the spare hand is asked for the same way. Anyone who does not hold the card may say so
  with **Pass** (whoever played the card before it, not holding the next, is passed for at once:
  they know they cannot play it; the computer players pass at once when they cannot play it), and
  nobody else is told who has passed. Once every player has passed, the card must be in the spare
  hand, so the run stops at once ("Everyone Passed on the 5♣: The Run Stops") rather than wait out
  a card nobody can play; otherwise a card in the spare times out like a miss. Whoever holds the card wanted cannot pass on it (8 December
  2026: playing it is compulsory, as Pagat gives the game); they play it or let its time run out. A run that reaches a card already played stops there, and the
  table says so ("Stopped: The 9♣ Has Already Been Played");
  In Turn waits on the holder by name. Leads are always named. Set to Automatic, the cards in sequence play themselves and only
  a lead with a choice waits. The last to play starts again (its lowest
  card, unless any card may lead) in any suit: with **Rummy Next Suit** at Any Suit, the default for
  a new game, the one just played included; at A Different Suit, any but that one, and with none the
  lead passes to the left; at The Other Colour (8 December 2026, Rummoli's way as Wikipedia gives
  it, and what choosing Rummoli under Layout sets), a suit of the other colour from the one just
  played, red after black and black after red, and with none the lead passes to the left. A game saved before the setting keeps to a different suit. First out takes the Kitty, and a chip from each
  player for every card they still hold. If nobody can start another suit (only at A Different Suit or The Other Colour), nobody goes out: each
  player puts a chip in the Kitty for every card they hold, for a later deal to win. Tied poker
  winners: the one nearest the dealer's left starts.
- **The end.** **At the End** decides what happens to whatever is left on the layout (and the
  corners) after the last deal: Layout Shared Out (the default, and what a game saved before the
  setting does) shares it out evenly; Played for With a Last Poker Hand deals five cards each from a
  fresh deck, and the best hand takes it all (tied, it is split, an odd chip to the winner nearest
  the dealer's left). The hands, the winner and the amount are shown under the deal's result.
- **Running out of chips** (8 December 2026). Nobody goes below nought: a player short of the
  ante puts what they have on the stakes in order, one short of the cards left in the rummy (or
  the Kitty when nobody goes out) pays what they have, a fixed bet or a bet to a limit is capped,
  as No-Limit always was, at what the shortest stack still in can match (a fixed bet made smaller),
  a player with no chips makes no corner bet, and one with no chips when the poker starts sits it
  out ("Sits Out" on their seat); with fewer than two able to bet there is no betting and the best
  hand dealt takes the Pot. **Running Out of Chips**, as in Poker: Out of the Game (the default,
  and what a game saved before the setting plays) deals no more to a player left with no chips at
  the end of a deal, and once only one player has chips the game is over, whatever the length, and
  that player takes what is left on the layout; what is left after the last deal is shared out (or
  played for) among those still in. Buy Back In gives a player with no chips the starting chips
  again at the next deal; the game runs its length and is won on chips less what was given again,
  shown at the end ("Less Buy-Backs") and recorded as Net Chips, as Poker's are.
  Most chips wins.
- **Corner Aces** (a setting, off unless the table turns it on). Four corners, one for each Ace.
  Before the cards are dealt everyone at once, each on the table's usual turn clock, may put chips on
  any one corner, or none: a blind side bet. **Corner Bets** sets how many: Any Amount (the default
  for a new game: from one chip up to all a player has, chosen with the same slider as every bet)
  or One Chip. A game saved before the setting bets one chip. Bets show on the corners as they are made, and
  the cards are dealt when the last player has answered. A bettor who plays that Ace in the rummy takes
  everything on its corner, chips from earlier deals included; if the Ace is played by someone who
  did not bet on it, or stays in a hand or the spare hand, the chips stay for a later deal. The
  corners stay lit all through the deal, with a tag at each bettor's seat. Whatever is left on the
  corners at the end is shared out with the rest of the layout. (A game saved when corners were
  paid to whoever was dealt the Ace plays on as it was.)

The table shows which of the three games is being played (Hearts, Poker, Rummy) above the prompt.
The ante shows on each stake as it goes on ("+4" with four players), and a stake won during the
deal keeps the winner's name on it ("Ada +4") until the next deal, so an empty stake reads as won.
At the end of a deal the result shows, for each player, the cards they were left holding, what the
whole deal won or lost them (the ante, the hearts stakes, the poker and the rummy together, in
green or red) and the chips they have now.
On a phone the other players sit in a row along the top and the board fills the space below them.

A reminder of all this is in the table's menu under How to Play.

### Shed

Get rid of every card; the last player left holding any is the Shed. Two to eight players.

- **The cards.** Everyone has three face-down cards, three face-up cards on top of them, and a
  hand of three, topped up from the stock after each turn while it lasts.
- **A turn.** Play a card equal to or higher than the one on top of the pile, or several of one
  rank together. If you can play you must; if you cannot, you pick up the whole pile.
- **Always.** A 2 goes on anything and anything follows it. A 10 goes on anything and burns the
  pile (it is out of the game), and so does four of a kind on top of the pile. (The Tens setting
  below can keep a 10 off picture cards.)
- **The end of your cards.** With the stock and your hand gone you play your face-up cards, then
  your face-down ones, turned over unseen: one that will not go comes into your hand with the pile.

**House Rules** is a preset of these, each of which is also a setting of its own:

- A 3 goes on anything and copies the card beneath it, and what that card does. It is never
  one of a four of a kind, and it breaks one up: the pile burns only for four of the same card
  lying strictly one after another.
- After a 7 the next player plays a 7 or lower. An 8 makes the next player miss a go. A Jack
  changes the direction of play. Several 8s or Jacks together each count.
- A missed go can be challenged. The player (or players) an 8 skips have ten seconds in which
  one of them may play an 8 of their own, or a 3, out of turn. Play then carries on from the
  challenger, so the miss passes to the next player, who may challenge in turn. Nobody plays
  while the ten seconds run; a skipped player can press Miss My Go to let it go sooner. A
  player down to face-up cards with no 8 or 3 showing is not waited for, and against the
  computer alone the wait is skipped when you hold neither.
- After a burn the same player goes again.
- Before play everyone may swap cards between hand and face-up cards. The dealer's left starts.
- Stuck on your face-up cards, you take up the pile and the face-up cards you tried.

**Decks** is One or Two, and is not part of either preset. One deck deals nine cards each to five
players at most (twelve each to four, with Cards Dealt at 4 Each), so six to eight play with two
decks shuffled together (five to eight with four each): choosing that many players, or four each,
turns Decks to Two by itself, and One cannot be chosen until there are fewer again. Going
back down to five or fewer turns it back to One, unless the player chose Decks themselves, when it
goes back to what they chose (kept with the rules as `decksChosen`; the rule is `deckChoice` in
`engine/room.js`). A smaller table may choose Two for a longer game. With two decks there are
eight of every rank and every card twice: two of the same card can be played together, four of a
kind is any four of one rank in a row on the pile, and of two of the same card on the table the one
tapped is the one played. A game saved before Decks was a setting has none, and is one deck.

**Standard** is the game as it is most often written up online, as Wikipedia has it (Pagat's main
rule differs in one thing: a player stuck on their face-up cards adds one of them to the pile they
pick up):
none of the 3, 7, 8 and Jack rules, the lowest card starts (a 3 showing face up, failing that a 3
in a hand, then 4s and so on), you may pick the pile up even when you could play, and stuck on
your face-up cards you take the pile alone.

**More house rules**, all off (the game as above) in both presets, so choosing one makes the rules
Custom. A game saved before they were added has none of them, and plays exactly as it did.

- **Sevens** can also send the next player **lower than 7** (a 6 or below; a 2, a 10 and the cards
  that go on anything still go).
- **Eights** can be **see-through** instead of making the next player miss a go: an 8 goes on
  anything, and the next player plays as if it were not there, on the card beneath it. A 7
  beneath one still sends them lower. Challenging a missed go is only offered when 8s skip.
- **Change Direction** is on Jacks (House Rules), **on Nines**, or off. Several played together each
  count, as with 8s, unless that setting says Count Once.
- **Tens** can be **not on a picture card**: a 10 still burns the pile, but not on a Jack, Queen or
  King (or a 3 copying one). It goes on an Ace.
- **Jokers**: none, or two to a deck (four with two decks). A Joker goes on anything. **Two, Change
  Direction**: it changes the direction of play, and the next player plays on the card beneath it,
  as with a see-through card. **Two, Next Player Takes the Pile**: the Joker goes out of the game,
  and the next player picks up the pile beneath it and misses their go. (Handed on with the pile,
  a Joker would go round the table for ever.) Jokers do not stretch one deck to a sixth player:
  54 cards would deal six exactly, with no stock.
- **Cards Dealt**: 3 Each or **4 Each**, face down, face up and in the hand, which is topped up to
  four. Four each need two decks from five players.
- **Jumping In, With the Same Card**: when a card is played, anyone holding another of the same
  rank, in their hand or (with the hand gone) face up, may play it out of turn within four
  seconds, timed by the table like the challenge. Play carries on from them, and the players in
  between lose their go; four of a kind made by jumping in burns the pile, and (with After a Burn at Same Player) the jumper goes
  again. The player whose turn it is may play straight away, which ends the chance; a computer
  player whose turn it is waits the four seconds out. The chance is offered only to those who
  could take it, and the table waits only when somebody could (so a pause can tell the others
  that somebody holds that rank). There is no chance to jump in after a burn, nor while a missed
  go may be challenged.

The cards on the table keep their places: one that is played leaves a gap, as it would with real
cards. Each other player's hand is shown face down beside their name, the cards packed tightly, so
how much they are holding can be seen as well as read. A pile you pick up drops into your hand.
When the game ends the pile is shown as it finished, the cards the Shed was left holding are laid
out overlapping, as a hand is held, and the Shed's face-down cards, fixed since the deal and never
seen, are turned over one at a time where they lie.

Once you are out and only computer players are left in, **Finish the Game Now** plays every
remaining turn at once and goes straight to the result.

### Rummy

Two to eight players. Two players are dealt 10 cards each, three or four are dealt 7, five or
more are dealt 6. This is basic Rummy as Pagat writes it up.

- **A turn.** Take one card, from the face-down stock or the top of the discard pile. Lay down
  any melds you can. Discard one card.
- **Melds.** A set is three or four cards of one rank. A run is three or more cards in order in
  one suit. The ace is low (A 2 3); a setting lets it be high as well (Q K A), never both at once.
- **Laying off.** On your turn you may add cards to any meld on the table, yours or not.
- **The card you took.** A card taken from the discard pile cannot be discarded in the same turn.
  Cards laid during a turn can be taken back until you discard.
- **Going out.** The first player with no cards wins the hand. Going out in a single turn with
  nothing put down before it is going rummy, and counts double (a setting).
- **The stock.** When it runs out the discard pile, all but its top card, is shuffled to make a
  new one, once. If that runs out too the hand ends and the lowest hand wins it.
- **Scoring.** Face cards 10, aces 1 (15 where they can be high), the rest their number. Either
  the winner scores what the others are left holding and the first to the target wins, or everyone
  counts their own cards against them and the lowest score wins when someone reaches the target.

Settings: the target, the scoring, aces, the rummy bonus, whether you may go out by melding
your last card or only by discarding it, **Jokers**: two wild Jokers added to the pack, each
standing for any card in a meld and counting 15 if left in the hand, and **Decks**: One or Two.
One deck serves up to six players; seven or eight play with two shuffled together, and Decks turns
to Two by itself and back to One as the player count goes up and down, as in Shed (unless the
player chose Decks themselves). A smaller table may choose Two for a longer stock. With two decks
every card is there twice: a set is still three or four cards of different suits, so the two never
share a set, and neither a card taken from the discard pile nor its twin may go straight back the
same turn (unless the hand is nothing but that card). With Jokers on there are still two. A game saved before Decks
was a setting has none, and is one deck.

House rules added on 7 December 2026 (tested, live by e95b957), each off by default:

- **Aces: Round the Corner (Q K A 2).** A run may go on past the ace to the 2: Q K A 2 3 and K A 2
  are runs, and a King can go below a low ace (K A 2 3). A run still holds each rank once, so
  thirteen cards at most. An ace left in the hand counts 15, as where aces can be high.
- **Laying Off: Only Once You Have Melded.** Cards may be added to the melds on the table only by a
  player with a meld of their own down, laid earlier in the hand or earlier in the same turn (a meld
  taken back does not count).
- **When the Stock Runs Out: Reshuffled Every Time.** The discard pile, all but its top card, is
  shuffled to make a new stock as often as the stock runs out. So that a hand nobody can go out of
  still ends, the eleventh time it runs out in one hand ends the hand as the second time does with
  Reshuffled Once (Rummy: the lowest hand wins it).

A game saved before these settings has none of them in its rules, and plays as it always did.

### Kalooki

British Kalooki ("Kalookie" on Pagat). Two to five players, two packs and two Jokers, 13 cards each.
It is Rummy with these differences:

- **A Joker** stands for any card. A set is three or four of one rank, all of different suits.
  The ace is high in a run (Q K A); a setting lets it be low as well.
- **The first meld.** Your first melds, all laid in one turn, must come to 40 points (51 as a
  setting): aces 11, tens and face cards 10, the rest their number, a Joker as the card it stands
  for. Until then you cannot add to other melds, and may take the top discard only to meld it in
  that turn. If it does not come off, the cards are taken back and the discard put back.
- **Swapping a Joker.** A player who is down and holds the card a Joker in a run stands for may
  swap them. Holding both missing suits of a three-card set with a Joker frees that one. The
  Joker must go straight back into a meld in the same turn.
- **The discard taken** cannot go straight back the same turn, unless the player already held
  its twin (8 December 2026).
- **Going out** is by discarding your last card. Everyone else counts what they hold against
  them: a Joker 15, an ace 11, tens and face cards 10. Going out in one turn with nothing down
  before it is a Kalooki, and counts double (a setting).
- **The stock** is remade from the discards once. If it runs out again the hand is void and the
  same dealer deals again.
- **The end.** By default the game ends when someone goes past 150 and the lowest score wins.
  As a setting, a player past the limit is out and the rest play on to the last one.

**Buying** (a setting, off by default): when a player draws from the stock instead of taking the
top discard, the others are offered that discard in turn (only those who could meld it or lay it
off are asked). Whoever buys it takes the top card of the stock with it as a penalty, and the
drawer then draws as they meant to.

A turn that runs out of time (8 December 2026, here, in Rummy and in Contract Rummy): any cards
put down that cannot stay (a first meld short of the opening count, part of a contract, a loose
Joker) go back. In Kalooki the discard taken for them goes back too and the turn is played out
from the stock; in Rummy and Contract Rummy the discard taken stays as the turn's draw. Then the
dearest card is thrown (a Joker only if nothing else can go), all in one move, so it costs one strike. A
card put back is not offered for buying.

House rules added on 7 December 2026 (tested, live by e95b957), each off by default, from Pagat's
Kalookie page:

- **Going Past the Limit: Buy Back In Once** (offered when the game ends When One Player Is Left).
  The first time a player goes past the limit they come straight back in, on the highest score of
  the players still within it; the second time they are out. There are no stakes here, so it is not
  a choice: everyone buys back in once (Pagat allows twice, for a stake).
- **Adding to a Run: Two at Most on One End in a Turn.** In one turn no more than two cards may go
  on the same end of a run, anyone's; the other end is counted apart, and swapping a card for a
  Joker is not adding one. Cards taken back are taken off the count.
- **Three Cards or Fewer: Must Be Called.** A player who ends their turn with one, two or three
  cards must say so. The Discard button does it for you ("Discard the 9♦ and Call") and the
  computer always calls, so in practice it is missed only when a turn's time runs out and the
  discard is made for the player: they then may not go out on their next turn, as Pagat has it.
- **When the Stock Runs Out: Reshuffled Every Time**, as in Rummy above; the eleventh time in one
  hand voids the hand.

A game saved before these settings plays as it always did. Left out for now: stakes.

### Contract Rummy

Added on 7 December 2026 (tested, live by e95b957). Three to eight players, a fixed number of deals,
each with its own contract: the melds a player's first lay-down must be. It has its own page at
`/contract-rummy` (also called Liverpool Rummy and Shanghai Rummy), and its two best-known ways
pages at `/liverpool-rummy` and `/shanghai-rummy`. The engine is Rummy's (`engine/contract.js`
asks `engine/rummy.js` for it), with Kalooki's buying, Jokers and two packs, and Kalooki's 40-point
first meld turned into a check of each deal's contract. The **Contracts** setting picks the way:

- **Liverpool** (seven deals, the default; Pagat's Liverpool Rummy): two sets; a set and a run;
  two runs; three sets; two sets and a run; a set and two runs; three runs. Ten cards in the first
  three deals, twelve in the last four. The ace is high or low. In the seventh deal a player goes
  out all at once, every card in melds, with no discard. Aces and Jokers count 15.
- **Shanghai** (ten deals, eleven cards each): Liverpool's seven, then a set and a run of ten,
  three sets and a run of five, and three runs of five. The ace is high only, and a meld holds
  one Joker at most. Cards 2 to 9 count 5, tens and picture cards 10, aces 15 and Jokers 50.
  Sources differ on the last three contracts and the scores: this is the commonest list (as
  bargames101 and others give it), with Pagat's Joker at 50.
- **Jamaican Kalooki** (nine deals, from the ASAJ rules of 2025): three sets; two sets and a run;
  a set and two runs; three runs; four sets; three sets and a run; two sets and two runs; a set
  and three runs; four runs. Nine cards in the first deal, one more each deal up to sixteen. A set
  needs two real cards, no two Jokers sit side by side in a run, the runs of one contract are in
  different suits, a Joker is never discarded, and a player who is down draws from the stock only
  but may lay down new melds as well as lay off. Jokers count 50, black aces 15 and red aces 1;
  going out in one go doubles the deal. The stock is remade once; if it runs out again the deal is
  void and dealt again.

In all three a set is three or more of a rank, any suits (two packs may give one card twice), and
the sets of one contract are of different ranks; a run is four or more in one suit. The contract
is laid in one turn, exactly the melds asked for (each may be longer), and until then nothing may
be laid off; after it, cards go on any meld, the same turn included. Holding the card a Joker in a
run stands for, a player who is down may swap it in and take the Joker. A discard passed over is
offered for buying round the table (only to a player it could help), with a penalty card from the stock: three buys a deal each,
and none once down. Up to four players use two packs and four Jokers, five or six three packs and
six Jokers, seven or eight four packs and eight. Liverpool and Shanghai remake the stock as often
as it runs out (ten times in a deal at most), and if it is gone for good everyone counts what they
hold. The lowest total after the last deal wins.

The computer plans its contract from all its cards at once (an exact search over the sets and runs
its hand could make, Jokers included), keeps the cards that bring it nearer and throws the rest,
highest first; it takes or buys a discard only when it shortens the way to the contract, lays the
contract down as soon as it can (in Liverpool's last deal only with every card), and lays off all
it can once down.

Left out for now: Jamaican Kalooki's rule that a Joker taken back from a run must be moved to an
end (here its Jokers are simply never taken back), a page of its own for Jamaican Kalooki, and the
many local lists of contracts beyond these three.

### Rummy 500

Added on 8 December 2026 (tested, live by 7064ad5). Two to eight players, as Pagat's 500 Rum page
gives the game; it has its own page at `/rummy-500` (also called 500 Rum and Pinochle Rummy) and
is on the pages for two, three, four and groups. The engine is Rummy's (`engine/rummy500.js` asks
`engine/rummy.js` for it, as Kalooki and Contract Rummy do).

- **The deal.** Thirteen cards each for two players, seven for three or more. One deck up to four
  players, two shuffled together for five to eight (Pagat: "when 5 or more people play"). The
  stock's top card starts the discard pile.
- **The discard pile** is spread on the table, oldest first, every card showing. On your draw the
  cards you may take are lit; tapping one lifts it, ringed, with every card above it, and the
  button says how many come with it ("Take the 7♥ and 3 Cards Above It"); the rest of the pile
  dims. On a phone the pile wraps ten cards a row in the clear strip between the side seats.
- **Taking from it.** Any card, with every card above it; the deepest card taken must be used at
  once, in a new meld or laid off on one on the table (Pagat allows either), and the table refuses
  a take whose deepest card would go nowhere (8 December 2026: or, Going Out Only on a Discard,
  would go down only with every card left, keeping none back for the discard). It must go down before any other meld or lay-off
  that turn, and before the discard. Until it has, the cards can be put back where they were.
  **The Top Discard** setting: Must Be Used at Once (the default; Pagat notes that the books
  generally require any card taken from the pile to be melded) or May Be Kept (Pagat's main rule:
  taken alone it may be kept, but not thrown straight back). After taking more than one card,
  any card may be thrown, the old top card too (Pagat).
- **Melds** as in Rummy: a set of three or four of one rank, each of a different suit (two decks
  included), or a run of three or more in one suit, the ace low (A 2 3) or high (Q K A), never
  round the corner. Cards may be laid off on anyone's meld.
- **Scoring.** Each meld scores for whoever laid it, each card laid off for whoever laid it off
  (each meld keeps `own`, whose each card is), and at the end of the hand everyone scores what
  they have put down less what they still hold: aces 15, but 1 melded low in A 2 3; tens and
  pictures 10; the rest their number; a Joker 15. Totals can go below nought. The seats show each
  player's melded points beside their score as the hand goes ("12 Pts · Melded 45"), the line
  above your hand shows yours and what your hand would cost, your own cards in the melds are
  underlined in gold, and a meld's tooltip names who laid off what. The hand's result shows
  Melded, In Hand and Total for everyone, and the score sheet keeps each hand.
- **Going out.** A hand ends when someone has no cards left. **Going Out**: On Any Card (Pagat's
  main rule: melding or laying off your last card ends it, no discard needed) or Only on a
  Discard (one card always kept back). No bonus for going out in one go.
- **The stock** is never remade. The player to draw may still take from the pile; drawing from
  the empty stock ("End the Hand") ends the hand, and everyone scores as things stand (Pagat).
- **The game** is to 500 (**Play To** 250 for a short one): once anyone has 500 or more after a
  hand, the highest wins; tied for highest, another hand is played. Pagat's page says both "500
  or more" and "exceed 500"; this takes the first. Whoever went out does not need to be the one
  who wins.
- **Jokers** (setting, off by default as in the American rules; Pagat has two): wild, 15 melded or
  held, and a Joker once melded stays the card it stands for (Pagat: its rank "cannot
  subsequently be changed"), so unlike Rummy it is never swapped out.

The computer weighs a hand by what it could put down now (its best melds, and cards laid off on
the table and on those melds) against what it would still hold, the held cards counting for more
as the hand nears its end (an opponent down to a few cards, or the stock nearly gone). It looks up
to fifteen cards down the pile and takes from deep in it only when what it gains beats a stock
draw by a margin, the cards that come with it counted against it; then it puts the deepest card
down first, melds all it can and lays off all it can.

Left out: calling "Rummy!" on a discard that could have been melded (Pagat's out-of-turn claim),
floating, partnerships, and the 1500, 2500 and 5000 forms.

### Gin Rummy

Two players, one pack, ten cards each, as Pagat writes the game up (`engine/gin.js`). Also
called Gin; it has its own page at `/gin-rummy`, and Oklahoma Gin one at `/oklahoma-gin`.

- **The upcard.** After the deal one card is turned up to start the discard pile. The non-dealer
  may take it; if they pass, the dealer may; if both pass, the non-dealer draws from the stock.
  Whoever takes it discards, and play goes on from there.
- **A turn.** Take one card, from the stock or the top of the discard pile, then discard one. A
  card just taken from the discard pile cannot be thrown straight back (one taken on an earlier
  turn can). Nothing is laid on the table during the hand: melds stay in the hand.
- **Melds and deadwood.** A set is three or four of a rank, a run three or more in order in one
  suit, the ace low only (A 2 3, never Q K A). Cards in no meld are deadwood: picture cards and
  tens 10, aces 1, the rest their number. A hand is always counted the way that leaves the least
  deadwood (the table works it out; the player never arranges melds by hand). Your own hand shows
  its melds grouped, with the deadwood after them and its count; it can also be grouped by suit or
  by rank.
- **Knocking.** On your turn, once the cards left out of your melds come to 10 or less after
  your discard, you may knock with that discard. Both hands go face up. The defender lays off
  whatever they can on the knocker's melds (on the end of a run, and on from there, or as a set's
  fourth card), having first made their own melds in whichever way leaves them least. The
  knocker scores the difference between the two counts.
- **Undercut.** If the defender's count is the same as the knocker's, or lower, the defender
  scores the difference and an undercut bonus of 25 (10 as a setting).
- **Gin.** Knocking with no deadwood at all: 25 and the defender's whole count, with no laying
  off, and it can never be undercut.
- **A drawn hand.** If only two cards are left in the stock and the player who drew the
  third-last discards without knocking, nobody scores and the same dealer deals again. Otherwise
  the winner of a hand deals the next (the usual rule; some play the loser, some take turns).
- **The game** goes to 100 (150 or 250 as settings). The player who gets there adds a game bonus
  of 100, both players add 25 for every hand they won (the line or box bonus, which does not count
  towards the target), and one whose opponent scored nothing at all (a shutout, or schneider) has
  their whole total doubled. Then, as Pagat has it, the higher total wins, by the difference: the
  box bonuses can carry the other player past the one who reached the target (since 8 December
  2026; before, the player who reached it was named the winner even on the lower total). Equal
  totals are a draw. The result records these totals, and the score sheet puts the bonuses on the
  last hand's line, so it still adds up.

Settings: **Big Gin** (off by default): with all eleven cards in melds after the draw, a player
may go out without discarding, for 31 and the defender's count. **Oklahoma** (off by default): the
first upcard's value is the most deadwood a player may knock with that hand (picture cards 10;
an ace means gin only), and a spade upcard doubles whatever the hand scores, its bonuses
included. **Undercut Bonus**: 25 or 10.

The computer melds to leave the least deadwood; takes the top discard when it goes straight into
a meld (or improves a weak hand a good deal with a low card); throws the card it can best do
without, counting the unseen cards that would still make its loose cards into melds and keeping
back cards next to ones its opponent took from the pile; and knocks when it can early in a hand,
asking for less deadwood as the stock runs down. It goes gin, and Big Gin, whenever it can. It
sees only what a player at the table sees. A player whose time runs out has the upcard passed,
a card drawn from the stock and the computer's discard played for them, but is never knocked for.

Left out for now: choosing your own melds when knocking (the table's arrangement always leaves the
least deadwood, though a player might lay theirs out to give fewer cards to lay off), and the
Hollywood scoring of three games at once.

### Blackjack

Everyone plays their own hand against the dealer, who is always the computer. One to five players
(the computer takes any seat nobody fills), over 5, 10, 20 or 40 hands. Rules: Casino Blackjack
(below, and the game as it always was here), Pontoon, Free Bet Blackjack, Spanish 21, or Custom.

- **Betting.** 10 to 500 a hand from a starting stake of 500, 1,000 or 2,000. A player who cannot
  cover the smallest bet is staked again, and the new stake counts against them.
- **Playing.** Hit, Stand, Double (the bet doubled for exactly one more card) or Split a pair
  into two hands with a bet on each. A hand is split once only, and split Aces get one card each.
  A 21 made on a split hand is not a blackjack.
- **The dealer** turns over the hidden card when everyone has played and draws to 17. A blackjack
  pays 3 to 2; a dealer's blackjack ends the hand before anyone plays. As a setting the dealer
  takes no hole card, as in Europe: the second card comes after everyone has played, and a dealer
  blackjack then takes doubled and split bets too.
- **Insurance** (a setting): when the dealer shows an Ace, everyone may stake half their bet that
  the dealer has blackjack, paid 2 to 1, before the dealer looks. A player holding a blackjack may
  take even money instead, paid at once whatever the dealer has.
- **The end.** After the last hand, whoever is furthest ahead of what they were staked wins. The
  results list shows each player as so many chips ahead or behind.

Settings: the number of decks (1, 2, 4, 6 or 8; the shoe is shuffled again when it runs low),
whether the dealer stands or hits on a soft 17, a blackjack paying 3 to 2, 6 to 5 or 2 to 1,
Spanish decks of 48 cards without the 10s, doubling on any first two cards, on any number of cards
(Spanish 21's way), only on 9, 10 or 11, or buying cards instead (Pontoon's way, below), the
double-down rescue, a player's 21 always winning, bonuses on 21,
doubling after a split allowed or not, splitting once or up to four hands, split Aces (one card
each; one card each but another Ace may be split again; or played as normal hands), splitting tens
as any two or only the same rank, a five-card charlie (five cards without going over win at once
unless the dealer has blackjack, at evens or 2 to 1), Surrender (half the bet back on the first two
cards: Late, once the dealer has looked for blackjack, or Early, a step before the dealer looks, when
an Ace or a ten shows; at a table with no hole card Late plays as Early, the surrender coming before
the dealer's second card, so a dealer blackjack made with it does not take a surrendered hand),
insurance, the hole card (or both the dealer's cards face down), ties with
the dealer (the bet returned or lost), standing on any total or only on 15 or more, free bets, and
a side bet.

- **Side bets.** Off, Perfect Pairs or 21+3: a second bet of 10 to 50, chosen above the bet
  buttons (it stays chosen from hand to hand), placed with the main bet and settled as soon as its
  cards are known. Perfect Pairs, on the first two cards: 25 to 1 for the same card twice, 12 to 1
  for a pair in one colour, 6 to 1 for a pair in red and black. 21+3, the two cards and the dealer's
  card on show as a three-card poker hand: suited three of a kind 100 to 1, straight flush 40,
  three of a kind 30, straight 10 (A-2-3 and Q-K-A, not K-A-2), flush 5. With both the dealer's
  cards face down, 21+3 waits for them to be turned over.
- **Free Bet Blackjack** (Rules: Free Bet Blackjack; or Free Bets: On). Doubling on a hard 9, 10
  or 11 and splitting any pair but tens (up to four hands) are free: the house puts up the extra
  bet, a win pays it as if it were the player's, and a loss costs only the player's own. In return
  a dealer's 22 is a push for every hand still in. The rule set also has the dealer hit a soft 17.
  Tens may still be split at the player's own cost.
- **Pontoon** (Rules: Pontoon; a page of its own at `/pontoon`). The British game, after Pagat: the
  banker (still the computer) wins ties, a pontoon against the banker's pontoon included; both the
  banker's cards stay face down until everyone has played, though a banker's pontoon is shown at
  once and takes every stake; a player may stick only on 15 or more; a pontoon (an Ace and a ten
  card) and a five card trick pay 2 to 1; only cards of the same rank split, up to four hands, and
  split Aces play on as normal hands. Instead of doubling a player may buy a card, adding the first
  bet to the stake again, until they first twist; a fifth card that cannot take the hand over 21 can
  only be twisted. The table says Banker, Twist, Stick, Buy and Pontoon, and its drawer tells
  Pontoon's rules. Simplified: there is no passing of the bank, the banker draws to 17 like a dealer
  and has no five card trick of its own, a banker's pontoon takes one stake rather than two (one of
  Pagat's variations), a buy is always the first bet again rather than any amount up to twice it,
  bets go down before the first card is seen, and a 21 in two cards after a split is an ordinary 21.

- **Spanish 21** (Rules: Spanish 21; a page of its own at `/spanish-21`; added 8 December 2026,
  tested, live by 7064ad5). After the Wizard of Odds' Spanish 21 page: six Spanish decks of 48 cards,
  the four 10s taken out and the picture cards kept (eight is a choice of Decks); the dealer hits a
  soft 17 (a setting), looks for blackjack under a picture card or an Ace, and a dealer blackjack
  ends the hand. A player's 21 always wins, against the dealer's 21 too, and a player's blackjack
  beats the dealer's, paid 3 to 2. Doubling on any number of cards (one card more), doubling after a
  split, splitting and splitting again to four hands, Aces included, split Aces played on as normal
  hands, and late surrender. **Double-Down Rescue** (a setting): once a doubled hand has its card and
  is short of 21, it may stand or be rescued, giving up the first bet and taking back the double.
  **Bonuses on 21** (a setting): a 21 of five cards pays 3 to 2, six 2 to 1, seven or more 3 to 1; a
  6-7-8 or 7-7-7 (three cards) 3 to 2, 2 to 1 in one suit, 3 to 1 in spades; never on a doubled
  hand nor, as at most casinos (the Wizard says the game was meant to pay them), on a split one. A
  bonus is paid when the hand wins, which a 21 always does here; with the bonuses on and the 21
  rule off, a bonus 21 still has to beat the dealer. The suited 7-7-7 super bonus against a dealer's
  7 (a fixed 1,000 or 5,000 dollars, with an envy bonus for the table) is left out: the chips are
  worth nothing and it is worth about 0.03% to the player. Each rule is its own setting, so any of
  them can be had at a Casino table, and Spanish decks with blackjack's other rules.

The computer plays basic strategy for the table's rules: it takes free splits and free doubles,
surrenders early by the chart, plays for a five-card charlie on four cards, and against a banker
whose cards are both hidden it splits Aces, 9s and 8s, buys on a hard 9 to 11 or a soft 16 or
less, and stands on 15 or more or a soft 19. With Spanish decks it plays the Wizard of Odds' Spanish
21 charts (one for a dealer hitting a soft 17, one standing), which hit more and count cards in the
hand: 16 against a 2 stands on up to five cards and hits on six (on five where the dealer stands on soft 17), a 7 and an 8 against a 2 hit for a
6-7-8, 11 against an Ace doubles on two cards only; it rescues a doubled 12 to 16 against an 8 or
more and a doubled 17 against an Ace, and splits suited 7s against a 7 where the Wizard hits them
for the super bonus. Over long runs of flat bets (16 million hands each) it gets back about 99.2% of its
first bets with the dealer hitting a soft 17 and 99.6% standing (house edges the Wizard gives as
0.76% and 0.40% with the super bonus). It never insures and never makes a side bet. A game
saved before the rule sets existed has none of the new settings and plays on exactly as before.

Changed on 8 December 2026 (live from 9 December 2026): a shoe that runs out in the middle of a hand is
made again from the discards, leaving out every card on the table (a one-deck table could deal a
card that was already showing). The computer's basic strategy follows the standard charts' changes
for the rules: with no doubling after a split it splits 2s and 3s only against a 4 to 7, 6s against a
3 to 6 and never 4s; where the dealer hits a soft 17 it doubles a soft 19 against a 6 and a soft 18
against a 2, and surrenders 15 and 17 against an Ace; 11 against an Ace is hit with four decks or
more and the dealer standing on soft 17, doubled otherwise. At a Free Bet table a dealer's 22 is
told as a push ("The Dealer Made 22: Every Hand Still In Pushes", and 22: Push on the felt), not a
bust, and the drawer tells Free Bet Blackjack's own rules.

### Solitaire

Klondike, alone or as a race for two to four. The four suits are built up from the Ace on the
foundations; on the seven columns cards are built down in alternating colours, and only a King
fills an empty column, unless **Empty Columns** is set to Any Card (Kings Only is the default, and
always the Daily Solitaire's). With any card, the computer players fill an empty column from the
waste only with a King. Either way, the No More Moves check also looks through, up to a few
thousand ways, how the columns and foundations could be rearranged (cards brought down off the
foundations, columns emptied and filled again, by any card or only a King as the table plays)
before it says so.

- **Moving.** Tap a card and it goes where it can: home to a foundation first, otherwise to the
  one column that will take it. With more than one place to go, the places light up and the
  next tap chooses. A face-up run moves together. Cards can be dragged too, by mouse or finger:
  the places a card can go light up as it is lifted, anywhere under a column counts as that
  column, and a card let go anywhere else goes back. A card on a foundation is only picked up by a
  tap (the columns that take it light up), never sent down by itself; a card that can go nowhere
  shakes.
- **The board fits the screen.** The cards are as large as the width and the height allow (up to
  130 wide, the board up to 70% of a wide screen), so a phone on its side shows the whole board;
  the face-up cards on the columns spread out where there is room and close up where there is
  not, the same step for every column. FreeCell and Spider are laid out the same way.
- **The stock** turns one card at a time or three, and can be gone through without limit, three
  times, or once; with a limit, **Pass 2 of 3** shows under the stock and in the top bar.
- **Cards Go Home** (a setting): by hand (the default, and always for the Daily Solitaire) or by
  themselves, where a card no card still out could need goes home at once, as in FreeCell (an Ace
  or a 2, or a card whose two cards of the other colour a rank below are home); an Ace showing at
  the deal goes before the first move. Undo takes them back with the move that let them go.
- **Hint** (playing alone, not on the Daily Solitaire): the computer player's next move from what
  the player can see, lit up (or the stock, or Finish), counted on the button.
- **Keys** in all five patience games: Z or Backspace for Undo, Space or D to draw (Spider: to
  deal), H for a hint where there is one. The buttons and the stock say so when pointed at.
- **No More Moves** (a setting, on by default, and always on for the Daily Solitaire): once the
  stock has been gone through with nothing played, and nothing on the columns can usefully move,
  the table says No More Moves and offers **Undo Last Move** and **Give Up**. The check errs
  towards "there is still a move": `test/sim.js` searches every position it calls stuck for a way
  on and has never found one.
- **Undo** takes back one move at a time (the last 400). **Finish** appears when every card on the
  columns is face up and the rest can be played home from there, stock and waste included (always
  so in Draw One with no limit), and plays it out. The No More Moves notice sits low on the felt,
  so the cards stay in sight.
- **Solved.** When the last card goes home the four piles fly apart, kings first, each card
  bouncing away across the felt, with a short flourish of sound. A tap stops it. The result waits
  for the cards at most about five seconds (Spider's 104 leave faster).
- **Scoring** (a setting for one player; races and the Daily Solitaire are always timed, since a
  race is decided by cards home and the daily board by time). **Time** (the default) as before.
  **Standard Points**, as in Windows Solitaire (Wikipedia's Klondike article): 5 for a card from the
  waste to a column, 10 for a card home from the waste or a column, 5 for turning a card over, 15
  off for a card brought back down off a foundation, 100 off each time through the stock again
  when drawing one (none when drawing three), never below nothing; when the game ends, 2 off for
  every ten seconds and, for a game that comes out in 30 seconds or more, a bonus of 700,000
  divided by the seconds. Undo takes the points back with the move. **Vegas**: the deal costs $52
  and each card home pays $5, so 11 home breaks even. **Vegas, Running Total** keeps a total from
  game to game on the device (`ct.solitaire.vegas`), with a button to start it again. The score
  shows in the prompt and in the result.
- **One player.** The result is the time taken when the game comes out, or the number of cards
  got home when it is given up. A game for one is kept on the device as it is played
  (`ct.solitaire.save` in the browser's storage): leave it, or close the page, and the Solitaire
  page offers **Resume Your Game** with the cards, the moves that can be taken back and the time
  played as they were. Time away is not counted. A new game for one takes its place once a move
  is made in it; finishing or giving up clears it.
- **A race** (two to four players, against the computer or at a shared table). Everyone is dealt
  the same cards and plays their own at their own pace; nobody takes turns. A row of bars along
  the top shows how many cards each player has home, and who has stopped. Nothing of anyone
  else's layout is sent to a player, since it would give away the deal; somebody watching sees
  the bars only.
- **Winning a race.** The first to get all 52 cards home wins. If nobody does, the most cards
  home wins, and level on cards, whoever reached that number first. The race ends as soon as that
  is settled: when everyone has stopped, or when the one player still going is already ahead of
  all who have. A player who gives up keeps their count and watches the rest.
- **Computer players** in a race play at a steady human pace, do not all make the same choices,
  and give up after a trip through the stock that changes nothing. Once nobody is left playing
  for themselves they finish quickly. A shared Solitaire table always has at least two seats.
- **Daily Solitaire:** one deal a day, the same cards for everyone on that date (the day changes
  at midnight where the player is: see the Daily Scatter below), played alone against the clock
  from the Solitaire page: drawing one card, as often as
  you like. The day's deal can always be solved. It is made from the date: shuffles are tried
  one after another until the computer player, which never looks ahead, gets one out, so a
  person can too. The result can be shared.
- **The day's board:** as with the Daily Scatter, where there is a server the day's deal is
  played at a table of one on it, so the server does the timing, and each player's best time of
  the day goes on a board anyone can see, with the name they gave. Only a game that comes out
  has a time. One got out in under forty seconds is taken for a script and left off, and so is
  one the computer played any part of. Boards are kept for three weeks
  (`data/daily-solitaire.jsonl`). A player whose connection drops in the middle (a phone that
  locks) is waited for: the game stands still until they come back, and is closed after ten
  minutes away, never played out by the computer, where a racer is covered after twelve seconds; the clock runs on meanwhile. Opened without a server, the deal is
  played in the browser and only that device keeps the time.

### Pyramid and TriPeaks (8 December 2026)

Two more patience games, each with its own tile and page (`/pyramid-solitaire`, `/tripeaks`), alone
or as a race for two to four, built on what Solitaire has: tapping, Undo, the clock, the race bars,
the No More Moves notice, the results, and a deal of the day with its board. What they share is in
`engine/patience.js`; each game's own layout, moves and computer play are in `engine/pyramid.js` and
`engine/tripeaks.js`, and both tables are drawn in `js/patience.js`, which borrows `js/ui.js`'s
helpers (`CTUI.kit`) and adds itself to its tables (`CTUI.games`).

- **Pyramid.** 28 cards face up in seven rows, each row half covering the one above. Two uncovered
  cards making 13 are taken (Jack 11, Queen 12), a King alone. The stock is turned a card at a time:
  the card just turned, and the top of the waste beneath it, pair with any uncovered card or with
  each other (Wikipedia's Pyramid article). Clearing the pyramid wins; the stock and waste need not
  be cleared, as in Microsoft's Pyramid and Wikipedia's "Relaxed Pyramid". **Times Through the
  Stock**: Three (the default: BVS Solitaire's rules, which Pagat links to for Pyramid, give "two
  redeals", and most computer Pyramids play three), Two or Once. The stock sits in the pyramid's
  empty top left corner and the waste in the top right, so the whole layout fits a phone.
- **TriPeaks.** Three peaks of 3, 6 and 9 cards face down over a row of 10 face up, each row half
  covering the one above; one stock card starts the waste. An uncovered card one higher or lower,
  of any suit, goes onto the waste; a face-down card turns up once nothing lies over it; with nothing
  to play the next stock card goes onto the waste; the stock is gone through once. **King and Ace**:
  Next to Each Other (the default, as BVS and most computer TriPeaks play: a King or a 2 on an Ace),
  or Ace Low Only. **Scoring** (one player): Time, or Streaks as BVS scores them: each card in a run
  one more than the last, 5 off for each stock card (it ends the run), 15 for each of the first two
  peaks and 30 for the last. **Undo a Stock Turn**: Not Allowed (the default, and always on the
  Daily TriPeaks: a card turned from the stock stays turned, and the moves before it can no longer
  be taken back either, so the stock cannot be peeked at and undone for free) or Allowed (Undo takes
  the turn back with its points and streak, as it did before 9 December 2026). On a phone the ten across are about 35 pixels wide; the stock and the
  waste sit under the peaks, larger.
- **Tapping.** Pyramid: a King goes at a tap; a card with only one partner on show goes with it;
  with more than one the partners light up and the next tap chooses. TriPeaks: a card that will go
  goes at a tap; one that will not shakes. No dragging.
- **No More Moves** (a setting, on by default, always on for the day's deal) is said as soon as it
  is certain, which in both games can be worked out exactly: in Pyramid, when no card on show, and
  none the stock can still bring up however often it is turned, makes 13 or is a King; in TriPeaks,
  when no card on show goes on the waste or on any card left in the stock. `test/patience.js` checks
  it against a search of every move that could be made after any number of turns of the stock, at
  well over a thousand positions, both ways round.
- **Hint** (playing alone, not the day's deal): lights up the computer's move, or the stock, in
  the same green as Solitaire's, FreeCell's and Spider's, and counts itself on the button for the deal.
- **The computer** plays only on what a player could see (face-down cards and the stock's order
  are not looked at): in Pyramid, a King at once, else the pair worth most (pyramid cards over stock
  cards, and cards it uncovers, most of all a King or a card whose partner is showing); in TriPeaks,
  the start of the longest run it can see, turning up most face-down cards. It gives up once there is
  no way on. It clears about a third of Pyramid deals (three times through) and half of TriPeaks.
- **Races** as Solitaire's: everyone has the same deal; the first to clear all 28 wins, else the
  most cleared, level to whoever got there first. A shared table is always a race.
- **The Daily Pyramid and Daily TriPeaks**: one deal a day for each, the same for everyone and one
  the computer clears (shuffles made from the date until it does), from 8 December 2026. Played at a
  table of one on the server, which keeps the time; each has its own board
  (`data/daily-pyramid.jsonl`, `data/daily-tripeaks.jsonl`; a clear in under twenty seconds is
  taken for a script), its own best times on the device and its own previous days. The deals are
  pinned in `test/patience.js`.
- **Results**: the cards cleared (of 28), with the time for a game cleared.
- A game for one is kept on the device as it is played (`ct.pyramid.save`, `ct.tripeaks.save`) and
  offered back as **Resume Your Game**, as Solitaire's is (not a daily deal, which is the server's).
- Not done: there is no win animation beyond the fanfare.

### FreeCell

All 52 cards dealt face up into eight columns, with four free cells and four foundations
(`engine/freecell.js`). The suits are built up from the Ace on the foundations; on the columns,
cards are built down in alternating colours. A free cell holds any one card, and any card or run
fills an empty column. Cards never come back off the foundations. Played alone or as a race for
two to four, with the same table as Solitaire: tapping and dragging, the race bars, the result
and the flourish when it comes out.

- **Deals by number.** Deals are Microsoft's, numbered 1 to 32,000, made by the same generator
  (its random numbers, seed × 214013 + 2531011, drawn into a pack ordered Ace to King, clubs,
  diamonds, hearts, spades), so deal 1 here is deal 1 in Windows. The FreeCell page has **Play a
  Deal by Number**; a deal at random is one of the 32,000 except 11982, the one that cannot be
  won. **Play Deal #N Again** replays a deal asked for by number. `test/sim.js` checks deals 1
  and 617 card for card against the published layouts.
- **Supermoves.** A run in order moves together when there is room for it to go a card at a time
  through the free cells and empty columns: (free cells + 1), doubled for each empty column, not
  counting an empty column it goes into.
- **Moving.** A tap sends a card home if it can go, else to the one column that takes it (with
  more than one, the places light up for a choice), else a single card to a free cell and a run
  to an empty column.
- **Free Cells** (a setting): four, three or two. The deal numbers are the same whatever is chosen.
- **Safe Cards Go Home** (a setting): by themselves (the default, as in Windows FreeCell) or by
  hand. A card goes by itself after a move when no card still out could need it: an Ace or a 2,
  or a card whose two cards of the other colour a rank below are home. Undo takes them back with
  the move. An Ace at the foot of a column as dealt goes home at once (a deal made before this
  change, saved or raced, is kept as it was).
- **Too long a run.** Tapped, or dragged and let go, a run that would fit but for its length
  says how many cards the free cells and empty columns allow.
- **No More Moves** (a setting, on by default, always on for the Daily FreeCell): the positions
  that can be reached a card at a time are looked through, up to a few thousand, for one where a
  card goes home; only when there are none is the player told. `test/sim.js` checks every
  position it calls stuck with a search of its own through the real rules.
- **Hint** (playing alone, not on the Daily FreeCell): the computer works out a way through from
  where the player stands and lights up its next move, or says it found none. **Finish** appears
  once every column is in order.
- **The computer** solves a deal by a best-first search: safe cards home after every move, the
  position that looks nearest to solved tried next (cards not home, cards lying on the next card
  each suit needs, cards out of order, full free cells), tried again with different choices when
  a search runs out. It gets about 99 deals in 100 out within its budget, in a fraction of a
  second. Computer players in a race play the way it finds at a steady human pace.
- **Daily FreeCell:** one deal a day, the same for everyone, from the FreeCell page, played alone
  against the clock with four free cells: shuffled from the date and checked by the computer, so
  it can always be won (it shows no deal number, which would give the layout away). Its board is
  `data/daily-freecell.jsonl` (nothing under forty seconds or over an hour), with previous days
  as for the other daily games. The first was 8 December 2026.

### Spider

Two packs, 104 cards, in ten columns (`engine/spider.js`): six to each of the first four columns
and five to the rest, only the last of each face up, and 50 left to deal. Cards are built down a
rank at a time in any suit, but only a run of one suit moves together. A run of one suit from King
down to Ace goes off the table by itself, and the card beneath is turned over; all eight off and
the game is won. Any card or run fills an empty column. Alone or as a race for two to four.

- **Dealing.** The stock deals a card face up onto every column, five times, but only while no
  column is empty, as Microsoft's Spider plays it. With fewer cards left on the columns than
  there are columns, it deals regardless (a game could otherwise never be finished).
- **Suits** (a setting): One (eight runs of spades), Two (spades and hearts) or Four (the two
  packs as they are).
- **Scoring** (a setting for one player): Time, or Points as Windows Spider scores them: 500 to
  start, a point off for every move and deal, 100 for each run off. Taking a move back does not
  give its point back. Races and the Daily Spider are timed.
- **No More Moves** (a setting, on by default, always on for the Daily Spider): said once the
  stock is dealt and nothing on the columns would ever turn a card over or take a run off,
  checked as FreeCell's is.
- **Hint** (playing alone, not on the Daily Spider): the computer player's next move, worked out
  from what the player can see, lit up (or the stock, when it would deal), counted on the button.
- **The computer** looks through the positions the columns can reach, a thousand or so, and heads
  for the best: runs off count most, then cards turned over, empty columns and cards in suit.
  When nothing looks better it fills every empty column and deals. It gets about four one-suit
  deals in five out, and few with two or four suits: it does not plan far enough ahead.
- **Daily Spider:** one suit, one deal a day, the same for everyone, one the computer has got
  out, so it can always be won. Its board is `data/daily-spider.jsonl` (nothing under sixty
  seconds or over two hours). The first was 8 December 2026.

A game for one of either is kept on the device as it is played (`ct.freecell.save`, `ct.spider.save`)
and offered back as **Resume Your Game**, as Solitaire's is; a daily deal is not, being the server's.

### 52 Pickup

The joke game: the deck is thrown across the table and everyone grabs what they can. There are no
turns; the first click or tap on a card takes it into your hand, and at a shared table the server
decides who got there first.

- **Scoring:** one point a card, or each card's value (ace 1 up to king 13).
- **Players:** one to six. With one it is you against the clock, and your best time is kept on the
  device. Otherwise the computer takes any seat nobody fills, at a pace of Sleepy, Lively or Frantic.
- **Length:** one, three or five throws, points added up, the game won in all the throws' times
  together. Alone it is one throw (8 December 2026: Length is not offered, and a game alone or a
  day's scatter asked for more is one throw, so the time kept is the whole game's).
- **Mystery Cards** (two or more players): ten cards land face down and score a hidden amount in
  place of their own, shown to everyone as they are picked up. Most are worth extra (up to +5), two
  are worth nothing and two cost points (−2, −3); seven times those when cards score their value.
- **The countdown:** once the cards have landed the table counts 3, 2, 1, Go!, and the clock
  starts on Go. Nothing can be picked up before it.
- **Daily Scatter:** one fixed scatter a day, the same cards in the same places for everyone.
  It is played alone against the clock from the 52 Pickup page, and the result can be shared.
- **Daily Flutter** (from 7 December 2026): the deck flutters down Kings first, in a loose grid
  so the Aces land on top and nothing is hidden, the same way for everyone that day. It is picked
  up with each suit in order, Ace to King, all four suits at once: the next card of any suit may be
  taken (the 2♥ once the A♥ is in); a card out of order shakes and stays.
  Its own board (`data/daily-flutter.jsonl`, nothing under eighteen seconds), its own best times on
  the device, and its own previous days.
- **Which day it is:** the date where the player is, so the new day's game arrives at their own
  midnight and 6 December's is the same cards for everyone, whenever their 6 December falls. The
  page gives its date when it asks for the game (and again for Play Again); the server believes
  it as far as it could be true (clocks run from 12 hours behind Greenwich to 14 ahead, so a
  date outside that span is today nowhere) and otherwise uses the date in Greenwich (`dayFor` in
  `engine/cards.js`). The board shown is the one for the player's date
  (`/api/daily?day=2026-12-06`). A day's board therefore takes times for about two days, as the
  date passes round the world.
- **Previous days:** under the day's board each daily game lists the days before today, back to
  its first (the Scatter's was 5 December 2026, the Solitaire's 6 December, FreeCell's and Spider's 8 December: `since` in each
  engine), and any can be played again. It is that day's own cards, timed, and the best time on
  each day is kept on the device (shown in the list), but a day played again does not go on
  that day's board: the board is for those who played on the day. A day to come is never dealt.
  A day opens to show that day's fastest and a button to play it.
- **The count down:** every daily deal, today's or a day before, starts as 52 Pickup's scramble
  does: the table counts 3, 2, 1, and Go, with the cards covered by the felt, and the clock
  starts on Go (`COUNT_MS` in engine/cards.js; the patience engines' `count` phase, ended by
  `advance`). Until Go the board is inert (no card can be tabbed to, pressed or read out) and the
  table sends every card face down in its own place (`DOWN` and `hide` in engine/cards.js), so the
  deal cannot be read from the page or the event stream either; at Go a screen reader hears "Go!". Before, a patience daily's clock waited for the first move, so a player could
  study the deal first. Practice games still start the clock at the first move.
- **The days' games are pinned.** They are made from the date by the code, so a restart or a new
  version changes nothing, unless the version changes the code that makes them (the shuffle,
  the numbers drawn from a date, the computer's Solitaire, the scatter's layout). `test/sim.js`
  holds a mark for the deal and the scatter of several known days and fails if any of them
  comes out differently.
- **On a server, the date and a secret.** The code that makes a day's game is sent to every
  browser, so a deal made from the date alone could be laid out and solved before Go. A server
  therefore shuffles each day from the date and a mark only it can make, from a secret made the
  first time it starts and kept in the data folder (`data/daily-secret.json`, readable by the
  server alone). Everybody playing there still gets the same deal, and it is the same after a
  restart. The file says the first day it applies to, two days after it was made: days before
  that keep the deals they had. Lose the file and the days since get new deals, so it is worth
  keeping with the boards. Opened without a server, a day's game is made from the date as before.
- **The day's board:** where there is a server, the Daily Scatter is played at a table of one on
  it, so the server does the timing, and each player's best time of the day goes on a board
  anyone can see, with the name they gave. A second go at the same table only counts if it is
  faster. A clear in under six seconds is taken for a script and left off. The times are honest
  about the clock but not proof against a determined cheat: a program can still play through the
  server at just over the limit. Boards are kept for three weeks (`data/daily.jsonl`). Opened
  without a server, the scatter is played in the browser and only that device keeps the time.
- **Fair play on every daily board** (10 December 2026, `PACE` and `BOARD_LINES` in `server.js`).
  The least time for a whole run did not stop a program taking 51 cards the moment the count down
  ended and waiting out the clock, so the table also keeps the pace of each player's own moves
  (`paced` in `engine/room.js`: cards moved or picked up, not turns of the stock), and a run is
  left off its board, with the page's "Too Fast to Count for the Board", when any twelve moves in
  a row took less than 0.9 seconds on the Scatter, 1.4 on the Flutter or 1.2 at a patience game,
  or when a patience game's moves averaged under a fifth of a second each from Go to the last
  card. It is twelve in a row, not the gap between two, because two cards can honestly arrive
  together (two fingers, or a phone's connection letting several go at once). And one address
  (an IPv6 /64 is one) may put five lines on a day's board for each game; a player bettering
  their own line adds none. A sixth player from it is timed as ever and told "Five Players From
  Your Network Are on This Board Today: This Time Stays Off It". The count is kept in memory
  only, so it starts afresh when the server does. A program that keeps to all of this still gets
  on a board at just over the least time: the floors only take away what it gained by being one.
- **A day's deal is found once and kept.** Finding one the computer gets out is the heaviest
  thing the server does for a request (a tenth of a second and more for a Spider day), so each
  game keeps the deals of the 400 days asked for most lately (`dealsKept` in `engine/cards.js`),
  the one longest unasked for making way, and a start that has a deal still to find is counted
  against its address like a new table (thirty at once, then one every three seconds), so that
  nobody can keep the server looking by asking for one past day after another. Should none of a
  day's shuffles come out, the first is dealt unchecked, as before, and the server's log now says
  so: "No winnable deal was found for the daily spider of 2026-12-10…".

The result can be shared from the Game Over panel. On a phone or tablet that opens the device's own
share sheet; elsewhere, our own panel (copy, WhatsApp, Telegram, email and so on). A table's link is
shared the same way from the lobby (**Share Link**). Browsers only offer the share sheet to pages
served over HTTPS, so a table reached by a home-network address always gets the panel.

**Your settings.** At the bottom of a table's menu: hands run low to high within each suit, or
high to low if you prefer, and Sound on or off. Both are kept on the device.

## How it is put together

```
index.html      the page
css/style.css   styles; card faces are drawn in CSS, there are no image assets
js/ui.js        drawing the table
js/patience.js  drawing Pyramid and TriPeaks, with js/ui.js's helpers
js/app.js       game list, each game's page, rule options, lobby, connection
js/qr.js        the lobby's QR code of a table's link: bytes, level M, versions 1 to 10, as an SVG path
engine/         cards, poker, stud (Draw, Stud and Razz, and the table that runs every kind of poker), hearts, bridge, tripoley, shed, rummy (which also plays kalooki, contract and rummy500), gin, blackjack, solitaire,
                freecell, spider, patience (what pyramid and tripeaks share), pyramid, tripeaks, pickup and the room,
                shared by browser and server
results.js      the file of finished public games (Node only)
minify.js       takes comments and spare white space out of the scripts and styles as the server
                sends them; the files on disk stay as written, and there is no build step
server.js       static files plus shared tables (Server-Sent Events out, JSON POSTs in),
                per-address limits, security headers, tables saved across restarts. The scripts
                index.html names one by one (so it also works opened from disk) go out as one
                deferred file, js/all.js, made as they are read (`BUNDLE=off` for one by one)
deploy/         service unit, Caddy configuration, install script and Terraform for a public server
test/minify.js  the minifier: the language's corners, every file the page loads, and then sim.js,
                room.js and patience.js run against minified engines, as players get them (`npm test`
                runs those only this way; run any alone to test the engines as written)
test/sim.js     rule checks and whole-game simulations
test/qr.js      the QR encoder, module for module against Core Image's codes, and read back by a reader of its own
test/patience.js Pyramid and TriPeaks: the rules, Undo, No More Moves against a full search, races, the day's deals
test/rules.js   every choice of every rule setting on the new-game page (read from js/app.js), and
                random mixes of them, played to the end by the computer: no game may throw or stall
test/room.js    a shared table when players leave or go quiet: replacement, turn limits, host hand-over
test/results.js recorded results: each game's record, what is listed, the file surviving restarts and damage
test/restart.js tables in play saved and restored, for every game, with the real server stopped and killed,
                and every game against the computer kept in the browser and carried on
test/server.js  the real server on a spare port: files, headers, limits, name filter, settings
test/scope.js   every name the scripts use is defined where it is used (read with Node's own parser)
test/layout.js  the table's layout without a browser (js/ui.js against a stand-in page): Tripoley's
                board clear of every seat, the corner Aces and the rummy sequence on a wider screen,
                and an amount's button reading right as its slider is dragged
test/load/      what a crowd does to the server: measurements, run with `npm run load` (see its README)
```

The game engines are the single source of truth for the rules. A `Room` wraps one engine with seats,
computer players and timing; it runs inside the page for solo play and inside the server for shared
tables, so both behave identically. The server only ever sends a player what that seat may see.

What the server takes from anyone (security review of 9 December 2026):

- One address may have 20 tables open at once (its own deserted one makes way for a new one, as on
  a full server; a table whose game is over, such as a daily run done, does not count, up to 40 in
  all, and nor does it once it has gone back to its lobby after five minutes with its one player's
  page left open, until another game is started there; at 40 a deserted table makes way, or else a
  finished one, one nobody is watching before one with its result still on a screen), 40 event
  streams, and 4 streams for one player at one table. A new stream for a player at
  that limit closes the player's oldest instead of being refused (after a phone changes network its
  old streams linger, dead), and so does one for an address at its limit when the same player holds
  one of its streams. A daily refused a table plays in the page, off the board, and says why.
- Posts must be JSON, said in `Content-Type`, and from the site itself (`Sec-Fetch-Site`, or `Origin`
  in older browsers); a request body must be one object.
- A request is made of words, numbers, switches and lists of those. One carrying anything else (an
  object for a name or a card, a list within a list) is refused before a game reads it, 400, as
  "Unknown Move" or "Bad Table Code".
- A move refused is told to the player in the game's words; a fault in the server (a TypeError, say)
  is logged, and the player is told only "Something Went Wrong: try again." A refusal is a short
  message in Title Case and, where there is more to say, a sentence after its first colon ("Keep One
  Card Back: you go out by discarding your last card."): the page shows the message in bold with
  the sentence under it, for longer the more there is to read (`toast` in `js/app.js`).
- One address may put five lines on each day's board for each daily game, and a start that has a
  day's deal still to find is counted like a new table (see the Daily Scatter's notes).
- `/api/status` answers `{"ok":true}`; the numbers (tables, connections, memory, uptime) only with
  `Authorization: Bearer` and the `STATUS_TOKEN` setting.
- The service runs walled in by systemd (`deploy/dealersleft.service`): no privileges, no devices,
  network sockets only, the system calls of an ordinary service, writing only to its own folder.

```bash
npm test        # hand rankings, scoring tables, a few thousand simulated hands, then the server checks
npm run load    # not a check: five minutes of measuring a throwaway server under a crowd (test/load/)
```

To add a game: write its engine, list it in `engine/room.js` and `index.html`, and give it a rules
schema in `js/app.js` and a table drawing in `js/ui.js`. Optional extras an engine can supply:
`idleMove` (the move made when a player's time runs out), `slow` (decisions that get twice the turn
limit), `say` with `handName` (a few words on a move, for the While You Were Away summary), and
`timed` with `timeUp` (a window the table times while players may still move, as Shed's challenge does). A game without turns sets `realtime` and supplies
`botDelay`, as 52 Pickup and a Solitaire race do. `shared` adjusts the rules for a table other people can join (Solitaire is
then at least two players), and `Room.resume(state)` carries on a game kept on the player's own device.
A game against the computer that is not a patience game for one is kept whole: `Room.snapshot()`,
written to the browser's storage by `js/app.js` (`keepGame`, `localConn`), and read back by
`Room.restore(data, { away })`, which for a table that is not shared keeps its player present (nobody
is waited for or covered) and moves a race's clock on by the time away. `gamesInProgress()` and
`gameInProgress()` in `js/app.js` say what is kept, for anywhere that offers to carry one on, and
`resumeGame(gameId)` opens it.

Add `?speed=0.2` to the address to make computer players move five times faster while testing.

## Names and artwork

The games and variants here are traditional and their names are generic. All code, text and card
artwork in this repository is original, and no third-party fonts, images or libraries are used.

Deployment notes are in [docs/DEPLOY.md](docs/DEPLOY.md); what is left to do before a public launch
is in [docs/ROADMAP.md](docs/ROADMAP.md).
