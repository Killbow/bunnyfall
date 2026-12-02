---
slug: royal-caravan-furnishing
title: "Royal Caravan: Furnishing Its Room"
domain: travel
kind: subcard
parent: royal-wagon
files:
  - src/systems/royalWagon/royalFurnish.js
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
  - "Furniture stands only in zone A or zone B (`ROYAL_FURNISH`): `royalPlaceWhyNot` via the decorator's `placeOk` (`host.royalWagon.placeOk`), judged in the room's unturned frame (`roomToSaved` by `room.turn`)."
  - "Royal pieces are models `991840`..`991844` (desk, bookcase, telescope, star hanging, chaise), pictures on archive `99184`, listed after the catalogue and offered only where `room.royal`."
  - "No templates, no Decorators row and no paint menu in the royal room; the Caravan's `CARAVAN_TEXT` and catalogue are unchanged."
traps:
  - "`placeOk` answers only in my own royal room; a visit, a Caravan room or the switch off gives null."
  - "`royal.room.outside` exists, but `worldSaveLoad.js` and `streamWorld.js` still say `CARAVAN_TEXT.outside`."
dfu: []
tags:
  - royal-wagon
  - decor
---

# Royal Caravan: Furnishing Its Room

The owner furnishes the Royal Caravan's room with the ordinary decorator. The whole catalogue is offered, plus five
royal pieces built by code (`royalDecorModels.js`) and painted from `ROYAL_PALETTE` (`royalDecorArt.js`).

**Storage** is as in the Caravan. Pieces go in the save's scene cache under `ROYAL_SCENE_NAME`, unturned
(`turnCaravanScene`), and paid from the purse. Guests stand the owner's list from the relay's `caravan` document,
which only the owner writes. The account service stores nothing.

**The rule.** A piece is refused when any footprint corner leaves zone A (front) or zone B (rear), each grown out to
the walls. The door lane (`ROYAL_DOOR_CLEAR`) runs from the right wall to the walkway, so the door, the walkway and the
Star Reader stay clear at any parking turn. A refusal only blocks the placement: nothing standing is moved.

A brass lantern hangs over zone B (`royalRoomDraw.js`), drawn per frame with no id or collider. Furniture sync and
server authority belong to phase D.
