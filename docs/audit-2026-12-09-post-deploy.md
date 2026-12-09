# Post-Deploy Audit, 9 December 2026 (live at 15ab36b)

Five read-only helpers checked the live site after the deploy: the new features, regressions, accessibility and phones, words and search, and performance and security. Nothing was found broken. Every page, script, redirect and API flow works, and every new security check behaves as it should. Below are the findings, combined, with duplicates merged and the most valuable first.

## Fair Play on the Dailies

1. **Daily Spider and Daily Solitaire can be peeked at and undone.** It's the same hole the new TriPeaks rule closes (4027b25, not live yet). In Spider, a deal from the stock can be undone. In Solitaire, a move that turns a face-down card can be undone. Fix: on the day's deal, clear the undo after a Spider deal and after a Solitaire move that turns a card.
2. **The countdown hides the cards on screen, but they can still be reached.**
   - The cards stay in the keyboard and screen-reader order, with names like "Queen of Hearts, Column 3", and the event stream already carries them. A keyboard user can read the whole deal before Go.
   - Fix: make the board inert while counting, and don't send face-up cards in the count phase.
3. **The per-network table cap quietly takes dailies off the board.** Behind one shared address (a school, an office, a mobile carrier), the 21st table gets a 429. The daily then plays locally, off the board, and the message says "The Server Is Busy", which is the wrong reason. Fix: let finished daily tables count as deserted sooner, or raise the cap, and say the right thing.

## Reliability

4. **A player can get stuck reconnecting.**
   - The limit of 4 streams per player at a table refuses a new stream while silently dead ones linger, for example after a phone switches network.
   - The browser treats that 429 as fatal, and the client rejoins every 1.5 s in a loop without counting tries.
   - Fix: on a new stream at the cap, close that player's oldest stream instead of refusing the new one.
5. **A failing beacon skips its fallback.** This was there before the deploy. If `sendBeacon` throws, the `fetch` fallback in the same `try` never runs. Fix: give the beacon its own try.

## Accessibility

6. **"Go!" is never announced on daily patience games.** The prompt at Go has no words to speak.
7. **Plays are dropped silently.** The live region keeps only the last 3 lines, so a fast Hearts trick loses its first plays. Fix: merge a trick's plays into one line.
8. **Every redraw moves focus to a new node, which may cut off the announcements.** This needs checking with VoiceOver.
9. **Reduced motion misses some animations:** Go! still scales, and so do the Flutter shake, the card arrival and a few panel entrances.
10. **Touch targets:** the home links, Quick Values and Sort / Score Sheet are still under 44 px on phones, because a later rule overrides the coarse-pointer one.
11. **Hints don't say what to move.** Fix: name the cards in the hint.
12. **Small:**
    - Read the table code letter by letter.
    - The table bar may overflow at 360 px with a long title.
    - The home row clipped its focus ring. This is fixed in the Daily Deals change.

## Words

13. **The Daily Spider tip says to "look over the columns during the countdown",** but they're covered. Its how-to says "two packs of spades" and "all eight suits".
14. **The Daily Spider preview image shows hearts.** The game is all spades.
15. **About and Privacy still says only the patience games are kept.** Every game against the computer is kept now.
16. **Refusal toasts are still in sentence case,** for example "That table no longer exists" and "It is not your turn".
17. **Stud's Open Pair hint explains all three choices,** and when collapsed it shows only a fragment.
18. **Small:**
    - The Daily Solitaire and Daily TriPeaks pages lack the no-hints FAQ.
    - The Play button on the server-written daily pages doesn't match the line under it.
    - Two straight apostrophes remain.
    - "12.3 seconds" on server pages but "12.3 Seconds" in the app.
19. **The daily pages are near-duplicates of each other.** Each could use a tip and a description of its own.

## Search and Speed

20. **Startup draws the page three times** (on load, when the long words arrive, and after `/api/info`). Cheapest win: load `guidetext.js` when idle, and skip the redraw on pages that already carry their words.
21. **The server's article is replaced on load,** so the page visibly rearranges.
22. **Small:**
    - Daily pages link to the two-, three- and four-player pages rather than the one-player page.
    - The Seven-Card Stud rules section doesn't mention Open Pair.
    - Plain-HTTP redirects still say `Server: Caddy`.
    - `POST /api/create` with a non-string game id makes a Hearts table instead of returning 400.
    - `#/daily/toString` goes through the prototype.
    - `gamesInProgress()` is unused.
    - The roadmap still says "not yet live".

## Checked and Fine

Compression, caching and 304s; a single render-blocking file; the CSP and Trusted Types; 415 for a POST without JSON and 403 for a foreign Origin; generic 500s; the trimmed `/api/status`; the hardened service (exposure 1.6); the one-hop www redirect; all 52 sitemap pages and 57 aliases; structured data; preview images (apart from Spider's); contrast; the QR code; the Hint count; no sideways scrolling at 375 px; no merge mistakes.
