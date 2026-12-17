---
slug: "controls-helm-saddle-pad-and-touch"
title: "Helm Keys, Saddle Panel, Pad Interact, Touch Slot, and Shift-Stow"
domain: "ui"
kind: "subcard"
parent: "controls-keybinding-registry-overview"
files:
  - "src/ui/inputActions.js"
  - "src/systems/naval/comeSailAway.js"
  - "src/ui/enhancedHelm.js"
  - "src/ui/enhancedSaddle.js"
  - "src/ui/hudLayout.js"
  - "src/ui/hudPlacer.js"
  - "src/travel/saddleHost.js"
  - "src/travel/horseCart.js"
  - "src/player/mwView.js"
  - "src/ui/plusPad.js"
  - "src/ui/gamepadInput.js"
  - "src/ui/touchButtons.js"
  - "src/ui/enhancedInventory.js"
  - "src/homes/decorTool.js"
  - "src/scenes/world.js"
  - src/ui/enhancedControls.js
  - src/ui/enhancedNotice.js
  - src/ui/input.js
  - src/travel/travelMapWorld.js
  - src/ui/gamepad.js
  - src/ui/enhancedHotbar.js
routes: []
tables: []
replacesBible:
  - "10-UI/Controls.md"
related:
  - "controls-keybinding-registry-overview"
  - "come-sail-away-helm-and-sail-handling"
  - "horse-coats-3d-courser-and-saddle"
invariants:
  - "Come Sail Away defaults: Quote BoatDisembark, Semicolon BoatToggleLight, End BoatToggleSail, BracketRight/BracketLeft/Backslash trims, NumpadMultiply/NumpadSubtract/NumpadEnter time scale up/down/reset."
  - "HELM_RUDDER_ACTIONS = { MoveLeft: 'TurnLeft', MoveRight: 'TurnRight' }: at a helm the arrows steer the rudder and the view does not turn."
  - "W/Up step ladderUp and S/Down step ladderDown in src/systems/naval/comeSailAway.js; IRONS_TELL_DEG = 40, IRONS_TELL_WAY = 0.4."
  - "SADDLE_PANEL_MODES = ['auto', 'always', 'off'] (When needed default); F2 = SaddlePanel toggles it."
  - "While the bindings window waits for a button, every pad press down is added to capturedHeld, and padDown and uiDown read it as up until it is released, so it never becomes Back or a click."
  - "A pad action bound to no key, such as TravelView by default, goes to the host's padAction hook, because a synthetic press of an unbound code reaches nothing."
  - "While the quick-loot plaque lists rows, the helm panel is up, or the King's Gambit board is up, checked in that order, the d-pad's bare tap and hold actions do not fire. LB or RB plus a direction still presses a crossbar slot."
  - "Under Plus, domWindowUp rechecks every 0.2 seconds for a visible direct child of the body whose id starts with enhanced-. A window no other check reports needs that id prefix to count as up."
  - "The pad counts a window as up when hooks.overlayActive says so or, under Plus, when the host paused hook, overlayOpen, or domWindowUp does. Any one of them puts the pad in pointer mode."
  - "While the spyglass is up, a fresh press of GLASS_PAD_ZOOM (JoystickButton9, the right stick click) calls hooks.glass.zoom, and the button is not sent as a synthetic key press until it is released."
  - "ensureGhostDeps loads the boss bar, party, revenant, loot, saddle, helm, and event board modules with dynamic import so src/ui/hudLayout.js adds no static edge into them; their editor previews appear after the load finishes."
  - "By default KeyK is shared by Spyglass and FollowPaths: travelFollowPressed in src/travel/travelMapWorld.js reads FollowPaths only when the player is not aboard, so ashore K follows the road and aboard it works the spyglass."
  - "Bump PLUS_PAD_LAYOUT_VERSION whenever PLUS_PAD_LAYOUT or PLUS_PAD_RETIRED changes, so ensurePlusPadLayout runs again once for stores still on the old default."
  - "The first four CROSSBAR_POS entries follow DPAD_CODES order (up, down, left, right), so with a bumper held the d-pad presses slots 1 to 4 of that bumper's set. A bare d-pad press never reaches a slot."
  - "src/ui/enhancedHotbar.js registers with registerCrossbar in src/ui/plusPad.js, and src/ui/gamepadInput.js reads crossbarApi from there. Neither imports the other, which avoids an import cycle."
  - "Guard is on LB (JoystickButton4, D-19). While the crossbar is in force a held LB or RB still sends its own binding from the first frame, so a parry needs no tap or hold wait; a slot pressed during that hold uses the slot and drops the bumper (P.holdUsed) until it is released."
  - "In the Plus bindings card only a row marked bumper (Raise shield) may take LB or RB while the crossbar is in force; a swap never hands a crossbar bumper to another row, it unbinds that row instead."
  - "TAB_GROUPS order sets priority: activeTabStrip returns the first visible strip with more than one enabled visible tab, trying .packtabs, .px-tabs, [role=\"tablist\"], then nav.rail."
traps:
  - "PLUS_PAD_SINCE names the layout version that added a row. A store already on layout 2 or later gets only the newer rows, so a row the player cleared or moved is not put back when the version is bumped."
  - "Slash, Minus and Equal are DECOR_FREE_KEYS (decorator grid); never ship a world default there."
  - "Helm and saddle panels are HUD pieces '.helmpanel .helmpanel-bar' and '.saddlepanel .saddlepanel-bar' (buildHelmPreview, buildSaddlePreview); they move only in the Enhanced Plus HUD editor (Alt+U)."
  - "Tap buttons call `preventDefault` on `mousedown` so they never take keyboard focus; a focused button is clicked again by the next Space or Enter, such as the keyup that leaves the helm."
  - "Saddle panel buttons cancel `mousedown` so they never keep keyboard focus; a focused button is clicked again by the next Space or Enter that look keys send through."
  - "`synth` dispatches pad key events on `document` (on `window` only when there is no document), because a window-targeted event never reaches document listeners, including the capture listener in `src/ui/enhancedControls.js` that binds buttons."
  - "Under Plus, buttons held when a window opens or closes go into `P.stale` and are ignored until released, so the button press that opened a window is not read again as Back, and the press that closed it is not read as Inventory."
  - "`src/ui/hudPlacer.js` stays import-free so modules on the quest herald path, such as `src/ui/enhancedNotice.js`, can request a layout sweep through `placeHudPieces` without importing `src/ui/hudLayout.js`, which seats its sweep through `seatHudPlacer`."
  - "attachGamepad calls noteHostInput before it returns null for a missing Gamepad API, so hostPaused in src/ui/input.js, read by the hotbar keys, still sees the host's paused hook when no pad is present."
  - "src/ui/enhancedControls.js is imported dynamically after attach; paneCapturing reads false until the import resolves and stays false if it fails."
  - "Mouse moves are ignored for 300 ms after any pointer lock change, because releasing the lock brings a trusted mousemove carrying a jump. Synthetic moves never count as a hand on the mouse."
  - "Pointer events from the pad cursor carry the real held-button mask: a move reports the buttons actually held, a press its own button, a release none, so windows that read buttons do not see a drag on hover."
  - "The bare d-pad tap-or-hold timers reset when the crossbar is out of force, such as a window being up, and when the pad drops, so a press begun earlier never fires its tap after the window closes or the pad returns."
  - "In pointer mode the UI click codes are removed from the pressed set, so a raw pad code or its mouse alias cannot advance a dialog before the pointer event lands."
  - "Outside Plus, the swing button's press and release edges run before the look is read, so on the frame the button lifts the stick turns the camera again instead of dragging."
  - "PLUS_PAD_UI parks MiddleClick on JoystickButton19, a button a standard pad never reports, because a joystick-UI action left empty is autofilled back to its default (JoystickButton2, now Ready Weapon) on the next load."
  - "applyPlusPadLayout drops SwingWeapon from JoystickAxis10Button0 and, when SwingWeapon has no other binding, marks it removed, because RT attacks through the joystick-UI RightClick and the default secondary must not be autofilled back."
  - "src/ui/gamepadInput.js fires the tap of a bare d-pad direction that has a hold on release, unless the hold already fired. A direction with no hold fires its tap on press."
  - "TravelView has no default key binding, so its d-pad press goes through the hooks.padAction callback that fireDpad in src/ui/gamepadInput.js calls, not a synthetic key press."
  - "visible skips nodes inside an [inert] subtree, so activeTabStrip never offers tabs under an inert subtree to the bumpers."
  - "domHoverChange dispatches the leave and enter events itself, because a synthetic move never raises mouseenter or mouseleave and DOM hover listeners depend on them."
  - "markHover adds the plus-pad-hover ring class, because a synthetic pointer never lights the :hover state."
dfu: []
tags:
  - "helm"
  - "saddle"
  - "gamepad"
  - "touch"
  - "inventory"
---

# Helm Keys, Saddle Panel, Pad Interact, Touch Slot, and Shift-Stow

Vehicle HUD bars, gamepad layouts, touch slots, and inventory shortcuts connect specialized world controls to the central input registry.

- **Helm Keys and Rudder Remap:** Come Sail Away binds `Quote` to `BoatDisembark`, `Semicolon` to `BoatToggleLight`, `End` to `BoatToggleSail`, `BracketRight`, `BracketLeft`, and `Backslash` to sail trims, and `NumpadMultiply`, `NumpadSubtract`, and `NumpadEnter` to time scale up, down, and reset (`src/ui/inputActions.js`). In `src/systems/naval/comeSailAway.js`, `W/Up` and `S/Down` step `ladderUp` and `ladderDown` with `IRONS_TELL_DEG = 40` and `IRONS_TELL_WAY = 0.4`, while `HELM_RUDDER_ACTIONS` (`{ MoveLeft: 'TurnLeft', MoveRight: 'TurnRight' }`) steers the rudder with arrow keys without turning the camera. `Slash`, `Minus`, and `Equal` remain reserved in `DECOR_FREE_KEYS` (`src/homes/decorTool.js`).
- **Saddle and Helm HUD Bars:** `SADDLE_PANEL_MODES` (`['auto', 'always', 'off']`, defaulting to `'auto'`) toggles via `F2` (`SaddlePanel` in `src/ui/enhancedSaddle.js`, `src/travel/saddleHost.js`) and invokes `openWagonCargo` (`src/travel/horseCart.js`) and `mwViewCanTogglePerspective` (`src/player/mwView.js`). Both `.helmpanel .helmpanel-bar` (`src/ui/enhancedHelm.js`) and `.saddlepanel .saddlepanel-bar` register `buildHelmPreview` and `buildSaddlePreview` in `src/ui/hudLayout.js` and `src/ui/hudPlacer.js`, repositioning only inside the `Alt+U` HUD editor.
- **Gamepad, Touch, and Shift-Stow:** `Interact` binds to `JoystickButton1` in the classic secondary table (`src/ui/gamepadInput.js`) and `JoystickAxis9Button0` (LT) in `src/ui/plusPad.js` (`PLUS_PAD_LAYOUT_VERSION = 3`, which also puts `Guard` on LB). `TOUCH_BUTTON_DEFAULTS.touchButton3 = 'Interact'` in `src/ui/touchButtons.js` extends the touch corner to `16..344` px, and Shift-clicking a pack item in `src/ui/enhancedInventory.js` stows the stack into the adjacent store.
