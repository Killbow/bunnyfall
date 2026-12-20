# R7 progress: Phase 4 cleanup, ENM-17, MEL-20 mirror, stale cards

Stack (each PR on the previous branch; the first on `combat/integration` `3c5bc5bf84`):
`combat/r7-cleanup` (melee + stats) -> `combat/r7-magic` -> `combat/r7-enemies` -> `combat/r7-ranged` -> `combat/r7-cards`.

## Findings

| ID | Status | What |
|---|---|---|
| MEL-09 | skipped: owner | DFU's own attack box (`WeaponManager.cs:911-916`) is `2 x reach` wide and DFU also gates on the camera view with FOV 60-120 (`SettingsManager.cs:420`), so the FOV-wide arc is DFU parity, not a missing box. A fixed arc (for example FOV 60's) is a feel change for the owner. |
| MEL-12 | fixed (part) | Unused `WEAPON_MIN_DAMAGE`/`WEAPON_MAX_DAMAGE` removed; the dead `pct > 5` bands and the `<=` body-part test in `pcaao.js` cleaned. RR `weaponMaterials`/`weaponSpeed` are shadowed, not dead (live with PCAAO off / RRI weapon balance off): kept. The `> 8000` branch is RNG-11. |
| MEL-13 | fixed | PCAAO reads `isSkeletalTarget` (inside the `isMonster` gate). enemies.csv: DEX Skeletal Soldier L40 player damage per swing 22.81 -> 17.06, time to kill 4.2 -> 5.6 s, kill cost 4.6 -> 6.1% HP. |
| MEL-14 | closed, no change | DFU-faithful (`FormulaHelper.cs:743`, no weapon has 0x10); recorded in code and card. Exempting blunt weapons would be an owner choice. |
| MEL-15 | fixed | Stats card uses each core's own enemy-type term (`pcaaoEnemyTypeMean`, only on a landed blow). No shown number moves (reference foes carry no career). |
| MEL-17 | fixed | Flail whip draws from the attack's `rolls` (`info.rolls`); Saber flow per attacker (WeakMap). golden: meleeCore same. |
| MEL-20 mirror | fixed | `revenantFeud.js` `SILVER_DOUBLED_KINDS` adds the Vampire Ancient (monster kinds only). |
| STA-09 | fixed | Never-enabled mentor scaling removed (mentorMode profile, formulas armour/tail terms, statMods, skills, effects, Firmament `mentoring` status, `_mentor` gates outside abilities); party level kept. `src/combat/abilities/**` still reads `_mentor` (always null): left for r6-3-online. |
| MAG-13 | fixed | One Continuous Damage incumbent per caster; same caster's stronger DoT takes over. Scratch probe: two casters -> 2 entries; weak then strong -> 20/round; strong then weak -> stays 20. |
| MAG-14 | fixed | Transfer Health through `casterDamageScaled`; heals at most the target's remaining health. Probe: damageScale 2 caster, 10-point effect on a 5-health target: hurt 10 -> 20, healed 10 -> 5. |
| ENM-09 | fixed (champion half) | Cromwark keeps a champion mark (`championFactors`); relay `foeHealthBound` stages it (Judge Stalwart 118 -> 354, bound 354). **Relay must redeploy.** Hazard 32-point cap: skipped, owner tuning. |
| ENM-11 | closed, no change | Intended per code and card (`promoteEliteFoe` in place of the dungeon doubling); tuning only. |
| ENM-14 | fixed | Cards: build order (both hosts), Sifrit health/summons; the hero-threat bullet was already closed by R4.3. |
| ENM-15 | closed, documented | Not a defect; telegraph card notes the +5-10%. |
| ENM-17 | closed (D19) | `magic` stays advisory: director comment and court card trap. Harmless: the host's `hurt` reads only the share. |
| RNG-11 | skipped: owner | RR's own C# has the same order (`vendor/roleplay-realism/Scripts/RoleplayRealism.cs:542-545`); the card records it as upstream parity. |
| RNG-14 | fixed (part) | Thunderlock comments (3 hosts, comment-only) and cards fixed; ARROW_FLIGHT_SPEED location fixed. The dev `?exterior` boot's missing `noteShot` left: it would grow `exterior.js`. |

## Cards

Updated: firmament x2, arcane path, school potency, combat formulas, crafting-writs, skill value, martial weapon
scaling, pcaao hit/damage, classic enemy placement, sifrit x2, enemy telegraphs, magic bundles, balance-arc PvP,
spell hand, Slowfall leap, warded blows. New: `melee-rework-weapon-families`. Left for r6-3-online (ability cards):
`combat-abilities-unlocks-combinations-and-racial-traits` (mentored actors), `combat-abilities-autoaim-and-leaps`
(`offsetTechniques`).

## Checks

lint, types, worldBudgetCheck (hosts unchanged: comment edits only), routesCheck, codex:check (0 failures),
vite build: pass. golden `--check`: only enemyDatasets moved (MEL-13), all others same. `cromwarkCombat.test.mjs`
24/24 (new champion bound test). plainText: no new OVER line (the two existing ones are on the base). Browser not
tested here.
