---
slug: coop-throw
title: "Co-op Moves: Throw, Springboard, Cover"
domain: combat
kind: subcard
parent: shield-guard-and-parry
files:
  - src/combat/balance/coop.js
  - src/combat/coopThrow.js
  - src/net/coopThrowHost.js
  - src/combat/coopStance.js
  - src/combat/shieldCover.js
  - src/combat/shieldGuard.js
  - tools/coopMoves.test.mjs
  - src/audio/coopSounds.js
  - src/ui/hudCrosshair.js
  - src/ui/enhancedHud.js
  - src/ui/enhancedStyle.js
  - tools/coopSoundsHud.test.mjs
  - tools/coopSoundsProbe.mjs
  - src/net/onlineWorld.js
  - src/net/onlineSessionWorld.js
  - src/net/online.js
  - src/net/onlineFrames/peers.js
  - src/net/wire.js
  - src/ui/socialMenu.js
  - server/src/message/frames/coop.js
  - tools/coopThrow.test.mjs
  - tools/benchThrow.test.mjs
routes: []
tables: []
related:
  - shield-guard-and-parry
invariants:
  - "D-16: only party mates may throw each other (`isPartyMate` on both ends); a stranger gets no menu row and a forged request no answer. `coop` is in BLOCKED_KINDS."
  - "The thrown client decides: in reach (`reachM` + `slackM`), not thrown by that player in `coolS`, one pending at a time, no change of movement keys in `liftS`, and `predictThrow` finds floor under the whole arc, no drop past FALL_DAMAGE_THRESHOLD and no landing under `waterSurfaceY`."
  - "The launch is `motor.techniqueLaunch`; the motor measures a fall from where the flight began, so a level landing deals no fall damage."
  - "The `coop` frame (`throw` with a unit `d`, `thrown`, `nothrow`) needs relay world307 (COOP_RELAY_MIN); the client sends none before the welcome says so (`coopOk`)."
  - "The pose field `gd` (coopStance.js): bit 0 crouching, bit 1 guard up, bits 2-3 the shield; validPose refuses values outside 1-15, lerpPose and DISCRETE_POSE carry it to the drawn peer."
  - "Springboard: the motor's jumpBoost asks springBoost(), which multiplies the launch by SPRING.factor beside a crouching party mate (SPRING.reachM, levelM)."
  - "Cover: guard registrant `shield-cover` (melee and arrows, not spells or ring and slam shapes) when a party mate with the guard up stands between the attacker and me (COVER.reachM, angleDeg); the struck damage goes to the holder, who pays through guardCovered."
  - "Sounds are WebAudio voices (coopSounds.js COOP_SOUNDS: throw, spring, cover) through audio._out(), the master bus. HUD marks: setCrosshairCoop each online frame from marks(); they lapse after CROSSHAIR_COOP_MS unset."
traps:
  - "The motor writes `landedFallDistance` on the frame after touchdown; a check that stops on the touchdown frame reads 0."
  - "Lava and other damaging floors are not known to the player side; only void, drops and the water plane are refused."
dfu: []
tags:
  - combat
  - coop
  - online
---

# Co-op Moves: Throw, Springboard, Cover

Renaissance C1 and C4. "Throw forward" in the peer menu asks a party mate in reach to be thrown the way the thrower
faces. The thrown player's game waits 0.15 s (a movement key cancels), predicts its arc, refuses one into a void, a
hurting drop or water, then launches its own motor about 4.5 m forward and 1 m up. Both players hear a whoosh and get
a line. Springboard (C3): jumping next to a crouching party mate launches about three times as high. Cover (C2): a
party mate's raised shield between an enemy and me keeps its share of the blow, and the holder's guard pays.
Design: `docs/archive/renaissance/work/COOP-combat.md`.
