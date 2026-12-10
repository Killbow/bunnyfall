---
slug: royal-caravan-world
title: "Royal Caravan in the World: Rest, Team, Gate, Glass and the Relay"
domain: travel
kind: subcard
parent: royal-wagon
files:
  - src/travel/royalRoad.js
  - src/systems/royalWagon/royalWiring.js
  - src/world/wagonModels.js
  - src/travel/horseCartPool.js
  - src/world/horseCaparison.js
  - server/src/world/royalDeed.js
  - server/src/world/royalRoomGate.js
  - tools/royalRelay.test.mjs
  - tools/royalCaravanWorld.test.mjs
routes:
  - /v1/mod/royal-deed
tables: []
replacesBible: []
related:
  - royal-wagon
  - royal-caparison
  - royal-ride
invariants:
  - "Four horses: `WAGON_KINDS.royal.horses` 4, `TEAM_MAX` 5 (lone horse plus four). Rig `rigLengthOf('royal')` 18.45 m (leaders' nose reach `HORSE_NOSE_REACH`); the peer team box is `max(PEER_TEAM_BOX_HALF_M, rigLengthOf)`."
  - "Rest: body pitch `restPitchOf` 2.435 deg on the leg; pole `poleRestPitchOf` -2.688 deg, tip 0.06 m above ground; in harness the pole is held at `yokeY` (`poleHeldUp`). The door step stays unpitched."
  - "Gate (`royalRoad.js`): `CITY_GATE_CLEAR` 8.125 x 5.075 m, from `tools/royalGateProbe.mjs`. Side margin 0.2 m, crown headroom `ROYAL_GATE_HEADROOM` 0.05 m, so the rig fits; a smaller gate parks it at the edge."
  - "Glass: the dome is opaque star glass (`rcDome`, `royalCaravanArt.js domeArt`, the Nowhere Tavern's look) in the body, lit by its own emission (`isGlowRecord`); no translucent pass. Past `ROYAL_FAR_M` 120 m (±`ROYAL_FAR_BAND_M` 5, per owner) the pool draws the `far` body (no trim, lanterns, banner, step)."
  - "Caparisons are a dressed look (card `royal-caparison`)."
  - "Relay: `royalDeed.js` asks the account service (`/v1/mod/royal-deed`, sealed) who owns a royal; `royalRoomGate.js` admits visitors to a royal room by the park record. Versions `RELAY_VERSION` world285, `ACCOUNT_VERSION` acct207."
traps:
  - "Both relay checks are royal-only and fail open without `ROYAL_DEED_URL` or a key; staff pass. A failed save read refuses everyone but staff."
  - "A following team on foot is not judged at the gate."
dfu: []
tags:
  - royal-wagon
  - wagon
---

# Royal Caravan in the World

Phase D puts the Royal Caravan on the road. It rests level on its leg with the pole near the ground, and in harness the pole rises to the four horses' collars. Its 18.45 m rig is judged at a walled city's gate (`royalGateVerdict`): it fits with 5 cm headroom, otherwise it is parked at the edge.

The dome is glowing star glass, part of the body, and far away the horse and cart pool draws a plainer body. The relay refuses strangers entry to a private or moving royal room, and asks the account service which player owns a royal. Tests: `tools/royalRelay.test.mjs`, `tools/royalCaravanWorld.test.mjs`.
