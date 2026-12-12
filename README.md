# makefun-paper-orchard

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/georgeonweb3/makefun-paper-orchard/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/georgeonweb3/makefun-paper-orchard/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**Paper Orchard — prune the deck, graft the run.** A complete original roguelike deckbuilder in daylight: you are the last orchard-keeper climbing 15 terraces to cut out the Blight Mother, drafting a deck of Root, Bloom and Thorn while enemy intent badges telegraph every move. The hook is **graft chains + Sap banking**: play same-suit cards in a row and each chained card gains +2 damage/block per link — or end the turn with the chain live and bank 1 Sap per link, then spend 3 Sap for +1 Energy. Graft it or bank it, every turn.

The counted systems: **45 cards** (3 suits × 15, every one upgradeable), **16 keeper's tools** (relics), **18 enemy types** (13 terrace pests, 3 elites, 2 bosses with telegraphed intent brains), a **15-terrace branching map** (battle / elite / rest / market stall / strange grove / boss), **6 statuses** (Blight, Drench, Cracked, Wilt, Exposed, Vigor), draft-1-of-3 after every fight (or skip for gold), a shop that sells cards, tools and card removal, rest sites (heal / upgrade / prune), story events, 3 difficulties (Spark / Flame / Inferno) and seeded shareable runs. HUD counts HP, gold, terrace, deck size, score, relics, energy orbs, Sap, chain links, and draw/discard/exhaust piles at all times.

Built for make.fun's "Make the best roguelike deckbuilder game" bounty (best-roguelike-deckbuilder-game-20261212-1600). Fully offline: static files, synthesised WebAudio (no audio files), no network requests, no dependencies. The simulation is a pure seeded core split from rendering (`game/src/` — rng, cards, enemies, relics, mapgen, combat, run, bot, render, audio, shots, main), so `node tests.mjs` plays it headlessly: an autopilot runs the real rules through **1,000 seeded runs per difficulty with zero soft-locks — Spark 77.0%, Flame 56.0%, Inferno 25.7% bot wins** — plus graft-chain/Sap arithmetic checks, honest-intent verification, determinism replay, 200-map reachability, and a random-input fuzz with invariant checks. 26/26 checks pass.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static server and open `index.html`.

## How to play

| Action | Input |
| --- | --- |
| Play card | Click, or keys 1–9 |
| End turn (bank chain as Sap) | Space or End Turn button |
| Spend Sap for +1 Energy | A |
| Choose enemy target | Click enemy |
| Deck view | D |
| Help | H |
| Mute | M |

Chain same-suit cards to graft them stronger, block the big telegraphed numbers, draft for suit density, route the map by your HP — elites pay tools, rests heal, stalls sell cards — and cut out the Blight Mother on terrace 15. Your best score is kept in localStorage.

<sub>Entered on [make.fun](https://make.fun/?ref=eqkgefdh&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
