---
slug: engine-fall-boss-and-shards
title: "Engine Fall: Orrery Heart, Shard Patterns and Client Look"
domain: multiplayer
kind: subcard
parent: engine-fall-overview
files:
  - src/net/engineFall/engineBossLaw.js
  - src/net/engineFall/enginePatterns.js
  - src/systems/engineFall/engineBoss.js
  - src/systems/engineFall/engineShards.js
  - src/systems/engineFall/engineBossHits.js
  - tools/heartHitsChatTabs.test.mjs
  - src/systems/engineFall/engineHeartHost.js
  - src/systems/engineFall/engineRewards.js
  - src/combat/bossAllyHarm.js
  - src/combat/allyExtraTargets.js
  - tools/engineHeartAllies.test.mjs
  - src/audio/engineAudio.js
routes: []
tables: []
replacesBible: []
related:
  - engine-fall-overview
  - engine-fall-relay-and-receipts
invariants:
  - "Boss phases run `arrive` 3 s, `sky` 28 s, `crash` 10 s, then `ground`; only `crash` and `ground` are hurtable (`engineBossHurts`); it rises to a new sky at 2/3 and 1/3 health, once each."
  - "Backstabs: the Heart has no face (`ai.faceless`). Only during `crash` is every side its back (`allBack`, the host's `open`): a swing rolls a backstab and an ability's rear bonus applies from any side; in `ground` neither does (engineBossHits.js foeBody)."
  - "`stepEngineBoss` takes a `castsFor(sky, seed, nowMs)` hook; the law never imports `enginePatterns.js`."
  - "Patterns `ring`, `spiral`, `lanes`, `aimed`, `slam` fire `EF_WARN_MS` (900 ms) after their node lights; `skyCasts` is seeded, so every client sees the same shards."
  - "Health is solo health times the party factor of fighters in (`engineBossHp`)."
  - "A shard that lands (engineShardHurts) always plays the hit sound and the red flash, as a foe's blow does, even when a shield soaks it all; the pain voice only on a wound; none while damage is withheld (staff god, frozen)."
traps:
  - "Weapon abilities reach the Heart as plain swings do (combatFrame.js engineBossSwing), as at the gate's boss; only a duel keeps ability blows out."
  - "Each sky must leave a way out: `wayOut` in `tools/engineBoss.test.mjs` checks a runner at `EF_RUN_V` (7.6 m/s) always has a safe cell; re-run it after any pattern change."
  - "Shards hurt only the local enrolled, living player, once per shard (`castKey:index`); a hit costs `EF_SHARD_HIT` (8%) of max health. While that player is enrolled, the companions and summons its page runs inside the circle are judged the same way, each with its own judge, at 8% of their own maximum health (`src/combat/bossAllyHarm.js`)."
  - "The Heart is a relay body, not a foe in the pool. The player's blows go out as `hit`; the page's own companions and summons (team PlayerAlly, not puppets) pick and strike it through `engineHeartFoe` (`src/combat/allyExtraTargets.js`) only while that player's blows may land, and their blows go out as `ah` on the allies' purse, never as `hit`. Hostile foes never target it; only a shaft an ally aimed at it meets it (`allyOnly`). Ally spells do not reach it."
  - "Ground spots are a client choice (10 m out towards node `2k`); the relay's ground slam uses the same `node = spot * 2`."
dfu: []
tags:
  - engine-fall
  - boss
  - shards
---

# Engine Fall: Orrery Heart, Shard Patterns and Client Look

The Orrery Heart is drawn from the relay's `st` frame by `engineBossLook`; shards are drawn from `cast` frames by `shardsAt`. `engineRewards.js` claims receipts and shows the cinder balance; `engineAudio.js` loops the theme only during the boss while the player is within 120 m.
