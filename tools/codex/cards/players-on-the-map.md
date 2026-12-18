---
slug: players-on-the-map
title: "Players on the Map: Every Online Player's Where Note on the Held Map and World Map"
domain: multiplayer
kind: subcard
parent: travel-view-traveller-marks-and-hud
files:
  - server/src/whereFan.js
  - server/src/message/frames/party.js
  - server/src/room/hub/hello.js
  - server/src/room/lifecycle.js
  - src/net/wire.js
  - src/net/whereBook.js
  - src/net/onlineFrames/socialHub.js
  - src/net/onlineFrames/index.js
  - src/net/staffFollow.js
  - src/party/partyWorld.js
  - src/ui/playerPortraits.js
  - src/ui/partyMapMarks.js
  - src/ui/inkMap.js
  - src/ui/heldMap.js
  - src/ui/worldMap3d/worldMapFx.js
  - tools/playersOnMap.test.mjs
related:
  - travel-view-traveller-marks-and-hud
  - staff-relay-entry-follow-freeze-and-feeds
  - held-map-overview
  - world-map-3d-overview
invariants:
  - "The where note is the party pose the hub already keeps on the hub socket (`pm`); every account sends it (solo at WHERE_NOTE_MOVING_MS / WHERE_NOTE_STILL_MS, in a party at PARTY_SEND_MS)."
  - "Only `wherePublic(p)` leaves the hub for non-party players: pixel, in, loc, race, gender, face, lv, sk, dr, and wx/wz outdoors only. Vitals, rest, room keys and the building key never do."
  - "A note is public only with `sh: 1`, which the client sets unless the showToTravellers pref is off or concealBits is set. Hidden staff (`a.hid`) are never fanned."
  - "whereNoted fans a changed note no sooner than WHERE_FAN_MIN_MS after the last, the same one again after WHERE_FAN_STILL_MS; a hide or the last socket's leave fans `p: null`."
  - "mapPlayerRows lists hub notes first, then region traveller marks for anyone the hub has not named; party members are left to the party marks."
  - "A portrait is cut by headBox from the doll remotePlayers.portrait composes (paperdoll or custom paperdoll), one compose at a time; maps repaint when portraitsSig moves."
traps:
  - "The viewer-side filters still apply: the Travellers filter and kin filters (playerShown), and wildHidesPlayer inside Cromwark's wild."
  - "The World Map re-reads the players each second (TRAV_REREAD_MS) while open; the rest of its live ink is read once."
tags:
  - relay
  - hub
  - map
  - portraits
---

Every online player with an account is drawn on the Held Map and the World Map, anywhere in the Bay. The hub fans the
public part of each player's where note (`t: 'wh'`) to every hub socket and says all fresh notes to a newcomer
(`whereHello`). The client keeps them in `createWhereBook` (stale after NOTE_STALE_MS) and the maps draw each as a round
portrait in the player's kin colour, labelled with the place when they are inside.
