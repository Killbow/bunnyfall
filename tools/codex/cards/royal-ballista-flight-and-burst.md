---
slug: royal-ballista-flight-and-burst
title: "Royal Ballista Flight and Burst"
domain: combat
kind: subcard
parent: projectile-and-spell-raycasts-across-modes
files:
  - src/combat/ballista/ballistaFlight.js
  - src/characters/heavyGearIds.js
  - src/combat/arrowFlight.js
  - src/scenes/dungeonContext.js
  - src/combat/techniques.js
  - tools/combatAudit/ballistaBurst.mjs
routes: []
tables: []
replacesBible: []
related:
  - projectile-and-spell-raycasts-across-modes
  - weapon-technique-runner-and-refusals
  - damage-and-hit-resolution-across-modes
invariants:
  - "A bolt (template 564, `isBallistaItem`) flies at `BOLT_SPEED` 28 m/s and falls at `BOLT_GRAVITY` 14 m/s^2 (`boltMeta`, `bendBolt`); it bursts once when it dies (`m.burst`), within `MISSILE_LIFESPAN_S`."
  - "A plain bolt's burst skips the body it struck: both lanes stop a bolt on the first capsule it enters, so `ballistaBurst` skips any body whose capsule holds the burst point."
  - "Every burst blow needs a clear `collider.raycast` from the burst point to the body's centre; a wide ability burst (`burstRadius`) also stops at the ground and cover."
  - "A plain burst strikes at most `BURST_CAP` (3) bodies inside `BURST_RADIUS` 3.5 m, nearest first; an ability burst uses its own `burstCap` minus the bodies it already struck."
  - "A ballista in hand takes no weapon technique: `techniqueInHand` returns null for it, so neither a Volley/Pierce line nor an archery signature fires bursting shafts."
traps:
  - "A plain burst blow is priced at the full roll by `playerArrowHitFoe` (`splashShare` is read only for abilities); there is no falloff with distance yet."
  - "Peer bolts (`m.visual`) and non-player bolts show the flash and shake but strike nothing."
dfu: []
tags:
  - ballista
  - burst
  - projectile
  - heavy-gear
---

# Royal Ballista Flight and Burst

The Royal Ballista fires an arcing bolt that bursts where it lands.

- **Flight:** `boltMeta` gives a ballista shot an arc and a velocity; `bendBolt` pulls it down each frame in both lanes
  (`ArrowFlight.update` outdoors and in buildings, `updateMissiles` in dungeons).
- **Direct hit:** a bolt that enters a body's capsule strikes it as an arrow does (`playerArrowHitFoe` or the dungeon's
  arrow hit) and dies there.
- **Burst:** when the bolt dies (body, wall, ground or age), `ballistaBurst` shows the flash and shake, then strikes
  the other bodies within 3.5 m that `burstMayStrike` allows and the walls do not hide, nearest first, at most 3 for a
  plain bolt. The struck body takes the direct blow only (fix plan S3b.1, audit RNG-01).
- **Techniques:** a ballista has no technique, whatever line it carries (audit RNG-03; since R6.2 its line converts to no passive); abilities with a ballista use
  their own `burstCap` and `burstRadius`.

Probe: `node tools/combatAudit/ballistaBurst.mjs` asserts all of the above and exits 1 on a failure.
