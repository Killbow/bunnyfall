---
slug: whole-shop-window
title: "Whole-Shop Window: Every Shelf in One Buy Window"
domain: economy
kind: subcard
parent: ui-arc-overview
files:
  - src/trade/wholeShop.js
  - src/trade/shopOrder.js
  - src/scenes/worldModes.js
  - src/world/interiorShared.js
  - src/ui/enhancedTrade.js
  - src/ui/merchantServiceWindow.js
  - src/ui/merchantRepairWindow.js
  - src/ui/merchantServiceDoor.js
  - src/ui/merchantRepairDoor.js
  - tools/wholeShop.test.mjs
routes: []
tables: []
related:
  - native-talk-and-trade-window-seams
  - portal-stone-counter-and-bulk-purchase
invariants:
  - "In an open shop, clicking any shelf or the keeper's Buy row opens one Buy window over every shelf (`openWholeShop` in `worldModes.js`); each shelf is restocked for the day first (`restockShopShelf`)."
  - "Shelves keep their own stock and their own shared record (`shelf:<i>`, each under `LOOT_LIST_MAX`); `gatherShop` only builds one list and `settle()` writes it back: an item to the shelf it came from, a new one (split stack, endless restock) to shelf 0."
  - "`settle()` runs after each Buy in `commitTrade` and when the window closes (`settleWholeShop` in the interior frame, before `interiorLootFrame` publishes), and on leaving the interior before the scene is cached."
  - "`interiorLootOpen(..., { also })` claims and publishes the extra shelves with shelf 0."
  - "The gathered list is sorted by `shopItemOrder(buildingType)` (`src/trade/shopOrder.js`): item group in the shop's `SHOP_ITEM_GROUPS` order (other groups after, by DFU group id), then template in `GROUP_TEMPLATE_INDICES` order, material, full name. The window reads it through `ordered()`, which re-sorts in place, so returned and sold items take their place. Only order changes, never price or stock."
  - "A closed shop, a desolate Cromwark shop and a Hall of Records keep the old per-shelf path."
traps:
  - "The trade window moves items in and out of the list it is given, so the gathered list must be a real array; a live view would lose basket moves."
  - "Keeper popup rows come from `shopRowList` (Buy `KeyB`, Portal `KeyP`, Wardrobe `KeyW`, the work game `KeyH`, in that order); a new row is added there, not by index."
tags:
  - shop
  - trade
  - shelves
---

# Whole-Shop Window

Daggerfall stocks a shop's shelves one by one and opens a Buy window per shelf. Bunnyfall shows the whole shop at once.
`openWholeShop` (in `src/scenes/worldModes.js`) restocks every shelf of the open shop, gathers them with
`gatherShop` (`src/trade/wholeShop.js`) and opens the usual trade window in Buy mode over that list. Any shelf click in
an open shop goes there, and the keeper's popup has a Buy row (`wholeShopRow`) beside Sell, in both the classic popups
(`shopRowList` in `merchantServiceWindow.js`) and the enhanced doors.

The shelves are still separate in the data: each keeps its items and its shared loot record. After a purchase and when
the window closes, `settle()` puts what is left back on the shelf each item came from; items the window created land on
shelf 0, the counter's shelf, where sold goods and endless restocks already go. The room publishes all shelves the
window held (`also` in `interiorLootOpen`).

DFU shows a shelf as a flat list in stocking order (`DaggerfallInventoryWindow.FilterRemoteItems`), and a shelf is
stocked group by group in the shop's table order. The gathered list follows the same order across all shelves
(`shopItemOrder`), so like items sit together instead of each shelf's run repeating.

In Buy mode the shop side of the enhanced trade window has its own four category pages (`shelfTab`); clicking the page
that is on again shows everything.
