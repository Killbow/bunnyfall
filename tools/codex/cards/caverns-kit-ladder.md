---
slug: caverns-kit-ladder
title: "Caverns: the Kit Ladder (Upgrades Sold by the Mining Society)"
domain: economy
kind: subcard
parent: caverns-mines-overview
files:
  - src/net/mine/mineLadder.js
  - server-account/src/mineLadder.js
  - src/guilds/societyLadder.js
routes:
  - /v1/society/ladder
tables:
  - mine_ladder
related:
  - caverns-society-contracts
  - caverns-mines-overview
invariants:
  - "Four rungs, bought once each and in order, per character, with ore the character gathered (`origin = 'own'` in the Stores): Iron braces, Bright lamps, Rockbreaker, Deep hopper. One batch moves the rung `n-1 -> n` and debits each ore, guarded, or nothing."
  - "The relay learns the rung only from `mk` on the identity token (minted from `mine_ladder` beside `ci`, attached at hello): props (1.5x), rock walls (1.5x) and drills (`dh`: one more ore a run, hopper 100) are judged there. A page cannot claim a rung."
  - "Bright lamps belongs to the page: lamps light 22 m for a character holding it (`ladderLampM`), whoever hung them."
  - "`kitLadder` in `contentOff.js`: off, no tab, buys refused (`ladder-off`), no `mk` minted."
traps:
  - "`mintToken` copies only the claims it knows: a new claim needs a line there as well as in `claimsValid`."
  - "The `dh` on a drill judges its hopper, so a crewman without the rung empties a deep hopper's 100; the bound on a haul receipt is `MINE_DRILL.hopperDeep`."
tags:
  - caverns
  - mining
  - economy
---

The Upgrades tab on the Society desk lists the four rungs with their effect and cost; the next one is buyable when the
Stores hold every ore (`ladderOre` in `/v1/society`). A rung bought counts from the next mine entered, since the
token is minted per room.
