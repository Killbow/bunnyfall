---
slug: peer-blow-plausibility-and-hit-funnel
title: "Peer Blow Plausibility and the Hit Funnel (R5.1, F3)"
domain: combat
kind: subcard
parent: damage-and-hit-resolution-across-modes
files:
  - src/combat/abilities/rig.js
  - src/net/peerBlowLaw.js
  - src/net/blowAnswer.js
  - src/net/wire.js
  - src/net/relayCfg.js
  - src/net/onlineFrames/roomWorld.js
  - src/characters/exteriorFoes.js
  - src/characters/bossTraits.js
  - src/scenes/dungeonContext.js
  - server/src/room/foes.js
  - server/src/room/frameShapes.js
  - server/src/message/frames/hello.js
  - server/src/message/pose.js
  - server/src/room/lifecycle.js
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
  - "Every peer blow on an owned enemy goes through `createPeerBlowJudge().judge` before `foeDoor`. The judge checks reach from the frame's `p` and the streamed pose; at most `HIT_HZ_MAX` actions a second (one `q` per swing or cast, several targets); a per-frame damage cap and a per-(striker, enemy) damage allowance, both derived from `spellTopAt(cl + HIT_LEVEL_SLACK)`; the strike spell level tied to the same level; and `traitShareOf` (NET-13)."
  - "F3 (M9): beside `cl` the relay stamps a swing's `hw` (the weapon templates in the hands shown in the striker's look; -1 means a fist or beast claws; `hitHandsOf`) and a spell's `ce` (a mask of the elements its poses' `ce` said within `HIT_CAST_WINDOW_MS`, plus the mask the first frame of that cast id had; `hitCastMask`). `traitShareOf(entity, kind, via)` takes the most favorable share; a companion's blow (`al`) and an unstamped frame use the kind's share."
  - "The trait share bounds the blow alone: the damage allowance counts a blow at blow / share and a strike spell's damage at its full value (the spell meets its own element when it is applied)."
  - "Measure mode lands every blow exactly as before and only counts and logs; enforce refuses or clips."
  - "The relay meters hits per (striker, owner) pair with `hitPairGate`, then the owner's `HIT_ROOM_HZ_MAX` 160 (NET-08)."
  - "The enemy's owner replies on the hit frame with `an` (omitting `dmg` so older clients ignore it); `blowAnswerOf` rejects non-finite or `> 1e6` values, outdoor answers require the owner within `SLAIN_WINDOW_MS` of `_struckAt`, and `landBlowAnswer` only displays combat text and damage numbers without changing health, loot, or XP."
traps:
  - "Every bound must pass an honest older client (no `q`, no stamps): `netProbe.mjs` 1c (e) replays the extreme tier, bursts and a 16-body cleave under enforce."
  - "Outgoing frames carry `q` = the cast id or `blowSeqNow()`, drawn above the cast ids so the two never meet. An ability use uses one `q` for every beat and arrow (R6.4: rig.js `markers` draws `newBlowSeq()`, `holdAbilitySeq` -> `holdBlowSeq` before the host sends); `abilityBeats.mjs` replays every damaging ability under enforce: no beat refused or clipped."
  - "The stamps come from what the room holds (look, poses), never the frame: a room that has just woken has no cast record until the striker's next pose, and loads the striker's look on the first swing; swings and spells go unstamped until then."
dfu: []
tags:
  - combat
  - relay
  - hit
  - anti-cheat
  - r5
---

# Peer Blow Plausibility and the Hit Funnel (R5.1, F3)

A shared enemy lives on its owner's client, and a peer's blow on it is whatever the striker reports. R5.1 (13 WP-30) closes NET-01
(10000 damage in one frame from any distance), NET-08 (a party's blows silently dropped at a 60 Hz funnel) and the part of NET-13 the
owner can judge (a shaft on blade-turning, a spell on the Magebreaker Sentinel). F3 closes the rest: the relay stamps the
weapons it saw in the striker's hands and the elements it saw it cast, so a sword skipping blade-turning or a fire spell
skipping flameproof lands at most the frame top times the trait's share (`netProbe.mjs` 1e).

The relay setting starts in measure mode: owners log `[peer blows] measure: ...` lines and the relay logs a strike
spell above the signed level. Switch to enforce once the logs show no honest refusals.
