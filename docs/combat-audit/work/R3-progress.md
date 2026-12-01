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
