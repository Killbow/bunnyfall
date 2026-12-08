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
  - "For a dungeon site, `at` is meters from the origin of its block; for a wild site it is [x, z] in native units (40 per meter)."
  - "The waking is an all/any tree of atSite, hour (whole hours, wrapping past midnight), weather, moon (Masser's face), carries, uses and questStep; a malformed tree never holds."
  - "phaseAt counts the phases whose `below` threshold is above the current health share; a phase's combos and stance replace the file's through kitFileOf (entity `kitPhase`), and a move fires one pattern across every phase."
  - "Only the relay's named owner spawns the boss and runs its phases and adds; every client runs the hazards on its own player from the relay's wake time."
traps:
  - "The arena edge draws through kitDraws (the kit's shots pass), so neither host grows for it."
tags:
  - enemy
  - bestiary
  - boss
---

The boss host (bossHost.js) reads the waking at the site every BOSS_TICK_MS, asks the relay with `bw`, spawns the boss when it is the named owner, and reports the kill with `bk`.
