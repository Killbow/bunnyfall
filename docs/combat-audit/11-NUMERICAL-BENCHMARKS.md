# 11 - Numerical benchmarks

Audited tree: `main` @ 66b316864. Every number here is produced by a script in `tools/combatAudit/` that imports the
production modules and installs them the way the game does (PCAAO core with its shipped switches, RRI weapon table and
swing time, the melee rework, swing law). Randomness is a seeded mulberry32. Re-run the commands to regenerate.

## How to read the labels

| Label | Meaning |
|---|---|
| **measured** | The game's own functions rolled every blow, spell, save, DoT tick and hit cap. No formula re-implemented. |
| **composed** | A production roll multiplied by a layer that needs a fully dressed character (item affixes, blow registries). The layer values come from production constants (`BLOW_TOPS`) or from the EQP item ladder (itself measured). These rows are theoretical. |
| **derived** | Arithmetic on measured datasets (stated each time). |

Simplifications common to every table, so they are not repeated: the target stands still in reach (no movement, no
missed approach), no interrupts, no enemy telegraph dodging, a full-health start, missile travel time ignored for
spells. "Representative" foe HP = the native encounter pool median at that level (ENM 2.2). Elite = x5 HP (overworld
elite). Staff boss = Daedra Lord x10 = 1714 HP with `staffBossHit` (1% of max per blow, per fighter). Sifrit (open
world) = 4300 HP per player with `staffBossHit` then `sifritTitanDamage` (2% of max) and her spell-taken 0.5.

## Tools

| Command | Output | What it covers |
|---|---|---|
| `node tools/combatAudit/benchmarks.mjs --n 100` | `data/benchmarks.csv`, `data/benchmarks.md` | 13 builds x 6 tiers + a party of four: DPS over 5/15/60/300 s, max hit, TTK vs representative, elite, staff boss, Sifrit |
| `node tools/combatAudit/meleeCore.mjs` | `data/melee_core.csv` (21,720 cells) | every melee weapon x material x skill x STR x 5 targets |
| `node tools/combatAudit/rangedCore.mjs --n 4000` | `data/ranged.csv`, `data/ranged-summary.txt` | every ranged weapon x material x Archery x draw time |
| `node tools/combatAudit/abilityDps.mjs` | `data/ability_dps.csv`, `data/rotation_dps.csv` | 145 abilities vs plain swings, 1000 fights a cell (offline-only system, see ABL-01) |
| `node tools/combatAudit/maxHitChain.mjs [--online]` | stdout | largest single hit, step by step |
| `node tools/combatAudit/magicSustain.mjs --n=1000` | `data/mage_sustain.csv` | mage damage over 5/15/60/300 s, pool, regen, refunds |
| `node tools/combatAudit/magicSpellmaker.mjs --n=1000` | `data/spellmaker_best.csv` | best legal custom spells, priced by `calculateCastCost` |
| `node tools/combatAudit/itemProgression.mjs --csv ...` | `data/item_progression.csv` | item power ladder, iron to every cap |
| `node tools/combatAudit/staEhp.mjs --n 2000` | `data/sta_ehp_physical.csv`, `data/sta_ehp_magic.csv` | effective health vs real enemies and every element |
| `node tools/combatAudit/characterScaling.mjs` | `data/character_scaling.csv` | HP/MP/fatigue/regen/hit-against by level and archetype |
| `node tools/combatAudit/enemyDatasets.mjs --n 600` | `data/enemies.csv`, `data/enemy_variants.csv` | every enemy at 5 encounter levels, 13 variants |
| `node tools/combatAudit/bossDatasets.mjs` | `data/bosses.csv` | every boss, TTK per DPS band and party size |

## 1. Build x tier: sustained damage (DPS over 60 s)

Source: `benchmarks.mjs`, 100 seeds a cell. Tiers: **new** L1, **early** L5, **mid** L15, **end** L30 (`heroMeasure.buildAt`
stats, weapon metal and skills for the level; no item layers: measured). **opt** L30 online: effective skill 140, stats
100, Daedric, *composed* realistic layers (items x1.41, sigil 12%, sets 30%, loot lines 25%, Firmament 30%, mastery 40%;
casters get the documented online spell kit: power +80, cost cuts 50% and 25%, cast speed +45%, +75 mp, 1% mp a round).
**extreme** L45 online: stats 115, crit 140, *composed* every blow registry at its `BLOW_TOPS` top (x43.18) with items.

| Build | new | early | mid | end | opt | extreme |
|---|---|---|---|---|---|---|
| Pure melee (Claymore) | 2.0 | 5.0 | 15.7 | 35.1 | 253.7 | 4934.9 |
| Pure ranged (Long Bow) | 3.8 | 6.5 | 16.7 | 31.6 | 207.1 | 4006.4 |
| Destruction mage, standard Fireball | 0.1 | 0.5 | 3.3 | 31.6 | 200.3 | 294.4 |
| Destruction mage, custom efficient spell | 0.3 | 1.5 | 9.4 | 64.7 | 578.3 | 883.4 |
| Destruction mage, custom DoT then efficient | 0.3 | 1.5 | 9.4 | **393.6** | **1191.0** | 1758.8 |
| Battlemage (Longsword + custom spells) | 2.0 | 4.5 | 16.8 | 78.8 | 578.3 | 883.4 |
| Tank (Longsword; items only at opt+) | 2.8 | 5.3 | 13.6 | 26.3 | 49.0 | 72.9 |
| Assassin (Dagger, opener backstab + sneak) | 1.6 | 4.2 | 14.0 | 28.9 | 211.2 | 4037.9 |
| Healer (Mace, no layers) | 2.9 | 5.5 | 15.4 | 27.9 | 40.2 | 59.6 |
| Weapon master (Longsword, martial path) | 2.8 | 5.3 | 13.6 | 26.3 | 186.8 | 3148.9 |
| Heavily enchanted (Dai-katana, items only) | 3.3 | 6.3 | 17.7 | 33.1 | 69.3 | 102.5 |
| **Werewolf** (beast form, hand-to-hand) | **20.0** | **22.9** | **33.4** | 48.0 | 67.2 | 99.8 |
| Vampire (Longsword + Blood Fire every 20 s) | 7.0 | 10.0 | 20.3 | 31.0 | 143.3 | 211.9 |
| Party of 4 (melee, ranged, mage, tank) | | | | | 1093.3 | |

Burst (DPS over the first 5 s) differs from the table above only for the assassin (opener: 48.2 at end, 323 at opt,
6223 extreme), the casters (pool front-loaded: end-tier Fireball 72.8 over 5 s vs 31.6 over 60 s and 6.3 over 300 s) and
the vampire (Blood Fire at t = 0). Full 5/15/60/300 s columns: `data/benchmarks.csv`.

### What the table says

1. **Offline at L30, a caster with one custom damage-over-time spell does 11x a Claymore** (393.6 vs 35.1 DPS over 60 s;
   176 vs 35 over 300 s, pool-limited). Standard spells are not the problem (Fireball 31.6); spellmaking is (MAG-01,
   MAG-04). Online with the spell kit the pool limit disappears (MAG section 4: 300 Fireball casts in 300 s).
2. **Below L15 every caster is pool-bound and nearly useless** (0.1-9.4 DPS), while a level-1 werewolf does **20 DPS,
   10x a level-1 swordsman**. Beast form adds +40 STR/AGI/END/SPD and +30 Hand-to-Hand (`lycanthropy.js:35-38`) on top
   of MEL-16 (hand-to-hand already out-scales weapons).
3. **New characters miss almost everything.** Weapon skill 25-30 against an AV0 monster lands 24-25% (MEL 4.3); a
   level-1 Claymore needs 11 s for a 20 HP rat, 52 s for an elite rat-equivalent.
4. **The "battlemage" collapses into a mage.** Whenever magicka allows, the custom spell out-damages the sword, so the
   best rotation is cast-until-empty then swing (end tier: 130.6 DPS for 5 s, 78.8 over 60 s, 36.1 over 300 s).
5. **Tank and healer offence is flat** (26-28 DPS at end, 49-60 at opt/extreme) because they carry no blow layers: every
   multiplicative offence layer is a damage-dealer layer, so the gap opt/extreme is 5-80x.
6. **The opt and extreme columns are dominated by the composed layers**: opt = x3.31 registries x x1.41 items = x4.67 on top of
   skill 140; extreme = x43.18 x x1.41 = x60.9. These numbers are what the caps *allow*, not what a typical player
   has. They show the ceiling is two orders of magnitude above end-game base damage.

## 2. Time to kill

| TTK (s), median of 100 | new | early | mid | end | opt | extreme |
|---|---|---|---|---|---|---|
| Claymore vs representative | 11.0 | 6.9 | 5.4 | 3.7 | 0.27 | 0.27 |
| Claymore vs elite (x5 HP) | 51.8 | 39.4 | 25.4 | 16.2 | 2.3 | 0.27 |
| Mage (DoT + efficient) vs elite | >300 | >300 | 19.9 | **0.2** | 0.2 | 0.2 |
| Werewolf vs elite | **4.9** | 8.3 | 12.5 | 11.9 | 8.4 | 6.7 |
| Claymore vs staff boss (1714 HP, cap 17/blow) | >300 | >300 | 123.4 | 86.2 | **68.9** | **68.9** |
| Long Bow vs staff boss | >300 | >300 | 193.2 | 150.5 | 129.5 | 129.5 |
| Mage (DoT + efficient) vs staff boss | >300 | >300 | >300 | >300 | 87.7 | 85.9 |
| Assassin vs staff boss | >300 | >300 | 135.3 | 82.8 | 60.3 | 60.3 |
| Claymore vs Sifrit open world (4300, caps 43 and 86) | >300 | >300 | 273.4 | 127.8 | 68.3 | 68.3 |
| Party of 4 vs shared elite (toughness 2.5) | | | | | 1.42 | |
| Party of 4 vs Sifrit (17,200 HP, cap 43/blow/fighter) | | | | | 93.2 | |

- **Bosses are timed by their hit caps, not by player power.** From the opt tier on, every build's boss TTK equals
  `HP / cap x attack period`: a x60 extreme Claymore takes exactly as long as the x4.67 opt Claymore (68.9 s). The
  ranking among builds is attack cadence (dagger 60 s, Claymore 69 s, Long Bow 129 s), so slow weapons and casters are
  punished and nothing else matters (ENM-07, ENM-08).
- **A full party is slower against Sifrit than a strong solo player** (93.2 s for four vs 68.3 s solo): her HP grows x4
  while each fighter's cap stays 43.
- **Elites (x5 HP) die in 0.2-3.3 s at the opt tier**, so the elite multiplier has no meaning against a geared player;
  at the new tier a Claymore needs 52 s.

## 3. Largest single hit

| Case | x a neutral plain swing | Source |
|---|---|---|
| Live online: mace, Blunt 200, Cutthroat Blackjack, unaware, behind, Backstabbing 200 | **11.95x** (480.8) | `maxHitChain.mjs --online` (ABL 3) |
| Live: dagger, unaware + back-facing, crit 100, Backstabbing 100 (no registries) | **8.96x** (24.3 -> 218.1) | `meleeCore.mjs` probe `sneakStack` (MEL-03) |
| Benchmarks, assassin opener, extreme layers | 24,477 per hit | `benchmarks.mjs` (composed) |
| Offline with `?abilities`: katana One Perfect Stroke, unaware, behind, Backstabbing 120, Assassin | **104x** (4963) | `maxHitChain.mjs` (ABL 3) |
| Theoretical product of every multiplicative term on one melee blow | **~1,290x** | MEL 2.4 (43.18 x 1.995 x 3 x 2 x 2 x 1.25) |
| Custom Damage Health 100+100/level at L30 | 3,100 expected (1,746 after saves) for 127-180 sp | `magicSpellmaker.mjs` (MAG 3) |
| Custom Continuous Damage, one cast, L30 | 21,634 over 60 s for 106 sp | `magicSpellmaker.mjs` (MAG-04) |
| Crafted Disintegrate, L20+ | kills 64.7% of any non-Sifrit enemy per 24 sp cast | MAG-05 |

## 4. Abilities vs swings (offline system only)

Weapon abilities are not live online (ABL-01). Offline with `?abilities` (1000 fights a cell, fatigue-limited, median of
21 melee styles): rotation / swing-only DPS = 1.27x (rank 25, 5 s), 2.00x (rank 100, 5 s), 1.42x (rank 100, 60 s).
Capstones alone add only 6-15% over 60 s and lose to rank-25 abilities (ABL-08). Damage per fatigue: a plain swing is
2.5-10x more efficient than any ability rotation, but fatigue (6,400-12,800 at 64x scale, 8 per swing) never binds
unless combinations are used.

## 5. Magic sustain

From `data/mage_sustain.csv` (1000 seeds, unkillable WIL-50 target, no regen in combat offline):

| Profile | Rotation | 5 s | 60 s | 300 s (total damage) | casts / sp spent / refunded |
|---|---|---|---|---|---|
| L1 mage | best standard (Shock) | 21 | 21 | 21 | 3 / 132 / 0 |
| L20 mage | Fireball | 358 | 494 | 494 | 11 / 165 |
| L30 mage | Fireball (7 sp) | 600 | 1,871 | 1,871 | 28 / 196 |
| L30 mage | custom DoT once + efficient spam | 4,262 | 23,377 | 53,469 | 16 / 196 |
| L30 online kit | Fireball (2 sp) | 2,195 | 24,696 | 50,658 | 300 / 600 |
| L30 online kit | custom DoT + efficient | 14,465 | 119,615 | 225,614 | 191 / 599 |
| L30 online kit + Soulbinder | Soul Lance spam | 1,523 | 17,105 | 85,104 | 727 / 16,721 / **16,525** |

A level-30 enemy has 54-206 HP (monsters to class foes). One L30 custom DoT cast (106 sp) is worth 100-400 enemy health
bars over its duration. The Soulbinder loop refunds 98.8% of what it spends (MAG-08): effectively infinite.

## 6. Defence and effective health

From `data/sta_ehp_physical.csv` (2000 seeded blows a cell through `pcaaoAttackDamage`) and the STA guard product:

| Tier | Build | HP | Monster hit rate | Class-foe hit rate | EHP vs naked (class foe) |
|---|---|---|---|---|---|
| L5 | light / heavy / mage | 65 / 105 / 49 | 0.42-0.44 | 0.97 | 76 / 146 / 50 |
| L20 | light / heavy / mage / hybrid | 196 / 348 / 127 / 348 | 0.48 | 0.94-0.96 | 244 / 1,006 / 138 / 677 |
| L40 | light / heavy / mage / hybrid | 404 / 706 / 269 / 706 | 0.48 | 0.91-0.97 | 548 / 4,271 / 314 / 2,299 |
| L40 | heavy + every guard registry + evasions | 706 | | | **~88,500** (0.8% of naked damage kept) |

- Hit rate never depends on the build (STA-02): monsters land 48% (the 50% reflex gate x 97%), class foes 91-97%.
  All defence is damage reduction.
- Magic: 50 points of item, set or Firmament resistance make the wearer immune to that element (STA-01); a rolled 45
  line plus Firmament 20 gives total immunity to fire, frost, shock, poison and magic.
- Sustain: Firmament hpRegen 10 alone returns 7.1 HP per 5 s round for the L40 heavy build, which takes 1.95 per class
  foe swing: infinite sustain against anything dealing under ~1.4 DPS after mitigation (STA 4).

## 7. Enemy side

From `data/enemies.csv` and ENM 2 (plain kit, one longsword swing per 1.1 s):

| Encounter level | Median HP | Median incoming DPS | Median kill cost (% player HP per 1v1 kill) |
|---|---|---|---|
| 1 | 19.5 | 1.6 | **43.0%** |
| 10 | 64.9 | 2.8 | 27.2% |
| 20 | 99.6 | 2.7 | 10.3% |
| 30 | 115.4 | 1.7 | **3.4%** |
| 40 | 139.0 | 2.0 | 3.7% |

Enemy swing rate rises with the *player's* level: a Speed-120 enemy swings 21/min at L1 and 98/min at L45 (ENM-01).
Monsters stop at level 21 (slots pinned 14-19 from encounter level 17: ENM-02). The only growth past L20 is class-enemy
HP and that swing-rate bug.

## 8. Simulation findings

These are findings that only appear when systems are combined. They feed the register (`12-BUG-AND-EXPLOIT-REGISTER.md`).

### SIM-01 Boss hit caps make every endgame build's boss time-to-kill identical within its cadence (High)
- Systems: staff mini-boss cap (`eliteFoes.js:207 staffBossHit`), Sifrit caps (`sifritLaw.js:41`), every offence layer.
- Root cause: per-blow caps of 1% (staff) and 1%/2% (Sifrit) of max HP, per fighter, bind for any player above ~40 DPS.
- Expected: boss length tracks player power within a band, with mechanics deciding the rest. Actual: opt (x4.67 layers)
  and extreme (x60.9) Claymores both need 68.9 s for the staff boss; the ranking is blows per second (dagger 60 s,
  Claymore 69 s, Long Bow 129 s, casters 86-126 s because spells take x0.1/x0.5).
- Evidence: `benchmarks.mjs` section 2 table. Verified: script.
- Fix: replace per-blow caps with a per-fighter damage budget over time (the relay bosses' purse, `gateBrain.js:1468`),
  sized from a DPS reference per tier. Regression risk: medium (boss lengths change). Same root as ENM-07/ENM-08.

### SIM-02 Offline L30 casters with one custom DoT out-damage every weapon build 5-11x (Critical, root MAG-01/MAG-04)
- Evidence: 393.6 vs 35.1 DPS (60 s), 176 vs 35 (300 s), elite TTK 0.2 s vs 16.2 s. Verified: script.
- Fix: see MAG-01/MAG-04 (price per-level magnitude by level; price DoT by total ticks). This entry only records the
  cross-build consequence.

### SIM-03 Beast form makes a level-1 werewolf 10x a level-1 fighter (Medium)
- Systems: `lycanthropy.js:35-38` (+40 STR/AGI/END/SPD, +30 Hand-to-Hand and Critical Strike), PCAAO hand-to-hand
  (MEL-16), weapon-skill hit chance at low skill.
- Evidence: new tier 20.0 vs 2.0 DPS; elite TTK 4.9 s vs 51.8 s; still 1.4x at end tier. Verified: script.
- Expected: beast form trades gear and spells for raw power, roughly at parity with a geared fighter of the level.
  Actual: flat +40/+30 bonuses dominate low levels where base values are 30-55.
- Fix: scale the beast bonuses with level (e.g. +10 + level) or cap live stats at the character's own maximum.
  Regression risk: low (few players).

### SIM-04 New characters hit 3-25% of swings; early fights are a miss lottery (Medium)
- Systems: PCAAO to-hit `ceil(1.5 x skill)` with the `-50` adjustment (`pcaao.js:793`, `:255-266`), starting skills.
- Evidence: Longsword skill 25 vs AV0 monster 24.5%, vs AV6 53.9%, vs armoured 3.2% (MEL 4.3); level-1 Claymore 2.0 DPS,
  11 s per rat. Together with ENM-03 (classic tables put level 8-10 monsters in level-1 slots) and ENM-02, the game is
  hardest at level 1 and trivial at level 30. Verified: script.
- Fix: raise the low end of the to-hit curve (for example a skill floor term), not monster HP.

### SIM-05 Hybrid builds collapse into their strongest half (Medium, design)
- Evidence: the battlemage rotation is "cast until empty, then swing" at every tier from L15 (spell damage per action
  exceeds sword damage per action 2-8x), so its DPS is the mage's while magicka lasts and the fighter's after. No
  mechanic rewards alternating. Verified: script.
- Fix: in the reconstruction, give hybrids a reason to alternate (for example spell potency from recent weapon hits)
  only after MAG-01 brings spell damage into the same budget as weapons.

### SIM-06 Party play is slower than solo against the only live boss that scales by party (Medium)
- Evidence: party of 4 at opt kills Sifrit (open world) in 93.2 s; the best solo opt build does it in 59.7-68.3 s.
  `sifritHpFor(n)` multiplies HP by n while each fighter's cap stays 43 per blow, and each extra fighter adds slower
  cadences (bow 129 s, caster 96 s alone). Verified: script (composed layers).
- Fix: with SIM-01's budget model, scale boss HP by party size times the budget, so a party is never slower than its
  fastest member alone.

## 9. Limits of these benchmarks

- Positioning, movement, approach time, enemy telegraphs and dodges are not modelled; real TTKs for melee are longer,
  for ranged and casters at range shorter in risk.
- The composed layers are realistic guesses for opt and exact ceilings for extreme; no single character was dressed in
  real items in the browser. EQP's ladder (`item_progression.csv`) is the measured reference for item layers.
- Werewolf and vampire stat bonuses are applied as the code defines them (beast form only; vampire +20 at night); clan
  Disciplines other than Blood Fire are not simulated.
- Healing per second is not simulated by `benchmarks.mjs`; MAG 3 gives the healing numbers (self Heal 1-2 + 99.5 per 10
  levels: 300 HP for 6 sp at L30; self Regenerate 2,987 HP every 5 s for 23 sp) and STA 4 the regeneration numbers.
- No benchmark was run in the browser. Every number is node-side production code.
