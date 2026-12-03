---
slug: ui-arc-overview
title: "UI Arc: Classic Native Windows and the Enhanced Skin"
domain: ui
kind: overview
parent: null
files:
  - src/ui/hotbarStyle.js
  - src/ui/uiPrefs.js
  - src/ui/nativePanel.js
  - src/ui/pauseDoor.js
  - src/ui/charSheetDoor.js
  - src/ui/inventoryDoor.js
  - src/ui/travelMapDoor.js
  - src/scenes/shared.js
  - src/ui/settingsMap.js
  - src/scenes/worldModes.js
  - src/scenes/exterior.js
  - src/scenes/dungeonContext.js
  - src/ui/worldKeys.js
  - src/mods/overhauls.js
routes: []
tables: []
replacesBible:
  - "10-UI/UI-Arc.md"
related:
  - ui-overlays-and-localization
  - four-hosts-and-modal-frame
  - scene-router-and-boot-doors
  - ui-arc-notices-and-message-boxes
  - ui-arc-input-dispatch-and-key-edges
  - ui-arc-quickslot-diamond
  - ui-arc-enhanced-inventory-and-pack
  - ui-arc-front-door-intro-and-brand
invariants:
  - "Classic native windows draw on a virtual 320x200 panel (src/ui/nativePanel.js loadImg/drawImg/drawImgSub/drawRect/shadowText/pointToNative) at verbatim DFU rects; enhanced-only features never alter classic window behavior."
  - "One construction seam per window (openPauseFlow, createCharSheetWindow, buildTravelMapWindow, createChargenWindow) serves all four hosts."
  - "shared.claimFrame() returns a monotonic generation token checked at the top of every host rAF frame and claimed before endRunToTitleMenu unwinds."
  - "pauseMenuAct in src/ui/pauseDoor.js closes the window before running save, load, or exit, matching the classic order, so a HUD line from the hook is not hidden under the opaque window. Its callers are pauseDoor.js and src/ui/charSheetDoor.js."
  - "enhancedPauseOverlay in src/ui/pauseDoor.js unmounts the view and removes the host before setting fired, which done reports, so done is never true while the host is still in the DOM."
  - "setUiSkin returns null when the prefs store refuses the write; uiChoiceUrl in src/mods/overhauls.js then puts the skin in the reload URL so a browser that refuses storage still boots the chosen skin."
traps:
  - "Wiring a window door into one host only breaks four-host parity; import the shared door module instead."
  - "A host or window without a backing subsystem must state the limitation rather than show empty or false data."
  - "pauseOpts in src/ui/pauseDoor.js uses ?? {} because a default parameter fires only on undefined, so a hard null passed as door options does not throw on .at. src/scenes/worldModes.js, src/scenes/exterior.js, src/scenes/dungeonContext.js, and src/ui/worldKeys.js read door options through it."
  - "pauseMenuAct calls hooks.relock in the click that triggers the action, for every action except exit, handoff, and a resume handled by onResume. Pointer lock needs a user gesture, so a relock on the next frame would be refused."
dfu:
  - Assets/Scripts/Game/UserInterfaceWindows/DaggerfallHUD.cs
  - Assets/Scripts/Game/UserInterfaceWindows/DaggerfallInventoryWindow.cs
tags:
  - ui
  - skins
  - native-panels
  - enhanced
  - four-hosts
---

# UI Arc: Classic Native Windows and the Enhanced Skin

Bunnyfall pairs classic 320x200 native canvas windows with an enhanced DOM skin while sharing a single construction door per window across all four hosts.

- **Skin Selection and Native Panel Primitives:** `isEnhanced` in `src/ui/hotbarStyle.js` selects the enhanced skin by default, while `?skin=classic` overrides per page load. Classic windows draw on a 320x200 virtual canvas via `loadImg`, `drawImg`, `drawImgSub`, `drawRect`, `shadowText`, and `pointToNative` in `src/ui/nativePanel.js`.
- **Shared Window Doors:** All four hosts open windows through shared seam modules: `pauseDoorReady`, `openPauseFlow`, and `openClassicPauseFlow` in `src/ui/pauseDoor.js`, `charSheetDoorReady` and `createCharSheetWindow` in `src/ui/charSheetDoor.js`, `inventoryDoorReady` in `src/ui/inventoryDoor.js`, and `travelMapDoorReady` in `src/ui/travelMapDoor.js`.
- **Settings Categories and Frame Tokens:** `CATEGORIES` in `src/ui/settingsMap.js` defines 9 tabs: Graphics, Gameplay, Combat, World, Interface, Audio, Controls, Accessibility, and Mods & files. In `src/scenes/shared.js`, `claimFrame` increments `_frameGeneration` and returns a token verified at the start of every host animation frame and claimed before `endRunToTitleMenu` unwinds.
