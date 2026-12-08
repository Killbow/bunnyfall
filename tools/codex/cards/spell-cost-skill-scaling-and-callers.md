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
  - "`pricedAtLevel` (`src/magic/spellcost.js`) applies to all non-starter player casts (`CAST_COST_FLOOR` starter spells excluded via `spell.minimumCastingCost`); `isCustomPriced` (`Boolean(spell?.rri) === false` and `custom === true || index < 0`) separates custom spells from stock `SPELLS.STD` and `rri` records."
  - "`effectiveSpellLevel(spell, level)` clamps the evaluation level to `spell.maxScalingLevel` (`>= 1`) in `rawCastCost`, `applySpell` (`src/magic/effects.js`), `hostMagic.js`, and `necroCast` (`src/magic/bunnySpellEngine.js`)."
  - "Delivered-point custom spells (`deliveredPriceKey` in `src/combat/balance/spells.js`: `4,0..2`, `10,0..9`, `1,0..2`, `18,255`) price from `deliveredGold` with monotonic `base28Rate(realLv)` (`6.80`, `5.50`, `4.50`, `3.75`, `3.10` for Lv 1..5 to `2.80` at Lv 9, then `25.2 / min(L, 15)` at 90% Live with no post-30 taper) clamped at `flatRate = FLAT_POINT_SHARE * c.A` (`FLAT_POINT_SHARE = 0.50`), `DOT_DELAY_MULT = 0.80` and `DOT_DUR_EXP = 0.45` on `1,0..2` (`overTimeFactor` clamps ramped `n` to `RAMP_MIN_ROUNDS = 5`), and `REGEN_DELAY_MULT = 8 / 28` and `REGEN_DUR_EXP = 0.85` on `18,255` with `REGEN_MIN_ROUNDS = 5` in `spellMaker.js` (`blankEffectSettings`, `spinnerRange`, and `editedEffectCost`); DoT and Regenerate cap at `60` rounds and Hard CC (`0,255`, `19,255`) at `24` rounds."
  - "Non-delivered effects (`propComponent` in `customEffectCost`: stock Shield `35,255`, built-in made spells via `isBuiltInMadeSpell` with `builtIn: true` and reserved `-1000..-1099` / `<= -45000`, Chance capped at `50%` on `20,255` and `100%` otherwise, and Necromancy `57..63,255` including fixed `58,255`, `59,255`, and `61,255`) keep `LEVEL_PRICE_REF = 20`, `POST_30_TAPER = 0.35` past level 30, `SHIELD_LEVEL_PRICE = 0.9` on stock and ready-made Shields, and proportional `maxScalingLevel` scaling (`cRaw / rRaw`); custom capped effects floor per-effect against the equivalent flat cost of the capped output inside `customEffectCost` (`editedEffectCost` and `rawCastCost` match per effect without a spell-sum floor), while capped stock spells enforce `CAP_COST_FLOOR_SHARE = 0.20`."
  - "Buyer-level Scribe Gold (`scribeGoldFromCastGold`: 100% of uncapped buyer-level cast gold, `ceil(G - 1e-9)`) prices custom spells at the buyer's level (`<= Live` across all corpus spells); `editedEffectCost` accepts `rangeType` (forwarded by `EffectSettingsEditorWindow`) to match `rawCastCost`."
  - "Uncapped stock and RRI spells keep `classicCastCost` (`<= Live` everywhere) with `buyGold = max(CAST_COST_FLOOR, classic.sp) * 4`, scaling mana down proportionally (`capped.spSum / uncapped.spSum`, floored at `CAST_COST_FLOOR`) when capped below `realLevel`; `spellBuyGold` (`src/ui/spellbookWindow.js`) keeps at least four times classic SP alongside trade modifiers and `chapterPriced`; enemy casts keep DFU's `effectCost`."
  - "`duplicateWeights` weighs a spell's second and later `35,255` Shields at 0 (`SHIELD_DUPLICATE_WEIGHT`), so they add and cost nothing, and uses `0.5^i` otherwise; `rawCastCost` applies `SOUL_LANCE_TRAP_WEIGHT = 0.20` to Soul Lance's `Soul Trap` rider (`path === 'soulbinder'`)."
  - "`calculateCastCost`: cost mods run first, together take at most `COST_CUT_MOST` (50) percent off uniformly across all pools, then `CAST_COST_FLOOR` (5) applies; only a free cast goes under it."
  - "`applySpell` lands repeated effects (including DoT and Regenerate ticks) at `duplicateWeights` (`0.5^i`), keying `1,0`, `1,1`, `1,2`, and `regenerate` by `#slot` so 1-point tweaks cannot bypass `dupWeight`; `spellPowerMult` passes potency, spell power, and `castEfficiency` (`raw / paid`) through `sustainedComposite` and divides `eff` back out."
  - "`spellPierce` sums every registered pierce source and returns at most `PIERCE_MOST` (25) points."
  - "`refundRepricedSpells` (`src/magic/spellRefund.js`, called by `restorePlayer` on load) pays back `legacyScribeGold` for every scribed spell (`isScribedSpell` excluding `builtIn`, `discipline`, `path`, `tag`) whose cast price rose, once per character (`spellRefundEpoch`)."
traps:
  - "`classicCastingCost` (enchantment points) still uses `skillScaledCost` with the online `100 / skill` rule past 100."
  - "Method D in `spellMaker.js` and `wire.js` enforces `magnitudeBaseLow <= magnitudeBaseHigh`, `magnitudeLevelBase <= magnitudeLevelHigh`, `magnitudeBaseHigh + 4 * magnitudeLevelHigh <= 500`, `durationBase + durationMod <= 120`, `<= 100` classic caps on Drain/Fortify/Heal Attribute/Summons, `durationBase <= 60` on Hard CC, DoT (`1,0..2`), Regenerate (`18,255`), Wall of Earth, and Decoy, and `durationBase >= 5` when `ramp === true` on `1,0..2`."
dfu: []
tags:
  - "magic"
  - "spell-cost"
  - "skills-past-100"
  - "balance"
---

# Spell Cost: Level Pricing, Floor After Mods, and Callers

Player spells share `pricedAtLevel` in `rawCastCost` using `effectiveSpellLevel(spell, level)` and constants in `src/combat/balance/spells.js` (`SPELL_ECONOMY`), splitting delivered custom spells, non-delivered custom/built-in spells, and stock/RRI records.

- **Delivered vs. non-delivered pricing:** Custom spells in `4,0..2`, `10,0..9`, `1,0..2`, and `18,255` use `FLAT_POINT_SHARE = 0.50` (`10 g/pt` flat floor on Bolts/Heals), smooth monotonic `base28Rate` (`Lv 1..9` relief to `90%` Live, no post-30 taper, capped at `flatRate`), `0.80 * rounds^0.45` on DoTs, and `(8 / 28) * rounds^0.85` on Regenerate (`REGEN_MIN_ROUNDS = 5`). `madeShieldGold` prices made Shield points and rounds (`60 / 28`, `8 / 28` of `base28Rate`; flat at level 15's). Non-delivered effects (stock Shields, Chance, Utility, Necromancy, `isBuiltInMadeSpell`) keep `propComponent` (`LEVEL_PRICE_REF = 20`, `POST_30_TAPER = 0.35`, `SHIELD_LEVEL_PRICE = 0.9`). Capped custom effects floor per-effect at equivalent flat cost (`min(uncap, max(capped, flatEquiv))`).
- **Stock, RRI, and Scribe Gold:** Stock (`SPELLS.STD`) and RRI spells keep `classicCastCost` uncapped with `4 * classic.sp` buy gold and proportional `maxScalingLevel` scaling down to `CAP_COST_FLOOR_SHARE = 0.20` (cloning on cap edit via `editBookSpell`). Custom spells use buyer-level cast gold (`scribeGoldFromCastGold`, `<= Live`).
- **Enemy and starter spells:** Starter spells (`minimumCastingCost`) pay `CAST_COST_FLOOR` (`5` SP) with classic effect gold; enemy casts keep DFU's `effectCost` (skill capped at 100).
- **Order and callers:** Raw price, cost mods (at most 50% cut), ceil, floor 5, free-cast hook. `applySpell`, `hostMagic.js`, and `necroCast` evaluate at `effectiveSpellLevel`, apply `duplicateWeights`, and pass `raw` for `sustainedComposite`. Callers: `hostMagic.js`, `spellMaker.js`, `spellMakerWindow.js`, `spellbookWindow.js`, `bunnySpellEngine.js`, `enemyCasting.js`, `absorption.js`, and `enchantments.js`.
