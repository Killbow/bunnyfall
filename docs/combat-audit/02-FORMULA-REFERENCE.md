# 02 - Formula reference

Audited tree: `main` @ 66b316864. Every formula below is the one that **runs by default online** (PCAAO core on, RRI
weapon table on, melee rework on, Master Skills and loot rarity forced on). Where the classic stock formula differs it is
given in the "Classic / off" column. Units: damage in hit points; time in real seconds; one magic round = one classic
minute = 5 s; fatigue is stored x64. `R` = rounding point, `C` = clamp. Line numbers are 66b316864.

Notation: `trunc` = toward zero, `floor`, `int` = C# integer cast (trunc). `U[a..b]` = uniform integer.

## 1. Player weapon blow (PCAAO core)

Order is exactly the order of evaluation in `pcaaoAttackDamage` (`src/combat/pcaao.js:750-912`) and the tail of
`calculateAttackDamage` (`src/combat/formulas.js:299-437`).

| # | Quantity | Formula (online default) | Location | Classic / off |
|---|---|---|---|---|
| 1 | Soft material penalty | `mat = 1 - min(0.2 x (minMetal - weaponMaterial), 0.9)` (float32) | `pcaao.js:772-777` | weapon below `minMetalToHit` deals 0 (`formulas.js:317-321`) |
| 2 | Skill to-hit | `ceil(1.5 x weaponSkill)` | `pcaao.js:793` | `skill` |
| 3 | Crit chance | `int(crit / (4 - floor((LUC - 50) / 25)))` %; luck term unclamped (MEL-05) | `pcaao.js:280-285` | `crit` % to hit only |
| 4 | Crit effect | damage x`(1 + int(crit/5) x 0.05)` (crit 100 -> x2.00, 140 -> x2.40), to-hit `+int(crit/4)` | `pcaao.js:794-803` | `+crit/10` to hit, no damage |
| 5 | Player to-hit terms | `+ swing damageMod/toHitMod + proficiency + racial + backstabChance` | `pcaao.js:804-813` | |
| 6 | Material to-hit | `+ materialIndex x 2 + 2` (iron 2 .. daedric 20) | `pcaao.js:211,851` | `material x 10` (RR: x3) |
| 7 | Target armour term | monster: `+armorValues[part]` (`armorValue x 5`); class foe: `+60`; player target: `+100 - enchant - armourPoints` | `pcaao.js:213-220` | `+armorValues[part]` |
| 8 | Stat differences | `+trunc((LUCa-LUCt)/10) + trunc((AGIa-AGIt)/4) + trunc((SPDa-SPDt)/8) - round((LUCt-50)/10)` | `pcaao.js:230` | `(AGIa-AGIt)/10` ... |
| 9 | Dodging | `- int(dodge / 2)` | `pcaao.js:238` | `- floor(dodge / 4)` |
| 10 | Adjustments | `+50` vs monsters, `-50` always, `- biographyAvoidHitMod` for player targets | `pcaao.js:255-266` | `+40` vs monsters |
| 11 | Hit chance | sum of 2..10, `C[3, 97]`, roll `dice100` | `pcaao.js:257` | same clamp |
| 12 | Base roll | `U[itemMin .. itemMax]`, RRI table (`rriRealism.js:125-146`), x`(1 + craftMods.h/100)` | `weapons.js:189-191` | DFU table |
| 13 | Roll mods | `trunc(roll x (1 + affix% + gem% )) x (1 + heirloom gen x 5%)`; Longsword/Claymore roll floored at `lo + (hi-lo)/3` | `entityMods.js:75`, `lootRarity.js:1686`, `heirloom.js:108`, `meleeRework.js:136` | none |
| 14 | Strength | `+ floor((STR - 50) / 10)`, **x2 for two-handers and bows** | `pcaao.js:98,346` | `floor((STR-50)/5)` |
| 15 | Material damage | `+ [-1, 0, 0, 1, 2, 3, 3, 4, 5, 6][material]` (iron .. daedric) | `formulas.js:86` | same |
| 16 | Skeletal / silver | Skeletal Warrior (career 15): `trunc(/2)` unless flag 0x10; silver x2 vs careers 9, 14, 18, 19, 23, 28 (no class check: MEL-07) | `pcaao.js:329-336` | skeletal registry |
| 17 | Enemy-type bonus | `+ U[0 .. bonus]` (random) | `pcaao.js:287-310` | `+ level` |
| 18 | Blow mods | product, in registry order: melee rework `WEAPON_POWER` row (x1.00-1.42; crossbow 1.60, ballista 1.40) x family (draw cut x1.5 at full HP, short blade x1.5 unaware, axe x1.25 below 50%, flail x2 at 1/7, hewer x1.15 vs unarmoured, saber flow +5%/hit to +25%); then sigil, sets, loot, firmament, mastery, martial each `x(1 + min(own%, BLOW_TOPS[k] - used))` | `entityMods.js:26`, `meleeRework.js:120-134`, `powerCeiling.js:28-36` | rework off |
| 19 | Backstab | `x3` if `dice100 < Backstabbing` and target faces away | `pcaao.js:857` | same |
| 20 | Crit multiply | `x critDamMulti` R half-even (float32) | `pcaao.js:866` | |
| 21 | Soft material | `x mat` R | `pcaao.js:868` | |
| 22 | Shield block (shielded target) | block roll from target stats: `base(30..55) + 0.3dAGI + 0.3dSPD + 0.3dSTR + 0.2dEND + 0.1dWIL + 0.1dLUC` | `pcaao.js:710, 874-884` | |
| 23 | Condition band (player weapon) | >=76% x1.0 (x1.3/x1.1 only with the wear module); 61-75 x1; 41-60 x0.85 (blunt 0.9); 16-40 x0.7 (0.8); 6-15 x0.45 (0.65); 0-5 x0.25 (0.5) | `pcaao.js:885-887` | none |
| 24 | Armour reduction | monster without armour item: career row (most x1.0; Skeletal x0.8; Gargoyle blunt 1.21/edged 0.71) - natural resist; armoured part: `R(d x (min(rowBase x cond, cap) - natResist))`, row = `int(armourValue/2)` (row > 10 -> no reduction: MEL-01) | `pcaao.js:611-668, 393-395` | adds armour to hit chance only |
| 25 | Natural resist | `0.002(END-50) + 0.001(STR-50) + 0.001(WIL-50)`, unclamped (MEL-06) | `pcaao.js:743` | C# clamps +-0.2 |
| 26 | Armour pierce | `p = weaponPierce (mace 1/2; flail, warhammer, light flail, crossbow, ballista 1/3) + (1-p) x techniquePierce`; `d = round(d + (unreduced - d) x p)` | `pcaao.js:904-908`, `armorPierce.js` | adds to hit chance |
| 27 | Off-hand | `x 0.8` R; whole blow only when an extra roll < 0.8 | `pcaao.js:909`, `formulas.js:407` | |
| 28 | Tail | `x damageScale`(enemies) `x foeDamageMult` (blight 1.25, corruption 1.15) `x mentor` `x blowTaken` (min 1) `x racialGuard` | `formulas.js:388-405` | |
| 29 | Strikes payloads | PotentVs +5, LowDamageVs -5, VampiricEffect heal = 100% of final blow (EQP-02), CastWhenStrikes | `formulas.js:409-414`, `enchantments.js:426` | |
| 30 | After the core | ability `R(rolled x (mult + additive bonuses) x share)` min 1, or technique `blowMult`; **sneak x2 if unaware**; edge ritual x1.25 | `playerWeapon.js:399-414`, `previewHits.js:103` | |

Swing period: `tick = C[0.09, 0.40](RRI adjusted speed from STR, weight)` -> `/ (1 + min(50, sum pace%)/100)` floor
0.09 -> x burden (light flail 0.87, fists+shield 1.15) -> `/ techniqueTempo` (no floor: MEL-11). One swing = 5 ticks,
the blow lands on tick 2; at a frame rate each tick rounds up to whole frames (`weaponStates.js:7, 61-79, 157-213`).
Fatigue per swing: `SWING_FATIGUE_COST = trunc(11 x 0.75) = 8` of a `(STR+END) x 64` pool (`hostCombat.js:55`,
`statMods.js:82`).

Reach: `dist <= 2.5 m` and inside the whole camera frustum and line of sight (`playerWeapon.js:46`); every foe that
passes is struck (MEL-09). Enemy reach: `dist <= 0.25`, or `<= 2.25` inside a 35.16 deg yaw cone (`formulas.js:491`).

## 2. Ranged

| Quantity | Formula | Location |
|---|---|---|
| Bow cooldown | `(10 x (100 - SPD) + 800) / 980` s; crossbow x2, ballista x3 | `weaponStates.js:89-91` |
| Shot cycle (held button) | cooldown + 7 x 0.0625 s; arrow released on frame 5 | `weaponStates.js:173-213` |
| Arrow flight | 33.75 m/s straight, 8 s life; bodies by point test after each step (0.45 + 0.45 m) | `arrowFlight.js:182-266` |
| Ballista bolt | 28 m/s, gravity 14 m/s^2; burst radius 3.5 m to capsule surface, no cap, no LOS for plain bolts | `ballistaFlight.js:14-82` |
| Damage | same as melee rows 2-29 with `weaponAnimTime = lastDrawMs` (0 by default) and the RR draw curve (bows only) | `pcaao.js:351`, `rrRealism.js:19-41` |
| RR draw curve | `<200 ms`: -40 hit, x(ms/800); 200-500: -10 hit; 800-5000 full; 1000-2000 +10 hit; 5000-6000 x0.85; 6000-8000 x0.75; 8000-9000 x0.5; >=9000 x0.25 | `rrRealism.js` |
| Sneak | x2 on plain and technique shafts on an unaware foe, not ability shafts | `arrowFlight.js:335-347` |

## 3. Skills, attributes, progression

| Quantity | Formula | Location |
|---|---|---|
| Effective skill past 100 | `100 + (raw - 100)/4 + milestones` (125: +2, 150: +3, 175: +4, 200: +6): raw 150 -> 117, raw 200 -> 140 | `skillSoftcap.js:39` |
| Live skill | `effectiveSkill(mentored(masterCapped(raw))) + enchant + racial override (lycanthrope +30, vampire +30) + folds` | `skills.js:62` |
| Live attribute | `C[0, 100 + statMax](base + fortify + folds - drains)`; ability `combatPercent` applied **after** the clamp (STA-05) | `statMods.js:44-47` |
| Level | `floor((skillSum - startSum + 28) / 15)`, max 45 | `advancement.js:169`, `levelCap.js:2` |
| Skill-use cost | `x 1.04^level`; past 100 level factor frozen at 20, cost x2/x3/x4 per tier | `advancement.js:42`, `skillSoftcap.js` |
| Honor skill XP | `x (1 + 0.5 x nearbyTeammates)`, up to x4.5 | `honorLaw.js:7`, `skills.js:103` |
| HP per level | `U[h/2 .. h] + floor(END/10) - 5`, min 1; online even-HP floor `25 + h + (L-1) x max(1, avg + END mod)` | `chargen.js:118`, `levelEven.js:9` |
| Online HP layers | Renown `+3 HP, +2 MP` per Renown above 1 (max 50); Firmament `+hp` and `+hp%` (cap +75 combined) | `renownLayer.js:23`, `firmamentPowers.js` |
| Max magicka | `floor(INT x mult)`, mult in {3.0, 2.0, 1.75, 1.5, 1.0, 0.5} + Firmament (cap +75) + Panoply 10-30 + ExtraSpellPts 75 | `formulas.js:59`, `chargen.js:206` |
| Max fatigue | `(STR + END) x 64` | `statMods.js:82` |
| Walk / run speed | walk `(SPD + base - 0.5 x (100 - max(SPD, 30))) / ratio`; run `walk x (1.35 + Running/200)` (SPD 50, Running 50: 8.10 m/s) | `motor.js:174-184` |
| Encumbrance | `floor(1.5 x STR) x (1 + weightMult)` | `formulas.js:52` |
| Rest healing / hour | `max(1, floor(END/10) - 5 + (Medical + 60 or 100) x maxHP / 1000)` | `rest.js:18` |
| Magicka rest / hour | `max / 8` | `rest.js:36` |

## 4. Magic

| Quantity | Formula | Location |
|---|---|---|
| Effect gold cost | `sum over duration/chance/magnitude of trunc(off + A x base + B x trunc(plus/per))`, `base = trunc((lo+hi)/2)`, `plus = trunc((llo+lhi)/2)`; e.g. Damage Health A=20 B=28; Continuous Damage magnitude 40/28, duration 28/8 | `spellcost.js:113-145` |
| Effect sp | offline or skill <= 100: `trunc(gold x (110 - skill) / 400)`; online skill > 100: `trunc(gold x 1000 / (skill x 400))`; truncated per effect | `spellcost.js:13` |
| Spell sp | `trunc(sum x targetMult)` (self 1, touch 1, range 1.5, area-caster 2, area-range 2.5) -> min 5 -> `x each cost mod` (multiplicative) -> min 1 | `spellcost.js:155-175` |
| Cast time | release `0.20 / rate` s; recovery `0.70 / rate` s; `rate = C[0.5, 2.0](1 + (min(SPD,100) - 50)/200 + sum %)` | `fpsSpellCasting.js:23`, `castSpeed.js` |
| Magnitude | `U[lo..hi] + U[llo..lhi] x floor(level / per)`; skill does not enter | `spellcast.js:115` |
| Duration | `durationBase + durationMod x max(1, floor(level / per))` rounds | `magicCatalogue.mjs` (mirrors `effects.js`) |
| Saving throw | elemental resistance roll first; then `saving = 50 + race (+30 resist, =100 immune, -25 low, -50 critical) + career tolerance (+50/+25/-25/-50) + biography + modifier + entityResistMod`; `>= 100` -> immune; `+ floor(WIL/10) - pierce`, `C[5, 95]`; share landed: roll <= S -> `100 - 5(S - roll)` if roll >= S - 20 else 0 | `spellcast.js:56-115` |
| Spell power (player on foe) | `schoolPotency (1 + 0.01 per effective point past 100, max 1.4) x max(0.5, 1 + sum(loot <= 50, Firmament <= 30, arcane passives)%)` | `spellPower.js:31`, `effects.js:308` |
| Absorption | `SPELL_ABSORPTION_CHANCE_CAP`; needs free magicka room; refunds 50% of the absorbed price | `absorption.js:42-55` |
| DoT | one tick per round (5 s), magnitude and save re-rolled; one incumbent per kind shared by all casters (MAG-13) | `effects.js:908`, `worldTick.js:150` |
| Kill restores | wellspring <= 10%, Soul Siphon 15%, Firmament <= 6%, Necromancer 5% / Soulbinder 10-20% of max, stackable to 51% | `lootPowers.js:329-338`, `arcanePowers.js:147` |

## 5. Defence on the player (`hurtPlayer`, `playerEntity.js:181-224`)

```
d = PCAAO blow (rows 1-27 with the player as target) -> tail (damageScale x foeDamageMult x mentor x blowTaken (min 1) x racialGuard)
  -> party: d x (1 + 0.1(n - 1)) (partyFoeHits) -> telegraph blowScaled (x1.25..1.75)
  -> evasions: any of Raven 15%, Firmament evade, Bladedancer 1/10, Seer 1/8 -> 0
  -> playerDamageMods inside one guard ceiling: each registry keeps x(1 - min(own%, GUARD_TOPS[k])) (loot 55, sets 50,
     firmament 15, martial 30, arcane 20 -> product >= 10.71%); Unyielding caps a blow at 25% maxHP; Bulwark -5/-6 flat (min 1)
  -> shield pool -> duel spare -> one-shot guard: from full HP a foe blow leaves 1 HP (no cooldown: STA-04)
  -> death saves (Grace, Unbroken, Hour Turns, eg/kt falls) -> health -= d -> Stendarr avoid-death (10% HP)
```

## 6. Enemies

| Quantity | Formula | Location |
|---|---|---|
| Monster stats | row level, `maxHealth = U[minHealth..maxHealth]`, armour `armorValue x 5` all parts; independent of encounter level | `enemyEntity.js:98-148` |
| Class enemy HP | `10 + sum_{1..L}(1 + floor(r x hpPerLevel))`; skills `min(100, 5L + 30)`; gear capped at armour 60 | `enemyEntity.js:64-76`, `enemyEquipment.js:112-160` |
| Monster blow | up to 3 spans, each needs `dfRand() % 100 < 50 - 10(reflexes - 2)` and its own hit roll; summed | `pcaao.js:833-846` |
| Melee timer | `(U[1500..3000] - 50 x (playerLevel - 10) + 450 x (reflexes - 2))` ms, floor 0, `/980` s (ENM-01) | `enemyAttack.js:23-29` |
| Attack roll | passes when `rand() % max(8, speed) >= (speed >> 3) + 6` | `enemyAttack.js:31-34` |
| Chase speed | `(liveSpeed + 150) x 0.025` m/s | `enemyMotor.js:58` |
| Encounter band | 80% slots L-3..L+3, 15% 0..L+1, 5% anywhere; from L17 slots pinned 14..19 | `encounters.js:64-73` |
| Party level | lower-median average of the party | `encounterLevel.js:20-29` |
| Place offset | `round((tier - 9) x 0.4)` in [-3, +4] | `encounterLevel.js` |
| Variant multipliers (HP x / damage x) | elite 5/3 (elite dungeon 7/4, super 9/4.5); champion 2/1.25 (stalwart 3, mighty 1.875); place threat <= 2/1.25; wild ring 5..8 / 5..8; wild giant x10 / x4 more; staff boss x10 / x3; blight damage x1.25 | `eliteFoes.js:15-20, 202-210`, `champions.js:72-84`, `wildZone.js:397-411`, `skillSoftcap.js:207-226` |
| Party toughness | each blow on a shared foe `/ (1 + 0.5(n - 1))` unless the blow is whole | `partyScale.js:18, 81` |
| Staff boss cap | `min(d, max(1, round(maxHP x 0.01 / fighters)))`; spells x0.1 first | `eliteFoes.js:207-210` |
| Sifrit | HP `4300 x players`; blow `min(d, ceil(maxHP x 0.02))`; spells x0.5; kill immunity to whole blows | `sifritLaw.js:15-70` |
| Relay boss purse | blow `<= 12 x dpsRef(lv)`, bucket 15x, refill 3x/s, `dpsRef = 5 + C[1,60](lv)`, 4 Hz | `gateBrain.js:1456-1468` |
| PvP referee | blow `<= siegeBlowMax(held)` (max 124), 180 per 5 s per attacker, spells 60 each, 3 per 5 s | `siegeRef.js:108-160` |

## 7. Power ceiling

| Constant | Value | Location |
|---|---|---|
| `BLOW_TOPS` | sigil 12, sets 200, loot 240, firmament 50, mastery 80, martial 40 (%) | `powerCeiling.js:4` |
| `BLOW_MOST` | product of `1 + top/100` = 43.18 (never binds as a composite: MEL-04) | `powerCeiling.js:6` |
| `GUARD_TOPS` | loot 55, sets 50, firmament 15, martial 30, arcane 20 (%) | `powerCeiling.js:5` |
| `GUARD_LEAST` | product of `1 - top/100` = 0.1071 | `powerCeiling.js:7` |
| Per-wearer loot caps | `THORNS_CAP` 10, `LEECH_CAP` 10%, `POTENCY_CAP` 30, `SPELL_POWER_MOST` 50, `WELLSPRING_CAP` 10, `RESIST_CAP` 45 (rolled lines only), `CAST_SPEED_CAP` 30, `FOCUS_CAP` 30 / `SPELL_CUT_MOST` 50 | `lootPowers.js:39-46`, `lootRarity.js:1640`, `spellPower.js` |
| Swing pace | sum `C <= 50%` | `weaponStates.js:71-78` |
| Weapon mastery | Long Blade, Archery `+1%` per effective point past 100; Axe `+2%` below 50% foe HP; Blunt `+2%` at or above; Short Blade `+1%` pace | `weaponMastery.js:38-69` |
| Martial blow | `MARTIAL_BLOW_MOST` 40 | `martialPowers.js` |
