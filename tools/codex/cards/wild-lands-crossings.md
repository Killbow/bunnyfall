---
slug: wild-lands-crossings
title: "Wild Lands Crossings: Bridges and Fords Where Roads Meet Water"
domain: world
kind: overview
parent: wild-lands-rivers-bake
files:
  - src/world/bridgeKit.js
  - src/world/riverCrossings.js
  - src/render/bridgeArt.js
  - src/world/pixelBuild.js
  - tools/bridgeKit.test.mjs
routes: []
tables: []
related:
  - wild-lands-rivers-bake
  - wild-lands-river-water
  - wild-lands-way-through
invariants:
  - "A deck joins both banks at the record's deck height; a lower bank gets a ramp of 12 degrees, and no walkable face is steeper than 15 degrees."
  - "High bridges and footbridges over a great river leave 14 m (`MAST_CLEAR_M`) over the water in their central channel."
  - "Carts take only stone, timber and high bridges and fords; footbridges are for walkers and riders."
traps:
  - "Arch curves are drawn but left out of the colliders; the deck, piers, ramps and parapets are walked."
  - "Bridge pictures live in archive 9310 (`BRIDGE_ARCHIVE`), uploaded at world boot only when rivers are on."
dfu: []
tags:
  - wild-lands
  - rivers
  - bridges
  - generated-mesh
---

# Wild Lands Crossings

The river bake writes a Crossing record wherever a road or track meets water, and wherever a river runs 2.5 km
without one: `{gx, gy, dirX, dirY, kind, span, deck}`. Kinds: `bridge-stone` (arches of up to 12 m), `bridge-timber`
(a trestle with bents every 6 m or less), `bridge-high` and `footbridge` (a central channel springing 14 m over the
water, side arches) and `ford` (stepping stones every 0.85 m).

`bridgeKit.js` `buildBridge(kind, span_m, width_m, seed, {water, banks})` returns the mesh, its colliders and the
channel. `riverCrossings.js` builds each record standing in a pixel, turns it along its road, sets the deck at its
height and reads each bank half a metre past the span. `pixelBuild.js` places them after the land rocks.
`bridgeArt.js` paints ashlar, paving, plank, beam and stone.
