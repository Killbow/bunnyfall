---
slug: damage-packet-and-foe-door
title: "Damage Packet and Foe Door (R2 one damage path)"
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
  - docs/combat-audit/data/foe_door_cases.csv
routes: []
tables: []
replacesBible: []
related:
  - damage-and-hit-resolution-across-modes
  - combat-formulas-and-power-ceiling
  - power-ceiling-overview
  - consumables-and-world-harm
invariants:
  - "`applyFoeDamage(foe, amount, opts, deps)` in `src/combat/core/foeDoor.js` holds the arithmetic between a striker and foe health: kill check, Sifrit immunity, `strikeTraits`, the boss budget per fighter (R4.4, `boss-budget-per-fighter`), `bossTakeAt`, starfall circle, shield pool, fighters, party toughness, Cromwark ward and titanheart."
  - "Both `damageFoe` closures and `cityGuards.js damageGuard` are wrappers: gates before, `applyFoeDamage`, then bout, death, wind-up and knockback after. `deps.mode` picks the arms (`FOE_DOOR_EXTERIOR`, `FOE_DOOR_DUNGEON`, `FOE_DOOR_GUARD`); `deps.between` is the host step between striker side and health side, and true stops the blow."
  - "R5.5: after the write, a weapon blow by this player (no peer blow, no spell) tells `tellFoeHealthTaken` (`foeTaken.js`) the health it took; a divert tells the number it handed on. Thorned champions pay from it."
  - "A damage packet (`damagePacket.js`) is a base plus ordered terms; each term id is registered in `modifiers.js` with one A6 category, and `resolveDamage` applies the terms with the rounding of the code they replaced."
  - "`BALANCE.enforce.offence` (`balanceConfig.js`) is on since R3: the blow composite (`blowRoom`), the opening pool and the critical channel are capped in their own modules; packet terms are still recorded, not capped; the R4 defence bounds (guard floor) live in `playerDoor.js` and `src/combat/balance/defence.js`."
traps:
  - "`damagePacket.js` imports only `modifiers.js`: `formulas.js` imports it, and `balanceConfig.js` reads modules that import `formulas.js`."
  - "The dungeon lends its deps through the hoisted `_foeDoorDeps()`, built on the first blow, so a blow during the build awaits never meets an unmade object."
  - "`tools/combatAudit/foeDoorCases.mjs --check` must stay identical: it builds the street and watch pools in node and lifts the dungeon closures from source."
dfu: []
tags:
  - combat
  - damage
  - foe-door
  - damage-packet
  - r2
---

# Damage Packet and Foe Door

Fix plan R2 (13 WP-20) puts every foe health write behind one door and the steps after the attack core into packets, without changing a number.

- **One door, three modes:** the street mode budgets a staff boss before the divert, and applies the circle and Cromwark wards after it. The dungeon mode budgets Sifrit (no toughness on her) at the health write. The watch mode runs only the shield pool.
- **Packets:** the `calculateAttackDamage` tail, the swing and shaft steps after it, the duel whole number, Legendary riders and the cleave share. The player side is `applyPlayerDamage` (`playerDoor.js`), called by `hurtPlayer`.
- **Proof:** `foeDoorCases.mjs` compares with `foe_door_cases.csv`, recorded before each move; `golden.mjs --check` holds the packets.
