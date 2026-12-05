# Roadmap

Things to do before, and after, putting Card Table on the public internet.

## Before launch

- [ ] **Buy Me a Coffee link.** A small, unobtrusive link (footer of the game list, and on the
      Game Over panel) to a tip page. Needs an account with the tipping service first; link out to
      it rather than embedding its script, so the site stays free of third-party code and tracking.
      Use the service's own name and button artwork only as its brand guidelines allow.
- [ ] Choose and register the domain (shortlist is in the project notes; none are registered yet).
- [ ] Work through "Before opening it to the internet" in [DEPLOY.md](DEPLOY.md): per-address rate
      limiting, lobby wording ("anyone with the link"), name filtering for public tables,
      unattended security upgrades.
- [ ] A social preview image and description, so a shared link shows a card and a title rather
      than a bare address. This matters most for 52 Pickup results being passed around.
- [ ] Try it on real phones (iOS Safari and Android Chrome), especially the 52 Pickup scramble.

## Later

- [ ] More games. Each one is an engine in `engine/`, an entry in the room's game list, a rules
      schema in `js/app.js` and a table drawing in `js/ui.js`; the game list page grows by one card.
- [ ] 52 Pickup: face-down cards worth a mystery amount, a daily fixed scatter everyone can race on.
- [ ] Remember a returning player's seat by more than their name.
