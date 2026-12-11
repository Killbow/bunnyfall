---
slug: grand-cities-kerbs
title: "Grand Cities: Kerbs and Gutters"
domain: world
kind: subcard
parent: grand-cities-streets
files:
  - src/world/city/kerbPlan.js
  - src/world/city/kerbBuild.js
  - src/world/city/pavingArt.js
  - src/world/city/propArt.js
  - src/world/city/cityStreetBuild.js
  - src/world/pixelBuild.js
  - src/scenes/world.js
  - tools/kerbPlan.test.mjs
  - tools/townPavingMap.mjs
  - tools/streetsProbe.mjs
routes: []
tables: []
related:
  - grand-cities-paving
  - grand-cities-streets
invariants:
  - "An edge tile's turn names its paving corner (EDGE_CORNER): t0 east-north, t1 east-south, t2 west-south, t3 west-north. In Daggerfall, Wayrest and Sentinel every edge whose neighbours tell agrees (kerbPlan.test.mjs)."
  - "A city edge picture's border is the diagonal through its corners (straightSide), the line the kerb lies on."
  - "The plan reads only the tilemap's records and turns, so every client lays the same kerbs."
  - "Kerbs have no collider: they are 0.13 m proud and walked over."
  - "Only the town paving records (56, 57, 59, 60) take kerbs. A 46, 47 or 55 left in a city is a road the road painter laid through its open tiles: no kerb runs along it or across its mouth."
traps:
  - "A run's ends are mitred against the run turning away at the same point. An outside turn is taken before an inside one, as two paving corners can touch."
  - "Stations sample groundAt once strictly inside the paving (0.12 m along n, inset along d) so a terrace discontinuity along the border never stretches profile vertices."
  - "Stations are dropped where the ground is straight, and the kerb is cut where it jumps (a terrace wall)."
  - "The wall test reads the buildings' boxes and the townhouses' footprints, so the kerbs are raised after the streets."
dfu: []
tags:
  - grand-cities
  - paving
  - kerbs
---

# Grand Cities: Kerbs and Gutters

Part 5's kerb stones and gutters, under the `city-paving` switch, in cities and capitals only. `kerbPlan`
(`kerbPlan.js`) reads the town's tiles after the paving. A paving tile is paving on all four sides. An edge tile is
paving in the corner its turn names, cut by the diagonal between the other two. A kerb runs along each paving side that meets
other ground and along each edge tile's diagonal. Where a building stands within 0.8 m across it, a gutter alone runs
there instead. Runs are joined along a line and mitred where they turn, so a corner closes at every offset.

`raiseKerbs` (`kerbBuild.js`) lays a profile along each run: a dressed stone with a chamfered outer edge, then a
gutter of small setts on the paving side. Each vertex takes its height from `groundAt`. It makes one mesh to a block,
in the prop art pictures (`kerb`, `gutter`), into the static batch.

Review: `node tools/townPavingMap.mjs <region> <town> out.png` draws them. Tests: `node --test tools/kerbPlan.test.mjs`.
