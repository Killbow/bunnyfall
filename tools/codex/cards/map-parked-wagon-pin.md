---
slug: map-parked-wagon-pin
title: "Parked Wagon Pin on the Held Map and the 3D World Map"
domain: ui
kind: subcard
parent: held-map-overview
files:
  - src/ui/wagonMapMark.js
  - src/ui/heldMap.js
  - src/ui/inkMap.js
  - src/ui/worldMap3d/worldMapMarks.js
  - src/ui/worldMap3d/worldMapLayers.js
  - src/scenes/world.js
  - src/travel/horseCart.js
routes: []
tables: []
replacesBible: []
related:
  - held-map-overview
  - overland-trade-overview
invariants:
  - "Only a wagon in `WAGON_MODE.Deployed` with non-zero `WorldX`/`WorldZ` is pinned (`parkedWagonMark`); one with the player, following, or stabled is not."
  - "The host's map deps carry `wagon: () => parkedWagonMark(hccRuntime.view().state, worldCoordToMapPixel, placeAt)` while `hccOn()`; both maps read it through `readWagonMark`."
  - "The 3D map shows it as a `wagon` pin on its own layer (People group, in every preset) and leaves it out of Across the Bay (`NOT_NEWS`)."
traps:
  - "The cargo lock (`cargoLocked`) refuses a summon and parks a loaded wagon on every journey (`parkCargoWagon`), so the pin is how a trader finds it again."
dfu: []
tags:
  - maps
  - wagon
  - trade
---
# Parked Wagon Pin

A wagon left standing in the world is pinned on both world maps. The cargo lock means a wagon carrying land goods cannot be summoned and is parked whenever its owner fast travels, so the player has to walk back to it.

- **Reader (`src/ui/wagonMapMark.js`):** `parkedWagonMark` turns the horse-and-cart runtime's saved state into a map pixel and the name of the place there. `readWagonMark` checks it against the map size and keys it for redraws.
- **Held Map (`src/ui/heldMap.js`, `src/ui/inkMap.js`):** the mark is read with the trader and lantern coins, painted by `paintWagonMark` (a hooded wagon on a post) and listed in the key as "Your wagon".
- **3D World Map (`src/ui/worldMap3d/`):** `collectMarks` adds a `wagon` pin whose tip says why it matters; the `wagon` layer has its own icon and colour.
