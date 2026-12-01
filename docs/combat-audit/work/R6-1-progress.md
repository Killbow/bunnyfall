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

## R6.1b Buffs and shields (branch `combat/r6-1b-buffs`)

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
