---
slug: wild-lands-rivers-bake
title: "Wild Lands River Bake: rivers.bin, Its Reaches, Falls, Lakes and Crossings"
domain: world
kind: overview
parent: wild-lands-erosion
files:
  - tools/bakeRivers.mjs
  - tools/riverTrace.mjs
  - tools/riverSeeds.mjs
  - tools/bakeGrid.mjs
  - tools/bakeErosion.mjs
  - src/world/riverField.js
  - tools/riverBake.test.mjs
  - tools/riverTrace.test.mjs
routes: []
tables: []
related:
  - wild-lands-erosion
  - wild-lands-river-water
  - wild-lands-crossings
invariants:
  - "rivers.bin is part of GROUND_LAW: every client carves the same channels (`riverCarve`), so a rebake bumps GROUND_LAW and RELAY_VERSION."
  - "Water never rises downstream and sits under both banks; a drop of more than 8 m at once is a fall, smaller steps spread upstream as rapids."
  - "A river crossed by no road runs at most 2.5 km without a crossing; great rivers get high arches, never fords."
traps:
  - "Both bakes sample past the map's edge through `mapCell` (tools/bakeGrid.mjs), which clamps to the nearest edge pixel: reading 0 there raised 300 m mesas around the northern towns."
  - "A lake needs water on at least 16 of its sides (`lakesOf`), or a bowl open on one side floods as a tilted lake."
  - "The bake reuses the windows in its `--temp` folder: delete the ones a change touches before rebaking."
dfu: []
tags:
  - wild-lands
  - rivers
  - bake
  - ground-law
---

# Wild Lands River Bake

`ARENA2_PATH=... node tools/bakeRivers.mjs` reads the erosion tiles and writes `public/rivers/rivers.bin`, then cuts
the rivers into `public/erosion/horizon.bin`. Drainage over a grid of 8 cells per map pixel makes streams, rivers and
great rivers (classes 0, 1, 2; depths 0.6, 2 and 4 units). Hazelnut's own courses (`tools/riverSeeds.mjs`) stay at
least what Hazelnut drew, and water inside a town's keep-out is dropped.

Each reach is resampled every 2 samples onto the lowest finished ground across its flow, then its water is settled
from upstream down. Falls, lakes in pooled bowls and crossings (stone, timber and high bridges, footbridges, fords)
complete the file. `src/world/riverField.js` decodes it (`decodeRivers`), indexes it with one tile per map pixel and provides
`riverAt`, `riverCarve`, `fallsAt` and `riversNearPixel`.

The water settles on ground whose cliffs sit back from the river courses (`setCliffCorridors`). Drainage fills every
hollow by default (`--max-breach 0`), keeping deep mountain valleys; `--max-breach N` gives a hollow filled deeper
than N units a sink (`boundedDrainage`). Steep drops in a row merge into one fall, mouths ease only within
`MOUTH_MAX_DROP` (20 m) of the sea, deep-gorge track fords become timber bridges, and crossings within 12 samples are
merged. Step 1 keeps pre-cliff `b*.f32` tiles, so step 5 rewrites `horizon.bin` the same on every run. The full bake
file is 30.26 MB: 11,354 streams, 4,259 rivers, 1,024 great rivers, 8,327 falls, 4,457 lakes and 11,696 crossings.
