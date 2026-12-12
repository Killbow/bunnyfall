---
slug: fishing-npcs
title: "Fishing NPCs: Town Fishers at Ponds, Lakes and Docks"
domain: world
kind: overview
files:
  - src/characters/fishers/fishersLaw.js
  - src/characters/fishers/fishersSprites.js
  - src/characters/fishers/fishersHost.js
  - src/characters/fishers/fishersInstall.js
  - src/scenes/frame/peopleFrame.js
  - src/characters/foesWorld.js
  - src/world/pixelBuild.js
  - vendor/fishing-npcs/README.md
  - tools/fishers.test.mjs
routes: []
tables: []
replacesBible: []
related:
  - redrawn-walkers
invariants:
  - "Spots, each day's fisher, arrival and leaving come from `seeded(mapId, ...)`, never Math.random, so every player sees the same fishers."
  - "A fisher appears (Waiting ends) and goes only while out of the player's sight (80 units and on screen with a 15% margin)."
  - "A fisher is a talk seat in `_livePersons`; its struck-pool entry answers through `fishers.owns/alive/kill`, and a kill empties the spot for the day."
traps:
  - "Sprites are the mod's own archives 381-455, uploaded as archive 71000 + archive so they never touch the redrawn walkers; 71000 itself holds the line and float."
  - "The spot checks need the town's collider buckets, so a town is set up two seconds after it is first built near the player."
dfu: []
tags:
  - townsfolk
  - mods
---
# Fishing NPCs

A port of makotojo10's Fishing NPCs 1.0.4 (standard version), mod setting `fishing-npcs` Enabled, a room key online.

## Spots

`townGround` reads each block's ground tiles and automap into one grid (rows flipped to world z). `findLakeSpots`
flood-fills water records: a lake needs six tiles, two of open water (record 0). Spots stand on a free land tile beside
open water, or a tile further back behind a shallow rim, facing the water; one per lake (two from fourteen tiles),
eight apart, three per town. `findDockSpots` adds up to two at pier edges over open water (`standAt` deck tops).
`blocked` (FishingTown.ClearSpot) drops a spot under a bridge or whose line would pass through something.

## Day

Each spot rolls once a day: 80% come, arriving 6:00 to 8:00 and leaving 18:00 to 19:30. Inside twenty minutes of the
arrival the fisher walks in from the longest clear way behind the spot; later, they are already fishing. In the
evening they reel in and walk off. `fishers` in the console lists the town's spots; `fishers test` fishes at any hour.
