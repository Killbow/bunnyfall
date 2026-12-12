---
slug: grand-cities-terraces
title: "Grand Cities: Raised Ground"
domain: world
kind: subcard
parent: grand-cities-tower-kit
files:
  - src/world/city/terraces.js
  - src/world/city/terraceKit.js
  - src/world/city/terraceBuild.js
  - src/world/pixelBuild.js
  - src/world/terrainHeightWorld.js
  - src/world/terrainSurfaceWorld.js
  - src/scenes/frame/sceneFrame.js
  - src/scenes/frame/airFrame.js
  - src/world/outsideViewWorld.js
  - src/world/city/cityTowerBuild.js
  - src/render/renderer.js
  - src/scenes/shared.js
  - src/mods/features.js
  - tools/terraces.test.mjs
  - tools/terracesProbe.mjs
  - tools/cityPlan.mjs
routes: []
tables: []
related:
  - grand-cities-storeys
  - grand-cities-ground-towers
invariants:
  - "planTerraces is pure: the same levels, flights and model levels in any block order, on every client."
  - "A model's parts share one level (plan.models, by modelId); the game lifts a model by it, never by the ground under its middle."
  - "Blocks of the town wall, its fields and empty ground, one tile round them, the town's own border, and water that shows stay at level 0."
  - "No pond stands sealed in a pit (sealedWater): planTerraces plans again with a low rim round it, then a held rim, then holds the rim's buildings too."
  - "A flight's foot and head land on open ground of no other flight, on the level it starts or ends on."
  - "Every open street tile and door step the flat town reached through open nav cells is still reached: flat, by a ramp or stairs, or stepping off a flight's foot."
  - "No step a walker crosses between places is more than one level; a flight climbs exactly one."
traps:
  - "A cut-off pocket moves, never the main terrace: lowering the high side of every cut collapsed whole towns."
  - "Every pass that lowers tiles moves whole units (setUnit, members), or a building splits across levels."
  - "Holding every pond's rim low sank Castle Daggerfall into its moat: only small units ringed solely by water stay at level 0, and sealed ponds get a low rim."
  - "heightAt, surfaceAt, grass, and snowfall (worldWeather) all read the lift through terraceLiftLocal; onTerraceStep suppresses classic RMB nature flats on flights and within 1 m of retaining walls."
  - "Contiguous parapet cells merge along each edge line in terraceKit.js; plinth lookups use a tile grid map."
  - "The tops are a terrain surface that owns its index buffer (createTerrainSurface own), freed with ownMeshes."
dfu: []
tags:
  - grand-cities
  - terraces
---

# Grand Cities: Raised Ground

`townTerraces` (terraceBuild.js) runs in `pixelBuild.js` before the model loop, behind the online-forced
`city-terraces` switch, outside Cromwark's waste. It loads every model, holds yards, harbours and the clock tower's
square on one level, and plans (terraces.js): 6.4 m tiles, a level two storeys, towns 1, cities 2, capitals 3, the land's
lean from WOODS.WLD and the palace (else the largest temple) on top. Ramps (4 tiles a level) where streets have room,
stairs (2) where not.

`terr.liftOf` lifts models, `terr.groundAt` flats, lights and NPC spots. `raiseTerraces` batches the walls, parapets,
plinths and stairs in the town wall's stone, makes walls and tops solid, and returns the tops drawn with the pixel's
tilemap. `carveTerraces` cuts the walkers' grid on the high side of each edge.
Review: `node tools/cityPlan.mjs <region> <town>`; in game: `node tools/terracesProbe.mjs`.
