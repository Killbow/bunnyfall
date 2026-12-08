---
slug: "controls-keybinding-registry-overview"
title: "Controls: One Keybinding Registry, Mod Gates, and Window Keys"
domain: "ui"
kind: "overview"
parent: null
files:
  - "src/ui/inputActions.js"
  - "src/ui/input.js"
  - "src/ui/controlsConfig.js"
  - "src/ui/controlsWindow.js"
  - "src/ui/mouseControlsWindow.js"
  - "src/ui/enhancedControls.js"
  - "src/ui/dialogShortcuts.js"
  - "src/mods/modSettings.js"
  - "src/player/motor.js"
  - "src/ui/modeWheel.js"
  - "src/player/pointerLock.js"
  - "src/ui/chatPanel.js"
  - "src/ui/screenshot.js"
  - "src/ui/shotGallery.js"
  - src/ui/hudShortcuts.js
  - src/scenes/world.js
routes: []
tables: []
replacesBible:
  - "10-UI/Controls.md"
related:
  - "controls-shares-migration-and-controls-page"
  - "controls-helm-saddle-pad-and-touch"
  - "ui-arc-input-dispatch-and-key-edges"
  - "come-sail-away-helm-and-sail-handling"
invariants:
  - "Every world action, mod action, and Bunnyfall-only action lives in one registry, src/ui/inputActions.js (ACTIONS, DEFAULT_BINDINGS, ACTION_GROUPS, MOD_ACTIONS, HIDDEN_ACTIONS)."
  - "actionLive is the single gate: a game action always responds; a mod action responds only while modLatchedOn(vendor) ?? modSetting(vendor, 'Enabled') is true, and its key stays bound."
  - "Window keys (Escape, Enter, map arrows and +/-, message-box Y/N, DaggerfallShortcut letters via src/ui/dialogShortcuts.js) respond only while their window is on top and are not in ACTION_GROUPS."
  - "HIDDEN_ACTIONS = ['ToggleConsole', 'Slide']: retained in ACTIONS for positional saves, shipped unbound, and not shown in the controls window."
  - "Stored mouse codes stay Unity's `Mouse0` left, `Mouse1` right, and `Mouse2` middle in the store, saves, and swing routing; only the `MOUSE_NAMES` labels read L, R, and M."
  - "`normalizeCode` maps a native window's raw `e.code` and the dungeon overlay's `char:<k>` and named codes (`confirm`, `back`, `up`, `down`) to one browser code, so every shortcut lookup goes through it."
  - "The shortcut dictionary is rebuilt whenever the current language's `DialogShortcuts` database changes. A translation pack's file replaces the whole table, so a button it lacks has no hotkey instead of falling back to the English letter."
  - "Shift-F11 is the default `ToggleRetroPP` chord and F11 is the default QuickLoad key. The overlay QuickLoad branches in `routeKey` (`src/ui/input.js`) and `src/scenes/world.js` test `retroToggleKey` first, so the chord does not also quick load."
  - "New entries go at the end of `ACTIONS`. `KEY_GROUPS` in `src/ui/controlsWindow.js` indexes `ACTIONS` by position, so removing or reordering entries moves the controls window buttons."
  - "routeAction passes togglePause one options object holding setPlayerPos, never a bare function, because the host togglePause functions read their first argument as options."
  - "pairedCodes keeps a key in its map with a null partner when a later action holding only that key drops the pair, and deletes the partner's entry, so isPairedCode still returns true for the key. This matches DFU."
traps:
  - "Never test a literal e.code in a host for a world action; bind an action so the Controls pane can move it."
  - "Mods latched at mount (Come Sail Away, Travel Options) keep their keys until next load even when switched off mid-game."
  - "`splitCamel` and `formatButtonText` split camel case with a captured lower-upper pair, never a regex lookbehind, because Safari before 16.4 fails to parse lookbehind and this module sits in the chunk the menu and world both import."
  - "The menu's Escape handler is a capture listener that runs before the pane's document listener, so it must return while `captureArmed()` is true, or Escape is eaten instead of being bound."
  - "`keyboardModifiers` counts a held left or right side from the held-keys set only while the event's matching `ctrlKey`, `shiftKey`, or `altKey` is down. A keyup lost to a focus change leaves a stale side, which would read Shift-F11 as F11."
  - "`pairedCodes` holds only codes of actions bound in both dicts, each mapped to the action's other code. It is not a set of codes bound in either dict. Daggerfall Unity's `GetUnaryKey` and `ModifierOnlyHeld` read it to ask whether a combo is bound, so its Shift + Space never held Jump back; `codeDown` and `modifierOnlyHeld` in `src/ui/input.js` read the bindings instead (`comboBound`), so a modifier held first gives its key to the combo alone."
  - "A combo is stored with the left modifier (`ShiftLeft+KeyK`); `codeDown` and `actionsOf` accept either side held. A bare bind stays side-specific: Run on Left Shift does not run on Right Shift."
  - "While the wheel is open, its capture-phase `mousedown` listener stops the event and confirms the spoke, and its `mouseup` listener swallows the matching release, so the click does not also reach the game."
  - "addRemovedPrimaryAction marks an action the controls page unbound on purpose; without the mark, resetDefaults with autofill rebinds the default key on the next load."
  - "loadActionKeybinds writes saved codes straight into the dict instead of calling setBinding, so a hand-edited file that binds two keys to one action loads both, and setBinding's clear-first would collapse them."
dfu:
  - "Assets/Scripts/Game/PlayerMouseLook.cs"
  - "Assets/Scripts/Game/InputManager.cs"
tags:
  - "controls"
  - "keybinds"
  - "input"
  - "mods"
  - "kb1"
---

# Controls: One Keybinding Registry, Mod Gates, and Window Keys

World, mod, and Bunnyfall-only actions share a single keybinding registry in `src/ui/inputActions.js` while dialog shortcuts stay local to active top windows.

- **Unified Registry and Mod Gate:** `ACTIONS`, `DEFAULT_BINDINGS`, `ACTION_GROUPS`, `MOD_ACTIONS`, and `HIDDEN_ACTIONS` (`['ToggleConsole', 'Slide', 'WeaponTechnique']`, retained for positional saves and shipped unbound; the Weapon Technique key retired in R6.2b) live in `src/ui/inputActions.js`. `actionLive` gates dispatch: core game actions always respond, whereas mod actions respond only while `modLatchedOn(vendor) ?? modSetting(vendor, 'Enabled')` in `src/mods/modSettings.js` is true, keeping their bindings intact when disabled.
- **Core World Defaults:** `E` binds `Interact`, `Backquote` binds `AbortSpell`, and `C` binds `Crouch` (handling stealth in `src/player/motor.js` while `Sneak` ships unbound). `Left Alt` binds `ModeWheel` (`src/ui/modeWheel.js`) for Talk, Grab, Steal, and Info, leaving `F1-F4` mode keys unbound. `Digit1-4` bind `QuickUse1`, `QuickUse2`, `QuickSpell`, and `QuickOffHand`; `Digit5-0` bind `Hotbar5-Hotbar10` (`HOTBAR_SLOT_ACTIONS`), and `hotbarInForce` selects between the quickslot diamond and the hotbar. `Home` binds `CenterView`, `F8` binds `PrintScreen` (`src/ui/screenshot.js`, `src/ui/shotGallery.js`), `Comma` binds `HorseMount`, and `Period` binds `HorseSummon`.
- **Cursor and Window Keys:** `Enter` binds `ActivateCursor` (`PlayerMouseLook.cs:190` offline, or claimed online via `claimCursorKey` in `src/ui/chatPanel.js`), and `Y` binds `FreeMouse` (`src/player/pointerLock.js`). Modal window keys (`Escape`, `Enter`, map arrows, `+/-`, `Y/N`, and `DaggerfallShortcut` letters in `src/ui/dialogShortcuts.js`) stay outside `ACTION_GROUPS`.
