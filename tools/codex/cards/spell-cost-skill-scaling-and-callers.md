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
  - "A player's cast of a `custom` record (not `minimumCastingCost`) is priced by `customEffectCost` at the caster's current level, every cast: each per-level part costs `max(B * plus / per, B * plus * floor(level / per) / LEVEL_PRICE_REF)` gold, unrounded; per-round effects (`PER_ROUND_KEYS`) pay their magnitude once per round; repeats pay `duplicateWeights` (0.5^i); the sp sum is rounded up once."
  - "SPELLS.STD records and enemy casts keep DFU's `effectCost` (per-effect trunc), except that every spell prices as at skill 100 past 100 on both lanes."
  - "`calculateCastCost`: cost mods run first, together take at most `COST_CUT_MOST` (50) percent off, then `CAST_COST_FLOOR` (5) applies; only a free cast goes under it."
  - "`applySpell` lands a repeated effect's magnitude and chance at its duplicate weight; `spellPowerMult` multiplies potency, spell power and the cast's `castEfficiency` (`raw / paid`) through the sustained composite and divides the efficiency back out."
  - "`spellPierce` sums every registered pierce source and returns at most `PIERCE_MOST` (25) points (R3.7, MAG-16)."
  - "R3 migration (D7): `refundRepricedSpells` (`src/magic/spellRefund.js`, called by `restorePlayer` on load) pays back `legacyScribeGold` for every scribed spell whose cast price rose, once per character (`spellRefundEpoch` in the save; a snapshot without it writes the epoch)."
traps:
  - "`classicCastingCost` (enchantment points) still uses `skillScaledCost` with the old online rule past 100."
  - "A bigger made spell is never cheaper per point, so 'most efficient' picks need an sp budget."
dfu: []
tags:
  - "magic"
  - "spell-cost"
  - "skills-past-100"
  - "balance"
---

# Spell Cost: Level Pricing, Floor After Mods, and Callers

Fix plan R3.5 (owner decisions D5, D6) priced made spells by what they give at the caster's level. The numbers live in
`src/combat/balance/spells.js` (`BALANCE.SPELLS`).

- **Made spells:** `rawCastCost` sends a player's `custom` record through `customEffectCost`; the Spell Maker label
  (`editedEffectCost`) and gold price read the same function, so a spell made at level 10 costs more at level 30.
- **Standard spells:** `effectCost` keeps DFU's coefficients and truncation, with the skill term held at 100.
- **Order:** raw price, cost mods (combined cut at most 50%), round up, floor 5, free-cast hook.
- **Damage side:** duplicate weights in `applySpell`; the cast record carries `raw` (hostMagic `newCast`) so cost cuts
  count as offence in the composite.
- Callers: `hostMagic.js`, `spellMaker.js`, `enemyCasting.js` (`portMods: false`), `absorption.js`, `enchantments.js`.
