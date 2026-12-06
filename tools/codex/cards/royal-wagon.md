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
  - src/ui/starReaderMenu.js
  - src/ui/starChartWindow.js
  - src/systems/royalWagon/starReading.js
  - src/world/constellations.js
  - src/systems/royalWagon/royalRoomDraw.js
  - src/travel/caravanRoomHost.js
  - src/party/partyTravel.js
  - tools/bakeRoyalWagon.mjs
  - src/world/wagonModels.js
  - src/world/royalRoomModel.js
  - src/world/starReaderModel.js
  - src/world/royalCaravanArt.js
  - tools/royalWagonProbe.mjs
  - tools/royalCaravanShots.mjs
  - src/travel/royalRoad.js
routes:
  - /v1/wagon/royal
  - /v1/wagon/royal/buy
  - /v1/wagon/royal/homing
tables:
  - royal_wagon
replacesBible: []
related:
  - engine-fall-overview
  - royal-caravan-world
  - royal-caparison
  - royal-ride
invariants:
  - "Switch `royalWagon` in `contentOff.js` is `true` (on since 2026-12-02); `royalRuns()` gates the sale, the Star Reader, every effect, the service's buy and homing (why `off`) and a member's homing follow. Floors: `RELAY_VERSION` world285 (`ROYAL_WAGON_RELAY_MIN` = 283, the session's `royalWagonOk`), `ACCOUNT_VERSION` acct207."
  - "Kind `royal` is bound (no sale or trade), seats 0 (guests ride inside its room, card `royal-ride`), has an enterable room, and is sold and shown only in capital yards (`royalOnSale`, `yardPoints` `capital`)."
  - "Tracks: speed 0..5 (+6% road speed a tier), security 0..10 (+4% to slip an ambush a tier, capped, and 3 s of safety a tier), homing 0..5 (cooldown by tier, party comes along at tier 4). Star gates need Security 6 and Homing 3 and are not built."
traps:
  - "Trust split: tiers, cinders and the homing cooldown live on the account (`royal_wagon`, one row a registered account); the client judges every effect from the tiers it read."
  - "A tier is bought by one guarded UPDATE in the same batch as the save's gold (no region: purse and letters only) and the cinder debit; a `landed` answer carries no tiers, so re-read GET."
  - "The homing jump is a portal-shaped arrival (`teleportTo` with `resolveArrival`), never `fastTravelTo`, so crime state stays. It is held as a Portal Stone is (`portalHold`, then `portalAfloat`: water, boat, ship) and while seated in a wagon, for leader and members alike."
  - "`royalOk` is the Royal Tourney's relay flag (world148); the wagon's is `royalWagonOk`."
  - "The overland hold-up effect (Security cuts it, `royalHoldUpFactor`) waits for PR #324 and is not wired."
  - "Model (`tools/bakeRoyalWagon.mjs`, `royal.json`) is the Royal Caravan: two wheels (`isTwoWheel`, no bogie), resting forward on a leg (`restPitchOf`), door on the right (`doorFor` yaw 90), dome of opaque star glass (`rcDome`, `royalDomeUv`) in the body; wheels' grain along spoke and felloe (`royalWheelUv`). Four horses (`horses` 4, `teamLayoutOf`); the world side is card `royal-caravan-world`. Player text says Royal Caravan; keys stay `royal`."
  - "Room (`royalRoomModel.js`, `ROYAL_SCENE_NAME`) leaves the dome open; its block holds the reader's pedestal (`starReaderParts().base`), which collides and maps. In any royal room shown, mine or a visit (`skyIndoors`), the interior frame draws `host.drawSky` first, before the view out (`setGlassView`) and the room, so the side and end windows (`rcWindow`, cutout glass: `isGlassRecord`) show the street; after the opaque block, `drawRoom` (`royalRoomDraw.js`): ribs, four rings turned by `ringTurns(nowMs/1000)`, core, then the dome's opaque star glass (`rcDome`). Meshes go up once per entry, released by `leaveRoom` (world.js `onInteriorLeave`); `roomLights` adds a lantern and the core glow (`corePulse`). The caravan room gets none of it."
  - "Phase A rulings: R2 the exterior shots come from the probe over a gradient; only the room shots use the game's sky. R3 the front support leg is baked; the rest pitch comes from its foot and the wheel's contact."
  - "Star Reader (phase B): pressing it opens `starReaderMenu.js`, rows `read`, `gaze`, `upgrades`, `close` for the owner and no `upgrades` for a guest. Read the Stars draws `skyReading(minutes)` (`starReading.js`: the month's sign from `CONSTELLATIONS`, both moons by `moonLit`, three lines) on a canvas (`starChartWindow.js`); its Close (`back`) reopens the menu, a dispose never does. Decorative only: no effect, nothing sent."
  - "Stargazing is a local flag owned by the room it started in (`setStargazing`, `stargazing`): `roomDim` scales the interior's own lights and `roomLights` the lantern by `GAZE_DIM` 0.2, and the core glow rises by `GAZE_GLOW` 1.8; the rings stay `ringTurns(t)`. The dome's sky is drawn at `gazeSkyMinute`: midnight outside the deep night (22:00 to 4:00), so stars show by day; the windows keep the real hour. It ends on the toggle, `leaveRoom`, another room, or any other window in `townTalk.overlay` or `interiorWin`."
  - "Open after phase B: the chart's moons read the world clock (`minutes`, worldMinutes) while the dome draws `skyMinutes`; gazing leaves the room ambient and Improved Interior Lighting lights undimmed; a window outside both overlay slots does not end it; no play test in a browser with the switch on yet."
  - "Shots: `tools/royalCaravanShots.mjs` flips `royalWagon` only in Vite's memory (an edits transform) and calls `enterCaravanRoom` with a royal descriptor at the player's feet; never edit `contentOff.js` for a picture. `--phase=b` shoots the menu, two charts and the Stargazing pair at 23:30."
dfu: []
tags:
  - royal-wagon
  - wagon
  - star-cinders
---

# Royal Wagon: Kind, Account Tiers, Routes and Trust Split

The Royal Wagon (shown to players as the Royal Caravan) is a fourth wagon kind, bought once at a capital yard and bound to its owner. Its upgrades belong to the account, not the save: `server-account/src/royalWagon.js` reads and sells tiers, `accountClient.js` calls them, and `royalState.js` holds what the client last read.

The upgrades menu (`starMenuWindow.js`, opened through `royalWagonHost.js`) shows each track, its next tier and its cost in gold, Star Cinders and Heart Cinders. Speed multiplies road pace, Security feeds `avoidEncounterChance` in `travelOptions.js`, and upkeep scales with `rideScale`. The homing star (`homingStar.js`) takes the rider to their wagon; at tier 4 the party follows (`partyTravel.js`, `TRIP_HOMING`).

The look (phase A) is procedural: `tools/bakeRoyalWagon.mjs` writes `royal.json` and prints `MEASURED.royal` (cabin 8.3 x 3.7 m, eaves 3.1, dome 4.6, crown 5.0, rear wheels 2 m, hitch 10.1, the leaders 5 m further on). Its pictures are painted from the five-colour palette (`royalCaravanArt.js`, served by `wagonArt()`, records 29..42; 21..28 stay reserved and unpainted). The room (`royalRoomModel.js`) and the Star Reader (`starReaderModel.js`) are built in JS; the host files carry one-term hooks only (`skyIndoors`, `drawRoom`, `roomLights`). `tools/royalWagonProbe.mjs` draws the exterior, team and reader; `tools/royalCaravanShots.mjs` the room in the game.

Phase B gives the Star Reader a menu (`starReaderMenu.js`): Read the Stars, a decorative chart of the month's constellation, both moons and three lines (`starReading.js`, `starChartWindow.js`); Stargazing, which dims the room and brightens the core; the upgrades, for the owner alone; Close.
