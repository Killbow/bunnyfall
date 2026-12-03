---
slug: caverns-vaskarra-the-ore-widow
title: "Caverns: Vaskarra, the Ore-Widow (the Cavern Boss)"
domain: economy
kind: subcard
parent: caverns-mines-overview
files:
  - src/net/mine/mineWidowLaw.js
  - src/net/mine/mineWidowOps.js
  - src/net/mine/mineWidowReceipt.js
  - server/src/world/mineWidow.js
  - server-account/src/mineWidow.js
  - src/world/mine/widowModel.js
  - src/world/mine/widowDoll.js
  - src/systems/mine/widowHost.js
  - src/systems/mine/widowMining.js
  - src/systems/mine/widowStand.js
  - src/audio/widowAudio.js
  - src/ui/widowBar.js
routes:
  - /v1/mine/widow
tables:
  - mine_widow_kills
  - mine_mech_parts
related:
  - caverns-cavern-plan-and-shape
  - caverns-mines-overview
invariants:
  - "Her fight is a pure timeline (`widowStep`, `widowMine`) in relay milliseconds, in the mine state as `boss`; her dice are seeded by the mine, reset and time (`gateHash`), so a replay gives the same beat. `cavernBoss` in `contentOff.js` switches her."
  - "The relay runs her (world288, `MINE_WIDOW_RELAY_MIN`): the alarm rings at each phase end; the minute tick keeps `seen` fresh; five minutes with nobody in the mine puts her back to sleep, healed."
  - "A fanned state carries `boss.now` (the relay clock) and never `boss.rc`; pages pose her at relay time, so everyone sees the same charge."
  - "Parts are mined only while she is `stuck`; strikes on her cost no stability and make no noise, and while she is awake no stray or wave comes into the den."
  - "At the kill each paid account gets a signed `b1.` receipt (minted and saved before any is sent, handed again at hello); `/v1/mine/widow` pays it once per account per kill: ore by the player's rank, XP, and an 8% mech part counted in `mine_mech_parts`."
traps:
  - "A new her-word (`den`, `bp`) needs `widowOk` on the session, or `sendMine` drops it."
  - "Her feet stay inside `WIDOW.bodyR`, so where the law stops her body the rock stops her legs."
tags:
  - caverns
  - boss
  - mining
---

A drider waits in each cavern's den, the last hall, a calm-floored well with a rope to it once reached. She sleeps until a page says `den` (about once a second while the player stands there), then roams, winds up, charges in a straight line to the den wall and jams for 7 s. Then a pick pressed at a whole part runs the hand-mining act at tier 5 and sends `bp` with its points. Leg plates slow her, crystals stop her spit, and the core opens last and kills her.

Weapons glance off her. A charge hurts and knocks down; a spit lands where it was aimed. Mining calls spiderlings (`brood:n`), stood by the room's authority. Her theme plays while she is awake and the player is near the den; her bar shows while they are in it.
