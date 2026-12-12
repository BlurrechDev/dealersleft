# Bugs

Things found by auditing the site that are not yet put right. Each has a number that is never used again, the day it was found, where it was seen, and a fix to consider. When one is fixed it moves to the list at the foot, with the commit that fixed it.

Sizes are of the browser's window in CSS pixels, width first. "A phone" is 390×664 unless another size is given; "the smallest phone" is 320×568; "a phone on its side" is 667×375.

How bad: **high** stops play or hides what is needed to play; **medium** gets in the way; **low** is untidy and no more.

## Open

### 3. Rummy on a phone: the seat at the top lies over the stock and the discard pile (low)

Found 11 December 2026, Rummy with three computer players, 390×664.

The backs of that seat's cards lie over the top edge of both piles, and the count of its cards is half hidden behind the discard pile. The lower half of the felt is empty. Kalooki, Gin Rummy (the one opponent's cards over the stock and the upcard) and Liverpool Rummy do the same. Rummy 500, whose stock stands alone under the seat, is clear.

Fix to consider: move the piles down clear of the seat above them, as Poker's pot and board now are.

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

### 19. 52 Pickup: the table and the Results page give two different times for the same game (low)

Found 11 December 2026, 52 Pickup against the computer, then `/results`, Your Games.

Game Over said "Bertie Wins the Scramble in 21.0 Seconds"; the same game on the Results page says "Took 26 Sec". The second counts the Get Ready countdown and the pause at the end. In a game that is all about the clock, two times for one game look like a mistake.

Fix to consider: for 52 Pickup (and any other game that is timed on the table) show the table's own time on the Results card, to the tenth of a second.

### 20. Bridge: when you are dummy, your own bar says only "Dm" (low)

Found 11 December 2026, Contract Bridge against the computer, 390×664, with partner as declarer.

The badge beside your name reads "Dm". Its meaning (Dummy) is in a tooltip, which a phone never shows, and a screen reader is given "Dm". It is the only sign that your cards are being played for you and that there is nothing for you to do this deal. There is room for the word: the bar had 250px spare.

Fix to consider: write "Dummy" in full, as a word badge like Dealer (`badges.push({ t: 'Dm', … })` in the Bridge part of js/ui.js); and let the waiting line say so too: "You Are Dummy: Bertie Plays Your Cards".

### 22. Forward does not go back into a game, and leaves a dead Back press behind (low)

Found 11 December 2026, Hearts against the computer, from the home page: the Hearts tile, Play, then the browser's Back and Forward.

Back from the table goes to the Hearts page, as it should, and the game is kept. Forward (a swipe the other way on a phone, after a Back swipe made by mistake) does not open the table again: the address `#/hearts/play` is turned into `/hearts`, so the same page is shown a second time and the history now holds it twice. The next Back press seems to do nothing.

Fix to consider: when `#/<game>/play` is reached through the history and there is a kept game for it, open that game (as Resume Your Game does); where there is none, go back one step in place of writing a second entry for the game's page.

### 23. Some short addresses are not found where their neighbours are sent on (low)

Found 11 December 2026, by asking the server for likely addresses.

`/omaha`, `/holdem`, `/klondike`, `/spider`, `/pyramid`, `/gin`, `/shithead` and `/black-maria` are all sent on to the right page. These are not, and give Page Not Found: `/stud` (Seven-Card Stud), `/pineapple` (Pineapple), `/draw` (Five-Card Draw), `/pickup` and `/52pickup` (52 Pickup). Nothing on the site links to them; they are what somebody types from memory.

Fix to consider: add them to the list of addresses the server sends on (beside the ones that already are, in server.js).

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

### 30. Poker: with side pots, the result does not say which pot is which (low)

Found 11 December 2026, Texas Hold'em, three players all-in for 150, 400 and 700 and a fourth calling.

While the hand runs, the pots are named: "Main 600 · Side 1 750 · Side 2 600". At the end the banner and the line on your bar read "Bertie Wins 600 · Bertie Wins 750 · Clara Wins 600": the same player twice with no word on why, and no pot named. (The sums are right: 600, 750 and 600 went where they should.)

Fix to consider: name them as they were named during the hand ("Bertie Wins the Main Pot, 600" / "Side Pot 1, 750"), or put one player's winnings together: "Bertie Wins 1,350: Main Pot and Side Pot 1".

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

All of these are committed locally and none is pushed or deployed. The numbered ones were open bugs above and keep their numbers; they were fixed by two helpers on 11 December 2026 and merged in 0ded7fb (bugs 4, 9, 10, 15, 16, 21, 24, 29 and 31) and 70e56e2 (bugs 1, 2, 17 and 18), and each says what was and was not looked at again after the merge.

- **Poker seats lay on one another with seven or eight at a phone-sized table.** Found 10 December 2026. Seats down each side are now stood clear of one another, with the backs of their cards tucked away as far as needed, and the pot and board move down clear of the seat above them. On the smallest phone with eight players the seats still lap a little. With eight at a phone-sized table the backs of the other players' cards are down to a 10px strip, and a seat's bet then covers that strip, so only the word Folded tells who is still in. It does not cure bug 16: cards shown at the end still have their ranks under the name when the table is crowded.
- **Tab from your cards went to Leave Table, not to the button that plays them.** Found 10 December 2026. Tab now goes from the bar to the hand, to the buttons, and on.
- **A Poker showdown named every hand alike when a kicker settled it.** Found 10 December 2026. Hands of one name are now told apart: "Pair of Fives, Queen Kicker". Stud has the same change, not yet looked at in the browser.
- **When a table was cut to fewer seats, people lost their seats before the computer's players did.** Asked for 11 December 2026. The computer's players now go first. If there are still more people than seats, the seats stay with the people listed first, as before, and each person who loses one is told so in the lobby, with who changed the table, how many seats and how many people, and a Take a Seat button when a seat comes free. `test/room.js` covers it; seen in the browser with four people cut to three seats.
- **In Shed the cards picked up stood in the hand before the pile had come down to it.** Asked for 11 December 2026. The hand used to make room at once, and when the next player played within a second or so the flight was cut off and the cards simply appeared. Now the hand stays as it was until the pile lands in it, the pile flies on over whatever has been played since, and it sets off at once if somebody plays while it is still held up. Timed in the browser on a phone-sized screen: the new cards show only as the flight ends.
- **Bug 4. The box that says Your Turn after ten seconds covers what the turn needs.** The box now goes in the middle of the largest part of the felt that is clear of every seat, card and word, and on the bar at the top, smaller, where the felt has no such place (Shed at the swap, Poker once the board has cards, Blackjack, Rummy with melds down). It is placed again when the table is redrawn or the window changes size. Seen on the merged code in Rummy on a phone-sized screen, where it went to the bar.
- **Bug 9. No way back to your table from the site's own pages.** The home page shows a Back to Your Table tile, and the game's own page a Your Seat at a Table sheet, while a seat is kept for this browser at a table with other people and its game is not over. The browser keeps the code of the last such table (`ct.table`), and About and Privacy says so. Seen on the merged code: left a Hearts game in play, the sheet and the tile showed, and the tile put me back in my seat with my cards. Not tried: the browser's Back button out of a table, and a second tab while the first is still seated (the helper reports no tile then).
- **Bug 10. The page's canonical link and share tags are not kept up as you move about.** The page now keeps its canonical link, og:url and og:title up as it moves about, and a shared table's page and a shared result's page are served with their own address as canonical (still noindex). Checked by the helper in a headless browser; not loaded for a shared result, and whether Safari's Share button sends the canonical link is still to be confirmed on an iPhone.
- **Bug 15. Shed with seven or eight on a phone: the side seats lie over the deck and the pile's count.** The stock and the pile keep between the side seats: the pile shows as many top cards as fit, the count and direction sit across its foot, and the swap hint and the last move keep to the gap between the seats (a shorter hint where it is under 130px). Checked by the helper at 390 by 664, 360 by 740 and 320 by 568 with seven and eight; not looked at again after the merge.
- **Bug 16. Poker on a phone with seven or eight: cards shown at the end have their ranks under the name.** Cards shown are never tucked under the name; the room kept for the bet buttons is given back first, and a hand's name lies over the foot of its own cards where seats are still short of room. Clean at 390 by 664 with six, seven and eight, Hold'em and Omaha Hi-Lo, by the helper's measurements. **Not cured:** an Omaha Hi-Lo showdown of eight at 320 by 568 still has two seats overlapping, and eight in play at 320 still lap, as before.
- **Bug 21. Bridge on a phone: Show All Four Hands cuts off the end of every hand.** Each hand takes the panel's width and closes up to fit, and Score Sheet opened at the foot of the panel is scrolled into sight. A result panel now keeps its scroll across a redraw in every game, while its heading is the same. Checked by the helper at 390 by 664 and 320 by 568; not looked at again after the merge.
- **Bug 24. Poker on a phone: a side seat that is all-in lies over the first card of the board.** On a phone All-In is a small tag on the seat's left corner, so the seat is no wider for it. With the dealer all-in the two tags overlap by 6px and both words read; at 320 wide with eight the tag is clipped 4px at the screen's edge. Checked by the helper; not looked at again after the merge.
- **Bug 29. Poker on a wide screen: the winner's banner sits to the right of the middle.** The banner is centred once. Seen on the merged code at 1024 wide: the banner's middle and the felt's are both at 512.
- **Bug 31. Poker: a seat still says All-In after the pot has been paid.** All-In is no longer said once the hand has its result. Checked by the helper at 390 by 664 and 1280 by 800; not looked at again after the merge.
- **Bug 1. Poker on a phone on its side: the table is empty between turns.** Poker with up to six is laid out sideways: the felt on the left, and the chips, the slider, the buttons and your cards in a column on the right, so nothing comes and goes under the felt. With seven or eight the table says Turn Your Phone Upright. Seen on the merged code at 667 by 375 with five: every button inside the screen, no scrolling.
- **Bug 2. Shed and Hearts on a phone on its side: seats lie over the middle of the table.** Hearts is laid out sideways, and seen so on the merged code at 667 by 375, with the ten-second Your Turn box in a clear part of the felt. Shed asks for the phone to be turned: its seats and words lie over one another on a felt that small.
- **Bug 17. Pyramid on a phone on its side: the rows you play from are cut off.** Pyramid has a low layout of its own, its rows lapped and its buttons in the bar; TriPeaks was given the same. Seen on the merged code at 667 by 375: all seven rows on the felt, no card outside it.
- **Bug 18. A phone on its side: no game played round a table has a layout for it.** On a screen 500 tall or less and wider than tall, every table is either laid out sideways or says so over itself. Sideways: Poker with up to six, Hearts, Rummy and Kalooki with up to four, Gin Rummy, Blackjack and Spanish 21, and 52 Pickup, on a screen at least 640 wide and 375 tall (390 with a mouse). Asked to turn, or "Make This Window Taller" with a mouse: Bridge, Shed, Tripoley, Rummy 500, Contract and Liverpool Rummy, Seven-Card Stud and Razz, Pontoon, Poker with seven or eight, Rummy and Kalooki with five or more, and every table on a screen smaller than that. Seen on the merged code: Bridge's card at 667 by 375, Rummy sideways in a 911 by 420 window, and Rummy unchanged at 390 by 664. The rest is by the helper's measurements, and `test/layout.js` holds which game gets which. **To decide:** a very wide, short window (about 1,140 wide or more, 500 tall or less) now gets Make This Window Taller at every table. **Not done:** no notched phone was tried; a real phone at 844 by 390 could not be emulated with touch; at Pyramid's and TriPeaks's Game Over in the low layout the cards behind the panel are cut by the dock, though the panel and Play Again fit; the brief Your Turn on the bar covers the bar's figures for a second and a half sideways.
