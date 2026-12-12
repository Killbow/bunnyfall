---
slug: wild-forests-floor
title: "Wild Forests: Dark Forest Floor and Floor Carpet"
domain: rendering
kind: subcard
parent: wild-forests-law
files:
  - src/render/forestFloorGlsl.js
  - src/render/forestFloorArt.js
  - src/world/forest/forestFloorHost.js
  - src/render/renderer.js
  - src/render/enhancedLighting.js
  - src/scenes/frame/sceneFrame.js
  - src/scenes/frame/airFrame.js
  - src/world/outsideViewWorld.js
  - src/scenes/world.js
routes: []
tables: []
related:
  - wild-forests-law
  - bantha-jungle-floor-carpet
invariants:
  - "The canopy travels as 69 uvec4 uniforms (`packCanopy`), not a texture: the terrain programs have no texture unit to spare."
  - "`canopyAt` is the CPU twin of the `forestFloor` read in the shader; both read the same bilinear lattice."
  - "A draw with `floor` null leaves the ground exactly as it was."
traps:
  - "There are two ground shaders: TERRAIN_FS (renderer.js) and EL_TERRAIN_FS (enhancedLighting.js). The floor must be in both or it vanishes under enhanced lighting."
  - "The carpet seed differs from the meadow seed and the jungle floor seed, or its plants sit on the meadow spots."
  - "The meadow yields only where the carpet claims, and a claim needs the carpet field: no field, no gap."
dfu: []
tags:
  - wild-forests
  - grass
  - floor
  - terrain-shader
---

# Wild Forests: the Forest Floor

**Tint** (`forestFloorGlsl.js`): each pixel's `p.floor = floorDrawOf(canopy, archive)` packs the canopy from the
forest rules. The shader darkens the ground (0.35) and mixes it toward the litter color of the wood (0.45: leaf fall,
needles, swamp muck) from canopy 0.3 to 0.85, fading on rock (`rockShare`). It runs after `rockPaint` in both
ground shaders.

**Carpet** (`forestFloorHost.js`, `forestFloorArt.js`): built like the jungle floor host (claims, update, pair,
drawBeside). One LabGrass renderer for the nature archive in view of the camera, rebuilt on crossing into another wood.
Plants come from the roles: two ferns, a shrub, a flower and a mushroom, plus the meadow tuft. A full carpet adds 1.0 plants per
m2 on top of the grass. A spot is claimed when `canopyAt >= 0.35 + 0.15 * hash(x, z)` and the archive of the piece is the carpet archive. Density follows the
grass preset (`grassDensity`). `window.__grassStats().forest` reports it.
