# RNG: ranged combat investigation

Audited commit: **66b316864** (main was fast-forwarded from a7a848ee4 mid-audit; every file:line below is 66b316864).
Investigator: RNG. No production file was modified.

> **Reconciliation note (lead auditor, 2026-11-30).** The first run of `rangedCore.mjs` did not load the melee rework,
> which the game always loads (`sigilSetPowers.js:723` -> `meleeCleave.js` -> `meleeRework.js`). Its `WEAPON_POWER` rows
> multiply ranged blows too: Short Bow x1.42, Long Bow x1.34, crossbow x1.60, ballista x1.40 (`meleeRework.js:41-43`,
> registrant at `:132`). The script now imports it and `data/ranged.csv` / `data/ranged-summary.txt` were regenerated.
> Corrected headline numbers (Archery 100, L30, AV0 foe): Elven Long Bow **21.89 DPS vs Elven Longsword 31.04 = 0.71x**
> (section 4 said 0.55x); Daedric Long Bow 27.14, Daedric crossbow 24.32 (0.90x the bow; at A25 Iron 1.18x), Daedric
> ballista direct 14.11. RNG-10 becomes "crossbow 0.88-1.18x a Long Bow" (not strictly weaker). Tables in sections 2 and 4
> below are the pre-correction numbers; the regenerated files are authoritative. No finding changes severity.
>
> **Correction (cross-validation, 2026-11-30, `work/XV-tools-bench.md`).** The 0.71x above is wrong: the Longsword
> reference was timed with `getMeleeWeaponAnimTime(SPD)` called without a context, i.e. the classic tick
> `3 x (115 - SPD) / 980` (0.536 s per swing at SPD 80). The game installs the RRI swing-time override at boot
> (`rriInstall.js:46`, wrapped by `rrInstall.js:96`; `weaponBalance` defaults on, `modSettings.js:416`), and the weapon
> rig always passes a context, so a Longsword swings at the RRI pace: **0.828 s** (0.833 s framed at 60 fps). The script
> also lacked the RRI damage spans (`rriInstall.js:45`; Longsword 2-15, bows unchanged). With both installed as the game
> installs them (`node tools/combatAudit/rangedCore.mjs --n 4000`, `data/ranged-summary.txt` "Bow vs melee reference"):
> Archery/Long Blade 100, L30, tough foe: **Elven Long Bow 21.89 DPS vs Elven Longsword 19.47 = 1.12x**; Daedric 27.13 vs
> 26.43 = **1.03x**; Iron 1.18x; at 60 fps 1.00-1.15x. Across every rank (A25 L1 .. A140 L30), tough and armoured foes, Iron /
> Elven / Daedric: **0.85-1.23x** (classic timing gave 0.66-1.13x). The Elven-31.0-vs-Daedric-22.7 inversion disappears:
> under RRI the Daedric Longsword (26.4 DPS) out-damages the Elven one (19.5). Bottom line: the Long Bow is at parity with,
> or slightly ahead of, a Longsword of the same metal, not 0.71x of it. The A140 rows were also fixed: Archery is now raw 200
> mastered on the online lane (effective 140 to-hit; it was clamped at 100), and `weaponMastery.js` applies its +40 %
> inside the roll; vs the armoured foe the A140 Elven Long Bow hit share rises 0.726 -> 0.969 (DPS 23.94 -> 30.76).
>
> **Retraction (cross-validation, 2026-11-30): RNG-10 is withdrawn and its entry deleted.** "The crossbow is strictly
> weaker than a Long Bow of the same metal" does not hold in the corrected `data/ranged.csv`: the crossbow / Long Bow DPS
> ratio is 0.80-1.24x across ranks, metals and foes (43 of 150 cells at or above 1.00); at Archery 100 / 140 it is
> 0.87-1.02x (above 1 only through the mail-clad human foe). Per shot the crossbow is +63 % (Iron A100 47.28 vs 29.06). The register and plan entries that
> cite RNG-10 are the lead's to update. The `human` reference foe is now dressed in chain mail (it had no armour
> equipped, so it matched `tough` once to-hit capped); human rows in `data/ranged.csv` changed, no other row did.

Artifacts (all diagnostic, import production modules, change nothing at runtime):

| File | What |
|---|---|
| `tools/combatAudit/rangedCore.mjs` | Damage/shot, hit share, cadence, DPS, shots and arrows per kill for every ranged weapon x material x Archery 25/50/75/100/140 x 3 reference foes x 4 draw times, through `pcaaoAttackDamage` (online defaults). Writes `docs/archive/combat-audit/data/ranged.csv` (2400 rows), prints the summary kept in `docs/archive/combat-audit/data/ranged-summary.txt`. Also flight/drop, tunnelling, kiting, melee reference. |
| `tools/combatAudit/ballistaBurst.mjs` | Drives the real `ArrowFlight` lane with a Royal Ballista bolt; counts blows per body (direct, burst, wall, ground, crowd, Volley line). |
| `tools/combatAudit/pvpRangedRef.mjs` | Runs `siegeRef.refereeBlow` (duel/wild/siege law) and `arenaBlowCap` for each ranged template. |
| `tools/combatAudit/rangedSwingState.mjs` | Steps the real bow machine (`weaponStates.machineStep`) and shows which `SWING_MODS` an arrow is priced with by range, plus the damage each state is worth. |
| `tools/combatAudit/weakPointAutoaim.mjs` | Where a locked ability shot (autoaim `camToward`, chestShare 0.62) first meets the body test, vs the weak-point line (0.78 of height). |

Run all: `node tools/combatAudit/rangedCore.mjs --n 4000 && node tools/combatAudit/ballistaBurst.mjs && node tools/combatAudit/pvpRangedRef.mjs && node tools/combatAudit/rangedSwingState.mjs && node tools/combatAudit/weakPointAutoaim.mjs` (about 15 s; no ARENA2 needed).

Model assumptions for the numbers (state them when quoting): online defaults (`src/platform/onlineLane.js:121-129`): PCAAO core
(`armorHitFormulaRedone`, crit damage, condition, soft material) and RR `advancedArchery` on; BowDrawback = False
(`src/platform/settingsDefaults.js:159`); hero builds from `tools/heroMeasure.mjs buildAt` (A25->L1, A50->L12, A75->L20,
A100/A140->L30; since the 2026-11-30 cross-validation A140 is Archery raw 200 mastered on the online lane, so the to-hit
reads effective 140 and `weaponMastery.js:38` adds its +40 % inside the roll; the first run clamped Archery at 100 and
multiplied x1.40 outside); reference foes from `combatStats.referenceFoe` (tough = monster AV0, armoured = AV-10, human =
class in mail); weapon condition full; no affixes, sigils, firmament, martial or ability blow mods (those ride
`weaponBlowMods`, see MEL/ABL/EQP); arrow lands while the bow machine is Idle (see RNG-04).

---

## 1. Ranged pipeline: fire input to damage

Four hosts loose a player shaft: exterior/world frame `src/scenes/frame/combatFrame.js`, interiors `src/scenes/worldModes.js:11708-11720`,
dungeons `src/scenes/dungeonContext.js:7735-7760` (own missile array), and the dev-only `?exterior` boot `src/scenes/exterior.js:6314-6330`.
All four call the same flight helpers and the same impact function, `playerArrowHitFoe`.

| # | Step | Where (66b316864) | Side |
|---|---|---|---|
| 1 | Input: BowDrawback off (default) a held button fires `machineAttack(StrikeDown)` whenever the cooldown allows; `lastDrawMs` = machine ticks = **0**. BowDrawback on: rise -> `StrikeUp`, release at hold frame 3 -> `StrikeDown`, `lastDrawMs` = ticks x 62.5 ms. Click path `clickAttack`. | `src/combat/playerWeapon.js:231-257`, `:285-288`, `:329-336` | client |
| 2 | Cooldown per weapon: bow `getBowCooldownTime(speed) = (10(100-spd)+800)/980` s; crossbow x2, ballista x3 (`_tuneClassic`). Equip delay crossbow 5000 ms, ballista 6000 ms (`equip.js:31-32`). | `playerWeapon.js:351-357`, `src/characters/weaponStates.js:89-91`, `crossbowIds.js:6`, `heavyGearIds.js:12` | client |
| 3 | Machine: 7 StrikeDown frames at 0.0625 s; `'hit'` event at frame 5 (`HIT_FRAME_BOW`), `'bowSound'` frame 4; cooldown starts at frame 7. Drawn hold auto-cancels at 10 s. | `weaponStates.js:173-213` | client |
| 4 | Hit event -> `isBowWeapon` (any Archery-scored template: bows, crossbow 563, ballista 564) -> `spendAmmoFor` (1 Arrow, conjured first; `shot.summoned`) -> fatigue `SWING_FATIGUE_COST`, `tallySwingSkills` (Archery + CriticalStrike) -> `arrows.fire(cam.pos, look, {fromPlayer, weapon, summoned})` -> `noteShot` (peers draw it, ballista kick). | `combatFrame.js:95-103`, `src/items/inventory.js:189-197`, `src/combat/hostCombat.js:55` | client |
| 5 | Spawn: `playerShotOrigin` = eye 0.11 m down, 0.15 m to the bow hand; `boltMeta` turns a ballista shot into an arcing bolt (28 m/s, gravity 14). No aim spread for plain shots. | `src/combat/arrowFlight.js:169-175`, `src/magic/spellcast.js:203-228`, `src/combat/ballista/ballistaFlight.js:14-27` | client |
| 6 | Flight per frame (dt clamped to 0.1 s, `world.js:8979`): `bendBolt`, step = 33.75 m/s x speedScale x dt; walls/cover by **ray sweep** (`coverStep`, `raycast`); bodies by a **point test** after the step (`missileHitsCapsule`, 0.45 + 0.45 m); linear abilities use a true ray-capsule sweep (`sweepLinearAbility`). Lifespan 8 s (270 m). | `arrowFlight.js:182-266`, `spellcast.js:11-14,180-197` | client |
| 7 | Contact -> `onPlayerArrowHitFoe` -> `playerArrowHitFoe` (PvE) or `duelStrikeOut('arrow', ..., 'StrikeDown', lastDrawMs)` for duel/siege/wild bodies. Wall/ground contact -> `stickArrow` (recoverable pile). | `combatFrame.js:59-71`, `arrowFlight.js:211-262`, `:271-273` | client |
| 8 | `playerArrowHitFoe`: ability gate, `SWING_MODS[playerWeapon.machine.state]` **read at impact**, back-facing from the player's current feet, off-hand, `foeUnaware`. | `arrowFlight.js:308-334` | client |
| 9 | `calculateAttackDamage` (same entry as melee) with `weaponAnimTime: playerWeapon.lastDrawMs` (**read at impact**). Online the registered PCAAO core replaces the stock core: to-hit = ceil(1.5 x Archery) + crit + proficiency + racial + backstab + material(2m+2), RR draw adjust (`rrAdjustWeaponHitChanceMod`, bows only), body-part armor roll; damage `pcaaoWeaponAttackDamage`: base span + `weaponDamageMods` + **2 x STR term** for bows and two-handers + material + enemy-type, then `weaponBlowMods` (mastery past 100, sigils, sets, martial...), then RR draw damage factor (bows only), backstab x3, crit x(1+0.05 x floor(crit/5)), soft-material penalty, armor reduction. | `src/combat/formulas.js:299-427`, `src/combat/pcaao.js:750-900`, `:332-352`, `src/mods/rrRealism.js:19-41` | client |
| 10 | Tail (both cores): mentor scale, `blowTaken` with `kind: 'arrow'` (Archery templates), `racialGuardDamage`, Strikes enchantment payloads, strike listeners. | `formulas.js:390-426` | client |
| 11 | Shaft multipliers: ability -> `previewDamage` (mult + weak point + counter + unaware bonus + openings, share 0.55 secondary); technique -> `scaleBlowDamage(blowMult)` x2 if unaware; plain -> x2 if unaware (sneak attack, new in 74725a350). Axe-opening exploit bonus. | `arrowFlight.js:335-347`, `src/combat/abilities/previewHits.js:117-142` | client |
| 12 | Apply: `dealDamage` -> host pool (`exteriorFoes.damageFoe` / `cityGuards.hurtGuard` / dungeon `damageFoe` / boss/crystal/host stand-ins -> relay). Then `onAttackFromPlayer` (aggro even at 0), 50% lodge roll (`ARROW_LODGE_CHANCE`), `playerWeaponHitEntity`. | `arrowFlight.js:348-371` | client -> relay for shared bodies (NET) |
| 13 | Ballista: when the bolt dies for any reason except age > 8 s, `ballistaBurst` hits every eligible body within 3.5 m of the stop point (measured to the capsule surface) through the same `onPlayerArrowHitFoe` with `splash: true, summoned: true`. | `arrowFlight.js:264-267`, `ballistaFlight.js:39-82`, dungeon `dungeonContext.js:4757-4761` | client |

**What differs from melee:** (a) damage is computed at impact, not at the hit frame, while two inputs (swing state, draw time)
are read live from the bow machine (RNG-04); (b) bows take the two-handed x2 STR term (`pcaao.js:343-346`); (c) the RR draw
curve multiplies the whole blow (`pcaao.js:351`, comment at `formulas.js:242`); (d) body contact is a point test with a fixed
0.9 m radius, melee uses arcs/cones; (e) no Archery swing-pace mod, cadence is cooldown-bound; (f) every arrow costs ammo and
can lodge; (g) PvE has no range limit inside 270 m and no distance to-hit penalty; (h) the duel lane always prices a shaft
as StrikeDown, PvE uses the live machine state.

---

## 2. Weapon table (vs AV0 "tough" monster, default lane, N = 4000 rolls a cell)

Base spans: Short Bow 5-17, Long Bow 5-19 (`weapons.js:55-90`, RRI table identical `rriRealism.js:127-148`), Crossbow 8-30
(`crossbowIds.js:7`), Royal Ballista 7-27 (`heavyGearIds.js:10`). Projectile: arrows 33.75 m/s straight; ballista 28 m/s,
g = 14 m/s^2. Cycle = cooldown + 7 x 62.5 ms (held button); at the L30 build (SPD 80): bow 1.458 s, crossbow 2.478 s,
ballista 3.499 s.

DPS (expected damage per second including misses; A140 includes the x1.40 climb):

| Weapon | Material | A25 | A50 | A75 | A100 | A140 | dmg/shot A100 | hit A100 |
|---|---|---|---|---|---|---|---|---|
| Short Bow | Iron | 1.14 | 3.14 | 8.40 | 14.16 | 19.78 | 20.64 | 0.971 |
| Short Bow | Elven | 1.64 | 3.94 | 10.23 | 15.55 | 22.06 | 22.67 | 0.970 |
| Short Bow | Daedric | 3.35 | 6.53 | 14.66 | 19.60 | 27.67 | 28.57 | 0.971 |
| Long Bow | Iron | 1.23 | 3.25 | 9.17 | 14.89 | 20.90 | 21.70 | 0.974 |
| Long Bow | Elven | 1.82 | 4.18 | 10.91 | 16.29 | 22.94 | 23.75 | 0.971 |
| Long Bow | Daedric | 3.49 | 6.96 | 15.15 | 20.25 | 28.63 | 29.52 | 0.968 |
| Crossbow | Iron | 1.22 | 2.79 | 7.55 | 11.92 | 16.80 | 29.55 | 0.969 |
| Crossbow | Elven | 1.58 | 3.47 | 8.38 | 12.71 | 18.00 | 31.50 | 0.973 |
| Crossbow | Daedric | 2.74 | 5.20 | 11.28 | 15.20 | 21.11 | 37.68 | 0.969 |
| Royal Ballista (direct only) | Iron | 0.74 | 1.77 | 4.81 | 7.83 | 11.08 | 27.40 | 0.967 |
| Royal Ballista (direct only) | Daedric | 1.72 | 3.29 | 7.52 | 10.08 | 14.17 | 35.27 | 0.975 |
| Royal Ballista (direct + burst on the same body, RNG-01) | Iron / Daedric @A100 | | | | 15.64 / 20.28 | | | |

Ratios to the Long Bow of the same material and rank: crossbow 0.74-0.99 (never above 1); ballista direct 0.47-0.60;
ballista direct + its own burst 0.95-1.21; each extra body inside 3.5 m adds about +0.5 Long-Bow-equivalents.

Hit share by rank (Elven Long Bow, L-matched build): tough 0.26 / 0.40 / 0.81 / 0.97 / 0.97 (A25..A140), armoured
0.03 / 0.03 / 0.31 / 0.71 / 0.74, human 0.34 / 0.50 / 0.87 / 0.97 / 0.97. Archery skill buys hit chance; damage per landed
shot barely moves with skill (STR, material, crit, mastery drive it).

Ammo per kill (100 HP tough foe, real arrows, 50 % lodge, misses recovered from walls; `shots_to_kill_100hp`,
`arrows_lost_per_kill_100hp` in the CSV): Elven Long Bow A25 32.0 shots / 16.0 lost, A50 15.8 / 7.9, A75 6.4 / 3.2,
A100 4.7 / 2.3, A140 3.6 / 1.8. Crossbow Iron A100 3.9 / 2.0; ballista Iron A100 (2 blows per bolt on one body) 2.3 / 1.2.
Arrows cost 2 gold base (`itemTemplates.json` #131), every weapon shop shelves up to 100 (`SHOP_ARROWS_MAX`), and wood fletches
at 0.25 kg per shaft: ammo is not a meaningful constraint past A75.

Melee reference, same core and build (A100, L30, tough, Elven, no pace mods): Longsword sideways 15.85 per blow, hit 0.967,
5-frame swing 0.536 s -> **29.58 DPS**; Long Bow 23.82 per shot -> **16.34 DPS (0.55x melee)**.

RR draw time (only with BowDrawback on), Elven Long Bow A100: 187 ms (the shortest legal release) 2.98 DPS, 500 ms 8.08,
1500 ms 8.57, versus **16.29 DPS** with BowDrawback off. RR curve: <200 ms -40 hit and x(ms/800) damage; 200-500 -10 hit;
800-5000 full; 1000-2000 +10 hit; 5000-6000 x0.85; 6000-8000 x0.75; 8000-9000 x0.5; >=9000 x0.25; hit -10 above 5000 ms.

---

## 3. Ballista and AoE

| Property | Value | Source |
|---|---|---|
| Burst radius | 3.5 m to the body capsule surface (body radius 0.4 assumed): about 3.9 m from the foe's axis | `heavyGearIds.js:19`, `ballistaFlight.js:31-34` |
| Falloff | **none** for a plain bolt (every body takes a full independent roll); abilities with `burstRadius` use share 0.66 -> 0.36; `burstCap` abilities without a radius use 0.55 | `ballistaFlight.js:78`, `previewHits.js:140` |
| Multi-target cap | **Infinity** for a plain bolt (probe: 12 of 12 bodies struck); `burstCap - targets.size` for abilities | `ballistaFlight.js:63`; probe case 5 |
| Same target twice | **Yes**: direct hit then burst on the same body (probe: `A=[direct,burst]`); abilities exclude it via `targets` | `arrowFlight.js:241-247` then `:264-266`; probe case 1 |
| Line of sight | **not checked** for a plain bolt (probe: wall 1 m in front of A, A still struck); checked only `if (ability && collider)` | `ballistaFlight.js:68-76`; probe case 3 |
| Friendly fire | none: skips spared, companions, `isHostile === false`; never the player; non-hostile guards skipped | `ballistaFlight.js:37` |
| PvP bodies | duel/siege/wild targets carry `ai.isHostile` undefined, so the burst calls `duelStrikeOut` on them too (but see RNG-02: the referee pays 0 for 563/564) | `src/net/onlineWorld.js:878-885` |
| Ground/wall bursts | yes, every death except lifespan expiry bursts (ground probe: 3 of 3 struck) | probe case 4 |
| Range/arc | eye 1.6 m: level shot lands at 13.5 m; 10 deg 25.7 m; 20 deg 39.9 m; 45 deg 57.4 m (2.9 s). Drop 0.89 m at 10 m, 3.57 m at 20 m. The overlay arc (`predictArc`) uses the same origin and integrator | `rangedCore.mjs` output |
| Costs | 1 arrow, cooldown x3, foot speed x0.6 while drawn, 6 s equip delay, 9 kg | `heavyGearRig.js:17`, `heavyGearIds.js:11-14`, `heavyGear.js:15-24` |
| Technique lines | `techniquesFor(ballista)` = volley, pierce: each Volley shaft becomes a bursting bolt (RNG-03) | probe case 6 |
| Visual vs hitbox | flash archive 375 at scale 2.4 (x burstScale), shake within 14 m; damage radius 3.9 m from the axis and through walls. No visual for the burst's reach | `ballistaFlight.js:45-52` |

Other AoE in scope: weapon-technique Volley (6 shafts in a 3.5 m disc, each strikes once), ability Barrage / Skyfall / Siege Bolt
/ Anchor Fire (`milestones.js:85-136`), all capped by `perTarget` / `burstCap` / `targets`. Thrown torches: single target fire
DoT (RNG-07). Naval cannon and the great cannon: noted only (naval gunnery, account route), not audited.

---

## 4. Does ranged pay for its safety?

| Cost | Bow | Crossbow | Ballista |
|---|---|---|---|
| DPS vs melee at equal skill (A100) | 0.55x | 0.43x | 0.27x single, ~0.55x with own burst, +0.27x per extra body |
| Ammo | 1 arrow; ~2.3 lost per 100 HP at A100 | same | same (burst free) |
| Draw time | none by default (RNG-05) | none ever | none ever |
| Movement while drawn | **no penalty found** (no foot/run mod in `playerWeapon.js`/`weaponRig.js`; `registerFootSpeedMod` only for the ballista) | none | x0.6 |
| Range | 270 m, no falloff, no distance to-hit penalty | same | arc, ~57 m max |

Kiting (m/s, `motor.js:174-184`, `enemyMotor.js:58`): player run with Running 50 = 7.29 / 8.10 / 8.91 / 10.13 at Speed 30 / 50 / 70 / 100;
walk 3.67-6.33. Enemies chase at (liveSpeed + 150) x 0.025 = 4.50 / 5.00 / 5.50 / 6.25 at the same Speed values; an
`arrowWise` revenant adds farSpeed 20 (+0.5 m/s, `revenantFeud.js:31,454`). A running archer outpaces every chaser by 1.5-3.9 m/s
and can loose every 1.46 s while doing it; a walking archer is caught (4.43 vs 5.00 at Speed 50). Arrow 33.75 m/s vs fastest foe
6.25 m/s: leading is never needed under 20 m. With the ballista drawn the player at Speed 50 runs 4.86 m/s, below a Speed-50 chaser:
the ballista cannot kite. Verdict: bows trade ~45 % DPS for full safety on open ground; nothing else (ammo, draw, movement)
charges for it. That is a design call, not a defect; RNG-05 and RNG-12 list the levers that exist and are off.

---

## 5. Findings

### RNG-00 (resolved before audit HEAD) Technique arrows crashed with a TDZ ReferenceError
- Severity: was Critical; **resolved** in 649b7c1f1 ("Fix the crash on every melee hit and technique arrow"), present at the
  audit base a7a848ee4.
- Root cause (a7a848ee4): `arrowFlight.js` `let dmg = ... scaleBlowDamage(...) * (dmg > 0 && foeUnaware(foe) ? 2 : 1)` read `dmg`
  inside its own initializer. HEAD reads `rolled` (`arrowFlight.js:338`). Verification: code read of both trees.

### RNG-01 High: a plain Royal Ballista bolt strikes its direct target twice, through walls, with no cap or falloff
- Affected: Royal Ballista (564) in all four hosts; PvE and the PvP strike path.
- Where: `src/combat/arrowFlight.js` `ArrowFlight.update` :241-247 (direct) then :264-266 (`ballistaBurst` on every dead arc);
  `dungeonContext.js` `retireMissile` :4757-4761; `ballistaFlight.js` `ballistaBurst` :55-80.
- Root cause: the burst candidate list never excludes the body the bolt struck; the LOS test and the cap exist only for
  `m.technique.ability` (`:63`, `:68`); a plain splash uses `splashShare: null`, and `playerArrowHitFoe` prices a non-ability
  splash at full `rolled` (`arrowFlight.js:335-339`; `secondary` only matters for abilities).
- Expected: the struck body takes the direct blow only (as the ability path does through `targets`), and the burst stops at
  cover like the ability burst. Actual: `A=[direct,burst]`, wall-shielded body struck, 12/12 bodies struck.
- Numbers: single-target DPS doubles (Iron A100 7.83 -> 15.64; ballista/Long Bow 0.53 -> 1.05). Three clustered foes:
  ~2.1x Long Bow DPS. Each burst blow is a full `calculateAttackDamage` (enchantment Strikes payloads, crit, backstab x3,
  sneak x2 for unaware bystanders, mastery x1.4).
- Repro: `node tools/combatAudit/ballistaBurst.mjs` (cases 1, 3, 5).
- Fix: pass the struck ref out of the direct-hit branch (`m.struckRef`) and skip it in `ballistaBurst`; run the existing
  wall test for every burst, not only abilities; decide on a plain-bolt falloff (reuse `0.66 - 0.3 x reach/radius`) and a cap.
- Regression risk: low; ability bursts already follow this law. Peer visuals unaffected (`m.visual` returns early).
- Verification: reproduced in node against the production lane.

### RNG-02 Medium: crossbows and ballistas deal 0 in refereed PvP (duel, wild zone, siege)
- Affected: Crossbow 563, Royal Ballista 564; `src/net/siegeRef.js` (shared by `duelRef.js:63`, `wildRef.js:97`, `server/src/pvp/siege.js:170,212`).
- Root cause: `siegeIsBow` (:75) recognises only 129/130, so a shaft (`siegeBlowKind('arrow')`, `siegeCombat.js:6`) with
  563/564 is refused `'weapon'` (:116); and `SIEGE_WEAPON_MAX` (:32-35) lacks 563/564, so `armsTop` is null and
  `siegeBlowMax` returns 0 (:44-48) even as melee. The arena law treats them as unknown and grants the hand cap 122
  (`arenaLaw.js:221-226`), above the bows' 86/90.
- Expected: either a defined PvP cap for both or a client refusal before the shot. Actual: shots and bursts are sent and
  refereed to 0 with no message (probe: `shaft@20m refused dealt=0 (weapon)` for both).
- Repro: `node tools/combatAudit/pvpRangedRef.mjs`.
- Fix: add 563/564 to `SIEGE_WEAPON_MAX`/`ARENA_WEAPON_MAX` (30/27 tops, matching the spans) and to `siegeIsBow` (rename
  `siegeIsShaft`), or block them in PvP on the client with a message; keep the card `balance-arc-pvp-harm-ceiling-and-archery`
  trap list in sync. Note RNG-01: a ballista burst in PvP would send a second strike per bolt.
- Regression risk: medium (relay law, needs a server update). Route to NET.
- Verification: pure-function probe of the referee; not exercised against a live relay.

### RNG-03 Medium: a Volley or Pierce technique line on a ballista multiplies bursts
- Affected: `techniquesFor(createBallista())` = `['volley','pierce']` (also the crossbow); `src/combat/techniques.js:430-433`
  (rain shafts), `:479-487` (pierce), `arrowFlight.js:173` (`boltMeta` keys on the weapon, so every technique shaft from a
  ballista arcs and bursts).
- Root cause: the technique shafts are fired with the held weapon, and RNG-01's uncapped burst applies per shaft, with the
  technique multiplier (`scaleBlowDamage(rolled, blowMult)`) on every burst victim (`arrowFlight.js:338`).
- Numbers: probe case 6, six Volley bolts into three foes standing within 1.8 m: **17 blows** (6/5/6); a bow Volley lands
  at most 6. A Pierce bolt (through 5) also bursts on all pierced bodies at its end.
- Fix: exclude heavy gear from technique rolls (`techniqueEligible`) or fire technique shafts without `boltMeta`; RNG-01's
  fix bounds the rest.
- Regression risk: low. Verification: node probe; whether a ballista can reach a rolled rarity tier in live loot is EQP's
  question (the line is eligible once `item.rarity` is a rolled tier, `lootRarity.js:1131`).

### RNG-04 Medium: an arrow's swing modifier and draw time are read at impact, not at release
- Affected: every PvE player shaft in all hosts. `arrowFlight.js:321` (`SWING_MODS[playerWeapon.machine.state]`), `:331`
  (`weaponAnimTime: playerWeapon.lastDrawMs`), `:323` (off-hand).
- Root cause: `playerArrowHitFoe` takes the live `playerWeapon`; the shot does not carry its state. The comment at
  `playerWeapon.js:458-459` says "a bow release resolves as StrikeDown", and the duel lane hard-codes `'StrikeDown'`
  (`combatFrame.js:59`), so PvE and PvP disagree.
- Numbers (Elven Long Bow A100 vs tough): Idle 24.04, StrikeDown (+4 dmg / -10 hit) 28.62 (+19 %), StrikeUp (-4 / +10) 19.45
  (-19 %). With the button held (Speed 80, 1.5 s cycle) an arrow lands in StrikeDown at 2-4 m and 40-50 m, Idle at 6-30 m and
  60 m; with BowDrawback on, a shot that lands while the next draw is up takes StrikeUp. Under drawback a shaft in flight
  over ~1.8 s takes the next shot's `lastDrawMs`.
- Repro: `node tools/combatAudit/rangedSwingState.mjs`.
- Fix: stamp `swing` (StrikeDown), `drawMs` and `off` on the missile at `fire()` time and read them from `m` in
  `playerArrowHitFoe`.
- Regression risk: low; changes mean damage by up to +/-19 % depending on range (pick the intended constant).
- Verification: machine stepped in node; impact read confirmed in code.

### RNG-05 Medium: RR "advanced archery" does nothing by default, and the draw mode it governs is strictly worse
- Affected: `rrRealism.js:20-41`, `pcaao.js:852,351`, `playerWeapon.js:254-255`, `settingsDefaults.js:159` (BowDrawback False).
- Root cause: with BowDrawback off a release comes straight from Idle, `m.ticks` = 0, `lastDrawMs` = 0, and both RR
  functions return early on `weaponAnimTime > 0`. Online the setting is forced on (`onlineLane.js:127`) and its text says it
  "alters to-hit and damage done by arrows depending on the length of draw" (`modSettings.js:433`).
- Numbers: drawback on, the minimum legal release (3 ticks, 187 ms) = x0.233 damage and -40 hit; full damage needs >= 800
  ms; the +10 hit band (1-2 s) costs cycle time. Elven Long Bow A100: off 16.29 DPS; on 2.98 (187 ms), 8.08 (500 ms), 8.57
  (1500 ms). Crossbow and ballista are not `isBow` and skip RR entirely in both modes.
- Fix: decide the intent. Either measure a real draw in the no-drawback lane (e.g. charge time since the cooldown ended), or
  drop the RR override when BowDrawback is off and say so in the setting; consider applying the curve to crossbows.
- Regression risk: medium (archery DPS changes for everyone if a draw is enforced).
- Verification: pure functions + simulated machine; default read from `settingsDefaults.js`.

### RNG-06 Medium: autoaim makes every weak-point bonus on ability shots unreachable inside 45 m
- Affected: Deadeye (+0.25), Anchored Sight (+1.25), Final Verdict (+1.25 and the +1.55 execution), combination arrows
  (+0.32/+0.6, crossbow +0.3), racial verdict (+0.55): `milestones.js:82,94,139`, `combinationLadders.js:97,103`,
  `combinations.js:45`, `racialProfiles.js:58`.
- Root cause: `rig.js:571-573` locks `autoaimFoe` (cone 0.34 rad + body angle, 45 m) and re-aims at `chestShare` 0.62 of the
  height; the shaft starts 0.11 m low; `previewDamage` pays the weak point only at >= 0.78 of height (`previewHits.js:121-123`).
  Aiming at the head keeps the same foe inside the cone, so the lock always rewrites the aim.
- Numbers: contact height share with the lock: 0.56-0.62 at eye level for 1.8 m and 3 m foes at 3-45 m; only from 8 m above
  at <= 6 m does it reach 0.78. Tooltips promise "Aim at the upper part of the target for bonus damage" (`milestones.js:83`).
- Repro: `node tools/combatAudit/weakPointAutoaim.mjs`.
- Fix: for profiles with `weakPointBonus`, keep the player's pitch when the crosshair is already on the locked body (bend
  yaw only), or lock to the point under the crosshair instead of the chest.
- Regression risk: low-medium (weak-point damage becomes reachable; Final Verdict x(2.8+1.25+1.55) is large, ABL to re-check).
- Verification: production `camToward`/`playerShotOrigin`/`missileHitsCapsule` in node; not checked in the browser.

### RNG-07 Medium: thrown-torch fire damage is a player-owned, unbounded setting online
- Affected: `src/items/handheldTorches.js:73`, `src/items/droppedTorches.js:166-167,205-221`, `src/mods/modSettings.js:598`
  (`Throwing.Magnitude` tuple with no min/max), `:1279-1282` (`coerce` does not clamp tuples), `src/ui/enhancedMenu.js:2571-2581`
  (steppers without bounds), `onlineLane.js` `ONLINE_PLAYERS_OWN_MODS` includes `handheld-torches`.
- Root cause: each player sets the fire DoT magnitude (and Duration up to 60, Accuracy up to 100) and the thrower's client
  applies it to the foe through `foeSinks`.
- Expected: a room-wide or bounded value. Actual: any [min, max] the player steps to. Default 1-2 per round for 3 rounds
  (`Throwing.Chance` 50 % is never rolled: comment at `droppedTorches.js:214`).
- Fix: add `min/max` to the tuple (and clamp tuples in `coerce`), or move the combustion keys to the room's forced settings.
- Regression risk: low. Route to NET/EQP for the authority side. Verification: code read; not exercised in game.

### RNG-08 Low: shaft-to-body contact is point-sampled; misses grow with frame time; fixed 0.9 m radius
- Affected: `arrowFlight.js:238-247` (`missileHitsCapsule` after the full step), dungeon `missileHitsFoe` lane; foes' `ai.radius`
  is unset outside bosses/crystals, so every body is 0.45 + 0.45 = 0.9 m regardless of size (rat or giant).
- Numbers (share of true passes through the test cylinder never detected, `rangedCore.mjs`): arrow 60 fps 1.6 %, 30 fps 7.0 %,
  20 fps 17.7 %, 10 fps (the dt clamp) 58.1 %; ability shafts at x1.3 speed 2.8 / 12.7 / 35.5 / 68.0 %. Grazing passes dominate
  at 60 fps; at 20-30 fps real hits drop. Laterally an arrow may miss the sprite by up to ~0.9 m minus the sprite half-width
  and still connect.
- Fix: test bodies along the step segment (reuse `rayUprightCapsule` from `sweepLinearAbility`) and give foes an
  `ai.radius` from their sprite width.
- Regression risk: low (more hits at low fps). Verification: geometric simulation with the production test.

### RNG-09 Low: the sneak-attack double is inconsistent across shaft kinds and stacks with backstab
- `arrowFlight.js:341` doubles plain shafts and every unaware burst victim; `:338` doubles technique shafts; ability shafts get
  only `unawareBonus x beatShare` (`previewHits.js:126`), while ability **melee** blows are doubled (`playerWeapon.js:406-408`).
  Backstab x3 (`backstabChanceOf`, from the player's feet at impact) stacks with it: x6 on an unaware back.
- Fix: one rule for melee and shafts (MEL owns the number). Verification: code read.

### RNG-11 Low: RR hit-chance branch above 8000 ms is unreachable
- `rrRealism.js:26-27`: `> 5000` is tested before `> 8000`, so the -20 band never applies (damage keeps its x0.5/x0.25 bands).
  Likely mirrors the RR C# (unverified against the DLL). Fix: swap the two tests if the mod's intent is wanted.

### RNG-12 Info: ranged costs that exist and those that do not
- No move penalty while a bow or crossbow is drawn; no range falloff or distance to-hit penalty to 270 m; ammo ~2 arrows per
  100 HP at A100 with 50 % lodge plus wall recovery. These are design levers, listed so the reconciler can weigh them against
  the 0.55x melee DPS (section 4).

### RNG-13 Low: Volley tallies Archery per arrow
- `techniques.js:495` calls `tallySwingSkills` once per arrow (6 per Volley); abilities tally once per cast (`rig.js:596`).
  Route to STA (skill-farming rate). Verification: code read.

### RNG-14 Info: stale claims
- Thunderlock is retired (`retiredItems.js` 560-562; `tools/retiredFirearms.test.mjs` passes 0 failures), but comments still
  cite it at `combatFrame.js:94`, `worldModes.js:11712`, `exterior.js:6319`, and card `martial-weapon-scaling-past-100` says
  "including Thunderlock shots".
- Card `balance-arc-pvp-harm-ceiling-and-archery` places `ARROW_FLIGHT_SPEED` in `arrowFlight.js`; it is `spellcast.js:12`
  (imported). Its trap list omits crossbow/ballista (RNG-02).
- `exterior.js:6327` (dev `?exterior` boot) fires without `noteShot`, so peers never see those shots; the live frame
  (`combatFrame.js:101`) does.

---

## Hook points for other investigators
- MEL: shafts enter the same `calculateAttackDamage`/PCAAO core; bows take x2 STR (`pcaao.js:346`); backstab x3 + sneak x2 stacking.
- ABL: `shotMult` floor 1.3 for tuned abilities (`damage.js:18-22`); weak point unreachable (RNG-06); ability bursts are capped and LOS-checked.
- EQP: technique lines on heavy gear (RNG-03); bow condition wear `pcaaoSpecificWeaponConditionDamage` (`pcaao.js:453-456`) excludes crossbow/ballista.
- NET: RNG-02 referee tables; ballista burst issues a second `duelStrikeOut`; torch settings authority (RNG-07).
- STA: Archery tally per Volley arrow (RNG-13).
