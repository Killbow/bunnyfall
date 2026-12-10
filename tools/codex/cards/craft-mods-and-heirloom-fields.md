---
slug: craft-mods-and-heirloom-fields
title: "Craft Mods and Heirloom Fields in the Item Validation Rules"
domain: integrity
kind: subcard
parent: economy-ledger-and-item-judge
files:
  - src/items/itemFields.js
  - src/items/itemLaw.js
  - src/net/craft/craftLaw.js
  - server-account/src/judge.js
  - src/professions/smithItems.js
  - src/systems/legacy/heirloom.js
routes: []
tables:
  - products
replacesBible: []
related:
  - crafted-piece-record-mods-and-look
  - item-law-shop-rows
  - economy-ledger-and-item-judge
invariants:
  - "`craftMods` is a declared item field: all four axes h, t, l, a, integers with |v| <= 40 (`CRAFT_MOD_MAX`)."
  - "Item validation version 17 requires that a piece with `craftMods` has a provenance and each axis inside `craftModBounds(item.recipe)`, else finding `crafted`."
  - "`craftModBounds` is the union, over every pick set whose plan resolves to the recipe, of the lowest and highest roll under both swings (`CRAFT_SWING` 20 and `CRAFTWORK_SWING` 40)."
  - "`judgeProducts` reads each piece's mods: a record with `g` must match exactly; a record without `g` passes when the mods lie in the recipe's range; a piece without mods passes."
  - "`heirloom` is a declared field: `line` string, `gen` integer 0..`HEIRLOOM_GEN_TOP`; `house`, `from`, `base` strings and `of` an integer when present."
traps:
  - "Narrowing a craft bound (material stats, slot shares, swings) rejects honest pieces that were minted under the wider bound. Every bound used since mods went live on 2026-11-12 lies inside today's bound; widen, never narrow, without a bump of the item validation version and a check."
  - "`HEIRLOOM_GEN_TOP` in `itemFields.js` must equal `HEIRLOOM_GEN_MAX` in `heirloom.js`; `eqpProbes.mjs` EQP-01b prints both."
dfu: []
tags:
  - item-law
  - crafting
  - heirloom
---

# Craft Mods and Heirloom Fields in the Item Validation Rules

Before fix plan S1.3 (EQP-01, EQP-01b) neither `craftMods` nor `heirloom` was a declared field, and no validation rule read them,
so a forged piece with `h` 1000 scaled its damage, armor, and enchant power elevenfold.

## The rule

Item validation (from version 17) refuses mods on a piece with no provenance, and any axis outside the range the recipe's
materials can roll (`craftModsLawful`). The highest allowed Daedric values are `h` 18 on a longsword and 15 on a cuirass.

The judge compares the piece's mods with its signed record. A tempered piece whose record lost `g` (before S1.2) is
judged by the range instead, and a piece that lost its mods on a market sale before S1.2 passes.

`heirloom.gen` is bounded at 5, the generations an heirloom can reach.
