---
slug: regional-quests
title: "Regional Quests: Hand-Placed Givers, Ten a Region"
domain: quests
kind: subcard
parent: quest-system-overview
files:
  - src/quests/files/RQDF01.js
  - src/quests/files/RQSE01.js
  - src/quests/files/RQWR01.js
  - src/quests/files/RQAK01.js
  - src/quests/buildingAddress.js
  - src/quests/offers.js
  - src/quests/fileSites.js
  - src/systems/quest/clock.js
  - src/characters/npcMarksHost.js
  - tools/regionQuestSites.mjs
  - tools/regionQuests.test.mjs
routes: []
tables: []
replacesBible: []
related:
  - quest-files-places-and-rumours
  - quest-files-law
  - npc-marks-crop-and-model-detail
invariants:
  - "A regional quest is a quest file `RQ<region code><nn>` (Daggerfall `RQDF`, Sentinel `RQSE`, Wayrest `RQWR`, Alik'r Desert `RQAK`, Glenpoint `RQGP`, Dwynnen `RQDW`, Satakalaam `RQSK`, Ilessan Hills `RQIH`, each `01`..`10`), switch `quests.<region>`, offered by a named giver in a fixed `building <mapId>:<buildingKey>` house, one quest a town."
  - "Each quest of a region rests on a different mechanic, named in its `note` after `Mechanic:`; a mechanic may come back in another region. Acts used (only ones whose content switch is on; `breach-closed` needs `dagonBreaches`, off): gathering, crafting, gem sockets, reforging, cards, Kings' Gambit, harbour voyages and contracts, ships striking, raids, arena bouts, revenants kneeling, tavern crowds, Firmament stars taken, Elite dungeon foes and the sea serpent; others are vigils, deadline clocks, deductions, door-to-door talks, dungeon relics, bounties and using an item in place."
  - "Every stage that sends the player somewhere is entered with a `say` whose last named place is that destination; remote places are also `reveal`ed."
  - "A giver house must be a house with quest markers, of the same type, in the classic layout and with Beautiful Cities / Villages on: `node tools/regionQuestSites.mjs check` (needs `ARENA2_PATH`)."
  - "A clock whose end moves the quest to a failing stage is listed in `ONLINE_DEADLINES`, or online it is read as a delay and cut short."
traps:
  - "Building keys move between the two layouts (in Wayrest 249 of 643 keys differ): never pick a giver house from one layout alone."
  - "A map id can have ten digits; `BUILDING_ADDRESS` takes up to ten."
  - "`questWalk` has no world: it cannot test clocks, `use`, foes appearing or items placed in dungeons."
dfu: []
tags:
  - quests
  - quest-files
  - regional-quests
---

# Regional Quests

Ten quests a region, each a hand-written quest file with its own giver, house, rumours and mechanic.

- **Finding them.** The giver waits in a named house (plaque, open at any hour); townsfolk tell the file's rumours, which mark the house on the town map; walking in starts the quest (`offers.js`). Quest people of hand-written files wear the rose exclamation mark with a sparkle (the `unique` mark).
- **Picking houses.** `node tools/regionQuestSites.mjs pick <region> [towns] [seed]` lists towns of a region in a seeded order with houses that hold in both layouts.
- **Checks.** `tools/regionQuests.test.mjs`: ten a region for each listed region prefix, switched on, one a town, no repeated mechanic within a region, every destination named and pointed at, every file walks to an ending.
