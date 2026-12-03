---
slug: royal-ride
title: "Royal Ride: Guests Ride Inside the Royal Caravan"
domain: travel
kind: subcard
parent: royal-wagon
files:
  - src/travel/royalRide.js
  - src/net/caravanVisitLink.js
  - src/travel/caravanRoomHost.js
  - src/systems/royalWagon/royalWiring.js
  - server/src/world/royalRoomGate.js
  - server/src/message/frames/cw.js
  - tools/royalRelay.test.mjs
routes: []
tables: []
replacesBible: []
related:
  - royal-wagon
  - royal-caravan-world
  - wagons-caravan-room-paint-and-visits
  - wagons-open-wagon-riders-and-seats
invariants:
  - "`WAGON_KINDS.royal.seats` is 0: no one rides on the model (owner's ruling, 2026-12-03). Guests ride in its room."
  - "A royal visit (`kind` 'royal' on the visit) has `rides`: the visit link never puts the guest out when the park record goes or moves (`caravanVisitLink.js judge`); a Caravan's visit still does ('gone')."
  - "The relay lets a guest it admitted before (`royal:guests`, at most `ROYAL_GUESTS_MAX` 32, each for `PARK_TTL_MS`) back into a royal on the road (no record, or not deployed); a new stranger still hears 'the caravan has moved on'."
  - "`cw` (relay world285, `CARAVAN_WHERE_RELAY_MIN`): in a caravan room only, on a `CARAVAN_WHERE_HZ` 0.5 gate; the answer is `{ w }` (a deployed royal's wire pose), `{ w: null }` (on the road, or not a royal) or `{ u: 1 }` (read failed, switch off)."
  - "The guest's page asks every `RIDE_ASK_MS` 4 s while in a royal room (`indoorFrame`). The door (`caravanRooms.rideDoor`, asked first in worldModes `tryExit`): 'here' or unknown as always; 'parked' elsewhere jumps to its door (`homingDoor`, `teleportTo`); 'road' warns, and a second use within `RIDE_JUMP_MS` 8 s leaves where they got in."
traps:
  - "The guest's own exterior is never moved while inside: the jump happens on the way out, so a failed jump (a gate, the wild) leaves by the room's own door."
  - "A guest without an account subject cannot be remembered: a reconnect while the royal moves refuses them."
dfu: []
tags:
  - royal-wagon
  - wagon
  - visits
---

# Royal Ride

Guests ride inside the Royal Caravan, not on its model. Its room stays open to whoever is inside while the owner drives; on the way out the guest asks the room where the caravan stands and steps out at its new door, or is warned that it is still on the road. Tests: `tools/royalRelay.test.mjs` (the last five).
