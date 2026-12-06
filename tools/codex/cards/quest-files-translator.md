---
slug: quest-files-translator
title: "The Quest Translator and Its Round-Trip Proof"
domain: quests
kind: subcard
parent: quest-system-overview
files:
  - src/quests/translate.js
  - tools/questTranslate.mjs
  - tools/questBatches.mjs
  - tools/importDfmod.mjs
  - tools/fixtures/questSaves/questSaves.mjs
routes: []
tables: []
replacesBible: []
related:
  - quest-files-law
  - binary-formats-and-dfmod
invariants:
  - "A translation is kept only when `scriptShape` of the compiled file equals that of the script and the two match line for line once normalized; the tests also parse both and compare the quest the machine builds."
  - "A line no action template reads stays `{ raw }`, written back as it was (38 lines across 21 files)."
  - "The classic and mod scripts moved in 11 batches, each with its own switch (`quests.fighters` to `quests.main`), going by quest list group."
traps:
  - "Text patches match on compiled text, trailing spaces included: the translator keeps them."
  - "A mod imported with `tools/importDfmod.mjs` gets quest files under `quests.<mod>`, off until `contentOff.js` names it; one script that does not round-trip refuses them all."
dfu: []
tags:
  - quests
  - quest-files
  - translator
---

`translateScript` (`src/quests/translate.js`) reads a script the way the machine's parser does: `Quest:` and `DisplayName:` become slug and title, QRC blocks become `messages`, resource lines the compiler writes back unchanged go to `cast`, and every task block becomes a stage `{ head, do }`. `order` keeps a script's mix of resources and tasks.

`node tools/questTranslate.mjs <script|folder> [--out --switch --sheets --check]` prints `NAME round-trip: yes|no  raw: N`. `node tools/questBatches.mjs <batch>|all [--check]` moves a batch and folds in each quest's questline sheet.

Recorded saves (`tools/fixtures/questSaves/`) of M0B00Y15, QLBD03 and ForageFoodQuest, written by the script-loaded pack, restore, tick and restart the same on the file-loaded one.
