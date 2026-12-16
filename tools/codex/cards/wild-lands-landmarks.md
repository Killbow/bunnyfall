---
slug: wild-lands-landmarks
title: "Wild Lands Landmarks: Generated Wonders Off the Road"
domain: world
kind: overview
parent: null
files:
  - src/world/landmarks/landmarkTable.js
  - src/world/landmarks/landmarkKit.js
  - src/world/landmarks/generators.js
  - src/world/landmarks/landmarkClient.js
  - src/world/landmarks/landmarkPixel.js
  - src/world/landmarks/landmarkFar.js
  - src/world/landmarks/landmarkMarks.js
  - src/world/landmarks/landmarkMoods.js
  - src/world/landmarks/landmarkRestInfo.js
  - src/world/landmarks/landmarkLore.js
  - src/render/landmarkArt.js
  - src/world/pixelBuild.js
  - src/scenes/world.js
  - tools/wildLandsShots.mjs
routes: []
tables: []
related:
  - wild-lands-landmark-siting
  - wild-lands-rock-formations
invariants:
  - "A landmark is pure and deterministic: its site (id, pixel) seeds the generator, so every client builds the same bytes."
  - "Marks are per character, kept in the discovery store (kind landmark, card discovery-store); the old `Landmarks` { id: day } record folds in on restore and is still written. There is no tally export."
traps:
  - "Materials are archive 9303 (record = MAT); the flame (6) is emissive. Stones reuse the formation archive 9302, so the switch uploads formation art even with rock paint off."
  - "Past 0.9 x WORLD_FAR the coarse twin draws through a far lens at depthRange(1, 1) after the ring: the ring writes no depth, so `hiddenByLand` walks the horizon to hide it behind hills."
  - "Built pixels carry `landmarks` (site, seat y, meta, the rest spot's fire) for the moods and the rest spot's Info target (landmarkRestInfo.js); the near copy replaces the far one once built."
dfu: []
tags:
  - wild-lands
  - landmarks
  - generated-mesh
---

# Wild Lands Landmarks

Ten unique wonders (the Sword, the Leviathan, the Giants, the Gates of the Mountain Father, the Bridge of Kings, the
Crown, the Eternal Beacon, the Black Glass Fields, the Observatory, the Graveyard of Sails), two hash-placed natural
wonders per region (arches, split peaks, monoliths, balanced rocks, sea stacks), and five named places that are only
marked. The `landmarks` row (on by default) switches them.

Each kind has a generator in `gen/` building on `Kit` (hulls, lathes, extrusions, figures, ribs, shards, ships): a near
mesh with its coarse solid and a coarse twin for distance. Builds run on a worker (`landmarkClient.js`), one per site.
In its pixel a landmark sits at the lowest ground under its footprint, collides, keeps trees and World of Daggerfall
sites off, and has a rest spot: three benches round a campfire. From afar it is visible on the horizon. Reaching one shows
its name once and marks it on the travel map, the held map and the Land View. The Beacon burns at night and in rain;
ravens circle the Crown by day.
