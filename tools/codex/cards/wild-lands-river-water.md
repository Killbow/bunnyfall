---
slug: wild-lands-river-water
title: "Wild Lands River Water: Rivers, Lakes and Falls to Wade, Swim and Sail"
domain: world
kind: overview
parent: wild-lands-rivers-bake
files:
  - src/world/riverMesh.js
  - src/render/riverWater.js
  - src/render/waterSurface.js
  - src/world/waterfallMesh.js
  - src/render/waterfallFx.js
  - src/audio/waterfallAudio.js
  - src/world/waterTop.js
  - src/world/riverSwim.js
  - src/systems/naval/riverBoats.js
  - src/world/riverMap.js
  - src/render/farRivers.js
  - src/render/farRing.js
routes: []
tables: []
related:
  - wild-lands-rivers-bake
  - wild-lands-crossings
  - deep-waters-overview
invariants:
  - "A river mesh row is computed from the points of its own reach only, so two pixels draw their shared row from the same numbers."
  - "A boat floats only where the water is 0.3 m deeper than her draft, and never within 12 m upstream of the lip of a fall: past a fall she is packed and carried."
  - "Streams never reach the far ring or the world map; the held map shows them at its close zoom only."
traps:
  - "River water is the sea shader in river mode (`uOpen` 2): fog, reflections, wakes and lighting lanes come with it; do not fork the program."
  - "The far ring draws without depth in cell order, so `farRivers.js` files its triangles by ring cell and the ring draws them right after the land of that cell."
  - "The maps take the network's pixels (`riverPathMasks`) in place of the Hazelnut pixels; terrain generation keeps the Hazelnut arrays."
dfu: []
tags:
  - wild-lands
  - rivers
  - water
  - naval
---

# Wild Lands River Water

Each built pixel gets a ribbon mesh per reach (`riverMesh.js`; 5 to 11 columns across, skirts under the banks) and a
fan per lake, drawn by `render/riverWater.js` after the sea sheets. Falls are curtains from lip to pool
(`waterfallMesh.js`) with mist and a roar (`waterfallFx.js`, `waterfallAudio.js`).

`waterTop.js` answers the water at a point; `riverSwim.js` wades in water up to 1.1 units (at 0.7 of the pace) and
swims deeper, carried at 0.6 of the current. The hulls of Come Sail Away ride rivers and lakes (`riverBoats.js`), drift
with the current (capped at 1.2) and stop at falls.

Past the streamed land, the far ring carries rivers and great rivers as ribbons, lakes as fans and falls of 20 m or more
(`farRivers.js`). The held map, the travel map and the world map draw the lines of the network itself (`riverMap.js`).
Switch: Rivers and waterfalls (`rivers`, needs Landforms).
