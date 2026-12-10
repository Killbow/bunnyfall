---
slug: quest-system-overview
title: "Quest Files: Every Quest as a Readable File"
domain: quests
kind: overview
parent: null
files:
  - src/quests/index.js
  - src/quests/fileList.js
  - src/quests/sources.js
  - src/quests/files/README.md
  - src/systems/quest/questData.js
  - tools/questCheck.mjs
  - tools/questWalk.mjs
  - tools/questFileList.mjs
routes: []
tables: []
replacesBible: []
related:
  - quest-files-law
  - quest-files-compile
  - quest-files-conversations
  - quest-files-party
  - quest-files-moments
  - quest-files-places-and-rumours
  - quest-files-translator
  - quest-engine-overview
  - questlines-arc-overview
invariants:
  - "Every quest the game runs is a file in `src/quests/files/`, read through the generated static list `src/quests/fileList.js`; `questData.js` globs no quest script, only the tables and the mods' quest lists."
  - "A file loads only while its switch (`quests.<key>` in `src/mods/contentOff.js`) is `true`; a switched-off file is absent, with no script used in its place."
  - "Text patches (`QUEST_PATCHES`, questline patches, `FORAGE_FIX_PATCHES`) apply to a file's compiled text, in that order: forage fix, quest patch, questline branch."
traps:
  - "Adding a file without running `node tools/questFileList.mjs` leaves it out of the game; `questCheck` fails on a stale list."
dfu:
  - "Assets/Scripts/Game/Questing/QuestMachine.cs"
tags:
  - quests
  - quest-files
  - overview
---

# Quest Files

The ported quest machine (`quest-engine-overview`) still runs every quest. What it reads changed: each quest is a JS file in `src/quests/files/`, compiled to the machine's script lines as the pack loads (`compiledQuestSources` in `src/quests/index.js`). A translated file (`from` names its script) keeps its script's tasks and messages; a new file is written in stages, conversations and objectives.

- **The quest file rules** (`quest-files-law`): what a valid quest file contains, checked by `node tools/questCheck.mjs` in `npm run check`.
- **The compiler** (`quest-files-compile`): stages become tasks driven by `src/quests/actions.js`.
- **Conversations** (`quest-files-conversations`) and **party play** (`quest-files-party`).
- **Shared moments** (`quest-files-moments`): one player's act changes the world for all.
- **Before the quest** (`quest-files-places-and-rumours`): fixed names, named houses, town rumors, and a waiting giver's open door.
- **The translator** (`quest-files-translator`): how the 341 scripts became files, each proven by round trip.

`node tools/questWalk.mjs <slug>` plays a new-format file through in Node; `tools/questSmokeProbe.mjs` starts quests in the real game.
