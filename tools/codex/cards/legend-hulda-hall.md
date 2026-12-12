---
slug: legend-hulda-hall
title: "Legend Chapter 4: Grimsbane's Deep Hall"
domain: account
kind: subcard
parent: legend-ranks-overview
files:
  - src/quests/files/LG04.js
  - src/systems/legend/huldaLaw.js
  - src/systems/legend/huldaHost.js
  - src/systems/legend/huldaShow.js
  - src/world/hulda/huldaModel.js
  - src/ui/legend/huldaPlate.js
  - tools/hulda.test.mjs
routes: []
tables: []
related:
  - legend-fight-staging
  - legend-corvin-orrery
  - quest-system-overview
invariants:
  - "The hall is the made level `0x7ffffa00` (block index 901000, salt 15, texture archive 38740): six bays round a hoist, each with a shore post, a lamp and a tally board numbering it for the plate."
  - "Hulda is never hit in the rock. She dwells in a bay (stability drains, faster in the dark), moves, and bursts out on her second dwell or at once where ore was laid. A bay at `STALL_AT` or more pins her; `HITS_TO_BREAK` blows count a stall."
  - "She eats nothing while she breaks out, so the warning's `holds` changes only when players shore the bay; the lane zone shows only for a bay that will cave."
  - "A swing meets Hulda first when pinned, else the nearest lamp, post, timber stack or ore heap (`swingTarget`). Ore at a post baits it; a plank shores it."
  - "Four stalls note `hulda-seam` and `leave()` after `DONE_HOLD_S`; three caved bays lose the fight and `leave()` after `LOSE_HOLD_S`."
traps:
  - "Each client runs its own mine; only party credit shares the win."
  - "Every number in `huldaLaw.js` is unplaytested balance."
  - "The surveyor waits in a tavern: the Cartographers' Society's halls are runtime houses no quest place can name."
dfu: []
tags:
  - legend
  - arena
  - main-quest
---

# Grimsbane's Deep Hall

`LG04` sends the player to Tamsin Rook, then to dig five loads of ore anywhere (`ore-mined`), and the fifth opens the
hall (`legend arena hulda`). The probe's parts are `tell`, `stall`, `wound` and `cave`. Her brood is rats drawn in
dark bays; standing in one costs `BROOD_HURT` a tick.
