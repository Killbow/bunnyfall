---
slug: guild-jobs
title: "Guild Jobs: Random Quests for the Classic Guilds' High Ranks"
domain: quests
kind: subcard
parent: quest-system-overview
files:
  - src/quests/guildwork/QuestList-Guildwork.txt
  - src/quests/guildwork/guildworkList.js
  - src/quests/files/GWFG01.js
  - src/systems/quest/questLists.js
  - src/systems/quest/questData.js
  - src/systems/quest/questBridge.js
  - tools/guildwork.test.mjs
  - tools/guildworkProbe.mjs
routes: []
tables: []
replacesBible: []
related:
  - questlines-arc-overview
  - quest-files-translator
  - regional-quests
invariants:
  - "A guild job is a Daggerfall quest script `src/quests/guildwork/GW<guild><nn>.txt` (FG Fighters, MG Mages, TG Thieves, DB Dark Brotherhood, HO temples, KO knightly orders), translated to the quest file `src/quests/files/GW*.js` with switch `quests.guildwork`; the script and the file must stay equal (round trip in `tools/quests.test.mjs`)."
  - "Each job has a row in `QuestList-Guildwork.txt` (member only, rank floor under 10); `installGuildwork` registers the list, gated on the switch, before the quest lists load, and `questData.js` reads it as a table."
  - "Every symbol a `when` or `clear` reads is a task or a `variable`; a task with two trigger conditions fires on either, so gates go in a separate `when` task."
traps:
  - "An `ask` that was answered never asks again, even if its task is cleared: a failed branch must move on, not retry the ask."
  - "Nothing is placed in a building or dungeon while the player is inside it; mid-quest foes come from `create foe`."
  - "`_lens_ used do` fires once: arm it only where the use counts."
dfu:
  - "Assets/Scripts/Game/Questing/QuestListsManager.cs"
tags:
  - quests
  - guilds
---

# Guild Jobs

Thirty random quests the classic guilds hand out where Daggerfall's pools run dry: Fighters ranks 5-9, Mages 4-9,
Thieves 3-8, Dark Brotherhood 6-9, temples 3-8 and knightly orders 2-5. They join the guild's normal pool through the
quest list, so "Get quest" and the Quests tab ladder show them like any other job. Rewards use the classic gold roll
(`Item _gold_ gold`); the rank-9 jobs and the palace theft pay a magic item.

To change one, edit the script, run `node tools/questTranslate.mjs src/quests/guildwork --out=src/quests/files
--switch=quests.guildwork`, add its walk to `tools/guildwork.test.mjs`, and start it in the game with
`tools/guildworkProbe.mjs`.
