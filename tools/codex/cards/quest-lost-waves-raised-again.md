---
slug: quest-lost-waves-raised-again
title: "Lost Quest Waves Raised Again"
domain: quests
kind: subcard
parent: quest-engine-overview
files:
  - src/systems/quest/actions.js
  - src/systems/quest/clock.js
  - tools/questLostWave.test.mjs
routes: []
tables: []
replacesBible: []
related:
  - quest-engine-tick-tasks-and-tombstones
  - online-waits-awaited-quest-waves
invariants:
  - "A spent `CreateFoe` wave is raised again when no enemy of it stands (`questFoeInstances`), the quest still owes kills on it (`killsOwed`: the most an untriggered `killed` reader asks, less `killCount`) and the kills are awaited (`waveIsAwaited`, or a quest file stage's `defeat` objective through `stageDefeats`)."
  - "It waits until the enemies have been missing for `LOST_WAVE_SECONDS` (5 quest minutes), and raises only the kills owed, capped at the wave's size."
  - "A wave raised again does not add to `spawnCounter`, so a save keeps the count of waves the script made."
traps:
  - "`_reraised` is transient and is cleared wherever a wave in flight is dropped (`onTransitionExterior`, `onInitWorld`, shelving), or the action would wait on a placement that never comes."
  - "Quest-file objective refs keep their underscores (`_dead_`); compare them as symbol names (`new QuestSymbol(ref).name`)."
dfu:
  - Assets/Scripts/Game/Questing/Actions/CreateFoe.cs
tags:
  - quests
  - waves
  - enemy-waves
---

# Lost Quest Waves Raised Again

Classic `CreateFoe` spends a wave once its enemies are placed. When those enemies leave the world before they die, for example because they were placed in a room the player walked out of or a load did not bring them back, a quest that waits on their kills could never move on. The first Legend chapter's Dead Letters stalled a player this way.

`CreateFoe._raiseLost` in `src/systems/quest/actions.js` puts back only the kills still owed, once the enemies have been missing for a while, and leaves the wave count alone. Waves the quest does not wait on, and kills already made, are never raised again.
