---
slug: daily-road
title: "Daily Road (three errands a day)"
domain: systems
kind: subcard
parent: realm-featured
files:
  - src/net/dailyRoad/dailyRoadLaw.js
  - server-account/src/dailyRoad.js
  - server-account/migrations/0276_daily_road.sql
  - src/systems/dailyRoad/dailyRoadHost.js
  - src/systems/dailyRoad/dailyRoadWords.js
  - src/systems/dailyRoad/dailyRoadPins.js
  - src/ui/realmPanels.js
routes:
  - /v1/daily/state
  - /v1/daily/claim
  - /v1/daily/reroll
tables:
  - daily_road_rerolls
related:
  - realm-featured
  - duty-finder
  - shadow-hunts
invariants:
  - "Errands are per account and per UTC day: `dailyErrandsFor(day, account, rerolled)` picks one from each bin (fight, craft, town), skipping errands whose content switch is off."
  - "The Daily Road writes no progress of its own. Each errand counts a record another feature keeps: duty_entries, boss_claims (shadow-hunter-*), engine_falls, node_harvests, hunt_clears (board), and marks_ledger lines of kind craft-writ, motherlode and writ."
  - "Pay is a marks_ledger mint of kind `daily`, rid `daily:<day>:<slot>` (25) and `daily:<day>:all` (50, only once the three slot lines exist). UNIQUE(actor, rid) stops a second payment."
  - "One swap a day: a daily_road_rerolls row (account, day) moves that slot to the next errand in its bin. A paid slot cannot be swapped."
  - "Guests see their errands but are not paid (`held: marks-need-account`); MARKS_OPEN off holds pay too."
traps:
  - "Other boards' panels go through `registerRealmPanel` (ui/realmPanels.js); `build` runs every 1.5 s redraw and must read cached state only. Fresh state is asked in `onOpen`."
  - "Show on map pins only halls already in the discovery record and the live Engine Fall star; shadow hunts and motherlodes keep their own finders (lantern, Sense perk)."
  - "Duty counts entering a run, not finishing it: the service has no record of a finished run."
tags:
  - systems
  - economy
  - online
---

# Daily Road

The Daily Road answers "what should I do today": three errands, one fight, one craft or gather, one town job, drawn from activities that already reset daily. It shows as the "Today's errands" panel at the top of Notices of the Realm, with Claim and Swap buttons and a "Your road" line naming the next Legend chapter step. Amounts are placeholders for the owner (docs/notes/daily-road.md).
