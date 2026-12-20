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

# R3 progress, second half (R3.5-R3.7 and the R3 migration)

Same worktree. Before-numbers come from a detached worktree of `origin/combat/r3-4-skills` (`.claude/worktrees/r3b-base`).

## R3.5 spell economy (branch `combat/r3-5-spells`, base `combat/r3-4-skills`)

Done:
- `src/combat/balance/spells.js` (new leaf, `BALANCE.SPELLS`): `CAST_COST_FLOOR` 5, `COST_CUT_MOST` 50,
  `LEVEL_PRICE_REF` 15, `PER_ROUND_KEYS`, `DUPLICATE_WEIGHT` 0.5 and `duplicateWeights`.
- `spellcost.js`: a player's cast of a `custom` record (Spell Maker, ready-made, signature; never SPELLS.STD, never a
  `minimumCastingCost` power) is priced by `customEffectCost` at the caster's level every cast (D5): each per-level
  part costs `max(B plus / per, B plus floor(L / per) / 15)` gold, base parts unrounded, per-round effects (Continuous
  Damage, Regenerate) pay their magnitude per round of duration (MAG-04, MAG-07), repeats pay 0.5^i (D6), the sp sum is
  rounded up once (MAG-02, MAG-03). Cost mods run first, together at most -50% (MAG-11), then the floor 5. Every spell
  prices as at skill 100 past 100 on both lanes (A4: skill past 100 pays as potency; MAG-17). SPELLS.STD keeps DFU's
  coefficients and truncation. `rawCastCost` is exported; `editedEffectCost` reads the same price.
- `effects.js`: a repeated effect's magnitude and chance land at its duplicate weight (no SPELLS.STD, Bunnyfall or
  signature record repeats an effect: checked over all 133 catalogue records).
- `spellPower.js` (MAG-10, the spell half R3.1 left): potency x spell power x the cast's cost efficiency (`raw / paid`,
  carried by hostMagic's `newCast`) pass the sustained composite (x2.0); the efficiency is divided back out, so a cost
  cut is offence for a magicka-bound caster and is bounded with the rest.
- Probes: `magicSpellmaker.mjs` prices as a player at the row's level, searches the real-valued frontier with duplicate
  weights (combinations thinned to 600 points a layer: best found, not proven best) and prints the R3.5 check;
  `benchmarks.mjs` / `magicSustain.mjs` pass `raw` in the cast and pick "efficient" under a fifth of the pool (a bigger
  made spell is never cheaper per point now); `magicParalyze.mjs` and `xvMagicBosses.mjs` price at the row's level
  (xvMagicBosses throws if a cost mod takes a cast under the floor).

Tuning: `LEVEL_PRICE_REF` 10 / 15 / 20 gave end custom 0.56 / 0.82 / 1.02x the Claymore and opt custom 0.99 / 1.16 /
1.59x (with the efficiency composite); 15 is the one in band on both. Without the efficiency term, opt Fireball (5 sp
at the floor) stayed at 1.7x and opt custom at 2-4x whatever the level price: the 5-sp floor, the x3 INT + 75 pool and
the cost cuts were outside every bound.

Acceptance (benchmarks.mjs --n 100, DPS over 60 s; before -> after):
- end L30 (offline lane): Claymore 32.8; Fireball 31.6 -> 31.6 (**0.96x**); custom efficient 99.1 -> 26.4 (**0.80x**);
  custom DoT + efficient 409.8 -> 26.4 (the DoT is priced by its rounds and no longer fits the pool).
- opt L30 (online lane): Claymore 102.2; Fireball 408.1 -> 126.8 (**1.24x**); custom efficient 1,202 -> 101.2
  (**0.99x**); DoT + efficient 2,025.6 -> 101.2.
- extreme L45: Fireball 600.8 -> 210.3, custom 1,820.4 -> 116 (Claymore 147.4).
- magicSpellmaker L30 best made damage/sp (1-3 effects, any range) / Fireball's at the same skill and lane: 1.38 / 1.36
  / 1.23 / 1.23 at skill 50 / 75 / 100 / 140 online (**<= 2x**; was 35 vs 17.3 at s100, 72.3 at s140 online).

## R3.6 magicka sustain (branch `combat/r3-6-sustain`, base `combat/r3-5-spells`)

Done:
- `src/magic/manaIncome.js` (new leaf): `refundMana` (one budget per caster: refills 0.25% of max magicka a second,
  holds at most 5%) and `killMana` (all restores for one foe together at most 15% of max). Numbers in
  `balance/spells.js` (`REFUND`, `SOUL_LANCE_PAID_MOST` 0.25, `KILL_RESTORE_MOST` 15).
- Refunds through the budget: Soul Lance `min(damage / 4, paid / 4)` (MAG-08), Unravel, Beguile, Conduit, the Panoply
  (now once per cast: `lastCost` clears on the refund, MAG-09; its text says so). Kill restores through the cap: loot
  Wellspring and Soul Siphon, Firmament `killMana`, Death's Due, Soul Well, the Wyrd harvest (MAG-12).
- MAG-15: online, Inability To Regen Spell Points is worth 0 class points (`advDisAdjustment`; resting ignores it
  online). Classes already made keep their numbers until a respec.
- `magicSustain.mjs`: the budget runs on the fight's clock; new columns `sp_spent_60s`, `sp_income_60s`,
  `income_share_60s` (regen + refunds / spend in the first 60 s) and `refund_share_300s`.

Acceptance (`magicSustain.mjs`, 1000 seeds):
- Soul Lance, kit + Soulbinder: refunded / spent in 300 s 16,525 / 16,721 (**98.8%**, R3.4 base) -> 183 / 756 (24%,
  R3.5 pricing alone) -> 59 / 630 (**9.4%**); online no gear 97 / 361 (27%, pre-R3) -> 15 / 282 (5.3%).
- Income share of the first 60 s spend: every kit profile 0.107-0.173, Renown 50 + one ExtraSpellPts item (XV-T1 S2)
  0.108-0.132: **inside the 25% budget** (A7).

## R3.7 spell pierce cap (branch `combat/r3-7-pierce`, base `combat/r3-6-sustain`)

Done: `spellPower.js spellPierce` returns `min(PIERCE_MOST, sum)`, `PIERCE_MOST` 25 in `balance/spells.js` (MAG-16).
`xvMagicBosses.mjs` section 1b registers the four documented tops (loot 15, Firmament 10, Sunder 10, Psychic Lance 20)
and throws if pierce passes 25.

Acceptance: sum of sources 55 -> spellPierce **25** (was 55); a Willpower-50 target's saving throw 5 -> **30** (55 with
none), so the landed share of a damage spell goes from 0.995 to about 0.83 (0.555 unpierced).

## R3 migration (branch `combat/r3-migration`, base `combat/r3-7-pierce`)

Done:
- D16: `PSIJIC_SEAL_EPOCH` 0 -> 1 (`src/systems/psijicSealsLaw.js`). How it is consumed: online, the account service's
  `ensureSealsAccountRow` (every balance read and spend) adds `epoch - epoch_granted` Seals to a linked account once
  (upsert guarded by `epoch_granted < epoch`, ledger row `epoch-grant` with rid `epoch:<account>:1`, INSERT OR IGNORE);
  guests get none (`seals-need-account`). Offline, `ensureOfflinePsijicSeals` runs at chargen and on every load and
  stores `psijicSealEpoch`, so each offline character gets one Seal, once. The account service imports the same
  constant from `src/`, so no server change or route is needed. A Seal pays for a full character reset (Firmament,
  path, specializations) at Master Celarus. Online it is one per linked account, not per character.
- D7: `src/magic/spellRefund.js` `refundRepricedSpells(entity)`, called by `restorePlayer` on load (both lanes): for
  every scribed spell (custom, index -1 to above the ready-made band, not Balyna's Healing Touch, a signature, a beast or
  blood power) whose cast price at the character's current level and skills, before cost modifiers, rose
  (`repricedCastSp > legacyCastSp`), it pays back `legacyScribeGold` (the Spell Maker's pre-R3.5 gold). Idempotent:
  `spellRefundEpoch` in the save (1); `snapshotPlayer` writes 1 for a character without it, so a character created after
  R3 never qualifies. Nothing is deleted. Ready-made and signature spells bought in shops are not refunded (no record of
  what was paid).
- Probes: `tools/bazaarRespecProbe.mjs` now asserts the R3 Seal (one per linked account and offline character, once;
  spends for one reset; a later bump adds one more); new `tools/spellRefund.test.mjs` (both lanes: refund once, only
  scribed spells whose price rose, nothing deleted, idempotent).

## Golden baseline (written on `combat/r3-migration`, `golden.mjs --check` then `--only` the moved probes)

`golden.mjs --check` against the R3.4 baseline, all twelve probes: **3 moved, 9 identical**.
- magicSustain (stdout, mage_sustain.csv): made-spell pricing at level, floor after mods, cost-cut cap, skill-100 price
  past 100, the spell composite with cost efficiency (R3.5); refund budget, Soul Lance cap, new income columns (R3.6).
- magicSpellmaker (stdout, spellmaker_best.csv): player pricing at the row's level, duplicate weights, the real-valued
  frontier, the R3.5 check rows (R3.5).
- benchmarks (stdout, benchmarks.csv): the mage rows (pricing, composite, efficient under a fifth of the pool) and the
  battlemage and party rows that cast them (R3.5). Every melee and ranged row is unchanged.
- Unchanged: meleeCore, rangedCore, abilityDps, staEhp, bossDatasets, maxHitChain --online, enemyDatasets (both),
  gapAllies (enemy casts keep DFU pricing; their skills sit at or under 100).
- Also regenerated (not in the golden set): magicCatalogue's spells.csv / spell_effects.csv (the skill-140 columns now
  price as at 100). The three moved probes rerun with `--check`: identical.

## Cleave after an opened critical (branch `combat/r3-cleave-opening`, base `combat/r3-migration`)

`cleaveOnce.mjs` case 4 failed on `combat/r3-4-skills` (passed on integration): sneak attack on A, A 31.70 per swing,
cleave on B 7.56 against the plain share 9.76. Cause: production. R3.2's `criticalOpening` folds a critical on an
opened blow into the pool and raises `opening.factor` to include it; `meleeCleave.js` divides the strike's damage by
that factor, so the cleave lost the critical a plain blow keeps (the probe's plain share is the mean of plain blows,
criticals included). Fix: the pool records `crit` (the critical's own multiplier, `newOpening` 1) and the cleave divides
by `factor / crit`, i.e. only what the opening added. Case 4 now 9.48 vs 9.76 (-2.9%, inside 10%); cases 1-3 still
pass. `golden.mjs --only meleeCore,maxHitChain --check`: identical (abilityDps, benchmarks, rangedCore identical too):
no dataset number moved, because no golden probe swings into a pack.
