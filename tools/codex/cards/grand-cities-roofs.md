---
slug: grand-cities-roofs
title: "Grand Cities: Roofs"
domain: world
kind: subcard
parent: grand-cities-tower-kit
files:
  - src/world/city/roofLaw.js
  - src/world/city/roofDress.js
  - src/world/city/cityArt.js
  - src/world/city/chimneySmoke.js
  - src/world/staticPictures.js
  - src/world/pixelBuild.js
  - src/world/city/infillBuild.js
  - src/world/city/cityStreetBuild.js
  - src/ui/settingsMap.js
  - src/homes/homesWorld.js
  - src/scenes/shared.js
  - src/mods/features.js
  - tools/roofLaw.test.mjs
  - tools/roofDress.test.mjs
  - tools/roofDressAudit.mjs
  - tools/cityCompare.mjs
routes: []
tables: []
related:
  - grand-cities-tower-law
  - grand-cities-storeys
  - grand-cities-biomes
invariants:
  - "roofOf and dressRoof are pure: the same roof material, caps and stacks on every client."
  - "Only faces in texture family 69 or 70 at a climate base change (isClassicRoof); walls, windows and doors keep theirs."
  - "A roof the home's owner chose in its look wins over the town's material, and no dressing is laid over it."
  - "A cap's feet and a stack's foot sink below the slopes they stand on; tools/roofDressAudit.mjs must report 0 fails."
traps:
  - "Statics carry the roof as their fifth element: uploadStaticPictures and the reskin pass it to keyFor, or roofs lose their material."
  - "A flared gable narrows under the ridge's end: caps are drawn in until the roof runs under both feet."
  - "The desert's plaster has no snow twin: record 21 serves both seasons."
  - "addCityTextures and addPropTextures must run before homeRemapWithRoof calls getTexture(99189), and vendorTextureStandIn.recordCount reads vendorRecordCount live so early lookups never freeze recordCount at 0."
dfu: []
tags:
  - grand-cities
  - roofs
---

# Grand Cities: Roofs

Part 3, behind two online-forced switches. `city-roofs` (Town roofs): `townRoofs` gives each classic building a
material from its town's rank and climate (`ROOF_LAW.sets`): hamlets keep Daggerfall's thatch, towns go to shingle and
tile, cities to slate; mountains dark slate, swamps grey tile, the desert flat plaster. A block's street pick holds for
65 percent of its buildings; temples, palaces and guild halls take the style's best from rank 2. The pictures
(`cityArt.js` records 16 to 26, each with a snow twin) fit the classic roof UVs. `withRoof` lays them through the
building's own key resolver in the batch; homes drawn alone use `homeRemapWithRoof`. A townhouse or covered bridge
takes the material of the building its roof picture is borrowed from (`roofOf` by key in raiseCityStreets).

`city-roof-dressing` (Roof dressing): `roofRidges` finds level ridges on the model, where two roof faces sloping
opposite ways top out on one line. `dressRoof` caps each ridge in the roof's own picture and stands one or two stacks
in the building's wall picture with clay pots on the main ridge (not temples, not the desert). Pots of houses with a
fire in go to `roofFlues` for the smoke.

Check: `node --test tools/roofLaw.test.mjs`, `node tools/roofDressAudit.mjs` (`--all` for every town), and `MODE=find ONLY=9` in cityCompare
for views from the roofs. Both switches sit under Settings, World, Grand cities.
