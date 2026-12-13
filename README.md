# 余烬牌局 Ember Deck — Roguelike Deckbuilder

[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/qswzx101296/ember-deck-roguelike/rank.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/qswzx101296/ember-deck-roguelike/reward.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme)

A complete, original roguelike deckbuilder in pure HTML/CSS/JavaScript,
entered in the [make.fun best roguelike deckbuilder game bounty](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600).
Climb a branching map of rooms — battles, elites, campfires, shops,
events, treasure — drafting one of three cards after every fight,
collecting relics and potions, and end the run at the boss on the
tower's summit: beat the Ember Dragon King and win, or die on the way
up and start a new run with a new deck.

## The game

- **Card battles**: 3 energy per turn, draw 5, a hand of attack / skill /
  power cards with costs and rarities, draw / discard / exhaust piles
  with live counters, block, strength, vulnerable and weak statuses.
- **Enemy intents**: every enemy telegraphs its next move above its
  head — attack damage (including multi-hits), defend, buff or debuff —
  so each turn is a decision: race the damage or stack block.
- **Deckbuilding**: 24 original cards, upgraded `+` versions, a
  three-choice draft after every battle, campfire upgrades, shop
  purchases and card removal to keep the deck lean.
- **The map**: 8 floors of branching rooms ending in a boss room that
  ends the run. Elites drop relics, events gamble health and gold,
  potions are clickable mid-battle.
- **Seeded runs**: `?seed=N` reproduces the same map and shuffles.
  Synthesized WebAudio sound, ember-particle backdrop, no assets,
  no network requests, no build step.

## Play

Serve the `game/` folder with any static file server and open
`index.html` in a desktop browser.

- Click a card to play it; attack cards then click an enemy to target
- Number keys `1`–`9` select/play hand cards, `Esc` cancels targeting
- `E` or `Space` ends the turn, `M` shows the map
- Click a glowing map node to enter that room; click potions in the
  top bar to drink them during battle

Screenshot scenes are staged deterministically:
`?shot=cover|battle|map|reward&seed=1`.

## Source layout

- `game/cards.js` — card / enemy / relic / potion / event data, seeded RNG
- `game/battle.js` — battle engine: damage math, intents, turns, potions
- `game/map.js` — branching room-map generation
- `game/render.js` — DOM rendering: cards, combatants, map, panels, FX
- `game/audio.js` — WebAudio synthesized sound effects
- `game/main.js` — run state machine, screens, input, screenshot staging
- `game/index.html` / `game/style.css` — page shell and all styling
- `main.ts` — copies `game/` and `screenshots/` to the output and builds the dossier

## License

MIT — see [LICENSE](LICENSE).
