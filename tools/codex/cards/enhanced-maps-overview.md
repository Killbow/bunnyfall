---
slug: enhanced-maps-overview
title: "Enhanced Maps: One Held Window, Three Sheets"
domain: ui
kind: overview
parent: null
files:
  - src/ui/heldMap.js
  - src/maps/mapTabs.js
  - src/ui/mapStrip.js
  - src/ui/mapSkin.js
  - src/ui/travelMapDoor.js
  - src/ui/automapDoor.js
  - src/ui/townMapDoor.js
  - src/maps/exteriorAutomapToggle.js
  - src/combat/weaponRig.js
  - src/ui/inputActions.js
  - src/ui/inkMap.js
  - src/ui/automapSheet.js
  - src/ui/grimoireDress.js
  - src/scenes/exterior.js
routes: []
tables: []
replacesBible:
  - "10-UI/Enhanced-Maps-Arc.md"
related:
  - held-map-overview
  - held-map-ink-cartography-and-zoom-bands
  - held-map-sprite-and-hands-lanes
  - enhanced-maps-automap-storeys-and-sheets
  - enhanced-maps-town-plan-quarters-and-marks
invariants:
  - "MAP_SHEETS = ['automap','town','world']; MAP_CONTEXTS = dungeon, building, town, wilderness. AVAILABLE: dungeon->[automap], building->[automap], town->[town, world], wilderness->[world] (src/maps/mapTabs.js)."
  - "The context order is fixed: insideDungeon wins over insideBuilding, then inLocation ? 'town' : 'wilderness'."
  - "The window slot narrows offered tabs to registered sheets (`createSheetSlot` `has: [...this._sheets.keys()]`)."
  - "holdsScreen = true is constant on HeldMapWindow; isTravelMap is derived as this._slot.ids.includes('world') (EM-BUG1)."
  - "Close fires on 'Escape' or the TravelMap or AutoMap action (EM-BUG2)."
  - "Every sheet must satisfy SHEET_MEMBERS in src/ui/mapStrip.js (isSheet checks each is a function, id a string)."
  - "Find me delegates to the sheet that is currently shown: this._sheet.findMe(limits, view), then blinks sheet.me() for _findMeT = 3 seconds (FINDME-TOWN)."
  - "The live sheet key handler runs only when no panel or confirm prompt is open, so a floor key under a prompt cannot move a map the player cannot see."
  - "root.dataset.hmSheet carries the live sheet id. src/ui/grimoireDress.js selects [data-hm-sheet=\"automap\"] to hide Find me, so renaming the attribute or sheet id breaks that rule."
traps:
  - "Do not let the weapon rig read isTravelMap for screen-holding; it reads sheetWindowUp, fed from holdsScreen by each host."
  - "Tab-strip grabs resolve through grabHit (the nearest tab wins), not the top row of overlapping touch bands."
  - "A turned sheet view is stored as given with only the zoom bounded, because `clampView` falls back to a sheet box that changes size mid-turn and shoves the model."
  - "`_selectSheet` unmounts the outgoing sheet before mounting the incoming one, so the incoming sheet's shared chrome claims (such as the search box) are not hidden by the sheet that just left."
  - "A mouse reports every button on one pointer id, so a chorded press must not arm a pan during an orbit, a stale pan is dropped when left is up, and only the orbit button's release ends it."
  - "On a solid sheet, the gamepad right stick holds the orbit pivot with orbitHold(true) while the stick is pushed off center and releases it once when it returns to center. Mouse turns hold and release the pivot on their own."
  - "Middle-button autoscroll is a mouse default that a canceled pointerdown does not stop, so the stage cancels mousedown and auxclick for button 1."
  - "The stage cancels touchmove with a non-passive listener, because iOS Safari page-pinches under touch-action none unless touchmove is canceled."
  - "townMapDoor.js imports its windows statically: callers drop the returned window into an overlay slot in the same call (src/scenes/exterior.js, src/maps/exteriorAutomapToggle.js), and a dynamic import would leave the slot empty for a moment."
dfu:
  - "DaggerfallExteriorAutomapWindow.cs"
  - "ExteriorAutomap.cs"
tags:
  - enhanced-map
  - held-map
  - map-tabs
  - sheet-contract
  - ui
---

# Enhanced Maps: One Held Window, Three Sheets

Enhanced Maps unifies the dungeon automap, town plan, and overworld travel map inside one `HeldMapWindow` (`src/ui/heldMap.js`) that switches between three sheets (`MAP_SHEETS = ['automap', 'town', 'world']`).

- **Context Ordering and Tab Slots (`src/maps/mapTabs.js`, `src/ui/mapStrip.js`, `src/ui/heldMap.js`):** Context priority evaluates `insideDungeon` before `insideBuilding`, and otherwise checks `inLocation ? 'town' : 'wilderness'` across `MAP_CONTEXTS`. `AVAILABLE` maps `dungeon` and `building` to `['automap']`, `town` to `['town', 'world']`, and `wilderness` to `['world']`. `createSheetSlot` intersects available tabs with registered sheets (`has: [...this._sheets.keys()]`), and tab-strip hits resolve through `grabHit` so the nearest tab wins over overlapping touch bands.
- **Sheet Contract and Find-Me (`src/ui/mapStrip.js`, `src/ui/heldMap.js`):** `isSheet` verifies `SHEET_MEMBERS` (`id`, `size`, `ensure`, `staticKey`, `paintStatic`, `paintOverlay`, `pickAt`, `hoverLabel`, `mark`, `key`, `tick`, `mount`, `unmount`, `homeView`, `context`). With `FOCUS_SCALE = 6`, clicking Find me calls `this._sheet.findMe(limits, view)` and blinks `sheet.me()` for `_findMeT = 3` seconds.
- **Actions, Entry Points, and Rig Handover (`src/ui/inputActions.js`, `src/combat/weaponRig.js`, `src/ui/travelMapDoor.js`, `src/ui/automapDoor.js`, `src/ui/townMapDoor.js`, `src/maps/exteriorAutomapToggle.js`):** `TravelMap` remains bound to `KeyV` and opens the `world` tab where available, while `'Escape'`, `TravelMap`, or `AutoMap` closes the window. `HeldMapWindow` keeps `holdsScreen = true` constant (deriving `isTravelMap = this._slot.ids.includes('world')`), and `src/combat/weaponRig.js` reads `sheetWindowUp` and `sheetHolderOf` (`holdsScreen`) so `M`-key sheets take the Morrowind hands.
