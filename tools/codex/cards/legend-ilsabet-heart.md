---
slug: legend-ilsabet-heart
title: "Legend Chapter 9: The Heart"
domain: account
kind: subcard
parent: legend-ranks-overview
files:
  - src/quests/files/LG09.js
  - src/systems/legend/ilsabetLaw.js
  - src/systems/legend/ilsabetHost.js
  - src/systems/legend/ilsabetShow.js
  - src/world/ilsabet/ilsabetModel.js
  - src/ui/legend/ilsabetPlate.js
  - src/world/wild/cromwarkHost.js
  - tools/ilsabet.test.mjs
routes: []
tables: []
related:
  - legend-fight-staging
  - legend-ysmay-veil
invariants:
  - "The square is the made level `0x7fffff00` (block index 901500, salt 20, texture archive 38790): eight boarded houses round a fountain, eight lantern posts, three cellars. Nothing in it can be fought."
  - "A door breaks after `DOOR_HITS` blows and gives one lantern; a player carries at most `CARRY_MAX`. Lit lanterns burn oil; the drain grows with the haze tier and while she is seen."
  - "Frights walk to a lit post and snuff it unless the player stands still beside them for `CALM_S`. Creatures walk to a cellar; one led away past the ring is lost, one that reaches a cellar puts out the two nearest lamps."
  - "All eight lit: she is seen. The plea is read standing near her while every lamp burns; a blow on her or on her people puts every lamp out."
  - "Reading the whole plea notes `ilsabet-answered`. `recall badge` from chapter 1 changes the reading time and her lines."
  - "Entering wild ring 4 of Cromwark (The Heart) notes `cromwark-heart`, the act LG09 waits for before the square."
traps:
  - "The Heart is not a quest place, so the step that sends the player there has no map marker."
  - "Each client runs its own square; only party credit shares it. Every number in `ilsabetLaw.js` is unplaytested balance."
dfu: []
tags:
  - legend
  - arena
  - main-quest
---

# The Heart

`LG09` sends the player to Hollis Grane in the local Fighters Guild, then into the Heart of Cromwark, then opens the
square (`legend arena ilsabet`). Probe parts: `light`, `seen`, `read`, `fright`, `creature`, `out`, `haze`.
