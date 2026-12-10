---
slug: wild-lands-land-relief
title: "Wild Lands Land Relief: Stone and Ground Grain in the Light"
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
  - wild-lands-rock-formations
invariants:
  - "Light only: the relief bends the lighting normal and never the ground, the colliders or the shadow bias (the sun map keeps the true slope)."
  - "No textures of its own: the painted color is the height (dark is low), its slope is read one texel along, or one pixel footprint where that is wider, so far land reads its own mip and does not glitter."
traps:
  - "The snowfall splice replaces the span from the tile decode to `vec3 n = normalize(vNormal);`: that line stays exactly as it is, and landRelief comes after it. Deep snow draws without rock paint or relief."
  - "A ground tile's neighbor is read on the side that stays inside the tile: past the edge the texture wraps to its far side."
  - "`?relief=off` switches it off alone, for comparing."
dfu: []
tags:
  - wild-lands
  - rock-paint
  - relief
---

# Wild Lands Land Relief

With rock paint on, the terrain programs give the ground a surface relief for the light. `groundRelief` (right after the
tile decode) reads the tile's brightness at the next texel along both tile axes and turns the difference into a slope
in world x and z. `rockPaint` does the same on the stone's own main triplanar plane, and adds the strata beds as rounded
ribs on real faces. `landRelief` blends the two by how much of the fragment is stone, fades the result by the ground
one screen pixel covers (`ROCK_PAINT.relief.sharp` to `soft`: full to about 180 m, none past about 600 m at 720 lines),
and bends the normal. Heights are meters per unit of brightness: stone 0.22, scree 0.12, ground 0.035, bed ribs 0.12.
