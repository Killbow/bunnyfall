---
slug: ui-arc-input-dispatch-and-key-edges
title: "One Dispatch: routeKey, routeAction, and Buffered Key Edges"
domain: ui
kind: subcard
parent: ui-arc-overview
files:
  - src/ui/input.js
  - src/ui/inputActions.js
  - src/ui/controlsConfig.js
  - src/ui/hudLarge.js
  - src/player/pointerLock.js
  - src/ui/touchDevice.js
  - src/scenes/world.js
  - src/scenes/exterior.js
  - src/scenes/dungeon.js
  - src/combat/weaponRig.js
  - src/ui/hud.js
  - src/ui/hudShortcuts.js
  - src/platform/settings.js
  - src/ui/dialogShortcuts.js
  - src/render/retroMode.js
  - src/ui/mouseControlsWindow.js
  - src/scenes/interior.js
  - src/ui/statusReadout.js
  - src/ui/actionText.js
  - src/talk/townTalk.js
  - src/ui/touch.js
routes: []
tables: []
replacesBible:
  - "10-UI/UI-Arc.md"
related:
  - ui-arc-overview
  - four-hosts-and-modal-frame
  - ui-arc-quickslot-diamond
invariants:
  - "routeKey and routeAction (src/ui/input.js) unify keyboard input and HUDLarge clicks (routeLargeHudClick in src/ui/hudLarge.js) through src/ui/inputActions.js."
  - "beginInputFrame rotates key edges once per frame at the head of world.js, exterior.js, and dungeon.js; worldModes.js reads the shared ring without rotating."
  - "BROWSER_STEALS (F1, F3, F5, F6, F11) is checked first by every host keydown handler."
  - "routeKey declines POLLED_ACTIONS (ReadyWeapon, SwitchHand, SwitchLoadout, QuickUse1, QuickUse2, QuickSpell) so polled actions do not double-fire."
  - "`swingKeyHeld` counts only non-mouse codes bound to `SwingWeapon`, because the mouse handlers already feed their own press; counting mouse codes here would feed one swing twice."
  - "`routeKeyAction` returns true for an auto-repeated keydown (`e.repeat`) without routing it, so a held key fires once, as Daggerfall Unity dispatches on the press edge. `QuickDial` and polled actions are handled before that check."
  - "`saveKeyBinds` raises `onSavedKeyBinds` even when the storage write fails, because the advanced controls window saves its settings in that handler and must not lose them with the keybind blob."
  - "routeLargeHudClick returns true for a middle or other non-left, non-right click over a bar panel and runs nothing, when the large HUD is on, the cursor is free, and no window is up. The bar binds only left and right clicks, so that click never reaches the world."
  - "hotkeyHit compares modifiers exactly through checkSetModifiers in src/ui/dialogShortcuts.js, so Shift-F10 (HUDToggle) does not answer a plain F10. LargeHUDToggle (F10) is retired with the canvas HUD: hudShortcutKey no longer answers it and largeHudEnabled() is always false."
  - "heldModifier returns only the last held combo modifier, in the order comboModifiers lists them, so a second held modifier replaces the first as the plain-key suppressor, as in Daggerfall Unity."
  - "held, swingKeyHeld, and actionsOf (when given keys) run pollLatch over every combo modifier before reading, as does pressed or released with a non-empty edge set, because only pollModifier writes the held-first flags that plain-key suppression reads."
  - "swingButton returns -1 when SwingWeapon has no mouse binding, and swingHeld then reads key bindings through swingKeyHeld."
  - "typedChar returns the character from an overlayAction char: string, else the single-character event key, else the digit of a Digit or Numpad key code, and null otherwise."
  - "routeKey returns false for a text-entry target with or without an overlay, so the host neither routes nor prevents the key and the field receives every letter."
  - "routeAction keeps the ReadyWeapon, QuickUse1, QuickUse2, and QuickSpell arms although routeKey declines them through POLLED_ACTIONS, because a click in the large HUD in src/ui/hudLarge.js calls routeAction directly."
  - "routeAction first calls statusReadoutTakesAction, which closes a live status readout when the action is one of the window actions in STATUS_YIELD_ACTIONS so the key window can take the slot. Only Escape is spent by that close."
  - "The routeAction arms for optional doors, such as Rest, QuickSave, and Status, return false when the host ctx lacks the door, so the host does not treat the key as spent and swallow it."
  - "Stick axes and held buttons release through liveNeeds, so a key code shared by two of them, such as ShiftLeft in a combo binding, stays down until the last holder lets go. Each control clears its own entry first."
traps:
  - "Deriving edges from held state loses sub-frame taps at low FPS; use keyEdges/noteKeyDown/noteKeyUp/pressed/released."
  - "Multi-binding dispatch must stop iterating shared-key actions once a window opens, or one keypress stacks windows."
  - "Capture-phase Enter cursor toggle must ignore text entry targets (isTextEntryTarget)."
  - "A pointer-lock loss within `TOUCH_UNLOCK_MS` of a touch event comes from the finger, not from Escape, because Gecko ends any lock on the next touch event; treating it as Escape opens the pause menu on every tap."
  - "The cursor-toggle keydown listener must stay on the capture phase, so `isWindowUp()` is read before bubble listeners close a window on Enter; otherwise the dismissing press also frees the cursor."
  - "`hud.js` and `hudLarge.js` import each other; the cycle is safe only because both sides use the other module's exports at call time, never at module load."
  - "`src/ui/hudShortcuts.js` imports only `src/platform/settings.js`, `src/ui/dialogShortcuts.js`, and `src/render/retroMode.js`, none of which reach `src/ui/input.js`, so `input.js` can import it without a cycle. `src/ui/hudLarge.js` imports `input.js`."
  - "`modifierOnlyHeld` scans every held key with no early exit at the modifier, and omits the one-key arm because the Daggerfall Unity held-key array has a fixed length of six."
  - "`pollModifier` raises the held-first flag only on a clean scan and lowers it only when the modifier is up. With a disqualifying key held it assigns nothing, and an else branch there would break the combo order."
  - "Plain-key suppression in `codeDown` reads the held-first flag stored by `pollModifier` and does not recompute it from the held set, so pressing the key before the modifier still fires the plain action."
  - "Listeners without a host key ring use `eventAction` or `eventActions`, which write nothing. Passing a made-up ring to `actionOf` would write the host-owned held-first flags."
  - "`noteKeyUp` ignores a key-up whose key-down the ring never saw, because a window can consume the down while the up listener stays ungated; otherwise `SwitchHand` flips on a window's key."
  - "`MOUSE_CODES` is ordered by `MouseEvent.button` (left, middle, right), but its names follow Unity (`Mouse0` left, `Mouse1` right, `Mouse2` middle), so the middle two cross. Convert a button to a code with `mouseCode`."
  - "`overlayAction` returns typed characters before it consults its action table, so `-`, `r`, and `R` arrive as `char:-`, `char:r`, and `char:R`. Windows that want those keys read those names; the table has no rows for them."
  - "hudShortcutKey ignores auto-repeat keydowns so holding F10 flips once. Callers own the window gate: interior.js, exterior.js, world.js, and input.js in src/ call it below their window check, because Daggerfall Unity updates only the top window."
  - "src/ui/statusReadout.js stays a leaf that imports no message box, because src/ui/input.js sits in the import ring of src/ui/actionText.js and reaching the box from there put its class body in a temporal dead zone."
  - "watchModifierKeys clears a held modifier when a trusted keydown, keyup, mousedown, or mouseup event shows its flag released, because a modifier key-up can be lost while the page has focus. Untrusted events never clear one."
  - "isDomControlTarget is true for a button, select, summary, or link with an href. Enter and Space on one are the browser's press, so src/talk/townTalk.js does not prevent them."
  - "`attachTouch` hooks: `stickRuns()` returning false turns off the stick's run past `RUN_THROW`, and `aimHold()` returning true makes a swipe look instead of swinging."
dfu:
  - Assets/Scripts/Game/InputManager.cs
tags:
  - input
  - keybinds
  - dispatch
  - gamepad
  - touch
---

# One Dispatch: routeKey, routeAction, and Buffered Key Edges

Keyboard events, large-HUD clicks, and touch controls funnel through a unified action dispatcher backed by per-frame buffered key edges.

- **Unified Action Routing:** `routeKey` and `routeAction` in `src/ui/input.js` share action resolution with `routeLargeHudClick` in `src/ui/hudLarge.js` via `DEFAULT_SECONDARY_BINDINGS`, `addRemovedSecondaryAction`, `shareBinding`, `actionsForCode`, `actionForCode`, `codeForAction`, and `onSavedKeyBinds` in `src/ui/inputActions.js`. `routeKey` skips `POLLED_ACTIONS` (`ReadyWeapon`, `SwitchHand`, `QuickUse1`, `QuickUse2`, and `QuickSpell`) so frame-polled actions never fire twice.
- **Buffered Key Edges and Modifiers:** Host keydown handlers check `BROWSER_STEALS` (`F1`, `F3`, `F5`, `F6`, and `F11`) first and record transitions through `keyEdges`, `noteKeyDown`, `noteKeyUp`, `pressed`, and `released`. `beginInputFrame` rotates the edge ring once per frame in `src/scenes/world.js`, `src/scenes/exterior.js`, and `src/scenes/dungeon.js`. `modifierOnlyHeld`, `pollModifier`, `pollLatch`, and `heldModifier` in `src/ui/input.js` manage the held-first modifier latch.
- **Touch and Pointer Lock Guards:** `isTouchDevice` in `src/ui/touchDevice.js` requires `(pointer: coarse)` and `(hover: none)` unless overridden by `?touch=on` or `?touch=off`. `src/player/pointerLock.js` enforces `TOUCH_UNLOCK_MS = 500`, `RELOCK_GRACE_MS = 150`, and `isTextEntryTarget` filtering.
