---
slug: legend-rodney-throne
title: "Legend Chapter 10: The Throne Room"
domain: account
kind: subcard
parent: legend-ranks-overview
files:
  - src/quests/files/LG10.js
  - src/systems/legend/rodneyLaw.js
  - src/systems/legend/rodneyHost.js
  - src/systems/legend/rodneyShow.js
  - src/world/rodney/rodneyModel.js
  - src/world/rodney/rodneyRooms.js
  - src/ui/legend/rodneyPlate.js
  - tools/rodney.test.mjs
routes: []
tables: []
related:
  - legend-fight-staging
  - legend-ilsabet-heart
invariants:
  - "The throne room is the made level `0x7fffef00` (block index 901600, salt 21, texture archive 38800): a round hall, the throne on a dais to the north, Selantha by the way in."
  - "The staff rebuilds the hall into `ROOMS` (inn, stage, orrery, mine, gate) in the pictures of chapters 1, 2, 3, 4 and 6, each with its own danger and its chapter's song."
  - "The ward has `WARD` hoops. Only a loosing of the Wabbajack (a swing at Rodney while holding it) reaches him; `LOOSE_TABLE` draws what it does, and `PITY` dry loosings make the next a crack."
  - "Holding the staff turns its holder: after `TURN_S` it hurts them and goes back to Selantha. Standing beside Selantha or the room's ally takes it or gives it back."
  - "Ward gone, one more loosing meets the staves; the player strikes the banner, the lantern or the throne, kept as `fate` (guild, city, left), and `rodney-fallen` is noted."
  - "Reads `badge`, `road` and `slayers` from legendMemory.js."
traps:
  - "Rooms are drawn only, not walked on: their props do not block."
  - "Each client runs its own hall; only party credit shares it. Every number in `rodneyLaw.js` is unplaytested balance."
dfu: []
tags:
  - legend
  - arena
  - main-quest
---

# The Throne Room

`LG10` gathers allies at a local tavern, sends the player through the Heart of Cromwark, and opens the hall
(`legend arena rodney`). Probe parts: `room`, a room's name, `take`, `crack`, `bare`, `meet`, `courtier`, or a fate.
