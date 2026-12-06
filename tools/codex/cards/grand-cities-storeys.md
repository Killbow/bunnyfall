---
slug: grand-cities-storeys
title: "Grand Cities: Taller Houses"
domain: world
kind: subcard
parent: grand-cities-tower-kit
files:
  - src/world/city/storeys.js
  - src/world/pixelBuild.js
  - src/scenes/world.js
  - src/scenes/shared.js
  - src/mods/features.js
  - tools/storeys.test.mjs
  - tools/lib/townModel.mjs
  - tools/cityPlan.mjs
routes: []
tables: []
related:
  - grand-cities-tower-law
  - grand-cities-ground-towers
invariants:
  - "planStoreys is pure: the town's blocks, its id and the classic models give the same raised parts on every client, in any block order."
  - "The cut crosses only upright faces and stands under the lowest roof face that starts roofOverDoor over the doors, so doors, signs and the ground floor never move."
  - "A storey is a whole number of its walls' picture repeats (3.22 m for classic walls), so the band joins without a seam."
  - "Yards and foot rects are measured on the classic model, never the raised one."
traps:
  - "archAabb caches a box per model id: a raised part's box comes from localAabb, as a ruin's does."
  - "A player home draws outside the batch: a raised home gets its own GPU mesh in made.ownMeshes, freed by destroyPixel and an aborted build."
  - "A part with no model (an id no data defines) is left out, not a reason to keep the house low."
  - "A part wholly under the cut keeps its classic mesh; one wholly over it rises whole (flues)."
dfu: []
tags:
  - grand-cities
  - storeys
---

# Grand Cities: Taller Houses

`townStoreys` (storeys.js) runs in `pixelBuild.js` before the model loop, behind the online-forced `city-storeys`
switch, outside Cromwark's waste and never on the magic tavern. It loads the town's building models and, block by
block, picks houses, shops and taverns by hash: `STOREY_LAW.share` by rank, fewer toward the edge, two storeys only in
cities near the middle, no eave past `maxEave`.

`storeyCut` finds the eave and the storey height; `raiseMesh` moves everything over the cut up, splits each face the
cut crosses and draws the gap in the face's own picture. The loop takes `ruined ?? raised ?? classic`, so the batch,
collider, home frame, doors and towers all see the raised mesh.
`node tools/cityPlan.mjs <region> <town> --at=<x>,<z> --dist=32 --height=7` shows a street before and after.
