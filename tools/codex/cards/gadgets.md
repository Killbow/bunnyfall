---
slug: gadgets
title: "Traversal Toys: Glider, Spring Boots, Zipline, Board, Barrel, Throwables"
domain: systems
kind: overview
parent: null
files:
  - src/systems/gadgets/gadgetIds.js
  - src/systems/gadgets/gadgetItems.js
  - src/systems/gadgets/gadgetMotion.js
  - src/systems/gadgets/gadgetThrow.js
  - src/systems/gadgets/gadgetWorld.js
  - src/systems/gadgets/gadgetRuntime.js
  - src/systems/gadgets/gadgetWire.js
  - src/systems/gadgets/gadgetOwner.js
  - src/render/gadgetFx.js
  - src/net/recipeLaw.js
routes: []
tables: []
replacesBible: []
related:
  - body-motion-overview
invariants:
  - "Templates 770-782 (GADGET in gadgetIds.js) are UselessItems2 rows minted by mintGadget; gadgetItems.js stays headless because itemLaw.js and save.js import it."
  - "The motion runs as a step owner (player/stepOverride.js) ahead of the grapple; it yields whenever grappleBusy() is true."
  - "Peers see modes and events through the pose field `gz`, checked by validGadgetPose in wire.js; the relay must be updated with the client."
traps:
  - "Tuning in gadgetIds.js is placeholder and unplaytested; flag changes for owner review."
  - "A gust on a foe another client runs goes to its owner as a hit record `gu` (direction and speed only) and gadgetOwner.js ownerGust pushes it; any player decoy makes nearby owned foes drop every player target. Server-brain bosses (gates, serpent) are not pushed."
tags:
  - gadgets
  - traversal
  - crafting
---

Nine crafted toys (carpentry and outfitting recipes, kind `expedition`) and four found ones. Dungeon piles roll the
Silkwing Glider, Thunderstep Boots and Homing Blink Stone at `FANCY_PILE_PERCENT` each, and a pair of Shrink Potions
at `SHRINK_PILE_PERCENT`; no bench makes those.

`gadgetMotion.js` owns the glider (Jump while falling with a cloak in the pack), wound spring boots, slope board and
barrel rides, ziplines and the shrink timer. It bills a landing from the highest point since launch, so a glide lands
soft. `motor.js` scales height and eye by `bodyScale` (barrel, shrink). `gadgetThrow.js` flies blink stones, gust
bombs, decoys and rockets; `gadgetWorld.js` keeps ropes, the decoy and shots, clears them on a new collider and follows
the floating origin through `shiftGadgets`.
