---
slug: wild-lands-landmark-siting
title: "Wild Lands Landmark Siting: Where Each Wonder Stands"
domain: world
kind: subcard
parent: wild-lands-landmarks
files:
  - src/world/landmarks/landmarkSites.js
  - src/world/landmarks/landmarkWorld.js
  - src/world/landmarks/landmarkNames.js
  - src/world/erosionField.js
  - tools/landmarkSites.test.mjs
routes: []
tables: []
related:
  - wild-lands-landmarks
  - wild-lands-rock-formations
invariants:
  - "Siting is a pure function of world data (map, woods, road net, relay hash sites, horizon): same sites on every client, no relay message."
  - "A footprint lies inside one map pixel: radius <= 350 m, centre at least radius + 20 m from the pixel's edges."
traps:
  - "Sited once, when the horizon has arrived or failed and the roads exist (`horizonReady`); no horizon means no landmarks. The first pixel build waits about 350 ms."
  - "The Gates need road bits exactly N|S or E|W and frame the road with a 26 m gap; every other landmark refuses road bits in its 8-neighbourhood."
  - "The Beacon has no slope limit and needs a wet neighbour; the Bridge needs a valley (both neighbours on one axis 25 units higher) and seats its floor at the banks less its rise."
dfu: []
tags:
  - wild-lands
  - landmarks
  - siting
---

# Wild Lands Landmark Siting

`siteLandmarks` walks a spiral of rings out from each built landmark's anchor (east first) and takes the first pixel that
clears every refusal: water or Ocean climate, no horizon, a relay-spawned dungeon or mine, a location or road in the
8-neighbourhood, another site within 3 pixels, and too steep a slope. Kind rules then set the yaw and extras (the Gates
along their road, the Beacon facing the sea, the Bridge across its valley). Natural wonders are scanned by climate
first and fully tested only as candidates, two per region, named in the region's voice (`landmarkNames.js`). Named-only
places stand at their location's pixel. `landmarkWorld.js` builds the `SiteWorld` from the game's own data.
