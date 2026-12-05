---
slug: wild-lands-tiling
title: "Wild Lands Tiling: Breaking the Texture Repeat on Stone and Ground"
domain: render
kind: overview
parent: wild-lands-rock-paint
files:
  - src/render/rockPaintGlsl.js
  - src/world/rockPaint.js
  - src/render/enhancedLighting.js
  - src/render/renderer.js
routes: []
tables: []
related:
  - wild-lands-rock-paint
  - wild-lands-land-relief
invariants:
  - "No seam at map pixel edges: the stone lattice and its random cells are keyed on world tiles (uEcoOrigin), so 128 / tiling.hex must be an even whole number and 128 * tiling.big whole; rockPaintGlsl throws otherwise."
  - "A draw's rock (pixelBuild) is Int32Array(6): four layers, then the pixel's first world tile, which drawTerrain uploads as uEcoOrigin when no ecotone or snow did (else every pixel restarts the tone at 0)."
  - "Stone cells shift and mirror left-right but never turn: the stone textures are lit from above."
  - "The relief slope is each cell's own, blended by one set of weights; reading the blend at the neighbour draws the cell borders in light."
traps:
  - "Ground tiles are not shuffled: Daggerfall's tiles carry roads and edge transitions that must stay whole. The ground only gets landTone."
  - "landTone is applied in the tile-decode span, which the snowfall splice replaces: deep snow draws without it."
  - "`?tiling=off` switches all of it off (plain stone reads, no tone, ruled strata), for comparing."
dfu: []
tags:
  - wild-lands
  - rock-paint
  - tiling
---

# Wild Lands Tiling

Stone and ground textures repeat every 6.4 m, so wide cliffs and slopes read as wallpaper. With rock paint on:

- **Stone** (`rockTap`): each triplanar plane is cut into a sheared triangle lattice `tiling.hex` textures wide. Each
  corner reads the stone at its own random offset and mirror, and the three reads blend by sharpened barycentric
  weights, the brighter read winning by `contrast`. The same stone, `1 / big` times larger, is mixed in by a slowly
  varying share (`bigMix`), and the result takes the land's tone.
- **Strata**: each bed fades in and out along the face on its own noise, so the beds stop reading as ruled lines.
  The rib relief follows the bed's strength.
- **Ground and stone** (`landTone`): brightness at 25.6 m and 102.4 m, and a warm-to-cool shift, from ecoNoise on
  world tiles.

Cost: about 4 reads per stone plane and layer for the colour, and 12 for the relief on the main plane. All of it is
skipped where a fragment has no stone.
