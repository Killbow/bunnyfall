---
slug: held-map-overview
title: "Held Map: Runtime-Inked Parchment Replacing the Relief Overworld Map"
domain: ui
kind: overview
parent: null
files:
  - src/ui/heldMap.js
  - src/ui/travelMapDoor.js
  - src/ui/mapSkin.js
  - src/ui/townMapDoor.js
  - src/ui/automapDoor.js
  - src/ui/windowStack.js
  - src/player/mwView.js
  - public/art/held-map.png
  - src/ui/enhancedStyle.js
  - src/ui/enhancedNotice.js
routes: []
tables: []
replacesBible:
  - "10-UI/Held-Map-Arc.md"
related:
  - held-map-ink-cartography-and-zoom-bands
  - held-map-sprite-and-hands-lanes
  - held-map-travel-options-and-filter-key
  - tamriel-held-map-ink
  - ui-arc-overview
invariants:
  - "The enhanced skin's travel door builds HeldMapWindow only when heldMapWorn() (isEnhanced() && getPref('heldMap') && a DOM). Otherwise it builds the classic TravelMapWindow, or null without TRAV0I00 art (src/ui/travelMapDoor.js createTravelMapWindow)."
  - "travelMapDoorReady() is heldMapChosen() || travelMapArtLoaded(). The held map reads no ARENA2 art, so it is ready wherever it is chosen."
  - "The only picture shipped is the port's own sprite, public/art/held-map.png, resolved as HELD_MAP_URL against APP_ROOT from appRootFrom(import.meta.url) (src/platform/appRoot.js) so /play/index.html resolves it correctly."
  - "The window sets holdsScreen = true and hidesHud = true. windowStack.hidesHud hides the vitals without pausing the world."
  - "Hosts call mwViewFirstPerson() before the window's first tick so the Morrowind arm can take the sheet. Close does not restore third person."
  - "The three map doors (travel, town, automap) share one switch: heldMapWorn in src/ui/mapSkin.js (MAP-TOGGLE, Features 'enhanced-map', pref 'heldMap', on by default)."
  - "The info box notice uses its own owner object, _infoOwner, separate from the window itself, which owns the card notice. One shared owner would let raising the info box blank a card refusal."
  - "The card refusal and the info box notices arm no watchdog, so they stay up until a later noticeHold call clears them or noticeRelease in _teardown removes them."
  - "The tab strip layout is computed even without a 2D context, because the tab hit test uses that layout and a headless window still has tabs a press can reach."
  - "The travel view button starts a close with kind 'travelView'. deps.onTravelView fires from _fireCommit after the sheet is lowered, or on dispose."
  - "_hoverLabel answers in a fixed order: waypoint flag, party member, quest diamond, raid, star, festival, quest place, ring core, marks, then gate rings and plain ground. A press picks the marker first, ignoring raid, star, and festival cards."
traps:
  - "The 3D relief map module `overworldMap.js` was retired (MAP1, the previous owner's choice). Its successor is the World Map (world-map-3d-overview), a separate window in front of this one; do not bring back the old render pass, cloud veil or camera flight."
  - "isTravelMap initializes false and derives as this._slot.ids.includes('world'); screen-holding questions read holdsScreen (EM-BUG1)."
  - "The `hmmodal` class that makes the chrome pointer-dead follows `modal`, not `open`, because the panel arm draws no box yet must keep the search, Close, ports button, and card dead."
  - "dispose fires the pending commit before _close, and _fireCommit clears it first. A host whose onTravel disposes the window again re-enters safely, and onClose still runs once."
  - "_teardown runs inside _close before done turns true, so Escape, Close, commit, and dispose all release the DOM and the holder through the same path."
  - "_teardown deletes globalThis.__heldMap only when it still holds this window probe function. An unconditional delete would remove the probe of a newer window."
  - "The tip card sits inside chrome zoomed by --hm-ui, so _showTip divides its left and top by paper.k. Outside the hands lane, _paperPoint divides client offsets by k the same way."
  - "While the info shows on the panel, .hmbox stays display:none and the root keeps hmmodal, because an empty .hmbox would paint a bordered blank over the map."
  - "The root pointerdown capture handler closes an open info box, stops propagation, and cancels the default, so the press neither pans, picks, nor focuses the search field."
  - "After a press closes the info box, _swallowClick makes the root click capture handler eat the click that follows, so Close, Begin, and the ports button do not fire."
  - "Touch and pen pointerleave keeps a tap's card while _tipUntil is set, because a finger leaves the stage as it lifts. The tick hides the card when _tipUntil passes."
  - "The held map exits any pointer lock when it mounts, so mouselook's lock never survives the map."
dfu: []
tags:
  - held-map
  - travel-map
  - enhanced
  - ui
  - map-toggle
---

# Held Map: Runtime-Inked Parchment Replacing the Relief Overworld Map

The Held Map replaces the retired 3D relief overworld map (`overworldMap.js`) with a runtime-inked parchment sheet held in first person, requiring no `ARENA2` travel-map raster art.

- **Shared Map Skin Switch and Door Readiness (`src/ui/mapSkin.js`, `src/ui/travelMapDoor.js`, `src/ui/townMapDoor.js`, `src/ui/automapDoor.js`):** Travel, town, and dungeon automap doors share `heldMapWorn()` (`isEnhanced() && getPref('heldMap')` with a DOM, controlled by the `'enhanced-map'` feature toggle and `'heldMap'` preference, enabled by default). `createTravelMapWindow` builds `HeldMapWindow` when `heldMapWorn()` is true, falls back to classic `TravelMapWindow` when `TRAV0I00` art is loaded, or returns `null`. `travelMapDoorReady()` evaluates `heldMapChosen() || travelMapArtLoaded()`.
- **Lifecycle, Raise Animation, and HUD State (`src/ui/heldMap.js`, `src/ui/windowStack.js`, `src/player/mwView.js`):** `HeldMapWindow` moves through phases `'opening'`, `'map'`, and `'closing'` (`OPEN_S = 0.42` s, `CLOSE_S = 0.36` s) across either the `'sprite'` or `'hands'` lane. In the sprite lane, `_setRaise` eases the stage with smoothstep `translateY` while the chrome fades; in the hands lane nothing slides. Hosts call `mwViewFirstPerson()` before the first tick (returning whether the view moved and preserving the remembered zoom distance; closing does not restore third person). The window sets `holdsScreen = true`, `hidesHud = true` (read by `windowStack.hidesHud` to hide vitals without pausing the world), and `isTravelMap = this._slot.ids.includes('world')`.
- **Bundled Sprite Asset and Probe (`src/ui/heldMap.js`, `public/art/held-map.png`):** `public/art/held-map.png` resolves as `HELD_MAP_URL` against `APP_ROOT` (`appRootFrom(import.meta.url)`). Opening installs `globalThis.__heldMap` (`_probeFn`) and disposing removes it.
