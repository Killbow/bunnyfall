---
slug: "spell-shield-gate"
title: "The Spell Shield Gate"
domain: "magic"
kind: "subcard"
parent: "gifted-shield-merge-and-cast-level-cap-overview"
files:
  - "src/combat/shieldGate.js"
  - "src/characters/playerEntity.js"
  - "src/combat/core/playerDoor.js"
  - "src/ui/enhancedHud.js"
  - "src/ui/hudStatus.js"
  - "src/ui/statusTips.js"
  - "src/scenes/world.js"
routes: []
tables: []
related:
  - "hud-vital-rates-and-shield-bar"
  - "combat-abilities-budgets-shields-and-procs"
  - "damage-and-hit-resolution-across-modes"
invariants:
  - "In `drainShieldList`, a broken spell shield (`abilityPool == null`) with overflow left and no other live spell shield calls `shieldGateTakes`; when the gate is ready it voids up to `SHIELD_GATE_VOID_MOST` (2) times that Shield's starting points (`shieldGateLeft`), and only the rest passes on."
  - "Overflow still spills between spell shields first; ability shields never gate, and a break with no overflow does not start the rest."
  - "The rest is `SHIELD_GATE_ROUNDS` (2) magic rounds per entity on the game clock in minutes (`setShieldGateClock(ownMinutes)` in world.js); while it runs, a break passes the rest on as before."
  - "Players and enemies share the rule: `damageShieldPool` (enemies) and the player door's `spellShield` step both drain through `drainShieldList`."
traps:
  - "The rest lives in WeakMaps, not on the entity or in saves; a reload frees it, and a clock found more than two rounds behind the rest also frees it."
  - "Tests that check the old spill past a last spell shield must start the rest first (`shieldGateTakes(entity, 1)`)."
tags:
  - "shield"
  - "magic"
  - "combat"
---

# The Spell Shield Gate

Spell Shields take at least half of every blow, however much armor and guard would stop, so they are weaker against
armored characters than ability shields. In return, the last Spell Shield to break voids the overflow, up to twice that
Shield's starting points, so a tiny Shield cannot end a large blow.

- **Rule (`src/combat/shieldGate.js`):** ready, a gated break starts a two-round rest. During the rest a broken Spell
  Shield passes its overflow to the next Spell Shield, the ability shields after armor, then health, as before.
- **HUD:** while a spell stack is shown and the gate is ready (`shieldGateOutlined`), the health row gets `shield-gate`,
  and the health track gets a 2px violet outline (`--sh-lite`); Grimoire turns its own 1px ring violet instead.
  `shieldGateChips` adds a `Shield Gate` status chip in the broken Shield's icon, marked recovering, with seconds left.
  Its tooltip explains the rule.
- **Not covered:** the directional shields of elite gate adds (`egShieldSoak`) are a separate system.
