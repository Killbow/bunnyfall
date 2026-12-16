---
slug: combat-foe-death-arm
title: "One Foe Death Arm (Street and Dungeon)"
domain: combat
kind: subcard
parent: damage-packet-and-foe-door
files:
  - src/combat/core/foeDeath.js
  - src/combat/core/foeDoor.js
  - src/characters/exteriorFoes.js
  - src/scenes/dungeonContext.js
  - tools/foeDeath.test.mjs
routes: []
tables: []
related:
  - damage-packet-and-foe-door
invariants:
  - "`foeDeathArm(f, blow, deps)` runs once a pool's `damageFoe` leaves a foe at 0 after the door: bout floor, companion knock-out, revenant last stand, tear-away or yield, subdue, soul trap and Azura's Star, marks, `dead`, kill report, renown, alert, death notice, revenant band and slain line, body. It returns what became of the foe."
  - "Pool differences are deps. `fateMine`: the dungeon decides a revenant's fate only off a room's shared foe online; the street always (its puppets divert at the door). `subdue` carries each pool's quest and room flags. `markDead`: the street's `killedBy`, `_diedAt`, fall and batch release; the dungeon's `_killedBy`, `_killedAt`. `targetedMe`: the dungeon also counts a foe with no armed targeting. `corpse`: the dungeon's room bodies roll loot in the room's base."
  - "Unified (L3): `_trapBy` and `_trapQ` are set at every death (null and 0 without a peer's trap), so a street foe that dies again no longer carries an old trapper; the street's marks now come before `dead` and the kill report, which read none of them."
traps:
  - "The revenant rules come in as `rules` (default `REVENANT_RULES`, revenantFate.js); only tests stand in for them."
dfu: []
tags:
  - combat
  - death
---

# One Foe Death Arm (Street and Dungeon)

Renaissance L3 (LOOP-09). The damage arithmetic was one door already (`foeDoor.js`); the death that follows was copied
in `exteriorFoes.js` and `dungeonContext.js` and had drifted. `src/combat/core/foeDeath.js` now runs it for both,
with each pool's differences named as deps. `tools/foeDeath.test.mjs` covers each branch, the order of a death and
real kills through the street pool; the dungeon pool is checked by a dungeon kill in the browser.
