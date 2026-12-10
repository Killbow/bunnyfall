---
slug: wild-lands-way-through
title: "Wild Lands Way Through: Journeys, Raids and Foes Find the Passes and Crossings"
domain: world
kind: overview
parent: wild-lands-cliffs
files:
  - src/travel/passSteer.js
  - src/travel/travelSteer.js
  - src/travel/travelOptions.js
  - src/worldEvents/raidMuster.js
  - src/characters/enemyMotor.js
  - src/scenes/world.js
  - tools/passSteer.test.mjs
  - tools/journeyProbe.mjs
routes: []
tables: []
related:
  - wild-lands-cliffs
  - wild-lands-crossings
  - travel-options-steering-feelers-and-budgets
invariants:
  - "A cart crosses no river or lake but at a ford or a bridge that takes carts; a rider swims rivers but not great rivers or lakes."
  - "`passToward` is pure over the lanes and the river file: the same point and heading give the same way on every client."
traps:
  - "A Travel Options journey is never stopped as 'at the ocean' while the traveller is on a river (`onRiver`)."
  - "Foes turn to a pass only after 3 s without progress, and hold it for 25 s, or they dither at a wall's foot."
  - "A Travel Options detour goes to a crossing's near end, then its far end, and ends there (`stage`), because calling `crossingToward` from the far end points back. Crossings already taken are recorded per journey in `_usedCrossings` and are not offered again."
dfu: []
tags:
  - wild-lands
  - travel
  - ai
---

# Wild Lands Way Through

`passSteer.js` points a traveller at the land's passes. `passToward(gx, gy, hx, hy, {cart})` looks 8 samples ahead for
water the traveller cannot cross and sends them to the nearest crossing that takes them (its near end, then its far
end); anything else ahead is a wall, and the way is the nearest centre line ahead of the lane family running most along
the heading, carried half a spacing on. `lineBlocked` tests a straight line against the walk limit (70 degrees) and
the water.

Users: Travel Options steering (`steerDrive`: `passSteerTarget`, `passSteerStop`, carts when a team is hitched), the raid
muster's march (`passGoal`, one via a leg) and the wilderness chase (`createScenePass` `chaseStep`).

`ARENA2_PATH=... node tools/journeyProbe.mjs` walks named and 50 random town-to-town routes over the finished ground
(A* hops, the way through when a hop finds none) and fails on a stall or a detour of more than 3 times straight.
