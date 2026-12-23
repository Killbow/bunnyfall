---
slug: item-maker-row-law-and-vampiric-leech
title: "Item Maker Row Version Stamp: Vampiric Leech Cap, Duplicates, Used Leech"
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
  - "`applyEnchantments` stamps every row it creates with `law: MAKER_ROW_LAW` (18 since R5.3, 19 since the Soulbinder stamp); rows carried over from an earlier piece keep their old stamp."
  - "Item validation (`itemLaw.js`) checks a stamped row against the maker rules of its version (`MAKER_ERA_LEECH` and later eras); an unstamped row was created before version 17 and is grandfathered. A stamp must be an integer from 17 to `ITEM_LAW_VERSION`."
  - "`RETIRED_MAKER_PICKS` lists settings the Item Maker no longer sells (Vampiric Effect param 1, when strikes): `primaryPick` hides them and `pickEnchantment` returns null, while `enchantmentSettings` still prices them for pieces that carry one."
  - "No (type, param) goes on a piece twice: `primaryPick` filters before its one-setting shortcut and `pickEnchantment` returns `duplicate` when the chosen row or a Soul Bound forced row is already on the piece. Item validation refuses a duplicate group holding a row stamped 17 or later (`MAKER_ERA_DUPES`)."
  - "Health Leech whenever used (param 0) needs a weapon or a Cast When Used row (`usedLeechFits`): `primaryPick` and `pickEnchantment` (with `item`) and `enchantDecision` (newly picked rows) refuse it elsewhere, and item validation refuses a stamped one (`MAKER_ERA_USED_LEECH`)."
  - "From version 18 a row never joins an imprint: the Item Maker refuses an imprinted piece (`itemMakerRefuses`, `enchantDecision`) and item validation refuses a row stamped 18 or later beside one (`MAKER_ERA_IMPRINT`, `item-power-budget`); a two-handed melee weapon (`holdsTwoPowers`) is exempt."
  - "At runtime a piece folds (`computeEnchantmentMods`) and ticks (magic round) each (type, param) once, so older pieces with copies count one (D9)."
  - "Vampiric Effect when strikes heals `floor(damage * VAMPIRIC_LEECH_PCT / 100)` (10, equal to `LEECH_CAP` in `lootPowers.js`) and nothing when the target is a player or warded."
traps:
  - "A forged row can omit the stamp and pass as an old one; the runtime caps (the 10% leech) are what bound such a row, not item validation."
  - "Removing a retired setting from `ENCHANTMENT_COSTS` makes every piece that carries it a validation finding; retire it in `RETIRED_MAKER_PICKS` instead."
dfu: []
tags:
  - item-maker
  - item-law
  - enchantments
---

# Item Maker Row Version Stamp: Vampiric Leech Cap, Duplicates, Used Leech

Fix plan S1.4 (EQP-02, owner decision D8). The Item Maker sold Vampiric Effect "when strikes" for 1000 points after the
Rare flavor was retired, and each strike healed the whole blow, from monsters and players alike.

## What holds now

The picker offers only "at range", priced as before. Pieces that already carry "when strikes" keep the row, but a strike
heals at most 10% of its damage, the cap every other weapon leech has, and never from a player.

To tell a new row from an old one, the Item Maker stamps each row it creates with the maker rules version it was created under. From
version 17 a stamped row of a retired setting is a validation finding; unstamped rows predate the stamp and pass as before.

## Duplicates

Fix plan S1.6 (EQP-16, D9). Repairs Objects could be picked again and again, and a Lich soul forced a second Enhances
Skill (Destruction) beside a chosen one, worth +30. Neither is offered now, and an older piece with copies keeps them
but counts each once.

## Health Leech whenever used

Fix plan S1.7 (EQP-15, D9a). The side effect costs the wearer only when the piece is used or strikes, so on armor it was 4000 free
points. It now appears only on pieces where it has a cost.
