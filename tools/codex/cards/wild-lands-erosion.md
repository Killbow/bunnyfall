---
slug: wild-lands-erosion
title: "Wild Lands Erosion: the Bay Carved by Rivers, Baked into Tiles"
domain: world
kind: overview
parent: null
files:
  - src/world/erosionField.js
  - src/world/landforms.js
  - src/world/terrainGenClient.js
  - src/world/terrainGenWorker.js
  - src/render/farRing.js
  - src/scenes/frame/sceneFrame.js
  - tools/bakeErosion.mjs
  - tools/erosionField.test.mjs
routes: []
tables: []
related:
  - wild-lands-rock-paint
  - wild-lands-rock-formations
invariants:
  - "The field is bytes, not maths: every client reads the same tiles (public/erosion), so the ground stays one law (GROUND_LAW 2)."
  - "The change joins the hills inside the shaper's landAt, before roads ease them and towns pull: towns, roads and doors keep their ground."
  - "A tile repeats its neighbours' edge samples, so a point on a tile seam reads the same number from both sides."
traps:
  - "Off until setErosionSource: node tools, tests and the bake itself see the uncarved shaper. ?erode=off turns it off in a page."
  - "The bake samples the shaper without towns or roads, after the boot's coastal dilation and location smoothing, as the world does."
  - "Rebaking changes the ground: move GROUND_LAW and RELAY_VERSION."
dfu: []
tags:
  - wild-lands
  - landforms
  - erosion
  - far-ring
---

# Wild Lands Erosion

`tools/bakeErosion.mjs` carves the whole bay once. Each tile of 16 x 16 map pixels is the core of a window 8 pixels
wider; in it the shaped ground is sampled at 25.6 m, grown while rivers cut it (stream power, Braun and Willett), its
relief rescaled and capped under the walk limit. The change is scaled by climate (`EROSION_STRENGTH`: mountains full,
swamp none), blended across windows and stored at `EROSION_R` cells per pixel, deflated, in `public/erosion/<tu>_<tv>.bin`.

`erosionField.js` reads tiles synchronously on first use (page and terrain worker, set up by `TerrainGenClient`) and
`landforms.js` adds the change to the hills. The bake also writes `horizon.bin`, the finished land at 205 m, which the
far ring loads in the background and draws instead of the classic lumps (`horizonAt`), rebuilding when it arrives.
