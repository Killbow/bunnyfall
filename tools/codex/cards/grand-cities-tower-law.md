---
slug: grand-cities-tower-law
title: "Grand Cities: Where a Town's Towers Stand"
domain: world
kind: subcard
parent: grand-cities-tower-kit
files:
  - src/world/city/towerLaw.js
  - src/world/city/buildingProbe.js
  - src/world/city/cityTowerBuild.js
  - src/world/pixelBuild.js
  - src/scenes/shared.js
  - src/mods/features.js
  - tools/cityPlan.mjs
  - tools/lib/townModel.mjs
  - tools/towerLaw.test.mjs
routes: []
tables: []
related:
  - grand-cities-tower-kit
invariants:
  - "The law is pure: the same buildings, rank, town and climate give the same towers, in any order."
  - "Every tower rises from its own building's walled footprint and keeps TOWER_LAW.doorClear from that building's doors, unless perched on a roof at least perchFrom high."
  - "The switch city-towers is online-forced: towers are solid, so every client must raise the same ones."
traps:
  - "A temple's largest wall picture is its glass: only keeps and turrets wear their building's walls."
  - "The palace box top is its tallest spire, not its roof: heights come from buildingProbe's roof rays."
  - "The dev scene exterior.js does not raise towers; the world's pixel build does."
dfu: []
tags:
  - grand-cities
  - towers
---

# Grand Cities: the Tower Law

`raiseCityTowers` (cityTowerBuild.js) runs once in `pixelBuild.js` after a town's models are placed, behind the
`city-towers` switch (`cityTowersOn`). It turns the home frames into the law's buildings (box, walled rects, doors)
and feeds `buildingProbe` their parts, which casts rays on roofs and measures the wall picture covering most upright
faces, with its repeat in metres.

`cityTowers` finds each building's largest square clear of doors (`largestSquare`): a temple's bell tower goes in a
corner of it, a palace's keep in its middle (perched on the hall's roof when the ground has no room), turrets at the
palace's outer corners, a cupola on a guild hall, and a turret on the biggest halls of cities. Desert climates raise
minarets and no keeps. A palace already over `keep.maxRidge` keeps its own landmark.

Towers are batched with the town's statics and added to the collider.
`node tools/cityPlan.mjs <region> <town> [--near=keep]` draws a real town before and after, on the game's own path.
