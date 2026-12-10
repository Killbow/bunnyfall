---
slug: indoor-watch-interior-navmesh-and-no-route
title: "Indoor Watch: On-Demand Interior Navmesh, Off-Mesh Goals, and the No-Route Placement"
domain: ai
kind: subcard
parent: theft-law-indoor-watch-and-door-tokens-overview
files:
  - src/ai/interiorNav.js
  - src/ai/navClient.js
  - src/ai/enhancedMotor.js
  - src/characters/enemyMotor.js
  - src/characters/cityGuards.js
  - src/characters/guardDoorPursuit.js
  - src/scenes/worldModes.js
routes: []
tables: []
replacesBible:
  - "01-Overview/bugs/Field-Bugs-2026-10-16b.md"
related:
  - theft-law-indoor-watch-and-door-tokens-overview
  - enemy-ai-navmesh-and-combat-tactics
  - doorway-clearance-and-enemy-spacing
  - living-world-indoors-and-lodgers
invariants:
  - "`createInteriorNav` bakes through `NavClient({ store: null })`: it bakes on demand on the first frame a motor in the room reads the mesh, and never caches to IndexedDB."
  - "Unlocked action doors are left out of the collider soup (`doorsOutOfSoup`); a locked door stays a wall, and a lock change re-bakes."
  - "Bake anchors are player arrival, room doorways, guard posts, and (on demand) player feet (`feetAnchors`, at most `MAX_FEET_BAKES` 4)."
  - "An off-mesh goal resolves through `meshPointNear` within `GOAL_REACH` (4 m) and is walked in via `_routeOffMesh`."
  - "A watchman hunting a detected player (`huntsThePlayer`) from another island for `CUT_OFF_S` (2 s) is placed on the player's island at `noRouteSpot`, never on the player, in another watchman, or in a model. Searching watchmen use the last known spot and skip this placement."
  - "Only the watch is teleported; the building's own enemies route on the mesh and are never teleported."
  - "Door pursuit starts after a committed building transition. It cancels when the destination is left or the player is no longer wanted, and stays within the destination watch cap."
traps:
  - "The classic lane (Enhanced AI switch off) bakes nothing and places nobody; keep DFU behavior there."
  - "Snap the enemy's facing to the target before the swing; facing a route corner fails the 22.5 degree `STOP_YAW_GATE_DEG` check."
dfu:
  - Assets/Scripts/Game/EnemyMotor.cs
  - Assets/Scripts/Game/Entities/PlayerEntity.cs
tags:
  - navmesh
  - city-guards
  - interior
  - enhanced-ai
  - pathfinding
---

# Indoor Watch: On-Demand Interior Navmesh, Off-Mesh Goals, and the No-Route Placement

With Enhanced AI active, indoor rooms bake a navmesh so guards and resident enemies navigate partitions and doorways. The classic lane uses the walking motor without an indoor navmesh.

- **On-demand uncached baking:** `createInteriorNav` (`src/ai/interiorNav.js`) bakes via `NavClient({ store: null })` (`src/ai/navClient.js`) on the first frame an indoor motor queries the mesh (`src/scenes/worldModes.js`). Because a worker bake takes 0.2 to 0.7 seconds, meshes never cache in IndexedDB. Requests coalesce one at a time without dropping updates.
- **Doors and anchors:** Unlocked action doors are excluded from the collider soup (`doorsOutOfSoup`), whereas locked doors act as walls and trigger a re-bake when lock state changes. Bake anchors combine player arrival, room doorways, guard posts, and on-demand foot positions (`feetAnchors`, capped at `MAX_FEET_BAKES`, 4).
- **Off-mesh goals and facing:** In `src/ai/enhancedMotor.js` and `src/characters/enemyMotor.js`, an off-mesh target snaps to the nearest polygon point via `meshPointNear` within `GOAL_REACH` (4 meters) and walks in via `_routeOffMesh`. Before swinging, the motor snaps enemy yaw toward the target to pass the 22.5 degree `STOP_YAW_GATE_DEG` check.
- **Watchman no-route placement:** If a guard stays on a disconnected island for `CUT_OFF_S` (2 seconds) during active pursuit, the motor places the guard on the player island at `noRouteSpot`, avoiding the player, other guards, and geometry. A guard searching the last known area keeps walking. Resident enemies route on the mesh without teleporting.
