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
routes:
  - /v1/sentinel
  - /v1/sentinel/give
  - /v1/sentinel/buy
tables:
  - sentinel_event
  - sentinel_gifts
related:
  - elite-dungeon-summon-and-cleanse
invariants:
  - "The month starts the first time the service is asked. Each side starts at 200, an account may give 30 pieces per UTC day, and the percentages are hidden for the last 3 days."
  - "The outcome (`stay`, `leave`, or `divided`) is written once, after day 30, and never changed."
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

`server-account/src/sentinel.js` stores the counts, the daily cap, and the token balance. The client reads them through `sentinelStatus`, `sentinelGive`, and `sentinelBuy` in `accountClient.js`. The envoy's shop sells Welkynd Shards and unique gear with power imprints the combat code already runs.
