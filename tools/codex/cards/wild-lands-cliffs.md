---
slug: wild-lands-cliffs
title: "Wild Lands Cliffs: Walls in the Ground and the Lanes Through Them"
domain: world
kind: overview
parent: wild-lands-erosion
files:
  - src/world/cliffForms.js
  - src/world/landforms.js
  - tools/cliffForms.test.mjs
  - tools/wayThrough.mjs
  - tools/cliffCensus.mjs
routes: []
tables: []
related:
  - wild-lands-erosion
  - wild-lands-way-through
  - wild-lands-land-rocks
  - wild-lands-rivers-bake
invariants:
  - "Every wall-making shape fades to nothing inside a pass lane (`passLane` 0 on a lane's centre line), so any wall longer than about two lane spacings has a way through."
  - "One lane lattice (`CLIFF_DIALS.lane`: spacing 47 samples, about 300 m; width 4) serves every land, so where two lands meet their walls share their passes."
  - "Cliffs are part of GROUND_LAW (3): a change to a shape or a dial bumps GROUND_LAW and RELAY_VERSION and needs a rebake."
traps:
  - "Ground maths law: no engine transcendental (`Math.sin`, `Math.exp`...) in cliffForms.js; landforms.js's polynomial forms only, or clients disagree on the ground."
  - "`laneDistance` stays array-free (the ground's hot path); `laneOffsets` is the array form for steering."
dfu: []
tags:
  - wild-lands
  - cliffs
  - ground-law
---

# Wild Lands Cliffs

`src/world/cliffForms.js` adds walls to the finished land (`landforms.js` `landAt`), before towns pull and roads
ease: terrace bands on mountain faces, escarpments in the woods (a step of about one sample, 12 to 30 m), stepped
canyons in the Alik'r, crags and sinkholes in the haunted woods, cirques under peaks, oasis hollows and sea cliffs.

A warped lattice of pass lanes runs in two directions. Inside a lane every shape fades out (terraces soften over
`soft` samples and ramp to `ramp` of each band), so a lane's sides stay walkable. Bowls carry their own ramp. Cliffs
also stand back from rivers (`riverField.js` `cliffQuiet`, `CLIFF_CLEAR`), so no river cuts a slot through a band,
and keep out of every location's whole pull, back to full only `SITE_CLEAR` (32) samples past it (`cliffCalm`). There
a river gorge also widens its banks up to `RIVER_BANK_TOWN` (`riverCarve`'s `open`, the deepest channel's cut wins),
so no wall stands where a town's pull ends.

Checks: `tools/cliffForms.test.mjs` (shapes, determinism, lanes), `tools/wayThrough.mjs` (every wall has a lane under
the walk limit) and `tools/cliffCensus.mjs` (how much of each land is wall). Rocks dress the walls
(wild-lands-land-rocks); travellers are pointed at the lanes (wild-lands-way-through).
