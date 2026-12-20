# R6.2b progress: retire martial paths in favour of the ability system (M15)

Branch `combat/r6-2b-martial`, base `combat/integration` `e4b0b505a0` (R0-R5, R6.1, R6.2). Before-numbers from the same
commit. Owner decision M15: the whole martial path system goes, not only the signatures; nothing a player owns is lost.
Ships in the same deploy as abilities online (R6.4, r6-3-online): no content switch of its own.

## What a player had in a path, and what comes back (the choice)

- **Two mastered weapon skills**: they are the skills' own, not the path's, and stay mastered; their weapon abilities
  now carry what the path gave.
- **Gold**: choosing a path was free. The only gold a path ever took was a 200000 reset (`specReset.js`), which no save
  or ledger records, so there is no sum to refund.
- **The passive and the signature**: converted into a free respec, one Psijic Seal through the existing epoch law:
  `PSIJIC_SEAL_EPOCH` 1 -> 2 (`src/systems/psijicSealsLaw.js`). Every linked account (account service, ledger rid
  `epoch:<account>:2`) and every offline character gets one more Seal, once, on both lanes; a new account or character
  gets both epochs' Seals. Spent at Master Celarus (Bazaar Betwixt).
- Why not an equivalent passive in the R3 gear/martial category: the fifteen passives are unlike (beast damage, evasion,
  heal on kill, stats, pace, stand-firm heal), so one "+N%" would not be equal for most paths, and a permanent bonus only
  for characters made before R6.2b would split old and new characters for good. A respec gives back the real
  investment (the masteries chosen for the path). The Seal can be targeted only per account online (the account service
  never sees the path), so it goes to everyone, as the R3 Seal did (D16). **Owner may prefer a targeted grant**: that
  needs a new account-service route that reads the stored save, not done.

## Done

- `src/characters/martialPaths.js`: a retirement leaf. Path ids and names, `retiredMartialOf(snap)` (reads
  `martialRetired`, `martialPath`, or the career `martialMirror` when `martialPath` is absent), `martialRetiredRows`.
- `src/characters/martialPowers.js`: deleted (passives, riders, Stand Firm cooldown book, HUD chip, every registration).
  It was the game's only importer of `weaponMastery.js`: `weaponRig.js` now imports it directly (mastery past 100 kept;
  checked: `maxHitChain --online` reference swing 73.1 before and after).
- `src/combat/techniques.js`: the Weapon Technique runner is gone (stepTechnique, techniqueInHand, `sig:<path>` cooldown
  book, marks, HUD chip, offsets, claimShot). The file keeps the aim and flight geometry the ability rig imports.
  Call sites removed: `weaponRig.js` (weaving, legacyBusy, flying gates), `world.js` (HUD technique chip and key word,
  martial chips), `dungeon.js`, `exterior.js`, `worldModes.js`, `sceneFrame.js` (marks), `streamFrame.js` (offsets).
  Host files shrink only (`worldBudgetCheck` ok).
- The key: `WeaponTechnique` joins `HIDDEN_ACTIONS`, `KEYBINDS_VERSION` 3 -> 4 lets a stored key for it go; removed from
  the default Mouse3 binding, the Controls list, the touch buttons and the pad's d-pad and bind rows.
- Saves (`save.js`, both lanes): load converts an old path once into `entity.martialRetired` (a notice owed), never
  restores `martialPath`; a save writes `martialRetired` only while owed, never `martialPath` or the mirror. Old
  `techniques` / `martialPowers` cooldown books are passed over. `characterRespec.js` no longer parks or restores a
  path. `specReset.js` keeps the arcane family only.
- Notice: `shared.js` shows `martialRetiredRows` once in the skill-raise prompt chain (after mastery and arcane
  prompts), then clears it.
- UI: Growth tab spec guide arcane only (`SPEC_FAMILIES = ['arcane']`), classic sheet W row and `_martialPrompt` gone,
  enhanced sheet and Growth counts arcane only, `SPEC_LANDINGS` without `specs:martial`, tutorial line, respec window
  text. `locales/en/Port_Strings.csv` edited by script for these keys only (`l10nExtract.mjs` still exits early on
  `sifritArenaHost.js:16`; 133 rows out, 3 in, 2 changed).
- Account service: never judged martial paths (`judge.js` reads `arcanePath` only), so old and new saves are accepted
  unchanged. It imports `PSIJIC_SEAL_EPOCH`: **the account service must redeploy** for the online Seal.
- Kept on purpose: the `martial` blow/guard registry tops in `powerCeiling.js`/`modifiers.js` (unfed), so `GUARD_LEAST`
  and the balance table do not move (removing them would raise the guard floor for everyone, F1/R4 ground). R7 can drop
  them. `enhancedHud.js`/`statusTips.js` still know a `martial` chip set (never sent). `abilities/rig.js` reads
  `tc.legacyBusy`, which nothing sets now (r6-3-online's file, untouched).
- Cards: `martial-specializations-overview` and `martial-passives-signatures-and-riders` marked retired;
  `weapon-technique-runner-and-refusals` rewritten (geometry only); 14 others updated. CHANGELOG line; the R6.2 lines
  about the key and the volley signature removed (same unreleased day).

## Measurements (before -> after)

- `maxHitChain.mjs --online`: largest online hit was Cutthroat Blackjack from behind with Backstabbing 200, 174.3 per
  press (x2.39 of a plain swing); now the plain unaware + behind + backstab swing, 140.1 (x1.92). A save naming
  Cutthroat hits exactly as one without (neutral 73.1, unaware 140.1).
- `maxHitChain.mjs` (offline): an old save naming Assassin now equals the no-path row (One Perfect Stroke 777.8, x20.48).
- `staEhp.mjs`: every evasion at its top 62.8% -> 44.2% (martial 33.3% gone); guard registries at their tops keep
  10.71% -> 15.30% (martial unfed); R4.1 floor PASS.
- `benchmarks.mjs`: Weapon master (now "Longsword, mastered") opt layer x5.38 -> x4.68 raw (x1.96 -> x1.95 composite),
  dps 60 s 76.8 -> 76.4; extreme ceilings x47.36 -> x33.82 raw, composite x1.99 unchanged.
- `itemProgression.mjs` step 8: 166.21 -> 118.72 (template 123, martial 40 cap gone).
- `staProbes.mjs`: `ABL-technique-reload`, `MARTIAL-retired-load` (new), `STA-power-reload` FIXED.
- `ballistaBurst.mjs`: all PASS (no runner). `bazaarRespecProbe.mjs`: 3/3 (epoch 2). `meleeCore.mjs`, `xvOver100.mjs`,
  `rangedCore.mjs`: unchanged.
- Datasets regenerated: benchmarks, buffs, stacking_matrix, sta_ehp_physical, mastery_abilities (martial rows out; it
  also carries R6.1's stale ability rows), item_progression. `weapon_abilities.csv` left for r6-3-online.

- `golden.mjs --check --only maxHitChain,staEhp,benchmarks,rangedCore,abilityDps,bossDatasets,gapAllies`: exactly
  benchmarks, staEhp and maxHitChain differ (as above); the rest same. `golden.json` not rewritten.
- lint, types, `worldBudgetCheck` (hosts shrink), `routesCheck`, `codex:check` (0 failures): pass.

## Unverified

- Browser testing not possible here: the notice box, the Growth tab with one family, the keybind v4 migration.
- `npx vite build`: EMFILE on vendor PNGs only (no other error).
