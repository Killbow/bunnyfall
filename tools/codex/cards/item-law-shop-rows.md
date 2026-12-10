---
slug: item-law-shop-rows
title: "Item Validation Shop Rows: Nyx, Sentinel, Hoper's Hold, Corpse and Vial"
domain: integrity
kind: subcard
parent: economy-ledger-and-item-judge
files:
  - src/items/lawShopRows.js
  - src/items/itemLaw.js
  - src/world/wild/nyxShop.js
  - src/items/sentinelShop.js
  - src/world/wild/hopersHold.js
  - src/systems/necromancy/necromancy.js
  - src/systems/vampire/thralls.js
  - server-account/src/judge.js
  - server-account/src/verdict.js
routes: []
tables: []
replacesBible: []
related:
  - economy-ledger-and-item-judge
  - weir-key-headless-law-row-and-lift
  - integrity-item-law-holds-and-wealth-budget
  - rehomed-item-prints-and-craft-limit
invariants:
  - "`src/items/lawShopRows.js` holds the templates Dusk Token 2100, Humanoid Corpse 6666 and Vial of Vitae 6680 (`SHOP_LAW_ROWS`, appended to `LAW_ONLY`), the 6 Nyx and 11 Sentinel Legendary records and the 2 Hoper's Hold imprint records, and registers the records with `registerLegendary` on import."
  - "`itemLaw.js` imports the leaf, so the account service's judge knows every shop piece and reward template without loading the UI modules."
  - "The shop modules import their rows from the leaf (`nyxShop.js` re-exports `NYX_GEAR`, `NYX_COIN_TEMPLATE`; `sentinelShop.js` `SENTINEL_GEAR`; `necromancy.js` `CORPSE_ROW`; `thralls.js` `VIAL_TEMPLATE`, `VIAL_ROW`)."
traps:
  - "A new shop piece, reward imprint or template registered only in a UI or world module draws `template`, `legendary` or `imprint` findings on the account service, which put the honest buyer's trade on hold (`verdict.js` `holdOf`)."
  - "The leaf must stay UI-free: it may import only modules already in the account service's graph (`itemTemplates.js`, `lootRarity.js`, `enemyEquipment.js`, `weapons.js`, `skills.js`, `net/hopersHold.js`, `necroLaw.js`)."
  - "An untimed `law` hold lifts at the next checkpoint once its findings are gone; strikes and a timed hold already served stay until they fade or staff clear them."
dfu: []
tags:
  - item-law
  - account-service
  - shops
---

# Item Validation Shop Rows

The account service judges every save with `itemFindings` (`src/items/itemLaw.js`), but it loads none of the game's UI or
world. Rows a shop or reward module registers at import are invisible to it unless they live in a headless leaf.

## What the leaf holds

`src/items/lawShopRows.js` (EQP-12, fix plan S1.1) keeps:

- **Templates** in `SHOP_LAW_ROWS`: Dusk Token 2100 (`nyxShop.js` adds its picture), Humanoid Corpse 6666 and Vial of
  Vitae 6680. `LAW_ONLY` in `itemLaw.js` appends them, so `lawTemplate` resolves them headless.
- **Legendary records**: the 6 Nyx pieces (`NYX_GEAR`) and 11 Sentinel pieces (`SENTINEL_GEAR`), all `shopOnly`.
- **Imprint records**: Trailstep and Streamsong from Hoper's Hold, which `validImprint` reads through `legendaryById`.

## Rule

Only data moved and no rule changed: `ITEM_LAW_VERSION` stayed 16. A save holding every shop piece, both imprints, a coin, a
corpse and a vial is judged with 0 findings (21 before). An untimed hold lifts at the next checkpoint; strikes and
timed holds stay until they fade or staff clear them (`lawExcused`, staff clear act).
