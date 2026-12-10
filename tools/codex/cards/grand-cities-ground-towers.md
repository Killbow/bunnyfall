---
slug: grand-cities-ground-towers
title: "Grand Cities: Towers on the Walls and Squares"
domain: world
kind: subcard
parent: grand-cities-tower-kit
files:
  - src/world/city/groundTowers.js
  - src/world/city/wallWalk.js
  - src/world/city/cityTowerBuild.js
  - src/world/city/towerKit.js
  - src/world/pixelBuild.js
  - tools/groundTowers.test.mjs
  - tools/cityPlan.mjs
routes: []
tables: []
related:
  - grand-cities-tower-law
  - grand-cities-tower-kit
invariants:
  - "groundTowers is pure, from the town's blocks alone, in the town's frame: the same plan in any block order."
  - "Gate and wall towers stand outside the walkway (WALL_SHAPE.run.walk), so the wall top stays a path."
  - "No ground tower stands within its clearances of a ground model, a low flat (quest and arrival markers too), a yard, a port or another tower."
  - "carveTowerFeet closes the people's grid under every tower foot, after carveYards."
traps:
  - "A gate whose side is hemmed in (a hall built against the wall) keeps one tower: a lone tower beats one in a house."
  - "Banners (42520) hang on a gate's outer face: obstacles are models whose box starts below modelY, not only on the ground."
  - "Flats above groundY (a gate room's props, wall-walk torches) do not block: counting them left gates bare."
  - "The clock tower reads the people's grid with enhancedWater on, whatever this client's water switch says."
  - "A covered walk sits on a run's open stretch (x -12.8 to 6.4 in model 445); a mirrored run walks it the other way."
  - "No clock tower in the desert: it clashed, and the widest square there is a palace's forecourt (Sentinel, Bubissidata)."
  - "The run's parapet is one sloped face: the hoarding and the desert's poles stand on parapetAt(z), or they hang in the air."
dfu: []
tags:
  - grand-cities
  - towers
---

# Grand Cities: Ground Towers

`groundTowers` (groundTowers.js) plans the towers that stand on a town's ground and walls rather than in a building.
Each corner tower (model 444) gets a crown on its merlons: a slate spire, or in the desert a dome of the wall's own stone. Each gate (446/447)
gets a round tower either side of its passage, outside the wall. Long runs (445) get a tower every few piers in cities,
clear of gates and corners. Northern cities also get a clock tower on the widest paved square (a distance transform over the
people's grid). A blocked tower slides along the wall, away from the passage, up to `GROUND_LAW.slide` metres, else
goes without.

`planCityTowers` adds them to the buildings' towers, shifted by the town's origin. They wear their wall piece's stone.
`pixelBuild.js` passes the yards and ports as `avoidCells` and carves the grid with the returned `ground`.

Covered wall walks (wallWalk.js): from towns up, each long run gets a timber hoarding rising off its outer parapet and
a lean-to roof over the walk (walkRoof, slate or turf by climate), high side out, on posts along the walk's inner side;
in the desert a striped canvas shade on poles instead. `RUN_445` holds the run's measures, checked against ARENA2.
