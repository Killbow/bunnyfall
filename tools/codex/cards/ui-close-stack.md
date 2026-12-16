---
slug: ui-close-stack
title: "The Close Stack: Escape, Tab and the Controller's Back"
domain: ui
kind: subcard
parent: interface-themes-and-kit
files:
  - src/ui/kit/layerStack.js
  - src/ui/enhancedOverlays.js
  - src/main.js
  - tools/closeStack.test.mjs
  - tools/closeStackProbe.mjs
  - tools/uiCheck.mjs
routes: []
tables: []
related:
  - interface-themes-and-kit
  - ui-overlays-and-localization
invariants:
  - "Kit layers and windows registered with registerOverlay share one order (nextOrder); the newest one decides Escape and the quick dial key."
  - "The first hearing is a window capture listener installed when layerStack.js is first imported; src/main.js imports it first so it runs before every window's own listener."
  - "A kit layer on top closes on Escape before any window under it hears the key. A registered window on top keeps its own Escape, so it can step back through its states first."
  - "A modal layer that refuses Escape (the name window) swallows it; nothing under it hears it."
  - "Tab closes the newest piece that takes it: a registered window with tabCloses, a kit layer with tab (windows yes, modal dialogs no). A rebound quick dial key closes any registered window."
  - "The controller's back is sent as Escape (menuPad.js, gamepadInput.js), so it follows the same rule."
traps:
  - "uiCheck counts capture keydown listeners in files that read Escape (escapeListeners); the count may only fall. Move a window onto the stack (openLayer onClose returning false to step back) instead of adding one."
  - "A window that registers and also opens a kit layer is closed by the document-level second hearing when its own listener lets Escape through."
  - "Such a window registers after it opens its kit layer (worldEventsBoard, counterShell, tavernServiceWindow), so its entry is the newest and Tab closes it; registering first would leave Tab to the modal layer's focus trap."
tags:
  - ui
  - input
  - kit
---

# The Close Stack

U4 (UX-03). One order for everything that stands over the game and closes. `openLayer` (kit windows, dialogs, menus) and `registerOverlay` (older windows: pack, map, shops) both take a number from `nextOrder`; `toFront` takes a new one.

- **First hearing** (`onFirstKey`, window capture): if the newest piece is a kit layer, Escape closes it (`close('escape')`; `onClose` may return false to stay); Tab closes it when `tab` is set. If the newest is a registered window, Tab closes it and Escape goes on to the window's own listener.
- **Second hearing** (document capture, while kit layers stand): what no window took. Escape closes the top kit layer; a modal layer traps Tab and keeps other keys from the game.
- **Checks:** `tools/closeStack.test.mjs` (order, step back, dialogs over windows, Tab rules); `tools/closeStackProbe.mjs` opens each window family in the browser and presses Escape, then a dialog over the pack.
