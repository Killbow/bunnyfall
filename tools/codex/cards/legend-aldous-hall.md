---
slug: legend-aldous-hall
title: "Legend Chapter 5: Sifrit's Grey Hall"
domain: account
kind: subcard
parent: legend-ranks-overview
files:
  - src/quests/files/LG05.js
  - src/systems/legend/aldousLaw.js
  - src/systems/legend/aldousHost.js
  - src/systems/legend/aldousShow.js
  - src/world/aldous/aldousModel.js
  - src/ui/legend/aldousPlate.js
  - src/systems/eliteDungeons/edFight.js
  - tools/aldous.test.mjs
routes: []
tables: []
related:
  - legend-fight-staging
  - legend-hulda-hall
  - quest-system-overview
invariants:
  - "The hall is the made level `0x7ffffb00` (block index 901100, salt 16, texture archive 38750): a round grey floor, eight pillars, a sigil pen on the west side, two chains through the middle, four mummy gates and Sifrit's rift on the north wall."
  - "The staff is the boss. `newStaff` shuffles the four forms (`rats`, `giant`, `copy`, `man`); each is announced for `TURN_S` before it begins, and between forms a prank may turn the party, harmlessly."
  - "Rats flee the player and stay once in the pen (`RAT_NEED`). The giant trips when he crosses a raised chain (a blow on an anchor raises it) and `DOWN_HITS` blows count a trip. The copy stands mirrored through the middle and repeats every swing after `COPY_DELAY`, landing inside a ring of radius `COPY_REACH / 2`, longer than the player's reach. The man needs `MAN_S` seconds; mummy grabs cost nerve, and at none the form starts over."
  - "After the last form the staff drops: `wabbajack-found` is noted and the host leaves after `DONE_HOLD_S`. There is no lose state besides the player's own death."
  - "`cleansed()` in `edFight.js` notes `sifrit-felled` for the chapter's cleanse stage."
traps:
  - "Each client runs its own hall; only party credit shares the win. The copy mirrors the local player only."
  - "Every number in `aldousLaw.js` is unplaytested balance."
  - "The records sit with the Mages Guild: the walkthrough's guild is unnamed and the Adventurers Guild hall is not a quest place."
dfu: []
tags:
  - legend
  - arena
  - main-quest
---

# Sifrit's Grey Hall

`LG05` sends the player to Ilse Varrow's ledger, then to cleanse an elite dungeon (`sifrit-felled`), and her fall opens
the hall (`legend arena aldous`). The probe's part `next` ends a warning or answers the current form.
