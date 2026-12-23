---
slug: "guild-skill-training-cap-and-price"
title: "Guild and Temple Skill Training: Cap, Price, and One Point per Session"
domain: "systems"
kind: "subcard"
parent: "classic-systems-spine-overview"
files:
  - "src/guilds/guildServices.js"
  - "src/guilds/guildServiceActions.js"
  - "src/ui/guildServiceWindows.js"
  - "src/scenes/worldModes.js"
routes: []
tables: []
replacesBible: []
related:
  - "guild-service-and-list-picker-seams"
  - "guild-rank-faction-rep-and-crime-guilds"
invariants:
  - "`trainingMax(membership)` is 50 below rank 5, 70 at ranks 5 and 6, and 90 from rank 7 (`TRAINING_CAP_BY_RANK`). A non-member, which only a temple serves, is taught to 50."
  - "`tooSkilledToTrain` refuses a permanent skill at or above the cap, so the cap is the highest value training reaches."
  - "`trainingPrice(membership, skillValue)` is 25 x skill + skill^2 / 2 for a member and four times that for a non-member. Character level is not read. The hall's chapter factor still multiplies it."
  - "`trainSkill` tallies `usesToNextPoint`: exactly the uses the next `raiseSkills` check needs for one point, with the same reflexes scaling, less the uses the skill already holds."
traps:
  - "90 unlocks at rank 7, not 8: online, ranks 8 and 9 are seats, and 7 is the highest rank a player can earn."
  - "The price depends on the skill, so both training flows show the skill list first and name the price after the pick."
  - "Roleplay & Realism's variable training price is gone; its setting is kept so saved settings still load, and says it changes nothing."
dfu: []
tags:
  - "guilds"
  - "balance"
---

# Guild and Temple Skill Training

Daggerfall Unity caps every trainer at 50 and prices a session at 100 (member) or 400 (non-member) times character
level. A session rolls 10 to 20 uses times the skill's multiplier, while the uses a point needs grow by 1.04 per
character level, so a level 45 character paid about 25 times what a level 5 character paid for the same point.

Here a session always buys one point, the price follows the skill being trained, and the cap rises with guild rank.
The last stretch from 90 to 100, and mastery, are earned by use. The numbers are placeholders awaiting playtest.
