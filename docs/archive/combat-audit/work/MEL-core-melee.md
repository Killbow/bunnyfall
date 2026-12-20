# MEL: core melee damage pipeline (investigator notes)

Audited commit: **66b316864** (main, after the fast-forward from a7a848ee4). All `file:line` references are to that tree.
Scope: formulas.js, pcaao.js, rrRealism/rrInstall, rri weapon balance, playerWeapon.js, weaponStates.js (swing pace),
swingLaw.js, meleeRework.js, meleeCleave.js, twoHands, hostCombat.js, armorPierce.js, blowTaken.js, duelCombat.js
(formula side), entityMods.js, powerCeiling.js, playerEntity.js hurtPlayer, playerDoor.js.
Rule followed: no production file modified. Script: `tools/combatAudit/meleeCore.mjs`, data:
`docs/archive/combat-audit/data/melee_core.csv` (+ `melee_core_summary.json`).

Status: DONE (investigation complete; numbers reproducible with `node tools/combatAudit/meleeCore.mjs` then
`node tools/combatAudit/meleeCoreSummary.mjs`). Sections: 0 = which core (deliverable 3), 1/1b = pipelines
(deliverable 1), 2 = registrants and caps (deliverable 2), 4 = numbers (deliverable 4), 5 = findings (deliverable 5).

### Findings index

| ID | Sev | One line | Status |
|---|---|---|---|
| MEL-01 | high | Hardened armour above value 21 (crafted Daedric h>=+3) falls off the PCAAO row table: 0% reduction | verified-by-script |
| MEL-02 | high | Two-handed cleave fires per struck foe (2.0x-2.8x per foe in a pack) and lands as 'spell', skipping the secondary's armour | verified-by-reading |
| MEL-03 | high | Backstab x3, sneak x2, rework x1.5 and capped "unaware" lines stack: x8.96 measured | verified-by-script |
| MEL-04 | medium | BLOW_MOST 43.18 / GUARD_LEAST 0.107 never bind as composites; uncapped multipliers reach ~1,290x | verified-by-script |
| MEL-05 | medium | PCAAO crit chance vs Luck: 100% at 125-174, 0% at 175+ | verified-by-script |
| MEL-06 | high | Natural resist unclamped: stats 150 -> negative damage through daedric; 100/100/100 already 86% reduction; live via Mace of Molag Bal (STA-15) | verified-by-script |
| MEL-07 | medium | Class foes inherit monster career rules (Barbarian halves all non-silver, Acrobat/Ranger silver x1.7-1.9) | verified-by-script |
| MEL-08 | medium | Unarmed class foe deals 0 under PCAAO (stock core 3.09) | verified-by-script |
| MEL-09 | medium | Melee "cone" is the whole view frustum within 2.5 m; FOV 60-120 setting widens it | verified-by-reading |
| MEL-10 | low | Hit number/HUD/strike listeners read the pre-sneak, pre-technique number; no melee sneak text | verified-by-reading |
| MEL-11 | low | Technique tempo divides the tick after the 0.09 s floor | suspected |
| MEL-12 | info | Dead switches/code: RR weaponMaterials & weaponSpeed, formulas WEAPON_MIN/MAX tables, RR >8000 branch | verified-by-reading |
| MEL-13 | low | PCAAO ignores the skeletal registry (DEX skeletal foes) | verified-by-reading |
| MEL-14 | info | Blunt halved vs Skeletal Warrior (DFU-faithful) then x0.8 PCAAO row: mace x0.4 | verified-by-reading |
| MEL-15 | low | Stats card uses the stock enemy-type bonus under PCAAO | verified-by-reading |
| MEL-16 | medium | Hand-to-hand beats 12/18 daedric weapons at skill 100, +53% at 140, no metal requirement | verified-by-script |
| MEL-17 | low | Flail whip on unseeded Math.random; Saber flow is one global, not per attacker | verified-by-reading |
| MEL-18 | low | Registry order dependence (blow mods, formula overrides), weaponDamageMods has no try/catch | verified-by-reading |
| MEL-19 | info | Hook points into the melee pipeline owned by ABL/EQP/MAG/STA/ENM/NET | - |
| MEL-20 | low | Vampire Ancient (30) takes no silver x2 while Vampire (28) does (cross-validation 2026-11-30) | verified-by-script |

No NaN or negative values in the 21,720-cell grid; the only negative / NaN paths found are MEL-05 (0/0 crit chance)
and MEL-06 (negative reduction). No direct health write that skips armour was found in the core melee path other than
the cleave (MEL-02); the door-level health writes are `dungeonContext.js:6983`, `exteriorFoes.js:614`,
`cityGuards.js:498`, `playerEntity.js:217`.

## 0. Which core runs (deliverable 3, first)

Verified by `tools/combatAudit/meleeCore.mjs` (probe `defaults`, read through the production `modSetting`):

| Switch | Default | Effect on melee |
|---|---|---|
| `pcaao.Enabled` | true | gate for every PCAAO module |
| `pcaao.armorHitFormulaRedone` | **true** | **PCAAO `pcaaoAttackDamage` replaces the stock core** (`pcaao.js:925-929`, read live every call) |
| `pcaao.fixedStrengthDamageModifier` | true | STR term = `floor((STR-50)/10)` (x2 for two-handers under PCAAO) instead of `/5` (`pcaao.js:98`, `:918`) |
| `pcaao.criticalStrikesIncreaseDamage` | true | crit = damage multiplier + to-hit (`pcaao.js:794-803`) |
| `pcaao.conditionBasedEffectiveness` | true | weapon condition bands scale player damage; armour condition scales reduction |
| `pcaao.softMaterialRequirements` | true | under-tier weapon hits for `1 - min(0.2*tiers, 0.9)` instead of 0 |
| `pcaao.equipmentDamageEnhanced` / `fadingEnchantedItems` | false | wear is DFU's `damageEquipment` (formulas.js:275) |
| `roleplay-realism.advancedArchery` | true | bow draw-time hit/damage (ranged; hook only) |
| `roleplay-realism.weaponSpeed` | true | **inert while RRI weaponBalance is on** (`rrInstall.js:99`) |
| `roleplay-realism.weaponMaterials` | true | registers `calculateWeaponToHit` (material x3) - **read only by the stock core** (`formulas.js:334`); PCAAO uses `material*2+2` (`pcaao.js:211`). Dead under defaults. |
| `roleplay-realism.classicStrengthDamageBonus` | false | would wrap PCAAO's damageModifier (rrInstall.js:117-118) |
| `roleplay-realism.equipDamage` | false | armour wear x5 off |
| `roleplay-realism-items.weaponBalance` | **true** | weapon min/max table replaced (`rriRealism.js:125-146`, `rriInstall.js:45`) and swing time replaced (`rriKits.js:34`, `rriInstall.js:46`) |
| `meanerMonsters` | true | monster rows (ENM area) |

Online, `modSettings.js:1401-1425` forces the room's whole-mod defaults (`onlineLane.js`), so the table above is what
every online player runs. Install order: `installPcaao()` runs at module evaluation of `world/worldTick.js:49`;
`installRoleplayRealismItems()` / `installRoleplayRealism()` run later in `scenes/shared.js:731-732` and chain onto the
PCAAO doors they find (`rrInstall.js:50-55`, `:117`). Order is therefore correct (RR wraps PCAAO), but it is
import-order dependent: if `installRoleplayRealism` ever ran first, `installPcaao` would overwrite RR's
`damageModifier` / archery wrappers without chaining (registerFormulaOverride is a plain Map set).

**Controls gameplay: PCAAO (`pcaaoAttackDamage`).** The stock FormulaHelper port (`formulas.js:316-387`) is reachable
only when a player turns `armorHitFormulaRedone` off offline. The formula *tail* (`formulas.js:388-428`) runs for both.

### Two implementations of the same thing that disagree

| Quantity | Stock core (formulas.js) | PCAAO core (pcaao.js) | Also |
|---|---|---|---|
| Base to-hit | `skill + toHitMod` (:323) | `ceil(skill*1.5)` (:793) | |
| Material to-hit | `material*10` or RR `material*3` (:334) | `material*2+2` (:211, :851) | combatStats.js shows the right one per core |
| Armour | adds `armorValues[part]` to hit chance (:186) | monsters: adds `armorValues`; class foes: flat **60**; player: flat **100 - enchant - armourPoints** (:213-220); then **% damage reduction by material row** (:611-665) | |
| Dodging | `-floor(dodge/4)` | `-int(dodge/2)` | |
| Crit | chance = crit skill, +crit/10 to hit, no damage (:152-157) | chance `int(crit/(4 - luckTerm))`, x`(1 + int(crit/5)*0.05)` damage, +crit/4 hit (:280-285, :794-803) | |
| STR damage | `floor((STR-50)/5)` (:46) | `floor((STR-50)/10)`, **x2 for two-handers and bows** (:346) | combatStats.js:155 matches |
| Proficiency (expert) | `+level/3+1` dmg, `+level` hit (:122-133) | stat-based per skill (:100-135) | |
| Racial | DarkElf/Redguard/WoodElf level-based (:136-147) | stat-based per race+skill (:137-209) | preview `?abilities` replaces both with stance-only (racialIdentity.js:77) |
| Enemy-type bonus | `+-level` (:102-118) | **random** `Range(0, bonus)` and willpower-based (:287-310), **no Human-affinity arm** | combatStats.js:144,148 shows the **stock** one under PCAAO (wrong core) |
| Skeletal | `isSkeletalTarget` registry (DEX can extend) (:219-222) | **hard-coded careerIndex 15**, registry ignored (:336) | |
| Silver x2 | skeletal only | skeletal + careers 9,14,18,19,23,28 (:329), **no isClass check** | |
| Under-tier weapon | 0 damage + message (:317-321) | x(1-0.2/tier, min 0.1) (:772-777) | |
| Unarmed class enemy | `handToHandAttackDamage` from h2h skill (:197-209) | **0 damage** (pcaao.js:312-327, player=false adds only damageModifier=0) | |
| Body-part table | 20-slot DFU table | PCAAO table (more chest/legs) (:269) | |
| Wear | before reduction: n/a | after reduction if wear module off (:912) | |
| Off-hand share | before wear (:381) | after reduction (:909) | |
| Armour pierce | adds `(100-armour)*pierce` to **hit chance** (:187) | restores pierce share of the **damage reduction** (:904-908) | |

## 1. Pipeline, player -> enemy (deliverable 1)

All client-side. The relay only sees the final number (puppet / room foe: `damageFoe` sends `onFoeHit`/`onPeerHit`
with `dmg`, it never re-rolls; duels are the exception, see `duelCombat.js`). `+` additive, `x` multiplicative,
`R` = rounding point, `C` = clamp.

**A. Initiation and timing**
1. `combat/weaponRig.js:644 frame()` builds `canAttack` (:668: drawn, `equipCountdown<=0`, no spell in hand, not
   climbing) and calls `playerWeapon.gesture(dx,dy,held,dt,...)` (:715), after the technique key (`stepTechnique`, ABL).
2. `combat/playerWeapon.js:231 gesture()`: drag mode (trail length / longest screen side >= `WeaponAttackThreshold`,
   direction -> strike, :268-277) or click mode (:259-266: one of 6 `CLICK_ATTACK_DIRECTIONS` at equal odds,
   `_rollClickStrike` :280). `_attack` -> `_nextStrike` -> `strikeHandOf` (twoHands/handsLaw.js:35-45: dual-wield
   alternates hands inside `FLURRY_WINDOW` 0.75 s and starts the flurry strike at frame 1) -> `_swing` :185 ->
   `characters/weaponStates.js:133 machineAttack` (refused while `now < cooldownUntil` or the state cannot change).
3. Off-hand strike only: `offHandHold` (handsLaw.js:100) adds whole hold ticks for `swingHeft(w*1.5)/swingHeft(w)`.
4. `weaponRig.js:732` -> `playerWeapon.update(dt)` :340 -> `weaponStates.js:173 machineStep`. Tick length
   `getMeleeWeaponAnimTime(liveSpeed, ctx)` :7 = override `rriAnimTimeOverride` (rriKits.js:34 ->
   `rriMeleeWeaponAnimTime` rriRealism.js:153: STR and weight fold into an "adjusted speed", then
   `swingFrameSeconds` weaponStates.js:61 `C[0.09,0.40]`) -> `paced()` :79 (`/(1+pace%/100)`, pace sum `C<=50%`,
   floor 0.09) -> burden x (light flail 0.87, fists+shield 1.15; meleeRework.js:146-152) `C[0.09,0.40]` ->
   **`/ tempo` (technique) with no floor** (weaponStates.js:157 and :184). `acc` is reset to 0 on each tick (:187),
   so at a frame rate a tick lasts `ceil(tick/dt)*dt`. 5 ticks per swing (`MELEE_NUM_FRAMES`), event `'hit'` at
   frame 2 (:202).
5. Scene handler on `'hit'`: dungeon `dungeonContext.js:7729-7765` (bow -> `fireArrow`; else `resolvePlayerHit`
   :4566, then `drainFatigue(SWING_FATIGUE_COST)` always and `tallySwingSkills` only if something connected);
   exterior `exterior.js:6327-6335` -> `exteriorFoes.js:1174 resolvePlayerHit`; interiors `worldModes.js:11716-11752`
   (guards first, then foes); city guards `cityGuards.js:788`.

**B. Reach and target selection** (`playerWeapon.js:375 resolveHit`)
6. For each live foe: `canSee(f)` = distance eye -> foe mid-capsule; `inView` = inside the **whole camera frustum**
   (`dungeonContext.js:7703-7709`, `player/cameraView.js:2`); `losClear` = collider ray. `playerMeleeCanHit` (:46):
   `dist <= WEAPON_REACH (2.25 + 0.25 = 2.5 m)` and in view and LOS. **Every** foe passing is struck. DFU's attack box
   is not modelled; the cone is the view frustum, and the FOV setting runs 60-120 deg (`ui/settingsLaw.js:58`).
   Technique blows use `blowReaches` instead. Protected (ally/pacified) foes are struck only if nothing else was
   (:444-447).
7. Per foe: `backstabOf(foe)` = `hostCombat.js:155 backstabChanceOf` (back-facing -> the Backstabbing skill value;
   tallies the skill too). `playerAttackOptions` :460: swing mods (`SWING_MODS` :28: Up -4 dmg/+10 hit, DownRight -2/+5,
   DownLeft +2/-5, Down +4/-10, Left/Right 0/0). Off-hand: `+offHandToHit(AGI)` (-10..0) and `OFF_HAND_BLOW`
   (`blowShare` x0.8 R, `blowWeight` 0.8). Technique: `+tb.toHit`, `+tb.damageMod`.

**C. `formulas.js:299 calculateAttackDamage`** (the door both cores share)
8. `noteSkillChallenge` (:301-302). If an override core is registered and does not decline (:313-314) -> **PCAAO core**
   (`pcaao.js:750 pcaaoAttackDamage`):
   1. Enemy attacker only: weapon dropped if the natural attack averages higher (:764-769).
   2. Soft material: `matReqDamMulti = 1 - min(0.2*(minMetal - material), 0.9)` (float32) (:772-777).
   3. `chanceToHitMod = ceil(skill*1.5)` (:793).
   4. Crit roll first (:794-803): `dice100(int(crit/(4 - floor((LUC-50)/25))))`; on crit
      `critDamMulti = 1 + int(crit/5)*0.05` (crit 100 -> x2.00, 140 -> x2.40) and `+int(crit/4)` to hit.
   5. Player only (:804-813): `+damageMod` (swing + technique), `+toHitMod`; proficiency (:100) and racial (:137);
      `+backstabChance` **to hit**.
   6. Body part from `PCAAO_BODY_PARTS` (:814).
   7. Weapon: `+material*2+2` to hit (:851); RR draw-time hit for bows (:852).
   8. `pcaaoSuccessfulHit` (:257): `+armorToHit` (monster armorValues; class foe 60; player 100 - mods) `+adrenaline`
      `+enchant to-hit` `+statDiffs` (LUC/10, AGI/4, SPD/8, -round((tLUC-50)/10)) `-int(dodge/2)` `+adjustments`
      (+50 monster, -50 always, -biography for the player) `C[3,97]`, `dice100`.
   9. Hit -> `pcaaoWeaponAttackDamage` (:332): roll `range(itemMin, itemMax)` (RRI table; `hardened` craft %, R) ->
      **`weaponDamageMods`** (entityMods.js:75: melee-steady floor, loot affix %, heirloom %; `trunc`) `+damageModifiers`;
      skeletal (careerIndex 15): `trunc(/2)` unless flag 0x10 (never set), silver x2; silver x2 for careers in
      `SILVER_DOUBLED_CAREERS`; `+STR term` (x2 for two-handers and bows); `+material modifier` (-1..6); `<1 -> 0`;
      `+pcaaoBonusOrPenaltyByEnemyType` (random); **`weaponBlowMods`** (entityMods.js:26, ceiling frame open, s.2);
      RR draw damage for bows.
   10. Backstab: `dice100(backstab)` -> x3 (:857).
   11. Poison dose spent (:860-863).
   12. `max(0,d)`; crit `x critDamMulti` R (half-even, float32) (:866); soft-material `x` R (:868).
   13. Shield block roll for a shielded target (:874-884) (module state `shieldBlockSuccess`).
   14. Condition bands, player weapon only (:885-887): >=76% x1.0 (bonus bands need the wear module), 61-75 x1,
       41-60 x0.85 (blunt 0.9), 16-40 x0.7 (0.8), 6-15 x0.45 (0.65), 0-5 x0.25 (0.5). R.
   15. `if (damage < 1) return damage` (:888): skips wear and reduction.
   16. Armour reduction (:895-903): a monster with no armour item on that part -> career row
       (`pcaaoPercentageReductionCalculationForMonsters` :667: x1 for most, Skeletal x0.8, Gargoyle blunt 1.21 / edged
       0.71 ...) minus natural resist; an armoured part -> material row `R(d * (min(base*cond, cap) - natResist))`
       (:611). `natResist = 0.002(END-50)+0.001(STR-50)+0.001(WIL-50)`, **unclamped** (:743).
   17. Armour pierce (:904-908): `p = registrant (mace 1/2; flail, warhammer, light flail, crossbow, ballista 1/3) +
       (1-p)*technique pierce`; `d = round(d + (unreduced - d)*p)`.
   18. Off-hand share x0.8 R (:909). Wear (`damageEquipment`, formulas.js:275) on the reduced number (:912).
   The **stock core** instead runs formulas.js:316-387 (table in s.0).
9. Tail (both cores, formulas.js:388-428), in order:
   1. `previewPhysicalActor(attacker)` (offline `?abilities` preview only): x1.20 R (:388-390).
   2. Enemy attacker: `x damageScale` R min 1 (:391-393). Enemy -> player: `x foeDamageMult()` (blight) (:394).
   3. Player attacker: `x mentorGearScale` if < 1 (:395-398). Player target: `x mentorDamageTakenMult` if > 1 (:399-402).
   4. `blowTaken` (blowTaken.js:20): product of registrants (`shield-block` meleeRework.js:145; `tell-stagger`,
      `tell-overreach`, `tell-aimed` ai/tactics.js:183/190/553; `revenant` revenant.js:467) R min 1 (:404).
   5. `racialGuardDamage` (preview only) (:405). Break concealment (:406).
   6. `whole` roll against `blowWeight` (off-hand 0.8) (:407); **Strikes enchant payloads** may change the damage
      (:409-414), after armour and after blowTaken (MAG hook).
   7. Player struck hooks and attack-on-player hook (enemy -> player) (:416-423).
   8. **Player strike listeners** (:424-427) with this damage: `melee-cleave` (meleeCleave.js:17), martialStrike,
      lootStrike (leech), sets ... (ABL / EQP hooks).
   9. `report()` -> `_playerAttackHook` (HUD) and resolution listeners (:305-311).

**D. Back in `resolveHit`** (playerWeapon.js:399-414)
10. Ability blow: `previewDamage` (abilities/previewHits.js:103) `R(rolled*(mult+bonus)*share)` min 1; plain technique
    blow: `scaleBlowDamage` (techniqueBlow.js:49) R min 1.
11. **`if (dmg > 0 && foeUnaware(foe)) dmg *= 2`** (:408): flat sneak double for plain swings AND technique/ability
    blows (the arrow path skips techniques, arrowFlight.js:341). Melee says nothing: `successfulSneakAttackText` is
    imported at :14 and never called.
12. `applyEdgeRitual` (previewHits.js:80) short blades x1.25 R (ABL).

**E. Scene damage door** (`dungeonContext.js:6839 damageFoe`, `exteriorFoes.js:545 damageFoe`, `cityGuards.js` ~480)
13. Corpse / yield / spare gates; renown mark; `strikeTraits` (boss traits, resist, thorns) for my blows; puppet /
    room foe / arena -> the number is sent, not applied (dungeon :6856-6950, exterior :569-594).
14. Local foe: hostile-to-attacker, `bossTakeAt` (:6976 / :605); exterior only: star-circle ward share and staff-boss
    fighter cap (:556-561); `damageShieldPool` (:6977 / :607); party toughness `partyFoeLoses` (shared foe);
    exterior only: Cromwark ward and titanheart; Sifrit titan cap.
15. **Health write**: `dungeonContext.js:6983`, `exteriorFoes.js:614`, `cityGuards.js:498` (`entity.health -= ...`).
16. Death arm (soul-trap tether, `reportPlayerKill` = on-kill, `raiseEnemyDeath`, loot); on-hit
    `playerWeaponHitEntity` after the door (dungeon :4691, exterior :1207).

## 1b. Pipeline, enemy -> player

1. Foe attack frame (`dungeonContext.js:8027`, event `'hit'`) -> melee arm :7160-7213. Reach:
   `meleeHitConnects(dist, inSight, withinYaw(35.156 deg))` (formulas.js:491: `dist <= 0.25`, or `<= 2.25` inside the
   yaw cone), shaped by `blowConnects` (telegraph). A miss plays the miss sound and rolls nothing.
2. `tallySkill(Dodging)` (:7179). `chooseEnemyWeapon` (formulas.js:263; class foes have no natural span, so an armed
   class foe always keeps its weapon).
3. `calculateAttackDamage(foe, player, {weapon, onMonsterHit, onInflictPoison})` -> PCAAO core:
   - monster: a career in `SPECIAL_WEAPON_MONSTERS` mints a stand-in weapon on **every attack**
     (`pcaaoMonsterWeaponAssign` :699, consumes RNG) for the reduction type only; up to 3 spans, each gated by
     `dfRand()%100 < 50 - 10*(reflexes-2)` and its own `pcaaoSuccessfulHit`; summed (:839-847), then
     `pcaaoHandToHandAttackDamage(..., false)` adds the random enemy-type bonus.
   - class foe: weapon path (:849-864); no damageMod, toHitMod, proficiency, racial or backstab for non-players.
   - the player as target: the to-hit armour term is a flat **100** minus enchant / armour points (:217), so class
     foes land ~96% (probe e2p) and monsters 30-55% (the reflexes gate); armour works only as % reduction by the
     struck piece's material row; natural resist from the player's END/STR/WIL; shield block chance from stats.
4. Tail: `damageScale` (progression, revenant), `foeDamageMult` (blight 1.25), `mentorDamageTakenMult`, `blowTaken`
   (shield-block 5/8/12/18% by shield, staff 10%), `racialGuardDamage`, the foe weapon's Strikes payloads,
   `_playerStruckHook` (`onPlayerStruckByEnemy`, worldTick.js:47) and listeners, `_attackOnPlayerHook`.
5. Scene: `_weighHit` (party scaling `partyFoeHits`, dungeon :6814) -> `blowScaled` (telegraph mult, ai/foeBlows.js:120,
   R min 1) -> `hurtPlayer(dmg)` -> `characters/playerEntity.js:181 hurtPlayer`: god / frozen / veto (:184) -> blow
   evasions (firmament, martial, arcane; :188) -> **`playerDamageMods`** (:143, guard ceiling open: arcane, firmament,
   martial, loot, sets, eg-witness, kt-down, poi-editor) -> `damageShieldPool` (:192) -> spare (duel) ->
   **full-health guard: a foe blow that would take the player from full health below 1 leaves 1 HP** (:202-208) ->
   death saves (loot, sets, eg-fall, kt-fall) (:209-215) -> **health write** (:217) -> hurt listeners -> avoid-death
   hook (health = trunc(max*0.1)) (:220-224) -> death. Exterior: `exteriorFoes.js:741
   blowScaled(partyHit(calculateAttackDamage(...)))`; city guards `cityGuards.js:685` (no party scaling).

## 2. Registrants and caps (deliverable 2)

### 2.1 `registerWeaponBlowMod` (entityMods.js:24; run in Map insertion order inside `weaponBlowMods`, :26-35, which
opens a fresh blow ceiling per call). Found by `grep -rn registerWeaponBlowMod src server`: **7 registrants**.

| Name | File:line | Applies when | Numbers | Through `blowRoom`? | Rounding |
|---|---|---|---|---|---|
| `melee-rework` | combat/meleeRework.js:132 | player attacker with a weapon (also duel stubs: `isPlayer`) | `WEAPON_POWER` x1.00-1.42 (crossbow 1.60, ballista 1.40) then `familyBlow`: hewer (Broadsword) x1.15 vs a foe with no armour item; draw cut (Katana, Dai-katana) **x1.5 at full health**; flow (Saber) +5%/hit to +25% (3 s); short blades **x1.5 unaware**; axes x1.25 under 50% HP; flail **x2 on `Math.random() < 1/7`** | **No** (not a BLOW_TOPS key) | none (float carried to later floors) |
| `sigil` | items/sigil.js:131 | player, weapon with a sigil, not dueling | `sigilPercent` up to 12% | yes `'sigil'` 12 | floor with per-weapon carry |
| `lootPowers` | items/lootPowers.js:430 | player (`mine`), non-warded foe | slayer, bane, cromwark, unaware, sanctified, flow, moon, rage, execute, firstblood, toll, undertow %; **flat**: elemental lines, venom | % yes `'loot'` 240; **flat adds no** | `shareOf` carry; flat floored |
| `sigilSetPowers` | items/sigilSetPowers.js:653 | player, non-warded | dagon, nocturnal (unaware), ruhn, oath, thieftaker, orcsbane, coilscale, wyrd, panoply, starspun, eltheric %; **flat** ruhn sear | % yes `'sets'` 200; flat no | floor + carry |
| `firmamentPowers` | characters/firmamentPowers.js:147 | firmament awake, non-warded (no `peer` / dueling gate) | `blowPct(skill, group, unaware, wounded)` | yes `'firmament'` 50 | `shareOf`, min 1 |
| `weaponMastery` | characters/weaponMastery.js:68 | player online, skill climbed past 100, not dueling | long blade/archery `climb*potency`; axe below 50% HP / blunt above, `2*potency` | yes `'mastery'` 80 | floor + carry |
| `martialPowers` | characters/martialPowers.js:266 | awake martial path | flowing steel stacks, rally, hunter, **cutthroat unaware**, opening strike, frenzy, purge; `MARTIAL_BLOW_MOST` 40 | yes `'martial'` 40 | floor + carry |

`registerWeaponDamageMod` (entityMods.js:22, applied to the **raw roll** before any flat term, no try/catch):
`melee-steady` meleeRework.js:136 (Longsword, Claymore: roll floored at 1/3 of the range), `lootRarity`
lootRarity.js:1693 (affix `damage` %, `trunc`, **not gated on attacker**), `projectLegacy` heirloom.js:116
(per-generation %, `trunc`). None goes through `blowRoom`.

### 2.2 Swing pace (`registerSwingPaceMod`, weaponStates.js:67; summed, `C<=SWING_PACE_MOST 50`, :71-78)

| Name | File:line | Numbers | Gate |
|---|---|---|---|
| `martialPowers` | martialPowers.js:268 (`martialPace` :125) | warblade War Rhythm 15% (10 s after a kill), bladedancer Cyclone 20% (6 s), berserker Frenzy 10% under 50% HP | no dueling gate |
| `weaponMastery` | weaponMastery.js:69 (`weaponMasteryPace` :59) | short blade `climb * potency` | online, not dueling |

Other swing-time inputs outside the pace cap: `registerSwingBurden` (one slot, meleeRework.js:146: light flail x0.87,
fists+shield x1.15), `registerMeleeWeaponAnimTime` (one slot: RRI then RR, rriInstall.js:46 / rrInstall.js:97),
technique `tempo` divisor (ABL), the dual-wield flurry (starts at frame 1: 4 ticks instead of 5) and off-hand hold.
Floor `SWING_FRAME_MIN` 0.09 s/tick = 0.45 s/swing, applied before burden and **not after tempo**.

### 2.3 Guard side (player damage taken)

`playerDamageMods` (playerEntity.js:143) opens a guard ceiling; registrants (`registerPlayerDamageMod`):
arcanePowers.js:232 (Living Aegis via `guardRoom 'arcane'` 20), firmamentPowers.js:152 (`'firmament'` 15, can be a
**negative** take = more damage), martialPowers.js:269 (`'martial'` 30), lootPowers.js:437 (hex / bedrock / last
stand via `'loot'` 55; **dawnward 100% block, raven evade, bulwark flat, unyielding per-hit cap bypass the ceiling**),
sigilSetPowers.js:656 (Unbroken / oath hold / numidium via `'sets'` 50; **orcsbane ward pool and panoply reprieve
pool bypass**), plus host vetoes `eg-witness` world.js:6740, `kt-down` ketchClient.js:206, `poi-editor`
poiEditorMount.js:65 (all x0). Outside the ceiling entirely: PCAAO armour rows and natural resist,
`blowTaken` shield-block (meleeRework.js:145), `racialGuardDamage`, `mentorDamageTakenMult`, `damageShieldPool`,
evasions (`registerPlayerBlowEvasion` x3), death saves, the full-health one-shot guard.

### 2.4 Is BLOW_MOST (43.18x) enforced as a composite?

`BLOW_MOST = prod(1 + top/100)` over `BLOW_TOPS` (powerCeiling.js:6) = 1.12 x 3.0 x 3.4 x 1.5 x 1.8 x 1.4 = **43.1827**.
`blowRoom` (:28-36) clamps a take to `min(BLOW_MOST / k, top_registry / own_registry)`. Because the per-registry tops
multiply to exactly BLOW_MOST, the composite term can never bind before the per-registry terms do. Probe
`blowCeiling` (melee_core_probes.json): asking every registry 10x its top inside one ceiling takes exactly each top,
product 43.1827, `compositeEverBinds: false`; a further sigil or anonymous take gets 0. Outside a ceiling frame
(`_blow === null`, e.g. a direct `blowRoom` call) nothing accumulates: two `loot` calls each take 240.
Guard side: identical construction, `GUARD_LEAST` = 0.45 x 0.5 x 0.85 x 0.7 x 0.8 = **0.1071**; a negative firmament
take (-50) multiplies `k` by 1.5 and is accepted, but the per-registry `own` still caps loot at 55 afterwards (probe:
`lootAfterNegative: 0` once loot was full).

**Conclusion: BLOW_MOST is per-registry only in effect; it caps the % part of 6 of the 7 blow registrants and
nothing else.** Multipliers on the same blow that never enter the ceiling (player -> monster, defaults):

| Uncapped term | Where | Max |
|---|---|---|
| melee-rework weapon row x family | meleeRework.js:132 | Dai-katana 1.12 x 1.5 = **1.68** (full-HP foe); dagger 1.33 x 1.5 = **1.995** (unaware); flail 1.03 x 2 = 2.06 (1/7); crossbow 1.60 |
| weaponDamageMods on the roll | entityMods.js:75 | loot affix % + heirloom % (EQP) |
| flat loot / set adds | lootPowers.js:162, sigilSetPowers.js:181 | elemental, venom, sear |
| backstab | pcaao.js:857 | **x3** at Backstabbing 100 (always) |
| crit | pcaao.js:866 | **x2.0** at crit 100, x2.4 at 140 |
| sneak double | playerWeapon.js:408 | **x2** |
| technique / ability mult | techniqueBlow.js:49, previewHits.js:103 | ABL |
| edge ritual | previewHits.js:85 | x1.25 |
| preview actor | formulas.js:388 | x1.2 (offline preview) |
| condition band | pcaao.js:886 | x1.0 max (x1.3 only with wear module on) |
| cleave | meleeCleave.js:17 | +50% x2 foes / +60% x3 (Claymore) as extra hits |

Actual maximum product of multiplicative terms on one melee blow (dagger, unaware, back-facing, crit 100, all six capped
registries at top, edge ritual): 43.18 x 1.995 x 3 x 2.0 x 2 x 1.25 = **~1,292x** the post-flat base (before
technique multipliers; flat terms and floors aside). Probe `sneakStack` measured the unaware x backstab part alone
with crit 100, dagger daedric, STR 100: mean per hit 24.3 front -> 218.1 unaware+back-facing = **x8.96**
(x3 backstab x2 sneak x1.5 rework on top of the same crit).

## 4. Numerical tables (deliverable 4)

Script: `node tools/combatAudit/meleeCore.mjs [--n 2000] [--quick]` (258 s for the full grid on this machine), then
`node tools/combatAudit/meleeCoreSummary.mjs`. It imports and installs the production modules the way the game does
(`installPcaao()` with the live default switches, RRI weapon damage and swing-time overrides, the melee rework and
swing law by import, RRI custom templates for 513/514) and calls `calculateAttackDamage` (formulas.js:299) and
`getMeleeWeaponAnimTime` (weaponStates.js:7). `Math.random` is replaced by a seeded mulberry32; 2000 swings per cell.
Corrected 2026-11-30 (cross-validation): the script now installs RRI and RR exactly as the boot does (`installRoleplayRealismItems()` and
`installRoleplayRealism()`, `scenes/shared.js:733-734`, after PCAAO). That adds what the hand-picked installs missed:
RRI's template patches (`rriItems.js:38-59`: weights of Shortsword 116, Wakizashi 117, Katana 121, Dai-katana 123,
Mace 124, Warhammer 126), RRI's enemy equipment assigner (class foes' kit) and RR's hooks. Only swing periods (through
the patched weights) and the class foe's kit move; per-hit damage is unchanged. Moved rows are marked below. It also
writes `melee_core_speed.csv` (the Speed axis, s.4.9).

- `docs/archive/combat-audit/data/melee_core.csv` - **21,720 rows**: 18 melee templates x 10 materials (iron..daedric) + hand to
  hand, x skill {1,25,50,75,100,140} x STR {30,50,75,100} x 5 targets. Columns: hit rate, mean per hit, mean per swing,
  max hit, tick, swing period (nominal and quantised at 60 fps), DPS (both), the rework's weapon row.
- `docs/archive/combat-audit/data/melee_enemy_to_player.csv` - 8 foes x 6 player armour sets.
- `docs/archive/combat-audit/data/melee_core_probes.json` - the targeted probes cited in s.2 and s.5;
  `melee_core_summary.json` - the tables below.

Model notes (what the numbers are and are not): player Breton level 10, no expert proficiency, all skills set through
`skillOverrides` to the listed value (effective skill: overrides skip `masterCappedSkill` and the `effectiveSkill` soft
cap, so 140 is the effective ceiling = raw 200; a raw 140 is effective 112), other stats 50,
**SPD 50** (s.4.9 has the Speed axis), weapon at 100% condition (held there), click attacks (6 directions at equal odds, so the swing mods average
to 0 damage and 0 to-hit). Targets level 10, Dodging `5+3*level`, stats 50, health held at 75% (so the Katana /
Dai-katana full-health draw cut and the axe finisher are off; first-hit x1.5 / last-half x1.25 are on top). Monster
targets: careerIndex -1 (career row x1.0), `armorValues` 30 / 0 / -50 on every part (the stats card's "soft / tough /
armoured" foes). Class targets: careerIndex 16, full chain mail or full daedric plate. No blow registrants active
(no sigil, loot powers, sets, firmament, mastery or martial path), no backstab, aware foe. No anomalies: 0
non-finite, 0 negative, 0 zero-damage cells.

### 4.1 Weapons at a mid build (steel, skill 50, STR 50) vs the armour-0 monster
| weapon | hit | perHit | swing s (60fps) | dps |
|---|---|---|---|---|
| Claymore | 0.612 | 13.13 | 1.250 | 6.42 |
| Saber | 0.560 | 11.89 | 1.083 | 6.14 |
| Dai-katana | 0.574 | 12.39 | 1.167 | 6.09 |
| Warhammer | 0.592 | 13.65 | 1.333 | 6.06 |
| Flail | 0.589 | 12.32 | 1.250 | 5.81 |
| Mace | 0.616 | 10.54 | 1.167 | 5.56 |
| Broadsword | 0.586 | 10.10 | 1.083 | 5.46 |
| War Axe | 0.597 | 11.45 | 1.250 | 5.46 |
| Longsword | 0.603 | 9.64 | 1.083 | 5.37 |
| Katana | 0.553 | 9.65 | 1.083 | 4.92 |
| Battle Axe | 0.603 | 9.12 | 1.167 | 4.71 |
| Light Flail | 0.571 | 8.22 | 1.000 | 4.69 |
| Staff | 0.567 | 7.81 | 1.083 | 4.09 |
| Archer's Axe | 0.571 | 8.19 | 1.167 | 4.01 |
| Wakizashi | 0.539 | 7.34 | 1.000 | 3.96 |
| Tanto | 0.518 | 6.87 | 0.917 | 3.88 |
| Shortsword | 0.541 | 6.88 | 1.000 | 3.72 |
| Dagger | 0.493 | 5.99 | 0.917 | 3.22 |
| *Hand-to-hand* | 0.576 | 8.78 | 0.917 | 5.52 |

Corrected 2026-11-30 (cross-validation): Warhammer was first at 6.46 dps (1.250 s); RRI's weight patch (7 -> 8.5) slows its steel swing to 1.333 s.

### 4.2 End build (daedric, skill 100, STR 100): armour-0 monster vs a daedric-plated class foe
| weapon | dps vs monster | perHit | dps vs daedric plate | perHit | plate/monster |
|---|---|---|---|---|---|
| Claymore | 31.75 | 38.16 | 10.82 | 13.01 | 0.34 |
| Staff | 31.58 | 35.23 | 12.61 | 14.06 | 0.40 |
| Warhammer | 31.34 | 40.24 | **18.79** | 24.13 | 0.60 |
| Flail | 30.23 | 38.92 | 18.13 | 23.34 | 0.60 |
| Dai-katana | 29.41 | 35.64 | 10.00 | 12.13 | 0.34 |
| Saber | 27.76 | 31.36 | 9.48 | 10.70 | 0.34 |
| War Axe | 27.06 | 34.78 | 9.19 | 11.81 | 0.34 |
| Tanto | 26.68 | 25.18 | 8.80 | 8.29 | 0.33 |
| Mace | 26.35 | 29.54 | **18.65** | 20.91 | 0.71 |
| Shortsword | 25.69 | 24.22 | 8.62 | 8.14 | 0.34 |
| Dagger | 25.36 | 24.00 | 8.50 | 8.05 | 0.34 |
| Broadsword | 24.57 | 27.36 | 7.17 | 8.01 | 0.29 |
| Light Flail | 24.40 | 25.30 | 14.61 | 15.15 | 0.60 |
| Archer's Axe | 23.55 | 26.17 | 7.94 | 8.83 | 0.34 |
| Wakizashi | 22.75 | 23.51 | 7.70 | 7.91 | 0.34 |
| Longsword | 22.67 | 25.30 | 7.59 | 8.50 | 0.34 |
| Katana | 21.79 | 24.46 | 7.40 | 8.29 | 0.34 |
| Battle Axe | 21.25 | 25.72 | 7.26 | 8.73 | 0.34 |
| *Hand-to-hand* (STR 100) | 27.55 | 26.13 | - | - | - |

Corrected 2026-11-30 (cross-validation): Shortsword was 23.55 / 7.90 (1.000 s swing, now 0.917 s: RRI weight 2.5 -> 2), Wakizashi 24.82 / 8.40
(0.917 s, now 1.000 s: weight 2 -> 2.25). Per-hit columns are unchanged.

Spread: best/worst weapon 1.49x vs monsters, 2.62x vs plate. Blunt with armour pierce (mace 1/2, flail family 1/3)
keeps 60-71% of its monster DPS against daedric plate; everything else keeps ~34% (edged row 10 = 0.34). Staff
(blunt row, 2H STR x2, rework x1.31) is a top-2 weapon in both columns.

### 4.3 Hit chance vs skill (Longsword, steel, STR 50) - PCAAO, clamp 3..97
| skill | monster av6 | monster av0 | monster av-10 | class chain | class daedric |
|---|---|---|---|---|---|
| 1 | 0.171 | 0.027 | 0.027 | 0.027 | 0.032 |
| 25 | 0.539 | 0.245 | 0.032 | 0.333 | 0.339 |
| 50 | 0.900 | 0.603 | 0.124 | 0.700 | 0.706 |
| 75 | 0.968 | 0.950 | 0.505 | 0.965 | 0.969 |
| 100 | 0.974 | 0.974 | 0.892 | 0.973 | 0.972 |
| 140 | 0.977 | 0.977 | 0.977 | 0.975 | 0.970 |

Accuracy saturates near skill 75 for everything but the armoured monsters; past that, skill pays only through crit
(`int(crit/4)` hit bonus, `1+int(crit/5)*0.05` damage). Class foes in chain and daedric are equally easy to hit
(flat 60, pcaao.js:218).

### 4.4 Material ladder (Longsword, skill 75, STR 75)
| material | hit av0 | perHit av0 | hit plate | perHit plate |
|---|---|---|---|---|
| iron 0 | 0.946 | 11.70 | 0.965 | 3.87 |
| steel 1 | 0.950 | 12.62 | 0.977 | 4.22 |
| silver 2 | 0.952 | 12.77 | 0.973 | 4.27 |
| elven 3 | 0.959 | 13.77 | 0.971 | 4.56 |
| dwarven 4 | 0.963 | 15.06 | 0.969 | 5.06 |
| mithril 5 | 0.970 | 16.01 | 0.974 | 5.32 |
| adamantium 6 | 0.967 | 16.28 | 0.973 | 5.41 |
| ebony 7 | 0.962 | 17.60 | 0.969 | 5.86 |
| orcish 8 | 0.967 | 18.39 | 0.974 | 6.05 |
| daedric 9 | 0.964 | 19.31 | 0.969 | 6.59 |

Iron -> daedric = +65% per hit (flat +7 material modifier on a 2..15 roll); to-hit +2/tier is lost under the clamp.

### 4.5 Strength (steel, skill 75, armour-0 monster): per hit and swing period
| STR | Longsword perHit | swing s | Claymore perHit | swing s | Dagger perHit | swing s |
|---|---|---|---|---|---|---|
| 30 | 8.50 | 1.083 | 9.93 | 1.250 | 5.35 | 0.917 |
| 50 | 10.67 | 1.083 | 13.98 | 1.250 | 6.61 | 0.917 |
| 75 | 12.62 | 1.083 | 19.28 | 1.167 | 8.79 | 0.917 |
| 100 | 16.37 | 1.083 | 27.05 | 1.167 | 12.78 | 0.917 |

PCAAO doubles the STR term for two-handers (pcaao.js:346): STR 30 -> 100 is +53% for a Longsword, **+172% for a
Claymore**, +139% for a Dagger (the dagger's x1.33 rework row multiplies the STR term too). At 60 fps the swing
period only moves in whole-frame steps of 5/60 s; RRI's weight term barely moves it.

### 4.6 Skill past 100 (daedric Longsword, STR 100, armour -10 monster)
skill 100: hit 0.957, perHit 25.06, 22.1 dps; skill 140: hit 0.972, perHit 30.76, 27.6 dps (+25%, all from crit:
chance 25% -> 35%, multiplier x2.0 -> x2.4). Hand-to-hand gains more from the same 40 points (s.4.7).

### 4.7 Hand-to-hand vs weapons (armour-0 monster, STR 100)
| skill | h2h hit | h2h perHit | h2h dps | daedric Longsword dps |
|---|---|---|---|---|
| 50 | 0.595 | 14.19 | 9.21 | 14.64 |
| 75 | 0.938 | 19.35 | 19.80 | 20.37 |
| 100 | 0.967 | 26.13 | **27.55** | 22.67 |
| 140 | 0.966 | 40.16 | **42.32** | 27.60 |

Bare hands at skill 100 out-damage 12 of the 18 daedric weapons; at skill 140 they beat every weapon's skill-100 row
and the Longsword's skill-140 row by 53%, and they need no metal against `minMetalToHit` foes (MEL-16).

### 4.8 Enemy -> player (level 10 foes, PCAAO, player stats 50, `melee_enemy_to_player.csv`)
| foe (mobile id) | none | leather | chain | steel | dwarven | daedric |
|---|---|---|---|---|---|---|
| Rat (0) per attack | 0.83 | 0.87 | 0.67 | 0.50 | 0.61 | 0.30 |
| Orc (7) | 5.33 | 4.03 | 4.39 | 3.65 | 3.94 | 1.48 |
| Skeletal Warrior (15) | 6.40 | 6.19 | 4.91 | 5.05 | 4.17 | 2.27 |
| Giant (16) | 6.87 | 5.91 | 7.46 | 5.84 | 5.28 | 3.01 |
| Orc Warlord (24) | 14.60 | 13.58 | 16.71 | 14.11 | 10.81 | 6.30 |
| Daedroth (27) | 14.16 | 12.57 | 13.91 | 11.63 | 9.52 | 5.09 |
| Vampire Ancient (30) | 14.13 | 16.21 | 13.54 | 11.86 | 9.07 | 4.40 |
| class foe 145, armed (hit 90-92%) | 9.91 | 8.05 | 8.41 | 7.69 | 6.63 | 3.58 |

Corrected 2026-11-30 (cross-validation): the class foe row now carries RRI's enemy kit (the boot installs `assignRriEnemyEquipment`): was
10.20 / 8.76 / 8.76 / 7.92 / 6.83 / 3.60 per attack at 95-97% hit (csv before: 10.32 / 8.80 / 8.88 / 7.89 / 6.90 / 3.59).
Monster rows are unchanged. The class foes' "96% in every armour" below now reads 90-92%.

Per-attack noise is about +-1 at n=2000 (chain/leather sometimes read above "none"). Leather to dwarven changes little
(rows 1-6 sit at 0.72-0.92 base); daedric (row 10) halves the hit. Class foes hit the player 96% of the time in every
armour (player armour-to-hit term is a flat 100, pcaao.js:217); monsters 30-55% (the 50% reflexes gate per span).

### 4.9 Speed axis (added 2026-11-30, cross-validation; `melee_core_speed.csv`, `melee_core_summary.json speedAxis`)
Every table above is SPD 50. Same model, armour-0 monster, 60 fps, DPS at SPD 50 / 80 / 100 / 115 (115 = Firmament +15):

| weapon (daedric) | skill / STR | 50 | 80 | 100 | 115 | swing s 50 -> 100 | x 50 -> 100 |
|---|---|---|---|---|---|---|---|
| Longsword | 50 / 50 | 11.08 | 13.63 | 16.73 | 17.89 | 1.083 -> 0.750 | 1.51 |
| Longsword | 100 / 100 | 22.67 | 29.57 | 32.73 | 33.17 | 1.083 -> 0.750 | 1.44 |
| Dagger | 100 / 100 | 25.36 | 30.80 | 40.00 | 40.59 | 0.917 -> 0.583 | 1.58 |
| Claymore | 100 / 100 | 31.75 | 39.62 | 44.26 | 43.60 | 1.167 -> 0.833 | 1.39 |
| Warhammer | 100 / 100 | 31.34 | 38.73 | 46.01 | 46.47 | 1.250 -> 0.833 | 1.47 |
| Hand-to-hand | 100 / 100 | 27.55 | 33.65 | 43.19 | 43.44 | 0.917 -> 0.583 | 1.57 |

Over all 296 cells SPD 50 -> 100 multiplies DPS by 1.19 / **1.53** / 1.81 (min / median / max); 100 -> 115 adds ~1%
(RRI's anim time stops at Speed 100, only the to-hit term `(speed diff)/8` keeps growing). Fast weapons gain most, so
MEL-16's hand-to-hand lead widens at SPD 100 (43.19 vs daedric Longsword 32.73).

## 5. Findings (deliverable 5)

Severity scale: critical (breaks the game / unbounded) - high (large, reachable in normal play) - medium (sizeable or
narrow reach) - low - info. "Probe" = `docs/archive/combat-audit/data/melee_core_probes.json`.

### MEL-01 - high - Hardened (crafted) armour above value 21 loses all PCAAO material reduction
- Systems: PCAAO armour reduction, crafting (`craftMods.h`), player and any armoured target.
- Where: `pcaao.js:393-395 pcaaoArmorMaterialIdentifier` (= `int(itemArmorValue/2)`), `items/armorMaterials.js:44
  hardArmour` (+h% on the armour value), `pcaao.js:611-615 table()` (missing row -> `reduce(d, 1, 1)`).
- Root cause: the identifier indexes rows 1..10; a hardened piece's armour value can exceed 21, so the identifier
  becomes 11+ and the lookup falls back to "no reduction".
- Expected: harder armour reduces at least as much as the unhardened piece. Actual: a cliff to zero.
- Repro / evidence (probe `hardenedArmourCliff`, 100 edged damage, natural resist 0): Daedric h=0 -> 34 taken,
  **h=+3 -> 100 taken**; Orcish h=0 -> 42, h=+3 -> 34, **h=+16 -> 100**; Ebony h=+40 (craftwork swing) -> 100.
  `craftModsOf` (net/craft/craftLaw.js:146) rolls h in [-20, +20] (`CRAFT_SWING`), [-40, +40] craftwork, and smithing
  makes Daedric plate (professions/smithItems.js:31).
- Fix: derive the identifier from the unhardened material value (or clamp it to 10) and apply hardness as its own
  factor on the reduction. Regression risk: low (only pieces over value 21 change). Status: **verified-by-script**.

### MEL-02 - high - Two-handed cleave stacks per struck foe and bypasses the secondary's armour
- Systems: melee rework cleave, resolveHit target selection, scene damage doors, boss spell multipliers.
- Where: `meleeCleave.js:17` (player strike listener, every foe the swing struck), `items/sigilSetPowers.js:244
  cleaveNear`, `magic/hostMagic.js:236 hurtFoe` -> `dungeonContext.js:3385` / exterior sinks -> `damageFoe(kind:'spell')`.
- Root cause: `resolveHit` strikes every foe in reach (playerWeapon.js:416-433) and each strike fires the listener, so
  each struck foe cleaves its `count` nearest neighbours, which are usually the other struck foes. The cleave amount is
  the primary's post-armour, post-crit, post-backstab number and lands as a `'spell'` hit: no armour row, no
  blowTaken, spell-kind boss rules (`exteriorFoes.js:556` staff-boss / Sifrit spell-taken multipliers) apply.
- Evidence (reading, `TWO_HANDED_CLEAVE` 2 x 50%, `CLAYMORE_CLEAVE` 3 x 60%, 3 m): 3 foes in reach with a War Axe ->
  each takes 1 + 2 x 0.5 = **2.0x** per swing; 4 foes with a Claymore -> each takes 1 + 3 x 0.6 = **2.8x**. An
  unarmoured primary (x1.0 row) cleaving to a daedric-plated secondary hands it ~3x what its armour would let through
  (rankEndPlate vs rankEnd ratio, s.4).
- Fix: cleave once per swing from the first primary, skip foes this swing already struck, and land it as a melee blow
  through the secondary's own reduction. Regression risk: medium (two-hander feel). Status: **verified-by-reading**.

### MEL-03 - high - Backstab x3, sneak x2 and several "unaware" bonuses all stack on one blow
- Systems: playerWeapon resolveHit, PCAAO backstab, melee rework short blades, loot/sets/martial/firmament unaware
  lines, ability `unawareBonus`.
- Where: `pcaao.js:857` (x3 on `dice100(Backstabbing)`, and `+Backstabbing` to hit at :812), `playerWeapon.js:408`
  (x2 if unaware, techniques included), `meleeRework.js:126` (short blade x1.5 unaware, uncapped), capped %:
  `lootPowers.js:147`, `sigilSetPowers.js:149`, `martialPowers.js:98`, `firmamentPowers.js:85`; `previewHits.js:116`.
- Root cause: the 2026-11 sneak double (formulas.js:250-253 comment) was added beside DFU's backstab, which already is
  the sneak mechanic; a foe that has not detected you is usually also facing away.
- Evidence (probe `sneakStack`, daedric dagger, skill 100, STR 100, crit 100, Backstabbing 100): mean per hit
  24.3 front -> 72.7 back-facing -> 72.9 unaware -> **218.1 back-facing and unaware = x8.96**. With the six capped
  registries at their tops and edge ritual the multiplicative ceiling is ~1,290x the flat base (s.2.4).
- Fix: make the sneak double and backstab exclusive (take the larger), or fold both into one capped "opening" term;
  count the rework's x1.5 inside a ceiling. Regression risk: medium (stealth builds). Status: **verified-by-script**.

### MEL-04 - medium - BLOW_MOST / GUARD_LEAST are per-registry caps only; the composite never binds
- Where: `characters/powerCeiling.js:4-7, 28-49`.
- Root cause: the composite bound is the product of the per-registry tops, so `min(BLOW_MOST/k, top/own)` always
  equals the per-registry term. Multipliers outside the six registries (melee rework, crit, backstab, sneak, technique,
  edge ritual, weaponDamageMods, flat adds, cleave) are never counted.
- Evidence (probe `blowCeiling`): 10x-top requests take exactly each top, product 43.1827, `compositeEverBinds:false`;
  guard side 0.1071 likewise; a negative firmament guard take is accepted and raises `k` (probe `guardCeiling`).
  Outside a ceiling frame, `blowRoom` accumulates nothing (two loot calls of 1000 -> 240 each).
- Fix: either document it as per-registry, or include the rework row (a `rework` top) and the crit/backstab/sneak
  product in a real composite. Regression risk: depends on the chosen cap. Status: **verified-by-script**.

### MEL-05 - medium - PCAAO crit chance is non-monotonic in Luck (100% at 125-174, 0% at 175+)
- Where: `pcaao.js:280-285 pcaaoCriticalStrike` (luck term clamp discarded, as the C#), mirrored by
  `combatStats.js:72-84 criticalModel`.
- Evidence (probe `critVsLuck`, crit 100, 20k rolls): LUC 50 -> 24.8%, 100 -> 50.1%, **125 -> 100%, 174 -> 100%,
  175 -> 0%, 200 -> 0%**. Crit 0 with LUC 150-174 divides 0/0 (NaN -> no crit). Crit multiplier at crit 100 is x2.0.
- Reach: needs live Luck above 124, i.e. a raised maximum (`statMods.js:46` caps at 100 + statMax; firmament
  `statMax` at firmamentPowers.js:61, fortify-max effects) - STA to confirm how high Luck can go.
- Fix: clamp the luck term to [-2, 2] (the C#'s intent). Regression risk: low. Status: **verified-by-script**.

### MEL-06 - high - Natural damage resistance is unclamped; high END/STR/WIL make armour rows negative
- Where: `pcaao.js:743-748` (C# clamp -0.2..0.2 discarded), used in every reduction (:611, :654, :664, :668).
- Evidence (probe `naturalResist`, 100 damage on a daedric-plated part): stats 50 -> 34 (edged) / 40 (blunt);
  100 -> 14 / 20; 125 -> 4 / 10; **150 -> -6 / 0**; 200 -> -26 / -20; unarmoured 100 -> 80, 150 -> 60. Stats below 50
  raise damage (all 0 -> +20% unarmoured, 54 vs 34 through daedric). A negative number leaves
  `calculateAttackDamage` (no clamp after the core, formulas.js:316-320) and reads as "0 / absorbed" downstream.
- Reach: player stats above 100 need statMax (same as MEL-05); at the cap of 100 the effect is already large: a
  100/100/100 player in daedric takes 14% of an edged blow (86% reduction) before any guard registrant.
- Fix: clamp to [-0.2, 0.2] and clamp the reduced damage at 0. Regression risk: low. Status: **verified-by-script**.
- Reclassified 2026-11-30 (cross-validation): medium -> high, because the Mace of Molag Bal makes the reach real: its
  uncapped Strength gain (STA-15, `artifactEffects.js:120-127`) takes live STR 100 -> 216 in 50 strikes and 530 in 200
  on 0-magicka foes (`tools/combatAudit/xvOver100.mjs`), natural resistance 0.316 -> 0.63 with END/WIL 100, and a
  daedric-plated part then takes 2 -> **-29** of 100 edged damage for the rest of the fight. Luck and the other stats
  stay at <= 115 (STA-11), so this is the one live path above the cap besides combatPercent (STA-05: STR 127, END 124).

### MEL-07 - medium - Class foes inherit monster career rules (Barbarian = Skeletal Warrior, Acrobat/Ranger silver x2)
- Where: `pcaao.js:335-341` (careerIndex 15 halving, `SILVER_DOUBLED_CAREERS` :329 with no `isClass` check),
  `pcaao.js:301-303` (enemy-type group from `enemyEntityGroup(careerIndex)` for class foes), `formulas.js:219-222`
  (stock: documented DFU quirk for 15 only).
- Evidence (probe `classCareerCollision`, longsword, skill 100, STR 75, same mail): Warrior (16) steel 11.37 / silver
  12.19; **Barbarian (15) steel 5.95** / silver 11.36; **Acrobat (9) silver 19.70**, **Ranger (14) silver 21.73**
  (steel ~11.4). `makeEnemyEntity(143)` -> careerIndex 15, isClass true, group by career = Undead (0) (probe
  `barbarianEntity`), so a career with an Undead bonus/phobia flag also applies it to Barbarians.
- Fix: gate all three on `!target.isClass` (or `affinity !== 'Human'`). Regression risk: low. Status:
  **verified-by-script**.

### MEL-08 - medium - Under PCAAO an unarmed class foe deals 0 damage
- Where: `pcaao.js:312-327` (non-player arm adds only `damageModifier`, which is 0 for enemies) reached from :819-826.
- Evidence (probe `classEnemyUnarmed`, mobile 144, STR 80): PCAAO 0.000 per attack (0% "hit"), stock core 3.09.
  Reach: `equipEnemy` arms every class foe (200/200 per type, checked), so it bites only when the weapon is removed:
  `dropWeaponIfTargetImmune` (formulas.js:270) in foe-vs-foe fights against metal-immune monsters, custom/DEX classes
  without kit, companions. Fix: roll the class foe's hand-to-hand span as the stock core does. Risk: low.
  Status: **verified-by-script**.

### MEL-09 - medium - Melee reach is a 2.5 m sphere intersected with the whole view frustum; FOV widens the arc
- Where: `playerWeapon.js:46, :416-433`, inView `dungeonContext.js:7703-7709` (same in exterior via `makeInView`),
  FOV 60-120 (`ui/settingsLaw.js:58`).
- Root cause: DFU's forward attack box is not modelled; every foe within 2.5 m of the eye whose centre is on screen
  and in line of sight is struck. At FOV 120 the horizontal arc on 16:9 is ~150 deg. Combined with MEL-02 this is
  the main multi-target multiplier for melee. Fix: add a yaw cone (the enemy side already uses 35 deg,
  formulas.js:490) or the DFU box. Risk: medium (feel). Status: **verified-by-reading**.

### MEL-10 - low - The hit number and the melee HUD read the pre-sneak, pre-technique number
- Where: `formulas.js:305-311, 428` (`report` inside calculateAttackDamage) vs `playerWeapon.js:406-410` (x2 sneak,
  technique mult, edge ritual after it) and the scene door (boss traits, shields, party toughness).
- Evidence: an unaware blow shows half of what lands. `successfulSneakAttackText` is imported (playerWeapon.js:14) and
  never said for melee (the arrow path says it, arrowFlight.js:341). Strike listeners (cleave, leech, martial
  `struck`) also see the pre-x2 number. Fix: report after resolveHit's last multiplier. Status: verified-by-reading.

### MEL-11 - low - Technique tempo divides the tick after the 0.09 s floor
- Where: `weaponStates.js:157` (`blowSchedule`) and `:184` (`machineStep`): `(m.tick ?? getMeleeWeaponAnimTime(...)) /
  tempo`; the floor lives inside `paced`/`getMeleeWeaponAnimTime` (:12, :82). Any tempo > 1 on a floored swing goes
  below 0.45 s/swing; frame quantisation (one tick per frame, `acc` reset :187) is the only remaining floor
  (60 fps -> 0.0167 s/tick). ABL owns the tempo values. Status: suspected (reading).

### MEL-12 - info - Dead or shadowed switches and code under the defaults
- `roleplay-realism.weaponMaterials` (`rrInstall.js:108`, material x3 to hit) is read only by the stock core;
  `roleplay-realism.weaponSpeed` is shadowed by RRI weaponBalance (`rrInstall.js:99`); `formulas.js:69-81
  WEAPON_MIN_DAMAGE/WEAPON_MAX_DAMAGE` are exported and used nowhere (and disagree with the live RRI table);
  `rrRealism.js:27-28` the `> 8000` draw branch is unreachable after `> 5000` (archery, RNG); `pcaao.js:367, 376`
  `if (pct > 5)` dead (integer percentages); `pcaao.js:216` `<=` off-by-one (harmless). Status: verified-by-reading.

### MEL-13 - low - PCAAO ignores the skeletal-target registry
- Where: `pcaao.js:336` hard-codes careerIndex 15; the registry `formulas.js:215-222` (DEX `isSkeletal`,
  `dexCombat.js:27`) is read only by the stock core. DEX skeletal foes therefore take full damage from edged weapons
  and no silver double under the default core. Fix: call `isSkeletalTarget`. Status: verified-by-reading.

### MEL-14 - info - Blunt weapons are halved against Skeletal Warriors too (DFU-faithful), then x0.8 in PCAAO
- `enemyEquipment.js:94` never sets flag 0x10, so `pcaao.js:337` halves every weapon; PCAAO's career row adds x0.8
  (:672), so a mace does x0.4 of its roll+mods to a Skeletal Warrior while silver gets x2 x0.8 = x1.6. Recorded in the
  code as intentional fidelity; listed because PCAAO's own "blunt" intent is inverted. Status: verified-by-reading.

### MEL-15 - low - Stats card (combatStats.js) disagrees with the live core in places
- Uses the stock `bonusOrPenaltyByEnemyType` under PCAAO (`combatStats.js:144, :148`; live: random PCAAO term);
  omits armour reduction (stated), armour pierce, soft-material, skeletal/silver, condition bands above 75% only with
  the wear module (matches). Status: verified-by-reading.

### MEL-16 - medium - Hand-to-hand keeps pace with or beats weapons at high skill and ignores material immunity
- Where: `formulas.js:66-67` (h2h `skill/10+1 .. skill/5+1`), PCAAO h2h :312-327 (no `minMetalToHit` gate for an
  unarmed attack; weapons need the metal or take the soft-material cut).
- Evidence (grid, s.4.7, STR 100, armour-0 monster): skill 100 -> 27.55 dps vs daedric Longsword 22.67 (beats 12 of
  18 daedric weapons); skill 140 -> 42.32 dps vs 27.60 (+53%). Hand-to-hand is also never worn and never blocked by
  `minMetalToHit`. Base span 11..21 at skill 100 and 15..29 at 140 (linear in skill) against a weapon roll that does not
  grow with skill. Fix: scale the h2h span less steeply past 100 or apply the soft-material cut to bare hands.
  Regression risk: low-medium (monk/claw builds). Status: **verified-by-script**.

### MEL-17 - low - Melee rework state and randomness outside the seeded rolls
- `meleeRework.js:128` flail whip draws `Math.random()` (not the attack's `rolls`), so seeded harnesses and any replay
  diverge; `:110-118` Saber flow is one module-global `{target, n}` (not per attacker, not reset on death, shared by
  duel-stub swings), timed on `performance.now()`. Status: verified-by-reading.

### MEL-18 - low - Order-dependent registries
- `weaponBlowMods` runs registrants in import order (Map insertion); several floor with carries, so the result depends
  on whether `melee-rework` (unfloored multiply) runs before or after them. `registerFormulaOverride` is a plain set:
  RR chains PCAAO only because `worldTick.js` evaluates first (s.0). `weaponDamageMods` has no try/catch
  (entityMods.js:75-79) while blow mods do. Status: verified-by-reading.

### MEL-20 - low - Vampire Ancient (30) takes no silver double while Vampire (28) does
- Systems: PCAAO weapon damage, silver weapons, undead/lycanthrope careers.
- Where: `pcaao.js:329 SILVER_DOUBLED_CAREERS` (`[9, 18, 23, 28, 19, 14]`), applied at `:339` in
  `pcaaoWeaponAttackDamage`.
- Root cause: the list names Werewolf, Ghost, Wraith, Vampire, Mummy, Wereboar; the stronger Vampire Ancient (30) is
  absent, so the lesser vampire is the more silver-vulnerable one.
- Expected: Vampire Ancient at least as silver-vulnerable as Vampire. Actual (probe `silver` in
  `tools/combatAudit/xvOver100.mjs`, longsword, skill 100, STR 50, same seed): Vampire silver 18.45 vs steel 9.23;
  Vampire Ancient silver 9.23 vs steel 9.23.
- Parity: `vendor/pcaao` ships no C# source, so whether the original mod omits 30 too cannot be checked here; DFU stock
  doubles silver only against Skeletal Warriors (`FormulaHelper.cs:740-750`). Liches (32, 33) are not doubled by any
  reference; adding them would be a design choice.
- Fix: append 30 (and gate the list on `isMonster(target)` with MEL-07). Regression risk: low (Vampire Ancients die
  faster to silver). Status: **verified-by-script**.
- Source: cross-validation of external spec B (bug 10) and spec A (3.2), 2026-11-30.

### MEL-19 - info - Hook points owned by other investigators (where they enter the melee pipeline)
- ABL: technique `toHit`/`damageMod`/`armorPierce` (playerWeapon.js:396-401), `previewDamage`/`scaleBlowDamage`
  (:406-407), edge ritual (:410), tempo (weaponStates.js:157/184), martial strike/landed.
- EQP: `weaponDamageMods` (loot affix, heirloom), loot/sets/sigil blow mods, hardness (`hardened`, `hardArmour`),
  condition bands, wear (`damageEquipment`).
- MAG: Strikes payloads after armour (formulas.js:409-414), `enchantChanceToHitMod`, `damageShieldPool`.
- STA: liveStat caps (MEL-05/06), natural resist, guard registrants, the full-health one-shot guard
  (playerEntity.js:202-208: a single foe blow from full health leaves 1 HP), avoid-death 10%.
- ENM: `damageScale`, `foeDamageMult` (blight 1.25), monster armorValues, `SPECIAL_WEAPON_MONSTERS` stand-in weapon
  minted per attack (pcaao.js:699, extra RNG draws), party scaling (`partyFoeHits`, `partyFoeLoses`), telegraph
  `blowScaled`.
- NET: puppets / room foes send the client's number (`damageFoe` divert), duel stub (`duelCombat.js:65-90`: stub is
  `isPlayer:true, peer:true`, so melee-rework rows and armour pierce apply in duels but sigil/mastery/loot do not;
  stand-in stats 50 -> natural resist 0, armour-to-hit 100), `window.__playerEntity` with `?shot`
  (playerEntity.js:33).
