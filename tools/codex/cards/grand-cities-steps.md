---
slug: grand-cities-steps
title: "Grand Cities: Outside Stairs"
domain: world
kind: subcard
parent: grand-cities-streets
files:
  - src/world/city/outerStairs.js
  - src/world/city/cityStreetBuild.js
  - src/world/pixelBuild.js
  - src/scenes/shared.js
  - src/mods/features.js
  - tools/outerStairs.test.mjs
  - tools/stairsProbe.mjs
routes: []
tables: []
related:
  - grand-cities-streets
  - grand-cities-terraces
invariants:
  - "planStairs is pure: the same stairs on every client, from the home frames, the ground and the walkers' grid."
  - "A stair never takes a standing door's lane, a flat or a kept place, and every riser stays within STAIR_LAW.rise."
  - "The way past a flight and its foot are read from the models' faces, not the automap."
traps:
  - "Footprint rects take in the open ground before an upper door: test the real faces with framesBlock, or every stair is refused."
  - "The classic automap closes that same ground to walkers: a stair may stand on closed cells within NAV_CELL of the wall."
  - "Retaining walls have no case: no hill rises more than 0.25 m over paving in any of the 813 cities."
dfu: []
tags:
  - grand-cities
  - streets
---

# Grand Cities: Outside Stairs

`doorsOf` (outerStairs.js) reads every door of a town's buildings from the home frames. A door hangs when its sill
stands 1.2 m or more over the ground with no model face within 0.15 m under a point 0.7 m out (a ledge or a walk).
In the classic cities sills sit either under 0.12 m or over 1.2 m, never between.

`planStairs` tries each hung door's preferred side by hash, then the other: a landing before the door and a flight down
along the wall, 1.25 m wide, on level ground, clear of buildings (a vertical ray against the faces up to head height),
with open ground beside it and at its foot. `stairMesh` builds it in city stone. `raiseCityStreets` dresses it in the
building's wall picture, collides it and closes its cells to walkers.

Switch: Outside stairs (`city-steps`, `?steps=off` offline). Check: `node --test tools/outerStairs.test.mjs`; in game
`node tools/stairsProbe.mjs` walks up one.
