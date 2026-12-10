---
slug: "guild-service-and-list-picker-seams"
title: "Guild Service, List Picker, and Leveling Choice Seams"
domain: "ui"
kind: "subcard"
parent: "ui-arc-overview"
files:
  - "src/ui/guildServiceWindow.js"
  - "src/ui/dialogShortcuts.js"
  - "src/guilds/guildServiceFlow.js"
  - "src/ui/guildServiceWindows.js"
  - "src/guilds/guildServiceActions.js"
  - "src/ui/levelNotice.js"
  - "src/ui/listPicker.js"
  - "src/scenes/dungeonContext.js"
  - "src/ui/chargenArt.js"
  - "src/ui/levelingChoice.js"
  - "src/ui/nativePanel.js"
  - "src/ui/controlsConfig.js"
  - "src/ui/levelUpOpener.js"
  - "src/ui/levelUpView.js"
  - "src/ui/itemMakerWindow.js"
  - "src/scenes/worldModes.js"
  - "src/justice/court.js"
  - "src/systems/quest/questBridge.js"
  - "src/scenes/exterior.js"
  - "src/systems/quest/questsWorld.js"
  - "src/ui/tavernWindow.js"
  - "src/ui/enhancedTavern.js"
routes: []
tables: []
replacesBible: []
related:
  - "ui-arc-overview"
invariants:
  - "`firstHotkey` receives the buttons in this order: join (non-members only), talk, the service button when there is one, then exit. That order decides which button owns a shared letter."
  - "A `Yes` handler may return a service box, which `_dismissTop` puts at the front of the queue. Any other return adds nothing."
  - "Boxes a handler returns to `_advance` go to the front of the queue, not behind the remaining boxes, so the next box shows at once."
  - "A `buttonsMulti` box responds only to `Y` and `N`, and only when its list includes the Yes or No button. Escape does nothing, and any other button needs a click."
  - "In the enhanced skin, `announceLevelUp` plays the fanfare once per pending level, gated by `fanfareOwed`, so repeat calls for the same unspent level stay silent."
  - "`levelUpLane` reads the `isVirtueLevelUp` and `oghma` flags on the screen instead of using `instanceof`. `src/scenes/dungeonContext.js` also tests `isVirtueLevelUp`."
  - "`answer` sets `_fired` before it releases the Plus face and calls `onAnswer`, so a second call from any path returns false and only the first answers."
  - "`draw` with no loaded art ends the picker through `onCancel` even when `allowCancel` is false, so a picker that cannot be cancelled never leaves the host stuck on a blank screen."
  - "When a box closes the window, GuildServiceWindow closes it first and then runs the box's onDismiss, so the Spymaster greeting box in src/scenes/worldModes.js can open the NPC's talk window once the popup is gone."
  - "ServiceFlowWindow reads a field box's initial text from the top box each time the top box changes, not once at construction, because a chain can raise a second field with a different default."
  - "macroRows is exported so src/ui/tavernWindow.js and src/ui/enhancedTavern.js expand TEXT.RSC macros through the same code, leaving one place to update."
  - "standingOffers reads worldNow once per call for the banishment checks, while grantPardon takes ownNow, which is also the default for worldNow. The two clocks are passed separately."
traps:
  - "The picker `onPick` and `onCancel` handlers run before `_advance` takes their result, because `_advance` drops the current box and closes the window when the queue is empty, which would discard the boxes the handler returns."
  - "A paid pardon or penance is the last box of the donation flow and never falls through to the donation field, which is pre-filled with 1000 gold."
  - "The level notice strip mounts as the first child of `.hud-bottom`, above the vitals rows. `document.body` is only the fallback when the HUD does not exist yet."
  - "`scrollToSelected` sets the scroll index to the selected row, then clamps it to the last full page, so the selection lands on the top row unless the list end is closer. The constructor calls it."
  - "`click` uses its third argument as a font only when it has an `fnt` property, because a host can pass a right-button boolean there. Row height must match the drawn and hovered grid or rows mis-select."
  - "A picker row click only selects. A second click within `DOUBLE_CLICK_DELAY_MS` of the previous one picks, whichever row it lands on, timed by the window's own clock."
  - "`click` and `hover` do nothing while `_faced` is set, because the Plus face tiles own the pointer and canvas rows must not react to it."
  - "`draw` places options through `nativeMetrics(canvas)`, the same native coordinates `choiceAtNative` uses for hit tests, so painted rows and clicks line up on a letterboxed screen."
  - "`announceQuestFoeSlain` returns false without showing the row again when a row with the same key and text is already on the strip."
  - "A rebuilt strip sets a negative `animationDelay` from `fadeElapsed` on fading rows, so a row already fading resumes where it was instead of restarting when another row comes or goes."
  - "The level row shows the sheet key plate only when `CharacterSheet` is bound, because `buttonText(null)` returns NONE and a cleared binding would show a plate reading NONE."
  - "With `defer`, `openLevelUpWindow` sends the synthetic sheet key press on the next task instead of at once. No caller in `src` sets `defer`."
  - "A window that nests a picker forwards pointer-up to the picker's `release()`, which ends the thumb drag. Hosts deliver the release only to the overlay, so a nesting window must pass it on."
  - "`draw` latches `_font` from `pickerFont` or the host font before the enhanced DOM picker is built, because `hover` measures row height from `_font` and `click` falls back to it."
  - "_join keeps the eligibility box on the guild popup and closes with it, where Daggerfall Unity closes the popup first; the player sees the same sequence."
  - "The Talk button, by click or key, calls onTalk without closing the popup, as Daggerfall Unity does, so the popup waits under the conversation; Exit and the dispatching service rows close it."
  - "buildRefinedTrainingFlow checks affordability with totalGoldAmount in src/justice/court.js, which adds letters of credit to coins as Daggerfall Unity GetGoldAmount does; text macros show coins only, through goldAmount."
  - "A picker step draws only after the art in src/ui/listPicker.js has loaded; otherwise the flow calls the step's onCancel with PICK_UNSHOWN, which the quest question in src/systems/quest/questBridge.js resolves as null."
  - "On a Yes and No box that names onEscape, the Escape key runs onEscape instead of onNo; the exit-door wagon prompt in src/scenes/worldModes.js needs No to leave and Escape to stay."
  - "A plain box ignores a press for graceMs after it appears (600 for quest notes in src/scenes/exterior.js and src/systems/quest/questsWorld.js), so the swing that raised it does not also close it."
dfu: []
tags:
  - "ui"
---

# Guild Service, List Picker, and Leveling Choice Seams

Guild Service, List Picker, and Leveling Choice Seams: rules that the code alone does not show, written down for the files below.

- `src/ui/guildServiceWindow.js`
- `src/ui/dialogShortcuts.js`
- `src/guilds/guildServiceFlow.js`
- `src/ui/guildServiceWindows.js`
- `src/guilds/guildServiceActions.js`
- `src/ui/levelNotice.js`
- `src/ui/listPicker.js`
- `src/scenes/dungeonContext.js`
- `src/ui/chargenArt.js`
- `src/ui/levelingChoice.js`
- `src/ui/nativePanel.js`
- `src/ui/controlsConfig.js`
