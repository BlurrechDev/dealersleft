# Roadmap

Things to do before, and after, putting Card Table on the public internet.

## Before launch

- [ ] **Buy Me a Coffee link: switch it on.** The link is written and sits in the footer of the
      game list, but stays hidden until the server is given `TIP_URL`. To do: open an account with
      the tipping service and set `TIP_URL` to its page. It links out rather than embedding the
      service's script, so the site stays free of third-party code and tracking.
- [ ] Choose and register the domain (see the shortlist below; none are registered).
- [ ] Deploy: create the instance and run `deploy/install.sh` ([DEPLOY.md](DEPLOY.md)). The files
      are written but have not been run against a real server.
- [x] Per-address rate limiting, guess-proofing of table codes, name filtering, public wording in
      the lobby, security headers.
- [x] A social preview image and description (`og.png`, Open Graph tags), so a shared link shows a
      card and a title rather than a bare address. Check it with a link-preview tester once the site
      is live at its real address.
- [ ] **Sharing options for results.** Today only 52 Pickup has a Share Result button (the phone's
      share sheet, or a copy to the clipboard). Extend it: a share button on every game's Game Over
      panel, a result line worth passing on for each game (a shot moon, a made slam, a big pot),
      explicit choices beside the share sheet (Copy Text, Copy Link, and direct links for the common
      messaging and social apps), and a link that lands the recipient on that game's page.
- [ ] Try it on real phones (iOS Safari and Android Chrome), especially the 52 Pickup scramble.
      So far it has only been driven in a desktop browser emulating a phone (375 wide, touch
      pointer, Android user agent), where the layout, the touch grabs and the animations all work.
      No real device and no iOS Safari yet: the iOS Simulator needs a full Xcode install.

## Later

- [ ] More games. Each one is an engine in `engine/`, an entry in the room's game list, a rules
      schema in `js/app.js` and a table drawing in `js/ui.js`; the game list page grows by one card.
- [ ] 52 Pickup: face-down cards worth a mystery amount, a daily fixed scatter everyone can race on.
- [ ] Remember a returning player's seat by more than their name.

## Domain shortlist

No registration record was found for these on 5 December 2026 (RDAP, or whois for country codes).
That is not a guarantee they can be bought, prices were not checked, and no trademark search was done.

| Name | Notes |
| --- | --- |
| `yourlead.uk`, `yourlead.games`, `yourlead.club` | from the "Your Lead" prompt; `.com`, `.co.uk` and `.app` are taken |
| `cardtable.uk`, `cardtable.org.uk` | the working name; `.com`, `.co.uk`, `.net`, `.org`, `.io`, `.co`, `.app`, `.games`, `.club`, `.fun`, `.live`, `.online`, `.xyz` and `.party` are taken |
| `cardtable.gg`, `cardtable.me`, `cardtable.cc`, `cardtable.lol`, `cardtable.cards`, `cardtable.game` | the working name on other endings |
| `thecardtable.uk`, `thecardtable.games`, `playcardtable.co.uk` | variants; `thecardtable.com`, `playcardtable.com`, `mycardtable.com`, `ourcardtable.com` and `cardtableclub.com` are taken |
| `greenbaize.uk`, `greenbaize.club`, `greenbaize.games`, `greenbaize.app`, `baize.club` | the cloth on a card table |
| `lasttrick.co.uk`, `lasttrick.club`, `lasttrick.games` | |
| `fourhands.games`, `dealmein.games`, `brokenhearts.games`, `dealersleft.com`, `trumpsandtricks.com`, `secondhandlow.com` | |
