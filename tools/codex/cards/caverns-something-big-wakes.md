---
slug: caverns-something-big-wakes
title: "Caverns: Something Big Wakes"
domain: economy
kind: subcard
parent: caverns-depth-tiers
files:
  - src/net/mine/mineBig.js
  - src/net/mine/mineBrain.js
  - src/systems/mine/mineBigStand.js
  - server-account/src/mineFind.js
  - tools/mineBig.test.mjs
related:
  - caverns-depth-tiers
  - caverns-mine-situations
invariants:
  - "Each wave a cavern calls counts towards `deep` by its section's tier (Deep 1, Abyss 2, Upper 0), in `noise`. At `MINE_BIG.wakeAt` (6) the relay sets `big` and sends `big:s:c:t`, once a reset. It stays in the state until killed or the mine turns over."
  - "The page that holds the room's foes stands it (`spawnFoeNear`; the others get null), with `MINE_BIG.hpK` health, never on the leash, re-aimed at its player every `huntMs`. Its kind is `mineBigType` (salt 61) by tier."
  - "The `big` word (world304, `MINE_BIG_RELAY_MIN`): `slain` once, from the page that saw it die; then `take`, one share an account, signed as the `beast` find. /v1/mine/find pays a beast share in any cavern reset."
  - "`mineBigWakes` in contentOff.js: off, nothing wakes."
tags:
  - caverns
  - mining
---

The deep tiers' danger: the noisier a group is down there, the sooner something big wakes and hunts it. In the Deep it is a Giant, Iron Atronach or Gargoyle; in the Abyss a Daedroth, Fire Daedra or Flesh Atronach. Its kill pays every account in the mine 6 ore at the Deep's or the Abyss's best table, 5 Survey Seals and 250 mining XP. Footsteps are heard only on the page that stood it.
