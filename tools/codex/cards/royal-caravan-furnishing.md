---
slug: royal-caravan-furnishing
title: "Royal Caravan: Furnishing Its Room"
domain: travel
kind: subcard
parent: royal-wagon
files:
  - src/systems/royalWagon/royalWagonHost.js
  - src/world/royalRoomModel.js
  - src/world/royalDecorModels.js
  - src/world/royalDecorArt.js
  - src/travel/caravanRoom.js
  - src/travel/caravanRoomHost.js
  - src/homes/decorCatalogue.js
  - src/homes/decorScan.js
  - src/homes/decoratorHome.js
routes: []
tables: []
replacesBible: []
related:
  - royal-wagon
invariants:
  - "Furniture can be placed anywhere in the room, as in a house (project owner's ruling, 2026-12-02): the royal host has no `placeOk` and the decorator's dependencies in worldModes.js supply none, so only the house rules apply."
  - "Royal pieces are models `991840`..`991844` (desk, bookcase, telescope, star hanging, chaise), pictures on archive `99184`, listed after the catalog and offered wherever furniture can be placed (homes too), priced by size, and grouped by `decorNames.js`."
  - "The royal room has no templates, no Decorators row, and no paint menu; the Caravan's `CARAVAN_TEXT` and catalog are unchanged. The Honor Shop shows in both caravan rooms (honorShopRoom, card online-party-honor)."
traps:
  - "Nothing keeps the walkway, the door, or the Star Reader clear, so a piece can block them, as in a house."
dfu: []
tags:
  - royal-wagon
  - decor
---

# Royal Caravan: Furnishing Its Room

The owner furnishes the Royal Caravan's room with the ordinary decorator. The whole catalog is offered, plus five
royal pieces built in code (`royalDecorModels.js`) and painted from `ROYAL_PALETTE` (`royalDecorArt.js`).

**Storage** works as in the Caravan. Pieces are stored in the save's scene cache under `ROYAL_SCENE_NAME` without being turned
(`turnCaravanScene`) and are paid for from the purse. Guests see the owner's list from the relay's `caravan` document,
which only the owner writes. The account service stores nothing.

**No rule of its own.** Phase C limited furniture to zones A and B; the project owner found that too tight (2026-12-02), so
`royalFurnish.js` is gone and a piece can be placed anywhere the house rules allow. `ROYAL_ZONES` and `ROYAL_DOOR_CLEAR` now
only place the lanterns.

A brass lantern hangs over zone B (`royalRoomDraw.js`), drawn per frame with no id or collider. Furniture sync and
server authority belong to phase D.
