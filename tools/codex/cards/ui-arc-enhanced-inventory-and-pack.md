---
slug: ui-arc-enhanced-inventory-and-pack
title: "Inventory Session, Enhanced Pack Pages, and Paperdoll"
domain: ui
kind: subcard
parent: ui-arc-overview
files:
  - src/items/inventorySession.js
  - src/items/itemTransfer.js
  - src/items/itemInfo.js
  - src/characters/equip.js
  - src/ui/enhancedInventory.js
  - src/ui/packPages.js
  - src/ui/paperDoll.js
  - src/ui/nativeInventory.js
  - src/ui/virtualRows.js
  - src/ui/textureCanvas.js
  - src/ui/landingTiles.js
  - src/ui/inventoryDoor.js
  - src/characters/paperdoll.js
  - src/items/useItem.js
  - src/items/quickslots.js
  - src/ui/targetIconPanel.js
  - src/ui/dialogShortcuts.js
routes: []
tables: []
replacesBible:
  - "10-UI/UI-Arc.md"
related:
  - items-gold-counter-and-wagon
  - characters-paperdoll-and-bodies
  - ui-arc-quickslot-diamond
invariants:
  - "Transfer planning (planStore, planTake, planDropGold, applyTransfer in src/items/itemTransfer.js) and session state (openState, remoteTarget, planWagonToggle, closeSession in src/items/inventorySession.js) are shared by classic and enhanced windows."
  - "PACK_PAGES (src/ui/packPages.js) partitions unequipped items across 9 pages, including Valuables, with no loss or duplication versus DFU's 4 tabs."
  - "PaperDollRenderer composites layers relative to PAPERDOLL_ORIGIN (200, 8)."
  - "`useResultAction` opens a book first and closes the inventory after, since the reader takes a failure callback; the spellbook, camp, and portal arms close first, because the host holds one overlay slot."
  - "The pane is a singleton (`host`, `deps`, and view state are module-level), so a second mount over a live one must unmount the first and remove its element, or the old pane stays clickable and throws."
  - "Unmount must call `noticeRelease(noticeOwner)`, because a held notice has no watchdog and the pane can unmount without touching `notice`, which would leave the refusal on screen."
  - "`createInventoryWindow` runs the racial inventory refusal for the pack: it shows the message and returns null so the caller mounts nothing. A `fate` request is handled before the refusal."
  - "`filterByTab` drops every equipped item from all four tabs, so a worn amulet, bracelet, ring, bracer, mark, or crystal is unequipped, inspected, or used through the twelve accessory buttons."
  - "`INVENTORY_BUTTONS` order is the hotkey priority: exit, the four tabs, then the six action buttons. `firstHotkey` returns the first match, so reordering changes which button wins a shared key."
  - "The native pack closes itself before it calls the host's placeCamp or openPortal hook, so the host's map or message takes the one overlay slot. A host without the hook keeps the window open and shows a notice."
  - "A click on a remote row calls sendQuestItemClick before the action-mode branch, so Info and Use clicks on a quest item count as well as taking it. The local list pick sends no quest click."
  - "createInventoryWindow calls deps.loot.opened() once after building the window on either skin, except for fate windows. A refused window (racial suppression) is never built and opened() is not called."
  - "`pageOf` tests Magic first, so an enchanted weapon lands on Magic, and tests Valuables before Ingredients, so a gem lands on Valuables. Keep both orders in cleanups."
traps:
  - "Lists past VIRTUAL_MIN = 120 rows virtualize; measure spacers before restoring scroll or Chrome clamps it."
  - "Fitted icon cache is bounded by FIT_CACHE_MAX = 2000 and FIT_CACHE_BYTES = 12 MB (src/ui/textureCanvas.js)."
  - "Hover paths must ignore (-1, -1) off-panel sentinel coordinates so scrollbar drags do not snap to row 0."
  - "The drag release calls `document.elementFromPoint` before `ghostEnd()`, because lowering the crossbar makes it pointer-transparent and the hit test would return the window beneath instead of the slot."
  - "Chromium reads `touch-action` when a touch sequence begins, so adding `.draglock` after the hold cannot stop a scroll; an armed touch drag must call `preventDefault` on cancelable `touchmove` events."
  - "`pileTabs` must use the `pile` passed in and never re-read it from `remote`, because a tab closes the window, `onExit` unmounts, and the unmount clears `remote`."
  - "The remote Use button passes the live `remoteTarget` list to `use`, not `remoteModel.items`, because `useItem` consumes from the list it receives and the model holds a filtered copy."
  - "Mount resets `_dragged` because the drag latch belongs to one gesture. A session that ended on a release with no following click would otherwise swallow the next pane's first pick."
  - "The inventory host sets `overflow:clip` after `overflow:hidden`, because a hidden box still scrolls to a focused control, so Tab onto an off-screen button shoves the pack up with no way back."
  - "`USE_PENDING` is defined in `src/items/useItem.js`; `nativeInventory.js` imports and re-exports it. Importing the window from an items module recreates a cycle through `targetIconPanel` and throws a temporal dead zone error."
  - "Under Control the split box is seeded with 0, and parseSplitAmount accepts only counts of 1 or more, so Return on the seed moves nothing, as in Daggerfall Unity."
  - "When hooks.loot.commit exists and the window is not in wagon or choose-one mode, _held runs a put or take through commit, and ignores a second move on the same item until the first settles, so the store and the pack agree."
  - "hover stores the pointer position in _mouse before every guard, because wheel defaults to that last position when it routes a notch to a list."
  - "hover reads e.shiftKey on each pointer move when it is a boolean, clearing or seeding the held-Shift set, so a Shift pressed before the window opened or released while the page lacked focus is corrected before the cursor reaches a row."
  - "The hover info panel clears only in `_setTab`, never on leaving an item, as in Daggerfall Unity."
  - "A middle click on the paperdoll plays the click before it looks for a worn layer, and the middle button does nothing on Exit, the tabs, the action buttons, and the accessory strip."
  - "A paperdoll click acts only in equip (unequip), info, and use modes; in remove mode it does nothing, matching Daggerfall Unity."
  - "The enhanced pack close in src/ui/inventoryDoor.js reads view.dropped() before view.unmount() and passes the result to closeSession."
  - "The enhanced pack close sets fired after host.remove() and before closeSession, so done never reads true while the host element is still in the page."
dfu:
  - Assets/Scripts/Game/UserInterfaceWindows/DaggerfallInventoryWindow.cs
tags:
  - inventory
  - paperdoll
  - loot
  - enhanced
  - virtualization
---

# Inventory Session, Enhanced Pack Pages, and Paperdoll

Classic and enhanced inventory windows share session state, transfer planning, item naming, and paperdoll compositing while adding nine pack pages and row virtualization to the enhanced view.

- **Shared Session and Transfer Model:** `openState`, `remoteTarget`, `planWagonToggle`, and `closeSession` in `src/items/inventorySession.js` pair with `planStore`, `planTake`, `planDropGold`, and `applyTransfer` in `src/items/itemTransfer.js`. `itemNameParts` and `itemLongName` in `src/items/itemInfo.js` resolve display names while `itemSaysMaterial` gates hidden material prefixes.
- **Pack Pages, Cards, and Paperdoll:** `PACK_PAGES` in `src/ui/packPages.js` partitions unequipped items into 9 pages, including Valuables. `src/ui/enhancedInventory.js` defines `localPrimaryAct`, `useResultAction`, `infoCard`, `fitCard`, and `CARD_FITS`. `src/ui/paperDoll.js` exports `refreshPaperDoll` and `preloadPaperDollForEntity`, compositing layers relative to `PAPERDOLL_ORIGIN` (`200, 8`).
- **Virtualization and Icon Caching:** Lists exceeding `VIRTUAL_MIN = 120` rows in `src/ui/virtualRows.js` virtualize and size spacers before scroll restoration. `src/ui/textureCanvas.js` caps fitted icons at `FIT_CACHE_MAX = 2000` and `FIT_CACHE_BYTES = 12 MB`, and `landingTiles` in `src/ui/landingTiles.js` batches cold icon decodes into one next-frame pass.

The equipment panel selects one of two hand loadouts, and so does the `SwitchLoadout` action (F1 by default, `weaponRig.switchLoadout`). `SwitchHand` (H) stays the classic hand change and lead-hand toggle; the off-hand quickslot and the HUD hand cell call it. Its active hands use the normal equipment table. Saves record reserve hands as indices into the carried pack so identical weapons keep their own condition and enchantments.
