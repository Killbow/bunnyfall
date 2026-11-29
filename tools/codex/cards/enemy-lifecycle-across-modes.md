---
slug: enemy-lifecycle-across-modes
title: "Enemy Lifecycle Across Wilds, Interiors, and Dungeons"
domain: combat
kind: overview
parent: null
files:
  - src/characters/exteriorFoes.js
  - src/characters/foesWorld.js
  - src/characters/encounters.js
  - src/characters/dungeonEnemies.js
  - src/characters/enemyMotor.js
  - src/characters/npcBodies.js
  - src/ai/wildAlert.js
  - src/combat/hostCombat.js
  - src/combat/combatVisuals.js
  - src/scenes/world.js
  - src/scenes/worldModes.js
  - src/scenes/dungeonContext.js
  - src/scenes/frame/peopleFrame.js
  - src/scenes/frame/airFrame.js
routes: []
tables: []
replacesBible: []
related:
  - classic-enemy-motor-attack-and-targets
  - classic-enemy-placement-scaling-and-corpses
  - enemy-expansion-groups-and-corpse-markers-overview
  - enemy-ai-navmesh-and-combat-tactics
invariants:
  - "Wilds and towns share `exteriorFoes` (`createExteriorFoes` in `src/characters/exteriorFoes.js`) and `cityGuards`, merged into `_liveEnemyDatabase` (`src/characters/foesWorld.js`)."
  - "Building interiors mount a separate `createExteriorFoes` pool (`makeInteriorFoes` in `src/scenes/worldModes.js`) with `playerInside: true` and `interiorNav`, paired with `interiorGuards` in `interiorEnemyDatabase`."
  - "Dungeons populate `foes` via `collectDungeonEnemies` -> `buildFoeAt`, rest ambushes via `_spawnEncounter`, and loose spawns via `spawnQuestFoe` and `spawnLooseFoe` (`src/scenes/dungeonContext.js`)."
  - "`foeDraw` (`src/combat/combatVisuals.js`) gates magical concealment before billboard upload, while `createHostNpcBodies` (`src/characters/npcBodies.js`) renders 3D bodies and marks matching billboards `castOnly`."
traps:
  - "Always pass the combined mode database (`_liveEnemyDatabase`, `interiorEnemyDatabase`, or dungeon `foes`) to `makeEnemiesHostile` (`src/combat/hostCombat.js`) so striking a passive enemy alerts nearby watchmen too."
  - "Keep `playerInside: true` on interior enemy pools so `EnemyAI` (`src/characters/enemyMotor.js`) enforces the `25.6` meter XZ and `3.2` meter Y indoor detection band instead of the flat `102.4` meter exterior radius."
  - "`intermittentEnemySpawn` (`src/characters/encounters.js`) skips non-resting indoor minutes; dungeon rest rolls require `rollDungeon(enemyAlertActive)` and respect `15` meter online fire wards."
dfu: []
tags:
  - enemy
  - spawn
  - detect
  - aggro
  - billboard
  - wilds
  - interiors
  - dungeons
---

# Enemy Lifecycle Across Wilds, Interiors, and Dungeons

Enemy spawn, detection, aggro, and sprite or 3D body rendering run across three scene hosts.

- **Spawn entry points:** Wilds and streets tick `intermittentEnemySpawn` (`src/characters/encounters.js`) from `src/scenes/world.js` into `_standEncounterFoe` (`src/characters/foesWorld.js`) and `exteriorFoes.spawnFoe` (`src/characters/exteriorFoes.js`). Interiors mount `makeInteriorFoes` (`src/scenes/worldModes.js`) for `tryPlaceInteriorQuestFoe`, `standInteriorLooseFoe`, and `spawnDaedricPunishment`. Dungeons run `collectDungeonEnemies` (`src/characters/dungeonEnemies.js`) into `buildFoeAt`, rest ambushes via `_spawnEncounter`, `spawnQuestFoe`, and `spawnLooseFoe` (`src/scenes/dungeonContext.js`).
- **Detection and aggro:** `EnemyAI` (`src/characters/enemyMotor.js`) runs stealth and sight checks, gated during fast travel by `createWildAlert` (`src/ai/wildAlert.js`). First contact runs `tryLanguagePacification` and area aggro runs `makeEnemiesHostile` (`src/combat/hostCombat.js`) across the active host list.
- **Billboard and body rendering:** `exteriorFoes.batches()` and the `dungeonContext.js` mobile loop evaluate `foeDraw` (`src/combat/combatVisuals.js`), upload sprite frames, offer eligible enemies to `createHostNpcBodies` (`src/characters/npcBodies.js`) with `castOnly` billboards, and draw through `peopleFrame.js`, `airFrame.js`, `worldModes.js`, and `dungeonContext.js`.

## Invariants

- Each host merges active enemies and guards (`_liveEnemyDatabase`, `interiorEnemyDatabase`, or dungeon `foes`) for detection, rest checks, and area aggro.
- Concealed enemies skip classic draws unless enhanced combat visuals return a shimmer state from `foeDraw`.

## Traps

- Omitting `playerInside: true` indoors lets enemies on upper floors detect the player through ceilings using the `102.4` meter exterior band.
- Calling `makeEnemiesHostile` on `interiorFoes` alone leaves `interiorGuards` passive in the same room.
