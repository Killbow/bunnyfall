---
slug: weapon-technique-runner-and-refusals
title: "Technique Runner, Refusals, and Flight (martial signatures only)"
domain: combat
kind: subcard
parent: weapon-techniques-overview
files:
  - src/combat/techniques.js
  - src/characters/heavyGearIds.js
  - src/player/motor.js
  - src/player/groundRay.js
  - src/combat/weaponRig.js
  - src/combat/hostCombat.js
  - src/characters/statMods.js
  - src/net/arenaLaw.js
  - src/characters/madeLevel.js
  - src/scenes/world.js
  - src/scenes/exterior.js
  - src/scenes/worldModes.js
  - src/scenes/dungeonContext.js
routes: []
tables: []
replacesBible:
  - "05-Combat/Weapon-Techniques.md"
related:
  - weapon-techniques-overview
  - martial-passives-signatures-and-riders
  - four-hosts-and-modal-frame
  - integrity-pvp-duel-and-wild-referees
  - royal-ballista-flight-and-burst
invariants:
  - "Since R6.2 (D14a) `techniqueInHand` answers only a martial signature for the lead hand's family (bare hands: `handToHand`); an item's technique line never answers the key."
  - "Refusal order: beast claws (`BEAST_TEXT`), no signature (`NO_TECHNIQUE_TEXT`), duel (`DUEL_TEXT`), sheathed, busy, cooldown, then fatigue."
  - "Fatigue refuses when `entity.fatigue <= techniqueFatigue(tech) + SWING_FATIGUE_COST` (`8`); `techniqueFatigue` is sheet points times `FATIGUE_MULTIPLIER` (`64`)."
  - "`TECHNIQUE_MAX_SPEED` is `12` m/s (under arena `ARENA_SPEED_MAX` 12.5); landings within `TECH_DROP_MAX` 4 m below and `TECH_RISE_MAX` 2.5 m above the feet."
  - "A Royal Ballista in hand has no technique (`techniqueInHand` returns null)."
  - "Cooldown slots are one `sig:<path>` per martial path; their seconds ride the save (`techniques` book of `savedCooldowns.js`), capped at the path's longest cooldown. A retired technique's slot in an old save names no slot and is passed over."
  - "A rain use tallies Archery once per use, not per shaft (RNG-13)."
traps:
  - "`ctx.blocked` (an open window) clears the aim and returns before cooldowns tick."
  - "`flightApex` lowers the arc under ceilings or refuses with `NO_ROOM_TEXT`; the made-level rule `techFlight: 'refused'` blocks flights on Spire traversal ground."
  - "`weaponRig.js` still weaves this runner with the ability rig (each blocks the other only while busy), now for signatures."
dfu: []
tags:
  - techniques
  - martial-paths
  - motor
  - refusals
---

`stepTechnique` in `src/combat/techniques.js` runs the `WeaponTechnique` key each frame for whichever host's weapon rig owns it. Since R6.2 the key fires only a martial path's signature technique; the retired item techniques are passives (`techniqueLegacy.js`).

Aim and flight are unchanged: `rayHit` checks leap and dash targets, Shadowstep-type forms try behind the foe, then each flank, then the front; `launchTo` hands flight to `techniqueLaunch` in `src/player/motor.js`; `offsetTechniques` moves stored points on an origin recenter. The ability rig reuses `aimFor`, `launchTo`, `flightApex`, `groundAim` and `volleyPoints`.
