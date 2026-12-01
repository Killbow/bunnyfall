---
slug: damage-packet-and-foe-door
title: "Foe Damage Door (R2 one damage path)"
domain: combat
kind: subcard
parent: damage-and-hit-resolution-across-modes
files:
  - src/combat/core/foeDoor.js
  - src/characters/exteriorFoes.js
  - src/scenes/dungeonContext.js
  - tools/combatAudit/foeDoorCases.mjs
  - docs/combat-audit/data/foe_door_cases.csv
routes: []
tables: []
replacesBible: []
related:
  - damage-and-hit-resolution-across-modes
  - combat-formulas-and-power-ceiling
  - power-ceiling-overview
invariants:
  - "`applyFoeDamage(foe, amount, opts, deps)` in `src/combat/core/foeDoor.js` holds the arithmetic between a striker and foe health: kill check, Sifrit immunity, `strikeTraits`, staff boss spell share and cap per cast, `bossTakeAt`, starfall circle, shield pool, fighters, party toughness, Cromwark ward and titanheart, Sifrit cap."
  - "Both `damageFoe` closures (street pool in `exteriorFoes.js`, dungeon pool in `dungeonContext.js`) are wrappers: gates before, `applyFoeDamage`, then bout, death, wind-up and knockback after."
  - "`deps.mode` picks the arms: `FOE_DOOR_EXTERIOR` or `FOE_DOOR_DUNGEON`. `deps.between` is the host step between the striker side and the health side (HUD marks, puppet divert, hostility); returning true stops the blow."
traps:
  - "The dungeon lends its deps through the hoisted `_foeDoorDeps()`, built on the first blow, so a blow during the build awaits never meets an unmade object."
  - "`tools/combatAudit/foeDoorCases.mjs --check` must stay identical: it builds the street pool in node and lifts the dungeon closures (any `_foeDoor` declaration included) from source."
dfu: []
tags:
  - combat
  - damage
  - foe-door
  - r2
---

# Foe Damage Door

Fix plan R2 (13 WP-20) moves the two foe damage doors into one module without changing a number.

- **One door, two modes:** `applyFoeDamage` keeps each host's order. The street mode applies the staff boss spell share and per-cast cap before the divert, the circle and Cromwark wards after it, and skips the Sifrit cap on a kill or SetHealth write. The dungeon mode applies the court spell share after the divert, no toughness on Sifrit, and her cap on every write.
- **Proof:** `foeDoorCases.mjs` runs source by target by fighters cases through both hosts and compares with `foe_door_cases.csv`, recorded before the move.
