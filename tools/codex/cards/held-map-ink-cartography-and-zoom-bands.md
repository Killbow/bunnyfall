---
slug: held-map-ink-cartography-and-zoom-bands
title: "Held Map Ink Model, Zoom Bands, and Cached Layers"
domain: ui
kind: subcard
parent: held-map-overview
files:
  - src/ui/inkMap.js
  - src/ui/overworldModel.js
  - src/ui/heldMap.js
  - src/ui/mapScale.js
  - src/formats/mapsFile.js
  - src/ui/tamrielInk.js
  - src/ui/enhancedStyle.js
  - src/worldEvents/gateSite.js
  - src/render/farRing.js
routes: []
tables: []
replacesBible:
  - "10-UI/Held-Map-Arc.md"
related:
  - held-map-overview
  - tamriel-held-map-ink
  - held-map-travel-options-and-filter-key
invariants:
  - "All Bay geography is computed at runtime from WOODS.WLD, MAPS.BSA and roads data through buildInkModel (src/ui/inkMap.js). No ARENA2 raster is drawn."
  - "ZOOM_BANDS: far from 0, mid from 2.4, near from 5.5 paper px per map px (zoomBand). SCALE_MAX = 14. clampView bounds pan and zoom to the paper."
  - "Static ink (paintInkStatic) is a cached layer redrawn only on view, band, discovery or filter change. Pulses and rings go on paintInkOverlay."
  - "Place marks are cached by syncMarksLayer and blitted by blitMarksLayer, so a pan does not re-ink the sheet (MAP-PAN)."
  - "Halo first: PEN.halo (parchment at 0.80) is stroked under every glyph and name before any ink. Relief carets use PEN.relief (ink at 0.26)."
  - "`_zoomBy` clamps the target scale between `scaleMinOf` and `SCALE_MAX` first, then calls `zoomAt` with the clamped ratio, so the point under the cursor stays fixed at the ends of the range."
  - "`GLYPH_R` holds path geometry only; a stroked glyph reaches up to 0.75px past it, so the `+ 1` added with `markReach` in name placement covers the pen and must stay."
  - "paintStatic builds one markOpts object for the baked marks layer and the inline ink path, so the two paths cannot draw different marks."
  - "Zone giants paint before _paintWaypoints, so a waypoint flag set on a giant draws over it."
  - "After the key finds the thumbs, _staticKey is cleared so the cached static ink lays out again against them, because the static key does not include the hand placement."
  - "A stroked halo of width W extends W/2 from its path, so a halo stroke over an ink line uses 2 * HALO_PEN plus the ink's width to extend exactly HALO_PEN past the ink."
  - "NAME_FACE in src/ui/inkMap.js repeats the default --display font stack in src/ui/enhancedStyle.js; change both together."
  - "`boundarySegments` emits no edge along the outer edge of the grid, so a coast or border that runs off the data ends as an open chain, not a box drawn around the whole sheet."
  - "`linkSegments` returns a closed loop with its first point repeated at the end, and `roundCorners` reads that repeat as the closed-ring test."
  - "`linkSegments` starts chains at junctions and open ends before walking leftover loops, so every arm begins at its junction and an open chain comes back whole."
  - "placeNames adds a box for every shown, on-sheet mark (sized by markReach, which includes the hub circle) and every carriage wheel to the collision list before it places any name, so the first name is bound by them as much as the last."
  - "marksLayerHolds tests the rounded device-pixel rectangle that blitMarksLayer draws, and syncMarksLayer rounds the bitmap size up, so a layer a device pixel short fails the hold and is baked again."
  - "Static ink (paintInkStatic) is a cached layer redrawn only on view, band, discovery or filter change. Pulses and rings go on paintInkOverlay."
  - "isWaterPixel tests water as climate Ocean or a height byte of 3 or less. src/worldEvents/gateSite.js gateSeaPixel repeats the test and must match; src/ui/inkMap.js and src/render/farRing.js call isWaterPixel."
traps:
  - "Plain Chaikin cuts long straight border runs into diagonals. roundCorners(line, maxCut = 1.5) bounds each cut."
  - "Every halo must go down before every glyph. A per-mark halo then ink order lets a neighbor's halo cover finished ink."
  - "The ink's `regionAt` calls `maps.getRegionIndexAt` (`src/formats/mapsFile.js`) when present, because its fixups (politic 64 to region 31, computed index 105 to region 16) keep pixels named; a bare politic minus 128 makes them nameless."
  - "The continent ink paints after the Bay ink, because paintInkStatic clears the canvas first. Its chains are clipped to the outside of the Bay rectangle."
  - "Assigning a canvas width or height resets its bitmap even to the same value, so the cached static layer is resized only when its size differs from the canvas."
  - "The name halo stroke width is twice HALO_PEN because strokeText is centered on the glyph outline, so only half the width shows outside the letters."
  - "paintInkMarks paints hub circles first, then seat rings, then every glyph halo, then the glyph ink, so each town reads on its circle and a ring never covers a glyph."
  - "syncMarksLayer assigns canvas width and height only when they differ, because assigning either resets the bitmap even to the same value."
  - "anchorPath starts the flukes with moveTo before the arc, or the canvas joins the crossbar end to the arc start with a stray diagonal line."
  - "simplifyChain walks an explicit stack, not recursion, so a long chain such as a 20,000-point zigzag cannot overflow the call stack. roadPoints, src/ui/inkMap.js, and src/ui/tamrielInk.js call it."
dfu: []
tags:
  - held-map
  - ink
  - cartography
  - zoom-bands
  - performance
---

# Held Map Ink Model, Zoom Bands, and Cached Layers

`src/ui/inkMap.js` derives all Iliac Bay cartography at runtime from `WOODS.WLD`, `MAPS.BSA`, and road topology, rendering multi-band vector ink across cached static and mark layers.

- **Runtime Cartography and Corner Rounding (`src/ui/inkMap.js`, `src/ui/overworldModel.js`):** `buildInkModel` consumes `buildMarkerModel` and `traceChains` from `src/ui/overworldModel.js` alongside `boundarySegments`, `linkSegments`, and `placeNames` (`NAME_RANK`, `BAND_MARKS`). Because plain Chaikin smoothing cuts long straight border runs into diagonals, `roundCorners(line, maxCut = 1.5)` caps each corner cut.
- **Zoom Bands and UI Scaling (`src/ui/inkMap.js`, `src/ui/mapScale.js`):** `zoomBand` selects among `ZOOM_BANDS` (`far` from `0`, `mid` from `2.4`, and `near` from `5.5` paper pixels per map pixel, up to `SCALE_MAX = 14`), while `clampView` bounds pan and zoom to the parchment rectangle. `mapUiScale(height, pref)` in `src/ui/mapScale.js` scales chrome from `MAP_SCALE_BASE_H = 1080` within `[0.75, 2]`.
- **Cached Static/Mark Layers and Halo-First Ordering (`src/ui/inkMap.js`, `src/ui/heldMap.js`):** `paintInkStatic` draws onto a retained canvas refreshed only when the view, zoom band, discovery set, or filter changes, while `syncMarksLayer` and `blitMarksLayer` cache and blit place marks so panning does not re-ink the sheet. Animated pulses, party labels (`PARTY_LABEL_STACK = 13`), and raid marks (`paintRaidMark`) draw on `paintInkOverlay`. Every `PEN.halo` stroke (parchment at `0.80`, including `HARBOUR_HALO = 3.4`) is laid down across all glyphs and names before any `GLYPH_PEN = 1.5`, `HARBOUR_PEN = 1.3`, `paintGlyph`, or `PEN.relief` (ink at `0.26`) pass so a neighbor's halo never covers finished ink.
