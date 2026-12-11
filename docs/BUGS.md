# Bugs

Things found by auditing the site that are not yet put right. Each has a number that is never used again, the day it was found, where it was seen, and a fix to consider. When one is fixed it moves to the list at the foot, with the commit that fixed it.

Sizes are of the browser's window in CSS pixels, width first. "A phone" is 390×664 unless another size is given; "the smallest phone" is 320×568; "a phone on its side" is 667×375.

How bad: **high** stops play or hides what is needed to play; **medium** gets in the way; **low** is untidy and no more.

## Open

### 1. Poker on a phone on its side: the table is empty between turns (high)

Found 11 December 2026, Texas Hold'em against the computer, 667×375.

The room kept at the foot of the felt for the bet buttons is as tall as the felt, so while it is not your turn there are no seats, no pot and no board to be seen: only bare felt over your two cards.

Fix to consider: cap the room kept so the felt always has a height that can be used, or do not keep it at all on a screen this short.

### 2. Shed and Hearts on a phone on its side: seats lie over the middle of the table (medium)

Found 11 December 2026, against the computer, 667×375.

- Shed: the felt is 119 pixels tall. The seat at the top lies over the stock and the pile, and the player's own table cards run into that seat's cards.
- Hearts: the felt is 100 pixels tall. The seat at the top covers the note that says which way the cards are passed.

Only Solitaire, FreeCell and Spider have a way of fitting a phone on its side (the buttons go into the bar). No other game does.

Fix to consider: a note over the table, "Turn Your Phone Upright", when the felt is too short for a table game. Laying every game out afresh for a short, wide screen is a far bigger job.

### 3. Rummy on a phone: the seat at the top lies over the stock and the discard pile (low)

Found 11 December 2026, Rummy with three computer players, 390×664.

The backs of that seat's cards lie over the top edge of both piles, and the count of its cards is half hidden behind the discard pile. The lower half of the felt is empty. Kalooki, Gin Rummy (the one opponent's cards over the stock and the upcard) and Liverpool Rummy do the same. Rummy 500, whose stock stands alone under the seat, is clear.

Fix to consider: move the piles down clear of the seat above them, as Poker's pot and board now are.

### 4. The box that says Your Turn after ten seconds covers what the turn needs (medium)

Found 11 December 2026, Rummy, 390×664. Known already in Shed, where it lies over the deck.

In Rummy it covers the foot of the stock and of the discard pile and all the words under them: how many cards are left, what was just discarded, and the melds' heading.

In Blackjack it covers the dealer's cards, which are what the choice to hit or stand turns on.

In Hearts, while cards are being chosen to pass, it covers "Pass 3 Cards Right →" and the count of cards beside the seat on the left.

Fix to consider: put it on the bar at the top, where the brief Your Turn now goes, larger and throbbing.

### 5. No web app manifest (low)

Found 11 December 2026. `/manifest.webmanifest` and `/manifest.json` both answer 404.

Added to an Android home screen the site is a plain bookmark that opens in a browser tab, where it could be an app of its own name and icon that fills the screen. The icons it would need are there already.

Fix to consider: add a manifest and link it from every page. The Content Security Policy will need `manifest-src 'self'`.

### 6. The tab's title says Your Turn when the table says something else (low)

Found 11 December 2026, Shed.

When a player is made to miss a go, or may jump in, the table says "You Miss a Go" or "Jump In?", but the browser tab's title still leads with "Your Turn".

Fix to consider: the title takes the same words as the table.

### 7. The brief Your Turn on the bar tangles with the title as it fades (low)

Found 11 December 2026, Rummy and Contract Bridge, 390×664.

For the moment it is fading, the words Your Turn can be read through, over the game's name and the score beside it.

Fix to consider: fade the bar's own words out under it, or keep it solid until it goes.

### 8. Tripoley on a phone: the poker showdown lies over the foot of the board (low)

Found 11 December 2026, Tripoley with three computer players, 390×664.

When the poker hands are shown, the rows that name them start a few pixels above the foot of the round board, so the lowest stake on it (the Ace of Hearts') is all but touched, and the rows' top corners meet the backs of the cards of the seats at either side.

Fix to consider: start the rows under the board, as the rummy sequence does.

### 9. No way back to your table from the site's own pages (medium)

Found 11 December 2026, Hearts hosted on one browser and joined from another, 390×664.

A player who leaves a table in play is told "Open the table again in this browser to take it back", and is then put on the game's page, where nothing leads back: no link, no code, no banner. The same holds for a player who lands on the home page with a game still going (a new tab, a bookmark, the address typed). The seat is still theirs, and the Back button does return to it, but otherwise they need the link or the six letters again from whoever has them.

Fix to consider: while a table this browser sat at is still going, a line at the top of the home page and the game pages, "Back to Paul's Hearts Table". It means keeping the table's code in the browser, so About's privacy wording would need the line added.

### 10. The page's canonical link and share tags are not kept up as you move about (medium, to be confirmed on an iPhone)

Found 11 December 2026.

The canonical link, `og:url` and `og:title` in the page's head are written once by the server and never changed by the page. Two things follow.

- A table's own page, `/?t=CODE`, is served with the home page as its canonical link. Safari's own Share button is understood to send the canonical link where there is one, so a table shared that way would be the home page, without the code. The site's own Share and Copy Link buttons send the right link.
- Moving from the home page to a game, or from a table to a game's page, leaves the head naming the page first loaded.

Fix to consider: serve a table's page with no canonical link (it is not to be indexed in any case), and have the page set the canonical link as it sets the title.

### 11. Previous Days on the Daily Deals page takes two taps (low)

Found 11 December 2026, `/daily`, 390×664.

Each game's Previous Days button opens that game's page with the earlier days still folded away, so the same thing has to be asked for again with Show Previous Days.

Fix to consider: open the page with the days already shown, and scrolled to them.

### 12. A table's link pasted into the Table Code box is refused (low)

Found 11 December 2026, the home page, Have a Table Code?

The box takes eight characters, so a pasted link is cut to "http://l" (or "https://") and Join Table answers "A Table Code Is Six Letters". A friend who is sent the link and pastes it into the box, not the address bar, is turned away with words that do not say what went wrong.

Fix to consider: let the box take a whole link and lift the code out of `?t=`; keep the six-letter message for everything else. (`codeBox` and `joinTable` in js/app.js.)

### 13. A Resume tile names the family, not the game that was left (low)

Found 11 December 2026, the home page, 390×664.

A game of Seven-Card Stud left part-way is offered as "Resume Poker", Singapore Bridge as "Resume Bridge" and British Hearts as "Resume Hearts". There is one saved game to a family, so the tile is not wrong, but it does not say what will open.

Fix to consider: name the game as the table's own title does ("Resume Seven-Card Stud"), or keep the family and add the game as the tile's second line.

### 14. Your Games with nothing in it: the button touches the words above it (low)

Found 11 December 2026, `/results`, Your Games, in a browser with no finished games, 390×664.

"No finished games in this browser yet." has no space under it, so Choose a Game to Play sits hard against the line, with 14px of space below the button and none above.

Fix to consider: a 12px gap above `.more` where it follows `.hint.first` in a `.sheet`.

### 15. Shed with seven or eight on a phone: the side seats lie over the deck and the pile's count (medium)

Found 11 December 2026, Shed (House Rules) against the computer with eight players, 390×664. Six players and fewer are clear.

With seven or eight at the table there is a seat on each side level with the deck and the pile. As the pile fans out to five cards it pushes the deck to the left and its own count to the right, and both go under those seats: the seat on the left covers most of the deck and half of its count, and the seat on the right covers "9 Cards" and the arrow that shows which way play is going. With seven it is clear while the pile is short and happens as it grows.

Before play, while cards are being swapped, the hint in the middle ("Tap a card in your hand, then one of your face-up cards, to swap them.") runs under the face-up cards of the seats on both sides, so its first and last words cannot be read.

Fix to consider: with seven or more on a narrow screen, fan the pile more tightly (or show its top three with a count) so the row of deck, pile and count stays between the side seats; put the count and the arrow under the pile, not beside it; and keep the swap hint to the width between the seats.

### 16. Poker on a phone with seven or eight: cards shown at the end have their ranks under the name (medium)

Found 11 December 2026, Omaha Hi-Lo against seven computer players, 390×664; the same at an eight-way showdown in Texas Hold'em. On the live site and in the seat fix that is not yet live.

When the seats do not fit, each seat's cards are tucked 18px under its name (`.felt.tight`). That is right for backs, but at a showdown the cards are face up, and the tuck covers the corner where the rank and suit are written: only the big suit at the foot of each card can be seen. The name of the hand is written underneath, so who won can be followed, but the cards cannot be read. In the Omaha hand it happened with one seat showing and the lower third of the felt empty: the felt was still keeping 121px clear for the bet buttons, which are not there at a hand's end.

Seen again on 11 December 2026 at a Texas Hold'em showdown where two players were all-in and the other six had folded: the winner's two cards were tucked under the name with their ranks hidden, though most of the felt was free.

Fix to consider: never tuck a seat whose cards are face up (as `.packed` already leaves them alone); and at a hand's end give the kept room back first, before any tucking, so the seats spread down the felt. (`keepSeatsIn` in js/ui.js: the order is now tight, packed, then the kept room.)

### 17. Pyramid on a phone on its side: the rows you play from are cut off (high)

Found 11 December 2026, Pyramid against the clock or alone, 667×375.

The pyramid is drawn at a size that needs about 300px of height, and the felt has 231px. The sixth row is cut through and the seventh, the only row that can be played at the start, is out of sight under the bar with Undo, Hint and Give Up. The felt does not scroll, so the game cannot be played until the phone is turned upright. Solitaire, FreeCell and Spider have a layout for this shape (buttons in the bar at the top, `lowtable`); TriPeaks fits as it is; Pyramid has neither.

Fix to consider: give Pyramid the same low layout (the buttons up in the bar), and size its cards from the height as well as the width, with the rows lapped more deeply, so that seven rows always fit the felt.

### 18. A phone on its side: no game played round a table has a layout for it (high in that shape)

Found 11 December 2026, 667×375. This is the general case of bugs 1, 2 and 17, which stay open as its worst examples.

The hand and the buttons take the same height on a short, wide screen as on a tall one, and the table gets what is left, which is between nothing and 130px:

- **Bridge and Singapore Bridge, bidding:** the bid buttons and the hand fill the screen and the table has no height at all. The seats and the auction (who has bid what) cannot be seen, so a call is made blind.
- **Blackjack, Pontoon, Spanish 21:** the felt is 115px tall. The banker's cards are cut off above it and the side seats' bets and results below it.
- **Rummy, and the rest of its family:** the felt is 127px tall. The stock and the discard pile are cut off at the top, the melds at the foot, and the seats lie over the line that says what was just played.
- Poker (bug 1), Shed and Hearts (bug 2) and Pyramid (bug 17) as written up there.

It is not only phones. A short, wide window on a laptop is the same shape, and a laptop zoomed in to 150% or 200% makes one: at 911×420 Hearts has a felt 139px tall and the top seat's cards lie over the line that says which way to pass.

Solitaire, FreeCell, Spider and TriPeaks are sound in this shape, and so is every page that is not a table.

Fix to consider, the small one first: where the screen is no taller than 500px and wider than it is tall, and the game has no low layout, lay a plain card over the table: "Turn Your Phone Upright", with one line under it, and nothing else to press. That is honest and takes an hour. The full cure is a low layout for tables: the hand and the buttons in a column down the right-hand side, and the felt the full height of the screen beside them.

### 19. 52 Pickup: the table and the Results page give two different times for the same game (low)

Found 11 December 2026, 52 Pickup against the computer, then `/results`, Your Games.

Game Over said "Bertie Wins the Scramble in 21.0 Seconds"; the same game on the Results page says "Took 26 Sec". The second counts the Get Ready countdown and the pause at the end. In a game that is all about the clock, two times for one game look like a mistake.

Fix to consider: for 52 Pickup (and any other game that is timed on the table) show the table's own time on the Results card, to the tenth of a second.

### 20. Bridge: when you are dummy, your own bar says only "Dm" (low)

Found 11 December 2026, Contract Bridge against the computer, 390×664, with partner as declarer.

The badge beside your name reads "Dm". Its meaning (Dummy) is in a tooltip, which a phone never shows, and a screen reader is given "Dm". It is the only sign that your cards are being played for you and that there is nothing for you to do this deal. There is room for the word: the bar had 250px spare.

Fix to consider: write "Dummy" in full, as a word badge like Dealer (`badges.push({ t: 'Dm', … })` in the Bridge part of js/ui.js); and let the waiting line say so too: "You Are Dummy: Bertie Plays Your Cards".

### 21. Bridge on a phone: Show All Four Hands cuts off the end of every hand (medium)

Found 11 December 2026, Contract Bridge, the panel at the end of a deal, 390×664.

Each hand is laid out as thirteen small cards in a row 390px wide inside a panel with 357px of room. The thirteenth card of every hand is cut in half by the panel's edge and its rank cannot be read (at 320px wide, two cards go). The panel can be pushed sideways with a finger, which nothing suggests and which slides the heading and the score away too.

With the four hands showing, Score Sheet opens below the foot of the panel, out of sight, and nothing moves: the button seems to do nothing until the panel is scrolled.

Fix to consider: lap the cards more closely when the row is wider than the panel (the `fan` rows in the panel: set the overlap from the width, as a hand in the dock does), or break each hand onto two lines by suit; and bring the score sheet into view when it opens.

### 22. Forward does not go back into a game, and leaves a dead Back press behind (low)

Found 11 December 2026, Hearts against the computer, from the home page: the Hearts tile, Play, then the browser's Back and Forward.

Back from the table goes to the Hearts page, as it should, and the game is kept. Forward (a swipe the other way on a phone, after a Back swipe made by mistake) does not open the table again: the address `#/hearts/play` is turned into `/hearts`, so the same page is shown a second time and the history now holds it twice. The next Back press seems to do nothing.

Fix to consider: when `#/<game>/play` is reached through the history and there is a kept game for it, open that game (as Resume Your Game does); where there is none, go back one step in place of writing a second entry for the game's page.

### 23. Some short addresses are not found where their neighbours are sent on (low)

Found 11 December 2026, by asking the server for likely addresses.

`/omaha`, `/holdem`, `/klondike`, `/spider`, `/pyramid`, `/gin`, `/shithead` and `/black-maria` are all sent on to the right page. These are not, and give Page Not Found: `/stud` (Seven-Card Stud), `/pineapple` (Pineapple), `/draw` (Five-Card Draw), `/pickup` and `/52pickup` (52 Pickup). Nothing on the site links to them; they are what somebody types from memory.

Fix to consider: add them to the list of addresses the server sends on (beside the ones that already are, in server.js).

### 24. Poker on a phone: a side seat that is all-in lies over the first card of the board (low)

Found 11 December 2026, Texas Hold'em at a shared table of eight, 390×664, after two players went all-in.

"All-In" is written beside the seat's chips ("2,100 All-In"), which makes the name plate 108px wide where the others are about 82px. At a side seat level with the board it then covers the left 15px of the first board card, rank and all. A long name alone does not do it: names are cut short with dots.

Fix to consider: on a narrow screen show All-In as a badge on the plate's corner (as Dealer, SB and BB are), or on its own line under the chips, so the plate keeps its width.

### 25. Tripoley on a phone: who took a stake is written over the names of the stakes beside it (low)

Found 11 December 2026, Tripoley against three computer players, 390×664, late in the rummy of deal 7.

When a stake on the board is won, a label says who took it ("You +28", "Clara +16"). On a phone the board is about 170px across and each label is 50 to 60px wide, so it runs out of its own pocket: "You +28" lay over the name of K♥Q♥, "Ada +4" over the word Pot, and "You +4" over Q♥. With four or five stakes taken the board's own names can no longer be read. (Bug 8 is the poker showdown over the board's foot; this is the board's own labels.)

Fix to consider: on a narrow board keep the label inside its pocket: the name alone, cut short, with the amount where the stake's count was (it is 0 by then); or show who took what in the line under the board and only mark the pocket as taken.

### 26. Poker: calling with your whole stack is offered as Call, not All-In (low)

Found 11 December 2026, Texas Hold'em at a shared table. A player with 990 chips facing a bet of 1,000 was offered "Fold" and "Call 990".

A raise that takes the whole stack is named for what it is ("All-In 1,000"), but a call that does the same is not, so the button does not say that pressing it puts in everything the player has.

Fix to consider: "Call 990, All-In" or "All-In 990" where the call is the whole stack.

### 27. Rummy 500: a score below nothing is written with a hyphen (low)

Found 11 December 2026, Rummy 500 against three computer players, after a hand that left two players below nothing.

On the seats, on your own bar and in the Total column at a hand's end a score below nothing reads "-51 Pts", with a hyphen, where the In Hand column beside it, and every other game, write a true minus sign: "−51". Hearts has a helper for this (`minus`); Rummy's seats and its hand-end table (js/ui.js about lines 4427 and 4668) write the bare number.

Fix to consider: write those scores through the same helper.

### 28. Rummy 500 and Kalooki on a wide screen: the hand's result is squeezed into a narrow panel (low)

Found 11 December 2026, Rummy 500 and Kalooki, 1280×800.

The panel at a hand's end is 380px wide on a felt 1,280px wide. In it the heading In Hand breaks onto two lines, a total such as "−13 Pts" breaks between the number and Pts, and seven cards left in a hand break into a row of six and a row of one. In Kalooki, with thirteen cards left in a hand, each total breaks the same way ("63" over "Pts") and the cards run to two rows. Rummy's own panel, with fewer cards and a column fewer, fits.

Fix to consider: let the panel for these games be wider where the felt has the room (480px or so), and keep the totals and headings from breaking (`white-space: nowrap`).

### 29. Poker on a wide screen: the winner's banner sits to the right of the middle (medium)

Found 11 December 2026, Texas Hold'em against three computer players, 1280×800, at a showdown with five cards on the board. On the live site too.

The banner that says who won is not over the middle of the board: its middle was at 752px on a felt whose middle is 640px, so it began over the third card and ended at the fifth, and its corner lay over the name of the hand under the top seat's cards ("Full House, Kings Over Nines" was cut off at "Kings Over").

The cause is in css/style.css, `.pot.won`: it is centred twice. `margin: 0 auto` centres it in the board, and then `left: 50%; transform: translateX(-50%)` moves it right by half of the difference between the board's width and its own. On a phone the banner is wider than the board, the margin does nothing and the second centring is what is wanted; on a wide screen, where the five cards are wider than the banner, both act.

Fix to consider: drop the auto margin at the sides (`margin: 0 0 8px`) and keep the `left`/`transform` pair, which centres it in both cases; then check that it clears the top seat at a full-board showdown.

### 30. Poker: with side pots, the result does not say which pot is which (low)

Found 11 December 2026, Texas Hold'em, three players all-in for 150, 400 and 700 and a fourth calling.

While the hand runs, the pots are named: "Main 600 · Side 1 750 · Side 2 600". At the end the banner and the line on your bar read "Bertie Wins 600 · Bertie Wins 750 · Clara Wins 600": the same player twice with no word on why, and no pot named. (The sums are right: 600, 750 and 600 went where they should.)

Fix to consider: name them as they were named during the hand ("Bertie Wins the Main Pot, 600" / "Side Pot 1, 750"), or put one player's winnings together: "Bertie Wins 1,350: Main Pot and Side Pot 1".

### 31. Poker: a seat still says All-In after the pot has been paid (low)

Found 11 December 2026, the same hand, and at the shared table earlier the same day.

At a hand's end a player who was all-in and won is shown with their new chips and the old word: "1,350 All-In", "2,100 All-In". They are no longer all-in; the hand is over and the chips are theirs. (The word also makes the name plate wide: bug 24.)

Fix to consider: drop All-In from the plate once the hand has a result.

### 32. Poker: the Game Log does not say what cards came, or who went out (low)

Found 11 December 2026, Texas Hold'em, reading the log after a hand that ended with three players all-in.

The log went from "Paul Calls 680" straight to "Bertie Wins 600 With a Full House, Kings Over Nines". The flop, the turn and the river are never written in it (engine/poker.js logs no board card), so a hand cannot be followed afterwards: the log says who bet and who won but not on what. A player who loses their last chips is not mentioned either; only buying back in is ("Ran Out of Chips and Bought Back In").

Fix to consider: a line for each street as it is dealt ("Flop: 9♥ 3♠ K♣", "Turn: J♦", "River: 9♠"), the cards shown at a showdown, and "Ada Is Out" when a player loses their last chips.

### 33. A score of one is written "1 Pts" (low)

Found 11 December 2026, Hearts against three computer players, at the end of hand 2: "Clara +1 1 Pts".

The seats, your own bar and the table at a hand's end write the score and then "Pts" whatever the number, in Hearts and in the Rummy family (js/ui.js about lines 950, 4427, 4668, 4712 and 4831). The Results page already gets it right ("1 Pt").

Not seen, but the code would do the same with one chip or one trick in a few places: "1 Chips" on your bar at Blackjack and in a Tripoley corner's label, and "Claim the Last 1 Tricks" if a claim is offered with one card left (js/ui.js about lines 916 to 926, 2521 and 3318).

Fix to consider: one helper that writes "1 Pt" and "−1 Pt" and "Pts" otherwise (it could be the same helper that bug 27 needs for the minus sign), used everywhere a score is written.

### 34. Shed on a phone: your own face-down cards can lie over the pile's wording (low)

Found 11 December 2026, Shed against two computer players at 390 by 664, late in a game: two face-down cards of my own left on the table and none face up, a hand of one and then five, me the dealer, straight after picking up the pile from a turned-over card.

My two face-down cards stood about 50px higher than they usually do, over the pile's "Jack or Higher" and the line under it that says who played what, and stayed there while the computer players took their turns. They normally stand 4px above the room kept for the buttons, clear of the wording.

Not seen when the same cards were put on the table by hand in a new game: the cards then stood where they should, on my turn and while waiting.

The likely cause, from the code and from what had happened earlier in that game: the room kept under the felt for the buttons is as tall as the buttons have been at this table so far (`held` in js/ui.js, about line 5034, and `keepSeatsIn`). Earlier in that game I had been asked "You Miss a Go: Challenge With an 8 or a 3?", which has two buttons, one above the other on a phone. From then on about twice the room was kept, my table cards stood that much higher, and the pile's place (`shedRoom`, about line 277, which reckons on the pile resting just above those cards) took no account of it. Not yet run again to be sure.

Fix to consider: in Shed keep room for one row of buttons only and let the two-button prompts push the felt up for as long as they last, or give `shedRoom` the room kept so the pile and its wording move up with the cards.

## Fixed

Nothing yet.

## Fixed, Not Yet Live

The first three are committed (43ec510) and not deployed; the rest are in the working copy, neither committed nor deployed.

- **Poker seats lay on one another with seven or eight at a phone-sized table.** Found 10 December 2026. Seats down each side are now stood clear of one another, with the backs of their cards tucked away as far as needed, and the pot and board move down clear of the seat above them. On the smallest phone with eight players the seats still lap a little. With eight at a phone-sized table the backs of the other players' cards are down to a 10px strip, and a seat's bet then covers that strip, so only the word Folded tells who is still in. It does not cure bug 16: cards shown at the end still have their ranks under the name when the table is crowded.
- **Tab from your cards went to Leave Table, not to the button that plays them.** Found 10 December 2026. Tab now goes from the bar to the hand, to the buttons, and on.
- **A Poker showdown named every hand alike when a kicker settled it.** Found 10 December 2026. Hands of one name are now told apart: "Pair of Fives, Queen Kicker". Stud has the same change, not yet looked at in the browser.
- **When a table was cut to fewer seats, people lost their seats before the computer's players did.** Asked for 11 December 2026. The computer's players now go first. If there are still more people than seats, the seats stay with the people listed first, as before, and each person who loses one is told so in the lobby, with who changed the table, how many seats and how many people, and a Take a Seat button when a seat comes free. `test/room.js` covers it; seen in the browser with four people cut to three seats.
- **In Shed the cards picked up stood in the hand before the pile had come down to it.** Asked for 11 December 2026. The hand used to make room at once, and when the next player played within a second or so the flight was cut off and the cards simply appeared. Now the hand stays as it was until the pile lands in it, the pile flies on over whatever has been played since, and it sets off at once if somebody plays while it is still held up. Timed in the browser on a phone-sized screen: the new cards show only as the flight ends.
