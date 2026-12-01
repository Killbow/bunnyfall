---
slug: peer-blow-plausibility-and-hit-funnel
title: "Peer Blow Plausibility and the Hit Funnel (R5.1)"
domain: combat
kind: subcard
parent: damage-and-hit-resolution-across-modes
files:
  - src/combat/abilities/rig.js
  - src/net/peerBlowLaw.js
  - src/net/wire.js
  - src/net/relayCfg.js
  - src/net/onlineFrames/roomWorld.js
  - src/characters/exteriorFoes.js
  - src/characters/bossTraits.js
  - src/scenes/dungeonContext.js
  - server/src/room/foes.js
  - server/src/room/frameShapes.js
  - server/src/message/frames/hello.js
  - server/src/worker/relayCfg.js
  - tools/combatAudit/netProbe.mjs
routes: []
tables: []
replacesBible: []
related:
  - damage-and-hit-resolution-across-modes
  - damage-packet-and-foe-door
  - identity-tokens-and-relay-seam
invariants:
  - "The relay forwards a `hit` body untouched and stamps beside it the striker's signed level (`cl`, the token's character level; `hl` in world rooms) and `pb: 1` while `/relay peerBlows enforce` (`PEER_BLOWS`, default measure); the owner reads them only through `hitViaOf`."
  - "Every peer blow on an owned foe meets `createPeerBlowJudge().judge` before the foe door: reach from the frame's `p` and the streamed pose, `HIT_HZ_MAX` actions a second (one `q` per swing or cast, several bodies), a frame top and a (striker, foe) purse from `spellTopAt(cl + HIT_LEVEL_SLACK)`, the strike spell level tied to the same level, and `traitShareOf` (NET-13)."
  - "Measure mode lands every blow exactly as before and only counts and logs; enforce refuses or clips."
  - "The relay meters hits per (striker, owner) pair with `hitPairGate`, then the owner's `HIT_ROOM_HZ_MAX` 160 (NET-08)."
traps:
  - "Every bound must pass an honest older client (no `q`, no stamps): `netProbe.mjs` 1c (e) replays the extreme tier, bursts and a 16-body cleave under enforce."
  - "Outgoing frames carry `q` = the cast id or `blowSeqNow()`, drawn above the cast ids so the two never meet. An ability use keeps one `q` for every beat and arrow (R6.4: rig.js `markers` draws `newBlowSeq()`, `holdAbilitySeq` -> `holdBlowSeq` before the host sends); `abilityBeats.mjs` replays every damaging ability under enforce: no beat refused or clipped."
dfu: []
tags:
  - combat
  - relay
  - hit
  - anti-cheat
  - r5
---

# Peer Blow Plausibility and the Hit Funnel (R5.1)

A shared foe lives on its owner's client, and a peer's blow on it is the striker's word. R5.1 (13 WP-30) closes NET-01
(10000 a frame from anywhere), NET-08 (a party's blows silently dropped at a 60 Hz funnel) and the part of NET-13 the
owner can judge (a shaft on blade-turning, a spell on the Magebreaker Sentinel). A swing's weapon and a spell's element
stay the striker's word.

The relay setting starts in measure mode: owners log `[peer blows] measure: ...` lines and the relay logs a strike
spell above the signed level. Switch to enforce once the logs show no honest refusals.
