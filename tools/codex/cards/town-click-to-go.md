---
slug: town-click-to-go
title: "Town Click-to-Go: Track a Place from the Town Map and Walk There"
domain: world
kind: subcard
parent: travel-options-journey-overview
files:
  - src/travel/townGo.js
  - src/travel/townGoWorld.js
  - src/travel/townWalk.js
  - src/ui/townGoMenu.js
  - src/ui/townSheet.js
  - src/ui/inkTown.js
  - src/ui/enhancedHud.js
  - src/maps/exteriorAutomapToggle.js
  - src/scenes/worldAddons.js
  - src/scenes/frame/motorFrame.js
  - src/scenes/frame/hudFrame.js
  - src/ui/hud.js
routes: []
tables: []
replacesBible: []
related:
  - travel-options-path-following-and-ring-walk
  - quest-objective-line
invariants:
  - "A name on the town sheet (held map) opens `openTownGoMenu`: Walk to, and Track or Stop tracking. A building carries its key and is tracked at its door (`buildingDoors`, `makeBuildingKey`); a landmark (key null) at its town-local point."
  - "The tracked place is kept town-local (relative to `locOrigin`, without the pixel translation) with its pixel key; scene points are worked out each time, so an origin rebase moves nothing."
  - "The route is `townWalk.townWay` over the journey grid (open gates carved, closed gates refused with `shut`), memoized per `version` and half-metre of feet; the map, the street line and the walk share it."
  - "The walk writes `axes.forward` and `axes.strafe` in the `motorAxes` add-on hook, never `cam.yaw`, so the player keeps the view. No time skip, no run toggle."
  - "Any held movement key ends the walk (the tracking stays). Tracking ends within `TOWN_GO_ARRIVE_M` (`2.5` m) of the point or of the street spot nearest it (`tracked.end`, the last route cell; a landmark point lies inside its building), on another pick, on leaving the town's pixel, or on leaving exterior mode."
traps:
  - "The street line reuses `createObjectiveLine` with `clear: () => false`, so `smoothRoute` keeps the street route and never cuts through a building; colours in `TOWN_GO_LINE_STYLE`."
  - "The route steps to the door only when the street ends within `TOWN_GO_DOOR_STEP_M` of it; otherwise the walk would grind a wall."
  - "Stuck: under `0.6` m progress in `2` s reroutes, three reroutes without progress stop with `The way is blocked.` A start inside a covered cell (pressed into a wall) can snap to the far side and stop there."
  - "Only the held map (pref `heldMap`, on by default) has the menu; the classic exterior automap has none. The compass mark is drawn by the enhanced HUD only."
  - "`window.__townGo()` (shot mode) returns the state for probes."
dfu: []
tags:
  - towns
  - navigation
  - compass
  - pathfinding
---

`src/travel/townGo.js` keeps one tracked place and an optional walk. `wireTownGo` (`townGoWorld.js`) registers `motorAxes` (steering), `postMotor` (`tick`: arrival and leaving the town) and `translucentDraw` (the teal line). The town sheet draws the ring and the dashed route from `townTrack` in `exteriorAutomapToggle.js`, and `hudFrame` passes `compassTrack()` through `drawHud` to the enhanced HUD as `opts.track`, a teal diamond with the name and distance under the strip.
