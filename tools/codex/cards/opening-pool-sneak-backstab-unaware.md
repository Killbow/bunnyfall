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
  - src/combat/core/openingTags.js
  - src/ui/combatLog.js
  - src/items/lootPowers.js
  - src/items/sigilSetPowers.js
  - src/characters/firmamentPowers.js
routes: []
tables: []
replacesBible: []
related:
  - pcaao-hit-damage-and-condition-bands
  - combat-formulas-and-power-ceiling
invariants:
  - "A landed blow's opening factor is `openingComposite(backstab + lines) x stealth` (R3.1, D2; `src/combat/balance/offence.js`): the pool holds `+2` for a backstab and the unaware lines as fractions, and bends towards x3.0. The sneak attack is not in the pool: an unaware foe takes `OPENING.STEALTH` (x2) on the final number, after the curve, stacking with a backstab, a critical and an ability's weight (owner rule 2026-12-17). Both openers' lines are said."
  - "Both cores apply the pool once, at the classic backstab step (`openingBlow`), before the critical and the armor row (a critical on an opened blow adds its bonus into the pool through `criticalOpening`, R3.2); `calculateAttackDamage` creates it from `unaware` or fills the caller's `opening`."
  - "Unaware lines call `poolOpening(info, share)`; without `info.opening` (estimates) they multiply on their own as before."
traps:
  - "`resolveHit` and `arrowFlight` no longer double after the core: the sneak double is in the pool for melee and every shaft kind."
  - "An ability blow (R6.3, 13 A6 category 6) is one multiplier; its conditional bonuses join the pool, and `abilityOpening` passes pool + `mult - 1` through the curve, then the after-curve multipliers (sneak x2, Opportunist): never below `mult` x a pooled critical x the sneak, never above the old product. A capstone past x3 gains only the sneak's x2 (ABL-02)."
  - "The combat log's hit line for a player's blow names its sneak attack, backstab and critical: the swing notes them (`core/openingTags.js noteOpeningTags`), the foe door takes them into its note."
  - "A weapon technique's bonus (`mult - 1`) joins the pool when an opener landed (`techniqueOpening`), but the blow never drops below the technique's own value. Riders get `plainOfOpening(dmg)`; a repeat of the blow takes only what `openingRoom` says the curve still gives inside `withLanding` (the martial Cheap Shot and Blackjack were its first users, retired in R6.2b)."
  - "The floating damage number is updated (`retellHit`) to the final damage after technique and edge ritual."
  - "Player strike listeners get the pool as `info.opening`; `info.opening.factor` is the opener multiplier already in their `damage`, `info.opening.crit` the multiplier a pooled critical would have had on a plain blow (cleave divides out `factor / crit`)."
dfu:
  - Assets/Scripts/Game/Formulas/FormulaHelper.cs
tags:
  - backstab
  - sneak-attack
  - unaware
  - opening
---

# One Opening Pool: Backstab, Sneak Attack, and Unaware Lines

`src/combat/openingPool.js` (fix plan R1 S3a.8, interim until R3's opening cap) combines everything that rewards hitting an
enemy that faces away or has not noticed you into one additive pool. `OPENING` holds `BACKSTAB 2`, `SNEAK 1`, `STEALTH 2`, `MOST 3`.
The short blade's x1.5 (`+0.5`), Silent Death (`+1.0`), Nocturnal's set line, Cheap Shot (`+0.25`) and Firmament
`unawareDmg` pay into `info.opening.lines` instead of multiplying. `openingBlow` rolls the backstab as DFU does (only
above level 1), shows the backstab or sneak-attack line, and multiplies the plain hit once.
