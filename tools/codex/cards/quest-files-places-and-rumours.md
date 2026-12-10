---
slug: quest-files-places-and-rumours
title: "Quest Files Before Their Quest: Fixed Names, Named Houses, Rumours, Open Doors"
domain: quests
kind: subcard
parent: quest-system-overview
files:
  - src/quests/fileSites.js
  - src/quests/offers.js
  - src/quests/questLaw.js
  - src/quests/actions.js
  - src/talk/topicTree.js
  - src/systems/quest/questSessionWorld.js
  - src/systems/quest/questBridge.js
  - src/systems/quest/machine.js
routes: []
tables: []
replacesBible: []
related:
  - quest-files-law
  - quest-residence-marks-and-home-plaques
  - quest-files-moments
invariants:
  - "A cast `name` is allowed only on a person or a `building` place, and must match `CAST_NAME`; a file holds at most `RUMOURS_MAX = 6` rumours."
  - "A person's fixed name is set by the compiled `name npc <symbol> <name>` line, the startup task's first, so nothing shows the drawn name; the save keeps it."
  - "A named `building` place's name is set by `name place <symbol> <name>` (the site's `buildingName`, through the plaque's t() key), so the quest's messages, topics and log use it and not the drawn residence name."
  - "`topicTree.isBuildingQuestResource` lays a named place over the running quests' answer: its name always, and `locationWasMarkedOnMapByNPC` while its quest waits there."
  - "`machine.isActiveQuestBuilding` also answers true where a quest file's giver waits (`giverWaitsAt`), so that house opens at any hour and is not for sale until the player takes the quest."
traps:
  - "A rumour is one of the session's rumour answers (`MAX_ANSWERS_TELL_ME_ABOUT_OR_RUMORS = 1`): one a conversation, as in Daggerfall."
  - "Rumours and the waiting door stop once the quest is taken (running, or its one-time record); the name stays."
dfu: []
tags:
  - quests
  - quest-files
  - rumours
  - automap
---

A quest file tells its town about itself before its quest starts.

- **Fixed names.** A person's `name` replaces the one drawn from the name banks. A `building` place's `name` goes through t() as `QF.<slug>.place.<symbol>` and shows on the door's plaque and, once the house is discovered, on the town map.
- **Rumours.** A file's `rumours` (t() keys `QF.<slug>.rumour.<n>`) are told by townsfolk of its giver's town, with a `FILE_RUMOUR_CHANCE = 0.3` roll, in the rumour chain after a hidden boss's clue. Hearing one discovers the giver's house under its name, which marks it on the map.
- **Open doors.** A giver's house opens day and night while the giver waits for the player.

"Past the Reeds" (FERRY01) is the first: Edda Fenwick waits in The Ferrywoman's House in Wayrest.
