---
slug: starfall-retired
title: Starfall Retired
domain: world-events
kind: decision
files:
  - tools/starfallRetired.test.mjs
  - src/world/engineFall/craterModel.js
  - src/world/engineFall/craterArt.js
  - src/render/engineFall/fallPass.js
  - src/systems/engineFall/engineSounds.js
  - src/items/starglass.js
  - src/net/starRecord.js
  - server-account/src/stars.js
routes:
  - /v1/star/claim
tables:
  - stars_held
  - star_spoils
related:
  - engine-fall-overview
  - witches-festival-overview
invariants:
  - No module under a `starfall/` directory exists, and nothing imports one (`tools/starfallRetired.test.mjs`).
  - "`/v1/star/claim` stays listed and answers 410 `retired`."
  - Saved records stay readable; nothing deletes `stars_held`, `star_spoils`, Starfall Glass items, or questline steps already made.
traps:
  - Engine Fall still uses the `star` grant kind and Starfall's site shape (`starSiteId` in `world/wodShared.js`); those are Engine Fall's now, not leftovers.
  - The boss bar's violet `star` theme belongs to the Orrery legend fight.
  - The relay hub still expires stored `starrc:` receipts (`room/alarm.js`, `STAR_RC_PREFIX`), so old storage drains.
tags:
  - starfall
  - engine-fall
  - retired
---

# Starfall Retired

Owner decision D-6 (b), roadmap L5: Starfall is retired.

- **Moved to Engine Fall:** the crater model and art (`world/engineFall/craterModel.js`, `craterArt.js`), the sky pass (`render/engineFall/fallPass.js`, `FallPassRenderer`), the sounds (`systems/engineFall/engineSounds.js`), the wave size (`engineWaveSize` in `engineFallLaw.js`) and the crater's ground constants (`engineCrater.js`).
- **Kept for saves:** Starfall Glass (`items/starglass.js`, `starglassRow.js`, `starglassArt.js`), the profile's "Stars held" line (`net/starRecord.js`, `starRecordOf`), and the Thirteenth Frostfall questline, whose `starfall` need is now always false.
- **Removed:** the client host and client, covens, sites, rewards, spoils, HUD plate and bar, map and compass marks, event-board rows, the `star` wire frame on both ends, the relay's ledgers and hub word, the account service's claim code, and the circle ward in `foeDoor.js`.
