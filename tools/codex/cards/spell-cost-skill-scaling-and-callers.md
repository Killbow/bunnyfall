---
slug: "spell-cost-skill-scaling-and-callers"
title: "Spell Cost: Level Pricing, Floor After Mods, and Callers"
domain: "magic"
kind: "overview"
parent: null
files:
  - "src/magic/spellcost.js"
  - "src/combat/balance/spells.js"
  - "src/magic/spellPower.js"
  - "src/magic/effects.js"
  - "src/magic/hostMagic.js"
  - "src/magic/spellMaker.js"
  - "src/characters/enemyCasting.js"
  - "src/magic/absorption.js"
  - "src/magic/enchantments.js"
  - "src/magic/spellRefund.js"
routes: []
tables: []
replacesBible:
  - "01-Overview/bugs/Field-Bugs-2026-10-12c.md"
related:
  - "arcane-school-potency-past-100"
  - "arcane-path-passives-and-signature-riders"
  - "magic-bundles-and-reflection-quirks"
  - "enemy-expansion-encounters-spells-and-combat-hooks"
invariants:
  - "`pricedAtLevel` (`src/magic/spellcost.js`) applies only to player casts of custom records with `index < 0`, `Boolean(spell.rri) === false`, and `Boolean(spell.minimumCastingCost) === false`, keeping renamed stock `SPELLS.STD` and `RRI` spells on `effectCost`."
  - "`effectiveSpellLevel(spell, level)` clamps the evaluation level to `spell.maxScalingLevel` (`>= 1`) in both `rawCastCost` and `applySpell` (`src/magic/effects.js`) as well as `hostMagic.js`."
  - "`customEffectCost` prices per-level terms against `LEVEL_PRICE_REF = 30`, shapes weighted direct gold via `shapeDirectGold`, scales DoT (`dotRoundFactor`), Regenerate (`regenRoundFactor`), and long buffs (`buffDurationSurcharge` past 120 rounds), and prices uncapped scribe gold via `scribeGoldFromRefSp` at skill 100."
  - "SPELLS.STD records and enemy casts keep DFU's `effectCost` (per-effect trunc), with the skill term clamped at `SPELL_COST_SKILL_REFERENCE = 100` on both lanes."
  - "`calculateCastCost`: cost mods run first, together take at most `COST_CUT_MOST` (50) percent off, then `CAST_COST_FLOOR` (5) applies; only a free cast goes under it."
  - "`applySpell` lands repeated effects (including Regenerate ticks) at `duplicateWeights` (`0.5^i`); `spellPowerMult` passes potency, spell power, and `castEfficiency` (`raw / paid`) through `sustainedComposite` and divides `eff` back out."
  - "`spellPierce` sums every registered pierce source and returns at most `PIERCE_MOST` (25) points."
  - "`refundRepricedSpells` (`src/magic/spellRefund.js`, called by `restorePlayer` on load) pays back `legacyScribeGold` for every scribed spell whose cast price rose, once per character (`spellRefundEpoch`)."
traps:
  - "`classicCastingCost` (enchantment points) still uses `skillScaledCost` with the online `100 / skill` rule past 100."
  - "`shapeDirectGold`, `dotRoundFactor`, `regenRoundFactor`, and `buffDurationSurcharge` are strictly monotone, with no hidden duration auto-clamps."
dfu: []
tags:
  - "magic"
  - "spell-cost"
  - "skills-past-100"
  - "balance"
---

# Spell Cost: Level Pricing, Floor After Mods, and Callers

Custom spells cast by players scale by output at `effectiveSpellLevel(spell, level)` using parameters in `src/combat/balance/spells.js` (`BALANCE.SPELLS`).

- **Made spells and scribe gold:** `rawCastCost` routes player custom records (`index < 0`, non-RRI) through `customEffectCost` (`LEVEL_PRICE_REF = 30`), shaping direct-effect gold with `shapeDirectGold`, ramping DoT, Regenerate, and long-buff durations past 120 rounds, and computing uncapped Spell Maker gold from skill-100 reference mana (`scribeGoldFromRefSp`).
- **Standard and RRI spells:** `effectCost` keeps DFU's coefficients and truncation, with the skill term clamped at 100 on both lanes.
- **Order:** raw price, cost mods (combined cut at most 50%), round up, floor 5, free-cast hook.
- **Landing parity:** `applySpell` and `hostMagic.js` evaluate duration, chance, and magnitude at `effectiveSpellLevel`, apply `duplicateWeights` across slots (including Regenerate ticks), and pass `raw` on the cast record so cost cuts join `sustainedComposite`.
- **Callers:** `hostMagic.js`, `spellMaker.js`, `enemyCasting.js` (`portMods: false`), `absorption.js`, and `enchantments.js`.
