---
slug: combat-impact-hit-stop-and-hurt-edge
title: "Combat Impact: Hit-Stop, Blow Kicks, and the Hurt Edge"
domain: combat
kind: subcard
parent: damage-and-hit-resolution-across-modes
files:
  - src/combat/combatFeel.js
  - src/combat/hitStop.js
  - src/ui/hurtEdge.js
  - src/characters/enemyMotor.js
  - src/combat/playerWeapon.js
  - src/audio/betterAmbience.js
  - src/ui/hud.js
  - src/combat/meleeHitFx.js
routes: []
tables: []
replacesBible: []
related:
  - damage-and-hit-resolution-across-modes
  - weapon-technique-blow-shafts-and-feel
  - weather-arc-overview
invariants:
  - "combatFeelOn: the 'combat-impact' feature (pref combatImpact, initial true) and no ?combatfeel=off, in every interface theme. Off plays as Daggerfall Unity does."
  - "Only the local player's landed, effective blow on a non-player opens a hit-stop (attack resolution listener 'combat-feel'): hitStopFor = STOP_S + STOP_PER_SHARE * share of the target's max health, + STOP_CRIT_S on a critical or backstab, + STOP_KILL_S on a kill, capped at STOP_MAX_S (0.16 s); an arrow gets STOP_ARROW (half)."
  - "During a hit-stop foeFrameDt (every enemy pool and the tactics clock) and the player's weapon machine run at HIT_STOP_RATE (0.06). Nothing else is slowed: the player still moves and the network clock is untouched."
  - "Blow kicks use techniqueFx kickFx, scaled by the Technique camera motion setting; 0 turns them off but keeps hit-stop and the hurt edge."
  - "Better Ambience's damage and weapon shakes fade in over SHAKE_FADE_IN_S (0.03 s) instead of the mod's fadeInTime while combat impact is on."
traps:
  - "blowBearing works in Unity's frame: with the look along +z, +x is the screen's right. Do not flip it for WebGL; the host lenses mirror x already."
  - "hurtEdgeFrame hides both layers whenever a window is open or the cursor is free (drawHud passes cursorActive), and a zero dt holds the heartbeat."
dfu: []
tags:
  - combat
  - feel
  - camera
  - hud
---

# Combat Impact (FEEL1)

`src/combat/combatFeel.js` gives an ordinary blow weight.

- **Landing a blow:** `holdHitStop(hitStopFor(...))` (`combat/hitStop.js`, no imports so the motor can read it), and a nod of the camera and the hands (`HIT_PITCH`, alternating `HIT_ROLL`, `HIT_HANDS`), heavier for a big share or a critical.
- **Taking a blow:** the attacker's bearing (`blowBearing` from the player's feet and `lookDirection`) leans the view away and lights that screen edge (`hurtEdgeFlash`).
- **Low health:** below `LOW_SHARE` (0.3, `LOW_HEALTH_SHARE` in `ui/hudFlicker.js`, also where the health bar turns low and the slow flicker starts) the edges pulse and a synthesized heartbeat plays, from `BPM_LOW` 64 to `BPM_DEATH` 118 (`ui/hurtEdge.js`, DOM layers, `z-index` 6).
- **Flashes:** Screen flashes (`ui/screenFlashes.js`) scales the red flash, the flicker and the edge's flash; Reduced motion caps Full at Reduced (at most 1 reversal a second).
