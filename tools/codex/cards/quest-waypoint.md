---
slug: quest-waypoint
title: "Quest Waypoint: Where the Compass and On-Screen Quest Marks Point"
domain: quests
kind: subcard
parent: quest-guide-arc-overview
files:
  - src/systems/quest/questWaypoint.js
  - src/systems/quest/questsWorld.js
  - src/ui/questBeacon.js
  - src/ui/enhancedHud.js
  - src/scenes/frame/hudFrame.js
  - src/ui/questLens.js
routes: []
tables: []
replacesBible: []
related:
  - quest-guide-show-on-map-and-marks
  - quest-guide-herald-and-tracker
  - quest-objective-line
invariants:
  - "The marks follow questTracker.tracked(): the pinned quest, else the latest news. That is the quest the quest book labels On the compass."
  - "A named building wins while the player is in its town (questBuildingScene: the built front door, else the plan spot), on every guidance tier; the journal already names it. Town guidance only adds the town-map ring."
  - "A dungeon leads to its nearest built DUNGEON_ENTRANCE door, else to the middle of its blocks (getLocationTerrainTileOrigin + width/height), never the bare middle of the map pixel unless the location is unknown."
  - "entryTarget drops `find` while the player stands in the place (the Show on map button), so the waypoint reads `place`, which stays."
  - "A quest that names no building drops its mark once the player is inside the town's blocks (TOWN_ARRIVED_MARGIN_M)."
traps:
  - "questBeacon draws only when the point is in front of the camera and on screen; behind or off-screen the compass carries the direction."
  - "Past BEACON_GROUND_M the ground under the point may not be built, so the beacon floats at eye height, which reads as the horizon."
dfu: []
tags:
  - quests
  - compass
  - quest-marks
---

# Quest Waypoint

`questsWorld.questMark()` returns `{ at: [x, z], label }` for the followed quest outdoors, built by `questWaypoint()`.
`questCompassMark()` (the objective line's target) is its `at`. `hudFrame` feeds it to the compass diamond, which shows
the label and distance under the strip, and to `drawQuestBeacon`, a diamond with the same words over the place in the
3D view. Indoors and in dungeons the Exact tier's marks (questGuidance.js) still drive the compass; the beacon is
outdoor only.
