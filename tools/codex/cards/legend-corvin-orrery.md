---
slug: legend-corvin-orrery
title: "Legend Chapter 3: Corvin's Orrery and the Sky Watch"
domain: account
kind: subcard
parent: legend-ranks-overview
files:
  - src/quests/files/LG03.js
  - src/systems/legend/orreryLaw.js
  - src/systems/legend/orreryHost.js
  - src/systems/legend/legendSkyWatch.js
  - src/systems/legend/legendWatchActions.js
  - src/world/orrery/orreryModel.js
  - src/ui/legend/orreryPlate.js
  - src/systems/engineFall/engineFallHost.js
  - tools/orrery.test.mjs
  - src/systems/legend/orreryShow.js
routes: []
tables: []
related:
  - legend-fight-staging
  - legend-james-chase
  - quest-system-overview
invariants:
  - "`legend watch sky` arms the sky watch: outdoors at night, a view held between 12 and 50 degrees up for 8 s in all notes `stars-read`; past 60 degrees for 1.5 s resets it."
  - "A local player's held Engine Fall notes `engine-held` (`engineFallHost.js`)."
  - "The orrery is the made level `0x7ffff900` (block index 900900, salt 14). Three hoops sweep the floor by wall clock; striking both joins of one within `JOIN_WINDOW_S` cracks it."
  - "A view raised past `LOOK_UP_RAD` builds a measure into marks that hurt; the sound low-pass is set back to 0 on every way out."
  - "The last crack notes `corvin-orrery`; Corvin looks up, and `leave()` follows after `DONE_HOLD_S`."
  - "No shard falls and the watch does not build until the opening card ends. The probe's `crack` part breaks the next ring through the same `crack()` a swing uses."
  - "The dimming veil stands on the world's z rung, under the HUD."
traps:
  - "Each client runs its own orrery: rings, shards and cracks are not shared, and only party credit shares the win."
  - "All numbers in `orreryLaw.js` and the sky watch are unplaytested balance."
dfu: []
tags:
  - legend
  - arena
  - main-quest
---

# Corvin's Orrery

`LG03` sends the player to the Mages Guild for Corvin's chart, then through the sky watch, an Engine Fall, and the
orrery (`legend arena orrery`). Shards are telegraphed only on the floor; the falling shard is drawn only when the
player looks up. What watches from above is never named or drawn.
