---
slug: bestiary-hidden-bosses
title: Bestiary kit hidden bosses
domain: combat
kind: subcard
files:
  - src/bestiary/waking.js
  - src/bestiary/arena.js
  - src/bestiary/bossHost.js
  - src/bestiary/bossWiring.js
  - src/bestiary/kitDraws.js
  - src/bestiary/hooks/README.md
  - src/bestiary/registry.js
routes: []
tables: []
related:
  - bestiary-kit-overview
  - bestiary-moves-and-combos
  - bestiary-boss-receipts
  - bestiary-clues
  - bestiary-boss-rewards
  - bestiary-boss-show
invariants:
  - "A hidden boss is a kit file with `boss.kind: 'hidden'`: a site, a waking, clues, an arena, phases and rewards. It never swaps into a slot (`appears` is empty) and is spared the level ceilings."
  - "A dungeon site's `at` is metres from its block's origin; a wild site's is [x, z] in native units (40 to the metre)."
  - "The waking is an all/any tree of atSite, hour (whole hours, wrapping past midnight), weather, moon (Masser's face), carries, uses and questStep; a malformed tree never holds."
  - "phaseAt counts the phases whose `below` the health share is under; a phase's combos and stance replace the file's through kitFileOf (entity `kitPhase`), and a move fires one pattern across every phase."
  - "Only the relay's named owner stands the boss and runs its phases and adds; every client runs the hazards on its own player from the relay's wake time."
traps:
  - "The arena edge draws through kitDraws (the kit's shots pass), so neither host grows for it."
tags:
  - enemy
  - bestiary
  - boss
---

The boss host (bossHost.js) reads the waking at the site every BOSS_TICK_MS, asks the relay with `bw`, stands the boss when named owner, and tells the kill with `bk`.
