---
slug: online-health-layers-class-scale
title: "Online Health Layers: Renown, Firmament and the Even Floor by Class (F1)"
domain: combat
kind: subcard
parent: combat-formulas-and-power-ceiling
files:
  - src/characters/renownLayer.js
  - src/characters/firmamentPowers.js
  - src/characters/levelEven.js
  - src/net/renown.js
  - tools/combatAudit/characterScaling.mjs
  - tools/combatAudit/staProbes.mjs
routes: []
tables: []
replacesBible: []
related:
  - firmament-budget-caps-and-powers
  - realm-saves-and-mod-save-hooks
  - defence-guard-floor-and-glance
invariants:
  - "Online only: `setRenownLayer(entity, level)` stores `renownHp` = Renown health + the Firmament health extra + the even-health floor; offline (`level` null) all three are 0 and `offlineVitals` strips them from saves."
  - "F1 (owner decision M5, STA-12): `classHpScale(entity)` = `career.hitPointsPerLevel / 13`, clamped to 0.5..1.5 (a custom class by its own 4..30 pick; no career reads 1). `classScaledHp` floors `hp x scale`."
  - "Renown health is `classScaledHp(renownBonus(level).hp)` (+3 per Renown level above 1 for a class of 13). Renown magicka is not scaled."
  - "The Firmament health extra is `onlineFirmHp(entity, flat, pct, 75)` = `min(scaled 75, scaled flat + hpPct of the floored base)`: the flat line and the shared +75 cap scale with the class, the percentage line already follows the class's own health."
  - "The even-health floor (`levelEven.js` `evenHpFloor`) already reads the class's health per level and is not scaled again."
traps:
  - "A new flat online health layer that is not passed through `classScaledHp` compresses the warrior:mage health ratio again (STA-12)."
  - "The class scale is applied when the layer is set, not in `STAT_DEFS`: the `hp` text labels (`firmamentLaw.js`) say `+N maximum Health, more for hardy classes and less for frail ones` and show the unscaled N. Renown health shows no number in the UI."
dfu: []
tags:
  - combat
  - health
  - renown
  - firmament
---

# Online Health Layers by Class

This is fix plan F1 (owner decision M5, STA-12). Online play adds three health layers on top of the character's own: Renown, the Firmament's health lines, and the even-health floor. The first two were flat, so a mage gained as much as a warrior and the online warrior:mage health ratio fell to 1.74x (2.57x offline at level 50). With the class scale it is 2.25x (warrior 1,257, mage 559 at level 50, Renown 50, full Firmament).

- **Scale:** `classHpScale` in `renownLayer.js`: Warrior (20 per level) scales 1.5x, Mage (6 per level) scales 0.5x, and a class with 13 per level is unchanged.
- **Proof:** `characterScaling.mjs` reports the columns `hpClassScale`, `renownHp_R`, and `hpOnlineMaxFirm` (using the production `renownBonus`, `classScaledHp`, and `onlineFirmHp`), and `staProbes.mjs` includes the probe `STA-online-hp-class`.
