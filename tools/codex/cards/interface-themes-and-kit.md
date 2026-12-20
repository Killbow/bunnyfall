---
slug: interface-themes-and-kit
title: "Interface Themes, Tokens, and the Kit"
domain: ui
kind: overview
parent: null
files:
  - src/ui/theme/themeIds.js
  - src/ui/theme/tokens.js
  - src/ui/theme/themes.js
  - src/ui/theme/themeManager.js
  - src/ui/theme/themePicker.js
  - src/ui/kit/kit.js
  - src/ui/kit/kitCss.js
  - src/ui/kit/roles.js
  - src/ui/accountVaultWindow.js
  - src/ui/kit/layers.js
  - src/ui/kit/layerStack.js
  - src/ui/kit/motion.js
  - src/ui/kit/page.js
  - src/ui/enhancedFrame.js
  - src/ui/actionRows.js
  - src/ui/packLayout.js
  - src/tools/staff/theme.js
  - tools/uiCheck.mjs
  - tools/uiTokenize.mjs
  - docs/UI.md
routes: []
tables: []
related:
  - ui-arc-overview
  - ui-overlays-and-localization
  - staff-panel-client-pages
invariants:
  - "One implementation per window. A theme is data (src/ui/theme/themes.js): no handler, game rule, or window logic reads its id."
  - "The look is the pref interfaceTheme in dagger.ui.v1; setTheme applies it live, with no reload and no window rebuilt. An unknown id falls back to bunnyfall-grimoire."
  - "The old prefs skin, uiPack, and plusDress are moved once (prefs shelf revision 3) and deleted; running the move again changes nothing."
  - "New CSS reads var(--ui-*) tokens and ui- role classes; tools/uiCheck.mjs fails when a count of literal colours, hand-made style elements, raw z-index, or rounded corners rises."
  - "A theme paints and never moves or resizes a piece: a sheet keyed on a theme, family, or dress writes no layout."
  - "Empty, loading and failed states use uiEmpty, uiLoading and uiError (a Try again button only when a retry can help); in a list or grid uiListState spans every column. The vault, notice board, market, stalls and seats use them."
  - "A promise returned by a kit button's onPress holds it busy, so one press sends one request, and success shows only after the answer."
  - "A modal layer (layerStack.js openLayer modal) keeps its keys and its mouse presses from the game under it; only Escape and the release of a button pass through."
traps:
  - "A custom property that reads a token is resolved where it is declared: a page with names of its own re-declares them per context (contextCss)."
  - "Older cards that say a behavior is gated on isEnhanced() or the classic skin are out of date: the feature's own switch decides."
  - "The Grimoire re-inker repaints literal colours only; a declaration that reads a token is left alone."
tags:
  - ui
  - themes
  - tokens
  - kit
---

# Interface Themes, Tokens, and the Kit

One interface, four themes: `classic`, `enhanced`, `grimoire`, and `bunnyfall-grimoire` (the default). `docs/UI.md` is the guide.

- **Theme manager:** `themeManager.js` is the one keeper: `applyTheme` writes the token sheet and the root's `data-ui-*`; `setTheme` saves and applies; `followTheme` keeps another document in step.
- **Tokens and contexts:** `tokens.js` names each meaning. A parchment theme has three contexts: over the world, on a page, and on a control. Game colours (rarity, health, danger) keep their meaning in every theme.
- **Kit:** `kit.js` builds windows, buttons, dialogs, lists, tabs, menus, tips, and toasts from role classes (`roles.js`) that `enhancedFrame.js` paints. `layerStack.js` owns order, focus and Escape; `motion.js` honors reduced motion.
- **Layout:** theme-neutral sheets hold it. `actionRows.js` makes a bar of buttons even columns; `packLayout.js` holds the inventory's layout, the player's choice (pref `packLayout`, `centered` or `side`).
- **Figures:** `textFont.js` gives the body `lining-nums` (old-style 0 read as o); a rule setting `font-variant-numeric` names `lining-nums` too.
- **Parchment disabled presses:** a disabled rule must match the plate rules' three `:not()`s to win (`grimoireDress.js`, DISABLED PLATES).
- **Button weight:** only a window's `primary` is filled; Close and Cancel are plain; a switch that is on is `.on` with `aria-pressed`, never `.primary`. Chosen things share `CHOSEN_PAGE` / `CHOSEN_WOOD` (`docs/UI.md`).
- **Other pages:** the staff panel calls `wearTheme`; a small page calls `wearKit` (`kit/page.js`).
- **Checks:** `tools/uiCheck.mjs` (in `npm run check`), `tools/uiTheme.test.mjs`, `tools/uiKit.test.mjs`, and `tools/uiLayout.test.mjs`. `tools/uiTokenize.mjs` moves a tone that has a token onto it.
