---
slug: adventure-diary
title: "Adventure diary (the Chronicle's Diary page)"
domain: quests
kind: subcard
parent: quest-guide-arc-overview
files:
  - src/systems/diary/diaryLaw.js
  - src/systems/diary/diaryWords.js
  - src/systems/diary/diaryHost.js
  - src/systems/diary/diaryBus.js
  - src/ui/enhancedChronicle.js
  - tools/diary.test.mjs
related:
  - quest-window
  - quest-guide-arc-overview
invariants:
  - "Entries are stored as facts (kind, game minute, place, foe, quest, who, numbers, a seed), never as text; diaryWords.js words them when shown, so a wording change reaches old entries."
  - "Kinds: fight, first, death, quest, growth, travel, people. A kind the player switches off is not written; switching it back does not fill the gap."
  - "A kill is a fight entry when it is a boss (kitBoss, dutyBoss, staffBoss, raidLeader, a named revenant), a close call (least health in the last 45 s at or under 15%), a foe 6+ levels and 1.5x over the player, or an elite or champion. Elite and stronger kills in the same place within 120 game minutes fold into the last entry's `more`."
  - "A first kill is written once per mobileType per character, and not when the same kill is already a fight entry."
  - "Travel entries need `first: true` from discoverLocation's own answer, so places the map knew before the diary existed are never first visits."
  - "Saved with the character as mod save data `BunnyDiary`, registered when diaryHost.js loads; 400 entries kept, oldest dropped."
traps:
  - "A new game's mod data is reset after the first town is reached; `freshStart` writes the start entry at the last place an `arrive` named."
  - "A death is written a microtask after the hurt listener, because the avoid-death hook runs after the listeners and can turn it away."
  - "Game code tells the diary through diaryBus.js `tellDiary(kind, facts)`; kills and blows taken are heard through the existing playerKills and playerEntity registries."
tags:
  - systems
  - ui
---

# Adventure diary

The Chronicle's Diary page is a journal that writes itself: hard fights, first kills, deaths, quests finished or failed, new levels, Renown and skill marks (25, 50, 75, 100 and the titled marks past the cap), first visits to towns and dungeons, and other players met (party, friends, duels, trades). Each entry is one or two first-person lines under a day heading. The player can filter by kind, switch kinds off in "What to write", remove an entry and copy the whole diary as plain text.
