---
slug: grand-cities-bridges
title: "Grand Cities: Covered Bridges"
domain: world
kind: subcard
parent: grand-cities-streets
files:
  - src/world/city/bridgePlan.js
  - src/world/city/skybridge.js
  - src/world/city/cityStreetBuild.js
  - src/scenes/world.js
  - tools/bridgePlan.test.mjs
  - tools/townhouseSheet.mjs
  - tools/cityPlan.mjs
  - tools/streetsProbe.mjs
routes: []
tables: []
related:
  - grand-cities-streets
invariants:
  - "planBridges is pure: the same bridges on every client, from the placed townhouses and the walkers' grid."
  - "A bridge spans open street only: every cell under it walkable, no flat under it, and it takes no grid cells."
  - "Both houses have three storeys or more; the bridge stands on their second floor and its ridge stays under both eaves."
traps:
  - "A town's streets stand 12.2-12.3 m between facing second floors: a span cap under 13 m leaves almost no bridges."
  - "Bridges ride the Crowded streets (city-infill) switch: no switch of their own."
  - "The review sheet's software rasterizer has no mipmaps: moire on roofs there is not in the game."
dfu: []
tags:
  - grand-cities
  - streets
---

# Grand Cities: Covered Bridges

After the townhouses are placed, `raiseCityStreets` asks `planBridges` (bridgePlan.js) for pairs that face each other
across a street (within 8 degrees, second floors level within 0.3 m, 3.5-13 m apart, overlapping along the street by
the bridge's width and 0.3 m a side). Candidates are taken in a seeded order, one bridge to a house, 22 m apart, at most
2 in towns, 5 in cities and 9 in capitals.

`bridgeMesh` (skybridge.js) builds a timber-framed gallery in the stand-ins of the townhouse kit, dressed in the first house's
wall and roof: window bays along its sides (all glazed, or in the rhythm of `windowRhythm`), a gabled roof, a plank soffit and oak
braces under each end, the ends sunk 0.35 m into both walls. It collides like the houses. In the desert (`style`)
it is masonry with a plastered flat roof, and the plans take `jetty: jettyOf(style)` (no jetty there).

Check: `node --test tools/bridgePlan.test.mjs`; offline `node tools/cityPlan.mjs <region> <town> --infill --bridge=<n>`;
in game `node tools/streetsProbe.mjs` walks under one.
