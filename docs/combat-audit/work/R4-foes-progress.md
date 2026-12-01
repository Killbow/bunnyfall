# R4 progress, enemies half (R4.3-R4.5: enemy curve, bosses on budgets, allies)

Worktree `.claude/worktrees/r4-foes`. Base: `combat/integration` `33f1ecbb6` (R0-R3). The player-defence half (R4.1-R4.2)
is a parallel lane; this lane edits none of its files. Numbers live in `src/combat/balance/foes.js` (`FOES`, re-exported
by `balanceConfig.js`). Probes run with `ARENA2_PATH` set.

## R4.3 enemy curve (branch `combat/r4-3-enemies`, base `combat/integration`)

Done:
- `foes.js` `foeCurve(rowLevel, encounterLevel, isClass)`: a monster met above its row level grows to the encounter
  level (`entity.level`, so skills, spells, swing timer), health x(1 + 0.18 per level grown), blows (`damageScale`)
  x(1 + 0.10 per level). Class enemies keep their level and health; their blows grow 0.10 a level past 14 (ENM-13).
  Applied in `makeEnemyEntity` (`enemyEntity.js`); `entity.curve` keeps the factors apart from place multipliers.
  The factors depend on the encounter level only through the grown level, so an exterior puppet built at its owner's
  `l` and a dungeon puppet built at the shared session level get the owner's factors.
- Early slots (replaces R1's interim S2.8, D21): `encounterTableDoor.js boundEarlySlots` runs on every table (classic
  and DEX/MUDEX) at the reader's encounter level: a monster past `level + 1` takes the nearest lower in-bound slot of
  the same table, else the classic table's monster at that slot or below (when the index already names it), else the
  table's weakest monster. `dungeonEnemies.js` now passes its level, so dungeon layouts read the bounded table too.
- Place bound (ENM-05): `wildZone.js applyWildFoe` stacks the ring through `placeStep`: place health bends x8 -> x10,
  place blows x5 -> x8. 13 C5 asked blows x4; that would put every ring on one step (rings are x5..x8 alone), so the
  blows bound keeps them ordered under the wild's own top (ring 4 alone x8 -> x6.5). Wild giants are outside the bound
  (a zone boss with its own x10 / x4).
- D20 revisited: hosts hand `EnemyAttack` the foe (`foe: entity`); the melee timer reads `min(foe level, 30)` (the
  grown level for a monster, the encounter level for a class enemy), not the level of the player whose client runs
  it. Multiplayer: the same foe swings the same for every runner.
- `dungeonContext.js applyEliteScaling` and `sdDungeon.js scaleSuperFoe` multiply `damageScale` instead of setting it
  (they used to erase the growth). Champion eligibility reads a monster's row level (`champions.js`), as the relay's
  `foeStatsRefusal` does, so a grown Rat is never a champion the relay would refuse.
- `foeBounds.js` (relay side; **the relay must be redeployed with this change**): `FOE_BOUND.hero` (the dormant hero
  threat) is replaced by `FOE_BOUND.curve`, the curve's most health growth per row (`foeCurveHealthMost`, from the
  row's lowest level in any profile: a fourth row entry where an Enemy Expansion edit lowers it, e.g. Spider 2,
  Dreugh 10); rows for DEX monsters 256-290; DEX classes 384-398 take the class bound. Bounds only widen (Review
  focus 3): every row grows by at least x2.6 at the cap, the old hero factor. Spec A's "Rat bound >= 175 HP at level
  45": verified, the street bound is 312 (honest DEX Rat at level 45: 223).
- Probes: `enemyDatasets.mjs` applies the foe's `damageScale` at the blow tail, times the swing by the foe's level,
  adds `nativeHere` (the door's tables at that level with the early-slot rule) and `--levels`; `enemyAnalysis.mjs`
  pools by `nativeHere` and reads the levels from the CSV; `netProbe.mjs` section 8 checks every DEX/MUDEX row and
  every honest plain monster at level 45 against the relay bound; `cromwarkCombat.test.mjs` reads ring 4's bounded
  blows; `benchmarks.mjs` representative foe HP follows the new pool medians (16 / 38 / 89 / 206 / 327).

Acceptance (`enemyDatasets.mjs` DEX tables + `enemyAnalysis.mjs`, native-pool median kill cost, % of player HP):

| encL | 1 | 3 | 5 | 8 | 10 | 13 | 15 | 18 | 20 | 25 | 30 | 35 | 40 | 45 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| before (R3) | 86.1 | | | | 25.1 | | | | 3.9 | | 1.5 | | 1.3 | |
| after | 23.8 | 17.6 | 16.6 | 20.5 | 23.9 | 24.5 | 19.3 | 18.1 | 15.6 | 20.9 | 11.5 | 13.3 | 16.7 | 18.8 |

All in 10-25% (--levels run at n 300; the committed n 600 five-level dataset: 22.5 / 24.9 / 15.8 / 11.5 / 16.5; level 10 sits at the top of
the band, set by class enemies of level 10-12, which the curve does not touch).
Classic tables only (`--vanilla`, DEX off): 31.0 / 22.6 / 14.2 / 11.7 / 16.8: level 1 misses (class enemies at
level 1 cost 40-60% of a 40-HP plain-kit player; the curve does not touch level-1 class foes).
Elite in wild ring 4 (Daedra Lord, L40): health x40 -> **x9.9**, blows x24 -> x7.6.
Representative-foe TTK (`benchmarks.mjs`, end tier, plain): 3.3-3.4 s -> 5-8 s (A1 band 4-8 s).
