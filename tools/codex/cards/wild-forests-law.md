---
slug: wild-forests-law
title: "Wild Forests: the Forest Placement Rule over Real Forests"
domain: world
kind: overview
parent: null
files:
  - src/world/forest/forestLaw.js
  - src/world/forest/forestLand.js
  - src/world/forest/forestRoles.js
  - src/world/terrainNature.js
  - src/world/terrainGen.js
  - src/world/pixelBuild.js
  - src/world/natureWire.js
  - src/world/propBodies.js
  - src/ai/cover.js
  - src/scenes/shared.js
  - src/mods/features.js
  - tools/wildForests.test.mjs
routes: []
tables: []
related:
  - wild-forests-floor
  - wild-forests-deadfall
  - wild-lands-rock-paint
invariants:
  - "Every choice is a pure function of the world tile (tileDraw, perlin, the ghost-sampled land), so clients and the worker grow the same wood and two pixels agree on their shared canopy edge."
  - "With `wild` unset layoutNature gives exactly the Real Forests flats (snapshot test)."
  - "A tree's age scale `ts` is carried on its center array (`c.ts`) into Low Poly Trees, billboards, bodies and cover."
traps:
  - "forestLand reads only the ghost sampler, never the pixel's samples (float32, road-smoothed): the seam test fails otherwise."
  - "rolesOf maps only 505/507/509/511 to their summer twin; 501 and 503 are climates of their own, and 503 (desert) has no roles."
  - "`?wildforests=off` is ignored online, like the other world features."
dfu: []
tags:
  - wild-forests
  - forests
  - nature
  - feature-flag
---

# Wild Forests: the Forest Rules

Real Forests (`terrainNature.js` `forestField`) say where a wood is; the forest rules (`forestLaw.js` `wildForestTiles`) say
what it is like. Switch: Features row `wild-forests` (`wildForestsOn`), on by default.

- **Stand** per tile: the Real Forests share, thickened in hollows and thinned on crests (`forestLand` hollowness from
  two rings, 38 m and 154 m), on steep ground (ny 0.97 to 0.9) and to nothing on rock; groves (perlin, 24 tiles) give
  hearts and gaps.
- **Roles** (`forestRoles.js`): conifers on crests and north faces, broadleaf below, wet trees by water, twisted and
  snags on crests (haunted x3); undergrowth from fern, shrub, flower, mushroom, stump, log; 15% stays classic cover.
- **Ages** `ts`: sapling 0.35-0.55, young, mature, old 1.25-1.5, giant 1.6-2.1. Giants: one 5-tile cell in a 3x3
  minimum, stand > 0.85, hollow < 0, so at least 30 m apart.
- **Glades**: 32-tile cells, 1 in 8 where deep, 10-22 m, with a centerpiece.
- **Keep-outs**: Real Forests' refusals plus rock > 0.5 and `waterOf`.
- The worker hands back `canopy` (33x33 bytes) and `fallen` through `opts.forests.out`.
- **Budget** (2026-12-05, headless probe, on vs off): mtwoods-edge 21.7 vs 21.3 ms and 1404 vs 1320 draws;
  swamp-in 16.7 vs 17.5 ms. Flats 1.04-1.07x Real Forests; the forest rules take about 25 ms a pixel in the worker.
