---
slug: damage-and-hit-resolution-across-modes
title: "Damage and Hit Resolution Across Modes"
domain: combat
kind: overview
parent: null
files:
  - src/combat/formulas.js
  - src/combat/hostCombat.js
  - src/combat/blowEffects.js
  - src/combat/blowTaken.js
  - src/combat/duelCombat.js
  - src/characters/playerEntity.js
  - src/characters/exteriorFoes.js
  - src/combat/core/foeDoor.js
  - src/combat/core/playerDoor.js
  - src/characters/cityGuards.js
  - src/scenes/world.js
  - src/scenes/worldModes.js
  - src/scenes/dungeonContext.js
  - src/net/onlineWorld.js
  - src/net/hitPend.js
  - server/src/message/frames/hit.js
  - server/src/message/frames/duel.js
routes: []
tables: []
replacesBible: []
related:
  - combat-formulas-and-power-ceiling
  - pcaao-hit-damage-and-condition-bands
  - community-duels-ring-and-relay-receipts
  - projectile-and-spell-raycasts-across-modes
  - damage-packet-and-foe-door
  - peer-blow-plausibility-and-hit-funnel
invariants:
  - "`calculateAttackDamage` (`src/combat/formulas.js`) gates material immunity, rolls `calculateSuccessfulHit`, and scales outgoing hits through `blowTaken` (`src/combat/blowTaken.js`)."
  - "`hurtPlayer` (`src/characters/playerEntity.js`) runs evasion, `playerDamageMods`, the R4.1 guard floor, hit caps and `damageShieldPool` through `applyPlayerDamage` (`src/combat/core/playerDoor.js`) (`shieldSoakOf` via `registerShieldSoakMod`) before subtracting health."
  - "Both enemy pools and the city watch send every blow on an enemy through `applyFoeDamage` (`src/combat/core/foeDoor.js`, street, dungeon or guard mode); their `damageFoe` and `damageGuard` keep only the gates, the redirect to the owner, and the events after the health write."
  - "Online puppet blows divert to the owner over `hitFrame` (`server/src/message/frames/hit.js`) via `makeHitPend` (`src/net/hitPend.js`), while duels clip strikes in `duelFrame` (`server/src/message/frames/duel.js`)."
traps:
  - "Forward puppet hits only when `fromPlayer` is true and `peer` is false so environmental, poison, or enemy-on-enemy ticks never replay as duplicate player strikes on the owner."
  - "Pass `bypassShield: true` to `hurtPlayer` only for drowning or exhaustion; combat hits must drain `damageShieldPool` first."
  - "Keep `HIT_SPELL_SETTING_TOPS` equal to the tops of `SPINNER_RANGES` (`src/magic/spellMaker.js`); `netProbe.mjs` checks it."
  - "Normalize knockback vectors in `applyHit` and `landPeerBlow` before `damageFoe` so malformed peer frames cannot trigger unbounded collider substeps."
dfu: []
tags:
  - combat
  - damage
  - hit
  - shield
  - duel
  - relay
  - wilds
  - interiors
  - dungeons
---

# Damage and Hit Resolution Across Modes

Melee, ranged, and spell hits share core formulas and shield soak while routing damage through per-mode enemy pools and relay authority.

- **Shared formulas and soak:** `calculateAttackDamage` (`src/combat/formulas.js`) checks material gates, `calculateSuccessfulHit`, weapon wear, and `blowTaken` (`src/combat/blowTaken.js`). Enemy blows queue knockdowns, pushes, rattles, and bleed via `landBlowEffect` (`src/combat/hostCombat.js`) and `playerBlowFrame` (`drainBlowEffects` and `tickBleed` in `src/combat/blowEffects.js`). Player damage enters `hurtPlayer` (`src/characters/playerEntity.js`), running `playerDamageMods` and `damageShieldPool` (`shieldSoakOf` via `registerShieldSoakMod`).
- **Host resolution:** Wilds (`src/scenes/world.js`) and interiors (`src/scenes/worldModes.js`) call `resolvePlayerHit` on `cityGuards` or `interiorGuards` ahead of `exteriorFoes` or `interiorFoes` (`src/characters/exteriorFoes.js`). Dungeons (`src/scenes/dungeonContext.js`) run `resolvePlayerHit` across layout enemies, bosses, crystals, and arena rivals. Infighting uses `applyDamageToNonPlayer`, and poise checks use `windupDoor` (`src/combat/hostCombat.js`).
- **Online authority and duels:** Puppet hits divert from `damageFoe` (the single enemy damage entry point, `damage-packet-and-foe-door`) via `makeHitPend` (`src/net/hitPend.js`) and `hitFrame` (`server/src/message/frames/hit.js`) to the owner (`applyHit` in `exteriorFoes.js`, or `applyHit` and `applyOwnHit` into `landPeerBlow` in `dungeonContext.js`). Outdoor duels roll against `duelStandIn` in `resolveDuelStrike` (`src/combat/duelCombat.js`), sent by `duelMeleeHit`, `duelStrikeOut`, and `duelSpellOut` (`src/net/onlineWorld.js`) over `duelFrame` (`server/src/message/frames/duel.js`).

## Invariants

- All hosts route player health loss through `hurtPlayer` so `damageShieldPool`, death saves, and `spare` floors stay uniform.
- Puppet hits apply only on the owner, past its peer-blow check (`peer-blow-plausibility-and-hit-funnel`): blow plus strike spell within its frame budget, spells within spellmaker tops (`hitSpellOf`), never whole.

## Traps

- Omitting `onInflictPoison` in `calculateAttackDamage` clears the weapon dose without poisoning the target.
- Leaving `fromPlayer` true on relayed watchman hits in `exteriorFoes.applyHit` blames the host for another peer's murder.
