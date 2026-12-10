---
slug: pcaao-hit-damage-and-condition-bands
title: "PCAAO Hit Chance, Weapon Damage, and Condition Bands"
domain: combat
kind: subcard
parent: pcaao-combat-overhaul-overview
files:
  - src/combat/pcaao.js
  - src/combat/clawMetal.js
  - src/combat/playerWeapon.js
  - src/mods/rrRealism.js
  - src/combat/balance/offence.js
routes: []
tables: []
replacesBible:
  - "05-Combat/Physical-Combat-Overhaul.md"
related:
  - pcaao-combat-overhaul-overview
  - balance-arc-overview
  - balance-arc-lycanthropy-and-vampirism
  - combat-formulas-and-power-ceiling
invariants:
  - "`pcaaoSuccessfulHit` clamps final hit chance to `PCAAO_HIT_CHANCE_MIN = 3` through `PCAAO_HIT_CHANCE_MAX = 97` in both directions."
  - "`pcaaoDamageModifier` equals `floor((STR - 50) / 10)`, and `pcaaoWeaponToHit` equals `materialModifier * 2 + 2` (giving Daedric `+14` rather than stock `+60`)."
  - "The defender's Dodging subtracts `pcaaoDodgeToHit` (`trunc(s / 2)` to 100, then `0.28` a point bending towards 90 in all, R3.4); since R4.2 Dodging and Agility also make a landed enemy blow glance (`src/combat/glance.js`, weight-gated); against a player, Dodging cannot push an elite, staff boss, Sifrit or relay stand-in under 50%."
  - "A player striker adds `lowSkillToHit(skill)` (`src/combat/balance/offence.js`, R3.3) after `ceil(skill * 1.5)`; enemies do not."
  - "Every striker computes skill to-hit as `ceil(skill * 1.5)` and rolls critical strike at `pcaaoCritChance` = `crit / (4 - luckTerm)`, `pcaaoLuckTerm` continuous and clamped to -2..2 (divisor 2..6), at most `OFFENCE.CRIT.chanceMost` 60% (R3.2, D3); the multiplier is `pcaaoCritMultiplier` (x2.0 at 100, bending towards x2.8), and a critical on an opened blow adds its bonus into the opening pool (`criticalOpening`). `combatStats.criticalModel` reads the same two functions."
traps:
  - "In `pcaaoArmorToHit`, players use `100 + entityEnchantArmorMod - entityArmorPoints` (the stock core's enchant sign; since F1 the fold points only on a part with no piece worn), class enemies use flat `60`, and monsters read the struck slot in `armorValues`."
  - "Unarmed class enemies throw the fist roll from their own Hand-to-Hand plus `damageModifier`; monsters keep their attack spans."
  - "Career rules (skeletal halving, silver double) apply to monsters only (`isMonster`): a class enemy sharing a career index (Barbarian 15, Acrobat 9, Ranger 14) takes neither. The skeletal test is the shared registry `isSkeletalTarget` (formulas.js), as in the stock core: the Skeletal Warrior 15 or an Enemy Expansion `isSkeletal` kind. Blunt weapons are halved too: DFU tests a `0x10` flag no weapon carries (MEL-14, preserved from DFU)."
  - "`pcaaoBonusOrPenaltyByEnemyType` draws its career bonus and adds the term only to a blow that landed; the stats card (`combatStats.js`) adds its mean (`pcaaoEnemyTypeMean`, MEL-15)."
  - "`revenantFeud.js` `SILVER_DOUBLED_KINDS` mirrors `SILVER_DOUBLED_CAREERS` plus the Skeletal Warrior (Silver-scarred is learned only by those kinds); change both together."
  - "When `equipmentDamageEnhanced` is off, `pcaaoAlterDamageBasedOnWepCondition` returns unmodified `1.0x` damage at `>= 76%` condition while preserving worn penalties below `76%`."
  - "In `rrAdjustWeaponHitChanceMod` (`src/mods/rrRealism.js`), the `> 8000` ms bow draw branch sits unreachable behind `> 5000` ms to preserve upstream parity."
dfu:
  - Assets/Scripts/Game/Formulas/FormulaHelper.cs
  - Assets/Scripts/Game/WeaponManager.cs
tags:
  - pcaao
  - hit-chance
  - critical-strike
  - silver
  - condition
  - archery
---

# PCAAO Hit Chance, Weapon Damage, and Condition Bands

`src/combat/pcaao.js` replaces stock hit-location weights, material accuracy, strength bonuses, silver multipliers, and weapon condition bands while integrating with `src/combat/playerWeapon.js` and `src/mods/rrRealism.js`.

- **Hit Locations, Accuracy, and Armor Target (`src/combat/pcaao.js`):** `PCAAO_BODY_PARTS` is a 20-slot hit table (head `1` slot, feet `2`, legs `4`). `pcaaoWeaponToHit` scales weapon accuracy to `materialModifier * 2 + 2` (`+14` for Daedric instead of stock `+60`), and `pcaaoSuccessfulHit` clamps final hit chance to `PCAAO_HIT_CHANCE_MIN = 3` through `PCAAO_HIT_CHANCE_MAX = 97`. In `pcaaoArmorToHit`, players use `100 + entityEnchantArmorMod - entityArmorPoints` (the stock core's enchant sign), class enemies use flat `60`, and monsters read `armorValues` on the struck slot. For shared `ceil(skill * 1.5)` and `crit / (4 - luckTerm)` striker rolls, see `balance-arc-overview`.
- **Damage, Silver, Condition Bands, and Draw Time (`src/combat/pcaao.js`, `src/combat/playerWeapon.js`, `src/mods/rrRealism.js`):** `pcaaoDamageModifier` equals `floor((STR - 50) / 10)` and applies twice on bows and two-handed weapons; unarmed class enemies roll their fists as players do. `SILVER_DOUBLED_CAREERS` (`[9, 18, 23, 28, 19, 14, 30]`: Werewolf, Ghost, Wraith, Vampire, Mummy, Wereboar, and Vampire Ancient; monsters only) take double damage from silver unless `silverDoubles` vetoes it, while skeletal monsters (`isSkeletalTarget`, MEL-13) halve every weapon (MEL-14). `pcaaoAlterDamageBasedOnWepCondition` scales blades by `1.3x` (`>= 92%`), `1.1x` (`76-91%`), `0.85x`, `0.7x`, `0.45x`, and `0.25x` (`<= 5%`), returning `1.0x` at `>= 76%` when `equipmentDamageEnhanced` is off. The release draw (`m.drawMs`, R5.4) feeds `weaponAnimTime` into `rrAdjustWeaponHitChanceMod`, where the `> 8000` ms branch sits unreachable behind `> 5000` ms.
