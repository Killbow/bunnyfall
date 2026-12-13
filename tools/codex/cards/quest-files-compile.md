---
slug: quest-files-compile
title: "Quest File Compiler and Stage Actions"
domain: quests
kind: subcard
parent: quest-system-overview
files:
  - src/quests/compile.js
  - src/quests/actions.js
  - src/quests/questState.js
  - src/quests/stageRow.js
  - src/quests/offers.js
routes: []
tables: []
replacesBible: []
related:
  - quest-files-law
  - quest-engine-parse-and-action-templates
invariants:
  - "Task names come from `stageTask`, `watchTask`, `endTask`, `endingTask` and `replyTask` in `compile.js`; probes and tests reach a stage objective through `watchTask(stage, objective)`."
  - "A quest file's running state is `quest.qs` (`questState.js`): stage, objectives, choices, talk heard and acts, saved and restored with the quest."
  - "`enterStage` to the stage the quest is already in starts that stage over: its task is cleared (rearming its actions) and started again, so a guide's \"try again\" reply (`do: [{ stage: <current> }]`) reruns the stage's tasks."
  - "A translated file compiles back to its script's lines; `normalizeScript` compares the two without comments, blanks and runs of space."
traps:
  - "A save holds its quest's parsed actions, so changing a file does not change a running copy; the source is read again on restart and for the quest's shape."
dfu:
  - "Assets/Scripts/Game/Questing/Parser.cs"
tags:
  - quests
  - quest-files
  - compiler
---

`compileQuest(file)` (`src/quests/compile.js`) is pure: no DOM, network or clock. It writes the cast as resource lines, each stage as tasks, and each message in the QRC, so the machine parses a quest file exactly as it parses a script.

The stage actions (`src/quests/actions.js`, installed by `installQuestActions`) move `quest.qs`: entering a stage, latching objectives, recording choices, setting shared moments and ending the quest. `stageRow.js` gives the journal and lens a row in the shape questline rows have.

`src/quests/offers.js` starts a file whose `pickup` is `{ by: 'giver', who }` the first time the player walks into the giver's building; staff start any file with `/quest <slug> [stage]` (`src/quests/staffQuest.js`).
