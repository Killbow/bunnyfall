---
slug: sentinel-garrison-event
title: "Sentinel Garrison Event: Envoy, Bar and Donor Rewards"
domain: multiplayer
kind: overview
files:
  - src/net/sentinelLaw.js
  - src/world/wild/sentinelHost.js
  - src/ui/sentinelWindow.js
  - src/items/sentinelShop.js
  - src/ui/worldEventsBoard.js
  - server-account/src/sentinel.js
  - server-account/src/staffRealmEvents.js
  - src/world/wild/cromwarkCourts.js
  - src/tools/staff/pages/realmEvents.js
routes:
  - /v1/sentinel
  - /v1/sentinel/give
  - /v1/sentinel/buy
  - /v1/staff/realm-events
tables:
  - sentinel_event
  - sentinel_gifts
related:
  - elite-dungeon-summon-and-cleanse
invariants:
  - "The month starts with the first gift. A status read (`/v1/sentinel`, `/v1/staff/realm-events`) writes nothing: before the first gift it answers `started: false`. Each side starts at 200, an account may give 30 pieces per UTC day, and the percentages are hidden for the last 3 days."
  - "The outcome (`stay`, `leave`, or `divided`; a side needs 55%, so a lead of 40 pieces over the 200 seeds) is written once, by the first gift attempt after day 30 (refused, but it settles the outcome), and never changed. Reads before that compute it from the final counts, which no gift can change."
  - "After the month, `SENTINEL_AFTERMATH` in sentinelLaw.js gives each outcome its court line on the maps (`cromwarkCourts.js` courtBrief, set by sentinelHost.js); the envoy (envoyLine) and the board (aftermathNotice) say it in their own translated lines."
  - "A piece is weapon or armor in the pack that is not worn, bound, ammunition, or a quest item. Each gives the account 2 Garrison Tokens; 100 pieces grant the `bannerbearer` title and the `sentinelbanner` aura from `titles.js`."
  - "The envoy's notice replaced the Purple Haze notice on the Notices of the Realm. The haze itself still runs."
traps:
  - "A new route needs the handler in `routes/worldRoutes.js` and an entry in `ROUTES` in `service.js`, or the service returns `not-found`."
  - "A shop buy takes the price on the server first and the game adds the item afterward, so a crash between the two loses the item."
  - "`sentinelHost.js` is a leaf of `cromwarkHost.js`; the world host wires nothing for it."
tags:
  - event
  - sentinel
  - account
---

# Sentinel Garrison Event

One envoy appears at the point set in `SENTINEL_NOBLE` in `src/net/sentinelLaw.js`. Activating him opens `sentinelWindow.js`, where the player gives unworn arms and armor to the `stay` or `leave` side. Within `SENTINEL_NEAR_M` of him the bar appears on screen.

`server-account/src/sentinel.js` stores the counts, the daily cap, and the token balance. The client reads them through `sentinelStatus`, `sentinelGive`, and `sentinelBuy` in `accountClient.js`. The Realm events page of the staff panel shows the month, the shots of the cannon, the phases of Hoper's Hold and the camp votes, and only reads. The envoy's shop sells Welkynd Shards and unique gear with power imprints the combat code already runs.
