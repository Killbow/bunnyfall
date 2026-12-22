---
slug: quest-window
title: "The Quest Window"
domain: quests
kind: subcard
parent: quest-engine-overview
files:
  - src/ui/quests/questBook.js
  - src/ui/quests/questBookModel.js
  - src/ui/quests/questTravel.js
  - src/ui/grimoireDress.js
  - src/quests/giverFaces.js
  - src/quests/partyWire.js
  - src/ui/chronicleDoor.js
  - src/ui/enhancedMenu.js
routes: []
tables: []
related:
  - story-arcs
  - questlines-arc-overview
  - quest-guide-show-on-map-and-marks
  - online-coop-party-quest-trade-and-ally-cast
invariants:
  - "One component draws every quest view: `mountQuestBook` in the pause menu's Quests tab, `openQuestWindow` from the logbook key and the Chronicle's Quests button."
  - "`questBookModel` turns `questBridge.questLog()` into three tabs (active, questlines, finished) of grouped rows; the window only reads it."
  - "A quest is fresh while its signature (entry count and objective states) differs from the one stored under the save key `QuestSeen`; opening its page marks it seen."
  - "The giver's face is the talk portrait open when the quest was accepted, kept under `QuestGivers` and pruned with the quest list. A face older than ten minutes is not used."
  - "Party progress comes from the existing `qo` objective words in `partyWire.js`; no new wire message."
  - "The Active tab groups story quests by arc (`storyArcs.js`, card `story-arcs`): one group per arc in the arcs' order, rows by chapter, then Side quests. The page's kicker names the chapter."
traps:
  - "In the grimoire themes the pause window is dressed as a book only through grimoireDress BOOK_WIN, which names `.px-body > .qb`; the list is stamped ink there so it reads as a page."
  - "Hooks are optional: each card (travel, party, giver) hides when its hook is missing or returns nothing."
  - "Inline style blocks go through the kit's `mountSheet`; `uiCheck.mjs` counts hand-made style elements."
tags:
  - quests
  - journal
  - ui
---

# The Quest Window

`src/ui/quests/questBook.js` is the quest log: tabs with counts and a dot for news, a search box, a grouped list, and a page for the chosen quest. A row shows the next step, the direction and travel time (`questTravel.js`, on foot and by horse), party faces, and a timer. The page shows the giver's portrait and name, actions (Show on map, Track, Share, and Abandon, Restart and Hide behind a confirm box), where to go, the party's progress, the objective sheet, and the journal newest first, read as a date and whole paragraphs (`entryParagraphs`).

The host passes hooks (`questTravel`, `partyMembers`, `shareQuest`, `showQuestPlace`, `journalClean`) through `worldKeys.js` and `worldModes.js`. The pause menu keeps tab, selection and search in `hooks.memory` across repaints.
