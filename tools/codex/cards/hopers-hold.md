---
slug: hopers-hold
title: "Hoper's Hold"
domain: ui
kind: subcard
parent: ui-arc-overview
files:
  - src/ui/hopersHold.js
  - src/net/hopersHold.js
  - src/world/wild/hopersHold.js
  - server-account/src/hopersHold.js
  - server-account/migrations/0231_hold_phase3.sql
  - src/world/wild/hopersCamp.js
  - src/ui/hopersCamp.js
  - src/world/wild/hopersFerry.js
  - src/world/terrainSurfaceWorld.js
routes:
  - /v1/hopers-hold
tables:
  - hold_donations
  - hold_votes
replacesBible: []
related: []
invariants:
  - "A delivery credits the character's account only when Stores can supply the full quantity."
  - "Phase three counts only phase 3 rows; one account gives at most HOLD_DAILY_CAP points a UTC day."
traps:
  - "Theja, Nareli and the ferry captain stand at standAt (world/terrainSurfaceWorld.js): the top of a floor built within STAND_PROBE_M (3 m) over the ground, so the raised plaza and docks carry them; the bare heightAt sank them into it."
---
# Hoper's Hold

Theja stands at world coordinates 21328616, 10028556 (`HOLD_X`, `HOLD_Y`). `holdMapPost` draws the Hold's map star (`HOLD_MARK_KEY`). The settlement ledger exchanges character Stores for account supply points at the material catalog value. A donation receipt, inventory debit, and award share a transaction. Each donation row carries its `phase` and `at` (migration 0231). Phases one (25,000) and two (500,000) are done; the meter counts only `HOLD_PHASE` 3 rows, from 0 to `SUPPLY_TARGET_3` (500,000), spent points included. Phase three takes only `holdAccepts(key, origin)`: metals, ores, ingots, logs, planks, wood, stone, hides, leather, cloth and food, origin `own` (nothing bought). One account gives at most `HOLD_DAILY_CAP` points a UTC day, judged inside the insert so concurrent deliveries cannot both pass; a replayed receipt is not a refusal. Account purchases unlock wearable honors and reusable imprints for eligible Rare weapons (identified, unworn, no imprint and no Item Maker rows; the imprint is stamped `imprintLaw`, see `item-power-budget`).

Ilvaso, the ferry captain at `FERRY_X`, `FERRY_Y`, opens the Immersive Travel ship map (`openImmersiveMap(IT_POPUP.seafarer)`) so players can sail back to the mainland.

Nareli, the camp warden, stands at `CAMP_X`, `CAMP_Y` and runs a poll: fishing, weapons or transport. The same route takes `action: 'vote'`; `hold_votes` has the account as primary key, so one registered account gets one vote and it never changes.

The shared catalog is in `src/net/hopersHold.js`. The account handler in `server-account/src/hopersHold.js` serves POST /v1/hopers-hold. The exterior host and vendor window are in `src/world/wild/hopersHold.js` and `src/ui/hopersHold.js`.
