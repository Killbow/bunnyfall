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
  - "src/magic/bunnySpellEngine.js"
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
  - "`pricedAtLevel` (`src/magic/spellcost.js`) applies uniformly to all non-starter player casts (`CAST_COST_FLOOR` starter spells excluded via `spell.minimumCastingCost`) across `SPELLS.STD`, RRI, ready-made, and custom records."
  - "`effectiveSpellLevel(spell, level)` clamps the evaluation level to `spell.maxScalingLevel` (`>= 1`) in `rawCastCost`, `applySpell` (`src/magic/effects.js`), `hostMagic.js`, and `necroCast` (`src/magic/bunnySpellEngine.js`)."
  - "`customEffectCost` prices directly from `EFFECT_COST_TABLE` using `LEVEL_PRICE_REF = 20` and `POST_30_TAPER = 0.35` past level 30, keeps `0` duration-times-magnitude on DoTs (`1,0..2`), weights Regenerate (`18,255`) by `pDur^REGEN_DUR_EXP` (`0.80`) up to `REGEN_MAX_ROUNDS = 60`, caps DoTs at `DOT_MAX_ROUNDS = 60` and Hard CC (`0,255` and `19,255`) at `HARD_CC_MAX_ROUNDS = 24` (a base duration past the limit is priced at the limit), prices chance by landed chance (`50%` cap on `20,255`, `100%` otherwise), smooths Necromancy `57..63,255`, prices the per-level part of an effect held by a `maxScalingLevel < 20` as flat points, never above the classic price (`capPricesBelowRef` and `capRemovesStep`; a cap that removes no level step prices the same as the spell without one), prices the Spell Maker's per-effect label the same way (`editedEffectCost`, gold at the reference level), and prices unified scribe/shop gold from `SCRIBE_REF_LEVEL = 30` at skill 100 (`SCRIBE_GOLD_FLOOR = 50`)."
  - "`duplicateWeights` uses `0.25^i` (`SHIELD_DUPLICATE_WEIGHT`) on `35,255` Shields and `0.5^i` otherwise, and a Shield pays `SHIELD_LEVEL_PRICE = 0.9` of its level-scaled price, never under its classic price; `rawCastCost` applies `SOUL_LANCE_TRAP_WEIGHT = 0.20` to Soul Lance's `Soul Trap` rider (`path === 'soulbinder'`)."
  - "Shop purchases (`src/ui/spellbookWindow.js` `spellBuyGold`) use `rawCastCost(spell, entity).gold`, never below four times a stock spell's classic cast cost (`calculateCastCost(..., { classic: true })`), alongside Witches' Festival, Mercantile, building quality, and `chapterPriced`; enemy casts keep DFU's `effectCost` (per-effect trunc)."
  - "`calculateCastCost`: cost mods run first, together take at most `COST_CUT_MOST` (50) percent off uniformly across all pools, then `CAST_COST_FLOOR` (5) applies; only a free cast goes under it."
  - "`applySpell` lands repeated effects (including DoT and Regenerate ticks) at `duplicateWeights` (`0.5^i`), keying `continuousDamage` and `regenerate` by `#slot` so 1-point tweaks cannot bypass `dupWeight`; `spellPowerMult` passes potency, spell power, and `castEfficiency` (`raw / paid`) through `sustainedComposite` and divides `eff` back out."
  - "`spellPierce` sums every registered pierce source and returns at most `PIERCE_MOST` (25) points."
  - "`refundRepricedSpells` (`src/magic/spellRefund.js`, called by `restorePlayer` on load) pays back `legacyScribeGold` for every scribed spell whose cast price rose, once per character (`spellRefundEpoch`)."
traps:
  - "`classicCastingCost` (enchantment points) still uses `skillScaledCost` with the online `100 / skill` rule past 100."
  - "Method D in `spellMaker.js` and `wire.js` enforces `magnitudeBaseHigh + 4 * magnitudeLevelHigh <= 500`, `durationBase + durationMod <= 120`, `<= 100` classic caps on Drain/Fortify/Heal Attribute/Summons, and `durationBase <= 60` on Hard CC, Wall of Earth, and Decoy."
dfu: []
tags:
  - "magic"
  - "spell-cost"
  - "skills-past-100"
  - "balance"
---

# Spell Cost: Level Pricing, Floor After Mods, and Callers

Player spells and custom spells share unified Rebalance pricing in `rawCastCost` using `effectiveSpellLevel(spell, level)` and constants in `src/combat/balance/spells.js` (`SPELL_ECONOMY`).

- **Unified pricing and shop/scribe gold:** `pricedAtLevel` routes every non-starter player cast and shop purchase (`index >= 0`, RRI, ready-made, and custom records alike) through `customEffectCost` (`LEVEL_PRICE_REF = 20`, `POST_30_TAPER = 0.35`, `REGEN_DUR_EXP = 0.80`), with unified scribe/shop gold computed at `Lv 30 / Skill 100` (`scribeGoldFromRefSp`, `50g` floor). A stock spell (`isCustomPriced` false) never costs less sp or gold than its classic price.
- **Enemy and starter spells:** Starter spells (`minimumCastingCost`) pay the `CAST_COST_FLOOR` (5 SP, `scribeGoldFromRefSp(5)` gold); enemy casts keep DFU's `effectCost` with the skill term clamped at 100.
- **Order:** raw price, cost mods (combined cut at most 50%), round up, floor 5, free-cast hook.
- **Landing parity:** `applySpell`, `hostMagic.js`, and `bunnySpellEngine.js` (`necroCast`) evaluate duration, chance, and magnitude at `effectiveSpellLevel`, apply `duplicateWeights` across slots (including DoT and Regenerate ticks), and pass `raw` on the cast record so cost cuts join `sustainedComposite`.
- **Callers:** `hostMagic.js`, `spellMaker.js`, `spellbookWindow.js`, `bunnySpellEngine.js`, `enemyCasting.js` (`portMods: false`), `absorption.js`, and `enchantments.js`.
