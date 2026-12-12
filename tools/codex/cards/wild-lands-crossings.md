---
slug: wild-lands-crossings
title: "Wild Lands Crossings: Bridges and Fords Where Roads Meet Water"
domain: world
kind: overview
parent: wild-lands-rivers-bake
files:
  - src/world/crossingPlan.js
  - src/world/bridgeKit.js
  - src/world/mountainBridge.js
  - src/world/riverCrossings.js
  - src/world/terrainGen.js
  - src/render/bridgeArt.js
  - src/world/pixelBuild.js
  - src/world/staticPictures.js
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
  - "Bridge meshes are closed solids with opaque pictures, footed on the ground across their full width (`footAt`); stone, high and valley bridge decks use record 46 of the pixel's ground archive, 6.4 m a tile."
traps:
  - "Arch curves are drawn but left out of the colliders; the deck, piers, ramps and parapets are walked."
  - "Bridge pictures live in archive 9310 (`BRIDGE_ARCHIVE`), uploaded at world boot only when rivers are on; `staticPictures.js` skips fetching 9310 when already uploaded."
  - "`terrainGen.js` clears road tile paint only under the planned span and ramps (`planCrossing` in `crossingPlan.js`) while keeping `paths` set so trees do not grow through decks; `gradeBridgeApproaches` (`GROUND_LAW`) grades every valley rim and landed ramp foot (within 120 m) to the planned deck-end height from one sample under the deck end outward over 8.5 samples, and both skip `locationRect`."
dfu: []
tags:
  - wild-lands
  - rivers
  - bridges
  - generated-mesh
---

# Wild Lands Crossings

The river bake writes a Crossing record wherever a road or track meets water, and every 2.5 km along uncrossed rivers:
`{gx, gy, dirX, dirY, kind, span, deck}`. Kinds: `bridge-stone` (13.6 m wide, arches up to 12 m), `bridge-timber`
(6.4 m trestle, bents every 6 m), `bridge-high` (13.6 m), `footbridge` (2.4 m, central 14 m mast channel) and `ford`
(stepping stones every 0.85 m).

Over deep valleys (water over 15 m under the deck, or 22 m for high bridges and footbridges) with rims within a
9-degree grade (`findValleySpan`), `mountainBridge.js` `buildMountainBridge` builds a rim-to-rim stone arch. When a
ramp would end in air with no far rim at deck height, `findChordSpan` lays a straight deck up to 12 degrees between
walkable ground (kept when one end sits within 30 m of the deck). Other crossings use `bridgeKit.js` `buildBridge`;
`traceRamp` ends a 12-degree ramp on terrain, up to 120 m out. Stone, high and valley decks use record 46 of the pixel
ground archive.

`crossingPlan.js` (`planCrossing`, `planGroundAt`) plans every crossing on the land generator's own height
(`sampleKernel`, before town blend, road smoothing, and approach grading) using IEEE-754 rounded operations and exact
slope literals, so `terrainGen.js` in the surrounding 3 x 3 pixels and `riverCrossings.js` get the same plan.
`riverCrossings.js` reads past pixel edges through `sampleKernel` to place crossing records; `pixelBuild.js` runs it
after land rocks, with piers and feet on final ground and deck ends at their planned height. `bridgeArt.js` paints
ashlar, paving, plank, beam, and stone.
