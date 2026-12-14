---
slug: forts-of-daggerfall-quests
title: "Forts of Daggerfall: Quests, Marshals, Conquest and The Duke's Daughter"
domain: world
kind: overview
files:
  - src/mods/forts/quests/fortQuestLaw.js
  - src/mods/forts/quests/fortQuestActions.js
  - src/mods/forts/quests/fortMainQuestActions.js
  - src/mods/forts/quests/fortQuestBus.js
  - src/mods/forts/quests/fortQuestWorld.js
  - src/mods/forts/quests/fortQuestOffers.js
  - src/mods/forts/quests/fortMarshal.js
  - src/mods/forts/quests/fortQuestSave.js
  - src/mods/forts/quests/fortRewards.js
  - src/mods/forts/quests/fortGear.js
  - tools/fortQuestFacts.mjs
  - tools/fortQuests.test.mjs
  - tools/fortOccupy.test.mjs
routes: []
tables: []
related:
  - forts-of-daggerfall
  - forts-of-daggerfall-people
invariants:
  - "Runs only with contentOff.js `quests.fortsofdaggerfall` and the mod's Enabled setting both on. Off, no FOD script loads, no Marshal stands and the givers' pools are untouched."
  - "Every balance number changed from the C# is listed with its reason in docs/notes/forts-of-daggerfall.md (the fortQuestLaw.js section)."
  - "A conquered fort is shared through the fact site `<px>,<py>:fort.h.<region>.<day>.<0|1>` (wodShared.js WOD_SITE_RE); the newest take wins (mergeHold)."
traps:
  - "Quest actions reach the world only through fortHost() (fortQuestBus.js); with no world up they answer nothing."
  - "`quest.hooks.playerEntity` is a function (machine.js), not the entity."
  - "A FoD figure is not a quest Person: `fort met` listens (heard) and the click handler calls tryClick before talk opens."
  - "Gates (`after`, `until`) read Task.getTriggerValue()."
  - "Town quests (occupy, skulk) match the player's town by `loc.mapTableData.mapId` (fortQuestWorld.js townPixel): a DFLocation has no `mapId` of its own."
tags:
  - mods
  - forts
  - quests
---

# Forts of Daggerfall: the quests

The mod's 40-odd quest scripts are `src/quests/files/FOD*.js`; their `fort ...` lines are actions in
`fortQuestActions.js` (warbands, heads, captives, spies, ransoms, defence, conquest) and `fortMainQuestActions.js`
(FODMQ01-05). The world side is `fortQuestWorld.js`, built over phase 3's garrison by `fortWorld.js`.

Quests reach the player three ways (`fortQuestOffers.js`): a Marshal in each High Rock and Hammerfell palace (none in
the three castles), at most one fort row in a vanilla giver's draw and only for a fort near the player, and Duke Vocco
at his hidden fort.

Unique reward: the Sword of Vocco, a bound Legendary record (`fortGear.js`, `fortRewards.js`). Outside-quest state
(holds, ending, allowance) is the save key `fortsofdaggerfall.quests`.
