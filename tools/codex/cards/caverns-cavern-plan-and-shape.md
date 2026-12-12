---
slug: caverns-cavern-plan-and-shape
title: "Caverns: Deep Cavern Plan, Hall Kit, Shape, Rock Walls, Ropes and the Leash"
domain: economy
kind: subcard
parent: caverns-mines-overview
files:
  - src/net/mine/mineResets.js
  - src/net/mine/cavernLayout.js
  - src/net/mine/mineMath.js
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
  - src/systems/mine/mineLeash.js
  - src/systems/mine/mineFoes.js
  - tools/lib/cavernPlanChecks.mjs
related:
  - caverns-mines-overview
  - caverns-depth-tiers
  - caverns-vaskarra-the-ore-widow
invariants:
  - "The plan (`cavernLayout`) is pure and keeps the dome layout's shape (sections, chambers, holes, walls, tunnels) plus `gen: 'cavern'`, `rocks` and `halls`; the relay and the account service read only the plan."
  - "Each chamber carries a hall kit: `shape` (bubble, terrace, chimney, ravine, sinkhole), `rooms`, `ramps`, `shafts`, `slabs`, `lips`, `drips`, `floors` (`climb` marks climb-only ones), `climbs`, `spawn`/`spawnR` and `lamp`; `tools/lib/cavernPlanChecks.mjs` holds its rules (walkable route, jumps <= 8 m, climbs rested every <= 8 m, lips only on fair drops, no wall slot dropped)."
  - "The client places objects at the kit's heights: lamp at `ch.lamp`, enemies around `ch.spawn`, wall markers at `w.at[1] - 1`, rope reach on any floor, a torch per started 12 m of a hall's rim (<= 6) plus one per walkable upper floor."
  - "The shape (`cavernField`, negative is open) and its mesh (`meshCavern`, surface nets in 32 m chunks) exist only on the client, built in a module worker (`buildCavern`); `mineHost.stand` returns a promise for a cavern."
  - "Rock hit points and reached halls live in the relay's state (`rocks`, `reached`) from `MINE_CAVERN_RELAY_MIN` (world288: the engine-independent plan and `MINE_CAVERN_PLAN`; world287 the hall kit; world286 rocks and reached); a turnover resets both."
  - "The cavern plan uses only + - * / and sqrt: its sines, angles and hypots come from `mineMath.js` (`mSin`, `mCos`, `mAtan2`, `mAcos`, `mHyp`), so every browser and the relay build the very same plan (`tools/cavernDeterminism.test.mjs`)."
  - "The client's first message carries `cv: MINE_CAVERN_PLAN`; in a cavern the relay replies to any other with `no update` and handles no message from that socket."
  - "The den (`layout.den`, the last section's last hall) is a calm-floored well with a 4 m wall (`CAVERN_DEN_WALL_M`) and the last `halls` entry (`den: true`), its rope 4 m in from the tunnel; `MINE_CAVERN_PLAN` 2. Plan 3 (world301) adds Society seals on rocks (`caverns-depth-tiers`)."
  - "A smash costs `ROCK_STAB_COST` stability and `ROCK_NOISE` alarm; the relay allows one per socket each `ROCK_SWING_MS`."
traps:
  - "Climb faces stay |n.y| <= 0.64 and never overhang (the field calms the noise there); climb-only holes are the richest ore (`h.rich = 3`). A change to the noise is checked by `tools/cavernShapesField.test.mjs` and the fold count in `cavernMesh.test.mjs`."
  - "`cavernField.sample` runs millions of times a build: keep it allocation-free (`walk` leaves its height in `walkFy`) and check meshes stay byte-identical; `tools/cavernBudget.test.mjs` checks the 300k-triangle budget, a 1.5 s median build, and the walking-map bake ceiling."
  - "Tunnel points sit on the field's floor; the mesh floor wanders about 0.15 m, so place objects or cast rays from 0.5 m above it."
  - "Cavern torches, ropes and vein glints are placed on the real rock (`cavernFloorAt`, the collider), not on the plan's ellipses."
  - "A sloped ramp leg has a keel, solid rock under its walkable floor (`KEEL_R_M`, `KEEL_D_M`, `KEEL_FADE`), so a ramp passing over another stays a floor; the plan keeps the next ramp's trench and a sinkhole's helix clear of earlier ones (`rampsWhole`, `walkClear`). Checked by `tools/cavernRampFloor.test.mjs` and `tools/cavernWalk.test.mjs`."
  - "Mine art records: drill 300-302, markers 303-304, rock cracks 305-307, rope 308."
  - "A rock swing returns false from `resolvePlayerHit`, so it never trains weapon skills."
tags:
  - caverns
  - mining
---

`mineResets.js` encodes the generation in the reset: a cavern is `reset >= 1000` and even. The plan winds regions of halls, grottos and a deep den joined by sloped tunnels, 120-200 m down. Each hall is a recipe over the kit: a terrace steps down in tiers joined by trench ramps, a chimney stacks shelves up a shaft, a ravine runs a walkway over a crack, a sinkhole drops through a shaft with rest ledges. The route to every non-climb floor walks; climbs reach the rich ledges.

`cavernField` turns the kit into signed distance (rooms and tunnels open, slabs, lips and stalactites rock) under warped noise, calmed on floors, climb faces, and lips. `meshCavern` runs surface nets in 32 m chunks inside a worker.

Rock walls (`layout.rocks`) plug tunnels; a melee swing asks `mineHost.smash` and the relay wears the rock down by weapon material. Standing on a hall's floor sends `reach`; each reached hall hangs a rope at the mouth and one back up (`mineRopes`), its line drawn to the roof (`up`).

`mineLeash` watches each walking enemy that is chasing a player (its target, or the local player). An enemy 2.5 m or more above or below that player, with no xz headway for 4 s, flees for 7 s (`ai.flee`), then gets its target back. With the walking map baked (`mineNavReach`), an enemy on the player's island is never sent away. The mine adds nav hints (`ctx.addNavHints`) so the bake leaves out rock walls and anchors every hall.
