---
slug: grand-cities-paving
title: "Grand Cities: Town Paving"
domain: world
kind: subcard
parent: grand-cities-streets
files:
  - src/world/city/pavingArt.js
  - src/world/city/townPaving.js
  - src/world/groundSets.js
  - src/scenes/exterior.js
  - src/render/snowCoverGlsl.js
  - src/render/tileEdgeGlsl.js
  - src/underwater/deepWatersHost.js
  - src/weather/snowfall.js
  - src/homes/homeYards.js
  - src/world/pixelBuild.js
  - src/scenes/shared.js
  - src/mods/features.js
  - tools/townPaving.test.mjs
  - tools/pavingSheet.mjs
  - tools/townPavingMap.mjs
  - tools/streetsProbe.mjs
routes: []
tables: []
related:
  - grand-cities-streets
  - grand-cities-kerbs
  - snow-ground-twin-winter-pairing
  - roads-painter-seam-and-paths-mask
invariants:
  - "Every ground array is GROUND_LAYERS (64) deep: Daggerfall's 56 records, then the towns' 56 to 63. TWIN_LAYERS equals it, or the snow twin is not found."
  - "Only the pixel's tilemap bytes change. The RMB records, the raw tilemap, the walkers' grid and the road verge keep 46, 47 and 55."
  - "A tile is repainted only where its byte still holds the record its block wrote."
  - "The town's rank is its streets' rank: townBuildingCount of the laid-out blocks, not the MAPS building count."
traps:
  - "exterior.js uploads the ground array under the same key as the world's sets, so it pads to 64 too."
  - "Deep waters clips a copy of the tilemap made before the paving: keepTownPaving puts the paving back on it."
  - "Snowfall's surface masks and the home yards' path test know records up to 55 only: they read a town byte through pavingSourceTile, or snow buries the streets."
  - "A square is a 4 by 4 window of paving: at 3, a main avenue three tiles wide turns to flags."
dfu: []
tags:
  - grand-cities
  - paving
  - ground
---

# Grand Cities: Town Paving

Part 5's lanes and squares, behind the online-forced `city-paving` switch (Town paving). A tilemap byte holds a
record of 6 bits, so a ground array has room for 64 layers. `withTownPavingSteps` (`pavingArt.js`) adds the towns'
seven pictures after Daggerfall's 56, made from the set's own tiles: setts and flags in its paving's colours, as
bright as record 46; packed earth from its dirt; and the edges 47 and 55 again, their dirt or grass kept and the new
paving behind a row of kerb stones. A city's edge is drawn straight, corner to corner, where its kerb runs
(`grand-cities-kerbs`). The mask is found by colour, and each ground must reach the tile's side.

After the layout, `paveTownPixel` (`townPaving.js`) reads the blocks as `setLocationTiles` does. Capitals and cities
get setts in the streets, with their courses across the street, and flags in the squares. Towns get flags in their
squares, and villages get packed earth. Review: `node tools/pavingSheet.mjs out.png [archive]` and
`node tools/townPavingMap.mjs <region> <town> out.png`. Tests: `node --test tools/townPaving.test.mjs`.
