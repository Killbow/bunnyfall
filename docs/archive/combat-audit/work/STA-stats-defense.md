# STA: stats, progression, buffs and defense (investigator notes)

Audited commit: **66b316864** (main, fast-forwarded from a7a848ee4 during the audit). Line numbers are for 66b316864.
Rule kept: no production file changed.

| Artifact | What |
|---|---|
| `tools/combatAudit/characterScaling.mjs` | Builds warrior (CLASS16) / mage (CLASS00) / thief (CLASS10) at L1..50 with production functions (ClassFile, chargen, equipItem, PCAAO, rest.js, levelEven, renown). |
| `tools/combatAudit/staEhp.mjs` | EHP: real enemies through `pcaaoAttackDamage` (seeded), production `savingChance` / `savingThrow` per element, guard ceiling product. |
| `tools/combatAudit/staBuffs.mjs` | Buff / status catalogue and stacking matrix, numbers imported from production constants. |
| `tools/combatAudit/staProbes.mjs` | Seven production probes backing the findings (prints CONFIRMED / NOT REPRODUCED). |
| `docs/archive/combat-audit/data/character_scaling.csv` | 27 rows: 3 archetypes x 9 levels. |
| `docs/archive/combat-audit/data/sta_ehp_physical.csv`, `sta_ehp_magic.csv` | EHP tables. |
| `docs/archive/combat-audit/data/buffs.csv`, `stacking_matrix.csv` | 33 modifier sources, 18 stacking categories. |

Re-run: `node tools/combatAudit/characterScaling.mjs && node tools/combatAudit/staEhp.mjs --n 2000 && node tools/combatAudit/staBuffs.mjs && node tools/combatAudit/staProbes.mjs` (ARENA2 at `../bunnyfall-data/ARENA2`). All four lint clean.

Assumptions in the datasets: PCAAO on (its shipped default, `src/mods/modSettings.js:338`); stats = class base + mean bonus roll 5 + mean chargen pool 10 spent lowest-first, then `ONLINE_BONUS_POOL` 5/level by archetype priority; skills `5L+30` (primary), -10 major, -20 minor, -30 misc, cap 100; HP = expected roll (`(h/2 + h)/2 + hitPointsModifier(END)` per level); warrior plate on heroMeasure's metal ladder + kite shield, thief leather, mage none. **Level is clamped to `LEVEL_CAP` 45** (`src/characters/levelCap.js:2`), so the "50" rows are level 45 with Renown 50.

---

## 1. Attribute and skill effect map

Values at live 1 / 25 / 50 / 75 / 100 / 115 / 140. Live stats are clamped to `100 + statMax` (`liveStat`, `src/characters/statMods.js:46`); `statMax` comes from Firmament positive gains (+15 max, `firmamentPowers.js:61`) and artifact `statMaxMods`. Only ability `combatPercent` fortifies go past it (STA-05). 115 = Firmament ceiling; 140 = only via combatPercent.

| Stat | Consumer (file:function:line) | Formula | 1 | 25 | 50 | 75 | 100 | 115 | 140 |
|---|---|---|---|---|---|---|---|---|---|
| STR | `formulas.js:damageModifier:46` / `pcaao.js:pcaaoDamageModifier:98` | floor((S-50)/5) classic; floor((S-50)/10) PCAAO (doubled 2H, combatStats.js:138) | -5 | -3 | 0 | 2 / 2 | 5 | 6 | 9 |
| STR | `formulas.js:entityMaxEncumbrance:52` | floor(1.5 S) x (1 + weightMult) | 1 | 37 | 75 | 112 | 150 | 172 | 210 |
| STR+END | `statMods.js:maxFatigue:82` | (S+E)*64 (both = v) | 128 | 3200 | 6400 | 9600 | 12800 | 14720 | 17920 |
| STR, END, WIL | `pcaao.js:pcaaoNaturalDamageResistance:743` | 0.002(E-50)+0.001(S-50)+0.001(W-50); C# clamp ±0.2 discarded | END part -0.098 | -0.05 | 0 | 0.05 | 0.10 | 0.13 | 0.18 |
| STR, AGI, SPD, END, WIL, LUC | `pcaao.js:pcaaoShieldBlockChanceCalculation:710` | strong spot base(30..55)+0.3A+0.3Sp+0.3S+0.2E+0.1W+0.1L (deltas from 50) | | | | | | | |
| END | `chargen.js:hitPointsPerLevelUp:118` (permanent END) | roll[h/2..h] + floor(E/10)-5, min 1 | -5 | -3 | 0 | 2 | 5 | n/a | n/a |
| END | `rest.js:healthRecoveryRate:18` | max(1, floor(E/10)-5 + (Medical+60|100)*maxHP/1000) per rest hour | -5 | -3 | 0 | 2 | 5 | 6 | 9 |
| END | `statMods.js:maxBreath:94`; `needs.js:401` exposure | trunc(E/2) | 0 | 12 | 25 | 37 | 50 | 57 | 70 |
| END | `levelEven.js:evenHpFloor:9` (online) | 25+h+(L-1)*max(1, avg+mod) | | | | | | | |
| WIL | `spellcast.js:savingChance:93` | +floor(W/10) to the saving throw, **after** the >=100 immunity test | 0 | 2 | 5 | 7 | 10 | 11 | 14 |
| INT | `chargen.js:defineLiveMaxMagicka:206` | floor(I x mult); mult 0.5..3.0 (`SPELL_POINT_MULTIPLIERS`) | x2: 2 | 50 | 100 | 150 | 200 | 230 | 280 |
| AGI | `pcaao.js:pcaaoStatDiffsToHit:230` | trunc((Aa-At)/4) | -12 | -6 | 0 | 6 | 12 | 16 | 22 |
| AGI | `formulas.js:statsToHit:149` (classic) | trunc((Aa-At)/10) | -4 | -2 | 0 | 2 | 5 | 6 | 9 |
| AGI | `arrowFlight.js:327`, `playerWeapon.js:384` | `offHandToHit(AGI)` off-hand to-hit (ABL/MEL) | | | | | | | |
| SPD | `pcaao.js:pcaaoStatDiffsToHit:230` | trunc((Sa-St)/8) | -6 | -3 | 0 | 3 | 6 | 8 | 11 |
| SPD | `castSpeed.js:speedCastRate:14` | 1+(min(S,100)-50)/200 | 0.755 | 0.875 | 1 | 1.125 | 1.25 | 1.25 | 1.25 |
| SPD | `motor.js:walkSpeed:174` / `runSpeed:179` (Running 50) m/s | (S+base-0.5(100-max(S,30)))/ratio; run x(1.35+Run/200) | 2.94 / 6.12 | 3.54 / 7.09 | 4.43 / 8.10 | 5.38 / 9.11 | 6.33 / 10.13 | 6.90 / 10.73 | 7.85 / 11.75 |
| SPD | `weaponRig.js:204,372,741`, `shieldWidget.js:166` | swing / guard animation speed (MEL) | | | | | | | |
| LUC | `pcaao.js:pcaaoCriticalStrike:280` | crit% = crit/(4 - floor((L-50)/25)) | /6 | /5 | /4 | /3 | /2 | /2 | /1 |
| LUC | `pcaao.js:pcaaoStatDiffsToHit:230` | attacker +trunc((La-Lt)/10); **defender also -round((Lt-50)/10)** (counted twice) | atk -4 / def -9 | -2 / -4 | 0 | 2 / 5 | 5 / 10 | 6 / 13 | 9 / 18 |
| LUC | `hostCombat.js:67,95`, loot `luckMult` | rarity thresholds x clamp(1+(L-50)/100, 0.5, 1.5) (EQP) | | | | | | | |
| PER | `formulas.js:calculateEnemyPacification:480` | + trunc(P/5) or /10 | | | | | | | |

Combat skills (raw 0..100, overcap raw to 200 only for mastered skills with Master Skills on, always on online):

| Skill | Consumer | Formula | 25 | 50 | 75 | 100 | raw 150 (eff 117) | raw 200 (eff 140) |
|---|---|---|---|---|---|---|---|---|
| weapon skill | `pcaao.js:pcaaoAttackDamage:793` | to-hit ceil(1.5 x skill) | 38 | 75 | 113 | 150 | 176 | 210 |
| weapon skill | `formulas.js:calculateAttackDamage` classic | to-hit + skill | 25 | 50 | 75 | 100 | 117 | 140 |
| Critical Strike | `pcaao.js:798-799` | dmg x(1+0.05 trunc(c/5)); to-hit + c/4; chance c/(4-luckTerm) | x1.25, +6, 6% | x1.5, +12, 12% | x1.75, +18, 18% | x2.0, +25, 25% | x2.15 | x2.4, 35% |
| Dodging | `pcaao.js:pcaaoSkillsToHit:238` / `formulas.js:skillsToHit:153` | -trunc(d/2) PCAAO; -floor(d/4) classic | -12 / -6 | -25 / -12 | -37 / -18 | -50 / -25 | -58 | -70 |
| Hand-to-Hand | `formulas.js:handToHandMin/MaxDamage:66-67` | floor(s/10)+1 .. floor(s/5)+1 | 3-6 | 6-11 | 8-16 | 11-21 | 12-24 | 15-29 |
| Medical | `rest.js:healthRecoveryRate:19` | (Medical+60)*maxHP/1000 per rest hour | | | | | | |
| Running | `motor.js:runSpeed:179` | x(1.35 + Run/200) | x1.475 | x1.6 | x1.725 | x1.85 | x1.935 | x2.05 |
| Overcap (any) | `skillSoftcap.js:effectiveSkill:39` | 100 + (raw-100)/4 + milestones (125:+2, 150:+3, 175:+4, 200:+6) | raw 125 -> 108, 150 -> 117, 175 -> 127, 200 -> 140 | | | | | |

Skill-modifier order (`skills.js:skillValue:62`): `effectiveSkill(mentored(masterCapped(raw)))` **then** + enchant + racialOverride (lycanthrope +30) + entity folds (Firmament +15, sets, martial). So live skill can exceed 140 (e.g. 140 + 30 + 15 = 185 to-hit 278 in PCAAO).
Cross-validation 2026-11-30: the enchant and affix layers stack per equipped piece, so lawful gear reaches 975-1,011 in
any skill (STA-14); the Combat skills table above stops at 140 and understates crit, Dodging and hand-to-hand there.

Progression facts (verified in code):
- Classic level = floor((skillSum - start + 28) / 15), clamped to 45 (`advancement.js:169`). Skill-use cost x1.04^level (`skillUsesForAdvancement:42`); past 100 the level factor is frozen at 20 (`OVERCAP_LEVEL_CAP`) and cost x2/x3/x4 per tier (`softcapCostMultiplier`).
- Bonus pool: offline 4..6 rolled once per pending level and persisted; online fixed 5 (`advancement.js:178`, `levelEven.js:5`). Virtue (Oblivion) leveling is offline only (`ONLINE_LEVELING_SYSTEM = classic`).
- Party Honor (new in 66b316864) multiplies every positive skill tally by `1 + 0.5 n` near teammates (STA-06).
- Mentor mode never scales the player (STA-09).

## 2. Character scaling (excerpt of `character_scaling.csv`)

| arch | L | HP offline | HP online (floor + Renown=L) | + max Firmament (75 + 15%) | MP | fatigue | rest HP/h | h to full | PCAAO keep vs iron sword | shield block | hit-against low / high foe (PCAAO, clamped) | classic low / high |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| warrior | 1 | 45 | 45 | 126 | 27 | 7680 | 3 | 15 | 0.83 | 0.36 | 89 / 97 | 41.5 / 60.5 |
| warrior | 10 | 184 | 216 | 319 | 27 | 8832 | 23 | 8 | 0.72 | 0.45 | 97 / 97 | 57.5 / 97 |
| warrior | 20 | 348 | 425 | 555 | 27 | 10112 | 57 | 6.1 | 0.42 | 0.55 | 97 / 97 | 25.5 / 81.5 |
| warrior | 30 | 522 | 654 | 814 | 27 | 11392 | 86 | 6.1 | 0.22 | 0.66 | 97 / 97 | 3.5 / 79.5 |
| warrior | 45(50) | 803 | 1072 | 1285 | 27 | 12800 | 133 | 6 | 0.18 | 0.75 | 97 / 97 | 3 / 96.5 |
| mage | 1 | 31 | 31 | 110 | 130 | 6592 | 2 | 15.5 | 0.98 | 0 | 92 / 97 | 80 / 97 |
| mage | 20 | 127 | 211 | 309 | 168 | 7808 | 22 | 5.8 | 0.92 | 0 | 97 / 97 | 97 / 97 |
| mage | 45(50) | 313 | 596 | 738 | 200 | 9728 | 55 | 5.7 | 0.85 | 0 | 97 / 97 | 97 / 97 |
| thief | 1 | 35 | 35 | 115 | 27 | 6976 | 2 | 17.5 | 0.86 | 0 | 88 / 97 | 64 / 83 |
| thief | 20 | 196 | 272 | 379 | 27 | 9408 | 33 | 5.9 | 0.81 | 0 | 97 / 97 | 97 / 97 |
| thief | 45(50) | 462 | 732 | 894 | 27 | 12800 | 78 | 5.9 | 0.72 | 0 | 97 / 97 | 97 / 97 |

Observations:
- Offline HP ratio warrior:mage at L45 = 2.57; online with Renown 50 and max Firmament it is 1.74 (flat +147 Renown, +75 Firmament, even-HP floor lifting low rollers: mage +283 over its stored max). The online layers compress class identity in HP by a third.
- Raw PCAAO chance to be hit (before the 3..97 clamp) is 105..226 for every archetype from level 5 on; thief with Dodging 100 still sits at raw 117 (STA-02).
- Regen per magic round (5 s real, `CLASSIC_MINUTES_PER_SECOND = 0.2`): Firmament hpRegen 10 = 1% maxHP/round = 12%/min; Hist-Sap 1%/2%; Steadfast 1%; Grit 1%; career regen 1 HP/4 rounds. Only in "made levels" does `regenShare` halve them (`courtRules.js:40`).

## 3. Buff / status catalogue and stacking matrix

Full rows: `data/buffs.csv` (33 sources: magnitude, duration, category, stacking, refresh, max stacks, cap, removal, persistence). Stacking matrix: `data/stacking_matrix.csv`. Key semantics (verified):

- **Recast rule** (`effects.js:renewRounds:255`): a like-kind recast tops rounds up, never shortens, never upgrades magnitude/chance (except power casts for shield/ward chance, `powerMerge:420`). Classic stacked; Bunnyfall renews.
- **Fortify identity** = stat + `settingsKey` (`effects.js:505`): two different spells (different magnitudes/durations) on the same stat stack additively up to 100+statMax (probe: STR 60+30+31 -> 100). Ability `combatPercent` entries are keyed by the percent value, so +8% and +12% stack, two +8% merge, and the sum is applied **after** the clamp (probe: Speed 100 -> 150 with 5 distinct values; STA-05).
- **Held items** never merge (`findInc` returns undefined for `heldItem`, `effects.js:417`): each worn "cast when held" entry stands alone; Elemental Resistance chances from several held items **sum** in `elementalResistanceChance` (`spellcast.js:44`) - classic parity, can reach >= 100.
- **Wards** (absorb/reflect/spell resistance) take the max (`bestLiveChance`), absorption capped at `SPELL_ABSORPTION_CHANCE_CAP`; other absorption sources roll independently after (`absorption.js:46-55`).
- **Shield pool**: one incumbent; recast refills up to `startingShield` (`effects.js:672-675`); damage reaches it after all percentage guards (`playerEntity.js:191`).
- **Survival**: one `survival` entry sums boons (+5 pairs) and penalties; penalties floored at live 5 (`needs.js:211`, `statMods.js:44`). Vampire sun penalty floored at live 1 (`statMods.js:42`). Disease/poison statMods are unfloored and do not check `ended` (`statMods.js:23`): a live 0 kills via `killIfAnyLiveStatZero`.
- **Persistence**: `save.js:211` saves every active effect except held-item and duel entries; racialOverride/infection forced permanent on load (`save.js:495`). On death `reviveForPlay` (`deathRespawn.js:155`) clears only poison / continuousDamage / transferHealth and paralysis / silence / fatigue- and magicka-drains; **shields, fortifies, resistances, regenerate survive death** (STA-08). Death-save and proc cooldowns live in module state on `performance.now()` and reset on reload (STA-07). Firmament / Renown / folds are derived, never saved.

Damage-taken order for an enemy weapon blow on the player (PCAAO on):
1. `pcaaoAttackDamage`: hit roll (clamp 3..97), crit, natural resist, PCAAO shield block (strong/weak spot), armour % reduction, armour pierce.
2. `calculateAttackDamage` tail (`formulas.js:388-405`): `damageScale` -> `foeDamageMult` (blight x1.25, corruption x1.15, multiply) -> mentor (dead) -> `blowTaken` registries (shield-block share 5/8/12/18%, tactics tells) min 1 -> `racialGuardDamage` 15% min 1.
3. `hurtPlayer` (`playerEntity.js:181`): evasions (any one -> 0) -> `playerDamageMods` inside one guard ceiling (Unyielding cap, Bulwark flat, loot/sets/firmament/martial/arcane percentages, floor 0) -> shield pool -> duel spare -> **one-shot guard** (full HP -> 1) -> death saves (Grace, Unbroken / Hour Turns, eg/kt falls) -> health -> Stendarr avoid-death (rank/50 -> 10% HP).

## 4. Effective health

### Physical (`sta_ehp_physical.csv`, n = 2000 seeded blows per cell, PCAAO core only, no guard registries)

| tier | build | HP | monster hit rate | mean dmg/swing | swings to die | EHP vs naked | class-foe hit rate | mean/swing | swings | EHP vs naked |
|---|---|---|---|---|---|---|---|---|---|---|
| early L5 (foe 6) | light | 65 | 0.42 | 2.25 | 28.8 | 86 | 0.97 | 7.25 | 9.0 | 76 |
| | heavy | 105 | 0.43 | 1.75 | 59.9 | 178 | 0.97 | 6.08 | 17.3 | 146 |
| | mage | 49 | 0.44 | 2.78 | 17.6 | 52 | 0.97 | 8.34 | 5.9 | 50 |
| mid L20 (foe 23) | light | 196 | 0.48 | 11.52 | 17.0 | 243 | 0.96 | 8.12 | 24.1 | 244 |
| | heavy | 348 | 0.48 | 4.93 | 70.5 | 1006 | 0.94 | 3.49 | 99.6 | 1006 |
| | mage | 127 | 0.48 | 13.11 | 9.7 | 138 | 0.96 | 9.32 | 13.6 | 138 |
| | hybrid (chain) | 348 | 0.48 | 7.12 | 48.9 | 697 | 0.95 | 5.19 | 67.1 | 677 |
| end L40 (foe 33) | light | 404 | 0.48 | 15.89 | 25.4 | 692 | 0.97 | 8.70 | 46.4 | 548 |
| | heavy | 706 | 0.48 | 5.68 | 124.3 | 3381 | 0.91 | 1.95 | 362.1 | 4271 |
| | mage | 269 | 0.48 | 23.40 | 11.5 | 313 | 0.97 | 10.12 | 26.6 | 314 |
| | hybrid | 706 | 0.48 | 9.49 | 74.4 | 2022 | 0.92 | 3.62 | 194.9 | 2299 |

Hit rate does not move with build at all (monster 0.48 = the 50% reflexes gate x 97%); all defence is damage reduction.

Composite ceiling for the heavy L40 build against the L42 class foe, all outside-ceiling layers at their tops:

| layer | keep | cumulative |
|---|---|---|
| PCAAO armour + shield (measured) | 0.1653 | 0.1653 |
| shield-block share, kite 12% | 0.88 | 0.1455 |
| racial guard 15% (Orc/Dark Elf/Imperial/Khajiit wounded) | 0.85 | 0.1237 |
| every guard registry at its top (`GUARD_LEAST`, verified via `guardRoom`) | 0.1071 | 0.0132 |
| evasion: Raven 15%, Firmament 10%, Bladedancer 1/10, Seer 1/8 | 0.602 | **0.0080** |

-> 0.8% of naked damage, EHP ~ 88,500 (706 HP). The class foe's ~10 naked damage per swing becomes the 1-point floor of `blowTaken` / Bulwark; Firmament and martial/arcane guards can still floor it to 0 (probe `STA-zero-floor`). Before guard registries the heavy L40 build already takes 1.95 per class-foe swing: Firmament hpRegen 10 alone returns 7.1 HP per 5 s round, i.e. infinite sustain against any foe dealing < 7 per 5 s (ENM: attack cadence decides).

### Magic (`sta_ehp_magic.csv`, production `savingChance` + exact expectation over `savingThrow`'s 100 rolls)

Expected share of a harmful effect that lands = (100-s)/100 + 0.105 for save chance s (5..95): s 58 -> 0.525, 78 -> 0.325, 95 (cap) -> 0.155. Immune -> 0.

| race (mid L20, WIL 70) | resist fold | fire | frost | shock | poison | magic |
|---|---|---|---|---|---|---|
| any | none | 58 (0.525) | 58 | 58 | 58 | 58 |
| Breton | none | 58 | 58 | 58 | 58 | 88 (0.225) |
| Breton | Firmament 20 | 78 | 78 | 78 | 78 | **IMMUNE** |
| Nord | Firmament 20 | 78 | **IMMUNE** | 78 | 78 | 78 |
| any | rolled 45 | 95 (0.155) | 95 | 95 | 95 | 95 |
| any | rolled 45 + Firmament 20 | **IMMUNE** | **IMMUNE** | **IMMUNE** | **IMMUNE** | **IMMUNE** |
| any | rolled 45 + Panoply 15 + Firmament 20 | IMMUNE | IMMUNE | IMMUNE | IMMUNE | IMMUNE |

Immortality / infinite-sustain combos found:
1. Total elemental + magic immunity from item/Firmament resist (STA-01).
2. One-shot guard loop + burst heal to full (STA-04).
3. Heavy plate + percentage guards + evasions: < 1% of naked damage; Unyielding caps any single blow (spell or melee, it sits in `playerDamageMods`) at 25% maxHP; with Firmament hpRegen + Hist-Sap 2% + Vigil 20%/60 s + Grace 25%/180 s + Unbroken half damage, a 4-hit kill window has to land inside one regen gap (STA-03).
4. Not found: negative damage (every path clamps at 0: `playerDamageMods:148`, `firmamentDamage:110`, `martialDamageMod:156`), resist > 100 used as a heal, absorption without magicka room (`absorption.js:42` needs free room).

---

## 5. Findings

### STA-01 Item / Firmament / set resistances make a character fully immune to an element or to magic
- Severity: **High**. Systems: saving throw, loot affixes, sigil sets, Firmament, spire vestiges, all enemy spells and DoTs on players.
- Where: `src/magic/spellcast.js:savingChance:91-92`; folds `src/items/lootRarity.js:1639-1644` (RESIST_CAP 45 rolled only), `src/items/sigilSetPowers.js:95-114`, `src/characters/firmamentPowers.js:69`, `src/systems/eliteGates/spireVestiges.js:79`.
- Root cause: `entityResistMod` (sum of every fold's resist, no global cap) is added **before** `if (saving >= 100) return immune`; Willpower and the 5..95 clamp come after. Base 50 + any 50 of fold resist = immune. Classic only reaches 100 through a racial/career Immune flag.
- Expected: per the lootRarity comment ("rolled lines capped at 45 per element never make a body immune") and card `loot-ii-resist-cap-luck-and-wardrobe` ("saving throws clamp at 95"), item resist tops out at a 95 save (15.5% landing). Actual: rolled 45 + any 5 more (Firmament, Ruhn 15-45, Panoply 5-15 all elements, Spellbane) = 0% landing, forever; Breton + Firmament 20 = immune to magic; Nord + Firmament 20 = immune to frost. Firmament text says "% chance to resist" but it is saving-throw points.
- Repro: `node tools/combatAudit/staProbes.mjs` (STA-resist-immunity: resist 45 -> 95, resist 50 -> immune) and `staEhp.mjs` magic table.
- Fix: test immunity on flags only (keep `saving = 100` for racial/career Immune) and add fold resist after the test, so it lands in the 5..95 clamp; or cap the summed fold resist (e.g. 45 total per element across all folds). Correct the Firmament/affix wording.
- Regression risk: Medium - Breton/Nord resistance builds lose immunity; enemy fold resist (revenant `edge.resist`) follows the same path for monsters. Verification: **confirmed by probe**.

### STA-02 Under PCAAO (default) Dodging, Agility, Speed and worn armour do not change how often the player is hit
- Severity: **Medium** (balance / dead stat). Systems: PCAAO to-hit, Dodging skill, AGI/SPD/LUC, armour.
- Where: `src/combat/pcaao.js:pcaaoAttackDamage:793` (1.5 x attacker skill), `pcaaoArmorToHit:213` (player always 100 minus enchant/fold points), `pcaaoSkillsToHit:238` (-Dodging/2), clamp `:255-266`.
- Root cause: attacker chance = 1.5 x skill (100 by L14) + 100 (player armour term) - 50 + stat diffs - Dodging/2. Raw values 105..226 for every archetype from L5 (`character_scaling.csv` toHit*_pcaao). Dodging 100 subtracts 50, AGI 100 vs 50 subtracts 12: still >= 117 raw, clamped to 97.
- Expected: Dodging/AGI are the light-armour defence (skill description, classic gives ~-25 + armour 5/AR point). Actual: 97% hit chance against every build; monster hit rate 0.48 everywhere = reflexes gate x 0.97 (`sta_ehp_physical.csv`). Dodging's only consumers are these to-hit terms (grep `SKILLS.Dodging`).
- Fix (design call, coordinate with MEL): give the player's defence a real term in PCAAO (e.g. target armour term 100 -> 50, or Dodging/1 and AGI/2), or give Dodging a glance/partial-avoid role.
- Regression risk: High (every fight's damage intake). Verification: **confirmed by script**.

### STA-03 `GUARD_LEAST` (10.71%) is not a floor: outside-ceiling reductions stack to 0.8%
- Severity: **Medium**. Systems: powerCeiling, blowTaken registries, racial traits, evasions, Bulwark, Unyielding, shield pools, death saves.
- Where: `src/characters/powerCeiling.js:7`; `src/combat/meleeRework.js:145` (shield-block, blowTaken), `src/combat/abilities/racialIdentity.js:55`, `src/characters/playerEntity.js:139-142` (evasions roll first), `src/items/lootPowers.js:262,270,274`.
- Root cause: only `playerDamageMods` opens the guard ceiling; blowTaken, racial guard, PCAAO armour, evasions and flat/cap powers multiply outside it. Cards (`combat-formulas-and-power-ceiling`) state "10.71% minimum damage taken" while the trap line admits pools/dodges are outside.
- Numbers: heavy L40 vs L42 class foe: 0.1653 x 0.88 x 0.85 x 0.1071 x 0.602 = 0.0080 -> EHP 88,500 from 706 HP; every landed blow ~1 damage. Unyielding also caps spells.
- Fix: route shield-block share, racial guard and evasion through `guardRoom` registries (or a second composite ceiling, e.g. total outside-ceiling keep >= 40%), and treat evade as a guard share. Update the cards' "minimum damage" wording.
- Regression risk: Medium (high-end tanks get squishier). Verification: **computed from production measurements + guardRoom**.

### STA-04 The one-shot guard has no cooldown: any lethal foe blow from full health leaves 1 HP, every time
- Severity: **Medium**. Systems: `hurtPlayer`, all heals.
- Where: `src/characters/playerEntity.js:hurtPlayer:202-208`.
- Root cause: condition is only `health >= maxHealth && foe blow`. No cooldown, no damage size limit, no "once per fight".
- Expected: anti-one-shot safety (classic has none). Actual: probe 50/50 survivals against a 10,000-damage blow. Any build that can return to full HP between enemy blows (Heal spells/potions, morph heal, Grace's 25%, kill heals at low max HP) never dies to single big hits (bosses, Disintegrate-like melee, falling? only foe blows).
- Fix: add a cooldown (e.g. 30-60 s real) and/or require damage <= 3 x maxHealth.
- Regression risk: Low. Verification: **confirmed by probe**.

### STA-05 Ability `combatPercent` fortifies stack by distinct percent value and bypass the attribute cap
- Severity: **Low-Medium**. Systems: abilities self-effects (ABL), liveStat.
- Where: `src/magic/effects.js:505-508` (settingsKey = `combatPercent:N`), `src/characters/statMods.js:32-48`.
- Root cause: identity keyed by value: +8% and +12% are two entries, two +8% merge; `liveStat` adds `ordinary * sum(pct)` after the `100 + statMax` clamp.
- Numbers: probe Speed 100 + {8,12,14,10,6}% -> **150**; a second +8% merged. Sources: rally 8, milestones 8/12/10, volley 10/14, racial 6 (speed/strength/endurance).
- Fix: key by stat and take the max (or cap the summed percent, e.g. 15%).
- Regression risk: Low. Verification: **confirmed by probe**.

### STA-06 Party Honor multiplies skill XP up to x4.5 with no cap
- Severity: **Low-Medium** (progression pace). Where: `src/party/honorLaw.js:7`, `src/characters/skills.js:tallySkill:103-117`, `src/party/partyWorld.js:205`.
- Numbers: `1 + 0.5 n`, n up to PARTY_MAX-1 = 7 -> x4.5; probe: 10 uses -> 45 counted. Applies above 100 too (after challenge/spam weighting, so spam limits do not see it). Card says "each eligible teammate adds 50%": matches, but no ceiling. Level pace (skill sum /15) scales the same.
- Fix: cap at x2 (n <= 2) or diminishing (1 + 0.5 x min(n, 2)).
- Regression risk: Low. Verification: **confirmed by probe**.

### STA-07 Death-save and proc cooldowns reset on page reload
- Severity: **Low**. Where: `src/items/lootPowers.js:79,89` and `src/items/sigilSetPowers.js:38-40` (`_now = performance.now()/1000`, module state `_s`), also martial `standReady`, arcane timers.
- Root cause: `graceReady`, `unbrokenReady`, `vigilReady`, ward and reprieve state are never saved; a reload starts them ready.
- Repro: trigger Divine Grace (180 s), reload, die again within 180 s: saved again.
- Fix: store ready-at times in wall-clock on the save (or on the relay online). Regression: Low. Verification: code reading.

### STA-08 Beneficial effects survive death and respawn
- Severity: **Low**. Where: `src/player/deathRespawn.js:reviveForPlay:155` (clears only `LETHAL_DRAINS` and `DEATH_HOLDS`), `src/saves/save.js:211,491`.
- Actual: Shield pools, Fortify, Elemental Resistance, Regenerate, ability combatPercent survive death; DFU drops all incumbent effects on death/reload. Fix: end non-permanent, non-curse bundles on death. Verification: code reading.

### STA-09 Mentor mode never scales the player (dead code and stale claims)
- Severity: **Info**. Where: `src/characters/mentorMode.js:refreshMentor:61` sets `_mentor = null`; nothing assigns `mentorProfile()` (only `save.js:422` also nulls it).
- Effect: `mentoredStat`, `mentoredSkill`, `mentorArmorValue` (`formulas.js:186`), `mentorGearScale`, `mentorDamageTakenMult` (`formulas.js:395-402`) are always identity; `firmamentAwake`'s `!e._mentor` (`firmamentPowers.js:28`) never sleeps; card `firmament-budget-caps-and-powers` claims Firmament sleeps while mentoring. A level-45 player in a level-10 party keeps full stats, gear and Firmament.
- Fix: delete the dead paths or wire `mentorProfile`; update the card. Verification: grep.

### STA-10 Firmament and set "Armor Rating" points are worth 1/5 of an item armour point and are the only armour PCAAO reads for to-hit
- Severity: **Low** (claim mismatch). Where: `firmamentPowers.js:70-71`, `sigilSetPowers.js:88,98`, `formulas.js:calculateSuccessfulHit:186` (raw add), `pcaao.js:pcaaoArmorToHit:217`, display `entityArmorDisplayMod` (`entityMods.js:65`) shows them as AR.
- Numbers: "+10 to Armor Rating" = -10 to-hit points; one AR point on an item = -5 to-hit per point in classic (`armorValues` x5). Under PCAAO, against raw 105..226, it never moves the 97% clamp. Fix: relabel ("-N% to be hit") or scale x5. Verification: code reading.

### STA-11 (latent) Luck >= 150 divides the PCAAO crit chance by zero
- Severity: **Low / latent**. Where: `src/combat/pcaao.js:pcaaoCriticalStrike:281-284` (C# clamp -2..2 discarded). Live Luck tops at 115 today (100 + Firmament 15); 150 -> `crit/0` = always crit, > 175 -> negative (never). Applies to enemies too. Fix: clamp the luck term to -2..2 as the C# intended. Hook for MEL.
- Cross-validation 2026-11-30 (spec B bug 6): ceiling re-measured by script at 115 (no combatPercent ability targets
  Luck; Firmament is the only Luck statMax source), so this stays latent. Crit already reaches 100% through the skill
  (STA-14: crit 200 at Luck 100).

### STA-12 (info) HP class identity is compressed online
- Severity: **Info / design**. Data: warrior:mage HP L45 offline 2.57x, online with Renown 50 and full Firmament 1.74x (`character_scaling.csv`). Flat Renown (+3/Renown) and Firmament (+75) layers are class-blind; even-HP floor lifts low rollers by up to +283 (mage). Decision for design.

### STA-13 (info) Several held Elemental Resistance items sum to certain resistance
- Severity: **Info** (classic parity). Where: `effects.js:417` (held items never merge), `spellcast.js:elementalResistanceChance:44`, `savingThrow:102`. Two 60% held items -> 120 -> every effect of that element resisted before the saving throw. Keep or cap at 95.

Findings STA-14..STA-19 below were added by the 2026-11-30 cross-validation (worker XV-B, tree `f7bff1fac`, verdicts in
`work/XV-stats-skills.md`, probe `tools/combatAudit/xvOver100.mjs`, data `docs/archive/combat-audit/data/xv_skill_ceiling.csv`).

### STA-14 Gear skill bonuses stack per piece with no cap: lawful effective skill reaches 975-1,011
- Severity: **Critical**. Systems: every skill consumer, in particular PCAAO crit (chance and multiplier), Dodging
  (enemy to-hit), hand-to-hand damage, language pacification, run speed, online cast cost; Item Maker, Rare affixes,
  entity folds.
- Where: `src/characters/skills.js:skillValue:62-74` (adds `_enchantMods.skillMods`, racialOverride `skillMods` and
  `_mods.skills` after `effectiveSkill`, no clamp); `src/magic/enchantments.js:307-310` (EnhancesSkill +15 per row, no
  per-item or per-skill dedup) and `:482-496 computeEnchantmentMods`; `src/items/lootRarity.js:1627` (Rare / Masterwork
  `skill` lines, up to 20 / 30 per piece); `src/characters/entityMods.js:49` (folds summed). Consumers:
  `src/combat/pcaao.js:280-285, 796-801` (crit), `:238` (Dodging), `src/combat/formulas.js:66-67` (h2h), `:476-488`
  (pacify), `src/player/motor.js:179-184` (run).
- Root cause: the 100/200 skill caps and the 140 softcap apply to the earned skill only; every additive layer on top is
  uncapped and stacks across the 25 equipment slots. The Item Maker sells one EnhancesSkill per param per piece (the
  picker hides a second, `enchantmentCatalogue.js:357`), so 25 pieces = +375; a Rare `skill` line at its band top adds
  20 more on the 23 tier-group pieces.
- Expected: gear lifts a skill by a bounded amount (the audit and the cards modelled crit at x2-x2.4 and STA s.1 at
  "e.g. 185"). Actual (script, every piece passes `itemFindings`, 25 worn through `equipItem`): 140 bare, 175 with one
  piece, **515** with Item Maker rows only, **975** with Rare lines too, 999-1,011 with the Firmament / heirloom / Dagon
  caps. Same for every skill.
- Numbers (`xv_skill_ceiling.csv`): CriticalStrike 200 (four Item Maker rows on a mastered skill) = **100% crits at
  x3.0**; at 1,011 every hit crits at **x11.1** (applied after the blow registries, outside BLOW_MOST): daedric katana
  mean per hit 29.4 -> 217.8. Dodging 999: a level-30 class foe hits **3%** (the floor) instead of 97%. Hand-to-hand
  999: 194 per hit (26 at 100). Orcish 200: 100% pacify sheathed; Daedric 984: 100% unsheathed. Running 999: 40 m/s
  at Speed 100. Weapon to-hit is not affected (the 97% clamp already binds at 100).
- Repro: `node tools/combatAudit/xvOver100.mjs` (`ceilings`, `ceilingSteps`, CSV).
- Fix: clamp the summed modifier in `skillValue` (e.g. gear + folds <= +30, or `min(skill, EFFECTIVE_SKILL_MAX + 20)`),
  and make the item law refuse a second EnhancesSkill of the same param (`itemLaw.js:406` counts by kind; XV-A bug 4).
  Clamping in `skillValue` covers every consumer at once; per-consumer curves (spec B s.3) are a second step. Keep
  `climbedSkill` gear-free until this lands.
- Regression risk: High for players who already stacked skill gear (pieces stay lawful but lose effect); migration note
  needed. Verification: **confirmed by script**.
- Source: cross-validation of external spec B (s.1.1, 2.1) and spec A (3.1), 2026-11-30.

### STA-15 Mace of Molag Bal: the Strength gain is uncapped and not tied to the real drain
- Severity: **High**. Systems: artifact effects, liveStat, PCAAO natural resistance (MEL-06), strength damage term.
- Where: `src/items/artifactEffects.js:120-127` (strikes on a 0-magicka target: `strengthDrained` 1..6 added to both
  `statMaxMods.strength` and `statMods.strength`), decay `:97-101` (only 12 game minutes after the last strike,
  `MACE_MAX_INCREASE_ROUNDS`), `src/characters/statMods.js:22,30,46` (raises the cap and the value together).
- Root cause: the player gains the rolled amount even when `drainStrength` can no longer drain (target held at 1 by
  `increaseDrainMagnitude`), and no total cap exists; the cap rises with the value, so `liveStat` never clamps it.
- Expected: a bounded, temporary drain (classic transfers what it drains). Actual (script, 200 strikes on one 0-MP foe
  inside the window): live STR 105 -> 216 (50 strikes) -> 306 (100) -> **530** (200); the target sits at 1 from strike
  ~50 on. With END/WIL 100: natural resistance 0.63, a daedric-plated part takes **-29 of 100** edged damage (negative,
  read as absorbed), and the player's PCAAO damage term is +48 per hit (x2 two-handed).
- Repro: `node tools/combatAudit/xvOver100.mjs` (`molagBal`).
- Fix: add only what was actually drained, cap the total bonus (e.g. +30), and clamp natural resistance (MEL-06).
- Regression risk: Low (one artifact). Verification: **confirmed by script**. Reach: needs the artifact and 0-magicka
  foes (most monsters); online availability of the artifact not checked.
- Source: cross-validation of external spec B (bug 9) and spec A (3.2), 2026-11-30.

### STA-16 Bow, crossbow and ballista cooldown has no floor (zero at Speed 180)
- Severity: **Low** (reach depends on STA-05). Systems: ranged cadence.
- Where: `src/characters/weaponStates.js:getBowCooldownTime:89-91` (`(10*(100-S)+800)/980`), used at `:147, :209`,
  `src/combat/playerWeapon.js:352-356` (crossbow x2, ballista x3).
- Root cause: linear in live Speed with no lower bound; live Speed passes 100 through Firmament (115) and the
  combatPercent stack after the clamp (STA-05).
- Numbers (script, weapon state machine at 60 fps): cooldown 0.816 s @100, 0.663 @115, 0.071 @173, 0 @180, negative
  @193; shots/s bow 0.78 / 0.88 / 1.82 / 2.13 / 2.13 (bounded by the draw and release frames, so it saturates rather
  than diverging); crossbow 0.48 -> 1.62 @173 -> 2.13 @180: its x2 penalty disappears. Speed 173 = the STA-05 set
  {8,12,14,10,6}% at once; 180 needs >= 57% of distinct speed percents (all six distinct values give 193).
- Fix: floor the cooldown (e.g. `max(0.35, ...)` before the crossbow / ballista multipliers) and fix STA-05.
- Regression risk: Low. Verification: **confirmed by script**.
- Source: cross-validation of external spec B (bug 7) and spec A (3.2), 2026-11-30.

### STA-17 The skill sheet shows the raw overcap, up to +60 over the value the formulas use
- Severity: **Low** (display). Where: `src/characters/skills.js:displaySkillValue:83-87` (no `effectiveSkill`),
  `skillValueText:95-99`.
- Numbers (script): raw 200 + gear 835 is shown as **1,035** while `skillValue` uses 975; at raw 200 with no gear the
  sheet says 200, the formulas 140.
- Fix: show `skillValue` (or "permanent / effective"). Regression risk: none. Verification: **confirmed by script**.
- Source: cross-validation of external spec B (bug 8) and spec A (3.1), 2026-11-30.

### STA-18 Offline Mercantile past ~233 makes buy prices zero, then negative; sell prices keep rising
- Severity: **Low** (offline only; online clamps Mercantile and Personality at 100, `shopStock.js:502-503`).
- Where: `src/trade/shopStock.js:calculateTradePrice:500-522` (`100 - mercantile` goes negative); floors only in
  `src/trade/tradeModes.js:226` (1 gp per piece) and `src/cards/cardSources.js:120`; guild cure
  (`guildServiceActions.js:136`), spellbook (`spellbookWindow.js:273`) and travel (`travelPopUp.js:99`) take the raw
  price (the gold write was not traced).
- Numbers (script, 1,000 gp item, quality 10, PER 100): buy 375 @100, 93 @200, **0 @233**, **-2,168 @1,004**; sell 671
  -> 3,039. With STA-14 gear, offline buy-at-1-gp / sell-at-3x arbitrage is open.
- Fix: clamp mercantile / personality at 100 offline too (or floor the price at a share of base cost).
- Regression risk: Low. Verification: **confirmed by script** (price), reading (callers).
- Source: cross-validation of external spec B (bug 12), 2026-11-30.

### STA-19 Offline cast cost: a negative per-effect cost cancels the spell's other effects
- Severity: **Low** (offline only). Where: `src/magic/spellcost.js:skillScaledCost:13-17` (offline `(110 - skill)`),
  `effectCost:145`, floor after the sum `calculateCastCost:169`; raw negative also read by `absorption.js:17` (MAG).
- Numbers (script, Destruction row 1,0, magnitude 20-40 + 5-10/level): single effect offline 52 SP @100, then the floor
  5 from 110 on (raw effect -3 @111, -322 @200); a Destruction + Restoration (skill 50) spell costs **5 SP offline at
  Destruction 200** against 339 online. A cast never costs below 5 (spec's "below 0" holds only for the raw term).
- Fix: use the online reference curve offline as well, or floor each effect at 0 before summing.
- Regression risk: Low. Verification: **confirmed by script**.
- Source: cross-validation of external spec B (bug 12), 2026-11-30.

## 6. Hook points for other investigators
- MEL: PCAAO 1.5 x skill to-hit and the 97 clamp (STA-02), Luck crit divisor (STA-11), offhand AGI to-hit.
- ABL: combatPercent stacking (STA-05); ability shields 12/24/40% of maxHealth are pools outside the guard ceiling.
- MAG: savingThrow immunity (STA-01), spell absorption caps, VampiricEffect strike heals 100% of damage dealt (`enchantments.js:283`, no cap, not regenShare).
- EQP: RESIST_CAP covers rolled lines only; aetheric/innate and set lines are uncapped (STA-01); Unyielding/Bulwark/evade legendaries (STA-03).
- ENM: enemy attack cadence decides whether Firmament regen alone out-heals a heavy build; blight x1.25 and corruption x1.15 multiply.
- NET: Honor multiplier is applied client-side (`partyWorld.js:205`), the relay only says who is near.
