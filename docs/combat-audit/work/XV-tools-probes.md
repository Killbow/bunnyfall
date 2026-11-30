# XV-T2: probe-tool cross-validation (spec A 2.3, 2.4, 2.5, 2.6)

Worker XV-T2, 2026-11-30, tree `audit/cross-validation` (= `main` `f7bff1fac` + docs). Scope: `abilityDps.mjs`,
`enemyDatasets.mjs`, `meleeCore.mjs`, `itemProgression.mjs`, `maxHitChain.mjs`, `bossDatasets.mjs`, `staEhp.mjs`.
No production code changed. "script" = production code imported and run in node; "read" = traced, not run.

## Verdict table

| # | Spec claim | Verdict | Evidence (today's file:line, method) | Fix applied |
|---|---|---|---|---|
| 2.3 | `abilityDps.mjs` leaves `Math.random` unseeded; the flail whip proc (`meleeRework.js:128`, 1/7 for x2) makes `ability_dps.csv` / `rotation_dps.csv` drift run to run | **CONFIRMED** (tool bug; the production mechanism is ALREADY-KNOWN as MEL-17) | script: two unmodified runs differ in 34 `ability_dps` rows and 30 `rotation_dps` rows, all `flail` (template 125), 5 ranks; no other style drifts. The saber flow stack (`meleeRework.js:110-118`) is wall-clock keyed but stable here (4000 samples drawn in ms sit at the full 1.25x) | `abilityDps.mjs` sampler swaps `Math.random = base` around `calculateAttackDamage` (restored in `finally`); a global seeded `Math.random` (mulberry32 2024) covers the rig, restored before writing. Two fixed runs: byte-identical. Also `abilityDpsSummary.mjs` now splits on `\r?\n` (a CRLF checkout made every 60 s column `NaN`) |
| 2.4a | `enemyDatasets.mjs` `nativeLevels` scans only classic `ENCOUNTER_TABLES` ("0..18"), so DEX tables are missed and "monsters stop at level ~21" may be false (Lv 26 Lysandus #275, Lv 22 Fire Daemon #276) | **PARTIAL** | script + read. The tool scanned all 45 classic tables (not 0..18). DEX is on by default (`modSettings.js:1142-1147` `Enabled: true`; MUDEX latched with Meaner Monsters) and `dexInstall.js:146-148` registers its tables on the encounter door (`encounterTableDoor.js:14-34`), so live dungeons/climates 0..37 draw from 90 DEX/MUDEX tables, not the classic ones. Fire Daemon #276 (lv 22) is in 4 MUDEX tables (DesTemple Medium/Hard, Coven Daedra, VolcanicCaves Fire): live cap is **22**, not 21. Lysandus #275 (lv 26) is in **no** encounter table, only DEX's quest-foe list (`dexInstall.js:149`): not a random spawn. Bigger effect the spec missed: DEX/MUDEX tables put lv 15-22 monsters in slots 0-5 (e.g. `MUDEX_Laboratory_Undead` slot 1 Ancient Lich, `DefaultVampireHaunt` slot 1 Ancient Vampire, `MUDEX_DesTemple_Hard` slot 4 Daedra Lord), so 22 lv>=15 monsters are native from encounter level 1 | `nativeLevels` now scans `encounterTableChoices(i)` for every index (the live door's alternatives; classic with `--vanilla`). Native pool at L1 grows 34 -> 89 types; see corrections |
| 2.4b | `catch { career = null }` silently resets Speed to 50 and wipes resistances when ARENA2 is missing | **CONFIRMED** (latent: committed data was made with ARENA2) | script: with a bad path all 48 classic monster loads throw ENOENT (swallowed) and all 19 class careers return `null` silently; with ARENA2 present all 112 load. Committed `enemies.csv` has Daedra Lord Speed 120, so it was not affected | ARENA2 from `--arena2`, else `$ARENA2_PATH`, else `../bunnyfall-data/ARENA2`; a missing directory or a `null` career throws. The enemy-equipment `catch` now records and prints failures (none occur) |
| 2.4c | raw `career.speed` (120 on Daedra Lord #31 / Ancient Vampire #30) fed to `swingsPerMin`, while all four live hosts pass `liveStat(e, 'speed')` (<= 100); ENM-01 quotes 98.3 swings/min vs a live max 75.3 | **CONFIRMED** for the tool; numbers **PARTIAL** | read + script. Live hosts: `cityGuards.js:201`, `exteriorFoes.js:370`, `dungeonContext.js:1605`, `:1691`, all `liveSpeed: () => liveStat(entity, 'speed')`. `liveStat` clamps to `100 + statMax` (`statMods.js:47`); enemies never get `statMax` (only Firmament / Mace of Molag Bal on players), so live enemy Speed <= 100. Only #30 and #31 have career Speed > 100. In `enemies.csv` the effect is Daedra Lord L40 75.4 -> 67.6 swings/min, Ancient Vampire 73.6 -> 65.3 (none at L20: the timer dominates). The 98.3 figure is not from this script: it is the hypothetical Speed-120 row of `enemyAnalysis.mjs`'s cadence grid at L45, which ENM-01 quotes as "up to 4.6x"; the live ceiling is the Speed-100 row, 75.3 at L45 = 3.5x | `speed` column = `liveStat(e, 'speed')` of the minted entity; new `careerSpeed` column keeps the raw value. `enemyAnalysis.mjs` not edited (not in my file list): its Speed-120 grid row should be labelled unreachable |
| 2.4d | `mkPlayer` misses the melee rework and `rriAnimTimeOverride` | **PARTIAL** | script. `meleeRework.js` was not loaded: the Longsword's straight-blade steady floor (`meleeRework.js` `melee-steady`, roll floored at 1/3 of the range) was missing, `playerDealtPerSwing` +3..+13% once loaded. `rriAnimTimeOverride` has no hook here: the script never computed a swing time, it divided by a constant `PLAYER_SWING_S = 1.1`. That constant is the real error: the production PlayerWeapon machine with RRI anim time measures 1.104 / 1.021 / 0.917 / 0.833 / 0.833 s at ref levels 1/10/20/30/40 (RRI itself moves it only -2..+8% vs classic anim time), so TTK at L30-40 was 1.32x too long | imports `meleeRework.js`; new `playerSwingPeriod.mjs` measures the period with `ablRig.mjs swingPeriod` + `registerMeleeWeaponAnimTime(rriAnimTimeOverride)` in a child process (ablRig's RRI/heavy-gear installs must not touch enemy equipment rolls); new `playerSwingS` column. Two runs (DEX and `--vanilla`): byte-identical |
| 2.6-2a | `itemProgression.mjs` uses an illegal Daedric `craftMods.h = 40`; lawful is `h = 15` (16 blended) | **PARTIAL** | script (new `craftCeiling.mjs` walks every lawful pick set of the production craft law: `craftLaw.js:146-159` `craftModsOf` / `craftModRange`, swing `CRAFTWORK_SWING` 40 / `CRAFT_SWING` 20, `profCraft.js:430`). +40 is the swing, reachable only by steep-lean metals (steel); a Daedric plan tops out at **h +18 on every weapon form** (+9 outside Craftwork), **+15 on plate** (+8), +16 on round/kite/tower shields (+8). So 15 is right for the armour rows; the weapon rows' lawful top is 18, not 15. `productRecord.js:53 modsOk` still accepts any value up to 40 (that is EQP-01's forged path) | weapon rows 6c/6d/6e use h +18, armour rows 3/3b use h +8 / +15, both read from `craftCeiling.mjs`. Deterministic (two runs identical). Old/new in corrections |
| 2.6-2b | `maxHitChain.mjs:52` uses the same illegal `craftMods.h = 40` | **REFUTED** | read + script: today's `maxHitChain.mjs` has no `craftMods` anywhere (`git log -S craftMods` on the file: none); its weapons are plain `createWeapon` rolls via `ablRig.mjs makeWeapon`. Both modes are already deterministic (two runs each, byte-identical) and reproduce ABL s.3 exactly (104.07x offline, 11.95x online) | none needed |
| 2.6-2c | `bossDatasets.mjs` row "Sifrit (elite dungeon hall)" (5,375 HP) is dead code | **CONFIRMED** (normal play) | read: `edFoes.js:24-36 edFoeStood` applies `ED_SIFRIT_HEALTH_MULT` 1.25 / `ED_SIFRIT_DAMAGE_MULT` 1.6 only to a Sifrit stood in a non-court elite dungeon, but `edFight.js:142-145` opens a rift to her court once the hall is cleared whenever `deps.portal` exists, and the only caller (`world.js:7175-7180`) always passes it (`worldModes.js:13628 sifritPortalOpen`); in the court `edFoeStood` skips the multipliers (`court` flag). Only a staff spawn of #3072 inside a hall reaches the branch | 16 hall rows removed (133 rows left, nothing else changed), comment in the script says why. Deterministic. ENM s.4 boss table row "Sifrit, elite dungeon hall" should go (or read "staff spawn only") |
| 2.6-1a | `staEhp.mjs` default `--n` should be 2000 to match the committed CSVs | **CONFIRMED** | script: `--n 2000` reproduces both committed `sta_ehp_*.csv` byte for byte; the old default 3000 changes `sta_ehp_physical.csv` (magic is exact, n-independent) | default `--n 2000`; output unchanged, two runs identical |
| 2.6-1b | `ARENA2_PATH` not read and missing data falls back silently (enemyDatasets, staEhp, scripts I touch) | **CONFIRMED** for `enemyDatasets.mjs` (silent, see 2.4b); **PARTIAL** for `staEhp.mjs` (no env var, but a missing ARENA2 already threw ENOENT from `characterScaling.mjs loadCareer`, not silent) | read + script | both read `--arena2`, else `$ARENA2_PATH`, else `../bunnyfall-data/ARENA2`, and stop with a named error when the directory is missing. The other scripts I touched (`abilityDps`, `meleeCore`, `itemProgression`, `maxHitChain`, `bossDatasets`) read no ARENA2 file |
| 2.5a | `meleeCore.mjs makePlayer` leaves `p.skills` undefined | **PARTIAL** | read + script. Skills are set through `skillOverrides`, which short-circuit `skills.js:62-74 skillValue` (no `masterCappedSkill`, no `effectiveSkill` soft cap), so every core reader gets the listed value: the grid's skill axis is *effective* skill, and its 140 is the effective ceiling (`effectiveSkill(200)` = 140; a raw 140 is only 112). Raw-skill readers (`skillSoftcap.js:172 climbedSkill` -> `weaponMastery.js weaponClimb`, master/martial checks) are online-only or layers the grid leaves off, so the undefined array changed no number: after mirroring the overrides into `p.skills`, `melee_core.csv` and `melee_enemy_to_player.csv` are byte-identical | `p.skills` mirrors the overrides; header comment states the effective-skill meaning. MEL s.4 note "140 is an effective 140, what an online climb past 100 gives" should read "effective 140 = raw 200 (the hard cap); a raw 140 is effective 112" |
| 2.5b | `strength` excluded from the stat-max overrides while `luck` gets a fabricated `statMax` | **PARTIAL** | read + script. `over` was built from `statsO` only, so a `str` > 100 would clamp at 100; no call in the grid passes `str` > 100 (grid tops at 100) and the probes that go past 100 put strength inside `statsO` (`naturalResist`), so no output was affected. The luck `statMax` is the mechanism Firmament itself uses (`firmamentPowers.js:58-61` writes `stats` + `statMax`), but its lawful size is +15 (`firmamentLaw.js statDef` max 15): `critVsLuck` rows at luck 124-200 probe the formula, not reachable stats (Fortify with `combatPercent` can still lift a live stat past the cap, `statMods.js:48`; reachability belongs to XV-B / MEL-05) | `over` now reads the final `stats` (strength included); `critVsLuck` rows carry `lawful` (luck <= 115) |
| 2.5c | `class_daedric` keeps `armorValues` 60 instead of -5 (no `updateEquippedArmorValues`) | **CONFIRMED** (no number moved) | script. `makeFoe` dressed the plate but left `armorValues` 60. The live class path is `enemyEquipment.js:142-162 enemyArmorValues` (100 - 5 x value, capped at 60, boots skipped): daedric gives [-5 x6, 60 feet], chain stays 60. PCAAO, the live core, ignores it (`pcaao.js:218` flat 60 for class foes); only `coreCompare`'s classic column reads it, and its one class_daedric row (Claymore, skill 100, STR 100) sits on the 97% to-hit clamp either way (classic_hit 0.973 before and after) | `dressArmor` sets class foes' `armorValues` with the production `enemyArmorValues` |
| 2.5d | Speed pinned at 50 across the grid; SPD 50 -> 100 adds +59% Longsword DPS under RRI | **PARTIAL** | script (new `melee_core_speed.csv`, 1,184 rows: 18 weapons + hand-to-hand x steel/daedric x skill 50/100 x STR 50/100 x {monster av0, daedric class} x SPD 50/80/100/115). Real and large, but not +59% for the Longsword: daedric Longsword +51.0% (skill 50, STR 50) and **+44.4%** (skill 100, STR 100) at 60 fps (+49..51% nominal). Over every cell: x1.19 / **x1.54** median / x1.81 (dagger and hand-to-hand gain most, +58..77%). SPD 100 -> 115 adds only ~1% (RRI anim time stops at 100; only the to-hit term `(speed diff)/8` keeps growing). `swingPeriod` also ignored the player's stats (it was passed a literal 50) | `measure` takes `speed`, sets it on the player and feeds `liveStat(player, 'speed')` to `swingPeriod` (as `PlayerWeapon` does); the main grid stays SPD 50 and is byte-identical; the Speed axis goes to `melee_core_speed.csv` and `melee_core_summary.json speedAxis` |

## Corrections for the lead (old -> new; area notes not edited)

### ABL section 2 table (`work/ABL-abilities.md` s.2), from `abilityDpsSummary.mjs` on the seeded data

Only the flail moved, and only where the flail was the max style; medians and minima are unchanged. The old maxima were one
draw of the whip noise (run-to-run spread on flail rows: up to 13% on `sustainedGainDps`, 2% on `rotation_dps`).

| Rank | Column | Old (committed) | New (seeded) |
|---|---|---|---|
| 50 | 5 s max / 15 s max | 1.92 / 1.66 | 1.91 / 1.55 |
| 75 | 15 s max | 2.07 | 2.03 |
| 100 | 5 s / 15 s / 60 s / 60 s cancel max | 2.46 / 1.82 / 1.70 / 1.76 | 2.43 / 1.81 / 1.69 / 1.73 |
| 130 | 5 s / 15 s / 60 s / 60 s cancel max | 2.48 / 1.83 / 1.71 / 1.76 | 2.45 / 1.82 / 1.70 / 1.73 |
| 100 hero | unlock-50 sustained gain max | 10.37 | 10.38 |

Text answers in ABL s.2 (+22% .. +43%, 2.0x burst, capstone +6..+15%, per-ability medians) are unchanged.

### ENM (`work/ENM-enemies.md`), from the regenerated `enemies.csv` / `enemies_vanilla.csv` and `enemyAnalysis.mjs`

- **ENM-01**: "up to 4.6x" / "98 at L45 for Speed 120" -> **3.5x, 75.3 swings/min at L45** (Speed 100 is the live
  ceiling: `liveStat` clamps career Speed 120 to 100 on all four hosts). s.2.3 table Daedra Lord L40 75.4 -> **67.6**
  swings/min, dps 12.5 -> **11.2**, TTD 33 -> **36.6** s; Ancient Vampire 73.6 -> **65.3**, dps 6.5 -> **5.8**. s.2.1
  grid: the Speed-120 row is unreachable by any live enemy (keep it only as a "what if"). s.3 "66-75 swings/min" ->
  **65-68**. Severity unchanged (the level term still drives 21 -> 75 swings/min).
- **ENM-02**: "Monsters stop at level ~21" -> **22** (Fire Daemon #276 in four MUDEX tables). Vengeful King Lysandus
  #275 (lv 26) is quest-foe only, never a random/dungeon-table spawn. The rest of ENM-02 holds.
- **ENM 2.2 native-pool table and ENM-03**: the old table pooled the classic tables, but DEX (on by default) serves its
  own 90 tables for indices 0..37. Live tables put 22 monsters of level 15-22 (Ancient Lich, Daedra Lord, Lich, Ancient
  Vampire, Vampire, Orc Warlord, Daedroth, Gloom Wraith, Fire Daemon, ...) in slots 0-5, so all are native from
  encounter level 1 in some dungeon types (e.g. `MUDEX_Laboratory_Undead`, `DefaultVampireHaunt`, `MUDEX_DesTemple_Hard`,
  `MUDEX_Crypt_Lich`). ENM-03 ("low-level death traps", lv 8-10 monsters at L1) understates this under DEX: in those
  dungeons a level-1 party can draw a lv 20-21 Lich (L1 cost of a kill: Ancient Lich 2913x the reference HP, TTD 1.7 s).
  Suggest ENM-03 medium -> high, with "DEX/MUDEX tables" added to its systems. (Pooled union of every dungeon type:
  each dungeon picks one table, so per-dungeon exposure is lower than the pool suggests.)

  | encL | n types old -> new | median HP | median TTK s | median TTD s | median kill cost %HP |
  |---|---|---|---|---|---|
  | 1 | 34 -> 89 | 19.5 -> 39.7 | 7.5 -> 25.8 | 23.5 -> 16.8 | 43.0 -> 108.2 |
  | 10 | 50 -> 103 | 64.9 -> 57.7 | 11.3 -> 9.3 | 38.8 -> 39.6 | 27.2 -> 23.2 |
  | 20 | 44 -> 99 | 99.6 -> 76.1 | 7.7 -> 4.3 | 76.7 -> 104.5 | 10.3 -> 3.7 |
  | 30 | 44 -> 99 | 115.4 -> 76.6 | 6.7 -> 3.3 | 181.7 -> 255.0 | 3.4 -> 1.3 |
  | 40 | 44 -> 99 | 139.0 -> 77.0 | 7.7 -> 3.3 | 208.0 -> 277.2 | 3.7 -> 1.4 |

  The tool-only part (same classic tables, `--vanilla`): median TTK 7.8 / 10.2 / 7.5 / 6.3 / 7.4 s ->
  7.3 / 8.9 / 6.0 / 4.6 / 5.4 s and kill cost 49.0 / 23.9 / 7.8 / 3.9 / 4.4% -> 45.2 / 20.4 / 6.2 / 2.9 / 3.2% at
  L1/10/20/30/40 (swing period 1.1 s -> measured 1.10 / 1.02 / 0.92 / 0.83 / 0.83 s, plus the Longsword steady floor).
- **ENM s.2.3 rows** (L40): Ancient Lich TTK 14.3 -> 10.5 s, cost 72% -> 53%; Daedra Lord cost 49% -> 32%; L20 top
  of `enemyAnalysis.mjs` ranking: Ancient Lich cost 341.8% -> 272.2%, Daedra Lord 174.7% -> 140.5%.
- **ENM s.2.4 variants** (Daedra Lord L40): every dps x0.896 and TTD x1.116 (plain 12.5 -> 11.2 dps, 32.8 -> 36.6 s;
  elite in wild ring 4: 300 -> 269 dps, TTD 1.4 -> 1.5 s). HP columns unchanged.
- `gapAllies.mjs` (XV-T1's file) reads `enemies.csv` reference columns; its output was not regenerated by me.

### EQP s.3 ladder (`work/EQP-equipment.md`), from the regenerated `item_progression.csv`

| Row | Old | New |
|---|---|---|
| 6c Dai-katana crafted Masterwork (h +40 -> +18) | 43.34 (3.94x) | **40.22 (3.66x)** |
| 6d Dai-katana crafted Masterwork + heirloom ("best legit pre-blow") | 49.28 (4.48x) | **45.36 (4.12x)** |
| 6e Dai-katana crafted Rare + heirloom | 45.88 | **42.36** |
| Longsword 6c / 6d / 6e | 33.1 / 37.0 / 34.65 | **30.28 / 33.44 / 31.5** |
| Defense: crafted Daedric chest h +20 / +40 | 125 / 145 | **h +8 / +15: 115 / 120** |
| + legendary armour line 20 / + heirloom gen 5 / + Malacath 2pc | 165 / 175 / 180 | **140 / 150 / 155** |

Steps 6, 7, 8, 9, 10 and the forged rows are unchanged (they do not use crafted pieces). Line 85 "craftMods h/t/l/a each
+-20 (+-40 craftwork)" is the swing; add "a Daedric weapon reaches h +9 / +18, Daedric plate +8 / +15". 6d stays the
best legitimate pre-blow value (45.36 > step 6's 44.21). MEL-01 (hardened plate falls off the PCAAO rows from h +3) is
still reachable with the lawful +8 / +15.

### MEL (`work/MEL-core-melee.md`)

- **No MEL headline number moves from the 2.5 fixes** (the later RRI install moves a few; see Follow-up). `melee_core.csv` (21,720 rows) and `melee_enemy_to_player.csv` are byte-identical
  after the fixes; `melee_core_probes.json` only gains the `lawful` flag on `critVsLuck`; MEL-01..MEL-16 numbers stand.
- s.4 model notes: "140 is an effective 140, what an online climb past 100 gives" -> "skills are effective values; 140
  is the effective ceiling (raw 200; a raw 140 is effective 112, `skillSoftcap.js effectiveSkill`)". MEL-16's "+53% at
  140" is therefore a raw-200 hand-to-hand player.
- Add to s.4: every table is **SPD 50**. A Speed-100 player swings 1.19-1.81x faster-in-DPS (median x1.54; daedric
  Longsword x1.44 at skill/STR 100, x1.51 at 50/50; dagger x1.58-1.73; hand-to-hand x1.57-1.77) and SPD 115 adds ~1%
  (`melee_core_speed.csv`, `melee_core_summary.json speedAxis`). Ratios between weapons inside one table are unaffected
  only to first order: fast weapons (dagger, hand-to-hand) gain more from Speed than two-handers (MEL-16's hand-to-hand
  lead grows at SPD 100: 43.19 vs Longsword 32.73 dps at skill/STR 100, daedric, av0).

## Observations outside the spec's claims (not fixed, for the lead)

- `ablRig.mjs` (shared by `abilityDps`, `abilityCatalogue`, `maxHitChain`) never registers RRI's melee anim time,
  which the live game does (`rrInstall.js:97`, `rriInstall.js:46`). Measured on the ref builds: plain Longsword period
  1.125 / 1.000 / 0.875 / 0.771 s without vs 1.104 / 1.021 / 0.917 / 0.833 s with it (L1/10/20/30, -2..+8%). ABL's
  ability-vs-swing ratios use the same rig on both sides, so they move little; absolute ABL DPS at high Speed are up to
  8% high. Changing `ablRig.mjs` would move every ABL number, so it is left for a decision.
- `bossDatasets.mjs` keeps `SWING_S = 1.1` to turn per-hit caps into DPS ceilings; the live period at the L20-40 ref
  builds is 0.92-0.83 s (`playerSwingPeriod.mjs`), so capped boss TTKs (staff mini-boss "104-121 s", Sifrit 43/hit) are
  1.2-1.32x long for those builds. Not changed (the spec did not claim it; it moves ENM-07's numbers).
- `enemyAnalysis.mjs` (consumer, not edited) splits CSV lines on `\n` only and its cadence grid has the unreachable
  Speed-120 row (see ENM-01 above).

## Determinism and status (all checked 2026-11-30)

Each regenerated output was written twice and compared byte for byte: `ability_dps.csv`, `rotation_dps.csv`,
`enemies.csv`, `enemy_variants.csv`, `enemies_vanilla.csv`, `enemy_variants_vanilla.csv`, `melee_core.csv`,
`melee_core_speed.csv` (new), `melee_core_probes.json`, `melee_enemy_to_player.csv`, `melee_core_summary.json` (old keys
unchanged, `speedAxis` added), `item_progression.csv`, `bosses.csv`, `sta_ehp_physical.csv`, `sta_ehp_magic.csv`
(unchanged from the committed files), and the `maxHitChain.mjs` stdout in both modes. `npx eslint tools/combatAudit/`
is clean. New helpers: `tools/combatAudit/playerSwingPeriod.mjs`, `tools/combatAudit/craftCeiling.mjs`.
Shared-helper note for XV-T1 / XV-B: `meleeCore.mjs makePlayer` now also sets `p.skills` (`benchmarks.mjs` overwrites it,
so nothing changes there), and `makeFoe('class_*')` sets live `armorValues` (PCAAO ignores them for class foes; only a
classic-core comparison would move).
STATUS: DONE (first pass). Follow-up below supersedes the ENM/ABL/MEL numbers above where they differ.

## Follow-up 2026-11-30 (coordinator items after the first report)

Applied in place in `work/ENM-enemies.md`, `work/ABL-abilities.md`, `work/EQP-equipment.md`, `work/MEL-core-melee.md`
with `Corrected 2026-11-30 (cross-validation): ...` lines (ENM-03 also `Reclassified ... medium -> high`). Every
regenerated output below was written twice and compared byte for byte; `npx eslint tools/combatAudit/` clean.

| # | Item | Done | Old -> new (final) |
|---|---|---|---|
| F1 | `ablRig.mjs` installs RRI swing timing as the game does | `ablRig.mjs` now runs `installPcaao()`, `installRoleplayRealismItems()`, `installRoleplayRealism()` (boot order, `shared.js:733-734`; RR's anim-time wrapper defers to RRI's), so swings get RRI's anim time, template patches and weapon damage override. `abilityDps.mjs` / `maxHitChain.mjs` no longer re-run `installPcaao()` (it would replace RR's archery hooks). Regenerated `weapon_abilities.csv` (67 rows moved), `mastery_abilities.csv` (39), `ability_dps.csv`, `rotation_dps.csv`; `maxHitChain` and `ablChainCancel` stdout | rank-100 Longsword swing 0.604 -> 0.687 s. ABL s.2 rank 100: 5 s 1.71/2.00/2.43 -> 1.71/**2.20**/2.63, 60 s 1.19/1.42/1.69 -> 1.23/**1.50**/1.86, cancel 1.25/1.48/1.73 -> 1.28/1.55/1.91, capstone-only 1.06/1.08/1.14 -> 1.07/1.10/1.18. Max hit 104.07x -> **104.59x** (4963.4 -> 4766.8); online Blackjack chain 11.95x -> 11.88x. ABL-04 King's Measure chain -0.72 s -> -0.55 s; ABL-09 Vault Strike 0.82 -> 0.87, Dancing Route 0.92 -> 0.95, Falling Moon 1.01 -> 1.14 (drops off the list), Staff Jab 0.52 -> 0.66. Ranged rows unchanged |
| F2 | `bossDatasets.mjs` uses the production swing | per-hit caps convert at the L30 reference player's measured swing (0.8333 s, `playerSwingPeriod.mjs`) instead of 1.1 s | ENM-07: staff mini-boss capped TTK 100-157 s (cited 104-121) -> **76-89 s** (119 s for 8 on the x10 Orc Warlord, cap 1); Daedra Lord x10 104-117 -> 79-89 s; Sifrit outdoors 110 -> **83 s**, ceiling 39 -> 52 dps; court n=1 at 110 dps 55 -> 42 s. Every capped row x0.76; the finding stands. SIM-01: no change (its numbers come from `benchmarks.mjs`, which already uses production swing periods) |
| F3 | `enemyAnalysis.mjs` Speed-120 row | dropped with a comment why (live Speed <= 100); CSV split now `?
` | grid loses the 73.5 / 98.3 row |
| F4 | `enemyDatasets.mjs` (consistency with F1) | also installs RRI + RR before DEX, as the boot does (player weapon damage override; RRI enemy kit under `--vanilla`) | ENM 2.2 final (DEX tables): L1 n 89, TTK 27.2 s, cost **113.8%**; L10 25.0%; L20 3.9%; L30 1.5%; L40 1.5%. Classic only: 54.7 / 21.1 / 4.5 / 1.7 / 2.0%. Daedra Lord L40 cost 49% -> 33%, Ancient Lich 72% -> 54% |
| F5 | `meleeCore.mjs` RRI install (XV-T1 note) | replaced the hand-picked RRI registrations with `installRoleplayRealismItems()` + `installRoleplayRealism()` after `installPcaao()`; DEX left out (player-side grid) | RRI template patches change weights of 116/117/121/123/124/126; per-hit damage unchanged; swing periods move for 4 weapons: Warhammer steel mid build 1.250 -> 1.333 s, dps **6.46 -> 6.06** (first -> fourth in MEL 4.1); end build Shortsword 23.55 -> **25.69** (plate 7.90 -> 8.62), Wakizashi 24.82 -> **22.75** (plate 8.40 -> 7.70). Enemy -> player class foe 145 now uses RRI's kit: 10.32/8.80/8.88/7.89/6.90/3.59 -> 9.91/8.05/8.41/7.69/6.63/3.58 per attack, hit 95-97% -> 90-92%. `coreCompare` classic column (not cited in MEL) moves: class_daedric Claymore 0.973/29.29 -> 0.683/20.38, class_chain Warhammer 0.964/20.81 -> 0.883/18.49 (armorValues fix + RR's stock-core `calculateWeaponToHit`). Speed axis median 1.536 -> 1.525. MEL-01..16 headline numbers unchanged (MEL-16: hand-to-hand still beats 12/18 daedric weapons) |

Final ENM/ABL/EQP/MEL numbers are the ones written into those notes; the first-pass correction sections above are kept
for the record. `gapAllies` not touched (reads `enemies.csv`; its reference columns are stale until its owner reruns it).
Shared-helper effect: `benchmarks.mjs`, `xvBenchProbe.mjs`, `xvOver100.mjs` import `meleeCore.mjs`, so they now also
get the RRI/RR installs and patched templates; their owners should rerun before quoting swing-period numbers.
