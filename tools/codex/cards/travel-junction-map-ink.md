---
slug: travel-junction-map-ink
title: "Travel Junction Map in the Held Map's Ink"
domain: ui
kind: subcard
parent: travel-options-journey-overview
files:
  - src/ui/junctionInk.js
  - src/ui/enhancedTravelControl.js
  - src/ui/enhancedStyle.js
  - src/ui/enhancedPlusStyle.js
  - src/scenes/world.js
routes: []
tables: []
replacesBible: []
related:
  - travel-options-path-following-and-ring-walk
  - held-map-ink-cartography-and-zoom-bands
invariants:
  - "The HUD junction disc (`.travelpanel-junction`) is painted by `paintJunctionInk`, not from the mod's 100-texel buffer: parchment, coast, roads and dashed tracks, place glyphs, and `paintCaret` at the centre."
  - "Roads go through the held map's own `traceChains` + `simplifyChain` + `roundCorners`, coasts through `boundarySegments` + `linkSegments` + `inkChain`, with the held map's close-zoom pens (road 1.5, track 1 dashed 2/3, coast wash then 1.3 line), so a junction reads the same on both maps."
  - "The window is the mod's 20 map pixels across, traced with 2 extra pixels each side so lines run off the rim; your pixel's centre is the disc's centre."
  - "Place inks come from `markInks(travelMapDotColors())`, as on the held map; a place the travel filters hide (`locationColorOf` null) is not drawn."
  - "The canvas is sized to its CSS width times `devicePixelRatio` (at most 3), so the CSS no longer sets `image-rendering: pixelated`."
traps:
  - "`waterAt` (world.js junction deps) is `seaPixel`, the same climate-aware test the held map's coast uses; a height-only test draws a different coast."
  - "The junction state's `direction` is the 8-way bit (128 north, clockwise to 1 north-west); 0 has no heading and draws a dot instead of a caret."
  - "`TravelJunctionMap.drawPanel` (GL, no document) still uploads the mod's dot buffer; only the DOM disc is inked."
dfu: []
tags:
  - travel-options
  - junction-map
  - held-map
  - ink
---

The junction map is the round road map Travel Options shows on the travel HUD at a junction, or whenever the follow
key is pressed off a road. It used to be the mod's 100-texel dot picture scaled up. `paintJunctionInk` in
`src/ui/junctionInk.js` now draws the same 20 x 20 map-pixel window in the held map's ink, reusing its chain tracer,
pens and glyphs, so it looks like a round cut of the held map at its close zoom with you at the centre.
`enhancedTravelControl.js` calls it whenever the pixel or heading changes.
