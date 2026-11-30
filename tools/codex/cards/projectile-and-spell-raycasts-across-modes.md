---
slug: projectile-and-spell-raycasts-across-modes
title: "Projectile and Spell Raycasts Across Modes"
domain: combat
kind: overview
parent: null
files:
  - src/combat/arrowFlight.js
  - src/combat/ballista/ballistaFlight.js
  - src/combat/fpsSpellCasting.js
  - src/magic/hostMagic.js
  - src/magic/spellcast.js
  - src/magic/playerCasts.js
  - src/scenes/exterior.js
  - src/scenes/world.js
  - src/scenes/worldModes.js
  - src/scenes/dungeonContext.js
routes: []
tables: []
replacesBible: []
related:
  - arrow-flight-and-conjured-arrows
  - arrow-supply-stuck-and-lodged-arrows
  - damage-and-hit-resolution-across-modes
  - spell-cost-skill-scaling-and-callers
  - royal-ballista-flight-and-burst
invariants:
  - "Wilds (`src/scenes/world.js`, `src/scenes/exterior.js`) and building interiors (`src/scenes/worldModes.js`) step shafts with `ArrowFlight` (`src/combat/arrowFlight.js`), while dungeons (`src/scenes/dungeonContext.js`) step arrows and spell bolts together in `updateMissiles`."
  - "`createPlayerMagic` (`src/magic/hostMagic.js`) shares one `fpsSpellCasting` (`SpellCastAnim` in `src/combat/fpsSpellCasting.js`) singleton and switches between street and building meshes via `liveCollider`."
  - "All three modes price player arrow hits through `playerArrowHitFoe` and lodge recoverable misses into dropped loot via `stickArrow` (`src/combat/arrowFlight.js`)."
  - "Ballista shots attach `boltMeta`, arc downward per frame in `bendBolt`, and detonate on expiry or impact via `ballistaBurst` (`src/combat/ballista/ballistaFlight.js`), which skips the struck body, stops at walls and strikes at most `BURST_CAP` others."
traps:
  - "Clear `interiorArrows` whenever `interiorCtx` changes in `src/scenes/worldModes.js` so in-flight billboards do not leak into the next building."
  - "Bare exterior terrain is a heightfield outside mesh raycasts, so `ArrowFlight.update` and `flightStop` must test `heightAt` or `groundHit` alongside `collider.raycast`."
  - "Feed `interiorFoePool()` (merging `interiorFoes` and `interiorGuards`) into `interiorArrows.update` so indoor arrows strike summoned watchmen."
dfu: []
tags:
  - arrow
  - ballista
  - projectile
  - spell
  - raycast
  - collider
  - wilds
  - interiors
  - dungeons
---

# Projectile and Spell Raycasts Across Modes

Arrows, ballista bolts, and touch, target, or area spells share raycast and capsule math across each host collider.

- **Arrow and ballista flight:** `world.js` and `exterior.js` mount `ArrowFlight` (`src/combat/arrowFlight.js`) on the outdoor `collider`, while `worldModes.js` mounts `interiorArrows` on `interiorCtx?.collider`. Dungeons (`src/scenes/dungeonContext.js`) spawn shafts via `fireArrow` and step them in `updateMissiles`. Ballista shots attach `boltMeta`, curve in `bendBolt`, and detonate in `ballistaBurst` (`src/combat/ballista/ballistaFlight.js`). Every host resolves player hits via `playerArrowHitFoe`, piercing sweeps via `sweepLinearAbility`, and lodged misses via `stickArrow` and `syncStuckArrowDraws`.
- **Spell hands and range arms:** `fpsSpellCasting` (`SpellCastAnim` in `src/combat/fpsSpellCasting.js`) paces `RELEASE_FRAME` and `CAST_RECOVER_S`, raising `tellPlayerCast` (`src/magic/playerCasts.js`). `createPlayerMagic` (`src/magic/hostMagic.js`) dispatches self (`rangeType === 0`), touch (`rangeType === 1` via `pickTouch` and `pickTouchTarget` in `src/magic/spellcast.js`), caster area (`rangeType === 3` via `sweepFoes` within `EXPLOSION_RADIUS`), and missiles (`rangeType === 2` or `4`).
- **Colliders and wall bursts:** `world.js` and `exterior.js` pass `liveCollider` to `createPlayerMagic` for outdoor terrain and `modes.interiorCollider`; `dungeonContext.js` binds `createPlayerMagic` and `castEnemySpell` to the dungeon `collider`. Missiles advance with `flightStop` and detonate `rangeType === 4` blasts via `explodeAt` and `burstClear`.

## Invariants

- Enemy arrows test `missileHitsCapsule` on the player first and hurt only their locked target (`aimFoe` or player).
- Peer visual projectiles (`visual: true`) stop on contact without dealing local damage.

## Traps

- Scaling wall hits by unnormalized `m.dir` instead of the `missileReach` unit vector misplaces `explodeAt` bursts.
- Touch casts without a `pickTouch` target abort in `castInput` before spending magicka.
