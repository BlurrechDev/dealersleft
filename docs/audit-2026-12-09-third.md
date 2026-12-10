# Third Audit, 9 December 2026 (live at ae115e0)

Five read-only helpers on Fable 5.2 checked the live site after the second deploy of the day: regressions, a visitor's play-through, accessibility, security and speed, and words and search. Play isn't broken anywhere, and nothing lets someone break in or forge data. The last round's fixes landed, apart from the three listed first. Findings are combined below, duplicates merged, the most valuable first in each group.

Left alone by the owner's choice, and not listed: undo on the Daily Spider and Daily Solitaire.

## Regressions From the Last Deploy

1. **Keyboard players lose focus at Go on every daily patience game.** The board is locked during the count, so nothing takes focus on sitting down, and nothing gives it back at Go. It takes four Tab presses to reach the board with the clock running. Before the last deploy, focus sat on the stock. Two auditors reproduced it.
2. **Closing the Rules drawer with its Close button drops focus to nowhere.** The new focus-keeping code keeps the hidden button. Before, focus moved to a card.
3. **Finished tables stop counting toward a network's 20 tables for only five minutes.** After that the table returns to its lobby and counts again, so the shared-network fix is only half there while the result is left open.

## Bugs

4. **The server-written "Join With a Code" link opens "That Table Has Closed".** It links to `#friends`, which the app reads as a table code. It affects anyone who taps it before the scripts load.
5. **Solitaire ranks are cut in half in long columns on desktop.** With 11 face-up cards, every column squeezes to 29 px a card, and the rank and suit need 40 px. This is the squeeze floor, which is older than today's spacing change.
6. **Solitaire is unreadable on a phone on its side.** Cards are 37 px wide, with 9 px showing of each, and the two bars take 140 of 375 px.
7. **About and Privacy opened directly has no bar, chevron or small logo.** The server's page loads no app. Daily Deals before scripts load is a plain article with no Play buttons, in a different game order from the app's.
8. **Leaving a daily patience game says the computer will play your seat.** That's untrue for a solo daily.
9. **Leaving a daily started from Daily Deals lands on the game's own page, scrolled partway down.** It should return to Daily Deals, at the top.
10. **Solitaire's Finish is described wrongly.** The help says "when the stock is used up". The game offers Finish as soon as every column card is face up, which matters on the daily clock.
11. **The app overwrites the Daily Deals page title** with a shorter one than the server sends.

## Server and Fair Play

12. **One visitor can slow the site by cycling daily deals for past days (medium).** Each engine keeps only four days' deals and clears them all on the fifth. Finding a deal takes real work: a Spider day averages 115 ms. Fix: keep every day's deal once found, and rate-limit starts.
13. **Daily boards can be topped by a script.** Times can't be forged, since the server runs the clock. But a script can play faster than a person, and one script can fill a day's top 50 under invented names. Suggested: refuse inhumanly fast runs, limit board lines per network per day, and add a way to delete a line.
14. **Wrong-typed inputs answer 500 instead of 400.** They do no harm: fuzzing every engine found no state change, prototype pollution or slow path.
15. **"Always winnable" has a silent fallback.** If a daily picker finds no winnable deal it uses an unchecked shuffle without saying so. In practice the computer won every daily it tried over the next fortnight. Suggested: log a warning.
16. **Small:**
    - Tighten the new script-loading policy a little.
    - At 40 tables the earliest-finished one goes, even with its player watching.

## Screen Readers and Keyboard

17. **Bridge bids are never spoken.** A screen reader hears only "Your Call" and "Waiting for…". The bid box's buttons also lack pressed states and a group name.
18. **Poker's flop, turn and river are never spoken.** Nor is the card drawn in Rummy, or the cards passed to you in Hearts.
19. **Dialogs don't trap Tab.** The name, Leave and Share dialogs also ignore Escape.
20. **Patience moves and refusals are silent.** With reduced motion on, a refused move gives no feedback at all.
21. **In Windows high-contrast mode, cards lose their face and edge.**
22. **FreeCell's arrow keys step one card at a time through 60.** Up/Down should move within a column, and Left/Right between columns.
23. **Small:**
    - "Takes the Trick" then "Waiting for…" repeats through a Hearts hand.
    - Your own actions are echoed back by name.
    - Hand cards carry a pressed state during play.
    - Focus lands on "Rules and Log" instead of "Deal Next Hand" at the end of a hand.
    - There are seven identical "Past Days" link names on Daily Deals.
    - "Play Again" doesn't match its spoken name.
    - Results has small Share buttons and skips a heading level.

## Layout and Experience

24. **Pages still shift when the app takes over.**
    - Home: the server leaves a short last row of tiles left-aligned, and the app centres it. The server's tiles also lack the mark that stops phones drawing suits as emoji.
    - Game pages: the Play button jumps below the New Game panel.
    - Daily Deals: replaced whole, and drawn 9 times.
25. **The phone table bar truncates:** "Texas Hold'…" and "Blinds 10/…", so the big blind never shows. The Daily Scatter's bar wraps to three lines and says "114.3s".
26. **The table jumps about 230 px when the bet panel opens on your turn** in Poker.
27. **The Log is last in the Rules and Log drawer on a phone,** 1,690 px down.
28. **In the lobby on a phone, Start is about 1,040 px down,** below the code, QR and sharing.
29. **All 17 home tile blurbs are cut off with "…" on a phone.**
30. **Small:**
    - Several buttons are just under 44 px.
    - The disabled play button repeats the status line.
    - The intro paragraph touches the first card on Daily Deals and Results.
    - A shared result shows a time with no date.
    - "Clara and Dev Win 1,440" on a split pot reads as 1,440 each.
    - The countdown digit is gold over white cards in the Scatter.

## Words

31. **Long refusals are Title Case sentences shown for 2.6 seconds.** Suggested: a short Title Case message plus a sentence-case hint, shown longer when longer.
32. **Refusal inconsistencies:**
    - 'No such game' is still in sentence case.
    - "Unknown Move", "Unknown Action" and "Unknown Request" all mean the same.
    - A table that has gone is worded three ways.
    - "That Card Is Not in Your Hand" and "You Do Not Hold That Card" mean the same.
    - A few read awkwardly ("Contract Is A Set and a Run").
33. **Daily Deals is linked only from the home page.** Daily pages, game pages and the one-player page should link to it.
34. **Hint wording is ambiguous:** "Hint: 9♥ With 1 Below Onto 10♠". Suggested: name both ends.
35. **"This Run Is Played Here"** clashes with "run" meaning King to Ace in Spider.
36. **The TriPeaks "Undo a Stock Turn" hint explains both choices.** Give it one line per choice.
37. **Small:**
    - Straight apostrophes remain in a few places.
    - "on my own dime" isn't British English.
    - Capitals after a colon are inconsistent in titles.
    - Daily TriPeaks tips 1 and 5 say the same thing.
    - The Hearts first-trick rule lacks "unless you hold nothing else".
    - The Seven-Card Stud preview image shows all seven cards face up.

## Checked and Fine

- **Last round's fixes:**
  - The focus-keeping change had no stale state or handlers, and no lost focus across Hearts, Poker, Rummy and Bridge.
  - No code matches on refusal text that the Title Case change broke.
  - The long words load when idle.
  - Countdown views carry no face-up cards.
  - "Go!" is spoken.
  - Stream replacement works.
- **Security:** headers, one-step redirects, HSTS and the content security policy; a 400 for a bad game id and a 403 for a foreign Origin; nothing reflected from `?r=` or `?t=`.
- **Search:** all titles and descriptions are within length and unique, and the structured data is valid.
- **Accuracy:** the daily facts and the Hearts, Gin and Stud rules match their engines. The preview images are right, apart from Stud's.
- **Accessibility:** contrast, reflow at 320 px and 200%, and the daily tiles hidden from keyboard and screen reader on wide screens.
- **Experience:** resume, the daily name prompt, the QR lobby, bet sizing and the end-of-hand summaries.

## Not Tested

A real screen reader, real touch and rotation, a second person at a table, a full game to its end, Shed, Blackjack and Tripoley by keyboard, and the 40-table eviction on the server.

One auditor left a "Tester" line (114.3 seconds) on today's Daily Scatter board.
