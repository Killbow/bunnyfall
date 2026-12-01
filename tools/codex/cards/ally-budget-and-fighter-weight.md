---
slug: ally-budget-and-fighter-weight
title: "Allies on a Damage Budget and Half a Fighter (R4.5)"
domain: combat
kind: subcard
parent: damage-packet-and-foe-door
files:
  - src/combat/balance/foes.js
  - src/combat/core/foeDoor.js
  - src/party/partyScale.js
  - src/characters/enemyEntity.js
  - src/items/artifactEffects.js
  - tools/combatAudit/gapAllies.mjs
  - tools/combatAudit/foeDoorCases.mjs
routes: []
tables: []
replacesBible: []
related:
  - boss-budget-per-fighter
  - online-coop-cell-enemies-halo-and-hits
  - sworn-companion-gear-arts-and-stars
invariants:
  - "A blow by an ally striker (`isAllyStriker`: a companion, or a striker on the players' team) on a foe of the players meets `allyBudgetTake` first: a purse refilling 0.57 of `allyOwnerRef(metLevel)` a second, 3 s deep, 6 s of bank, the rest lost."
  - "`metLevel` (set by `makeEnemyEntity`) is the level an entity was built at; for an ally, its owner's encounter level, whatever the monster row's level."
  - "The door runs the target's `strikeTraits` on an ally's blow too, thorns back to the ally (GAP-03)."
  - "An ally that struck a foe counts `FOES.ALLY.weight` (0.5) of a fighter in that foe's toughness (`noteAllyFighter`, `foeAllyWeight`), shared or offline, and spends a boss purse at half weight (D17). `partyToughness` accepts a fractional count; the wire's fighter count `r.n` stays whole."
  - "Sanguine Rose and Skull of Corruption summon only with a free companion slot (GAP-07)."
traps:
  - "Ally spells reach the doors without a striker (`foeSinks`), so they meet neither the budget nor the traits."
dfu: []
tags:
  - allies
  - companions
  - necromancy
  - budget
  - r4
---

# Allies on a Damage Budget and Half a Fighter

Fix plan R4.5 (13 C10) stops a summoned Lich from out-damaging its caster several times over and prices companions into party toughness.

- **Budget:** `gapAllies.mjs` runs a minute of each ally's swings through the purse against the Barbarian: every kind sits at 0.3-0.6 of the reference owner at levels 1-45 except the Zombie, whose own blows stay under 0.3.
- **Owner reference:** `FOES.ALLY.ownerRef`, the plain-kit player of `enemyDatasets.mjs` by level.
