---
slug: royal-wagon
title: "Royal Wagon: Kind, Account Tiers, Routes and Trust Split"
domain: travel
kind: overview
parent: null
files:
  - src/net/royalWagon/royalWagonLaw.js
  - src/travel/wagonKinds.js
  - src/world/merchantYards/merchantYards.js
  - server-account/src/royalWagon.js
  - src/net/accountClient.js
  - src/systems/royalWagon/royalState.js
  - src/systems/royalWagon/royalWagonHost.js
  - src/systems/royalWagon/homingStar.js
  - src/ui/starMenuWindow.js
  - src/systems/royalWagon/royalRoomDraw.js
  - src/travel/caravanRoomHost.js
  - src/party/partyTravel.js
routes:
  - /v1/wagon/royal
  - /v1/wagon/royal/buy
  - /v1/wagon/royal/homing
tables:
  - royal_wagon
replacesBible: []
related:
  - engine-fall-overview
invariants:
  - "Switch `royalWagon` in `contentOff.js` is `false`; `royalRuns()` gates the sale, the Star Reader, every effect, the service's buy and homing (why `off`) and a member's homing follow. Floors: `RELAY_VERSION` world283 (`ROYAL_WAGON_RELAY_MIN` = 283, the session's `royalWagonOk`), `ACCOUNT_VERSION` acct206."
  - "Kind `royal` is bound (no sale or trade), seats 6, has an enterable room, and is sold and shown only in capital yards (`royalOnSale`, `yardPoints` `capital`)."
  - "Tracks: speed 0..5 (+6% road speed a tier), security 0..10 (+4% to slip an ambush a tier, capped, and 3 s of safety a tier), homing 0..5 (cooldown by tier, party comes along at tier 4). Star gates need Security 6 and Homing 3 and are not built."
traps:
  - "Trust split: tiers, cinders and the homing cooldown live on the account (`royal_wagon`, one row a registered account); the client judges every effect from the tiers it read."
  - "A tier is bought by one guarded UPDATE in the same batch as the save's gold (no region: purse and letters only) and the cinder debit; a `landed` answer carries no tiers, so re-read GET."
  - "The homing jump is a portal-shaped arrival (`teleportTo` with `resolveArrival`), never `fastTravelTo`, so crime state stays. It is held as a Portal Stone is (`portalHold`, then `portalAfloat`: water, boat, ship) and while seated in a wagon, for leader and members alike."
  - "`royalOk` is the Royal Tourney's relay flag (world148); the wagon's is `royalWagonOk`."
  - "The overland hold-up effect (Security cuts it, `royalHoldUpFactor`) waits for PR #324 and is not wired."
  - "Model (`tools/bakeRoyalWagon.mjs`, `royal.json`) is the Royal Caravan: two wheels (`isTwoWheel`, no bogie), resting forward on a leg (`restPitchOf`), door on the right (`doorFor` yaw 90), dome glass apart (`wagonGeometry().glass`). `teamLayoutOf` gives four horses, `teamSidesOf` still the rear pair (`horses` 2). Player text says Royal Caravan; keys stay `royal`."
  - "Room (`royalRoomModel.js`, `ROYAL_SCENE_NAME`) leaves the dome open; its block holds the reader's pedestal (`starReaderParts().base`), which collides and maps. In my own royal room only (`skyIndoors`), the interior frame draws `host.drawSky` after the opaque block, then `drawRoom` (`royalRoomDraw.js`): ribs, four rings turned by `ringTurns(nowMs/1000)`, core, glass last at `translucent` 0.25. Meshes go up once per entry, released by `leaveRoom` (world.js `onInteriorLeave`); `roomLights` adds a lantern and the core glow (`corePulse`). The caravan room gets none of it."
dfu: []
tags:
  - royal-wagon
  - wagon
  - star-cinders
---

# Royal Wagon: Kind, Account Tiers, Routes and Trust Split

The Royal Wagon is a fourth wagon kind, bought once at a capital yard and bound to its owner. Its upgrades belong to the account, not the save: `server-account/src/royalWagon.js` reads and sells tiers, `accountClient.js` calls them, and `royalState.js` holds what the client last read.

The Star Reader menu (`starMenuWindow.js`, opened through `royalWagonHost.js`) shows each track, its next tier and its cost in gold, Star Cinders and Heart Cinders. Speed multiplies road pace, Security feeds `avoidEncounterChance` in `travelOptions.js`, and upkeep scales with `rideScale`. The homing star (`homingStar.js`) takes the rider to their wagon; at tier 4 the party follows (`partyTravel.js`, `TRIP_HOMING`).
