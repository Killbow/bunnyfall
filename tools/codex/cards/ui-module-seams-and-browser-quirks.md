---
slug: "ui-module-seams-and-browser-quirks"
title: "UI Module Seams and Browser Quirks"
domain: "ui"
kind: "subcard"
parent: "ui-overlays-and-localization"
files:
  - "src/ui/accountFlow.js"
  - "src/ui/armourCard.js"
  - "src/ui/chargenArt.js"
  - "src/ui/cardTableHud.js"
  - "src/ui/classicLootFrame.js"
  - "src/ui/consoleCommands.js"
  - "src/ui/cursor.js"
  - "src/ui/enhancedBook.js"
  - "src/ui/enhancedDialog.js"
  - "src/ui/enhancedMenu.js"
routes: []
tables: []
replacesBible: []
related:
  - "ui-overlays-and-localization"
  - "ui-arc-notices-and-message-boxes"
invariants:
  - "`secret()` reads the stored session on every call and is never cached in a local, because `forgetSession` can run from any arm and a stale copy would keep sending a dead credential."
  - "`HAND_SAID` is indexed by the hand category `cat` and must stay in the same order and length as `HAND_NAMES` in `src/net/cardLaw.js`, or the showdown log names the wrong hand."
  - "A requested close is re-issued every frame while `closing` is set, because `closeBook` refuses a book still sliding in and the latch alone would drop the exit and leave the game paused under an open book."
  - "Each dialog button press is single-use: `active.spent` is set before `press`, so a double-click cannot replay its second press onto the window that is on top by then."
  - "A color setting is RGBA8 and the picker edits only the RGB part, so the write appends the stored alpha byte unchanged, or `ToolTipBackgroundColor` would reset to opaque."
  - "`SOCIAL_GROUP_NAMES` and `socialGroupNames` list only the five named groups, indexed 0 to 4 as in `SOCIAL_GROUPS`; later enum slots are placeholders and stay unlisted, so both lists must keep that order."
traps:
  - "The `PART_NAMES` camel-case spacing in `src/ui/armourCard.js` must not use a regex lookbehind, because Safari before 16.4 cannot parse a module that contains one."
  - "Set `flc.transparency` and the transparent color before `flc.load()` for the constellation animations, because `load()` decodes frame 0 and its palette."
  - "`src/ui/classicLootFrame.js` has no imports on purpose. `src/ui/hud.js` reads it, and it must not import `src/items/quickLoot.js`, which would pull the item graph into the HUD module."
  - "`clamp` over an empty history returns -1, matching C# `Mathf.Clamp` with min 0 and max -1, so `ConsoleInputHistory.navigate` relies on `isNavigating` to avoid reading index -1."
  - "A custom cursor image may not exceed `MAX_CURSOR_DIP` (32) on a side, because Chromium shows a larger one only while the whole image lies inside the viewport and uses the OS arrow elsewhere."
  - "The pause clock time is built with `formatText` from the clock fields in `{0:00}:{1:00}:{2:00}` form, never by splitting the translated date line at \" on \", which other languages need not contain."
  - "A mod's console command is registered once and gated with `gateConsoleCommand(name, present)`. While `present` returns false it is absent from `consoleCommands()`, the HELP list, and `hasConsoleCommand`. The list sorts by the name the command was first registered under."
dfu: []
tags:
  - "ui"
  - "browser-quirks"
---

# UI Module Seams and Browser Quirks

Several UI modules hold rules that the code alone does not show: an import-free leaf that breaks an import ring, a parser limit in older Safari, a Chromium cursor size cap, and ordering rules for stored colors, clock text, and group lists.

- **Import and parser limits:** `src/ui/classicLootFrame.js` stays import-free, and `src/ui/armourCard.js` avoids regex lookbehind.
- **Window latches:** `src/ui/enhancedBook.js` and `src/ui/enhancedDialog.js` guard repeated close and press events.
- **Settings and lists:** `src/ui/enhancedMenu.js` keeps stored alpha, translated clock text, and the social group order intact.
