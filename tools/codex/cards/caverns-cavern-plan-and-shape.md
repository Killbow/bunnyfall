---
slug: caverns-cavern-plan-and-shape
title: "Caverns: Deep Cavern Plan, Shape, Rock Walls and Ropes"
domain: economy
kind: subcard
parent: caverns-mines-overview
files:
  - src/net/mine/mineResets.js
  - src/net/mine/cavernLayout.js
  - src/net/mine/mineDepthOres.js
  - src/net/mine/mineRocks.js
  - src/world/mine/cavernField.js
  - src/world/mine/cavernMesh.js
  - src/world/mine/cavernBuild.js
  - src/world/mine/cavernWorker.js
  - src/world/mine/mineRockModel.js
  - src/world/mine/mineRopeModel.js
  - src/systems/mine/mineRocksHost.js
  - src/systems/mine/mineRopes.js
related:
  - caverns-mines-overview
invariants:
  - "The plan (`cavernLayout`) is pure and keeps the dome layout's shape (sections, chambers, holes, walls, tunnels) plus `gen: 'cavern'`, `rocks` and `halls`; the relay and the account service read only the plan."
  - "The shape (`cavernField`, negative is open) and its mesh (`meshCavern`, surface nets in 32 m chunks) exist only on the client, built in a module worker (`buildCavern`); `mineHost.stand` returns a promise for a cavern."
  - "Rock hit points and reached halls live in the relay's state (`rocks`, `reached`) from `MINE_CAVERN_RELAY_MIN` (world285); a turnover resets both."
  - "A smash costs `ROCK_STAB_COST` stability and `ROCK_NOISE` alarm; the relay allows one per socket each `ROCK_SWING_MS`."
traps:
  - "Tunnel points sit on the field's floor; the mesh floor wanders about 0.15 m, so stand or cast rays from 0.5 m up."
  - "Cavern torches, ropes and vein glints are placed on the real rock (`cavernFloorAt`, the collider), not on the plan's ellipses."
  - "Mine art records: drill 300-302, markers 303-304, rock cracks 305-307, rope 308."
  - "A rock swing returns false from `resolvePlayerHit`, so it never trains weapon skills."
tags:
  - caverns
  - mining
---

`mineResets.js` encodes the generation in the reset: a cavern is `reset >= 1000` and even, so turning the switch off or on never repeats a reset. The plan winds regions of halls (with lobes, ramps and pillars), grottos and a deep den, joined by sloped tunnels; door gaps and wall slots come from where the tunnels really cross a rim.

Rock walls (`layout.rocks`) plug tunnels: `mineRocksHost` stands each with a collider bucket `mine:rock:<i>`, cracks it by stage and swaps a broken one for rubble. A melee swing that meets no foe asks `mineHost.smash`; the relay wears the rock by the weapon's material (`rockDamage`, iron 6 to daedric 15).

Standing in a hall sends `reach`; each reached hall hangs a rope at the mouth and one in the hall (`mineRopes`), moving the body by the action teleport's settle.
