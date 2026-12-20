# R6.1 progress: ability fixes (13 C9), offline

Worktree `.claude/worktrees/r6-1-abilities`. Base `combat/integration` `7a6f32a8e` (R0-R5). One PR per group, stacked:
`combat/r6-1a-timing` -> `r6-1b-buffs` -> `r6-1c-budgets` -> `r6-1d-procs` -> `r6-1e-tools`. Probes run with
`ARENA2_PATH` set. Datasets and `golden.json` are not committed (regenerated at integration, as after R5); the PRs list
what moved. Browser testing was not possible in these sessions (no browser).

## R6.1a Timing (branch `combat/r6-1a-timing`, PR #292)

- **ABL-04.** `engine.js request` refuses `busy` once a cast has released (`committed()`); `rig.js requestHotbarAbility`
  queues a press on an occupied rig in `rig.pending`, started when the engine is free. A cast still winding up can be
  replaced (nothing spent). `ablChainCancel.mjs`: King's Measure -> Extended Thrust -0.55 s -> 0.000; Hundred-Fist ->
  Jab Chain -0.43 s -> 0.000; a press after beat 2 of 7 no longer drops five beats. Verdict: no recovery cancel (largest
  0.008 s = one harness frame). `abilityDps.mjs` drops the `allCancel` policy.
- **ABL-13.** Every utility has a cooldown: Trailblazer, Hunter's Awareness, Deepwater Training, Riverstride,
  Lockbreaker 30 s, Field Antidote 45 s.
- Golden (`--only abilityDps,maxHitChain,meleeCore`): abilityDps moved (stdout, `rotation_dps.csv`: allCancel rows);
  the other two identical.

## R6.1b Buffs and shields (branch `combat/r6-1b-buffs`, PR #294)

- **ABL-05.** `effects.js` shield arm: an ability shield (combatPercent) on a live shield refreshes its rounds (only
  while it still holds) and adds only what its pool exceeds `abilityPool` (largest ability pool taken);
  `playerEntity.js damageShieldPool` keeps a spent ability shield, empty, until its rounds end. One pool per duration.
- **ABL-06 / STA-05.** `statMods.js liveStat`: the strongest live ability percent fortify per stat applies (was the
  sum). Entries stay one per value (own rounds); keying by stat alone would let a weak recast renew a strong buff.
- `shieldSustain.mjs` now runs production code (applySpell, damageShieldPool, tickActiveEffects) under 20% max health a
  second for 600 s, every shield cast on cooldown: war axe 6.33 -> 0.41 %maxHP/s (bound 0.56), tanto 3.61 -> 0.53
  (0.8), staff 3.60 -> 0.32 (0.4), wakizashi 1.34 -> 0.18 (0.2); every weapon <= one pool per duration. Speed with every
  percent buff: 144 -> 118. `staProbes.mjs` STA-combatPercent-stack CONFIRMED -> FIXED (Speed 114 = the +14%).
- Owner-visible: shields from abilities are now mostly a once-a-minute buffer; the probe shows it.

## R6.1c Budgets (branch `combat/r6-1c-budgets`, PR #295)

- **ABL-07.** `damage.js tunedDelivery` (a third of the fatigue, +0.35 potency on melee) now runs on combinations
  (`combinations.js`) and racial abilities (`racialProfiles.js`) as on the weapon ladders (`milestones.js`); capstones keep
  theirs. Rank-75 combinations 384-448 -> 128-192 fatigue a use; racials 448 -> 128.
- **ABL-09.** `playerWeapon.js ABILITY_SWING`: an ability strike swings with neutral mods (StrikeUp's -4 damage no
  longer cuts thrust abilities).
- **ABL-12.** Edge Ritual: standing, +0.25 inside an ability blow's weight (`previewDamage` `ritual`; a plain swing still
  x1.25); crouching, each hit refunds a third of the ritual's cost (128 -> 42 a hit, 126 in all; was 768 net +640).
- **ABL-18.** `capstonePower` drops the Renown term (dead offline, outside the budget online).
- **ABL-08 and the bands.** New generated table `src/combat/abilities/abilityBudget.js` and tool
  `tools/combatAudit/abilityBudget.mjs` (`--write` / `--check`): `meleeBeatMult` / `shotMult` multiply each beat by the
  ability's scale so its use-DPS over a plain swing of the same weapon is 1.3 / 1.4 / 1.5x (rank 25 / 50 / 75), 1.5x
  (combinations), 1.4x (racial), 2.25x over the lock (capstones) at the rank-100 reference hero. Combinations and racial
  abilities have a scale per weapon template (a fixed-length move weighs differently against a dagger's and a
  warhammer's swing); '*' (median) answers an unmeasured weapon and the spellbook. `abilityDps.mjs` now also measures the
  10 damaging racial abilities on every weapon they fit (rank-100 hero of their race) and draws ability melee beats with
  the neutral swing.
- Results, `abilityDps.mjs` per-ability use-DPS / swing at the rank-100 hero (before on `combat/integration` -> after):
  rank 25 1.14 / 1.97 / 2.42 -> 1.29 / 1.30 / 1.31; rank 50 1.14 / 1.88 / 3.43 -> 1.39 / 1.40 / 1.41; rank 75
  0.87 / 1.79 / 2.60 -> 1.49 / 1.50 / 1.51; combinations 0.92 / 1.58 / 1.83 -> 1.49 / 1.50 / 1.51; racial (not measured)
  -> 1.39 / 1.40 / 1.41; capstones 1.25 / 2.26 / 7.64 -> 2.22 / 2.25 / 2.27. Rows out of band 194 -> 0; under 1.0x
  9 -> 0. Other heroes (scale set at rank 100): rank 25 1.22-1.73, rank 50 1.21-1.80, rank 75 1.31-2.06, rank 130
  1.28-2.30, none under 1.0x.
- Rotations (melee, 60 s, best policy, min / median / max x swing): rank 100 1.23 / 1.50 / 1.86 -> 1.33 / 1.46 / 1.55;
  5 s burst 1.71 / 2.20 / 2.63 -> 1.70 / 1.89 / 2.08. Capstone sustained gain (DPS over the swings replaced / cooldown)
  now beats the rank-25 ability's: 4.09 vs 2.04 median (was 3.93 vs 6.01). Damage per fatigue, best rotation 0.28-0.67 ->
  0.46-1.05 of a swing (13 A7 asks 0.5-1.0x per ability; per ability it is still 0.05-0.33x: not in the R6.1 accept).
- `abilityCatalogue.mjs` passes the weapon to the beat functions (rig and computed beats agree except Adaptive Guard, as
  before). Datasets: `ability_dps.csv` and `rotation_dps.csv` committed (the budget table is generated from them).
- Golden: abilityDps moved (stdout, both CSVs); meleeCore and maxHitChain --online identical.

## R6.1d Procs and openings (branch `combat/r6-1d-procs`, PR #296)

- **ABL-19.** On-strike procs once per ability use per foe: `playerWeapon.js` keeps `chain.procked` per melee use and
  `rig.js` one `procked` Set per arrow use (shared by its arrows); a later beat or arrow on the same foe passes
  `blowWeight: 0` to `calculateAttackDamage`, so Strikes payloads (Cast When Strikes) skip and strike listeners see
  `info.blow === false` (Flowing Steel, loot and set powers already honour it). Damage-proportional effects (leech,
  thorns, cleave) still follow each beat's damage, which the budget bounds. Test: Jab Chain [true, false, false],
  Broadhead Barrage [true, false, false], a plain swing after it whole again.
- **ABL-10.** Already closed by R1 S3a.8 (every shaft passes `unaware` and the opening pool to the core, RNG-09); the new
  test checks an ability arrow's unaware/aware ratio equals a plain arrow's times (mult + 0.8) / mult (Quiet Shot).
- **ABL-11.** `arrowFlight.js`: the archer's-axe opening adds: inside an ability arrow's weight (`previewDamage`
  `extra`), rolled x share on any other shaft (the SHAFT.axeOpening term is an add, was a scale). Test: an opened Quiet
  Shot lands x(mult + 0.85)/mult (1.67), not x1.85. `previewDamage`'s `ritual` option is now `extra` (Edge Ritual too).
- Golden (`--only abilityDps,maxHitChain,rangedCore,meleeCore`): nothing new moved (abilityDps CSVs identical to
  R6.1c's; rangedCore, meleeCore, maxHitChain --online identical).

## R6.1e Tools (branch `combat/r6-1e-tools`, PR #297; R6.3 builds on this branch)

- **ABL-14.** `tools/matchedCombat.mjs` takes every ability's beats, multipliers and lock from the production rig
  (`ablRig.mjs timeAbility`, which installs the game's mods in boot order), plain swings at the measured swing period
  (`swingPeriod`), and linked follow-ups through the same functions (`meleeBeatMult`, `capstonePower` as
  `1 + power / 100`, the rig's 0.75 factors). It no longer adds capstonePower as a flat damage bonus or times abilities
  from raw profiles. SPELLS.STD defaults to `$ARENA2_PATH`. Hundred-Fist on a 28-damage roll: old tool (28 + 76) x 4.6 =
  478 a use; production (and the tool now) 28 x 10.28 = 288 (the rig's beat multipliers after R6.1c's budget).
- PCAAO, rank 100, mixed rotation 120 s DPS old tool -> new tool (same code, so the change is the tool's): dagger 43.5 ->
  58.9, katana 64.7 -> 80.4, dai-katana 76 -> 108.4, staff 59.4 -> 76.5, war axe 69.1 -> 64.7, crossbow 76 -> 48.8,
  ballista 68.7 -> 34.7 (their measured reload is far longer than the old fixed 1.1 s cadence), hand-to-hand 62.6 ->
  70.5. Run time 31 s.

## Checks run on the stack

Every branch: `node tools/combatAbilities.test.mjs`, `node tools/combatAbilityMilestones.test.mjs`, `npm run lint`,
`npm run types`, `node tools/worldBudgetCheck.mjs`, `node tools/routesCheck.mjs`, `npm run codex:check` (cards
LF-normalised first, no diff): pass. `npx vite build` on `combat/r6-1e-tools`: fails with EMFILE (too many open files,
4187 errors reading `vendor/layered-armor` PNGs), as on earlier releases on this machine. Browser testing: not possible.

## Open for the owner

1. Damage per fatigue (13 A7 asks 0.5-1.0x a swing per ability) is still 0.05-0.33x per ability (0.46-1.05x for the
   best rotation). Not in the R6.1 accept list; meeting it means cutting ability fatigue 3-10x.
2. Shield abilities now give one pool per duration (50-100 s). If they should matter more often, shorten ability shield
   durations (`buffDuration.js` applies to every buff) rather than reopen refills.
3. The budget is set at the rank-100 reference hero; lower heroes sit at 1.22-2.06x (rank 75 up to 2.06x). Per-rank
   budgets would need a scale per rank.
4. Combinations and racial abilities carry a budget scale per weapon template (otherwise 1.28-1.98x across weapons for
   one racial). Linked follow-ups (Hunting Line, Predator's Crossing melee halves) are not measured and keep scale 1.
5. Conditional bonuses (rear, unaware, counter, weak point, execution, openings) are not scaled by the budget: One
   Perfect Stroke on a neutral foe is x9.4 a swing in one hit, x26.6 with the full opening chain (`maxHitChain.mjs`
   offline). Bounding ability x opening is R6.3.
