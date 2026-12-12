---
slug: wild-lands-rock-paint
title: "Wild Lands Rock Paint: Rock Faces, Scree, Strata and Shedding Snow"
domain: rendering
kind: overview
parent: null
files:
  - src/world/rockPaint.js
  - src/render/rockPaintArt.js
  - src/render/rockPaintGlsl.js
  - src/render/renderer.js
  - src/render/enhancedLighting.js
  - src/render/snowCoverGlsl.js
  - src/render/farRing.js
  - src/ui/overworldModel.js
  - src/world/pixelBuild.js
  - src/scenes/frame/airFrame.js
  - src/scenes/shared.js
  - src/mods/features.js
routes: []
tables: []
related:
  - landforms-terrain-shaper-overview
  - bantha-jungle-overview
invariants:
  - "Rock share is exactly 0 for ground flatter than the scree start (normal y 0.97, about 14 degrees), so towns, roads and meadows draw as before."
  - "A draw with `rock` null (towns' exterior.js draws, switch off) sets uRockOn 0 and the ground is untouched, snow included."
  - "Snow's GPU slope hold and the CPU twin `snowCoverAt(..., ny)` change together."
traps:
  - "ROCK_UNIT 20 must stay free in every terrain program."
  - "A winter ground set (3, 103, 303, 403) keys its stone on its summer twin."
  - "`?rock=off` is ignored online: the feature is forced on, like landforms."
dfu: []
tags:
  - wild-lands
  - rock-paint
  - terrain
  - snow
  - feature-flag
---

# Wild Lands Rock Paint

The feature row `rock-paint` (`rockPaintOn` in `src/scenes/shared.js`) paints steep ground by its real normal. The rules are in
`src/world/rockPaint.js`: rock blends in from 22 to 30 degrees, scree from 14 to 20 degrees under it, and snow sheds
from faces between 24 and 34 degrees. The bay is gentle, so the numbers are set against it (`tools/slopeCensus.mjs`:
a Mountain pixel's steepest 1% starts near 32 degrees). `src/render/rockPaintGlsl.js` is its GLSL twin, included in `TERRAIN_FS` and
`EL_TERRAIN_FS` and called after `snowGround`: triplanar stone on the pixel's own frame, thin strata keyed to height.

Six generated stones (`src/render/rockPaintArt.js`: granite, mossy, sandstone, dark wet, basalt, limestone) sit in one
array on `ROCK_UNIT`. A pixel uses its own climate's stone and, across an ecotone border, its neighbors' ground-set
stones (`rockPickOf`, built in `pixelBuild.js` as `p.rock`). The far ring grays heights and steep far slopes with the
climate's mean stone (`ringRockTint`), and grass keeps off rock (`keepOffRock` in `airFrame.js`).
