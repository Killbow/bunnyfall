---
slug: wild-forests-deadfall
title: "Wild Forests: Fallen Trees (Deadfall Kit)"
domain: world
kind: subcard
parent: wild-forests-law
files:
  - src/world/forest/deadfallMesh.js
  - src/world/forest/deadfallPlace.js
  - src/render/deadfallArt.js
  - src/world/forest/forestLaw.js
  - src/world/pixelBuild.js
  - src/scenes/world.js
routes: []
tables: []
related:
  - wild-forests-law
  - wild-lands-rock-paint
invariants:
  - "`buildDeadfall` is pure and seeded: the same Fall gives the same mesh on every client."
  - "A piece's solid never reaches past its drawn box (solids are clamped into it)."
  - "A fallen tree whose line meets a road, verge, gate, place rect, rock footprint, or the pixel's edge is dropped, never moved."
traps:
  - "DEADFALL_ARCHIVE 9303 is uploaded only when wild forests are on (world.js); a static batch built before the upload has no texture."
  - "The generator's yaw is in tile space (x east, y north), which is pixel-local x and z: no flip."
dfu: []
tags:
  - wild-forests
  - deadfall
  - generated-mesh
---

# Wild Forests: Fallen Trees

The generator's `deadfall()` returns Falls `{ kind, x, z, yaw, len, r, seed }`: fallen giants by a third of the giants and
in fallen-giant glades, and trunks on 0.4% of tiles in a stand over 0.6. Each lies roughly down the slope.

`deadfallMesh.js` builds a trunk along +x (rings every 1.2 m, taper to 0.55, a bend, lumpy bark, a broken end of
grain) and, for a giant, a ragged root plate at x 0 (radius 1.4 + 1.6r, at least 2 m tall), with a coarse solid of
boxes. Textures (`deadfallArt.js`): bark with moss, end grain, earth and roots, 128 px, generated.

`placeDeadfall` pitches each piece from the ground under its ends, sinks it a quarter of its radius, and drops any
that cross a keep-out (`clear(x, z, reach)` folds verges, roads and gates). pixelBuild places them after the nature
loop: `addStatic`, `late.add` (collision), `unionBox`. About 20 trunks and 2 giants per deep-wood pixel.
Probe: spots `woods-fallen`, `woods-trunk` (aim `deadfall`), `window.__fallen()`.
