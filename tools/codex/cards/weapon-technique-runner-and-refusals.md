---
slug: weapon-technique-runner-and-refusals
title: "Aim and Flight Geometry (the technique runner, retired in R6.2b)"
domain: combat
kind: subcard
parent: weapon-techniques-overview
files:
  - src/combat/techniques.js
  - src/combat/abilities/rig.js
  - src/combat/abilities/autoaim.js
  - src/combat/abilities/capstones.js
  - src/player/motor.js
  - src/player/groundRay.js
  - src/combat/weaponRig.js
  - src/net/arenaLaw.js
  - src/characters/madeLevel.js
routes: []
tables: []
replacesBible:
  - "05-Combat/Weapon-Techniques.md"
related:
  - weapon-techniques-overview
  - martial-specializations-overview
  - four-hosts-and-modal-frame
  - royal-ballista-flight-and-burst
invariants:
  - "RETIRED (R6.2 for the item techniques, R6.2b / M15 for the martial signatures): no runner steps the Weapon Technique key; `stepTechnique`, `techniqueInHand`, the `sig:<path>` cooldown slots, the ground marks, the HUD chip and the weaving with the ability rig are gone."
  - "`techniques.js` now holds the aim and flight geometry of the ability rig: `aimFor`, `groundAim`, `floorUnder`, `foeUnderLook`, `launchTo`, `flightApex`, `volleyPoints`, `techniqueFlightRefusal`, `DASH_APEX`, `TECH_DROP_MAX` 4 m, `TECH_RISE_MAX` 2.5 m and the refusal texts."
  - "`TECHNIQUE_MAX_SPEED` is `12` m/s (under arena `ARENA_SPEED_MAX` 12.5)."
traps:
  - "`flightApex` lowers the arc under ceilings or refuses with `NO_ROOM_TEXT`; the made-level rule `techFlight: 'refused'` blocks flights on Spire traversal ground."
  - "The ability rig still reads `tc.legacyBusy`, which nothing sets any more (always false)."
dfu: []
tags:
  - techniques
  - abilities
  - motor
  - retired
---

The ability rig (`src/combat/abilities/rig.js`, `autoaim.js`, `capstones.js`) aims and flies through `src/combat/techniques.js`: `rayHit` checks leap and dash targets, a behind-the-foe dash tries behind, then each flank, then the front; `launchTo` hands flight to `techniqueLaunch` in `src/player/motor.js`. The Weapon Technique key that once ran item techniques and martial signatures is retired; the context `weaponRig.js` builds each frame now serves the ability rig.
