---
slug: martial-passives-signatures-and-riders
title: "Martial Passives, Signature Techniques, and Riders (retired in R6.2b)"
domain: combat
kind: subcard
parent: martial-specializations-overview
files:
  - src/characters/martialPaths.js
  - src/combat/techniques.js
  - src/combat/weaponRig.js
  - src/saves/savedCooldowns.js
routes: []
tables: []
replacesBible:
  - "05-Combat/Martial-Specialisations.md"
related:
  - martial-specializations-overview
  - weapon-techniques-overview
  - weapon-technique-runner-and-refusals
  - arcane-path-passives-and-signature-riders
invariants:
  - "RETIRED (fix plan R6.2b, M15): no martial passive, rider, or signature runs. `martialPowers.js` and its registrations (weapon blow, strike, pace, damage, evasion, hurt, magic round, kill, entity fold, technique landed and used) are deleted."
  - "Weapon mastery past 100 registers on import of `weaponMastery.js`, which `weaponRig.js` now imports directly (it was previously imported through `martialPowers.js`)."
  - "An old save's `martialPowers` and `techniques` cooldown books name no registered book, so `giveSavedCooldowns` skips them and they are not saved again."
traps:
  - "The `martial` blow and guard registries in powerCeiling.js and modifiers.js have no feeder; their caps are left in place so the composite numbers do not move."
  - "The ability ids `Thousand Cuts` and others that share a signature's old name are abilities, unrelated to the retired forms."
dfu: []
tags:
  - martial-paths
  - retired
---

Each martial path had a passive (Flowing Steel, War Rhythm, Iron Discipline, Hunter's Instinct, Dancer's Step, Bloodlust, Cheap Shot, Opening Strike, Light Step, Stand Firm, Tireless, Frenzy, Purge, Grit, Windborne) and a signature technique with a rider, run by the technique runner on the Weapon Technique key. R6.2b retired all of them with the paths; the weapon abilities replace them. A former holder gets a free respec through the Psijic Seal of epoch 2 (`martial-specializations-overview`).
