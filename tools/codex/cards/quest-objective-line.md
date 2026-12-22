---
slug: quest-objective-line
title: "Objective Line: the Red Floor Line to the Quest Compass Mark"
domain: quests
kind: subcard
parent: quest-guide-arc-overview
files:
  - src/player/objectiveLine.js
  - src/party/partyPing.js
  - src/party/partyPingHost.js
  - src/systems/quest/questGuidance.js
  - src/scenes/world.js
  - src/scenes/worldModes.js
  - src/net/onlineWorld.js
  - src/mods/features.js
routes: []
tables: []
replacesBible: []
related:
  - quest-guide-show-on-map-and-marks
  - dungeon-trail-and-way-out
  - quest-guide-arc-overview
invariants:
  - "`townQuestCompassMark` and `questDoorOf` share `questBuildingScene` (`src/systems/quest/questsWorld.js`): the quest building's built front door (`buildingDoors`, as `travel/townGo.js` reads it), else its place on the town plan (`townBuildingLocal`)."
  - "The line leads only where the quest compass points: outdoors `townQuestCompassMark() ?? questCompassMark()` (the vendor waypoint is left out), in a dungeon the Exact tier's mark picked by `questMarkPick` (the same pick as `questCompassPick`). Buildings get no line. It never reads the quest machine itself."
  - "Off by default: the `quest-objective-line` row, pref `questObjectiveLine`, Enhanced skin. Hidden while the player is not spawned, in the travel view, and within `OBJECTIVE_HERE_M` (`4` m) of the mark."
  - "Outdoors the route is `groundRoute(..., { nearest: true, cell: 2, margin: 10 })` toward `aimToward` (the mark, or `OBJECTIVE_LOOK_M` (`80` m) along its bearing), then `smoothRoute` straightens the grid steps and samples the ground every `1.5` m. `nearest` ends at the reachable cell closest to a goal inside a building; without it `groundRoute` still returns null, as the party ping expects."
  - "In a dungeon the route is `findPath` over the Enhanced AI mesh (`dungeonCtx.navMesh()`); with no mesh baked there is no line, retried every `1.5` s."
  - "A route is worked out again when the mark moves more than `1` m, or the feet have moved `2` m and `600` ms have passed."
traps:
  - "Drawn by `PartyPingDraw` from `drawVeiledPeerBodies` (every mode), in the blue exit route's two-ribbon style but red. The shader fades it out between `70` and `120` m from the eye."
  - "Shot mode flies a camera without spawning the player: probes must `__player.warp` first. `window.__objectiveLine()` returns this frame's points and goal."
dfu: []
tags:
  - quests
  - guidance
  - compass
  - pathfinding
---

`src/player/objectiveLine.js` is the red twin of the blue dungeon exit route (`dungeon-trail-and-way-out`). `createObjectiveLine` takes the mark from a thunk built in `world.js` with `objectiveTargetOf(mode, marks)`, works out a short route on the ground or the dungeon's mesh, and draws it each frame. The target follows `quest-guide-show-on-map-and-marks`: the tracked quest's latest journal entry, its last named place.

## Probe

`tools/objectiveLine.test.mjs` covers the aim, the `nearest` route beside a blocked goal, the targets per mode, the re-route pacing and the default. A headless picture: start a quest with `staffStartQuest`, write a journal step with `quest.addLogStep(0, id)` (a staff start writes none), pin it with `questTracker.toggle(id)`, warp the player and switch the pref on.
