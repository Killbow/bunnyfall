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

## R4.4 bosses on budgets (branch `combat/r4-4-bosses`, base `combat/r4-3-enemies`)

Done:
- `foes.js` `bossBudgetTake(entity, who, damage, nowMs, weight)`: the relay purse (`gateBrain.js spendPurse`) ported to
  client bosses. Each fighter's purse refills `dps` a second and holds 3 s of it; damage past it is banked (at most
  165 s of budget) and lands at the budget's pace as time passes, so a burst counts in full but never faster than the
  budget (a pure caster's opening burst is not wasted). Whole points, the fraction carried.
- Party (D13): toughness `1 + 0.75 (n - 1)`, where `n` sums each fighter's share of the budget it used over the last
  10 s (a fresh fighter counts whole), scaled against the players the boss's health was sized for
  (`bossBudget.n`). Reading of D13: with every fighter at the budget it is exactly `H1 x (1 + 0.75 (n - 1))`; a weaker
  fighter counts for less, which is what keeps a mixed party never slower than its strongest member alone (Review
  focus 4; a plain `x n` health would make a party with a weak member slower).
- `dpsRef` (`FOES.BOSS.dpsRef`, by level and lane): the weakest endgame build's sustained damage in `benchmarks.mjs`
  scaled so it finishes near 220-240 s: offline L30 37 (Tank / Weapon master 27 dps), online L30 38 and L45 40 (pure
  custom-spell mages, magicka-bound). `ttkS` 165 (a party of 8 at the budget: 123-129 s, inside the band).
- Sifrit: health `sifritHpFor(n)` = 165 s x `bossDpsRef(30, lane)` x(1 + 0.75 (n - 1)) (6,105 offline / 6,270 online
  solo, was 4,300 x n); budget `bossDpsRef(30, lane)`; the director keeps `bossBudget.n` with her court.
- Staff bosses: health x10 its kind as before but at most 165 s of `bossDpsRef(level)` x bh / 10 (exact `hp` kept);
  budget `min(bossDpsRef(level), health / 165)` (`staffBossBudget`): never under 165 s alone at the budget, whatever
  the staff made it. Health only falls, so peers' `staffBossBound` accepts it.
- Both doors (`foeDoor.js`): the budget replaces the spell shares (Sifrit x0.5, staff x0.1, now records at 1), the
  1%/fighters per-hit cap (`staffBossHit`, kept as a record for probes) and R1's per-cast caps (S2.5; `castCap.js`
  keeps only `peerCastOf`). The door's own write passes Sifrit's per-write guard (`budgetedWrite` sets `sifritFree`);
  the guard (2% of her health) still holds every write past the doors (NET-04).
- Probes: `benchmarks.mjs` boss columns run the production purse on the tier's lane (staff boss = Daedra Lord grown to
  the tier's level, promoted as the game does; Sifrit at her reference level), a boss acceptance table, and the Review
  focus 4 matrix; `bossDatasets.mjs` (court and open world on the purse, both lanes; staff bosses at L30 online);
  `xvMagicBosses.mjs` section 4/4b; `netProbe.mjs` section 6 (a peer at 20 Hz of 1e9 claims stays within depth + 60 s
  of budget); `foeDoorCases.mjs` re-recorded (staff boss and Sifrit rows now show the purse); `xvItemsNet.mjs` 1.1d.
- Relay: no change in R4.4 (client bosses only).

Acceptance (`benchmarks.mjs --n 100`, median seconds; before = R3 `combat/integration`):

| tier | build | staff boss before -> after | Sifrit before -> after |
|---|---|---|---|
| end (offline L30) | Claymore / Bow / Battlemage / Tank | 103 / 155 / 89 / 90 -> 180 / 186 / 168 / 219 | 140 / 165 / 157 / 159 -> 184 / 191 / 173 / 224 |
| end | Assassin / Healer / Weapon master / Dai-katana | 82 / 96 / 90 / 96 -> 210 / 209 / 219 / 176 | 152 / 154 / 159 / 136 -> 214 / 214 / 224 / 180 |
| end | Werewolf / Vampire | 70 / 78 -> 163 / 165 | 107 / 127 -> 163 / 167 |
| end | pure mages (Fireball, custom, DoT) | >300 -> >300 (miss) | >300 -> >300 (miss) |
| opt (online L30) | every weapon build | 52-133 -> 162-163 | 56-131 -> 162-163 |
| opt | mages Fireball / custom / DoT | >300 -> 170 / 175 / 175 | >300 -> 170 / 175 / 175 |
| extreme (online L45) | every weapon build | 52-117 -> 162 | 54-116 -> 162 |
| extreme | mages Fireball / custom / DoT | >300 -> 165 / 185 / 185 | >300 -> 165 / 185 / 185 |

Every endgame build is in 120-240 s except the offline pure casters: offline Daggerfall rules give no magicka back in
a fight, so their whole pool (about 1,600 damage over 300 s at L30) cannot kill any boss sized for the other builds.
Builds differ within the band where they sit under the budget (offline end tier 163-224 s; online mages 165-185 s);
online weapon builds all reach the budget and meet at the 162 s floor.

Review focus 4 (Sifrit sized for n / staff boss fixed; weak = end Claymore, strong = opt custom mage):
| n | all weak (one alone) | all strong (one alone) | 1 strong + n-1 weak (fastest alone) |
|---|---|---|---|
| 1 | 187 (188) / 179 (179) | 175 (175) / 175 (175) | - |
| 2 | 151 / 148 | 175 / 175 | 147 (175) / 146 (175) |
| 4 | 136 / 135 | 175 / 175 | 134 (175) / 133 (175) |
| 8 | 129 / 128 | 125 / 125 | 128 (175) / 126 (175) |
Never slower than the fastest member alone at any n (`xvMagicBosses.mjs` 4b: 0.87 / 0.79 / 0.75 of solo at n 2/4/8).

## R4.5 allies on the same budget (branch `combat/r4-5-allies`, base `combat/r4-4-bosses`)

Done:
- `foes.js` `allyBudgetTake(ally, damage, nowMs)`: a blow by an ally (`isAllyStriker`: a companion record, or a striker
  on the players' team) on a foe of the players meets its own purse first: 0.57 of the reference owner a second
  (`allyOwnerRef`, the plain-kit player of `enemyDatasets.mjs` by level: 3.1 / 6.9 / 18.5 / 26.8 at 1 / 10 / 20 / 30+),
  3 s deep, 6 s of bank (a slow heavy hitter is not cut under the budget), the rest lost. 0.57 so a fresh purse's
  first seconds keep a minute's average under 0.6. The owner reference reads `metLevel` (new on every entity from
  `makeEnemyEntity`: the level it was built at, an ally's owner's encounter level), never the monster row's level.
- D17: an ally that struck a foe counts 0.5 of a fighter in its toughness (`partyScale.js noteAllyFighter` /
  `foeAllyWeight`, the door's `toughLoss`), on shared foes and offline alike; on a boss it spends the boss purse at
  half weight. `partyToughness` takes a fractional count (whole counts unchanged); the wire's `r.n` stays whole.
- GAP-03: the door runs the target's `strikeTraits` on an ally's blow (bladeturning, elemental proof, thorns back to
  the ally). GAP-07: Sanguine Rose and Skull of Corruption need a free companion slot (`companionSlotFree`); the
  summons still do not take a slot themselves (they are not in the companion counts).
- Comment runs trimmed so `plainText` adds no OVER line (the R4.4 commit alone had castCap.js 4 and foeDoor.js +4).
- Probes: `gapAllies.mjs` runs a minute of each ally's swings (production `EnemyAttack` cadence by its own level)
  through the purse against the Barbarian and prints `budget_over_owner`; `foeDoorCases.mjs` gains an `ally` source
  (re-recorded).

Acceptance (`gapAllies.mjs`, ally damage a second over the reference owner's; before = raw, after = through the budget):

| ally | L1 | L5 | L10 | L20 | L30 | L45 |
|---|---|---|---|---|---|---|
| crew / thrall Warrior | 0.59 -> 0.46 | 0.61 -> 0.55 | 0.70 -> 0.58 | 0.60 -> 0.58 | 0.76 -> 0.59 | 1.27 -> 0.58 |
| sworn revenant r5 + Daedric longsword | 2.52 -> 0.48 | 2.54 -> 0.58 | 2.40 -> 0.59 | 1.23 -> 0.58 | 0.88 -> 0.59 | 0.89 -> 0.58 |
| necro Skeleton | 0.76 -> 0.48 | 0.49 -> 0.49 | 0.37 -> 0.40 | 0.35 -> 0.35 | 0.45 -> 0.48 | 0.72 -> 0.49 |
| necro Zombie | 0.17 -> 0.20 | 0.10 -> 0.12 | 0.16 -> 0.15 | 0.14 -> 0.14 | 0.17 -> 0.21 | 0.24 -> 0.26 |
| necro Ancient Vampire | 4.49 -> 0.53 | 2.98 -> 0.52 | 1.93 -> 0.59 | 0.78 -> 0.56 | 1.42 -> 0.58 | 2.38 -> 0.56 |
| necro Lich | 9.95 -> 0.49 | 6.68 -> 0.47 | 4.32 -> 0.59 | 1.72 -> 0.54 | 3.08 -> 0.59 | 5.49 -> 0.60 |
| necro Ancient Lich | 12.94 -> 0.55 | 8.14 -> 0.56 | 5.80 -> 0.59 | 2.03 -> 0.48 | 3.67 -> 0.45 | 6.44 -> 0.55 |
| Sanguine Rose Daedroth | 3.25 -> 0.53 | 2.05 -> 0.53 | 1.42 -> 0.51 | 0.67 -> 0.56 | 1.24 -> 0.56 | 1.99 -> 0.56 |

Every ally kind sits in 0.3-0.6 at every level except the Zombie (0.12-0.26): the budget is a ceiling, and the
Zombie's own blows are that weak (a slow tank minion). The "before" column includes R4.3's growth past the row level;
the audit's figure (Ancient Lich 52.0 vs owner 19.6 DPS, 2.7x at L30) is the R3-era measure.
Not done: ally spells (an allied Lich's casts reach the doors through `foeSinks` with no striker, so they meet neither
the budget nor the traits), ally health (a Lich minion keeps its row's health at level 1), the summons' own slot.

## Checks (every branch)

`npm run lint`, `npm run types`, `node tools/worldBudgetCheck.mjs`, `node tools/routesCheck.mjs`, `npm run codex:check`
pass. `npx vite build` not run to completion here (EMFILE on this machine, also on the base). `node --test
tools/*.test.mjs`: 770 / 778, the 8 failures in plainText (R2/R3 and Sentinel files), essenceReforgePools,
l10nExtract, poiItemChoices, poiSceneTools and tavernChores, none in a file this lane touches (the base fails the same
files; its l10nExtract fails at load). `golden.mjs --check` (not rewritten): moves meleeCore
(`melee_enemy_to_player.csv`: class foes' blows grow past level 14), benchmarks, staEhp (`sta_ehp_physical.csv`: its
monsters grow), enemyDatasets (both), bossDatasets, gapAllies. The lead rewrites golden.json after both halves merge;
`melee_enemy_to_player.csv` and `sta_ehp_physical.csv` are left for that run (other lanes own those probes).
Not run in the browser (this lane has no browser): a wild ring elite, Sifrit with 1 and 3 players, companions.
Relay: R4.3's `foeBounds.js` change needs a relay redeploy (`server/src/world/grant.js` imports it).
