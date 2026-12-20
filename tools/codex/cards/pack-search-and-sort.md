---
slug: pack-search-and-sort
title: "Pack Search and Sort"
domain: ui
kind: subcard
parent: ui-arc-enhanced-inventory-and-pack
files:
  - src/ui/packView.js
  - src/ui/enhancedInventory.js
  - src/ui/enhancedTrade.js
  - src/ui/packLayout.js
  - src/ui/uiPrefs.js
  - tools/packView.test.mjs
routes: []
tables: []
related:
  - ui-arc-enhanced-inventory-and-pack
invariants:
  - "packViewRows filters by the row's shown name and sorts by own, name, value, weight or rarity; it returns a new array and never reorders the pack itself. Ties keep the pack order."
  - "A typed search covers every pack page at once; the page tabs count matches per page. With no search the list is the chosen page."
  - "Drag-to-reorder is offered only while packReorderable (no search, sort 'own'), since otherwise the list is not the pack's order."
  - "Stash all moves what the list shows (packShown(packPageItems()))."
  - "The sort is pref packSort; the search text is not kept between openings."
  - "Typing refills the list and the tab counts in place (fillPackList), so the input keeps focus."
  - "The shop's shelf in Buy has the same bar (SHELF-FIND, enhancedTrade.js): shop order, price highest ('value'), price lowest ('cheap', shelf only), name; its state is not kept between openings."
traps:
  - "itemWeight already counts the whole stack; packWorth multiplies the unit value by the stack."
  - "The find bar is sticky inside .packlists with a local z-index over the tiles (salvage marks use z-index 2-3)."
---

The bar uses the kit's input and select, so every theme dresses it as its other fields. An empty result uses `uiEmpty`.
