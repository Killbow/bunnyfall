---
slug: "combat-abilities-budgets-shields-and-procs"
title: "Combat Abilities: Damage Budget, Shields, Fortifies, and Edge Ritual"
domain: "combat"
kind: "subcard"
parent: "combat-abilities-overview"
files:
  - "src/combat/abilities/abilityBudget.js"
  - "src/combat/abilities/damage.js"
  - "src/combat/abilities/previewHits.js"
  - "src/magic/effects.js"
  - "src/characters/playerEntity.js"
  - "src/characters/statMods.js"
routes: []
tables: []
related:
  - "combat-abilities-overview"
  - "gifted-shield-merge-and-cast-level-cap-overview"
invariants:
  - "abilityBudget.js is generated (tools/combatAudit/abilityBudget.mjs --write after abilityDps.mjs); never hand-edit it. abilityBudget.mjs --check must pass."
  - "A standing Edge Ritual adds +0.25 inside an ability blow's weight (previewDamage ritual) and x1.25 to a plain swing; crouching refunds a third of its cost per hit, never more than it cost (ABL-12)."
  - "An ability shield (a type 35 effect with combatPercent) merges into the one live shield: it refreshes the rounds and adds only what its pool exceeds abilityPool, the largest ability pool that shield has taken. A shield therefore absorbs at most one ability pool per duration (ABL-05)."
  - "damageShieldPool leaves a spent shield that carries abilityPool in place, empty, until its rounds run out; a recast neither refills nor lengthens it. A spell shield still refills it as before."
  - "Ability percent fortifies (fortifyAttribute with combatPercent) keep one entry per value, each with its own rounds, and liveStat applies only the largest live one per stat (ABL-06, STA-05)."
traps:
  - "Do not key combatPercent fortifies by stat alone: a weak buff recast would then renew a strong one forever."
tags:
  - "abilities"
  - "shield"
  - "balance"
---

# Combat Abilities: Damage Budget, Shields, Fortifies, and Edge Ritual

Fix plan R6.1 bounds abilities before they go online.

**Budget.** Each ability's beats are scaled so its damage per second while in use is a set multiple of a plain swing with the same weapon (ladder 1.3-1.5x, capstones 2.25x over their lock). Before R6.1 ladder abilities ran 0.95-3.4x and capstones 1.4-7.6x at the rank-100 hero.

**Shields.** A recast used to refill the pool (war axe: 6.3% of maximum health a second under fire). Now a recast refreshes a live shield, a larger pool adds only its excess over `abilityPool`, and a broken ability shield stays empty until it expires: 0.41% a second (`shieldSustain.mjs`).

**Fortifies.** Ability percent buffs no longer add; the strongest live one counts (Speed 144 -> 118).
