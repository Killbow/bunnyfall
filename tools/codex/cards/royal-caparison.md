---
slug: royal-caparison
title: "Royal Caparison: Purple and Gold Cloth on the Royal Team"
domain: rendering
kind: subcard
parent: royal-wagon
files:
  - src/world/horseCaparison.js
  - src/world/horseRig.js
  - src/world/horseModel.js
  - src/travel/horseCartPool.js
  - tools/royalCaparison.test.mjs
routes: []
tables: []
replacesBible: []
related:
  - royal-wagon
  - horse-coats-3d-courser-and-saddle
invariants:
  - "Only a royal team's hitched horses wear the caparison (pose3dTeam); the lone horse ridden away and the 2D billboards stay plain."
  - "dressedLookKey(code) = -1 - code: a dressed look never shares a cache key with a coat code."
  - "Dressed looks count in HORSE3D_LOOKS_KEPT and are freed like any look."
  - "Colors come only from ROYAL_PALETTE: purple #291C40, gold #C5A05A."
traps:
  - "No skirt mesh: the cloth is painted on the horse's own texture, so it follows the body's UVs and the mane hides most of the crinet."
dfu: []
tags:
  - horses
  - royal-wagon
  - texel-dye
---

# Royal Caparison

The Royal Caravan's horses wear royal purple caparisons with an antique gold border and small gold stars. There is no
hanging cloth mesh: `src/world/horseCaparison.js` paints the cloth into the 3D horse's texture.

- **Zones (`CAPARISON`)** are in body units, from the texel map's `body` field (each hide texel's raw `along`,
  `down`, `across`, as `texelPlanes` starts from): the blanket from the withers (`along` 0.46) to the croup (0.96),
  down to the belly line (0.45); the crinet along the neck's top; a 0.03 border; stars on a 0.08 lattice.
- **`dressHorseTexelRows`** shades purple and gold by the source texel's value, so the folds still show, and leaves
  every other texel untouched.
- **The rig (`horseRig.js`)**: `step(h, { dressed })` asks for `dressedLookKey(code)`. The tick dyes the coat,
  then dresses it, `DYE_ROWS` rows a frame, and caches the result like any look.
- **The pool (`horseCartPool.js`)**: `pose3dTeam` passes `dressed` for each hitched horse of a royal team: pulled, in
  harness, or waiting beside the parked caravan.
