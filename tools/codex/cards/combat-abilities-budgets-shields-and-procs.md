---
slug: "combat-abilities-budgets-shields-and-procs"
title: "Combat Abilities: Shield and Fortify Stacking"
domain: "combat"
kind: "subcard"
parent: "combat-abilities-overview"
files:
  - "src/magic/effects.js"
  - "src/characters/playerEntity.js"
  - "src/characters/statMods.js"
routes: []
tables: []
related:
  - "combat-abilities-overview"
  - "gifted-shield-merge-and-cast-level-cap-overview"
invariants:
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

# Combat Abilities: Shield and Fortify Stacking

Fix plan R6.1 (Buffs and shields) bounds what an ability's self buffs give when they are recast on cooldown.

**Shields.** Ability shields last 50 to 100 seconds (`buffDuration.js`) on cooldowns of 6.5 to 39 seconds. Before R6.1 each recast refilled the pool, so a war axe kept up to 6.9% of maximum health a second of absorb under fire. Now a recast refreshes a live shield, a larger pool adds only its excess over `abilityPool`, and a broken ability shield stays empty until it expires. `tools/combatAudit/shieldSustain.mjs` casts every shield of a weapon through `applySpell` under heavy damage and checks the absorb against one pool per started duration: the war axe now absorbs 0.41% a second.

**Fortifies.** Speed, Strength and Endurance percent buffs from abilities and utilities no longer add (100 Speed with every buff was 144); the strongest live one counts (118 with Breakaway).
