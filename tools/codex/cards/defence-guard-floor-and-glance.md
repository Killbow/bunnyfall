---
slug: defence-guard-floor-and-glance
title: "Defence: Guard Floor (R4.1)"
domain: combat
kind: subcard
parent: combat-formulas-and-power-ceiling
files:
  - src/combat/balance/defence.js
  - src/combat/core/playerDoor.js
  - src/characters/playerEntity.js
  - src/combat/blowTaken.js
  - src/combat/abilities/racialIdentity.js
  - src/combat/formulas.js
  - src/items/lootPowers.js
  - tools/combatAudit/staEhp.mjs
  - tools/combatAudit/staProbes.mjs
routes: []
tables: []
replacesBible: []
related:
  - power-ceiling-overview
  - damage-packet-and-foe-door
  - player-survival-guard-death-boons-and-saved-cooldowns
invariants:
  - "`guardComposite` (`src/combat/balance/defence.js`) bends the product of a player's guards on -ln(keep) with `hyperbolicAboveKnee`: whole down to a keep of 0.40, never under `GUARD_FLOOR` 0.15 (owner decision D2: 15% of the mitigated blow)."
  - "`applyPlayerDamage` (`src/combat/core/playerDoor.js`) floors the composite of the formula tail's guards (shield-block share, racial guard: noted by `formulas.js` through `noteTailGuard`), what `playerDamageMods` let through (guard registries, Bulwark) and the evasions' chance (`registerPlayerBlowEvasion(name, fn, chanceOf)`), as expected value."
  - "Order: evasion roll, `playerDamageMods`, `guardFloor`, hit caps (`registerPlayerBlowCap`: Unyielding), Shield pool. `guardFloor` only raises a blow; a mod returning 0 is a veto the floor does not lift."
  - "Dawnward and the Raven's evasion are a loot evasion (`lootEvade`, chance `lootEvadeChance`: Dawnward one blow in `charges + 1`); `registerBlowTakenMod(name, fn, { guard: true })` marks the tail guards (`blowTakenGuardScale`)."
traps:
  - "A new evasion that registers without `chanceOf` is not counted by the floor: its blows land as if it did not exist, so the expected keep can drop under 15%."
  - "A new percentage guard belongs in `playerDamageMods` (with `guardRoom`) or as a guard `blowTaken` registrant; a reduction applied elsewhere escapes the floor."
dfu: []
tags:
  - combat
  - defence
  - guard
  - r4
---

# Defence: Guard Floor (R4.1)

Fix plan R4.1 (13 WP-21 defence half, STA-03): every guard multiplies and the composite passes one smooth floor.

- **Numbers:** `DEFENCE.GUARD` in `defence.js`, shown by `balanceConfig.js`.
- **Door:** `guardFloor(dmg, guarded, tail, evade)` raises a blow so that tail x guards x (1 - evade) reads `guardComposite` of itself; a blow that is not evaded carries the floor's share of the evaded ones.
- **Proof:** `staEhp.mjs` writes `guardKeepRaw` / `guardKeep` per build with every guard and evasion at its top (raw 3.0-3.4%, floored ~19.6-19.8%, PASS line); `staProbes.mjs` `STA-guard-floor` runs the stack through `hurtPlayer`, `STA-cap-after-floor` the order.
