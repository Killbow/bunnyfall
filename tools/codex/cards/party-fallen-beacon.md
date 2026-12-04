---
slug: party-fallen-beacon
title: "Fallen Beacon: Golden Pillar and Skull Over a Raisable Party Mate"
domain: legacy
kind: subcard
parent: legacy-online-death-hold-and-revival
files:
  - src/party/fallenBeacon.js
  - src/render/fallenBeaconPass.js
  - src/net/onlineWorld.js
routes: []
tables: []
replacesBible: []
related:
  - legacy-online-death-hold-and-revival
  - online-coop-death-rest-and-room-lanes
invariants:
  - "The marks are exactly the bodies the Resurrect pick aims at: remotePlayers.corpseMarks for a party mate, less any mate whose party pose carries fg (no spell can raise them). One mark per account."
  - "The beacon lives as long as the body: it goes when the mate rises (partyRose drops the corpse), when the corpse's time runs out, or when the room changes (keepCorpses)."
  - "It draws from drawVeiledPeerBodies, the late world hook that runs outdoors, in interiors and in dungeons. Not in the Overworld view."
traps:
  - "Additive light, depth-tested, no depth writes: walls, hills and dungeon ceilings cut the column. The skull is alpha-blended and upright (camera right flattened, world up)."
  - "The column widens with distance (FALLEN_WIDEN) and the skull grows (FALLEN_SKULL_GROW), so both stay a few pixels across far off."
dfu: []
tags:
  - party
  - death
  - resurrect
---

# Fallen Beacon

A fallen party mate who can still be raised lies under a golden column of light (`FALLEN_HEIGHT_M` 18 m, a pool of
light on the ground) with a 16x16 pixel skull (`SKULL_ROWS`, outlined on upload) bobbing `FALLEN_SKULL_Y` over the
body. `fallenBeaconMarks` picks the bodies; `createFallenBeacon` fades each in over `FALLEN_FADE_IN_S` and owns the
`FallenBeaconPass`. Tests: `tools/fallenBeacon.test.mjs`.
