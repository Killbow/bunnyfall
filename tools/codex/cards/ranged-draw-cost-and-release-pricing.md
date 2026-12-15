---
slug: ranged-draw-cost-and-release-pricing
title: "Ranged Draw Cost and Release Pricing"
domain: combat
kind: subcard
parent: arrow-flight-and-conjured-arrows
files:
  - src/ui/enhancedHud.js
  - src/combat/bowDraw.js
  - src/combat/balance/ranged.js
  - src/combat/playerWeapon.js
  - src/combat/arrowFlight.js
  - src/mods/rrRealism.js
  - src/characters/crossbowIds.js
  - src/platform/settings.js
  - src/platform/onlineSync.js
  - src/ui/hudCrosshair.js
  - src/combat/weaponRig.js
  - tools/fullDrawCue.test.mjs
  - tools/benchFullDraw.test.mjs
related:
  - arrow-flight-and-conjured-arrows
  - royal-ballista-flight-and-burst
  - balance-arc-pvp-harm-ceiling-and-archery
invariants:
  - "The full-draw flash shows on both HUDs: the classic crosshair (hudCrosshair.js) and the enhanced reticle's `flash` class (enhancedHud.js reticleState)."
  - "A Short or Long Bow shot is priced by its draw whenever Roleplay & Realism advanced archery is on (forced online): `drawPriced` in `bowDraw.js`."
  - "The RR damage ramp ends at `RANGED.DRAW.fullDrawMs` (500 ms, 8 ticks); its accuracy bands are unchanged."
  - "A draw-priced bow keeps `RANGED.DRAW.recovery` (0.9) of the classic recovery; the crossbow recovers at x`CROSSBOW_COOLDOWN_MULT` (2.4) and pays no draw."
  - "A shaft is priced at release: `noteRelease` -> `takeRelease` stamps `drawMs` on the shaft, and `SHAFT_SWING` gives it no swing modifier."
  - "A draw-priced bow marks the full draw once per draw: `createFullDrawCue` over `heldDrawMs` (held StrikeUp or rested draw) in `weaponRig.frame` plays `SOUND.EquipBow` (volume 0.6, pitch 1.15) and `flashCrosshair` (180 ms brighter, one unit wider)."
traps:
  - "BowDrawback is on by default (`PORT_DEFAULTS`). Off, the bow rests drawn after its recovery and that rest is the draw (`restedDrawMs`, up to 1500 ms); a held button waits for the full draw, so neither mode skips the price."
  - "Technique and ability shafts take no release stamp and read the bow at impact (techniques retire in R6.2)."
  - "Duel, siege and wild arrows send no swing; a client before R5.4 still sends StrikeDown, which the referee accepts."
tags:
  - archery
  - bows
  - crossbow
  - balance
---

# Ranged Draw Cost and Release Pricing

Fix plan R5.4 (13 C8, owner decision D22): bows land at 0.85-1.0x a Longsword of their metal at Archery 100-140
(60 fps cadence), so range stays the edge of the archer and the draw is the price. `tools/combatAudit/rangedCore.mjs` prints the
band, and the crossbow (0.89-1.02x) and ballista direct (0.60-0.68x) against the bow.

Player shafts meet bodies along each step (`shaftMeetsBody`, `shaftStrikePoint`) in `ArrowFlight` and the dungeon lane, so
low frame rates no longer drop hits. Weak-point ability shots keep the height of the crosshair on the locked body
(`shotAimToward`). Online, the room sets the fire numbers of a thrown torch (`ONLINE_ROOM_MOD_KEYS['handheld-torches']`).
