---
slug: damage-packet-and-foe-door
title: "Damage Packet and Enemy Damage Path (R2 one damage path)"
domain: combat
kind: subcard
parent: damage-and-hit-resolution-across-modes
files:
  - src/combat/core/foeDoor.js
  - src/combat/core/damagePacket.js
  - src/combat/core/modifiers.js
  - src/combat/core/playerDoor.js
  - src/combat/balance/balanceConfig.js
  - src/characters/exteriorFoes.js
  - src/scenes/dungeonContext.js
  - src/characters/cityGuards.js
  - tools/combatAudit/foeDoorCases.mjs
  - docs/archive/combat-audit/data/foe_door_cases.csv
routes: []
tables: []
replacesBible: []
related:
  - damage-and-hit-resolution-across-modes
  - combat-formulas-and-power-ceiling
  - power-ceiling-overview
  - consumables-and-world-harm
invariants:
  - "`applyFoeDamage(foe, amount, opts, deps)` in `src/combat/core/foeDoor.js` holds the arithmetic between an attacker and enemy health: kill check, Sifrit immunity, `strikeTraits`, the boss budget per fighter (R4.4, `boss-budget-per-fighter`), `bossTakeAt`, starfall circle, shield pool, fighters, party toughness, Cromwark ward and titanheart."
  - "Both `damageFoe` closures and `cityGuards.js damageGuard` are wrappers: gates before, `applyFoeDamage`, then bout, death, wind-up and knockback after. `deps.mode` picks the arms (`FOE_DOOR_EXTERIOR`, `FOE_DOOR_DUNGEON`, `FOE_DOOR_GUARD`); `deps.between` is the host step between the attacker side and the health side, and returning true stops the hit."
  - "R5.5: after the write, a weapon hit by this player (not a peer's hit, not a spell) reports the health it took to `tellFoeHealthTaken` (`foeTaken.js`); a divert reports the amount it handed on. Thorned champions pay from that amount."
  - "A damage packet (`damagePacket.js`) is a base plus ordered terms; each term id is registered in `modifiers.js` with one A6 category, and `resolveDamage` applies the terms with the rounding of the code they replaced."
  - "`BALANCE.enforce.offence` (`balanceConfig.js`) is on since R3: the hit composite (`blowRoom`), the opening pool and the critical channel are capped in their own modules; packet terms are still recorded, not capped; the R4 defense bounds (guard floor) live in `playerDoor.js` and `src/combat/balance/defence.js`."
traps:
  - "`damagePacket.js` imports only `modifiers.js`: `formulas.js` imports it, and `balanceConfig.js` reads modules that import `formulas.js`."
  - "The dungeon lends its deps through the hoisted `_foeDoorDeps()`, built on the first hit, so a hit during the build awaits never finds an unbuilt object."
  - "`tools/combatAudit/foeDoorCases.mjs --check` must keep matching the recorded cases: it builds the street and watch pools in node and lifts the dungeon closures from source."
dfu: []
tags:
  - combat
  - damage
  - foe-door
  - damage-packet
  - r2
---

# Damage Packet and Enemy Damage Path

Fix plan R2 (13 WP-20) puts every enemy health write behind one function and moves the steps after the attack core into packets, without changing a number.

- **One path, three modes:** the street mode budgets a staff boss before the divert, and applies the circle and Cromwark wards after it. The dungeon mode budgets Sifrit (no toughness on her) at the health write. The watch mode runs only the shield pool.
- **Packets:** the `calculateAttackDamage` tail, the swing and shaft steps after it, the duel's rounding to a whole, non-negative number, Legendary riders and the cleave share. The player side is `applyPlayerDamage` (`playerDoor.js`), called by `hurtPlayer`.
- **Proof:** `foeDoorCases.mjs` compares its results with `foe_door_cases.csv`, which was recorded before each change; `golden.mjs --check` checks the packets.
