---
slug: "combat-abilities-budgets-shields-and-procs"
title: "Combat Abilities: Damage Budget, Shields, Fortifies, and Procs"
domain: "combat"
kind: "subcard"
parent: "combat-abilities-overview"
files:
  - "src/combat/abilities/abilityBudget.js"
  - "src/combat/abilities/damage.js"
  - "src/combat/abilities/previewHits.js"
  - "src/combat/playerWeapon.js"
  - "src/combat/arrowFlight.js"
  - "src/magic/effects.js"
  - "src/characters/playerEntity.js"
  - "src/characters/statMods.js"
  - "src/combat/abilities/abilityShieldNote.js"
  - "src/ui/abilityCodex.js"
routes: []
tables: []
related:
  - "combat-abilities-overview"
  - "gifted-shield-merge-and-cast-level-cap-overview"
invariants:
  - "abilityBudget.js is generated (tools/combatAudit/abilityBudget.mjs --write after abilityDps.mjs); never hand-edit it. abilityBudget.mjs --check must pass."
  - "A standing Edge Ritual adds +0.25 inside an ability blow's weight (previewDamage ritual) and x1.25 to a plain swing; crouching refunds a third of its cost per hit, never more than it cost (ABL-12)."
  - "An ability shield (a type 35 effect with combatPercent) merges into the active ability shield (`abilityPool` set), separated from spell Shields (`abilityPool` unset): it refreshes the rounds and adds only what its pool exceeds `abilityPool`, the largest ability pool that shield has taken. Spell Shields take the guarded blow but at least half the unguarded blow (`spellShieldCost`, `damageSpellShieldPool`), while ability Shields absorb mitigated overflow after hit caps (`damageAbilityShieldPool`) (ABL-05)."
  - "`damageAbilityShieldPool` leaves a spent shield that carries `abilityPool` in place, empty, until its rounds run out; a recast neither refills nor lengthens it. `damageSpellShieldPool` ends spent spell Shields normally."
  - "rig.js release reads the ability shield before and after a shield cast (abilityShieldNote.js): when the cast added no points it shows no shield proc and says why (spent, with the seconds until it runs out, or already up). The Abilities page shows ability shields as a percent of maximum health and that a broken one waits out its time."
  - "Edge Ritual crouching refunds a third of the tuned spend per hit (0.67 shown fatigue at spend 2), capped at 2% of maximum fatigue; its description says a third of the cost, not 2%."
  - "Ability percent fortifies (fortifyAttribute with combatPercent) keep one entry per value, each with its own rounds, and liveStat applies only the largest live one per stat (ABL-06, STA-05)."
  - "On-strike procs fire once per ability use per enemy (ABL-19): a later hit (chain.procked) or arrow (technique.procked, one Set per use) on the same enemy passes blowWeight 0, so Strikes payloads skip and listeners see info.blow false."
  - "The archer's-axe opening adds: on an ability arrow it is a situational bonus in the opening pool (previewDamage situational), rolled x share on any other shaft (ABL-11). Ability arrows take the unaware opening in the core like plain ones (ABL-10, closed by S3a.8)."
  - "previewDamage takes the blow's opening pool (`opening`): every conditional bonus joins it and ability x opening passes the opening curve jointly (openingPool.abilityOpening, R6.3). `extra` (an active Edge Ritual) adds to the ability's own weight. maxHitChain.mjs: every opened hit <= x3 a neutral swing, or no more than the ability's own neutral hit when that is already past x3."
traps:
  - "A blow-counting strike listener must skip a blow whose info.blow is false, or it counts every hit of a multi-hit ability."
  - "Do not key combatPercent fortifies by stat alone: a weak buff recast would then renew a strong one forever."
tags:
  - "abilities"
  - "shield"
  - "balance"
---

# Combat Abilities: Damage Budget, Shields, Fortifies, and Procs

Fix plan R6.1 bounds abilities before they go online.

**Budget.** Each ability's hits are scaled so its damage per second while in use is a set multiple of a plain swing with the same weapon (ladder 1.3-1.5x, capstones 2.25x over their lock). Before R6.1 ladder abilities ran 0.95-3.4x and capstones 1.4-7.6x at the rank-100 hero. Since M19 the scale has a factor per hero rank, so a rank-25 hero sees 1.27-1.44x (was 1.22-1.73x) and a rank-75 one 1.29-1.51x (was up to 2.07x). Since M17 an ability's fatigue buys 0.55-0.99x of what a swing's buys (was 0.02-0.33x).

**Shields.** A recast used to refill the pool (war axe: 6.3% of maximum health a second under fire). Now a recast refreshes a live shield, a larger pool adds only its excess over `abilityPool`, and a broken ability shield stays empty until it expires: 0.41% a second (`shieldSustain.mjs`).

**Fortifies.** Ability percent buffs no longer add; the strongest live one counts (Speed 144 -> 118).

**Procs.** Hundred-Fist lands seven hits in under two seconds; its weapon's Cast When Strikes now fires once for the use, not seven times.

**Openings (R6.3).** Rear, unaware and the other conditional bonuses now share the opening pool's x3 curve with the ability: One Perfect Stroke from behind on an unaware enemy with a backstab was x21 a swing, it is now its neutral x9.7.
