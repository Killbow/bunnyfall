---
slug: cast-when-strikes-turns-and-spell-level
title: "Cast When Strikes: One Spell per Swing, and the Item Spell Level"
domain: combat
kind: subcard
parent: combat-abilities-budgets-shields-and-procs
files:
  - src/magic/enchantments.js
  - src/items/strikeLevel.js
  - src/combat/formulas.js
  - src/combat/playerWeapon.js
  - src/magic/hostEnchant.js
  - src/items/itemPowers.js
  - src/items/lootRarity.js
  - src/magic/enchanting.js
invariants:
  - "`strikeSpells` lists an item's distinct Cast When Strikes params in stored order, up to the first unknown row; duplicates fold (D9). `doItemEnchantmentPayloads` fires one of them per swing, from a runtime cursor (`WeakMap` by item, never saved)."
  - "`resolveHit` makes one `swing` token per hit and passes it through `calculateAttackDamage`: every foe of one swing takes the same spell and the item wears `DURABILITY_LOSS_ON_STRIKE` once. A call without a token (arrows, foes) is its own swing. A strike that casts nothing (miss, 0 damage, ward) does not use a turn."
  - "Cast level is `strikeCastLevel(item, wielder)`: min(item `spellLevel`, wielder `effectiveLevel`), clamped to 1..`STRIKE_LEVEL_MAX` (30, equal to `CAST_LEVEL_MAX`). No `spellLevel` reads as 30; `attuned` drops the item cap."
  - "`spellLevel` is stamped once at mint (`stampSpellLevel`): regular magic items at the player level, rarity loot at the roller level, the Item Maker at the maker's level (overwrites)."
traps:
  - "`attunedPass` runs last in `rollLootRarity` and draws once per rare weapon carrying a strike spell (`ATTUNED_PER_MILLE`), so earlier draws at a seeded door keep their pieces. Never move it earlier."
tags:
  - enchantments
  - cast-when-strikes
---

# Cast When Strikes

Tooltips fold the rows into one line: "Cast when strikes, in turn: A, B", with the level (`strikeLevelNote`) after it, and Attuned pieces show `ATTUNED_LINE`.
