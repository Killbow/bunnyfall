---
slug: wagons-choose-in-use
title: "Choosing the Wagon in Use: the wagonPick Mark and the Wagonwright's Your Wagons Row"
domain: travel
kind: subcard
parent: wagons-kinds-and-hitching-overview
files:
  - src/travel/wagonChoice.js
  - src/travel/wagonKinds.js
  - src/travel/horseCart.js
  - src/world/yardsPortsWorld.js
  - src/world/merchantYards/merchantYards.js
  - src/world/merchantYards/merchantYardsHost.js
  - src/items/itemFields.js
  - tools/wagonChoice.test.mjs
routes: []
tables: []
replacesBible: []
related:
  - wagons-kinds-and-hitching-overview
  - royal-wagon
  - overland-trade-overview
invariants:
  - "`activeWagonItem` returns the first wagon item marked `wagonPick: true`, else the highest-rank one. Every reader (capacity, model, room, upkeep, seats, peers) follows it, so a choice needs no other wiring."
  - "`chooseWagon(items, target)` marks only `target` and clears every other mark; `chooseWagon(items, null)` clears all, so the best wagon is used. A sold or lost marked wagon leaves the best one in use."
  - "`wagonPick` is a declared bool item field; item validation adds no rule for it, so `ITEM_LAW_VERSION` did not move."
traps:
  - "`wagonChoiceRefusal` refuses a change while driving, while the wagon holds land goods (`wagonHasTradeGoods`), while the wagon is out (`wagonStowed()` false: parked, following, or with you on foot unstabled), and when the cargo weighs more kg than the new wagon type can carry. Keeping the wagon in use is never refused."
  - "Without physical persistence a wagon is never out, so `wagonStowed()` is true."
dfu: []
tags:
  - wagons
  - royal
  - wagon-yard
---

# Choosing the Wagon in Use

A character may own several wagons (a Royal Caravan never leaves the pack, being bound). The Wagonwright's **Your wagons** row (`YARD_WAGONS_ROW`, verb `wagons`) opens a `ChoiceWindow` from `chooseWagonAtYard` in `src/world/yardsPortsWorld.js`: press one key per wagon (up to `WAGON_CHOICE_MAX` 9), **B** to go back to the best wagon when one is marked, or Escape to cancel. The mark is stored on the item in the save, so it holds across sessions and devices. Send the wagon away first; summoning it afterwards brings the chosen one, since `horseCartPool.js` reads the kind each frame.
