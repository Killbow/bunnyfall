---
slug: skill-value-and-gear-bonus-bound
title: "Skill Value: Soft Cap and the Gear Bonus Bound"
domain: characters
kind: subcard
parent: classic-systems-spine-overview
files:
  - src/characters/skills.js
  - src/characters/skillSoftcap.js
  - src/characters/entityMods.js
  - src/magic/enchantments.js
routes: []
tables: []
replacesBible: []
related:
  - classic-skill-advancement-and-leveling-order
  - martial-weapon-scaling-past-100
  - arcane-school-potency-past-100
invariants:
  - "`skillValue` = `effectiveSkill(mentored(masterCapped(permanent)))` + `skillModOf`; `skillOverrides` short-circuit it."
  - "`skillModOf` sums the enchant `skillMods`, active `racialOverride` skill mods and the `_mods.skills` folds (Firmament, heirloom, sets, Rare lines), bounded above at `SKILL_BONUS_MAX` (40). Penalties are not bounded. The effective ceiling is 140 + 40 = 180."
  - "`displaySkillValue` and `realSkillValue` add the same bounded `skillModOf`; `skillValueText` shows the permanent value and, when the soft cap makes the formulas use less, ` / effective`."
traps:
  - "`climbedSkill` (skillSoftcap.js) stays gear-free: potency and mastery read the earned skill only."
  - "The +40 bound is the R1 interim of owner decision D1. R3 replaces it with one curve in `skillValue` plus per-consumer bounds."
dfu: []
tags:
  - skills
  - softcap
  - enchantments
---

# Skill Value: Soft Cap and the Gear Bonus Bound

Every skill consumer reads `skillValue` in `src/characters/skills.js`: crit chance and multiplier, Dodging, hand-to-hand
damage, pacification, run speed, cast cost and prices. The earned skill passes the master cap (200 for a mastered
skill) and the soft cap (`effectiveSkill`, 200 -> 140). Gear and folds then add at most +40 in all. Before this
bound, 25 enchanted and Rare pieces reached 975 effective skill (fix plan S3a.6, STA-14, STA-17).
