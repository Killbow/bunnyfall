---
slug: wild-lands-rock-formations
title: "Wild Lands Rock Formations: Generated Crags Instead of the WoD Pyramids"
domain: world
kind: overview
parent: null
files:
  - src/world/rockFormationMesh.js
  - src/world/rockFormations.js
  - src/world/rockFormationClient.js
  - src/world/rockFormationWorker.js
  - src/render/reliefGlsl.js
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
  - "A formation is pure and deterministic: box, stone and seed (map pixel plus the piece's center) give the same bytes on every client."
  - "Only World of Daggerfall rock pieces (`WOD_ROCK_MODELS`) at rock sites, 3 m or larger, are swapped for formations; spires (`WOD_Mountain_`) stay off."
  - "`formationSeat` (rockFormations.js, also used by landRocks.js) sinks the base below the lowest ground under the main blocks (`FORMATION_REACH` 0.65 of the footprint + 2 m), then `FORMATION_SINK` (12%) of the height deeper, because a block's chipped foot and the surface noise lift it; tested in rockFormation.test.mjs."
traps:
  - "Formations follow the `rock-paint` row: off, the rock fields are skipped again (`formations` on `openWodWorld`)."
  - "Textures live in archive 9302 (record = stone layer * 3, + 1 for tops, + 2 for the damp foot), uploaded at world boot beside the rock layers."
  - "The albedo under parallax is read with `textureGrad(uTex, uv, _rGx, _rGy)`, the surface's own gradients: the shifted uv's derivatives jump between steps and made the stone buzz as the camera moved."
  - "Collision and footprints use `cpu.solid` (unsplit main faces, eight-corner detail hulls), not the drawn triangles: the collider keeps small arrays per triangle."
dfu: []
tags:
  - wild-lands
  - rock-paint
  - world-of-daggerfall
  - generated-mesh
---

# Wild Lands Rock Formations

The World of Daggerfall rock fields were one pebble model scaled 170 to 900 times into dark pyramids. With rock paint
on, `pixelBuild.js` replaces each such piece with a formation from `src/world/rockFormationMesh.js` that fills the same
box (`formationAt` in `rockFormations.js`). Its base is sunk below the lowest ground under its blocks (`formationSeat`),
its loose talus sits on a 17 x 17 ground grid sent to the builder (`ground`), and at least 45% of the piece's height
rises above the reshaped land.

A formation is many sharp-faced blocks, each the convex hull of jittered points. Its shape follows the box and the stone
of the pixel (`rock[0]`): spires when tall, crags along the long axis, tors when low, buttes and hoodoos for sandstone,
hexagonal columns for basalt, karst pillars for limestone. A detail pass breaks big faces into ribs, ledges and loose
slabs (at most 80 blocks). Blocks are split once and pushed by 3D noise; the finer relief is in the shader. `src/render/rockFormationArt.js` paints 256-px walls (bedding, joints, streaks, lichen) and
tops (moss in hollows) from rock paint's stone colors, each with a relief map (RGB normal, A height) that
`src/render/reliefGlsl.js` reads for a normal map and parallax occlusion, fading out with distance. Meshes are built in
two to four workers (`rockFormationClient.js`) and join the pixel's static batch; a coarse solid joins its colliders.
