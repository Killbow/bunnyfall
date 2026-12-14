---
slug: quest-files-moments
title: "Shared Moments: One Act Changes the World for All"
domain: quests
kind: subcard
parent: quest-system-overview
files:
  - src/quests/momentLaw.js
  - src/quests/momentKeys.js
  - src/quests/moments.js
  - src/quests/momentDoor.js
  - server-account/src/moments.js
  - server-account/src/routes/momentRoutes.js
  - server-account/migrations/0258_world_moments.sql
  - src/tools/staff/pages/moments.js
routes:
  - /v1/moments/set
  - /v1/moments/list
  - /v1/staff/moments
  - /v1/staff/moments/clear
tables:
  - world_moments
replacesBible: []
related:
  - quest-files-compile
  - accounts-and-cloud-saves-overview
invariants:
  - "The first set wins: `setMoment` inserts or ignores, and a later set receives the existing value and time."
  - "A key matches `MOMENT_KEY` (two to four lowercase dotted parts); a value is at most `MOMENT_VALUE_MAX = 64` characters."
  - "A player sets only the keys in `DECLARED_MOMENTS` (src/quests/momentKeys.js), the keys the shipped quest files set; any other key answers `moment-undeclared` (403) unless the caller is staff (D-15). tools/momentKeys.test.mjs fails when the list and the quest files differ."
  - "A setter in a quest file names the ending it takes when the moment is already set (`already`), so the quest always ends."
traps:
  - "A key missing from the client cache reads as unknown (null), so neither a reader nor its fallback fires before the list arrives."
  - "In offline play, moments are saved in the browser (`bunnyfall.moments`), so the world is the player's own."
dfu: []
tags:
  - quests
  - quest-files
  - moments
---

A moment is a key one player sets for the whole world, such as `wayrest.ferry-closed` from "Past the Reeds" (FERRY01). Quest files read it with `when moment` and set it with the `moment` effect.

The account service saves them in `world_moments` (migration 0258); `server-account/src/moments.js` serves `/v1/moments/set` and `/v1/moments/list`. `src/quests/momentDoor.js` (`wireMoments`, called once by `questBridge.js`) uses the account service when online and browser storage otherwise; `moments.js` caches the list.

Staff see who set each moment and clear one on the staff panel's Moments page (`/v1/staff/moments`, `/v1/staff/moments/clear`, audited as `moment-clear`); the next set then takes effect.
