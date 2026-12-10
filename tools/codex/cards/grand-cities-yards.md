---
slug: grand-cities-yards
title: "Grand Cities: Gardens and Yards"
domain: world
kind: subcard
parent: grand-cities-streets
files:
  - src/world/city/yardPlan.js
  - src/world/city/keptGround.js
  - src/world/city/props/yard.js
  - src/world/city/props/index.js
  - src/world/city/propArt.js
  - src/world/city/cityStreetBuild.js
  - src/world/city/infill.js
  - src/world/pixelBuild.js
  - src/scenes/shared.js
  - src/mods/features.js
  - tools/yardPlan.test.mjs
  - tools/cityPlan.mjs
  - tools/cityPropSheet.mjs
  - tools/streetsProbe.mjs
routes: []
tables: []
related:
  - grand-cities-streets
invariants:
  - "planYards is pure: the same lots on every client, from the walkers' grid and what already stands."
  - "A lot is open ground only: never a road, a building, a door way, a flat, a flight or a yard, and no road touches it."
  - "A lot stands within two cells of something built: no gardens out in a field."
  - "infill.js and yardPlan.js keep the same ground free through keptGround.js: change it there, for both."
traps:
  - "Yards run after the townhouses and before the street pieces, so the pieces keep off the lots."
  - "A town is limited to 3 lots a block: a one-block test town holds 3 lots whatever its rank."
  - "The washing line does not collide: its cloths hang at head height."
  - "A gate in a side two lengths long ends on a corner: the wall's piers are laid once per spot, never twice."
dfu: []
tags:
  - grand-cities
  - yards
---

# Grand Cities: Gardens and Yards

Part 5's yards, behind the online-forced `city-yards` switch (Gardens and yards). `raiseCityStreets` calls `planYards`
after the townhouses and bridges. It tries seeded spots in the town's blocks for lots of 5 by 4, 4 by 5 or 4 by 4
cells, each checked by summed-area tables (open, road, built cells) and for level ground.

Each lot is a kitchen garden (beds of greens), a work yard (a woodpile against the back, a washing line, crates or
barrels) or now and then a well with a trough. Gardens and yards are fenced in whole 2.4 m lengths of wattle, pickets
or drystone, by the rank of the town, with a gate on the side nearest a road. A drystone wall is thick, so a `wallPier`
stands on each corner and either side of its gate, over the ends of its lengths. In the desert (`style`) every lot is
walled in drystone, its fieldstone swapped for sandstone; the fence's draw is still taken, so the lots match. Lots per
town by rank: 6, 12, 18, 24, 30.

The pieces are in `props/yard.js`, painted in `propArt.js` (records 28 to 35). Review: `node tools/cityPropSheet.mjs
out.png yard`; offline `node tools/cityPlan.mjs <region> <town> --infill --yards --lot=<n>`; tests
`node --test tools/yardPlan.test.mjs`.
