---
slug: quest-files-law
title: "Quest File Rules: Shape, Slugs, and Problems"
domain: quests
kind: subcard
parent: quest-system-overview
files:
  - src/quests/questLaw.js
  - tools/questCheck.mjs
routes: []
tables: []
replacesBible: []
related:
  - quest-files-compile
  - quest-files-translator
invariants:
  - "A new quest slug matches `NEW_SLUG` (`/^[A-Z][A-Z0-9]{0,7}$/`); a translated one keeps its script name under `LEGACY_SLUG`, so saves and quest lists still find it."
  - "Cast kinds are exactly `person`, `place`, `foe`, `item`, `clock`; objective kinds `go`, `talk`, `find`, `defeat`, `use`, `protect`, `choose`, `survive`, `act`."
  - "`questProblems(file)` returns problems as `code: detail` with codes from `PROBLEM_CODES`; a translated file is checked for shape only."
traps:
  - "Two translated files may share a `Quest:` line (the DFU demos do): `questCheck` keys files by `sourceName`, the script file name."
  - "A translated file may keep lines no action reads as `{ raw }` and a message with no lines; `questCheck` notes them as left as shipped, never as problems."
  - "A story file numbers its messages freely from 1001, so the classic roles (`QUEST_MESSAGES` 1000-1009: QuestComplete, post-quest rumours and questor lines) apply only to a quest without `qs.stage` (`Quest.usesMessageRoles`, `getRoleMessage`). Otherwise a `gold` reply showed story message 1004 again as the QuestComplete box."
dfu: []
tags:
  - quests
  - quest-files
  - law
---

`src/quests/questLaw.js` is pure: the compiler, `tools/questCheck.mjs`, the translator and the tests all read it. A file is `{ slug, title, switch, cast, stages, messages }`, plus `pickup`, `outcomes`, `from`, `order` and `sheet` where used.

A new-format stage has an `id` (`STAGE_ID`), `objectives`, `talk` (a tree per speaker) and `ends` (`{ when, to }`). A translated file's stages are script tasks `{ head, do }`, left in the classic script grammar.

`questCheck` also compiles and parses each file headless with the game's actions installed (`installGameActions` in `tools/fixtures/quests/nodeQuests.mjs`), checks enemies against the enemies table, reads building addresses (with `ARENA2_PATH`, in the game's maps), and lists every shared moment. A translated script the compiler could never read (RRMSTARM0, RRMSTARM1) is listed, not refused.
