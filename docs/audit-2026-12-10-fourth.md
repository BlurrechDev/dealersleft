# Fourth Audit, 10 December 2026 (live at b4f6cfd)

Three read-only helpers on Fable 5.2 checked the site after the third audit's fixes went live: security, fair play and speed; regressions and a visitor's play-through; accessibility, words and search. Findings are combined below, the most valuable first in each group.

Not covered, because they were being changed while the audit ran: Hearts offering a claim, Singapore Bridge ending a hand early, the order of score tables, the site's numbers page, Shed's "Could Not Beat" note and Singapore Bridge's partner label and trick counts.

## Server and Fair Play

Everything here was run against the auditor's own copy of the server. The live site was only fetched for headers and timings.

1. **FreeCell's solver can tie up the whole server (high).** The server has one thread, and two things run the solver on it with no charge:
   - A hint at the Daily FreeCell solves the position afresh every time, even if nothing has changed. One position cost 60 ms a hint; nine requests in flight from one address took another visitor's status check from 1 ms to 384 ms.
   - A race on a deal that can't be won (for example deal 11982, which the server accepts) costs each computer player up to 274 ms a plan. Twenty such tables from one address made another visitor wait 12 seconds.
   - Fix: keep the hint with the position, give hints a small allowance of their own, refuse the unwinnable deal numbers, and cap the solver or move it off the main thread.
2. **A join that never opens a stream counts as connected for ever (high).** Anyone who knows a table's code can, with bare join requests:
   - take every empty seat, so the invited friend can only watch;
   - stall a private game for good, since the host cannot remove a player who has not "gone";
   - fill all 40 places, locking out newcomers and the host's own reopened tab;
   - inherit the table when the real host's page closes;
   - leave ghost tables in the public list.
   - Fix: a member is not connected until their stream opens, with the usual grace timer, and the host can free a seat in the lobby.
3. **Every daily deal can be worked out from the date, and a script can top the board (medium).** The deals are seeded from the date alone by code every browser is sent, so the face-down cards are known before Go. The auditor solved the Daily Solitaire off line and replayed it in 20.15 seconds for rank 1; a Scatter script took rank 1 in 6.05 seconds. The time floors hold as written, but they sit far below any person. Fix: seed the server's dailies with a secret kept on the server, and set each floor near what the best honest players manage.
4. **The public Results list can be filled and forged from one address (medium).** Two player ids from one address at a public 52 Pickup table put 15 results in the list in 17 seconds, under any names and scores. At that rate the 2,000 results kept turn over in about half an hour, which also kills real shared-result links. Fix: list a result only when its players came from at least two addresses, and cap listed results per address per hour.
5. **Every per-address limit is per IPv6 /64, and the site answers on IPv6 (medium).** Home connections are handed a /56 or /48, which is 256 to 65,536 such "addresses". That multiplies board lines, tables, streams and the code-guessing allowance. Fix: count IPv6 against a second, wider bucket as well.
6. **The server takes 5.4 seconds to answer after every start (medium).** Visitors get a 502 from Caddy meanwhile, on every deploy. 3.8 seconds is the minifier re-flattening a growing string for every token; 1.6 seconds is compressing every file twice. Fix: keep the last character in a variable, then listen first and compress after.
7. **A request that changes nothing sends every stream the whole table (medium).** One Tripoley table with 40 streams, sent a do-nothing action 98 times a second, drew 111 MB back in 10 seconds, all inside the limits. Fix: skip the update for actions that change nothing, and don't send a view identical to the last.
8. **Small:**
   - Tables of computer players keep playing at Instant with nobody in a seat: twelve from one address held a quarter of a core.
   - Twenty wrong table codes lock a whole shared address out of its own tables, and one guess every six seconds keeps it so.
   - One address can add 200 "people playing" to the home page's counts.
   - Rummy's layoff still answers 500 for a wrong-typed meld (`meld: 'constructor'`). It was the only such case in 1.13 million wrong-typed moves.
   - A board line with no browser key belongs to its name, so another address can take it over; and tomorrow's board is open a day early, which gets a sixth line past the cap of five.
   - A player may be called "You", which makes the table's log read wrongly for everybody.
   - A table never forgets a player id that once held a stream.
   - A host about to lose at a public table can send everyone back to the lobby, and the game goes unrecorded.

**What was done about these (10 December, not yet live):** all fifteen were acted on, each with a test in `test/guard.js`.

- **1, FreeCell:** a hint's way through is found once and kept with the board, hints are limited to twenty at once and then one a second from an address, the unwinnable deal cannot be raced at, and computer players' thinking across all shared tables is held to a quarter of any second.
- **2, joins:** a player is at the table once their page connects. Until then they hold a seat for the usual time and no more: a seat or a place held by somebody who never came goes to the next to ask, and the table is never theirs. A host who goes hands it to whoever joined next. No lobby control was added, as nothing is left for it to do.
- **3, dailies:** each day's deal is shuffled from the date and a secret only the server has, starting two days after the secret is made so that no day changes under its players. The least times went up to forty seconds for Solitaire and FreeCell, sixty for Spider, eighteen for the Flutter and twenty for Pyramid and TriPeaks, and a patience move must average a third of a second. The Scatter stays at six seconds: real players have put up 6.4.
- **4, Results:** a game is listed when its players came from two places at least, and an address has a dozen listings and then one every five minutes.
- **5, IPv6:** an address is counted on its own and with the 255 neighbours it shares a /56 with, which together are allowed four times what one is.
- **6, start-up:** 5.4 seconds down to 0.2. The minifier's slow line is gone (3.4 seconds to 0.04, same output), and files are squeezed quickly at once and fully in the background.
- **7, updates:** a request that changes nothing is told to nobody, and no page is sent a view it already has.
- **The small ones:** unattended computer tables play at the ordinary pace; a player at their own table plays on while their address's guesses are cut off; forty "people playing" from one address; Rummy's layoff takes a meld's number only; a board line needs the browser's key; nobody is called "You" at a shared table; a table forgets a player's streams when the last closes; a public game cannot be sent back to the lobby before it ends.
- **Not changed:** tomorrow's board opening early. Each day's board already takes five lines from an address at most, whichever day it is, so the early line is not an extra one.

**The third audit's server fixes all held:** daily deals kept once found, the limit on new tables, the pace floors, five board lines per network (ways round are findings 5 and the board-line item above), wrong-typed inputs answering 400 (but for Rummy's layoff), the script-loading policy, and finished tables not counting against a network.

**Checked and fine:** no hand, stock, down-card or secret partner reaches a view it shouldn't, in all 17 engines; 68,000 tables made with odd options; names; restart; page weight (278 KB first visit, 3 KB after); a table redraws in about 20 ms on a slow phone with no layout thrash.

**Not checked:** the live machine's speed (findings 1 and 6 will be worse there), real phones, memory at thousands of tables, Caddy's live configuration beyond its headers.

## Accessibility, Words and Search

Run on the auditor's own copy of the server with headless Chrome. No real screen reader, phone, Safari or Firefox was used.

1. **Keyboard players get a hand that runs off the screen.** When the focused card is kept across a redraw, its new spacing is copied in a way the site's own security policy blocks, so the hand keeps its old spacing. Seen in Seven-Card Stud at 390 px: seven cards were 411 px wide, the first and last cut off. It can affect any hand that grows or shrinks while focus stays on a card. Mouse and touch players are not affected. Fix: one line in `keepFocus` (`js/app.js:3068`).
2. **A Bridge result is spoken as a card.** "Ada's 2 of Spades: Made Exactly (+110)" for a contract of 2 Spades, and "Bertie's 1Diamonds" run together. Fix: treat a level and suit in a result line as a bid.
3. **Poker at 320×568 with five at the table and the bet panel up: two seats are covered.** One player's name and chips lie under another's cards. No overlap at 360 px or wider. Not traced to a line.
4. **The Leave box is untrue for the last person at a hosted table.** It says the computer plays your seat and you can come back, but leaving as the only person closes the table at once. A watcher is told the same about "your seat".
5. **Opening Rules and Log by keyboard leaves focus on the button.** The drawer is last in the tab order: 15 Tab presses to reach it in Poker, moving unseen behind it on a phone. Fix: put focus in the drawer when it opens, and name it.
6. **About fifteen buttons name a card by its symbol and have no spoken name.** "Discard the 6♣", "Take the J♦", "Play Q♠", "Challenge With 8♥" and others in the Rummy family, Shed, Tripoley and Bridge. A screen reader will read the suit by its Unicode name. Only Bridge's Bid button is given words.
7. **British Hearts and Omnibus Hearts say "3 to 4 Players"; both play with five.** The same pages say "three, four or five" lower down, and the wrong figure goes out to search engines.
8. **Where focus lands after your own move costs extra keys each turn.**
   - Poker: on a hole card that does nothing, so Fold, Call and Raise are two or three Shift+Tabs back.
   - Blackjack: nowhere on sitting down, and on Rules and Log after Stand or Rebet.
   - Rummy, Gin, Rummy 500: on Group by Rank after a discard.
   - Spider and Solitaire: on whichever card now has the same index, often in another column.
9. **Patience single-key shortcuts cannot be turned off.** Z, D, H, Backspace and Space act anywhere on the page, which matters to speech-input users (WCAG 2.1.4).
10. **Contrast below the usual 4.5:1.** Red suit marks in the last-action line on bare felt (2.70:1); folded seats' names and tags (2.46 to 3.89:1); empty foundation suit marks (1.71:1); Tripoley's finished stage (3.36:1).
11. **Touch targets under 44 px on a phone.** Bridge level and bid buttons (40 px tall), the bet slider (34 px), the foot links (16 px), "Change Rules" on a game's page (16 px).
12. **Said twice, or not as You.**
    - Tripoley says several things twice: "Ada Keeps the Hand Dealt." then "Ada Kept Their Hand."
    - 52 Pickup keeps your own name after "Round 1:".
    - Shed tells your own plain plays back to you.
    - Silent: pressing an empty foundation or free cell; Give Up turning into "Really Give Up?".
13. **Words.**
    - Daily Spider says 104 cards are dealt into ten columns; 54 are dealt and 50 wait in the stock.
    - The groups page says "Rummy and 52 Pickup for six"; Rummy seats eight.
    - Bridge says "scored four ways" and describes three, and "Chicago" names two different scorings.
    - Deal and Hand are mixed: "Deal 5 of 12" beside "Deal Next Hand".
    - The "Past Days" link leads to "Previous Days".
    - A Tripoley notice is in sentence case among Title Case lines.
    - TriPeaks' stuck panel says "give up and deal again" on a daily, where it is the same deal.
    - "Tap Cards to Choose Them" on a desktop with a keyboard.
    - Shed's log is past tense where every other game's is present.
    - The site's name has a straight apostrophe in titles and share lines.

**What was done about these** (all thirteen, the same day):

1. A kept card's row takes its new spacing as a style, which the security policy allows, so the hand no longer keeps the old one.
2. A contract in a Bridge result is spoken as a bid: "Ada's 2 Spades: Made Exactly".
3. Poker's seats are moved apart on a short felt, and where that is not enough the backs of the cards tuck under the names. Checked at 320×568 with five players: no seat covered, tags included.
4. The Leave box says the table closes when the last person leaves it, and a watcher is asked "Stop Watching?".
5. Rules and Log is named, and opening it by keyboard puts focus on its Close button; closing gives focus back, as before.
6. Every button that shows a card by its symbol has the card's name for a screen reader ("Discard the 6 of Clubs"), and a meld's "Laid Off" label names its cards in words.
7. British and Omnibus Hearts say 3 to 5 Players.
8. A control that has gone no longer hands focus to whatever stands at the same place in the page. In patience it goes to the card now at the foot of the same column; in a hand, to the next card; after a button, to the main button now offered. When your turn brings buttons (Poker, Blackjack, a bid) and focus is on nothing that can be pressed, it goes to them: Poker's Check or Call, not Raise. Blackjack starts on the first chip.
9. Shortcut Keys (Z, D, H, Space) can be turned off under Your Settings in the drawer of any patience table; the tooltips stop naming them when they are off.
10. Red suits on bare felt are a lighter red (4.7:1 or better); a folded seat keeps its name readable (6:1) and dims its cards instead; empty foundation marks are 70% white (4.6:1 mid-felt); Tripoley's finished stage is 5:1 with a dashed edge.
11. Under a finger, Bridge's level and suit buttons, the bet slider, the foot links, Change Rules, the tip link and the Results game list are all 44 px tall. Rummy 500's discards each show 24 px on a desktop.
12. Tripoley's swap and keep notices are no longer spoken after the log line that says the same; 52 Pickup says You after "Round 1:"; Shed does not tell your own plain plays back; an empty place pressed says "Nothing Here to Move", Give Up says "Really Give Up? Press Again to Give Up", and a card the deal itself sent home is told at the start.
13. Words: Daily Spider's 54 dealt and 50 in the stock; the groups page; Bridge's four scorings described as four, with "Duplicate, in Fours" in place of "Duplicate, Chicago Style" so that Chicago means one thing; Next Deal in Bridge and Tripoley; Previous Days throughout; picture cards, an Ace, below nought, the discard pile and no-trumps made consistent; the daily stuck panel says "start the same deal again"; Pyramid's tile; the Daily Deals lead; "Choose Cards" on a desktop; "With a Pair of Jacks"; Shed's log in the present; the site's name with a curly apostrophe in titles, share lines and structured data.

Left as they were, on purpose: the question "Can a Score Go Below Zero in Omnibus Hearts?" (it is worded as people search for it), and Tripoley's notices that are whole sentences under a Title Case heading (the house rule keeps hint sentences in sentence case).

Not checked: Poker with six to eight players at 320×568 (the same code places them, but only five were measured); a real screen reader, a real phone, Safari and Firefox.

**The third audit's accessibility fixes all landed:** focus on the stock at Go, the drawer's Close giving focus back, named dialogs with the page behind inert, arrows by column, focus on Deal Next Hand, and the spoken Bridge calls, community cards and patience moves.

**Checked and fine:** keyboard play never lost focus to nowhere in any game; forced colours; reduced motion; no sideways scroll at 320 px or at 200% zoom; all 53 sitemap pages answer with unique titles, descriptions, one heading each, structured data that parses and no broken internal link.

**Not checked:** a real screen reader, a real phone, Safari, Firefox; a second person at a table; most variants by keyboard.

## Regressions and a Visitor's Play-Through

Play is not broken anywhere that was reached, and no run logged a console error. The faults are all layout and wording, most of them on the smallest phones. All play was on a local copy of b4f6cfd.

**Already put right by the accessibility fixes above** (they were found twice):

- **Poker at 320×568: seats lay over one another**, in Hold'em, Omaha, Draw, Razz and Stud with five players; in Omaha a seat's card backs covered the name and chips of the seat below. Measured again on the fixed code through a hand of Hold'em, Omaha and Seven-Card Stud: no seat over another's name. Razz and Five-Card Draw were not measured again.
- **Touch targets under 44 px:** Bridge's bid buttons, the About and Privacy link at the foot, the Results filter.
- **"Tap Cards to Choose Them" on a desktop** is "Choose Cards".

**Open:**

1. **Rummy, Kalooki and Gin: the table jumps at the start and end of every turn, on every size.** The felt's height alternates each turn: 591↔539 px at 390×844 (seats move 25 px), 523↔473 at 1280×800. The rummy family holds no room for its buttons; only Hearts and Poker do. Not a regression. Fix: hold one row, as Hearts does.
2. **Every table game drops at the end of a hand and jumps back at the deal.** At 390×844 the seats move 62–78 px in Hold'em, 81 in Hearts, 61 in Bridge, 63 in Rummy; on a desktop Hearts moves 105 px. Room is held only while a hand is in play. Fix: keep the same room at the hand's end; Deal Next Hand fits in it.
3. **On phones a long status line wraps and moves the table.** Singapore Bridge at 320: "Your Lead (Trumps Not Broken Yet) · You Are Clara's Partner" takes 64 px from the felt. Hold'em at 320: "Your Turn: 40 to Call" wraps, 6 px. Hearts at 320: "Choose 3 Cards to Pass Right to Clara", 10 px. Every patience game: a hint in the status line lifts the felt's foot 9 px, 28 px at 320 for "Nothing Found That Helps: Try Undo". Fix: a status bar of two fixed lines on narrow screens, and a shorter Singapore line.
4. **Poker's last-action line is cut on every phone.** Each hand opens "Hand 3: Blinds 10/20, Clara Has the Butt…", so who has the button, or Stud's bring-in card, never shows. At 320 even "Clara Brings It In for 5" is cut. The same rule is on the live site. Fix: allow two lines, or a shorter opening line.
5. **A raise reads "60 Raise to" on a phone, and the bet row can leave the screen** by 4 or 5 px at 360 and 320. Fix: "Raise" and "Complete" when the number is on the chip, and keep the row inside the felt.
6. **Five-Card Draw's draw step and Stud's open-pair hint are taller than the room held,** so the seats move 30–43 px the first time either comes up in a session. Fix: reckon both in from the start.
7. **Play pressed before the scripts load, on a variant's page, loses the variant.** On /seven-card-stud, /razz, /british-hearts and /singapore-bridge the server's Play link opens the base game's New Game page with the base rules chosen. Not a regression. Fix: have that page take its rules from the path.
8. **The lobby opens at the scroll offset of the page before it.** At 320×568 it opens 263 px down, with "Invite Players" and the code off the top. Fix: scroll to the top on entering the lobby.
9. **Singapore Bridge at 320: the auction cannot be read.** Column heads are "Be…" and "Cl…", calls run together as "PassPass", and the Partner tag runs 3 px off the screen.
10. **The table bar at 320 still cuts two titles:** "Hearts, British…" loses "(Black Maria)", and "Hearts (Custom Rules)" likewise.
11. **Kalooki at 360: the line over the hand is wider than the screen** ("Not Down Yet: First Melds Must Come to 40" with Group by Rank beside it).
12. **Leaving a daily started from its own page lands on the base game's page:** from /daily-tripeaks, on /tripeaks. From /daily it is right. Cause not traced.
13. **Small:**
    - the home page's "Razz" link is 38 px wide under a finger;
    - closing the drawer by pointer leaves focus on the body (by keyboard it is right);
    - "Your Draw: Tap the Cards to Throw Away" on a desktop;
    - `/api/create` with an unknown game's name answers 200 and makes a Hearts table (an object answers 400);
    - Hearts: a seat with no cards left moves 11 px on the last tricks;
    - desktop Stud: a folded seat moves 36 px;
    - after choosing Pass in Bridge's bid box, two buttons both read "Pass";
    - Stud at 320 (seen while checking the seats): the box naming the winner touches the corner of the winner's own name.

**What was done about these** (10 and 11 December; the numbers are the list's):

1. Rummy, Kalooki, Gin and the other rummy games keep a row for their buttons through a hand, as Hearts does. Measured at 390×844 and 360×640: the felt is the same height on every turn.
2. At a hand's end the dock and the room kept are as tall together as they were when the last card was played, the difference bare felt, until the deal: in every table game. Measured in Hold'em, Hearts, Five-Card Draw and Stud: the felt does not change. A sheet of scores too tall for the felt that leaves is given the room back. A seat still moves a few pixels when its own plate grows (a hand's name under a showdown).
3. On a phone the status line has two lines' room always, and where it does not fit beside the player's name it takes the line under it. Singapore Bridge says "Your Lead: Trumps Not Broken" there, and leaves whose partner you are to the tag beside your name. Measured at 320: the bar is 46 px through a whole deal of Singapore Bridge, a hand of Hold'em and a FreeCell hint.
4. Poker's last thing done has two lines on a phone, and a hand opens with who has the button, or the bring-in, alone (the hand's number and the blinds are in the bar). No line was cut through a hand at 320.
5. The tag beside a bet says "Raise" and "Complete". Nothing left the screen through a hand at 320.
6. Draw's and Stud's tallest buttons are measured, unseen, at the first hand, and the room is as tall from the start (88 and 106 px at 390).
7. New Game reached from a way of playing's page takes that page's rules: /seven-card-stud and /razz open with Seven-Card Stud and Razz chosen.
8. A lobby opens at its top.
9. Bridge's bidding at 320 is wider and its names are whole. ("PassPass" was the reading of the page's text, which holds each call twice, once for a screen reader: on the screen they were always apart.) The Partner tag stays on the screen.
10. A table with a long name ("Hearts, British (Black Maria)") puts Share in the drawer on the smallest phones, as a poker table does, and the name is whole.
11. Kalooki's note is "Not Down Yet: 40 Needed" on a phone, and the line over a hand cannot be wider than the screen.
12. A daily begun on its own page is left to that page.
13. The small ones: the game list's shortest links are 44 px wide under a finger; Rules and Log shut by pointer gives the focus to its button; "Your Draw: Choose the Cards to Throw Away" on a desktop; a seat with no cards left, in Hearts and Bridge, and a folded seat in Stud and Draw, keep their cards' room; Bridge's button reads "Confirm Pass".

Also, on the smallest phones at a poker table, the backs of the cards tuck a little further under the names, to make up the room the taller status line takes.

Left as they were: `/api/create` with a game's name that is no game makes a Hearts table on purpose (an old page may ask for a game since renamed; the comment in server.js says so). In Stud at 320 the box naming the winner and the winner's name touch at a corner, and both can be read.

Found by the tests after the deploy of 5d9b94e, and put right here: the description of the page for groups of five to eight was 161 characters, one more than a search result shows.

Not checked: Bridge and Hearts through a last trick for the seat with no cards; a real phone; Safari and Firefox.

**The third audit's fixes:** all found in place. Seen in the browser: 1, 4, 8, 11, 17–22, 27–29. In place with a note: 2 (by keyboard only), 9 (from /daily only, see 12), 25 (see 10), 26 (see 2 and 6). By the tests or by reading only: 3, 5, 6, 12, 13, 15, 16.

**Checked and fine:** Hearts' Pass room holds through the hand; a folded Poker seat keeps its room and the line naming your hand was right every time; Gin's, Rummy's and Bridge's scores add up; Bridge and Singapore Bridge played for two and three deals; the TriPeaks, FreeCell and Scatter dailies played to the board, a past day stays off it; FreeCell, TriPeaks, Spider and Solitaire solved by hints at several sizes; Solitaire's save, resume, Give Up and Play Again.

**Not checked:** Poker with more than five players; a second person at a table; real devices and turning them; Shed, Blackjack and Tripoley; the Solitaire, Spider, Pyramid and Flutter dailies to a finish; the Results page and a shared-result link; the 40-table limit and the limits by address.
