# Removing an enchantment at the Item Maker

Requested 2026-12-22: remove one enchantment from a piece for 200 gold, 100 for a Master Enchanter (Enchanting at
rank 100), with a second press to confirm.

- Logic: `src/magic/enchantRemoval.js` (`removalDecision`, `removeEnchantmentRow`). The window calls it from
  `ItemMakerWindow._pressKept`; both faces (canvas and `enhancedPorts.js`) show the armed row instead of a message box,
  so the second press is the answer and not a dismissal.
- Which pieces: those the Item Maker already admits (`keptEnchantments`): identified Rares, crafted jewels, and from
  this change pieces whose every row the Item Maker laid (`makerOnly`). Classic magic items and artifacts stay refused.
- Which rows: Item Maker rows, a Rare's flavour row and crafted jewel rows. A curse row is left to Lift Curse. A soul's
  forced rows go only with their Soul Bound row. A side effect stays when the remaining rows would pass the item's points.
- Undo of laid payloads: Feather Weight resets the weight to the template and material weight (a crafted weight mod is
  not restored), Extra Weight divides it by four. A removed Rare flavour takes `rareEnchantWorth` off the value, and
  `holdsRareFlavour` keeps `craftedRarityWorth` and `repairUpgradeWorth` from taking it off again.
- Item law: a Rare with no flavour row (or only its curse row) is lawful. The rule was relaxed, so no law version step.
- Gold is spent on the client, as the Item Maker's enchant gold always was.
