---
slug: grand-cities-crowds
title: "Grand Cities: Market, Doorstep and Tavern Crowds"
domain: world
kind: subcard
parent: grand-cities-streets
files:
  - src/world/city/crowdPlan.js
  - src/world/city/cityStreetBuild.js
  - src/world/pixelBuild.js
  - src/scenes/frame/sceneFrame.js
  - src/scenes/world.js
  - src/scenes/shared.js
  - src/mods/features.js
  - src/world/townProbes.js
  - src/systems/livingWorld/livingTown.js
  - tools/crowdPlan.test.mjs
  - tools/streetsProbe.mjs
routes: []
tables: []
related:
  - grand-cities-streets
invariants:
  - "planCrowd is pure: the same people, records and hours on every client."
  - "A person stands clear of every body on the ground by CROWD_LAW.half plus clear, on open walkers' grid under their whole width."
  - "A crowd is its region's people: the walkers of its race standing idle (PERSON_IDLE_RECORD), and the TEXTURE.182 folk of that race."
  - "The crowd is flats only: no collider, no talk, no LivingTown resident; walkers and their days are unchanged."
  - "A person out of hours is neither drawn nor casts a shadow (castOnly and noShadow, set by crowdFrame each frame)."
  - "Every town with doors has a crowd, hamlets included: doorstep knots by day, a knot outside each tavern (up to CROWD_LAW.taverns) by night."
  - "A tavern knot's hours run past midnight: `until` above 1440, and crowdOut reads it on the next day."
traps:
  - "A billboard is anchored at its foot (the renderer's vertex shader, flatBatchAabb): pass the ground point, never the ground plus half a height, or the crowd floats at counter height."
  - "PROP_FOOT misses yard pieces, stairs and the classic flats: the game passes each piece's body (`blocks`) and the flats (`spots`)."
  - "Raising the walkers' cap does nothing: midday in Daggerfall the plans place 32 walkers near the player against a cap of 96."
  - "A classic door's normal can point into its building: stepOf tries both sides and keeps the one that is open street."
  - "A probe standing at a town's corner sees no walkers: LIVING_RANGE counts from the player, so warp into the streets first."
  - "The pixel record is built from a named list in pixelBuild: a field set on `made` and not listed there never reaches the frame."
dfu: []
tags:
  - grand-cities
  - people
---

# Grand Cities: Market, Doorstep and Tavern Crowds

`planCrowd` (crowdPlan.js) stands customers before each market stall (up to three in capitals, 2.2-2.8 m before its
front) and knots of two to four round points in the squares, apart from each other and off every piece's footprint.
Each is one of the region's walkers standing idle (`CROWD_OWN` by race: three in four for Redguards) or a standing
townsfolk record of TEXTURE.182 (no jesters, sitters or sleepers; only the three Redguard ones in Redguard lands,
`CROWD_RACE_RECORDS`), and keeps seeded hours: out from 7 to 10 in the morning until 17 to 21 in the evening. Every
town, hamlets too, has knots of neighbours on doorsteps (`doorKnots` by rank, shops first), and a knot outside each
tavern from 17 to 20 until 23:00 to 01:30. A walker
stands as tall as a walker and idles at a walker's pace.

`raiseCityStreets` (with the crowd switch alone too) returns them as `at.people` (the archive last), the race from `walkerRace`. `pixelBuild.js` draws each as a flat batch in `crowdBatches`, and
`crowdFrame` (sceneFrame.js) shows each by the world's minute.

Switch: Market crowds (`city-crowds`, the player's own online, `?crowds=off` offline). Check:
`node --test tools/crowdPlan.test.mjs`; in game `node tools/streetsProbe.mjs` checks the crowd drawn is the crowd due.
It also logs the walkers LivingTown wants near the player against its cap (`want` in `__townDebug`, townProbes.js).
