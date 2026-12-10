---
slug: melee-rework-weapon-families
title: "Melee Rework: Weapon Rows and Family Rules"
domain: combat
kind: subcard
parent: pcaao-combat-overhaul-overview
files:
  - src/combat/meleeRework.js
  - src/combat/formulas.js
  - src/combat/pcaao.js
routes: []
tables: []
replacesBible: []
related:
  - two-handed-cleave-once-per-swing
  - opening-pool-sneak-backstab-unaware
invariants:
  - "The melee rework multiplies a player's hit by `WEAPON_POWER[template][0]` after the strength and material terms, then `familyBlow` applies the family rules; non-players and the estimate path spend no state."
  - "The Saber's flow (+5% per hit on one target, at most +25%, expiring after 3 s) is stored per attacker in a WeakMap (R7, MEL-17): a run on one attacker never feeds or breaks the run of another."
  - "The flail's whip (1 in 7 hits doubles) draws from the attack's own `rolls`, which `calculateAttackDamage` and `pcaaoAttackDamage` pass in the attack info (`info.rolls`, MEL-17); a caller without it falls back to `Math.random`."
traps:
  - "The flow is timed on `performance.now()` (wall clock), not on the seeded rolls: harness samples drawn within milliseconds sit at the full +25%."
  - "Adding a draw to `familyBlow` moves every later roll of a seeded attack; check `golden.mjs --check`."
dfu: []
tags:
  - melee
  - weapon-families
---

# Melee Rework: Weapon Rows and Family Rules

`src/combat/meleeRework.js` holds every player weapon row (`WEAPON_POWER`), shield block share, and family rule.

- **Rows:** each row holds a multiplier per template, so a dagger and a claymore reach a similar damage per second.
- **Families:** straight blades keep a third of the roll as a floor; hewers gain +15% against unarmored enemies;
  draw-cuts gain x1.5 against an enemy at full health; the Saber's flow builds on one target; short blades pay their
  unaware bonus into the opening pool; axes gain +25% under half health; the flail's whip doubles one hit in seven;
  maces and heavy weapons pierce armor.
- **Seeded and per attacker (R7, MEL-17):** the whip rolls with the attack, the flow belongs to its attacker.
