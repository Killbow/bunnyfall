# R3 progress, first half (R3.1-R3.4: offence rebalance)

Worktree `.claude/worktrees/r3-offence`. Base: `combat/integration` `62dcb2314` (R0, R1, R2). Before-numbers come from
a detached worktree of that commit (`.claude/worktrees/r3-base`) with the same probe fixes applied.

## R3.1 composite offence ceiling (branch `combat/r3-1-composite`, base `combat/integration`)

Done:
- `src/combat/balance/offence.js` (new leaf): `hyperbolicAboveKnee`, `OFFENCE` (every R3.1-R3.4 number), the two
  composites and their asymptotes. `balanceConfig.js` shows it as `BALANCE.OFFENCE` with
  `enforce: { offence: true, defence: false }`. The numbers sit in a leaf next to the table because their readers
  (powerCeiling, openingPool, pcaao, skills, formulas) sit under modules balanceConfig.js imports: an import from
  balanceConfig.js would be a cycle (powerCeiling <-> balanceConfig reads BLOW_TOPS at evaluation).
- `powerCeiling.js blowRoom`: own top first, then the take joins its A6 category (CEILING_CATEGORY; sigil + loot = gear,
  add within), the per-category product passes `sustainedComposite` (knee +60%, span +40%, asymptote x2.0), and the
  take returned is the step of the composite. Order-independent product. `BLOW_MOST` is now the asymptote (2.0);
  `BLOW_TOPS_PRODUCT` keeps 43.18 for the record.
- `entityMods.weaponBlowMods` seeds the frame with the weapon's roll percent (`weaponRollPct`: lootRarity affix damage,
  heirloom; `registerWeaponDamageMod(name, fn, pctOf)`), so the roll pool counts in the gear category.
- `openingPool.js`: the pool's sum passes `openingComposite` (knee +100%, span +100%, asymptote x3.0) instead of the
  hard x4; a technique's bonus joins the pool when an opener landed; `openingRoom` gives a rider what the curve still
  gives. `criticalOpening` (used from R3.2).
- Probes: `meleeCore.mjs` blowCeiling reports `compositeEverBinds` against the tops' product and `compositeUnderMost`;
  sneakStack asserts <= x3. `maxHitChain.mjs`: ablRig.mjs sets `?abilities` on import, so `--online` never ran the
  online lane (no weapon mastery in the reference although its label says +80%); the lane is set again after the
  import, and the online table gains a per-landed-hit column and a StrikeDown reference (the techniques swing
  StrikeDown, which rolls +15% over the StrikeRight reference). `benchmarks.mjs`: the composed layers are registry takes
  asked of the production blowRoom inside the blow's own frame (a bench blow mod), so layers and mastery pass the one
  composite; new CSV columns `mastery_pct`, `layer_eff`; the opener passes `unaware` to the core instead of doubling
  after it (the core's pool has held the sneak since S3a.8, so the bench counted it twice). `foeDoorCases.mjs` reads
  `enforce.defence`.

Acceptance (before = base + the same probe fixes):
- meleeCore blowCeiling: productOfTakes 43.18 -> 1.996, `compositeEverBinds` false -> **true**; sneakStack max ratio
  3.49 -> 2.59.
- maxHitChain --online (Cutthroat Blackjack, unaware, behind, Backstabbing 200): x4.56 -> **x3.13** of the StrikeRight
  reference; per landed hit vs a plain StrikeDown swing (the technique's own strike) x3.96 -> **x2.73**. The first-row
  multiple stays above 3 because StrikeDown rolls 15% over StrikeRight; the opening and technique alone are <= x3.
- benchmarks online endgame layers (opt Claymore, Long Blade mastery 40%): raw x4.67 -> composite **x1.95**; extreme
  (every top) x47.4 -> x1.99. opt Claymore DPS 245 -> 102, extreme 3,902 -> 164.

## R3.2 critical as its own channel (branch `combat/r3-2-crit`, base `combat/r3-1-composite`)

Done:
- `pcaao.js`: `pcaaoLuckTerm` continuous (clamp -2..2 kept); `pcaaoCritChance(crit, luck)` = `min(60, int(crit / (4 -
  luckTerm)))`; `pcaaoCritMultiplier(crit)` = `1 + hyperbolicAboveKnee(0.05 trunc(crit / 5), 1.0, 0.8)` (identical up
  to crit 100, x2.8 asymptote). A critical on a blow an opener raised adds its bonus into the opening pool
  (`openingPool.criticalOpening`, never lowering the blow), so crit and opening are bounded together by the x3.0 curve.
  `combatStats.criticalModel` reads the same two functions.
- Probes: `xvOver100.mjs` reads the exported multiplier; `meleeCore.mjs` critVsLuck prints the continuous term.

Acceptance (`xv_skill_ceiling.csv`, at 100 / 140 / 200 / legal max 180):
- crit multiplier 2 / 2.4 / 3 / 2.8 -> **2 / 2.27 / 2.44 / 2.4** (<= 2.8 at any input; 11.1 before R1's interim bound).
- crit chance at LUC 100: 0.503 / 0.702 / 1.0 / 0.901 -> 0.503 / **0.606** / 0.606 / 0.606 (the 60% stop).
- meleeCore critVsLuck stays monotonic (LUC 0 -> 200: 16% -> 50% at crit 100); sneakStack max 2.59 -> 2.10.
- maxHitChain --online (crits now pooled on opened blows): Blackjack + backstab x3.13 -> **x2.38** of the first row,
  x2.07 vs StrikeDown.

## R3.3 offence curve (branch `combat/r3-3-curve`, base `combat/r3-2-crit`)

Done:
- Low-skill to-hit floor for players only: `offence.lowSkillToHit(skill)` = `round(0.3 (50 - skill))` below 50, added
  after `ceil(1.5 skill)` in `pcaaoAttackDamage` (`isPlayer(attacker)`), in the classic core (`attacker.isPlayer`) and
  in `combatStats.hitModel`.
- Beast form by level: `lycanthropeAdvantages(entry, level)` applies `beastStatBonus(level)` / `beastSkillBonus(level)`
  = `6 + 0.2 level` (+6 at 1, +12 at 30, +15 at 45), never above the old +40 / +30 (kept as LYCANTHROPE_*_MOD).
  `benchmarks.mjs` reads the production functions instead of its own +40 / +30; `staBuffs.mjs` prints the range.
- Hand-to-Hand past 100 (D4): both dice read `handToHandDiceSkill(s)` = `100 + hyperbolicAboveKnee(s - 100, 30, 10)`
  (+1 per point to +30, bending towards +40), unchanged up to 100. Every reader (both cores, stats card, charsheet,
  riding charge) goes through `handToHandMin/MaxDamage`.
- Tuning (benchmarks.mjs, n 60-100): a steeper floor (knee 60 slope 0.6, or 50 / 0.4) pushes the new-tier Claymore and
  bow under 4 s; beast bonuses that reach +16 Speed at level 30 drop the claw swing a frame (0.667 -> 0.583 s) and put
  the werewolf at 1.45x the fighter, so the per-level slope is small.

Acceptance (benchmarks.mjs --n 100):
- New-tier TTK vs the representative foe (20 HP): Claymore 5.5 -> 5.5, Long Bow 5.88 -> 4.03, Tank 7.47 -> 6.3, Healer
  6.3 -> 5.13, Dai-katana 6.75 -> 5.5, Battlemage 5.8 -> 5.8, Werewolf 0.93 -> 4.95: **in 4-8 s**. Assassin 5.4 ->
  **8.4 (miss)**: the bench used to double its opener after the core as well (R3.1 fixed the count) and a backstab is
  x2.5 now; a floor steep enough to bring the dagger back under 8 s puts the bow under 4 s. Mages stay out of band
  (spell economy is R3.5).
- Werewolf / Claymore fighter DPS (60 s): new 5.78 -> **1.00**, early 3.57 -> **0.83**, mid 2.13 -> **1.16**, end 1.76
  -> **1.29**: within 1.3x. Online tiers opt 0.41 -> 0.71 and extreme 0.03 -> 0.54: the fighter carries gear and
  registry layers (composite x1.95-1.99) that beast form never gets (claw blows skip weaponBlowMods by design), so the
  werewolf is below the fighter there, not above.
- Hand-to-Hand (xv_skill_ceiling.csv, mean per hit STR 100): 26.3 / 33.8 / 45.1 / 41.3 at 100 / 140 / 200 / max ->
  26.3 / **32.6 / 32.6 / 32.6** (+24% per hit, dice +35%; was +71% at 200).

## R3.4 skill curves past 100 (branch `combat/r3-4-skills`, base `combat/r3-3-curve`)

Done:
- `skills.js`: `skillValue` = `skillCurve(effective + skillModOf)`, `skillCurve(v)` = `floor(hyperbolicAboveKnee(v, 140,
  60))` (whole to 140, the most an earned skill reaches; asymptote 200, the raw hard cap). `skillModOf` is the unbounded
  sum (R1's `SKILL_BONUS_MAX` +40 is gone). Earned skills are unchanged; gear on top of 140 bends.
- Per-consumer bounds: `pcaaoDodgeToHit` (`trunc(s / 2)` to 100, then 0.28 a point bending from 28 towards 40 more:
  -78 at 200, never past -90), used by `pcaaoSkillsToHit` and `combatStats.hitModel`; a boss-like attacker (eliteFoe,
  staffBoss, Sifrit, relay stand-in) keeps `min(chance without Dodging, 50%)` against a player's Dodging; language
  pacification `<= 65%` (`calculateEnemyPacification`; bosses and elites are `pacifyImmune` since R1 S2.7, D11c).
- Running: no bound of its own (D11b); it sees the curve through `skillValue` (14.75 m/s at the legal max 196, SPD 100).
- "Dead above 100" rows untouched (Backstabbing, Lockpicking, online Mercantile; offline Mercantile is held at 100 by
  R1 S4.6).
- Probe: `xvOver100.mjs` columns now run in skill order (100, 140, legal max, 200, 999 fed straight to the consumer),
  with `better` / `runaway` / `monotone`; `summary.r34` checks every runaway row bounded and none decreasing, and the
  elite floor against Dodging.

Acceptance (`xvOver100.mjs`, `summary.r34`): **everyRunawayBounded true, noRowDecreasing true**.
- Legal max (25 lawful pieces + fold caps): 180 (R1 interim) -> **196** for every skill (975-1,011 before R1);
  1 piece 175 -> 162, 5 pieces 180 -> 184.
- Crit multiplier at max 2.4, at 999 2.73 (<= 2.8); crit chance 60%.
- Dodging, level-30 class foe hit chance at 100 / 140 / max / 200 / 999: 0.969 / 0.969 / **0.88** / 0.87 / 0.754
  (R1 interim: 0.969 / 0.949 / 0.743 / 0.643; pre-R1 0.03 at 999). Elite level 8: 0.653 -> 0.494 at Dodging 100 and
  196 (plain foe 0.159 / 0.03).
- Pacify: Orcish 0.6 / 0.65 / 0.65 / 0.65 / 0.65 (was 1.0 at 200); Daedric unsheathed max 0.65 (was 0.925 at 200);
  Etiquette 0.245 at max, 0.645 at 999.
- Hand-to-Hand mean per hit 26.3 at 100, 32.6 at every value past ~140 (+24%).
- Running 11.7 / 13.0 / 14.75 / 14.9 m/s (40.2 at 999, reachable only by a skill override: D11b).

## Golden baseline (written on `combat/r3-4-skills`, `golden.mjs` without `--check`)

Moved, and why:
- meleeCore (melee_core.csv, probes json): composite blowCeiling (R3.1), opening curve (sneakStack), continuous Luck and
  crit cap/curve (R3.2), player low-skill to-hit floor and Hand-to-Hand past 100 (R3.3).
- rangedCore (stdout, ranged.csv): player to-hit floor at low Archery, crit channel.
- benchmarks (stdout, csv): composite layers through blowRoom, opener no longer double-counted, crit, floor, beast form
  by level; new columns mastery_pct, layer_eff.
- abilityDps (ability_dps, rotation_dps): opening curve and crit pooling inside ability hits; to-hit floor.
- maxHitChain --online (stdout): runs on the online lane now, per-hit and StrikeDown columns, composite/opening/crit.
- enemyDatasets, enemyDatasetsVanilla (enemies, enemy_variants): the player-side columns (dealt per swing, TTK, kill
  cost) and foes' crit (continuous Luck, crit curve).
- gapAllies (stdout, csv): allies' and the reference player's crit (continuous Luck).
- Unchanged: magicSustain, magicSpellmaker, staEhp, bossDatasets.

Not in this half: `PSIJIC_SEAL_EPOCH` 0 -> 1 (D16) and the D7 spell refund ship with R3b. Browser testing was not
possible in this session (no browser); `npx vite build` fails with EMFILE on this machine, as on the base.
