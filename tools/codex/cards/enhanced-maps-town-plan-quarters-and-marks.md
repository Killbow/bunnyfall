---
slug: enhanced-maps-town-plan-quarters-and-marks
title: "Enhanced Town Plan: Traced FLD Bytes, Quarters, Nameplates and Marks"
domain: ui
kind: subcard
parent: enhanced-maps-overview
files:
  - src/ui/townSheet.js
  - src/ui/inkTown.js
  - src/ui/townQuarters.js
  - src/ui/townMapMarks.js
  - src/ui/nameplateLayout.js
  - src/ui/townMapDoor.js
  - src/ui/exteriorAutomapWindow.js
  - src/world/rmbLayout.js
routes: []
tables: []
replacesBible:
  - "10-UI/Enhanced-Maps-Arc.md"
related:
  - enhanced-maps-overview
  - held-map-ink-cartography-and-zoom-bands
  - town-economy-overview
invariants:
  - "The town plan traces FLD `autoMapData` bytes of each RMB block into outlines (`boundarySegments` and `linkSegments`) instead of rotating a bitmap (`src/ui/inkTown.js`)."
  - "SHOWALL_SET = [25, 117, 224, 250, 251]; 0xfb (251) is a ground flat, scenery not architecture."
  - "QUARTERS = temple, shop, tavern, house; quarterOfType maps a building byte to its quarter for both skins (src/ui/townQuarters.js)."
  - "Grid rows run against +Z; sheetY = (fieldH - 1) - anchorY puts plan, nameplates, quest rings and caret in one space (EM-BUG3)."
  - "Nameplates the collision solver drops are abbreviated to STAR_PLATE = '*', with the full name shown on hover (src/ui/nameplateLayout.js)."
  - "FIND_ME_BLOCKS = 2: Find me zooms to street level on the caret."
  - "`_drawMap` paints the marker circle, then the stamp, then the layout, then the arrow; the circle and stamp show through the transparent street pixels of the layout, so the order must not change."
  - "paintTownStatic strokes the wall once, from the plan's wall chains, over all four quarter washes, because two quarters that share a wall would draw it twice and make it look heavier than a wall against the street."
  - "townHomeRows marks the bank-bought house only when the saved slot's mapId equals the town's mapId, since building keys are numbered per location and the region slot alone would match other towns. An online home takes precedence over it."
  - "Town plan building names: a discovered non-residence or override-named building shows its name, a discovered residence shows only its quest name, and an undiscovered building shows its name only when revealAll is on. Landmark names always show."
  - "staticKey includes the footprint size, the plan's chain count, and each quarter's chain count, so the cached static layer is rebuilt when the quarters change under an unchanged outline."
traps:
  - "Apply the zoom clamp first (NAME_SIZE_MIN 9 .. NAME_SIZE_MAX 20 around NAME_SIZE 13), then the landmark/shop weight, or the hierarchy flattens at the cap."
  - "Notice Board marks are model 41739 boards that are not bounty boards, shown only while the board is open online."
  - "`hover` ignores negative coordinates because the town talk seam sends (-1,-1) for a pointer outside the 320x200 rect, which would produce a large fake drag delta and teleport the map."
  - "`onReturn` calls `chrome.releaseAll()` because the plate rename box takes the mouse release, which would leave the left panel drag latched and pan the map when it closes."
  - "In `resolveNameplates`, when both plates have count 1, `q.count` is decremented once whenever `p` is placed, even if `q` remained unplaced; the next count-zero pass then places `q` at its original spot unchecked. Do not tidy it."
  - "resolveNameplates counts collisions once, on the first of its three iterations only, and later iterations reuse and decrement those counts, as Daggerfall Unity does. Do not recount per iteration."
  - "A plate with count 1 whose search finds no unplaced collider is marked placed in place, not skipped, because its only collider was placed earlier in the same pass. This matches Daggerfall Unity."
  - "Nameplate collision uses axis-aligned boxes even though the town map rotates, because Daggerfall Unity's solver never uses the rotated corners."
  - "Quarter washes fill with the evenodd rule so a courtyard traced inside a temple outline stays unfilled."
dfu:
  - "ExteriorAutomap.cs"
tags:
  - town-map
  - nameplates
  - quarters
  - town-marks
  - findme-town
---

# Enhanced Town Plan: Traced FLD Bytes, Quarters, Nameplates and Marks

The enhanced town sheet (`src/ui/townSheet.js`, `src/ui/inkTown.js`) traces RMB block `autoMapData` bytes into vector building outlines, quarter washes, collision-solved nameplates, and interactive town marks.

- **FLD Byte Tracing, Quarters, and Coordinate Space (`src/ui/inkTown.js`, `src/ui/townQuarters.js`, `src/ui/townMapDoor.js`, `src/ui/exteriorAutomapWindow.js`, `src/world/rmbLayout.js`):** `townSheetBag` feeds the streets tab from building summaries and the discovery record. Instead of rotating a bitmap, `src/ui/inkTown.js` traces FLD `autoMapData` bytes into `boundarySegments` and `linkSegments`, treating `SHOWALL_SET = [25, 117, 224, 250, 251]` (where `0xfb` / `251` is a scenery ground flat rather than architecture) and coloring buildings via `quarterOfType` across `QUARTERS` (`temple`, `shop`, `tavern`, `house`), shared by both skins. Because grid rows run against `+Z`, `sheetY = (fieldH - 1) - anchorY` aligns the plan, nameplates, quest rings, and player caret in one space, and `FIND_ME_BLOCKS = 2` zooms Find me to street level around the caret.
- **Nameplate Hierarchy and Town Marks (`src/ui/nameplateLayout.js`, `src/ui/townMapMarks.js`, `src/ui/townSheet.js`):** Labels draw only when `view.scale >= NAME_ZOOM_MIN` (`0.55`), clamping zoom size (`NAME_SIZE_MIN = 9` to `NAME_SIZE_MAX = 20` around `NAME_SIZE = 13`) before applying landmark or shop weights so the visual hierarchy does not flatten at the cap. Plates dropped by the collision solver render as `STAR_PLATE = '*'` while preserving the full name on hover. `src/ui/townMapMarks.js` places markers with a `TOWN_MARK_REACH = 12` paper-pixel hit radius for `TOWN_HOUSE_LABEL = 'Your house'` and `TOWN_BOARD_LABEL = 'Notice Board'` (with unread count, restricted to non-bounty model `41739` boards while open online).
