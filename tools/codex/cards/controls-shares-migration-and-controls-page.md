---
slug: "controls-shares-migration-and-controls-page"
title: "Key Shares, Saved-File Migration (v3), and the Enhanced Controls Page"
domain: "ui"
kind: "subcard"
parent: "controls-keybinding-registry-overview"
files:
  - "src/ui/inputActions.js"
  - "src/ui/controlsConfig.js"
  - "src/ui/enhancedControls.js"
  - "src/ui/notify.js"
  - "src/ui/input.js"
  - "src/main.js"
  - src/ui/controlsWindow.js
  - src/mods/modSettings.js
routes: []
tables: []
replacesBible:
  - "10-UI/Controls.md"
related:
  - "controls-keybinding-registry-overview"
  - "ui-arc-input-dispatch-and-key-edges"
invariants:
  - "KEYBINDS_VERSION = 4 (v4, R6.2b: `WeaponTechnique` joins HIDDEN_ACTIONS, so a v3 file's key for it is let go); loadOrCreateBindings reads data.version (missing = 1) and runs migrateKeyBinds(store, from)."
  - "migrateKeyBinds order is law: 1) LET_GO frees E/AbortSpell, Backquote/ToggleConsole, ControlLeft/Slide (below v2) and AltLeft/Sneak (below v3), and strips any key from HIDDEN_ACTIONS; 2) resetDefaults(store, true) autofills free codes; 3) v1-only mod legacy keys land only on codes still free."
  - "migrateKeyBinds returns { moved, kept, lost }; main.js routes keybindCarryNotes(report) lines to notify.hudTextWhenShown for 12 s."
  - "One owner per key by default; shareBinding adds a player-chosen second action ('Use for both', SHARE_KEY_LABEL); the replace prompt reads '<key> is used by <who>. Give it to <action> instead?'."
  - "`getDuplicates` records every combo's modifier before the plain pass and sorts combos first, as Daggerfall Unity's order-by selector does, so a later bare bind of that modifier reads as a duplicate. Unbound (`null`) is skipped."
  - "`setBinding` must first remove the code from the other dict, then clear the action's old code in this dict, then bind. Reordering leaves a code or an action bound twice."
  - "The keybind carry report is delivered once, by whichever of bindings() or setKeybindNoticeSink runs second, because src/ui/input.js cannot reach the HUD notifier and src/main.js hands the sink in."
  - "The FollowPaths key migration reads the stored Travel Options value as an index into its six options; an index past the last option takes the custom key from RoadsIntegration.FollowPathsCustomKeyBind (src/mods/modSettings.js)."
  - "serializeKeyBinds writes sharedActionKeyBinds and sharedSecondaryActionKeyBinds only when a share exists, so a store without shares serializes without those keys."
  - "loadKeyBinds restores a removedSecondaryActions mark only for an action that holds no secondary binding, so a file that lists a secondary-bound action as removed is read as the binding."
  - "loadOrCreateBindings saves the store right after migrating a file older than KEYBINDS_VERSION, so the carry of old mod keys and the player's notice run once."
traps:
  - "Carrying mod legacy keys before the autofill let saved values steal E/G from the new defaults (AUDIT KB1 F1-F3)."
  - "The Enhanced Controls page stages edits; nothing saves until Confirm, and leaving discards. Rows show UNSAVED_ROW 'Not saved yet. Press Confirm.' with an unsavedEdits count."
  - "`applyUnsavedKeybinds` compares each staged code with the store as it stood before the apply began, so a moved key still marks its old holder removed and autofill does not restore the default."
  - "The clear-binding handler calls `preventDefault` before its armed-capture guard, so a refused right-click does not open the browser context menu over an armed pane."
  - "`checkDuplicates` with `{ yield }` stages a yielded action's key to `null` in both dicts when it clashes with a different key held by an action the window can draw. Both classic controls windows pass `PORT_ACTIONS`, because the classic art has no free rect for the port's `SocialInteract` row, so only the enhanced pane can rebind it."
  - "A mouse press while the classic capture is armed binds that button. The DOM orders buttons left, middle, right while Unity orders left, right, middle, so `mouseCode` reads the one `MOUSE_CODES` table in `src/ui/input.js`. The classic grid cannot enter a modifier plus button combo because it receives no modifier flags."
  - "A full `resetDefaults` clears the primary dict but not the secondary dict, so a secondary binding on a non-default code survives the reset. This matches Daggerfall Unity."
dfu:
  - "Assets/Scripts/Game/LevitateMotor.cs"
tags:
  - "keybinds"
  - "migration"
  - "shares"
  - "controls-page"
---

# Key Shares, Saved-File Migration (v3), and the Enhanced Controls Page

Saved keybindings migrate through `KEYBINDS_VERSION = 4` in strict three-step order while supporting shared key slots and staged edits in the Enhanced Controls page.

- **Version 3 Migration Order:** `loadOrCreateBindings` in `src/ui/controlsConfig.js` checks `data.version` (defaulting missing values to `1`) and runs `migrateKeyBinds(store, from)` in `src/ui/inputActions.js`. First, `LET_GO` releases `E/AbortSpell`, `Backquote/ToggleConsole`, and `ControlLeft/Slide` below v2, releases `AltLeft/Sneak` below v3, and strips all codes from `HIDDEN_ACTIONS`. Second, `resetDefaults(store, true)` autofills free key codes with current defaults so legacy mod bindings cannot steal `E` or `G`. Third, v1 legacy mod keys claim only codes that remain free. `src/main.js` passes `keybindCarryNotes(report)` from `{ moved, kept, lost }` to `notify.hudTextWhenShown` (`src/ui/notify.js`) for 12 seconds.
- **Default and Player Key Shares:** `DEFAULT_SHARES` pairs `ArrowUp` (`BoatSailUp` beside `ActChoice`), `ArrowDown` (`Professions` beside `BoatSailDown`), and `KeyK` (`Spyglass` beside `FollowPaths`) only while the primary key owner still matches its default partner. When a conflict occurs, the prompt asks `<key> is used by <who>. Give it to <action> instead?` or lets `shareBinding` attach a second action via `SHARE_KEY_LABEL` (`'Use for both'`).
- **Staged Enhanced Controls Page:** `src/ui/enhancedControls.js` stages edits until Confirm, displays `UNSAVED_ROW` (`'Not saved yet. Press Confirm.'`) with `unsavedEdits`, clears bindings on right-click or row `X`, and surfaces `floatHint` and `sharedFloatNote` (`LevitateMotor.cs:86-89`).
