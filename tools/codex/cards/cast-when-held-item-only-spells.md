---
slug: cast-when-held-item-only-spells
title: "Cast When Held: Jumping and the Item-Only Bunnyfall Spells"
domain: magic
kind: subcard
parent: held-power-bases-and-relay-health-share-overview
files:
  - src/magic/itemSpells.js
  - src/magic/enchantmentCatalogue.js
  - src/magic/enchantments.js
invariants:
  - "The Item Maker's Cast When Held list is DFU's 25 classic spells plus three Bunnyfall picks: Jumping (SPELLS.STD 38, 240 points), Clairvoyance (param -100, 900) and Featherweight (param -101, 1200)."
  - "Clairvoyance and Featherweight are not in SPELLS.STD. A piece stores a one-byte param (item law -128..127), so they use negative params no SPELLS.STD index uses; -1 stays the no-setting param."
  - "`instantiateHeldSpell` resolves the record through `heldSpellRecord`: `itemOnlySpell(param)` first, then `ctx.spellsByIndex()`. Keep the records out of `spellsByIndex`, or every spell counter would sell them offline."
traps:
  - "`itemSpells.js` imports only `bunnySpellLaw.js`. Importing `bunnySpells.js` or `spellMaker.js` from `enchantments.js` makes an import cycle through `effects.js`."
  - "The held effects are found with `some`, so two pieces with the same spell do not stack (jump bonus, carry factor)."
tags:
  - enchantments
  - cast-when-held
---

# Cast When Held additions

Added 2026-12-23 on a player request: Jumping pairs with Slowfalling for controlled falls. The point costs are
placeholders awaiting the owner's review. Tests: `tools/itemSpells.test.mjs`.
