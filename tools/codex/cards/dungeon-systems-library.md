---
slug: dungeon-systems-library
title: "Dungeon Systems Port: Sessions, Mechanisms, and the Demo"
domain: systems
kind: overview
parent: null
files:
  - src/mods/dungeonSystems/dsLaw.js
  - src/mods/dungeonSystems/dsChecks.js
  - src/mods/dungeonSystems/dsScene.js
  - src/mods/dungeonSystems/dsSession.js
  - src/mods/dungeonSystems/dsPlayer.js
  - src/mods/dungeonSystems/dsBuild.js
  - src/mods/dungeonSystems/dsHost.js
  - src/mods/dungeonSystems/dsDemo.js
  - src/player/stepOverride.js
  - src/scenes/dungeonContext.js
  - src/net/wire.js
  - vendor/dungeonsystems/README.md
routes: []
tables: []
replacesBible: []
related:
  - dungeon-traps-overview
  - online-coop-shared-dungeon-and-interior-rooms
invariants:
  - "Everything is off unless the `dungeonsystems` Enabled setting is on (on by default, the room's online, Demo held off); `createDungeonSystemsHost` returns null otherwise and the dungeon host changes nothing."
  - "A session's world-changing state lives only in its records (`session.record(id)`); `changed(id)` sends them in the room's `act` frame as `ds`, checked by `validDsActs`, and saves and room memory carry the same records."
  - "Damage comes from `dsDamage` (dsChecks.js): a range plus a share of the level, like the traps; a player's bolt uses the heavy ballista span."
traps:
  - "Records arriving from the wire are applied with `applyRecords(recs, true)`, which never sends them back."
  - "Ladders and the mounted ballista take the player's step through `setStepOverride`; release them on unload."
dfu: []
tags:
  - dungeon
  - mod-port
  - ojgoat11
---

# Dungeon Systems Port

ojgoat11's Dungeon Systems 1.0.1, as a library for later places (the forts). `dsHost.js` builds the art, scene and `systems` for a dungeon; a place opens a session with `systems.open(id, saved)` and adds parts to it, each keyed by a record id:

- motion: `addMover`, `addPlatform`, `addRotatingPlatform` (they carry the player through `moverBody`), `addSplitDoor`;
- flow: `addTrigger`, `addAttackTrigger`, `addLockedTrigger`, `addDelay`, `addFlow`;
- breakables: `addBreakable`, `addBarricade` (blows, Strength in Grab, Lockpicking in Steal, Destruction spells), `addWindow`, `addPowderKeg`;
- puzzles: `addCombination`, `addStatuePuzzle`, `addTouchplate`, `addSecret`, `addCollapsingFloor`, `addFountain`, `addHazard`;
- `explode`, `addQuake`, `addTurret`, `addLadder`, `addBallista` (crew through `setCrew`);
- dressing: `addFlag`, `addHanging`, `addProp`, `addPaving`, `addPlaque`, `addBell`, `addLight`.

Nodes come from `dsScene.js` (`box`, `mesh`, `at`, `turn`, `setActive`); keys read `ds:<n>`. Art is pseudo-archive 112420. The Demo setting builds The Mechanist's Trial, the workshop and the Systems Yard off to the side of any dungeon.
