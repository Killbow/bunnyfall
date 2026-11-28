---
slug: travel-view-traveller-marks-and-hud
title: "Region Traveller Marks, Badges, and Edge Markers"
domain: multiplayer
kind: subcard
parent: travel-view-overworld-overview
files:
  - src/travel/travellerMarks.js
  - src/net/wire.js
  - src/net/online.js
  - src/ui/travelViewHud.js
  - src/travel/travelViewMarks.js
  - src/ui/enhancedPlusStyle.js
  - src/ui/nameLayer.js
  - src/net/social.js
  - src/world/siegeWorld.js
  - src/ui/enhancedStyle.js
  - src/ui/hudLayout.js
  - src/travel/travelView.js
replacesBible:
  - "06-Systems/Travel-View.md"
related:
  - travel-view-overworld-overview
  - wire-protocol-and-frame-dispatch
  - identity-tokens-and-relay-seam
  - room-engine-and-hub-sharding
invariants:
  - "A traveller mark contains exactly `{px, py, fx, fy, h, m, tv}` (`TRAV_KEYS`), validated by `validTravellerMark`; player names come from the relay's verified identity token rather than the payload."
  - "Marks publish on the region WebSocket channel (`chat:region.N`, `CHAT_REGION_PREFIX`) at most once per `TRAV_SEND_MIN_MS` (`10` s), refresh every `TRAV_KEEPALIVE_MS` (`120` s) while stationary, and expire after `TRAV_STALE_MS` (`300` s)."
  - "Clients alone in a region or inside interiors and dungeons transmit zero traveller marks."
  - "`TRAV_MODES` encodes `foot`, `horse`, `cart`, and `ship`, with sub-pixel coordinates quantized in 256ths of a map pixel (`TRAV_FRACTION`)."
  - "TV_PLUS_SHEET_ID must equal PLUS_STYLE_ID in src/ui/enhancedPlusStyle.js; the pixel label face turns on only while that style element is in the page."
  - "TRAVEL_VIEW_NAME_COLORS and the back color and shield size in TRAVEL_VIEW_ARMS copy the .dfname CSS in src/ui/nameLayer.js, and its party color equals PARTY_GREEN_CSS in src/net/social.js. Change them together."
  - "armsOf stays null until src/world/siegeWorld.js injects its seatArmsOf lookup through setTravelViewArmsOf, so badges draw no guild heraldry without that host."
  - "GLYPH_NAME_W equals the stroke width src/ui/nameLayer.js passes to glyphSvgNode, so canvas glyphs match the in-play name face."
  - "drawMarks repaints the canvas only when canvasSig changes, so every drawn input must be pushed into sig; hit boxes and hover refresh on every frame before that comparison."
  - "declutterTravellers returns marks in their input order, with a crowd at the place of its earliest member, so paint order and stacked names stay stable from frame to frame."
  - "publishBlock writes data-tview-block and --tview-block-top and --tview-block-bottom on the root only when they change, and hideTravelViewHud removes them; the notice-stack rules in src/ui/enhancedStyle.js read them."
  - "travelViewHudPickAt reads the hit boxes of the last drawMarks, topmost first. src/travel/travelView.js calls it through deps.hud.pickAt on a click and sends a hit to onMark, so a click on a mark does not pick ground."
traps:
  - "Region chase payloads (`bd`, `sr`) travel alongside the mark object and validate through `validTravWords`; adding extra keys inside the mark object itself causes older clients to reject the mark."
  - "On-screen name badges stack with `NAME_STACK_GAP` (`2` px) vertical spacing after merging crowds within `TV_CROWD_PX` (`36` px)."
  - "edgeHold reverses the direction from the screen center when the point is not in front of the camera, so the held mark points to the opposite side."
  - "showTravelViewHud rereads the plate color from the --slate CSS variable and whether the Plus style sheet is in the page. A change drops the sprite cache and resets canvasSig, so a theme switch shows on the next show."
  - "badgeKey includes the guild's heraldry, so new arms produce a new sprite instead of a stale cached one."
  - "drawMarks builds each badge sprite after declutterTravellers folds crowds and drops badges past TV_BADGES_MAX, and before spreadHeld lays out boxes, so layout uses the drawn widths and no builds go to dropped badges."
  - "A badge past the BADGE_BUILDS_PER_FRAME cap draws its name alone, and drawMarks then clears canvasSig so the next frame repaints and builds the rest."
  - "measureFurniture is a layout read: it returns early within FURNITURE_EVERY_MS unless the screen size changed, and callers set furniture.at to -Infinity to force a read when the view opens or its panels change."
  - "When the quick-slot block overlaps the side panel, measureFurniture shifts it with an inline translate, cleared before each measurement and in hideTravelViewHud. src/ui/hudLayout.js also moves pieces by translate, so the inline value overrides a moved block until cleared."
  - "spreadHeld processes the top and foot edges before the sides, because cornersOf narrows each side's stretch by the top and foot labels already placed near its corners."
tags:
  - relay
  - region-channel
  - badges
  - edge-markers
  - hud
---

Region traveller marks let players in the same Daggerfall region see each other across the Overworld before entering near-field peer-to-peer room range.

## Wire Contract and Broadcast Cadence

`src/travel/travellerMarks.js` and `src/net/wire.js` publish compact mark payloads over the region WebSocket topic (`chat:region.N`, `CHAT_REGION_PREFIX`). `validTravellerMark` enforces the exact key set `TRAV_KEYS` (`{px, py, fx, fy, h, m, tv}`), where sub-pixel offsets `fx` and `fy` are quantized to `TRAV_FRACTION` (`1/256` of a map pixel) and `m` indexes `TRAV_MODES` (`foot`, `horse`, `cart`, `ship`). The relay attaches the sender's verified display name from the session token. Moving clients broadcast at most once every `TRAV_SEND_MIN_MS` (`10` s), idle exterior clients send a keepalive every `TRAV_KEEPALIVE_MS` (`120` s), and receivers drop marks older than `TRAV_STALE_MS` (`300` s). Clients that are indoors or alone in their region send nothing. Optional region-chase words (`bd`, `sr`) sit beside the mark in the outer frame and validate via `validTravWords`.

## HUD Decluttering and Edge Pinning

`src/ui/travelViewHud.js` and `src/travel/travelViewMarks.js` project active marks onto the Overworld HUD. `declutterTravellers` merges nearby players within `TV_CROWD_PX` (`36` px on screen, or `TV_CROWD_EDGE_PX = 56` px along the screen perimeter), renders up to `TV_BADGES_MAX` (`6`) nearest badges with `NAME_STACK_GAP` (`2` px) vertical spacing, and throttles DOM/canvas creation to `BADGE_BUILDS_PER_FRAME` (`16`). Off-screen travellers clamp inside `TV_EDGE_MARGIN` (`28` px) via `edgeHold`, dodging active HUD panels measured by `measureFurniture`.
