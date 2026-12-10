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
  - "The field is bytes, not math: every client reads the same tiles (public/erosion), so every client has the same ground (GROUND_LAW 3)."
  - "The change is added to the hills inside the shaper's landAt, before roads ease them and towns pull the ground toward their own level: towns, roads, and doors keep their ground unchanged."
  - "A tile repeats its neighbors' edge samples, so a point on a tile seam reads the same number from both sides."
traps:
  - "Off until setErosionSource: node tools, tests, and the bake itself see the uncarved shaper. ?erode=off turns it off in an offline page only (online, everyone uses GROUND_LAW's land)."
  - "A failed tile fetch is never cached as no change (the page and the worker would build different land): it reads no change for a moment and is retried after RETRY_MS."
  - "The bake samples the shaper without towns or roads, after the boot's coastal dilation and location smoothing, as the world does."
  - "Rebaking changes the ground: increment GROUND_LAW and RELAY_VERSION."
  - "Past the map's edge the bake reads the nearest edge pixel (`mapCell`, tools/bakeGrid.mjs), never 0: a 0 there raised 300 m mesas around the northern towns."
  - "The bake samples the ground without cliffs (cliffForms.js adds them at runtime) and lowers Hazelnut's rivers before the run, so the valleys follow the river file."
dfu: []
tags:
  - wild-lands
  - landforms
  - erosion
  - far-ring
---

# Wild Lands Erosion

`tools/bakeErosion.mjs` carves the whole bay once. Each tile of 16 x 16 map pixels is the core of a window 8 pixels
wider; in it the shaped ground is sampled at 25.6 m, grown while rivers cut it (stream power, Braun and Willett), and its
relief is rescaled and capped under the walk limit. The change is scaled by climate (`EROSION_STRENGTH`: mountains full,
swamp none), blended across windows and stored at `EROSION_R` cells per pixel, deflated, in `public/erosion/<tu>_<tv>.bin`.

`erosionField.js` reads tiles synchronously on first use (page and terrain worker, set up by `TerrainGenClient`) and
`landforms.js` adds the change to the hills. The bake knows no towns, so over a site's footprint the change is the
site's mean (`siteCarve`, also in its level), easing to the local one across the site's pull, so no town sits on a raised plate. The page fetches a pixel's tiles ahead when it asks the worker for it
(`prefetchErosion`), so its own reads rarely wait. The bake also writes `horizon.bin`, the finished land at 205 m: the
far ring's first `horizonGen()` fetches it in the background, it replaces the classic lumps (`horizonAt`), and
the ring rebuilds when it arrives. A page without landforms never downloads it.

Part 2 forces the run (tools/riverSeeds.mjs): Hazelnut's rivers are lowered 3 cells (77 m) and streams 1.5 cells before
the stream-power run, so the valleys follow them, and every town's footprint plus 60 m is held unchanged
(`keepOutRects`). The river bake (wild-lands-rivers-bake) reads these tiles.
