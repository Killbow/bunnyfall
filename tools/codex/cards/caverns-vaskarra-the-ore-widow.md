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
  - src/professions/beatAct.js
  - src/audio/widowAudio.js
  - src/combat/bossAllyHarm.js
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
  - "Her fight is a pure timeline (`widowStep`, `widowMine`) in relay milliseconds, in the mine state as `boss`; her dice are seeded by the mine, reset and time (`gateHash`), so a replay gives the same beat. `cavernBoss` in `contentOff.js` switches her: off, `widowOp` refuses her words, the tick drops her (`mineWidowKept`) and pages ignore `st.boss`."
  - "The relay runs her (world289, `MINE_WIDOW_RELAY_MIN`): the alarm rings at each phase end; the minute tick keeps `seen` fresh; five minutes with nobody in the mine puts her back to sleep, healed."
  - "A fanned state carries `boss.now` (the relay clock) and never `boss.rc`; pages pose her at relay time, so everyone sees the same charge."
  - "A den word counts only within the den's radius + 1 m; a `bp` scores at most 8 (`hitMax`, an act at tier 5) and one account claims once per `gapMs` (1 s, under the fastest honest act), whichever socket."
  - "Parts are mined only while she is `stuck`; strikes on her cost no stability and make no noise, and while she is awake no stray or wave comes into the den."
  - "Her charge and spit are judged on each page: on its player (in the den) and on the companions and summons that page runs (team PlayerAlly, not a puppet, in the den), each once per charge, at the same share of its own maximum health, through its own damage door (`src/combat/bossAllyHarm.js`). Allies never strike her: weapons glance off, only a pick bites; they fight her brood."
  - "Part health scales from one-third of the original values per distinct player in the den, up to 16. The relay samples presence at wake and at the start of each stun, preserving each part's health percentage and leaving broken parts at zero. Legacy states without `boss.party` use the original health until rescaled."
  - "At the kill each paid account gets a signed `b1.` receipt (minted and saved before any is sent, handed again at hello, minted afresh there within an hour of its 24 h expiry); `/v1/mine/widow` pays it once per account per kill: ore by the player's rank, XP, and an 8% mech part counted in `mine_mech_parts`."
traps:
  - "A new her-word (`den`, `bp`) needs `widowOk` on the session, or `sendMine` drops it."
  - "Her feet stay inside `WIDOW.bodyR`, so where the law stops her body the rock stops her legs."
  - "The mine's minute tick keeps its own clock (`_mnMinuteAt`): a word's save writes `ticked` whenever a drill runs, so `ticked` cannot gate it."
tags:
  - caverns
  - boss
  - mining
---

A drider waits in each cavern's den, the last hall, a calm-floored well with a rope to it once reached. She sleeps until a page says `den` (about once a second while the player stands there), then roams, winds up, charges in a straight line to the den wall and jams for 7 s. Then a pick pressed at a whole part runs the hand-mining act at tier 5 and sends `bp` with its points; with the `bossTimingPress` setting the act is one timed press at a closing ring (`beatAct.js`), whose hit sends the same `bp` (7 points) and starts the ring again while she stays stuck. Leg plates slow her, crystals stop her spit, and the core opens last and kills her.

Weapons glance off her. A charge hurts and knocks down; a spit lands where it was aimed. Mining calls spiderlings (`brood:n`), stood by the room's authority. Her theme plays while she is awake and the player is near the den; her bar shows while they are in it.
