# U4: one close stack for Tab, Escape and the controller (design note)

Roadmap U4, audit UX-03. Status: design; nothing built yet. U5 (chargen) did the first step: `chargenKeyAction`
stands aside while a kit layer is on top.

## What the code does today (checked 2026-12-15)

- **Three separate keepers.**
  - The kit layer stack (`src/ui/kit/layerStack.js`) owns Escape for kit layers, with one document-capture listener (`:48`). Escape closes the top layer (`:30-36`).
  - `registerOverlay` (`src/ui/enhancedOverlays.js:31-41`) is a stack of close callbacks used by 48 files. Its only key is Tab (QuickDial), and only for entries with `tabCloses` (`:7-22`).
  - The canvas window stack (`src/ui/windowStack.js`) has no key handling.
- **About 68 capture keydown listeners** on window, document or a window root each decide Escape for themselves. Some examples:
  - inventory: `enhancedInventory.js:2805`
  - spellbook: `enhancedSpellbook.js:462`
  - map: `worldMap3d/worldMapWindow.js:105`
  - menu: `enhancedMenu.js:4398`
  - chat: `chatPanel.js:1386`
- **Order.** Window-capture listeners run before the kit's document-capture listener. Only 2 files in `src/ui` call `topLayer()`. A kit dialog opened over the pack or the spellbook loses Escape to the window under it; this is read from the code and not yet seen in a browser.
- **The controller's back.** Both `menuPad.js:168-171` and `gamepadInput.js:464` send it as a synthetic Escape, so it follows whichever listener wins.
- **Tab.** Tab closes only `registerOverlay` entries that opted in. Kit windows close on Tab only if they also register by hand (the map does, `worldMapWindow.js:113`).
- **Tests.** `tools/uiKit.test.mjs` covers kit layers; `tools/chargenKeys.test.mjs` covers a dialog over chargen. Nothing covers registerOverlay, Tab, pad back, or the order between a legacy window and a kit dialog.

## Proposal

One stack, the kit's. Every window that can be closed is a layer:

1. **The stack.** `layerStack.js` gains `close` reasons `tab` and `back`, and a per-layer `tab` flag (default: windows yes, dialogs no). Its document listener becomes a **window**-capture listener, so it runs before every window-level handler. It acts only for Escape, Tab (when it is bound to QuickDial) and the pad's back.
2. **The bridge.** `registerOverlay(close, { tabCloses })` becomes a thin wrapper that opens a node-less layer with that close. Its 48 callers keep working unchanged. `enhancedOverlays.js` `onTab` is removed.
3. **Window handlers.** Each window's own keydown handler keeps its in-window steps (the inventory's drag, then menu, then selection), exposed as the layer's `onClose(why)`. It returns `false` to stay open after stepping back once, so "Escape steps back, then closes" stays as it is. Handlers no longer read Escape themselves: one rule, the top layer decides.
4. **The pad.** `menuPad`'s and `gamepadInput`'s back calls `closeTop('back')` instead of synthesising Escape, so no listener order matters.
5. **Migration.** Window by window, largest first: inventory, spellbook, map, menu, chat, social, conversation. Each move is one commit with a test, and `node tools/uiCheck.mjs` gets a count of window-level Escape listeners that may only fall.

## Tests

- `tools/closeStack.test.mjs`, on the uiKit fake document:
  - Escape, Tab and back each close only the top;
  - a dialog over a window closes first;
  - a window whose `onClose` refuses stays, and its step runs;
  - a registerOverlay entry and a kit layer close in stack order.
- A browser probe that opens the pack, opens a kit dialog over it, and presses Escape twice.

## Risks

- This touches every window family. Migrating one window at a time keeps each change reviewable.
- Text fields: Escape in an input must still reach the layer, as today (back passes through `isTextEntryTarget`).
- `namePicker.js` refuses Escape on purpose (it sets `escape:false`).
