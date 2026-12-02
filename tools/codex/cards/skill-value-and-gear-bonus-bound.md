---
slug: skill-value-and-gear-bonus-bound
title: "Skill Value: Soft Cap and the Skill Curve"
domain: characters
kind: subcard
parent: classic-systems-spine-overview
files:
  - src/characters/skills.js
  - src/characters/skillSoftcap.js
  - src/characters/entityMods.js
  - src/magic/enchantments.js
  - src/combat/balance/offence.js
  - src/combat/pcaao.js
  - src/combat/formulas.js
routes: []
tables: []
replacesBible: []
related:
  - classic-skill-advancement-and-leveling-order
  - martial-weapon-scaling-past-100
  - arcane-school-potency-past-100
  - combat-formulas-and-power-ceiling
invariants:
  - "`skillValue` = `skillCurve(effectiveSkill(masterCapped(permanent)) + skillModOf)` (the identity mentor step went in R7, STA-09); `skillOverrides` short-circuit it."
  - "`skillCurve` (R3.4, owner decision D1 Option A) is `floor(hyperbolicAboveKnee(v, 140, 60))` (`OFFENCE.SKILL`, `src/combat/balance/offence.js`): whole up to 140, bending towards 200, never decreasing. Lawful gear and folds reach 196."
  - "`skillModOf` sums the enchant `skillMods`, active `racialOverride` skill mods and the `_mods.skills` folds (Firmament, heirloom, sets, Rare lines), unbounded: the curve bounds the sum. Penalties are not bounded."
  - "Per-consumer bounds (R3.4): Dodging is `-trunc(s / 2)` to 100, then `0.28` a point bending towards `-90` (`pcaaoDodgeToHit`), and cannot push an elite, staff boss, Sifrit or relay stand-in under 50% to hit (`OFFENCE.DODGE.bossHitFloor`); language pacification stops at 65% (`OFFENCE.PACIFY_MOST`, bosses are `pacifyImmune`); crit and Hand-to-Hand bound themselves (R3.2, R3.3). Running has no bound of its own (D11b)."
  - "`displaySkillValue` and `realSkillValue` add the same `skillModOf`; `trainedSkillValue` is the master-capped permanent value without it. `skillValueText` shows the total, then `(trained)` when `skillModOf` changes it (else `(real)` when the master cap hides points), and, when the soft cap or the curve makes the formulas use less, ` / effective`. The Skills page bar (`enhancedMenu.js` `skillMeter`) fills gold to the trained value, silver (`px-boost`) for a boost, dim red (`px-drain`) for a penalty."
traps:
  - "`climbedSkill` (skillSoftcap.js) stays gear-free: potency and mastery read the earned skill only."
  - "Rows that are dead above 100 (Backstabbing, Lockpicking, online Mercantile) stay dead: the curve bounds, it adds no reward. `tools/combatAudit/xvOver100.mjs` (`summary.r34`) checks every runaway row bounded and none decreasing."
dfu: []
tags:
  - skills
  - softcap
  - enchantments
---

# Skill Value: Soft Cap and the Skill Curve

Every skill consumer reads `skillValue` in `src/characters/skills.js`: crit chance and multiplier, Dodging, hand-to-hand
damage, pacification, run speed, cast cost and prices. The earned skill passes the master cap (200 for a mastered
skill) and the soft cap (`effectiveSkill`, 200 -> 140). Gear and folds then add on top, and the sum passes one curve:
whole to 140, then bending towards 200 (fix plan R3.4, replacing R1's +40 bound). Before R1, 25 enchanted and Rare
pieces reached 975 effective skill (STA-14, STA-17).
