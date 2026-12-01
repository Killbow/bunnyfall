---
slug: item-maker-row-law-and-vampiric-leech
title: "Item Maker Row Law Stamp and Vampiric Effect Leech Cap"
domain: integrity
kind: subcard
parent: economy-ledger-and-item-judge
files:
  - src/magic/enchanting.js
  - src/magic/enchantmentCatalogue.js
  - src/magic/enchantments.js
  - src/items/itemLaw.js
  - src/ui/itemMakerWindow.js
  - server-account/src/staffGive.js
routes: []
tables: []
replacesBible: []
related:
  - craft-mods-and-heirloom-fields
  - owed-standing-and-maker-era-aetheric-overview
invariants:
  - "`applyEnchantments` stamps every row it lays with `law: MAKER_ROW_LAW` (17); kept rows keep what they had."
  - "The law judges a stamped row by the maker rules of its version (`MAKER_ERA_LEECH` and later eras in `itemLaw.js`); an unstamped row was laid before law 17 and is grandfathered. A stamp must be an integer from 17 to `ITEM_LAW_VERSION`."
  - "`RETIRED_MAKER_PICKS` lists settings the Item Maker no longer sells (Vampiric Effect param 1, when strikes): `primaryPick` hides them and `pickEnchantment` returns null, while `enchantmentSettings` still prices them for pieces that carry one."
  - "Vampiric Effect when strikes heals `floor(damage * VAMPIRIC_LEECH_PCT / 100)` (10, equal to `LEECH_CAP` in `lootPowers.js`) and nothing when the target is a player or warded."
traps:
  - "A forged row can omit the stamp and pass as an old one; the runtime caps (the 10% leech) are what bound such a row, not the law."
  - "Removing a retired setting from `ENCHANTMENT_COSTS` makes every piece that carries it a law finding; retire it in `RETIRED_MAKER_PICKS` instead."
dfu: []
tags:
  - item-maker
  - item-law
  - enchantments
---

# Item Maker Row Law Stamp and Vampiric Effect Leech Cap

Fix plan S1.4 (EQP-02, owner decision D8). The Item Maker sold Vampiric Effect "when strikes" for 1000 points after the
Rare flavour was retired, and each strike healed the whole blow, from monsters and players alike.

## What holds now

The picker offers only "at range", priced as before. Pieces that already carry "when strikes" keep the row, but a strike
heals at most 10% of its damage, the cap every other weapon leech has, and never from a player.

To tell a new row from an old one, the Item Maker stamps each row it lays with the law version it was laid under. From
law 17 a stamped row of a retired setting is a law finding; unstamped rows predate the stamp and pass as before.
