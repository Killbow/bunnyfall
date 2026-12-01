---
slug: martial-specializations-overview
title: "Martial Specializations: Overview (retired in R6.2b)"
domain: combat
kind: overview
parent: null
files:
  - src/characters/martialPaths.js
  - src/saves/save.js
  - src/scenes/shared.js
  - src/systems/psijicSealsLaw.js
  - src/characters/characterRespec.js
  - src/characters/specReset.js
  - src/ui/growth/specGuide.js
  - src/ui/inputActions.js
routes: []
tables: []
replacesBible:
  - "05-Combat/Martial-Specialisations.md"
related:
  - martial-passives-signatures-and-riders
  - martial-weapon-scaling-past-100
  - martial-swing-pace-and-frame-floor
  - weapon-techniques-overview
  - psijic-seals-and-character-respec
  - growth-specialization-guide-and-reset
invariants:
  - "RETIRED (fix plan R6.2b, owner decision M15): no martial path runs for anyone, online or offline: no choice, passive, signature technique or Weapon Technique key. Weapon abilities replace them."
  - "`martialPaths.js` keeps only the 15 path ids (save data; `bladedancer` showed as Skirmisher, `windrunner` as Strider), their names, `retiredMartialOf` and `martialRetiredRows`."
  - "On load, `retiredMartialOf(snap)` reads `martialRetired`, `martialPath` or the career `martialMirror` (only when `martialPath` is absent) into `entity.martialRetired`; the entity gets no `martialPath`. A save writes `martialRetired` only while the notice is owed, never `martialPath` or the mirror, so a reload converts nothing."
  - "The refund: mastered weapon skills stay mastered; choosing a path was free and the 200000 reset gold was never recorded; every account and offline character gets one Psijic Seal (free respec) through `PSIJIC_SEAL_EPOCH` 2."
traps:
  - "The notice shows once through the skill-raise prompt chain in shared.js (`raisePlayerSkills`), after any mastery or arcane prompt, then clears `martialRetired`."
  - "The account service never judged martial paths, so old and new online saves are accepted unchanged; only the Seal epoch needs the account-service redeploy."
  - "The `martial` blow and guard registry tops stay in powerCeiling.js unfed, so `GUARD_LEAST` and the balance table do not move."
dfu: []
tags:
  - martial-paths
  - specializations
  - retired
  - save-migration
---

Martial specializations paired two mastered weapon skills into one of fifteen paths, each with a passive and a signature technique on the Weapon Technique key. Fix plan R6.2b (owner decision M15) retired them in favour of the weapon abilities.

## What remains

- **Old saves**: the path converts once on load (`save.js`) into a notice owed (`martialRetired`), shown once by `shared.js` with `martialRetiredRows`; online and offline load the same snapshot.
- **What came back**: the weapon skills stay mastered, so their abilities carry what the path gave; the Psijic Seal of epoch 2 pays for one respec at Master Celarus.
- **Gone**: `martialPowers.js` (passives, riders, Stand Firm cooldown book), the Growth tab's martial family and the character sheet's W row, the `sig:<path>` cooldown slots and the key (`HIDDEN_ACTIONS`, keybinds v4).
- **Checks**: `staProbes.mjs` `MARTIAL-retired-load`, `maxHitChain.mjs` (a path in a save moves no hit), `bazaarRespecProbe.mjs` (epoch 2).
