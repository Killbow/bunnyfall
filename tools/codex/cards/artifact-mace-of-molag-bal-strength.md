---
slug: artifact-mace-of-molag-bal-strength
title: "Mace of Molag Bal: Magicka and Strength Drain"
domain: items
kind: subcard
parent: physical-items-overview
files:
  - src/items/artifactEffects.js
  - src/characters/statMods.js
routes: []
tables: []
replacesBible: []
related:
  - pcaao-armor-reduction-shields-and-wear
invariants:
  - "On a strike against a target with magicka, the Mace drains up to the blow's damage in magicka and raises the wielder's maximum by any overflow."
  - "Against a 0-magicka target it drains 1..6 Strength. The wielder gains only what the target really lost (the drain stops the stat at 1), and the total gain is at most `MACE_STRENGTH_MOST` (30)."
  - "Both gains end `MACE_MAX_INCREASE_ROUNDS` (12) game minutes after the last strike, or at once when the Mace is unequipped."
traps:
  - "The Strength gain raises the stat's maximum and value together, so `liveStat` alone never clamps it: the +30 bound in `strikes` is the only limit (fix plan S3a.2, owner decision D11a)."
dfu: []
tags:
  - artifact
  - molag-bal
  - strength
---

# Mace of Molag Bal: Magicka and Strength Drain

`SPECIAL_ARTIFACT_HANDLERS` in `src/items/artifactEffects.js` holds the Mace's `strikes`, `magicRound` and `unequipped`
hooks. Its state lives in one `maceState` active effect: `maxMagickaIncrease`, `statMods` and `statMaxMods`.
`drainStrength` writes a real `drainAttribute` entry on the target through `increaseDrainMagnitude` and returns the
amount actually drained. Before the cap, 200 strikes on one enemy took Strength 100 to 530, and with it natural
resistance and the damage term.
