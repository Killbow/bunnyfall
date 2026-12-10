---
slug: boss-budget-per-fighter
title: "Bosses on a Per-Fighter Budget (R4.4)"
domain: combat
kind: subcard
parent: damage-packet-and-foe-door
files:
  - src/combat/balance/foes.js
  - src/combat/core/foeDoor.js
  - src/characters/eliteFoes.js
  - src/systems/sifrit/sifritLaw.js
  - src/systems/sifrit/sifritFight.js
  - src/systems/sifrit/sifritDirector.js
  - src/characters/castCap.js
  - tools/combatAudit/benchmarks.mjs
  - tools/combatAudit/bossDatasets.mjs
  - tools/combatAudit/xvMagicBosses.mjs
routes: []
tables: []
replacesBible: []
related:
  - damage-packet-and-foe-door
  - staff-events-packs-and-mini-boss
  - sifrit-forbidden-one-overview
  - sifrit-arena-rift-and-court
invariants:
  - "Both damage paths of the shared enemy damage function (street and wilds, and dungeon) apply damage to a budgeted boss (`entity.bossBudget`, owner copy only) through `bossBudgetTake(entity, who, damage, nowMs)`: each fighter has a damage allowance that refills `dps` per second and holds 3 s of it; damage past the allowance is banked (at most 165 s of budget) and is applied as the allowance refills."
  - "A party is as tough as `1 + 0.75 (n - 1)` fighters (D13), `n` the sum over fighters of the share of the budget each used in the last 10 s; the damage taken is scaled by `bossPartyFactor(bossBudget.n) / bossPartyFactor(n)`, `bossBudget.n` being the players her health was sized for (Sifrit) or 1 (staff boss)."
  - "Sifrit: health `sifritHpFor(n)` = 165 s of `bossDpsRef(30, lane)` x(1 + 0.75 (n - 1)); budget `bossDpsRef(30, lane)`. Staff boss: health x10 its kind, at most 165 s of `bossDpsRef(level)` (x healthX / 10), or an exact `hp`; budget the smaller of `bossDpsRef(level)` and health over 165."
  - "Spell shares, the 1%/fighters per-hit cap and the per-cast caps (S2.5) are retired; `castCap.js` keeps only `peerCastOf`."
traps:
  - "The door writes a budgeted boss through `budgetedWrite`, which sets `sifritFree` so the per-write guard (`guardSifritHealth`, 2% of her health) lets the banked damage through as the allowance refills; every other path still meets the guard."
  - "`bossBudgetTake` returns whole points and carries the fraction (`bossBudget.carry`)."
dfu: []
tags:
  - bosses
  - sifrit
  - staff-events
  - budget
  - r4
---

# Bosses on a Per-Fighter Budget

Fix plan R4.4 (13 C6) applies the relay's damage allowance (`gateBrain.js spendPurse`) to the client bosses.

- **Why a bank:** a spell caster bursts and then runs dry; banked damage lands at the budget pace, so a burst counts in full without skipping the fight.
- **Reference budget:** `FOES.BOSS.dpsRef` by level and lane, from the weakest endgame build in `benchmarks.mjs`, so every build except an offline pure caster (no magicka regeneration) kills a boss in 120-240 s, stronger builds at the 165 s floor.
- **Proof:** `benchmarks.mjs` boss table and the Review focus 4 matrix (parties of 1, 2, 4, 8, weak and strong, never slower than the fastest alone); `bossDatasets.mjs`; `xvMagicBosses.mjs` section 4; `netProbe.mjs` section 6.
