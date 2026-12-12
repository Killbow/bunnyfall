---
slug: grand-cities-streets
title: "Grand Cities: Townhouses and Street Pieces"
domain: world
kind: subcard
parent: grand-cities-tower-kit
files:
  - src/world/city/cityStreetBuild.js
  - src/world/city/streetLines.js
  - src/world/city/infill.js
  - src/world/city/infillBuild.js
  - src/world/city/townhouse.js
  - src/world/city/propPlan.js
  - src/world/city/props/index.js
  - src/world/city/props/propKit.js
  - src/world/city/props/doorstep.js
  - src/world/city/props/market.js
  - src/world/city/propArt.js
  - src/world/city/buildingProbe.js
  - src/world/city/chimneySmoke.js
  - src/render/riteSmoke.js
  - src/world/pixelBuild.js
  - src/world/staticPictures.js
  - src/render/shadowPass.js
  - src/scenes/frame/sceneFrame.js
  - src/scenes/shared.js
  - src/mods/features.js
  - tools/cityPlan.mjs
  - tools/streetsProbe.mjs
  - tools/townhouse.test.mjs
  - tools/staticPictures.test.mjs
  - tools/wallSetScan.mjs
  - tools/townhouseSheet.mjs
routes: []
tables: []
related:
  - grand-cities-bridges
  - grand-cities-yards
  - grand-cities-paving
  - grand-cities-kerbs
  - grand-cities-terraces
  - grand-cities-ground-towers
  - grand-cities-biomes
invariants:
  - "planInfill and planCityProps are pure: the same houses and pieces on every client, from the town's data alone."
  - "Every classic door keeps a 3-cell lane to a road; flats, quest markers, flights, yards and boards stay free."
  - "Townhouses have no interiors: their doors are shut for good."
  - "Only a townhouse's bays wear the window record (3), in a rhythm; gables, stacks and party walls wear record 1."
  - "The cells a townhouse or a ground piece takes are cut from the town walkers' grid."
  - "No face that casts a shadow stands within 0.55 m of a lamp's flame (tools/staticPictures.test.mjs)."
traps:
  - "A mesh made in code has no model to upload its pictures: the pixel build uploads every static's painted pictures (uploadStaticPictures) before the merge, or they draw nothing."
  - "Streets are nav weight 15 (ground tiles 46, 47, 55) in every climate; weight 7 is plain town ground."
  - "A classic wall picture's record 1 is plain: window bays use record 3, except the sets in WINDOWLESS_WALLS (wallSetScan.mjs)."
  - "Townhouse walls and roofs pass addStatic own = false (the climate's set); prop art passes own = true."
  - "A smoke pillar that names no footR, color, alpha or glow is the rite pillar: keep those defaults when changing riteSmoke.js."
  - "A lamp's whole head counts as its light: glass, rune, and lampIron (propEmitter) cast no shadow. StaticBatchBuilder filters them from town shadowCells (shadowCellsNoEmit), and renderer._syncShadowFlags resolves emitters before shadow recording."
  - "planInfill and planCityProps check classicBoxes (3D classic model XZ boxes from pixelBuild) so townhouses and market halls clear overhangs and non-automap models."
dfu: []
tags:
  - grand-cities
  - streets
---

# Grand Cities: Townhouses and Street Pieces

`raiseCityStreets` (cityStreetBuild.js) runs in `pixelBuild.js` after the towers and the raised ground, outside
Cromwark's waste, behind the online-forced `city-infill` and `city-props` switches. It cuts its own walkers' grid the
way the game does (yards, tower feet, terraces, Lefay's monument).

Streets become lines (streetLines.js): runs of cells along a road's edge, each facing one of eight ways. `planInfill`
sets townhouses along the frontage (towns none, cities half, capitals nine in ten), 2–5 bays, 2–4 storeys, gable or
eave to the street, gardens between. The kit (`townhouse.js`) borrows the nearest classic house's wall and roof
pictures (walls from the nearest, the roof seeded among the four nearest). Roofs vary by `roofLook`: dormers, one or
two stacks with clay pots, a clay or oak ridge, bargeboards, a finial or a weather vane. A seeded share of houses has a
fire in: their pots' `flues` go to `chimneySmoke.js`, a world addon drawing the nearest 16 as pale wisps on the rite's
smoke pass, with the classic roofs' stacks (`roofFlues`, grand-cities-roofs). `planCityProps` stands lanterns along the kerbs (a share of them rune lanterns, lit blue through
`runeLightsInto`), tubs, benches, crates and carts by shop fronts, signs, awnings and lamps on doors, and stalls in
squares.

Review offline: `node tools/cityPlan.mjs <region> <town> --infill --props`; the kit's sheet `node tools/townhouseSheet.mjs`. In game: `node tools/streetsProbe.mjs`
(`TOD=22:00` for the lanterns).
