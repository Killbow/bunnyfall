---
slug: story-arcs
title: "Story Arcs: Which Story a Quest Belongs To"
domain: quests
kind: subcard
parent: quest-engine-overview
files:
  - src/systems/quest/storyArcs.js
  - src/systems/quest/machine.js
  - src/systems/quest/questLists.js
  - src/systems/quest/questBridge.js
  - src/systems/quest/questShare.js
  - src/ui/questRail.js
  - src/ui/quests/questBookModel.js
routes: []
tables: []
related:
  - quest-window
invariants:
  - "`storyArcOf(name)` is the one test of which story a quest is in. Arcs: `main` (S0000xxx without the S00005xx guild series, and _BRISIEN), `legend` (LG01-LG10, switch `quests.legend`), `embertales` (ET plus two digits, Chapter III, switch `quests.embertales`)."
  - "An arc whose content switch is off claims no quest, so its quests read as side quests until it ships."
  - "Narrower tests are derived from it: `isMainQuestName` (the main arc), `isMainStoryQuest` (steps the machine follows: the main arc without the protected quests and the S00001xx aftermath), `isUnshareableStoryQuest` (the whole S group and _BRISIEN)."
  - "A quest row's `main` stays the main arc alone (the tracker and herald say Main Quest); `arc`, `arcLabel`, `arcStep` and `chapter` drive the book's groups."
traps:
  - "A new campaign adds one row to ARCS with a quest-name match, a chapter reader and its switch; nothing else needs a second test. `tools/storyArcs.test.mjs` checks every quest name the game can run."
  - "Finished journal entries hold only text, not the quest name, so the Finished tab is not grouped by arc."
tags:
  - quests
  - story
---

# Story Arcs

Before this module the quest book called anything starting `S0000` main story while the quest machine used its own test, so the guild series showed as main story and a new campaign's quests landed under Side quests. Now the book, the machine, the load guard against doubled main-quest copies (`dropDoubledMainQuest`) and sharing all import from `storyArcs.js`.
