---
slug: legend-james-chase
title: "Legend Chapter 1: James's Night Chase"
domain: account
kind: subcard
parent: legend-ranks-overview
files:
  - src/quests/files/LG01.js
  - src/systems/legend/jamesChaseLaw.js
  - src/systems/legend/jamesChaseHost.js
  - src/world/jamesChase/jamesChaseLocation.js
  - src/world/jamesChase/jamesChaseModel.js
  - src/scenes/worldModes.js
  - tools/jamesChase.test.mjs
  - src/systems/legend/legendShow.js
  - src/systems/legend/legendZones.js
  - src/systems/legend/legendFx.js
routes: []
tables: []
related:
  - legend-fight-staging
  - sifrit-arena-rift-and-court
  - quest-system-overview
invariants:
  - "Each chase stage of `LG01` says `legend arena james <market|roofs|stable>`; the first ask leaves the building or dungeon the player is in and builds the town, later asks switch the leg in place."
  - "The town is the made level `0x7ffff700` (block index 900700): TVRNAL01.RMB's models turned into RDB records from the exterior's own matrices (`townModelRows`), its ground a registered model (864120), and the gallery, stable, palisade and crates one dynamic mesh with painted pictures (archive 38710) and its own collider."
  - "The room is `dungeon:m<mapId>` with salt 12 and a pixel hashed from the party leader's account (`legendRoomKey`), so a party shares one town."
  - "`jamesStep` is the whole chase: he waits until a chaser is within 10 m, runs his route at 6.5 m/s, slips 9 m ahead of a chaser at 3.5 m, and is catchable only at the route's end for 9 s. Only the local player's catch calls `noteAct`; party credit shares it."
  - "At the stable the chase ends in a last stand (`stand`, `JAMES_STAND_S`): `jamesStandWaves` lands four waves of zones round him, then he kneels to be caught. While he runs he flings a line of letters at the nearest chaser every `JAMES_FLING_EVERY_S`."
  - "The houses' own doors are removed from `ctx.exitDoors`; the palisade gate is the only way out. After the stable letter the gate carries everyone out after 10 s."
traps:
  - "The chase numbers are unplaytested balance."
dfu: []
tags:
  - legend
  - arena
  - main-quest
---

# James's Night Chase

The boss of Legend chapter 1 is a chase, not a fight. James is a billboard driven by `jamesChaseLaw.js`; every client
runs the same rules from the same positions. Dead Letters drift on lines set by the wall clock and slow whoever they
touch.
