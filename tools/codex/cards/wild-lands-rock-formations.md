---
slug: wild-lands-rock-formations
title: "Wild Lands Rock Formations: Generated Crags Instead of the WoD Pyramids"
domain: world
kind: overview
parent: null
files:
  - src/world/rockFormationMesh.js
  - src/world/rockFormations.js
  - src/render/rockFormationArt.js
  - src/world/pixelBuild.js
  - src/world/worldOfDaggerfall.js
  - src/scenes/world.js
  - tools/rockFormation.test.mjs
routes: []
tables: []
related:
  - wild-lands-rock-paint
  - world-of-daggerfall-overview
invariants:
  - "A formation is pure and deterministic: box, stone and seed (map pixel plus the piece's centre) give the same bytes on every client."
  - "Only World of Daggerfall rock pieces (`WOD_ROCK_MODELS`) at rock sites, 3 m or larger, are traded; spires (`WOD_Mountain_`) stay off."
traps:
  - "Formations follow the `rock-paint` row: off, the rock fields are skipped again (`formations` on `openWodWorld`)."
  - "Textures live in archive 9302 (record = stone layer * 2, + 1 for tops), uploaded at world boot beside the rock layers."
dfu: []
tags:
  - wild-lands
  - rock-paint
  - world-of-daggerfall
  - generated-mesh
---

# Wild Lands Rock Formations

The World of Daggerfall rock fields were one pebble model scaled 170 to 900 times into dark pyramids. With rock paint
on, `pixelBuild.js` trades each such piece for a formation from `src/world/rockFormationMesh.js` that fills the same
box (`formationAt` in `rockFormations.js`). Its base reaches the lowest ground under its foot, and at least 45% of the
piece's height stands above the reshaped land.

A formation is many sharp-faced blocks, each the convex hull of jittered points. Its shape follows the box and the stone
of the pixel (`rock[0]`): spires when tall, crags along the long axis, tors when low, buttes and hoodoos for sandstone,
hexagonal columns for basalt, karst pillars for limestone. A detail pass breaks big faces into ribs, ledges and loose
slabs (at most 260 blocks). `src/render/rockFormationArt.js` paints 256-px walls (bedding, joints, streaks, lichen) and
tops (moss in hollows) from rock paint's stone colours. Meshes join the pixel's static batch and its colliders.
