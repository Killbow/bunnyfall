---
slug: bestiary-moves-and-combos
title: Bestiary kit moves, combos, stances and patterns
domain: combat
kind: subcard
files:
  - src/bestiary/moves.js
  - src/bestiary/combos.js
  - src/bestiary/stances.js
  - src/bestiary/kitTactics.js
  - src/bestiary/kitWire.js
  - src/bestiary/patterns.js
  - src/bestiary/kitShots.js
  - src/ai/tactics.js
  - src/ai/blowShapes.js
  - src/ai/puppetBlows.js
  - src/net/wire.js
routes: []
tables: []
related:
  - bestiary-kit-overview
  - enemy-telegraphs-poise-and-punish
  - tactics-arc-enhanced-enemy-ai-overview
invariants:
  - "MOVES holds the eight classic blow shapes unchanged (BLOW in blowShapes.js is MOVES) plus kit moves; cleave is a wide sweep that strikes everyone inside it."
  - "A kit move goes on the wire as its classic stand-in in `wk` (older clients draw it) and its MOVE_WIRE index in `wm`; a pattern's seed rides in `wz`. MOVE_WIRE is append-only."
  - "A combo's steps chain through tactics.js resolveLanding; a poise break ends the combo and starts its recovery (kitBroken)."
  - "Patterns (fan, spiral, ring, wall, volley) are seeded: owner and puppets fire the same shots. The Cromwark Judge's ring is patternShots('ring') with its old numbers."
traps:
  - "tactics.js must not grow: kit hooks go through kitTactics.js (kitPick, kitLanded, kitBroken, kitHold)."
  - "A braced stance halves a blow from the side its target stood on while it braced (kit-braced blow-taken mod)."
tags:
  - enemy
  - bestiary
  - telegraphs
---

Stances: presses (classic), corners (backs into a corner and braces), keeps-distance (9-12 m ring), flanks (3.5 m off the target's facing).
