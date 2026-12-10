---
slug: enemy-curve-and-place-bound
title: "Enemy Curve, Early Slots and the Place Bound (R4.3)"
domain: combat
kind: subcard
parent: classic-enemy-placement-scaling-and-corpses
files:
  - src/combat/balance/foes.js
  - src/characters/enemyEntity.js
  - src/characters/encounterTableDoor.js
  - src/characters/dungeonEnemies.js
  - src/characters/enemyAttack.js
  - src/characters/champions.js
  - src/world/wildZone.js
  - src/net/foeBounds.js
  - tools/combatAudit/enemyDatasets.mjs
  - tools/combatAudit/netProbe.mjs
routes: []
tables: []
replacesBible: []
related:
  - classic-enemy-placement-scaling-and-corpses
  - enemy-expansion-encounters-spells-and-combat-hooks
  - enemy-expansion-mudex-and-network-bounds
  - classic-enemy-motor-attack-and-targets
  - wild-zone-overview
invariants:
  - "`makeEnemyEntity` grows a monster encountered above its row level to the encounter level (`foeCurve`): `entity.level` becomes the grown level, health x(1 + 0.18 per level grown), `damageScale` x(1 + 0.1 per level). A class enemy's hits grow 0.1 per level past 14. `entity.basics.level` keeps the row level."
  - "`boundEarlySlots` runs on every table a reader with an encounter level gets: a monster past `level + 1` takes the nearest lower in-bound slot, else the classic monster of that slot, else the weakest monster in the table."
  - "`applyWildFoe` stacks the ring through `placeStep`: place health rises x8 -> x10, place hit damage x5 -> x8; `entity.curve` is not a place multiplier."
  - "Hosts pass `EnemyAttack` the enemy (`foe: entity`): the melee timer reads `min(foe level, 30)` (D20), not the level of the player running that enemy."
traps:
  - "`foeBounds.js` grows each monster row by `foeCurveHealthMost` from its lowest row level in any profile (a row's fourth entry); `netProbe.mjs` section 8 checks rows and the level-45 maximum. The relay must be redeployed with this change."
  - "Champion eligibility reads the row level of a monster (the relay rule), not its grown level."
dfu: []
tags:
  - enemies
  - scaling
  - encounters
  - r4
---

# Enemy Curve, Early Slots and the Place Bound

Fix plan R4.3 (13 C5) keeps monsters challenging past level 22 and removes overly strong monsters from low-level encounters. The numbers live in `src/combat/balance/foes.js` (`FOES`, re-exported by `balanceConfig.js`).

- **Curve:** the curve depends on the encounter level only through the grown level, so a puppet built at its owner's level (`l` on the wire) gets the same factors.
- **Early slots:** the early-slot bound replaces R1's interim fix (S2.8) for classic and Enemy Expansion tables alike; dungeon layouts also read the bounded table.
- **Proof:** `enemyDatasets.mjs` (`nativeHere` per level) and `enemyAnalysis.mjs` show a native-pool kill cost of 10-25% at encounter levels 1-40 (DEX tables); `enemy_variants.csv` shows an elite in wild ring 4 with x9.9 health.
