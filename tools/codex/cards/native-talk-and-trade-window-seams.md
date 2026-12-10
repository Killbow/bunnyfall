---
slug: "native-talk-and-trade-window-seams"
title: "Native Talk and Trade Window Seams"
domain: "ui"
kind: "subcard"
parent: "ui-arc-overview"
files:
  - "src/ui/nativeTalk.js"
  - "src/ui/notebook.js"
  - "src/render/renderer.js"
  - "src/ui/nativeTrade.js"
  - "src/items/heldOut.js"
  - "src/trade/repairService.js"
routes: []
tables: []
replacesBible: []
related:
  - "ui-arc-overview"
invariants:
  - "The `staged` lot is registered with `holdOut` (`src/items/heldOut.js`) so saves written while the counter is open include those items. The Buy `basket` is never registered, and `_close` releases the registration."
  - "`localList` omits items already in the remote lot, so an item still present in the pack array is not listed or staged again."
  - "`_close` runs `_clear`, which returns staged items to the pack and the Buy basket to the shelf. In Repair mode, jobs still being repaired stay with the shop."
  - "_conversationIndexAt reads the entry heights that the last draw recorded, since wrapped heights need the font. It returns -1 for a click before the first draw."
  - "A null conversationScroll means new content: the next draw pins to the newest row once, then keeps the player's own scroll position, clamped, between frames."
traps:
  - "`_lastCategory` persists across pages, so Where is reopens the last People, Things, or Work page. A new window starts on Location."
  - "`_close` inserts an empty text token wherever the copied conversation indexes are not consecutive, and `addNoteTokens` in `src/ui/notebook.js` turns it into a line break. A bare-string entry is copied as an answer."
  - "`_markCopied` plays its own click on top of the one `press` already played, so marking a logbook row plays the click sound twice. A right click marks every row and plays one click per row plus the mouse-press click."
  - "`draw` ends with `renderer.endUiRun()` so a foreign pass such as rain, sky, or grass drawn while the modal stays open never lands inside an open 2D run."
  - "`_doSteal` settles a shop theft before `_close` returns the remaining Buy basket to the shelf. Success transfers the goods, and a failed roll discards them."
  - "`_repairLabels` calls `updateRepairTimes` (`src/trade/repairService.js`) with `commit: false`, which writes nothing to the items, so it is safe every frame. A committing call updates stored repair times."
  - "_selectIndex returns early on the already selected row without calling _updateQuestion, so a double-click or OKAY on it logs the question the player-says panel already shows."
  - "click receives (vx, vy, rightButton, middle) from the host overlay slots, and the fourth is a boolean, never a clock. Double-click timing therefore reads _now() inside the window."
  - "A topic-list click selects only; a second press within DOUBLE_CLICK_DELAY_MS of the last click timestamp picks, tested on time alone because the first press already moved the selection. The timestamp is set on every press and never cleared."
  - "pointer reads Control from the press event's mods.ctrl rather than only from a key latch that a focus change can leave stuck; the keydown and keyup handlers also set it."
dfu: []
tags:
  - "ui"
---

# Native Talk and Trade Window Seams

Native Talk and Trade Window Seams records rules that the code alone does not show, for the files below.

- `src/ui/nativeTalk.js`
- `src/ui/notebook.js`
- `src/render/renderer.js`
- `src/ui/nativeTrade.js`
- `src/items/heldOut.js`
- `src/trade/repairService.js`
