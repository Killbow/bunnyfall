---
slug: defence-guard-floor-and-glance
title: "Defense: Guard Floor, Armor Curve and Glance (R4.1-R4.2)"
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
  - src/combat/glance.js
  - src/combat/pcaao.js
  - tools/combatAudit/characterScaling.mjs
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
  - consumables-and-world-harm
invariants:
  - "`guardComposite` (`src/combat/balance/defence.js`) bends the product of a player's guards on -ln(keep) with `hyperbolicAboveKnee`: whole down to a keep of 0.40, never under `GUARD_FLOOR` 0.15 (owner decision D2: 15% of the mitigated blow)."
  - "`applyPlayerDamage` (`src/combat/core/playerDoor.js`) floors the composite of the formula tail's guards (shield-block share, racial guard: noted by `formulas.js` through `noteTailGuard`), what `playerDamageMods` let through (guard registries, Bulwark) and the evasions' chance (`registerPlayerBlowEvasion(name, fn, chanceOf)`), as expected value."
  - "Order: gate veto (`gateVetoed`), evasion roll, `playerDamageMods`, `guardFloor`, hit caps (`registerPlayerBlowCap`: Unyielding), spell Shield (`abilityPool` unset), ability Shield (`abilityPool` set), and health. The spell Shield is charged `spellShieldCost`: the guarded blow, but at least `DEFENCE.SPELL_SHIELD_LEAST_SHARE` (half) of the unguarded blow, which `notePreShieldKeep` recovers from the armor, racial, and block keeps; the guarded blow reaches health in the share the Shield did not cover. `guardFloor` only raises a blow; a mod returning 0 is a veto the floor does not lift."
  - "R4.2: against a player, `pcaaoArmorDamageReductionWithWeapon` / `WithUnarmed` pass the rows' keep through `armourKeepCurve` (whole to 0.55, bending towards 0.25: end-game plate 0.19 -> 0.35). Foes keep the rows."
  - "R4.2: the formula tail's first term (`glanceBlow`, `src/combat/glance.js`) turns a non-player's landed blow on a player into a glance (25% lands) with `glanceChance(Dodging, AGI, wornArmourKg)`: `0.44 x reflex x (1 - kg / 28)`, reflex whole to Dodging 100 + AGI 100 and bent past it (at most 0.55)."
  - "F1 (owner decision M4, STA-10 / EQP-07): a player's fold armour points (`entityMods` `armorParts`: Firmament `armor`, set, affix and heirloom lines) add to the struck piece's own armour value before `pcaaoArmorMaterialIdentifier(armor, points)` reads the row (`pcaaoFoldArmourPoints`), so they pass the armour curve and the guard floor; on a covered part they leave `pcaaoArmorToHit`, on a bare part they stay on it. Shield rows stay material-only."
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

# Defense: Guard Floor, Armor Curve and Glance

Fix plan R4.1 (STA-03): every guard multiplies and the composite passes one smooth floor. R4.2 (13 C4, STA-02): heavy armor keeps ~35%, and Dodging/Agility glance, gated by armor weight.

- **Numbers:** `DEFENCE` in `defence.js`, shown by `balanceConfig.js`.
- **Floor function:** `guardFloor(dmg, guarded, tail, evade)` raises a blow so that tail x guards x (1 - evade) reads `guardComposite` of itself; a blow that is not evaded carries the floor's share of the evaded ones.
- **Proof:** `staEhp.mjs` writes `guardKeepRaw` / `guardKeep` per build (raw 3.0-3.4%, floored ~19.7%) and the glance columns (end light glances ~25% of landed blows); `characterScaling.mjs` `pcaaoKeepVsIronSword` (plate L40 0.35) and `glanceChance`; `staProbes.mjs` `STA-guard-floor`, `STA-cap-after-floor`, `STA-glance`, `STA-armour-curve`, `STA-fold-armour`; `staEhp.mjs` build `light+fold20` (F1).
