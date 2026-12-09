---
slug: hotbar-sets-held-modifier-and-rows
title: "Hotbar Sets on a Held Modifier, and the Extra Rows"
domain: ui
kind: subcard
parent: slots-hotbar-status-overview
files:
  - src/ui/hotbarRoute.js
  - src/ui/enhancedHotbar.js
  - src/items/quickslots.js
  - src/mods/features.js
  - tools/hotbarRoute.test.mjs
routes: []
tables: []
replacesBible: []
related:
  - hotbar-icons-item-slotting-and-key-gate
  - controls-keybinding-registry-overview
invariants:
  - "There are four sets (`HOTBAR_PRESETS = 4`). With `hotbarModifiers` on, exactly one held Shift, Ctrl, or Alt sends a slot's bare key to set II, III, or IV (`modifierSet`); two modifiers send it to no set."
  - "`hotbarRoute` is the one reading of a key press (next-set key, held set, own set); `onKey` acts on it and `slotSetsHeld` asks it per slot, so the set drawn is the set pressed."
  - "`hotbarViewInSet` lends a set's entries to the bar for one view, as `hotbarPressInSet` lends one entry for one press."
traps:
  - "A slot bound only to a combo (Shift + Q) presses the bar's own set with that combo; the bar shows that entry there. A slot no key reaches under the held modifiers is dimmed (`hb-unreached`)."
  - "Modifiers are read from key and pointer events and dropped on window `blur` or a hidden page, so a modifier let go while the window was away does not stick."
  - "The left-hand skill bank and its keys (`LeftWeapon25`..`LeftWeapon100`, Numpad2-5) are retired: a left weapon's rank skills are hotbar entries (`hotbarEntryForWeaponRank(rank, 'L')`) in any slot of any set. Saved bindings to the old names are dropped on load (`RETIRED_ACTIONS` in `inputActions.js`)."
  - "`moveLeftBankIn` moves a character's left-hand ranks in once, the first time the bank would have shown: each rank not already in a set goes to the first free slot of the current set, then of the next sets. The save marks it done (`leftBank: 1`); ranks with no free slot are named in a warning and are placed from the Abilities codex (Left weapon binding)."
dfu: []
tags:
  - hotbar
  - keys
---

# Hotbar Sets on a Held Modifier, and the Extra Rows

While a held modifier sends the bar's keys to another set, the bar draws that set and its set button names it (`hb-held`); letting go restores the bar's own set.

The `hotbarRows` option (feature `hotbar-rows`, needs `hotbarModifiers`) draws set III (Ctrl) and set II (Shift) as rows above the bar, leaving out the bar's own set. Holding a row's modifier lights that row and dims the bar; Alt, with no row, draws set IV on the bar. The rows are pictures: a set is edited by switching to it.
