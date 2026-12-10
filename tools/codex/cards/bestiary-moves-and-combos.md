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
  - "A kit move goes on the wire as its classic stand-in in `wk` (older clients draw it) and its MOVE_WIRE index in `wm`; a pattern's seed is sent in `wz`. MOVE_WIRE is append-only."
  - "A combo's steps chain through tactics.js resolveLanding; a poise break ends the combo and starts its recovery (kitBroken)."
  - "A ranged kit move (hurl) is thrown from `from` to `range` meters with a clear line (kitReaches); its aimed line is drawn to the target, and a miss never extends the line past it."
  - "An enemy whose stance keeps its distance (keeps-distance, circles) holds its stance while it engages and recovers; it never walks in to the melee ring."
  - "Patterns (fan, spiral, ring, wall, volley) are seeded: owner and puppets fire the same shots. The Cromwark Judge's ring is patternShots('ring') with its old numbers."
traps:
  - "tactics.js must not grow: kit hooks go through kitTactics.js (kitPick, kitLanded, kitBroken, kitHold)."
  - "kitShots loads the orb during a patterned wind-up: an orb that has not loaded yet is neither drawn nor able to hurt."
  - "A braced stance halves a blow that comes from the side where its target was when it braced (kit-braced blow-taken mod)."
tags:
  - enemy
  - bestiary
  - telegraphs
---

Stances: presses (classic), corners (backs into a corner and braces), keeps-distance (9-12 m ring), circles (walks around the target on the 10.5 m ring, turning about at a wall), flanks (3.5 m off the target's facing).
