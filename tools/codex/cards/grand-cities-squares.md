---
slug: grand-cities-squares
title: "Grand Cities: Landmarks, Bunting and the Market Hall"
domain: world
kind: subcard
parent: grand-cities-streets
files:
  - src/world/city/propPlan.js
  - src/world/city/props/square.js
  - src/world/city/props/hall.js
  - src/world/city/props/index.js
  - src/world/city/bridgePlan.js
  - src/world/city/propArt.js
  - src/world/city/cityStreetBuild.js
  - src/scenes/world.js
  - tools/bridgePlan.test.mjs
  - tools/cityPropSheet.mjs
  - tools/streetsProbe.mjs
routes: []
tables: []
related:
  - grand-cities-streets
  - grand-cities-bridges
  - grand-cities-biomes
invariants:
  - "The landmarks, the hall and the bunting are pure: the same pieces on every client."
  - "Bunting has no collider and keeps BUNTING_PLAN_LAW headroom (3.2 m) under its lowest pennant."
  - "The hall's arcade stays open: arches 2.2 m to the springing; its colliders are its own faces."
traps:
  - "Door lanes and flats often take a square's very middle: search the cells round it, nearest first, or the big pieces never fit. The game refuses many more cells than the offline plan, so check the hall in game."
  - "The hall is planned before the landmarks; the square it takes passes its landmark to the next square."
  - "Both hall lengths are landmark kind 6 in the probes; count marketHall and marketHallSmall together."
  - "PROP_FOOT keys a stall as 'stall', its looks are stall0 to stall3."
  - "PROP_FOOT covers the full 3D roof eaves and bargeboards of marketHall and marketHallSmall, and planCityProps checks classicBoxes so halls never clip overhanging or non-automap classic models."
  - "The desert souk must stay within the hall's footprint: both share PROP_FOOT."
dfu: []
tags:
  - grand-cities
  - streets
---

# Grand Cities: Landmarks, Bunting and the Market Hall

`planCityProps` (propPlan.js) puts a covered market hall (props/hall.js) in the largest square it fits, in cities and
capitals: four bays long (`marketHall`), else three (`marketHallSmall`), within `hallReach` cells of the square's
middle. Each next square gets a landmark by rank (`PROP_LAW.centre`): a well, a market cross, a
bronze statue or a fountain (props/square.js). The largest market square gets a pillory; market squares get banner
poles 9 m apart.

`planBunting` (bridgePlan.js) strings pennants between facing townhouses of two storeys or more, from first floor to
first floor under the jetty, over open street, kept off the covered bridges, two strings to a house at most and capped
by rank. `buntingString` lays the sagging cord and pennants.

The pictures are in archive 99190: ashlar, bronze, bunting, banner, roof tiles and plaster, each climate's own swapped
in (grand-cities-biomes). In the desert the hall is a domed souk and the market cross ends in a dome. Check:
`node --test tools/bridgePlan.test.mjs`; the sheet `node tools/cityPropSheet.mjs out.png square`; offline
`node tools/cityPlan.mjs <region> <town> --infill --yards --props`; in game `node tools/streetsProbe.mjs`.
