---
slug: legend-odile-stage
title: "Legend Chapter 2: Odile's Stage, the Rhythm Duel"
domain: account
kind: subcard
parent: legend-ranks-overview
files:
  - src/quests/files/LG02.js
  - src/systems/legend/odileStageLaw.js
  - src/systems/legend/odileStageHost.js
  - src/world/odileStage/odileStageModel.js
  - src/world/odileStage/odileStageLocation.js
  - src/ui/legend/odilePlate.js
  - src/guilds/bunnyServices.js
  - src/scenes/dungeonContext.js
  - src/scenes/worldModes.js
  - src/quests/actions.js
  - tools/odileStage.test.mjs
  - src/systems/legend/odileShow.js
  - src/audio/legendBand.js
routes: []
tables: []
related:
  - legend-fight-staging
  - legend-james-chase
  - legend-corvin-orrery
  - quest-system-overview
invariants:
  - "A performance with hits, or a bought round, notes `tavern-crowd` at most once per tavern per game day (`noteTavernCrowd`, kept for the session only)."
  - "The hall is the made level `0x7ffff800` (block index 900800, salt 13). The song starts when the player stands on the stage."
  - "A strike is a press of the Swing Weapon button (mouse, bound key, pad or touch: `legendPress` in `worldModes.js` to the host's `press`), judged at the press against the nearest mark: `PERFECT_MS`, `GOOD_MS`; an off strike within `SPOIL_MS` spends that mark. It counts with the weapon sheathed and in every swing mode."
  - "A swing's hit frame (`legendSwing`) only shoves. Never judge the beat on it: it lands about 0.4 s after the press (more for heavy weapons), outside the window."
  - "The plate shows from arrival (before the first verse) and names the bound Swing Weapon button (`keyName`)."
  - "Odile's \"From the top\" moves the quest to the stage it is in; `enterStage` restarts a stage named twice, so the arena opens again (`tools/legendQuests.test.mjs`)."
  - "`VERSE_WIN` of 8 marks wins a verse; `LOSE_MAX` lost verses restart the song; five verses note `odile-song`, then `leave()` after `DONE_HOLD_S`."
  - "Rushers jostle the player (push plus one hit off the verse, then `JOSTLE_COOL_MS`). A swing within `SHOVE_REACH_M` in the cone shoves and stuns; nobody is hurt."
  - "The probe can start the song at a verse (`__legendArena('odile', 'verse4')`); a restart resets the staging (`dress.reset`)."
traps:
  - "Each client runs its own hall: crowd, marks and verses are not shared, and only party credit shares the win."
  - "The crowd walks through tables and steps straight up the stage front."
  - "All numbers in `odileStageLaw.js` are unplaytested balance."
dfu: []
tags:
  - legend
  - arena
  - main-quest
---

# Odile's Stage

`LG02` sends the player to a tavern's master of songs, through three tavern crowds and the Echoes, to a remote
tavern where Odile waits; `legend arena odile` opens the empty hall. Odile never attacks. Each verse sets the
crowd's mood: dance, weep (marks hidden, the low note on each mark still plays), then a growing rush.
