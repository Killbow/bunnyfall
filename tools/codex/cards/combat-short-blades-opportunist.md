---
slug: "combat-short-blades-opportunist"
title: "Combat: Short Blade Opportunist (Vanish, Seals, Afterimages)"
domain: "combat"
kind: "subcard"
parent: "combat-abilities-overview"
files:
  - "src/combat/shortBlades/shortBlades.js"
  - "src/combat/shortBlades/seals.js"
  - "src/combat/shortBlades/vanish.js"
  - "src/combat/foeAwareness.js"
  - "src/combat/playerWeapon.js"
  - "src/combat/abilities/rig.js"
  - "src/combat/abilities/afterimages.js"
  - "src/combat/abilities/previewHits.js"
  - "src/characters/enemyMotor.js"
  - "src/render/spellImpactFx.js"
  - "src/ui/hudOpportunist.js"
routes: []
tables: []
related:
  - "combat-abilities-afterimages"
  - "combat-abilities-budgets-shields-and-procs"
invariants:
  - "playerWeapon.js resolveHit calls shortBladeStruck once per landed blow; it builds seals (plain blows only) and vanishes the player when a short blade backstab's damage reaches the foe's health."
  - "vanishedFrom(ai) makes enemyMotor._senses drop the local player (as playerUnseen) and foeUnawareOf return true before any other check except watchful foes. Sifrit's director aims the mechanics it starts at where she lost the player while she has (sifritDirector.js `lostAt`)."
  - "rig.js release reads seals before starting a short blade melee ability, multiplies cast.powerMultiplier by sealPower, spends them only if the strike started, and fires sealFinish on the last beat's first damaging blow (blow.noteDamage gets the damage)."
  - "Seals, afterimages and openings clear when the ability load changes (rig.js stateFor)."
  - "A crouching Edge Ritual makes its short blade strikes count as unaware (edgeRitualUnseen)."
  - "The HUD counters (hudOpportunist.js, built into enhancedHud.js's reticle) read sealsHeld and afterimagesLeft every frame and hide when both are 0; seals say nothing on the message line."
traps:
  - "vanish.js and afterimages.js have no imports: enemyMotor.js, playerEntity.js and glance.js import them."
  - "Seal finish damage goes through the player door's hurtFoe, outside the opening pool and the hit cap."
tags:
  - "abilities"
  - "short-blade"
  - "stealth"
  - "balance"
---

# Combat: Short Blade Opportunist

The short blade rework the owner asked for on 2026-12-11 ("make short blades truly unique"). Short blades had the
lowest sustained damage, no cleave and shields that broke for a minute. They now trade raw damage for tempo and
disappearing:

- Opportunist: +25% after the opening curve on a backstab, a sneak attack or an unaware hit (openingPool.js openingAfter).
- Vanish: a killing backstab (8 m, 2 s) and Veil Cut (6 m, 2 s) make the foes around lose the player.
- Seals: alternating hands build up to 3; the next short blade ability spends them for +15% each and a finish by
  weapon: dagger smoke, tanto fire, shortsword lightning, wakizashi caltrops.
- Afterimages from guards and from Veil Cut, Kidney Step and Vaulting Riposte.

Every number is a placeholder for the owner's review (SEALS, VANISH, STRIKE_IMAGES, VEIL_CUT_VANISH).
