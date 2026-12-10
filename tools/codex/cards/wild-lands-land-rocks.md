---
slug: wild-lands-land-rocks
title: "Wild Lands Land Rocks: Crags, Slabs, Tors and Boulders Read from the Ground"
domain: world
kind: overview
parent: wild-lands-rock-formations
files:
  - src/world/landRocks.js
  - src/world/rockFormationMesh.js
  - src/world/pixelBuild.js
  - tools/landRocks.test.mjs
routes: []
tables: []
related:
  - wild-lands-rock-formations
  - wild-lands-cliffs
  - wild-lands-river-water
invariants:
  - "No rock's footprint touches a pass lane, a road or track, a river or lake (except its own bed), a crossing, or a town's or site's footprint."
  - "Pure and seeded: a pixel gives the same rocks on every client."
  - "A river's bed rocks keep a lane of 1.5 beams of the widest hull that floats there (`riverLaneOf`, `HULL_BEAMS`) down its middle."
traps:
  - "A land rock is seated through rockFormations.js `formationSeat` with its yaw, so the ground grid is read in the rock's own frame."
  - "Come Sail Away lists drafts, not beams: `HULL_BEAMS` [1.6, 2.4, 5, 7, 9] m are this module's own and must follow the hull list."
  - "Boulders, and basalt with no kind, skip the formation's detail pass: they are single blocks."
dfu: []
tags:
  - wild-lands
  - rocks
  - generated-mesh
---

# Wild Lands Land Rocks

`landRocksIn(px, py, groundAt, climateAt, {footprints, roadClear})` cuts a pixel into 16 x 16 cells of 8 samples (51 m)
and gives each cell one seeded point. Rocks keep `ROCK_GAP` apart, stay within `ROCK_MAX`, and are meshed at `ROCK_DETAIL`
detail. The ground around the point decides the rock: a crest in the mountains gets crags (and occasionally spires); a
wall steeper than 3 units a sample gets a slab set into it; the foot of a wall gets boulders; a knob in the woods
becomes a tor; a canyon floor in the desert gets hoodoos (stacks); the haunted woods get shards; sea stacks sit under
high coasts; and thin boulders are scattered anywhere else.

Rivers carry rocks in their beds every 4 samples, at the edges only. `placeLandRocks` builds each one through
`rockFormationMesh.js` `buildFormation({kind, ...})` (crag, spires, slab, tor, boulders, stack, shard) off the main
thread, joins the pixel's static batch and colliders, and marks its footprint for the trees.
