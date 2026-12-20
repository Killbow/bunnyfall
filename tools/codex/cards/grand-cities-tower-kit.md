---
slug: grand-cities-tower-kit
title: "Grand Cities: the Tower Kit, Its Pictures and the Props Sheet"
domain: world
kind: overview
parent: null
files:
  - src/world/city/towerKit.js
  - src/world/city/cityArt.js
  - src/world/city/townClock.js
  - src/world/eliteGates/pseudoArchives.js
  - tools/towerKit.test.mjs
  - tools/townClock.test.mjs
  - tools/cityPropSheet.mjs
  - tools/citySpots.json
  - tools/wildLandsShots.mjs
  - docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md
routes: []
tables: []
related:
  - grand-cities-tower-law
  - df-look-overview
  - tamriel-imperial-city-and-capital-shapes
  - wild-forests-deadfall
invariants:
  - "Every tower builder is pure: the same options give the same mesh on every client."
  - "A tower stands on the ground at its origin, metres, y up, symmetric about y; its plinth runs 2 m into the ground."
  - "Pictures are painted top-down and laid with v up every face, so v = 1 is the top row of a picture (as the home banner lays it)."
  - "CITY_ART_ARCHIVE 99189 is registered in pseudoArchives.js; its pictures pass through dfLook at upload."
  - "No two faces of a tower lie in one plane over each other (tools/towerKit.test.mjs): a clock tower's lancet stands under its clock, never into it."
traps:
  - "The capitalShapes.js kit of the menu lays v downward (its walls were vertex-coloured); its primitives would hang slates and arches upside down here."
  - "Tiling pictures repeat every CITY_TILE[record] metres; face pictures (belfry, lancet, clock) are laid whole and have no tile."
  - "Face pictures all stand 3 cm off the wall, so two on one face z-fight wherever they overlap: lay each one from its neighbour, not from a share of the height."
dfu: []
tags:
  - grand-cities
  - towers
  - generated-mesh
  - props
---

# Grand Cities: the Tower Kit

Part 1 of the Grand Cities design. `towerKit.js` builds the skyline pieces on `MeshBench`, as the home pieces are:
`bellTower` (staged shaft, belfry, pinnacles, broached octagonal spire; `chapel` for a village spire), `keepTower` (corbelled
parapet, merlons, corner turrets), `turretTower`, `wallTower`, `clockTower`, `cupola` and `minaret` (desert towns).
`CITY_TOWERS` names them; `towerMesh(placement)` builds one and `dressInWall` swaps its stone for a building's wall.

`cityArt.js` paints limestone, dark stone, fish-scale and square slate, lead, verdigris copper, timber, plaster and
gilt (64 px tiles), and the belfry, lancet and clock faces (128 px). `cityTextures()` gives the vendor entries.

In townClock.js, tickTownClock(renderer, classicMinutes) runs each outdoor sky frame once clockTower or marketHall calls noteClock. When the game minute changes, it repaints clockPicture(minute) (the clockFace() dial with mirrored hands, since face pictures render mirrored) for CITY_TEX.clock and PROP_TEX.clock, swaps the decoded copy via replaceVendorPicture, and updates the textures in place with renderer.refreshTexture.

`node tools/cityPropSheet.mjs [out.png]` draws every piece from two views on the ground beside a 1.8 m figure, with a
software rasterizer that samples pictures as the game does: the owner approves models here, before placement.
In-game shots: `SHOT_SPOTS=tools/citySpots.json SHOT_OUT=tools/shots/city node tools/wildLandsShots.mjs <tag>`.

Placed in towns by the tower law: see grand-cities-tower-law.
