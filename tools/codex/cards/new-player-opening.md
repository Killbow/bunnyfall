---
slug: new-player-opening
title: "New-Player Opening: A Name in the Ledger"
domain: quests
kind: subcard
parent: quest-system-overview
files:
  - src/quests/openingLaw.js
  - src/world/openingArrival.js
  - src/quests/files/OPEN01.js
  - src/quests/fixedPlaces.js
  - src/main.js
  - src/platform/settings.js
  - tools/newPlayerOpening.test.mjs
routes: []
tables: []
replacesBible: []
related:
  - regional-quests
  - scene-router-and-boot-doors
  - player-arc-activation-doors-and-transitions
invariants:
  - "The front door (`src/main.js`) calls `applyOpeningParams`: choice `new` or `online-new`, no legacy heir, switch `quests.opening` on and `Startup/StartInDungeon` False drops `classic` and sets `opening`. With no `region`/`loc` the world starts at Daggerfall/Daggerfall."
  - "`StartInDungeon` defaults to False in `PORT_DEFAULTS`; True keeps the classic start. bootWorld enters the Hold for any non-load boot that still has `classic` (test rooms, the classic menu), whatever the setting."
  - "bootWorld stands the player outside the start town's Nowhere Tavern door (`magicTavernKeyIn`, else its lowest-key tavern) and calls `startOpening` after `initAtGameStart`."
  - "`startOpening` empties `_BRISIEN` message 1025 (the shipwreck page) for that character and starts `OPEN01` once."
  - "Stages: `letter` (Maren Thorne, `building 1291010263:328704`, a house in both layouts and no guild hall online), `trial` (telescope placed in `permanent PrivateersHold`, revealed), `back` (150 gold on the last reply: placeholder)."
traps:
  - "`PrivateersHold` is a row added by `fixedPlaces.js` (location id 50049 + 1, as the vendored table names Daggerfall's castle); questWalk and questCheck read it through `src/quests/actions.js`."
  - "The `opening` key is a door key (`BOOT_DOOR_KEYS`), so a stale URL never carries it."
dfu: []
tags:
  - quests
  - new-game
  - start
---

# New-Player Opening

A fresh character leaves Nyx's hall through her portal into Daggerfall with a sealed letter. The recruiter's talk ends on what comes next: Nowhere Taverns as portals, the Adventurers Guild halls (online), regional quest givers, and the Legend courier at Renown 10. The tutorial tour waits behind the "?" button, so it does not cover the quest's first message.
