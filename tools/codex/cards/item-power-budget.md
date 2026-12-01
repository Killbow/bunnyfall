---
slug: item-power-budget
title: "Item Power Budget: One Power to a Rare, Roll Stage x2.0, Worn Caps, Artifacts"
domain: integrity
kind: subcard
parent: economy-ledger-and-item-judge
files:
  - src/combat/balance/items.js
  - src/items/itemLaw.js
  - src/items/itemFields.js
  - src/items/lootRarity.js
  - src/items/lootCodex.js
  - src/items/lootPowers.js
  - src/items/reforge.js
  - src/items/artifactEffects.js
  - src/magic/enchanting.js
  - src/systems/legacy/heirloom.js
  - src/ui/hopersHold.js
  - tools/combatAudit/itemBudgetJudge.mjs
routes: []
tables: []
replacesBible: []
related:
  - item-maker-row-law-and-vampiric-leech
  - loot-arc-welkynd-salvage-reforge-and-imprint
  - craft-mods-and-heirloom-fields
  - combat-formulas-and-power-ceiling
invariants:
  - "`ITEMS` (`src/combat/balance/items.js`, `BALANCE.ITEMS`) holds `ROLL_MOST` 2.0, the worn caps (`WEARER_CAPS`, read by `lootPowers.js`) and `REFLECT_MOST` 0.5."
  - "A weapon's roll stage (affix and gem damage x hardened template x heirloom) is at most `ROLL_MOST` over its template roll: `heirloomDamagePct` gives only what the other two leave."
  - "One power to a Rare: `imprintChoices` keeps to the record's `templates`, `imprintRefusal` answers `enchanted` on a piece with Item Maker rows, and `enchantDecision` / `itemMakerRefuses` refuse an imprinted piece."
  - "An imprint carries `imprintLaw` (`IMPRINT_LAW` 18). From law 18 the law refuses a stamped imprint off its record's list or beside a maker row, and a row stamped 18+ beside any imprint; unstamped imprints keep their pairs (`MAKER_ERA_IMPRINT`)."
  - "`reforgesSpent` (count at `REFORGES_MAX` 31) refuses both reforge paths (`spent`)."
  - "Ring of Namira pays back at most half the blow through `paidBack`; Mehrunes' Razor slays no `razorProof` target (player, boss, elite)."
traps:
  - "A judge on law 17 refuses rows stamped 18: redeploy the account service with the client."
dfu: []
tags:
  - item-law
  - loot
  - balance
---

# Item Power Budget

Fix plan R5.3 (13 C7; EQP-05, 06, 08, 09, 10). The item card names each capped line's worn-together top
(`wearerCapLine`) and tells an unidentified piece's lines work while worn. `itemBudgetJudge.mjs` mints every item kind
in one tree and judges it in others (Review focus 1): pieces of the older client stay at 0 findings.
