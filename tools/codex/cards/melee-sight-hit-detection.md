---
slug: melee-sight-hit-detection
title: "Melee Sight and the Hit Detection Setting"
domain: combat
kind: subcard
parent: pcaao-combat-overhaul-overview
files:
  - src/combat/meleeSight.js
  - src/combat/playerWeapon.js
  - src/scenes/dungeonContext.js
  - src/characters/exteriorFoes.js
  - src/characters/cityGuards.js
  - tools/settingsLive.test.mjs
  - tools/meleeReachSurface.test.mjs
routes: []
tables: []
related:
  - two-handed-cleave-once-per-swing
invariants:
  - "meleeSight(eye, centre, o) is the one test of what a player's swing sees of a foe's capsule; the dungeon, the streets and the city guards call it from their canSee."
  - "dist is measured from the eye to the capsule's surface along the ray to its centre (capsuleRayDistance, FEEL-07), the same on both settings, so reach does not change with Hit Detection."
  - "On Performance (MeleeAttacks/MeleeAttackDetection 0) only the centre is tested for view and line of sight. On Quality (1) four more points are tried when the centre fails: a quarter of the height above and below, half the radius to each side (DFU WeaponManager.cs:968-1057)."
traps:
  - "Online peer paths (onlineWorld, siegeWorld, wildWorld) still measure to the centre."
  - "Bosses, crystals, hosts and arena rivals go through bossSight (their surface), not meleeSight; Hit Detection does not apply to them."
  - "DFU offsets along the camera's up and right; meleeSight uses world up and the horizontal line across to the foe."
---

Players swing at what they see. Before the renaissance (R3, FEEL-11), the Hit Detection setting was shown and saved
but nothing read it. `meleeSight` reads it each swing through `meleeQuality()` and keeps the Performance answer exactly
as the old inline tests gave it. `tools/settingsLive.test.mjs` checks both modes with a scripted view and wall.
