---
slug: forts-of-daggerfall-traps
title: "Forts of Daggerfall: Traps, Gimmicks, Second Ways In, Entrances and Ladders"
domain: world
kind: overview
files:
  - src/mods/forts/traps/fortTrapLaw.js
  - src/mods/forts/traps/fortTrapSettings.js
  - src/mods/forts/traps/fortTraps.js
  - src/mods/forts/traps/fortTrapParts.js
  - src/world/forts/fortTrapBuild.js
  - tools/fortTraps.test.mjs
routes: []
tables: []
related:
  - forts-of-daggerfall
  - forts-of-daggerfall-people
invariants:
  - "Five settings (fortsofdaggerfall Traps, Gimmicks, SecondWays, Entrances, Ladders), on by default and the room's online; each also needs fortsofdaggerfall Enabled and dungeonsystems Enabled. All off, every fort builds byte for byte as before (tools/fortTraps.test.mjs)."
  - "Balance numbers and their reasons are in docs/notes/forts-of-daggerfall.md (the fortTrapLaw.js section)."
  - "A fort's Dungeon Systems records are saved in `fortsofdaggerfall.traps` and kept REARM_DAYS (7); a broken ladder stays broken LADDER_REPAIR_DAYS (3)."
traps:
  - "Each fort gets its own Dungeon Systems host with keys `ds:ft<mapId>:<n>` (ballistas `ds:fb<mapId>:<n>`); two hosts sharing `ds:` keys would collide in the exterior collider."
  - "Plates must stand above the terrain's grass (a few cm over y 0) or the player stands on the ground, not the plate."
  - "Garrisons do not set off plates (enemiesTrigger false)."
  - "A bash must not route a barred fort door to enterDungeonDoor: before 2026-12-13 one swing at the boards walked the player in through them."
tags:
  - mods
  - forts
---

# Forts of Daggerfall: traps

`fortTrapBuild.js` (mixed into FortLevel) ports FortAmbush, FortGimmicks, FortAtmosphere, FortEntrances, FortLadders and
the gate's portcullis. It draws the static parts (parapets, gantries, entrance buildings, torches) and leaves trap
records in the fort record (`rec.traps`). Town forts get only their gate and ladders.

`fortTraps.js` is a world addon: within 170 m a fort gets a Dungeon Systems host, and `fortTrapParts.js` turns each record
into parts (touchplates, collapsing floors, barricades, movers, ladders). Pressure plates are hidden: within 6 m one is
rolled once a visit on Dungeon Traps' detectChance; noticed, it is named on hover, described in Info mode and disarmed in
Steal mode with Lockpicking. Kegs and logs answer to Activate. Outdoors, a swing that met no body goes to the open forts'
Dungeon Systems pieces first (`traps.strike`, from worldModes `attemptExteriorDoorBash`), as underground. Boards over a
cellar veto its dungeon door (`fortDoorBarred`): the door's box is larger than the boards' and wins the ray, so a click
on a barred door is handed to the boards (`useBoards`) and a swing lands on them (`strikeBoards`); neither enters. The
cellar door hook carries `clear` (the boards' or hatch's outer face), and the way out lands that far further out
(`landClear`, enterExit.js `dungeonEntranceLanding`), never between door and boards.
