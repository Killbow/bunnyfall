---
slug: ui-overlays-and-localization
title: UI Overlays, Scrollbars, and Localization
domain: ui
kind: overview
files:
  - src/ui/hotbarStyle.js
  - src/ui/nativePanel.js
  - src/ui/windowStack.js
  - src/ui/verticalScrollBar.js
  - src/ui/textManager.js
  - src/ui/enhancedOverlays.js
  - src/ui/paperDoll.js
  - tools/l10nExtract.mjs
  - locales/en/Port_Strings.csv
  - src/ui/enhancedPort.js
  - src/ui/enhancedPorts.js
dfu:
  - Assets/Scripts/Game/UserInterface/UserInterfaceManager.cs
  - Assets/Scripts/Game/UserInterface/VerticalScrollBar.cs
  - Assets/Scripts/Game/TextManager.cs
related:
  - four-hosts-and-modal-frame
invariants:
  - Clear active overlay slots (`slot = null`) before calling `dispose()` on a `makeWindowStack` overlay so synchronous `onClose` callbacks cannot re-enter `dispose()`.
  - "A kit modal with keyboard focus traversal registers with `tabCloses: false` so the layer stack can handle Tab. Other overlays keep Quick Dial dismissal."
  - Route all player-facing UI strings through `t(key, fallback)` (`src/ui/textManager.js`) with dotted keys and ICU plurals, and keep `locales/en/Port_Strings.csv` synced via `tools/l10nExtract.mjs`.
  - "A spinner emits its acts in the order down, set, up, and `collectActs` must walk them in the same order, because the DOM stores an index into that flat list."
traps:
  - URL `?theme=<id>` overrides apply per page load through `themeOverride` (`src/ui/theme/themeManager.js`) without mutating persisted `uiPrefs`.
  - "`VerticalScrollBar` (`src/ui/verticalScrollBar.js`) clamps `THUMB_MIN_H` to `10` pixels and scales drags by `barH / totalUnits`; changing either breaks classic panel scroll feel."
  - "The overlay key handler ignores `e.repeat`: the key that opened the quick menu is still held when auto-repeat starts, and `stopPropagation` does not stop this listener from closing the menu under the finger."
  - "A held spinner repeat re-reads the live view and stops when the window is done, because acts click the classic window at fixed points and would hit the main window after the editor closes."
  - "Editor spinner acts are wrapped in `live` and do nothing once `w.editor` is no longer that editor, since their fixed click points would land on the main window buttons."
  - "A typed port value commits on the button's click, not its press, because a commit at the press rebuilds the buttons before the release and the click never arrives."
  - "The spinner release listeners attach to the pressed node itself, not the document, because the first repeat rebuilds the node and the gamepad release falls back to it."
tags:
  - ui
  - overlays
  - scrollbars
  - localization
  - skins
---

# UI Overlays, Scrollbars, and Localization

Bunnyfall pairs classic `320x200` canvas panels with DOM-based Enhanced overlays and an AST-extracted localization catalog.

- **Canvas `320x200` Windows and the DOM Interface:** Every window is a DOM overlay (`src/ui/enhancedOverlays.js`) in every theme, apart from the few canvas windows drawn on integer-scaled `320x200` virtual panels (`NATIVE_W`, `NATIVE_H` in `src/ui/nativePanel.js`). The theme is `interfaceTheme` (`src/ui/theme/themeManager.js`); `?theme=<id>` applies per page load without mutating `uiPrefs`.
- **Nulling overlay slots before `dispose()`:** Hosts mirror `makeWindowStack` (`src/ui/windowStack.js`) in an active overlay slot. Clear the host slot (`slot = null`) before calling `dispose()`, or synchronous `onClose` callbacks will re-enter `dispose()` in a loop.
- **Coalesced refreshes and input widgets:** Async rebuilds such as `src/ui/paperDoll.js` (`_refreshing`, `_pending`, `paperDollStale`) coalesce concurrent requests to prevent render-loop churn. Classic panels detect double-clicks within `0.3` seconds (`DOUBLE_CLICK_TIME`) and share `VerticalScrollBar` (`src/ui/verticalScrollBar.js`), keeping `THUMB_MIN_H = 10` and `barH / totalUnits` drag scaling.
- **Localization:** Route UI strings through `t(key, fallback)` (`src/ui/textManager.js`) with dotted keys and ICU MessageFormat plurals, then run `node tools/l10nExtract.mjs` to update `locales/en/Port_Strings.csv`.
