---
slug: snow-ground-twin-winter-pairing
title: "Snow Ground Twin: Winter Tiles From the Summer Pack"
domain: rendering
kind: subcard
parent: biome-precipitation-overview
files:
  - src/world/groundSets.js
  - src/mods/dfmodTextures.js
  - src/weather/snowCoverHost.js
  - tools/groundSets.test.mjs
routes: []
tables: []
replacesBible: []
related:
  - biome-precipitation-snowpack-and-ground
  - snowless-climates-yards-and-house-signs-overview
  - enhanced-environments-gating-and-upload-law
invariants:
  - "On the snow lane, the twin's winter half comes from the pack whose array supplies the summer ground textures when that pack carries the winter archive's array at the archive's depth (`twinWinterArray`); otherwise DFU's lookup (`groundSource`) is used."
  - "DFU's lookup is used for a loose winter record 0, for the Snowless add-on in either load order, for a winter array of another depth, and for a summer half that is not a pack array when it is looked up or that fails to load."
  - "The paired winter set is cached as `<archive>~<pack key>`, apart from the classic lane's winter set (`groundSetFor`)."
traps:
  - "The winter half starts loading at the same time as the summer half, so `makeSet` decides the pairing from `groundSource` at the summer lookup and rebuilds the winter half unpaired when the summer set comes back without the pack."
dfu:
  - Assets/Scripts/Utility/AssetInjection/TextureReplacement.cs
tags:
  - snow-ground
  - twin-array
  - dfmod
  - texture-mods
---

# Snow Ground Twin: Winter Tiles From the Summer Pack

DFU swaps the whole ground to the winter set, and its lookup takes each archive from the mod loaded last. The snow lane instead keeps the summer set and draws the winter tile of the same record where snow lies, from one twin array (`twinLayers` in `src/weather/snowCoverHost.js`). With the default mods, Vanilla Enhanced supplies the summer ground textures at 256 texels and Snowfall, loaded after it, wins the winter archives with 64-texel records. Under DFU's lookup a street then showed two different texture resolutions at every snow edge.

`createGroundSets` in `src/world/groundSets.js` passes the summer archive as `pairedWith` for the twin's winter half. `dfmodGroundLayers` then builds that half from the summer pack's winter array where `twinWinterArray` finds one, so both halves share one texture resolution. Under the snow lane, snowy ground shows Vanilla Enhanced winter tiles in place of Snowfall tiles.

The classic lane (snow lane off) and every other caller (`exterior.js`, `placePicture.js`) keep DFU's lookup, so the whole-ground winter still follows the load order. The Snowless check (`winterGroundSnowless`) and the snow surface of Snowfall on grass are unchanged.

`tools/groundSets.test.mjs` covers each case with synthetic packs of two sizes.
