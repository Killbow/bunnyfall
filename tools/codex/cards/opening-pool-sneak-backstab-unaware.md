---
slug: opening-pool-sneak-backstab-unaware
title: "One Opening Pool: Backstab, Sneak Attack, and Unaware Lines"
domain: combat
kind: subcard
parent: pcaao-combat-overhaul-overview
files:
  - src/combat/openingPool.js
  - src/combat/formulas.js
  - src/combat/pcaao.js
  - src/combat/playerWeapon.js
  - src/combat/arrowFlight.js
  - src/combat/meleeRework.js
  - src/items/lootPowers.js
  - src/items/sigilSetPowers.js
  - src/characters/martialPowers.js
  - src/characters/firmamentPowers.js
routes: []
tables: []
replacesBible: []
related:
  - pcaao-hit-damage-and-condition-bands
  - combat-formulas-and-power-ceiling
  - martial-passives-signatures-and-riders
invariants:
  - "A landed blow's opening factor is `1 + min(3, lead + lines)`: lead is `+2` for a backstab, else `+1` for an unaware foe (never both); lines are the unaware bonuses as fractions. The ceiling is x4 over the plain landed hit."
  - "Both cores apply the pool once, at the classic backstab step (`openingBlow`), before the critical and the armour row; `calculateAttackDamage` creates it from `unaware` or fills the caller's `opening`."
  - "Unaware lines call `poolOpening(info, share)`; without `info.opening` (estimates) they multiply on their own as before."
traps:
  - "`resolveHit` and `arrowFlight` no longer double after the core: the sneak double is in the pool for melee and every shaft kind."
  - "A weapon technique's multiplier counts inside the x4 when an opener landed (`techniqueOpening`), but never drops below its own value. Riders get `plainOfOpening(dmg)`; Blackjack's second hit takes only `openingRoom(1)` inside `withLanding`."
  - "The hit number is retold (`retellHit`) with the final number after technique and edge ritual."
  - "Player strike listeners get the pool as `info.opening`; `info.opening.factor` is the opener multiplier already in their `damage` (cleave divides it out)."
dfu:
  - Assets/Scripts/Game/Formulas/FormulaHelper.cs
tags:
  - backstab
  - sneak-attack
  - unaware
  - opening
---

# One Opening Pool: Backstab, Sneak Attack, and Unaware Lines

`src/combat/openingPool.js` (fix plan R1 S3a.8, interim until R3's opening cap) folds everything that rewards hitting a
foe that faces away or has not noticed you into one additive pool. `OPENING` holds `BACKSTAB 2`, `SNEAK 1`, `MOST 3`.
The short blade's x1.5 (`+0.5`), Silent Death (`+1.0`), Nocturnal's set line, Cheap Shot (`+0.25`) and Firmament
`unawareDmg` pay into `info.opening.lines` instead of multiplying. `openingBlow` rolls the backstab as DFU does (only
above level 1), says the backstab or sneak-attack line, and multiplies the plain hit once.
