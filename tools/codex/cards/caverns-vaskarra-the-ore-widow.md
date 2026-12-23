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
  - src/audio/widowSounds.js
  - src/audio/synthVoices.js
  - tools/widowCues.test.mjs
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
  - "FOES-07 (E3): `widowBlowOf` marks her blow on the ground with the foes' telegraph (`setLiveBlow`, iron, so the Danger colors palette paints it): during wind-up and charge a lane her catch reach wide to the wall (`widowChargeEnd`, else toward the aim), during spit a circle of `splashM` at the aim; one per phase, cleared otherwise and on dispose. A player near the den hears each phase once (widowSounds.js windup, charge, spit) and the spit's splat where it lands."
  - "Her fight is a pure timeline (`widowStep`, `widowMine`) in relay milliseconds, in the mine state as `boss`; her random rolls are seeded by the mine, reset, and time (`gateHash`), so a replay gives the same sequence of moves. `cavernBoss` in `contentOff.js` switches her: when it is off, `widowOp` refuses her messages, the tick drops her (`mineWidowKept`), and clients ignore `st.boss`."
  - "The relay runs her (world289, `MINE_WIDOW_RELAY_MIN`): the alarm rings at each phase end; the minute tick refreshes `seen`; after five minutes with nobody in the mine she goes back to sleep, healed."
  - "A state broadcast to everyone carries `boss.now` (the relay clock) and never `boss.rc`; clients pose her at relay time, so everyone sees the same charge."
  - "A `den` message counts only within the den's radius plus 1 m; a `bp` scores at most 8 (`hitMax`, an act at tier 5), and one account can claim once per `gapMs` (1 s, less than the fastest honest act), whichever socket it uses."
  - "Parts are mined only while she is `stuck`; strikes on her cost no stability and make no noise, and while she is awake no stray or wave comes into the den."
  - "Each client checks her charge and spit against its own player (in the den) and against the companions and summons it runs (team PlayerAlly, not a puppet, in the den). Each is hit once per charge, for the same share of its own maximum health, through its own damage handling (`src/combat/bossAllyHarm.js`). Allies never hit her, because weapons glance off and only a pick does damage; they fight her brood instead."
  - "Part health scales from one-third of the original values per distinct player in the den, up to 16. The relay samples presence at wake and at the start of each stun, preserving each part's health percentage and leaving broken parts at zero. Legacy states without `boss.party` use the original health until rescaled."
  - "At the kill each paid account gets a signed `b1.` receipt (minted and saved before any is sent, sent again at hello and reissued there within an hour of its 24 h expiry); `/v1/mine/widow` pays it once per account per kill: ore by the player's rank, XP, and a 15% mech part (`WIDOW_MECH_CHANCE`, 8% before 2026-12-23) counted in `mine_mech_parts`. The deep big hunter's `beast` find (`/v1/mine/find`) rolls a part at the same chance."
traps:
  - "A new message for her (`den`, `bp`) needs `widowOk` on the session, or `sendMine` drops it."
  - "Her feet stay inside `WIDOW.bodyR`, so where the fight model stops her body, the rock stops her legs."
  - "The mine's minute tick keeps its own clock (`_mnMinuteAt`): a client message's state save writes `ticked` whenever a drill runs, so `ticked` cannot gate it."
tags:
  - caverns
  - boss
  - mining
---

A drider waits in each cavern's den, the last hall: a flat-floored pit that gets a rope down into it once a player reaches it. She sleeps until a client sends `den` (about once a second while the player is in the den), then roams, winds up, charges in a straight line to the den wall, and gets stuck there for 7 s. While she is stuck, using a pick on an intact part runs the hand-mining act at tier 5 and sends `bp` with its points. With the `bossTimingPress` setting, the act is one timed press at a closing ring (`beatAct.js`); a hit sends the same `bp` (7 points) and starts the ring again while she stays stuck. Leg plates slow her, crystals stop her spit, and the core opens last, and breaking it kills her.

Weapons glance off her. A charge hurts and knocks down; a spit lands where it was aimed. Mining calls spiderlings (`brood:n`), which the room's authority spawns. Her theme plays while she is awake and the player is near the den; her bar shows while they are in it.
