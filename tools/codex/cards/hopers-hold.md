---
slug: hopers-hold
title: "Hoper's Hold"
domain: ui
kind: subcard
parent: ui-arc-overview
files:
  - src/ui/hopersHold.js
  - src/net/hopersHold.js
  - src/world/wild/hopersHold.js
  - server-account/src/hopersHold.js
  - src/world/wild/hopersCamp.js
  - src/ui/hopersCamp.js
routes:
  - /v1/hopers-hold
tables:
  - hold_donations
  - hold_votes
replacesBible: []
related: []
invariants:
  - "A delivery credits the character's account only when Stores can supply the full quantity."
---
# Hoper's Hold

Theja stands at world coordinates 21305186, 10021903. The settlement ledger exchanges character Stores for account supply points at the material catalog value. A donation receipt, inventory debit, and award share a transaction. Global progress counts earned points, including spent points. `holdPhase(total)` in `src/net/hopersHold.js` turns that total into the meter: phase one fills at `SUPPLY_TARGET` (25,000), then phase two asks `SUPPLY_TARGET_2` (500,000) more past it, with no new table. Account purchases unlock wearable honors and reusable imprints for eligible Rare weapons (identified, unworn, no imprint and no Item Maker rows; the imprint is stamped `imprintLaw`, see `item-power-budget`).

Nareli, the camp warden, stands at `CAMP_X`, `CAMP_Y` and runs a poll: fishing, weapons or transport. The same route takes `action: 'vote'`; `hold_votes` has the account as primary key, so one registered account gets one vote and it never changes. A status read returns the tally in `votes` and the account's choice in `voted`.

The shared catalog is in `src/net/hopersHold.js`. The account handler in `server-account/src/hopersHold.js` serves POST /v1/hopers-hold. The exterior host and vendor window are in `src/world/wild/hopersHold.js` and `src/ui/hopersHold.js`.
