# ABL: weapon abilities, legacy techniques, martial paths, mastery

Audited commit: **66b316864** (main after the 2026-11-30 fast-forward from a7a848ee4). None of the ABL scope files
(`src/combat/abilities/*`, `techniques.js`, `technique/*`, `martialPaths.js`, `martialPowers.js`, `weaponMastery.js`,
`masterSkills.js`, `skillSoftcap.js`, `weaponRig.js`, `quickslots.js`, `powerCeiling.js`) changed in that range; the
hook files that did change (`playerWeapon.js`, `arrowFlight.js`, `formulas.js`) were re-read at 66b316864 and every
line number below is from that tree.

Status: complete (phase 2). No production file was modified.

## Tools and datasets (all diagnostic, import production modules)

| Path | What it does |
|---|---|
| `tools/combatAudit/ablRig.mjs` | Harness: drives the **production** ability rig (`rig.js` `stepAbilityRig`/`requestHotbarAbility`/`claimAbilityEvents`), the engine and a real `PlayerWeapon` frame by frame (1/120 s) against a dummy foe; records hit times, the live `techniqueBlow` (mult, armorPierce, toHit), lock time, shots. |
| `tools/combatAudit/abilityCatalogue.mjs` | Catalogue of all 145 registry abilities (92 weapon, 30 combination, 12 racial, 11 utility) + 12 legacy techniques x3 bands + 20 martial signature forms + 12 racial passives. Writes `docs/archive/combat-audit/data/weapon_abilities.csv` (92 rows) and `mastery_abilities.csv` (161 rows). Cross-checks computed beat multipliers against the rig-measured ones (only Adaptive Guard differs: its stand bonus +0.45 is applied at release, as designed). |
| `tools/combatAudit/abilityDps.mjs` | DPS / damage-per-fatigue per ability and best rotation (5/15/60 s) at ranks 25/50/75/100/130, 25 weapon styles, 6 policies, **1000 seeded fights per cell**, fatigue limit enforced (no regen). Writes `ability_dps.csv` (795 rows), `rotation_dps.csv` (690 rows). |
| `tools/combatAudit/abilityDpsSummary.mjs` | Prints the rank summaries quoted in section 2. |
| `tools/combatAudit/ablChainCancel.mjs` | Evidence for ABL-04 (recovery cancel). |
| `tools/combatAudit/maxHitChain.mjs` | Largest single hit, offline (abilities) and `--online` (legacy technique + martial path), through production code. |
| `tools/combatAudit/shieldSustain.mjs` | Shield refill rate and Speed buff stacking (ABL-05, ABL-06). |
| `tools/combatAudit/csvq.mjs` | Tiny CSV query helper. |

Harness assumptions: hero stats/levels per rank from `tools/heroMeasure.mjs buildAt` (rank 25 = L1, 50 = L12, 75 = L20,
100/130 = L30 with all stats 100, Daedric); PCAAO installed with defaults (as `worldTick.js:49` does), melee rework and
swing law loaded, equipment wear off; target armour 60, skills 10+1.5xlevel, full health, aware, facing the player.
Dash/leap abilities are timed with a real flight (flat-floor collider, motor integrating `launchTo`), foe at 3.2 m.
Ranged hits assume every arrow lands; rain abilities are capped at their `perTarget` on a single target. Bow cooldown
(`machine.cooldownUntil`) is included in lock times.

## 0. What is live where (gating) - verified-by-reading

| System | Gate (file:line) | Live online (the server)? | Offline single player? |
|---|---|---|---|
| Weapon / combination / racial abilities, capstones, utilities (145 ids) | `progress.js:8` `abilitiesEnabled = !isOnlinePage() && (pageHas('abilities') \|\| test=combat-preview)`; `engine.js:5` `blockedActor` (ctx.online, duel, peer, mentor, beast form); `previewHits.js:146` `localAbilityActor` (`_online`, peer, duel, beast, mentor, dead, load); `rig.js:642` `requestHotbarAbility` refuses `entity._online`; `utility.js:244` | **No** (all three gates read the `online` page flag; `partyWorld.js:576` sets `_online = isOnlinePage()`) | Only with `?abilities` or `?test=combat-preview` |
| +20% to every player weapon/arrow/H2H hit | `formulas.js:388` `previewPhysicalActor` (`racialIdentity.js:11`) | No | Yes, whenever abilities are on (ABL-15) |
| Racial passives (guard 10-15%, pace +15%) | `racialIdentity.js:11` same gate | No | With abilities on |
| Legacy weapon techniques (loot-rarity item lines, `WeaponTechnique` key) | `techniques.js:345` refuses only when Loot rarity is off; `features.js:396` `lootRarity` `online: true` (forced on online) | **Yes** | Yes (pref, default on) |
| Martial path signatures, passives, riders | `martialPaths.js:354 martialHeld` needs Master Skills; `masterSkills.js:60 masterSkillsActive` is forced true when `_online` | **Yes** (after mastering two weapon skills and choosing a path) | Yes if Master Skills switched on |
| Weapon mastery past 100 (blow +% / swing pace) | `weaponMastery.js:26 weaponClimb` returns 0 unless `isOnlinePage()` | **Yes** | **No** |

Consequences: abilities and past-100 mastery never coexist (mastery online only, abilities offline only). Online, the
whole "martial burst" layer is legacy techniques + martial signatures + martial passives/riders + mastery. Offline with
`?abilities` both the legacy `WeaponTechnique` key and the ability hotbar are live at once (`weaponRig.js:697-701`:
they only block each other while busy; cooldowns are separate) - ABL-16. Abilities never strike players:
`previewHits.js:151 abilityMayStrike` rejects `isPlayer`, `peer`, `relayHealth`, duel bodies, companions, warded; legacy
technique blows do not scale against player bodies (`playerWeapon.js:381 techOn` excludes `playerBody`) and are refused
in sigil duels (`techniques.js:346`).

## 1. Catalogue (headline numbers; full rows in the CSVs)

Delivery as the engine sees it (`rig.js:43-49 deliveryFor`): wind-up and recovery x0.75; fatigue reserved =
`spend x 64` (`FATIGUE_MULTIPLIER`), required = reserved + 8 per beat + 1 (`SWING_FATIGUE_COST = trunc(11x0.75) = 8`).
`milestones.js:156-160`: every **weapon** ability that is not a capstone gets `spend / 3` (rounded, min 1) and, if melee,
`potency + 0.35`. Combinations and racials do not (ABL-07). Beat multiplier (`damage.js meleeBeatMult`):
`(1 + potency) x share`, floored at **1.4** per melee beat (1.3 per shot) for weapon/combination abilities below rank 100;
capstones and racials are raw. Capstones then multiply by `1 + capstonePower/100` (`rig.js:292-295`,
`capstones.js:10`: `base x (0.65 + prof/200 + level/65 + renown/250 + attr/250 + material/60)`, prof clamped 120,
level 30, renown 50).

Weapon ladders (rank-100 reference hero, Daedric; `totalMult` = sum of beat multipliers on one target, x rolled):

| Unlock | Spend -> fatigue/use | Cooldown | Lock (measured) | Single-target total mult |
|---|---|---|---|---|
| 25 | 4 -> 1 unit: 64 + 8/beat = **72-88** | 6.0-8.0 s | 0.57-1.52 s | 2.0-2.7 (1 beat); Jab Chain/Crosscut/Double Lash 2.8-4.2 (2-3 beats at the 1.4 floor) |
| 50 | 6 -> 2: **136-152** | 7.5-10.5 s | 0.62-1.73 s | 2.0-2.85; Rolling Links 4.2 |
| 75 | 8 -> 3: **200-224** | 11-14 s | 0.68-1.95 s | 2.45-2.85; Storm of Links / Flow State 5.6 (4 beats) |
| 100 capstone | 14-20: **896-1288** | 30-45 s + **28 s shared capstone recovery** (`engine.js:7,104`) | 1.9-3.4 s | 6.7-9.9 (power mult 1.72-2.20) |

Capstone examples (ref hero): One Perfect Stroke 1 beat x9.77; Worldbreaker 1 beat x8.47 on up to 6 targets 360 deg;
Heaven-Splitting Draw x8.32 (3 targets, 50% armour pierce); Hundredfold Blessing 3x2.71 + 12% Speed, 10% Strength, 40%
shield; Hundred-Fist 7x1.16 = 8.10; Siege of Heaven x9.94 burst 6; Skyfall 7x1.38 (3 per target cap = 4.14 single target).

Combinations: rank 75 = 2 beats x 1.4 (floor) = 2.8 or 1 beat 2.25, **spend 6-7 = 384-448 fatigue**, cd 10.5-12 s;
rank 100 = 5.16-7.56, spend 14-15, cd 38-40 s. Ranged hunting openers (potency 0.65 / 1.3) set a 15 s link for a melee
follow-up after a weapon swap (`requiresLink`, bypasses its own cooldown and the capstone recovery through
`canRepeat`, `rig.js:247-252`). Racials: potency 0.75-1.5 raw (no floor), spend 7 = 448 fatigue, cd 25 s; self ones give
+4/+5/+7 accuracy for 6-9 s.

Buff durations (`buffDuration.js`): 10/13/16/20 magic rounds (x5 s = **50/65/80/100 s**) for rank 25/50/75/100,
racial 75 s, utilities 50-70 s - always far longer than the 6.5-39 s cooldowns (feeds ABL-05).

Legacy techniques (`techniqueRoster.js`): mult = `base x (1 + value/100)`, value 5-15 magic, 15-30 rare, 30-50
legendary. Range: Volley 0.5-0.75 per arrow x6 (16 s), Piercing Shot 1.2-1.8 through 5 (10 s), Haymaker 1.8-2.7 (9 s),
Skull Crack 1.6-2.4 (10 s), Headsman's Chop 1.2-1.8 +1.0 x missing health (11 s), others 0.9-2.1; fatigue 4-6 x64 =
256-384. Martial signatures: same shapes at value 0 (base 0.5-1.6), cooldown 10-16 s shared per path (`sig:<path>`).

## 2. Abilities vs plain swings (abilityDps.mjs, 1000 fights per cell)

Rotation DPS divided by swing-only DPS, 21 melee styles, min / median / max, best of policies
(ladder, ladder without capstone, capstone only, ladder+combinations), fatigue-limited:

| Rank | 5 s | 15 s | 60 s | 60 s with recovery cancel (ABL-04) | 60 s capstone only | dmg/fatigue: swing vs best rotation |
|---|---|---|---|---|---|---|
| 25 | 1.00 / 1.29 / 1.60 | 1.00 / 1.18 / 1.43 | 1.00 / 1.21 / 1.36 | same | - | 0.48 vs 0.26 |
| 50 | 1.25 / 1.46 / 1.91 | 1.12 / 1.37 / 1.62 | 1.14 / 1.30 / 1.47 | same | - | 1.68 vs 0.59 |
| 75 | 1.41 / 1.98 / 2.70 | 1.38 / 1.67 / 2.17 | 1.30 / 1.58 / 2.02 | 1.33 / 1.58 / 2.02 | - | 2.70 vs 0.26 |
| 100 | 1.71 / 2.20 / 2.63 | 1.36 / 1.54 / 1.96 | 1.23 / 1.50 / 1.86 | 1.28 / 1.55 / 1.91 | 1.07 / 1.10 / 1.18 | 4.04 vs 0.41 |
| 130 | 1.73 / 2.22 / 2.66 | 1.37 / 1.57 / 1.97 | 1.24 / 1.51 / 1.87 | 1.28 / 1.55 / 1.92 | 1.07 / 1.10 / 1.19 | 4.17 vs 0.42 |

Corrected 2026-11-30 (cross-validation): two tool fixes. (1) `abilityDps.mjs` left `Math.random` unseeded and the flail whip
(`meleeRework.js:128`) reads it, so flail rows drifted run to run (up to 13% on one cell); it is now seeded and two
runs are byte-identical. (2) `ablRig.mjs` never installed RRI/RR, so swings and abilities ran on the classic anim time
and without RRI's template patches and weapon damage override; it now installs PCAAO, `installRoleplayRealismItems()`
and `installRoleplayRealism()` in the boot order (`scenes/shared.js:733-734`). The rank-100 Longsword swing goes
0.604 -> 0.687 s. Old table (seeded, pre-RRI): 25: 1.00/1.27/1.60, 1.00/1.25/1.43, 1.00/1.22/1.36, 0.40 vs 0.23;
50: 1.25/1.42/1.92 (1.91 seeded), 1.17/1.35/1.66 (1.55), 1.15/1.28/1.46, 1.63 vs 0.53; 75: 1.38/1.82/2.56,
1.31/1.63/2.07 (2.03), 1.28/1.55/1.96, 1.31/1.57/1.97, 2.61 vs 0.26; 100: 1.71/2.00/2.46 (2.43), 1.25/1.48/1.82 (1.81),
1.19/1.42/1.70 (1.69), 1.25/1.48/1.76 (1.73), 1.06/1.08/1.14, 3.88 vs 0.41; 130: 1.73/1.99/2.48 (2.45),
1.26/1.48/1.83 (1.82), 1.19/1.43/1.71 (1.70), 1.25/1.49/1.76 (1.73), 1.06/1.09/1.15, 4.10 vs 0.42 (values in
brackets: after the seeding fix alone).

Ranged, 60 s best vs plain shot at rank 100: short bow 2.18, long bow 2.25, crossbow 2.49, ballista 3.04 (unchanged by
the 2026-11-30 RRI fix) (plain
crossbow/ballista shots carry long reload cooldowns; RNG owns the plain-shot side).

Per ability while in use (rank-100 hero, melee ladders): useDps/swing 25-unlock 1.14 / 1.94 / 2.42; 50-unlock
1.14 / 1.78 / 2.66; 75-unlock 0.87 / 1.78 / 2.60; capstones 1.80 / 2.36 / 2.83. **Sustained DPS gain per cooldown**
(damage over the swings it replaced / cooldown): 25-unlock median **6.01**, 50: 3.25, 75: 4.54, capstones **3.93**.
Corrected 2026-11-30 (cross-validation): was 1.10/1.91/2.29, 1.01/1.67/2.27, 0.82/1.63/2.50, 1.73/2.04/2.53; gains 6.05 / 2.96 / 3.65 /
3.66 (rig without RRI's anim time).
Damage per fatigue vs a swing: 25-unlock 0.23x, 75-unlock 0.11x, capstones 0.07x; combinations 0.04-0.07x.

Answers:
- Regular abilities beat swings meaningfully: +21% (rank 25) to +50% (rank 100) sustained single target, 2.2x for 5 s
  bursts at rank 100 (Corrected 2026-11-30 (cross-validation): was +22% to +43% and 2.0x). Rank 130 adds nothing over 100 offline (mastery past 100 is online-only; capstone proficiency
  clamps at 120 -> +0.5% power).
- Capstones are burst only: a capstone-only rotation is +7..+19% over 60 s, below the rank-25 ability of the same weapon
  in most styles (ABL-08). Iai Cut (rank 25) sustains +12.2 DPS vs One Perfect Stroke +8.9; Silent Draw +6.0 vs
  Moonlit Torrent +4.0 (Corrected 2026-11-30 (cross-validation): was +6..+15%, 11.3 vs 8.5, 6.1 vs 3.8).
- Two weapon abilities are below a swing even while in use: Vault Strike 0.87, Dancing Route 0.95 (long flights);
  Falling Moon is now 1.14; at rank 25 Staff Jab is 0.66 (ABL-09) (Corrected 2026-11-30 (cross-validation): was 0.82 / 0.92 / 1.01 / 0.52). Combinations Warlord's Breach and Reversal Step are
  0.92-0.97 (ABL-07).
- Fatigue binds only when combinations are used: 'all' at rank 130 spends 12 040-12 808 of 12 800 max in 60 s.

## 3. Martial paths, mastery and stacking

Order of operations on a melee hit (`playerWeapon.js:375-416`, `formulas.js:299-437`):
1. `weaponAttackDamage` -> `weaponBlowMods` (`entityMods.js:26`, sequential, each mod multiplies the running value, all
   inside one blow ceiling): melee rework (`weaponPower` 1.00-1.60 and family rules: katana/dai-katana draw cut x1.5 at
   full health, short blades x`UNAWARE` on unaware), **weaponMastery** (`blowRoom(.., 'mastery')`, top 80), **martialBlow**
   (`blowRoom(.., 'martial')`, top 40, `MARTIAL_BLOW_MOST` 40), sigil/sets/loot/firmament (EQP/STA). Composite cap
   `BLOW_MOST` = 1.12 x 3 x 3.4 x 1.5 x 1.8 x 1.4 = 38.6.
2. Backstab x3 (`formulas.js backstabDamage`, chance = Backstabbing skill when behind; skill >= 100 always succeeds).
3. Offline with abilities: x1.20 (`formulas.js:388`).
4. Strikes enchantment payloads (once per `calculateAttackDamage` call).
5. Ability: `previewDamage` = `rolled x (mult + bonus)` - bonuses are **additive** to the multiplier: counter and weak
   point full, rear/unaware/low-health x beat share, dagger mark, openings/exploits (`previewHits.js:159-185`).
   Legacy technique: `rolled x blowMult` (+ wounded x missing share).
6. Sneak double x2 on any landed blow on an unaware foe (`playerWeapon.js:408`; arrows `arrowFlight.js:341` except
   technique/ability arrows - ABL-10).
7. Edge Ritual x1.25 (short blades, 3 hits) (`playerWeapon.js:410`).
8. Martial riders (`martialPowers.js:239-263`) deal a **second** hit of `landed x share` via `hurtFoe` - outside every cap.

Only step 1 is under the power ceiling. Mastery and martial stack multiplicatively with each other and with every
ability/technique multiplier.

Martial numbers (`MARTIAL_NUMBERS`, `martialPaths.js:12-43`) and how they reach a blow:

| Path | Passive (in rolled, capped 40%) | Signature rider (outside caps) |
|---|---|---|
| Blademaster | +3%/stack x5 (4 s) = 15% | each enemy hit takes +50% again |
| Warblade | 15% faster swings 10 s after a kill | +15% blows 8 s |
| Ranger | +20% vs beasts | mark 12 s: +20% (beast + mark = 40 = the cap; the only path that reaches it) |
| Cutthroat | +25% vs unaware | unaware enemy "takes the blow twice" (+100% of the landed, already sneak-doubled) |
| Assassin | +30% first blow per enemy | Chameleon 4 rounds |
| Bloodletter | heal 5% per kill | below 25% health takes the blow twice |
| Berserker | +20% dmg and +10% pace below 50% hp | 10% leech 8 s |
| Crusader | +20% vs undead/daedra | +50% again vs undead/daedra |
| Vanguard / Juggernaut / Brawler / Skirmisher / Shadowdancer / Woodsman / Strider | defensive/utility (10-30% less damage, 1-in-10 evade, heal, fatigue, stats) | |

Weapon mastery past 100 (online only): effective skill = `100 + 0.25 x (raw-100) + milestones` -> 140 at 200
(`skillSoftcap.js effectiveSkill`); long blade/archery +40%; axe +80% below 50% health; blunt +80% at or above 50%;
short blade +40% swing pace (pace total capped 50, shared with martial pace).

**Largest single hit (verified-by-script, `maxHitChain.mjs`, means of 400 seeded uses vs a neutral plain swing of the
same hero and weapon):**

Offline, katana, rank 120, One Perfect Stroke:

| Step | Mean damage | x neutral swing |
|---|---|---|
| plain swing, neutral foe (reference) | 45.6 | 1.00 |
| One Perfect Stroke, neutral (mult 4.65 x power 2.10 = 9.77, draw cut x1.5) | 534.4 | 11.73 |
| + from behind (rear +1.4) | 610.7 | 13.40 |
| + unaware (sneak x2) | 1221.4 | 26.80 |
| + Backstabbing 120 (x3) | 3665.4 | 80.42 |
| + Assassin Opening Strike +30% | **4766.8** | **104.59** |
| (variant) foe below 40%: +0.9 but loses the draw cut x1.5 | 386.6 | 8.48 |

Corrected 2026-11-30 (cross-validation): the rig now installs RRI/RR as the game does (RRI's katana patch and weapon damage override lower the
rolled hit): was 47.7 / 557.0 / 636.4 / 1272.8 / 3817.9 / 4963.4 (104.07x) / 403.0. The multiple barely moves.

Computation: `rolled x 1.5 (draw cut) x 1.3 (assassin) x 3 (backstab) x 1.2 (offline)` then `x (9.77 + 1.4)` then `x 2`
-> 104x (104.6x measured). Dagger Nightfall whole use (behind, unaware, <40%, backstab, Assassin) = 93.7x a dagger
swing (was 93.5x).

Online (live), mace, Blunt 200, Cutthroat Blackjack (base 1.4):

| Step | Mean | x |
|---|---|---|
| plain swing, mastery +80% at full health (reference) | 42.5 | 1.00 |
| Blackjack, neutral | 67.9 | 1.60 |
| + unaware (Cheap Shot +25%, sneak x2, rider doubles) | 168.8 | 3.97 |
| + behind with Backstabbing 200 (x3) | **504.9** | **11.88** |
| plain swing unaware + behind + backstab, no path | 251.5 | 5.92 |

Corrected 2026-11-30 (cross-validation): with RRI/RR installed (RRI's mace patch and weapon damage override): was 40.2 / 64.8 (1.61x) /
161.2 (4.01x) / 480.8 (11.95x) / 237.7 (5.91x).

Ranged ceiling (verified-by-reading, not simulated; RNG owns flight): Final Verdict `3.8 x 2.06 = 7.83` + weak point
1.25 + execution 1.55 = 10.63x rolled, then x1.85 if an archer's-axe Split Pursuit mark is consumed
(`arrowFlight.js:350-351`) = **19.7x rolled**, times backstab x3 and the 1.2 offline factor. Ability arrows do not get
the sneak x2.

## 4. Loops and exploits checked

| Check | Result |
|---|---|
| Cooldown reset by reload | Abilities: engine state is per `abilityLoad`; a save restore rebuilds the engine, so loading resets all ability cooldowns (`rig.js stateFor`, test `combatAbilities.test.mjs` asserts it) - offline single player only. Legacy techniques: `techniques.js stepTechnique` zeroes every technique cooldown when `restoresSoFar()` changes (ABL-17). |
| Recovery bypass | **Yes**: pressing another ability during recovery interrupts and queues it (ABL-04). Capstone shared recovery (28 s) cannot be bypassed except by a link follow-up (intended). |
| Ability spam via hotbar | Same id while casting -> `busy`; on cooldown -> refused; utilities without `cooldownMs` have no cooldown at all (ABL-13). |
| Fatigue refunds | Refund only when a release fails (`engine.js:89-100`); Edge Ritual crouch refunds 2% max fatigue per hit (ABL-12). |
| Buff refresh stacking | Shields refill one pool per cast (ABL-05); fortify buffs with different percentages stack, equal ones renew (ABL-06). Edge Ritual and racial accuracy are replaced, not stacked. |
| On-hit procs per beat | Every beat of every target runs `calculateAttackDamage` once, so Strikes payloads, Flowing Steel stacks, Berserker leech and martialStrike fire per beat (ABL-19). Bleed (rake) refreshes, does not stack (`previewHits.js:52-62`). |
| Multiplayer / PvP | Abilities blocked online by three independent gates and never strike players (section 0). Legacy techniques and martial passives do not scale against players (`techOn`, `martialPowers.js foeOf`). Verified-by-reading. |
| Takedown cooldown | Relentless Pursuit: a kill shortens its own cooldown to 2.8 s (`rig.js:437`), documented in its text. Intended. |

## 5. Findings

### ABL-01 Abilities are not live for players; the live burst layer is legacy techniques + martial paths
- Severity: Info (scope fact the reconciled report must state). Systems: abilities, techniques, martial paths, mastery.
- Where: `src/combat/abilities/progress.js:8 abilitiesEnabled`, `engine.js:5 blockedActor`, `previewHits.js:146
  localAbilityActor`, `rig.js:642`; `src/combat/techniques.js:345`; `src/mods/features.js:396`; `src/characters/masterSkills.js:60`;
  `src/characters/weaponMastery.js:26`.
- Expected vs actual: the codex cards and tooltips describe 145 abilities as the weapon progression; actual: on the
  server (always `?online`) none run, while loot-rarity techniques (forced on), martial paths (Master Skills forced on)
  and weapon mastery past 100 (online only) do.
- Repro: any online session, hotbar ability -> "This ability is unavailable here".
- Recommended: state it in the deliverables; balance the online burst on techniques/martial (ABL-03), not on abilities.
- Regression risk: none (documentation). Status: verified-by-reading.

### ABL-02 Ability multipliers, sneak double, backstab and the offline +20% all sit outside the power ceiling
- Severity: Low live (offline only) / **High if abilities are ever enabled online**. Systems: abilities, formulas, power ceiling.
- Where: `previewHits.js:159-185 previewDamage`, `playerWeapon.js:406-410`, `formulas.js:388`, `rig.js:292-295`.
- Root cause: `blowRoom` only wraps `weaponBlowMods`; ability `mult` (up to 9.94), additive conditional bonuses, sneak
  x2, backstab x3 and capstone power multiply after it.
- Evidence (script): One Perfect Stroke single hit = **104.6x** a neutral swing of the same katana (table in section 3);
  Nightfall whole use 94x. (Corrected 2026-11-30 (cross-validation): was 104.07x / 93.5x before the rig installed RRI/RR.)
- Expected: a stated ceiling (powerCeiling card) bounds the biggest hit; actual: 104x one swing.
- Fix: route ability mult and conditional bonuses through `blowRoom(.., 'ability')` or cap `mult + bonus`; make sneak
  x2 and ability `unawareBonus`/`rearBonus` exclusive with backstab x3.
- Regression risk: moderate (all capstone tuning). Status: verified-by-script.

### ABL-03 (live) Cutthroat/Bloodletter riders and the sneak double multiply the same condition three times
- Severity: **Medium** (live online). Systems: martial paths, legacy techniques, sneak double.
- Where: `martialPowers.js:255` (cutthroat `again(landed x 1)`), `:254` (bloodletter), `:251` (blademaster +50%),
  `:258` (crusader); `playerWeapon.js:408-409` passes the post-sneak `dmg` to `tellTechniqueLanded`;
  `martialPowers.js:98` Cheap Shot +25% on the same `unaware` flag.
- Root cause: the rider repeats `landed`, which already includes the x2 sneak double (added in this fork; see the
  "flat sneak-attack double" comment) and is outside every cap; the passive keys on the same condition.
- Evidence (script, `maxHitChain.mjs --online`): Blackjack neutral 1.60x -> unaware 3.97x (1.4 x 1.25 x 2 x 2 = 7.0x
  rolled, measured 3.97x vs a mastery-boosted swing) -> +backstab **11.88x** a plain swing; a plain unaware backstab is 5.92x.
  (Corrected 2026-11-30 (cross-validation): was 1.61 / 4.01 / 11.95 / 5.91x before the rig installed RRI/RR.)
- Expected: "takes the blow twice" = 2x the technique; actual: 2x of an already doubled blow plus +25%.
- Fix: compute rider damage from the pre-sneak blow (pass `rolled x blowMult` to the listener) or exclude the sneak
  double on rider-bearing signatures. Regression risk: low. Status: verified-by-script.

### ABL-04 Pressing a second ability cancels the first one's recovery
- Severity: Low (offline). Systems: ability rig, engine.
- Where: `rig.js:641-656 requestHotbarAbility`: when the rig is occupied and not interrupted it checks the new id with
  `ready: true`, calls `interruptCombatAbility` and queues `rig.pending`, which starts as soon as the weapon machine is
  idle - the engine's `activeMs + recoveryMs` is skipped. Plain swings cannot do this (`weaponRig.js:702` blocks the
  gesture while `abilityBusy`).
- Evidence (script, `ablChainCancel.mjs`, real rig): King's Measure then Extended Thrust: second hit at 1.933 s vs
  2.483 s waiting out the recovery (-0.55 s); Hundred-Fist then Jab Chain 2.375 vs 2.808 s (-0.43 s); Piercing Line
  -0.01 s. Rotation effect at rank 100 (1000 fights): 60 s median 1.50 -> 1.55x swing, max 1.86 -> 1.91x; katana 5 s
  burst 2.59 -> 3.19x.
  Corrected 2026-11-30 (cross-validation): was 1.733 vs 2.450 s (-0.72 s), median 1.42 -> 1.48, max 1.70 -> 1.76, katana 2.25 -> 2.94 (rig without
  RRI's anim time; flail rows unseeded).
- Fix: let the queued press wait for `cast.phase === 'done'` (or for the engine to leave recovery) instead of interrupting.
- Regression risk: low (feel: chaining becomes slower). Status: verified-by-script.

### ABL-05 Shield abilities refill one shield pool on every cast: up to 6.9% of max health per second
- Severity: Medium (offline balance). Systems: abilities, magic effects (shield), defence.
- Where: `effects.js:665-679` (shield recast: `startingShield = max`, `shieldRemaining = min(start, remaining + pool)`,
  renew rounds); `buffDuration.js` makes every shield last 50-100 s; cooldowns 6.5-11 s (`weaponLadders.js`, `milestones.js`).
- Evidence (script, `shieldSustain.mjs`): war axe (Brace and Hew 12%/6.5 s at 64 fatigue, Iron Root 22%/9 s at 128,
  Siege Stance 20%/11 s, Mountainfall 28%/36.5 s) = **6.88% max HP/s** of absorb while they are being spent; tanto
  4.27%/s (pool 40%), staff 3.88%/s, broadsword 2.66%/s. For scale: Brawler Grit heals 1% per 5 s round = 0.2%/s.
- Fix: a self shield should not stack onto a live shield (refresh duration only), or cap the shield cooldown at its
  duration, or shorten ability shields to 2-3 rounds.
- Regression risk: low. Status: verified-by-reading + script arithmetic.

### ABL-06 Fortify buffs stack when their percentages differ and only renew when equal
- Severity: Low. Systems: abilities, utilities, effects, liveStat.
- Where: `effects.js:505-508` keys a combat-percent fortify by `'combatPercent:' + value`; `statMods.js:32-48` sums them.
- Evidence: Speed buffs 6 (Flowing Pursuit, Commander's Call), 8 (Battle Prayer, Rallying Ruin), 10 (Windstep), 12
  (Hundredfold, Trailblazer), 14 (Stormrunner), 18 (Breakaway): distinct values stack to +68%, but 6+6 or 8+8 only
  renew. Applied after the 100 clamp (`ordinary + ordinary x pct`), so `swingTempo` (clamped at 100) gains nothing at
  Speed 100 while anything reading raw `liveStat` does.
- Fix: key by source ability (one per ability) and decide an explicit stacking rule. Status: verified-by-reading.

### ABL-07 Combinations (and racials) skip the /3 fatigue and +0.35 potency the weapon ladders get
- Severity: Low. Systems: ability data.
- Where: `milestones.js:156-160` loops only its own `loadout`; `combinationLadders.js:19-24`, `combinations.js:144-237`,
  `racialProfiles.js:114` keep raw spend 5-15.
- Evidence (script): rank-75 combinations cost 400-464 fatigue per use vs 200-224 for rank-75 weapon abilities; dmg per
  fatigue 0.04-0.06x a swing; Warlord's Breach and Reversal Step deal **0.92-0.97x** swing DPS while in use (negative
  sustained gain -0.22..-0.41 DPS); with combinations in rotation the 60 s fight drains 12 040-12 792 of 12 800 fatigue.
- Fix: apply the same post-pass to combination and racial deliveries, or retune their spend/potency.
- Regression risk: low. Status: verified-by-script.

### ABL-08 Capstones lose to rank-25 abilities over any fight longer than one burst
- Severity: Low (design). Systems: capstones, engine.
- Evidence (script, rank 100): capstone-only rotation 1.07 / 1.10 / 1.18x swing over 60 s; capstone sustained gain
  median 3.93 DPS vs 6.01 for 25-unlock abilities; damage per fatigue 0.05-0.10x a swing (896-1288 fatigue each); the
  shared 28 s `CAPSTONE_RECOVERY_MS` plus 30-45 s cooldowns. Burst (5 s) is where they matter: 1.35-2.12x.
  Corrected 2026-11-30 (cross-validation): was 1.06 / 1.08 / 1.14, 3.66 vs 6.05, burst 1.36-1.97x (rig without RRI's anim time). The finding holds.
- Fix: decide intent; if capstones should be the peak, lower their cooldown/fatigue or raise their share, or drop the
  1.4 floor on rank-25 multi-beat abilities. Status: verified-by-script.

### ABL-09 Abilities that are worse than swinging
- Severity: Low. Systems: ability data, swing mods.
- Where: `playerWeapon.js:29` `StrikeUp: { damage: -4 }` applies to the rolled hit before the ability multiplier;
  thrust abilities use `StrikeUp` (Staff Jab, Extended Thrust, Keep Away, Piercing Line, Vault Strike, Circle of the
  Master jabs, every combination `thrust()` stage). Long flights: `dash`/`leap` time counts against the ability.
- Evidence (script): rank 25 Staff Jab 0.66x a swing while in use; rank 100 Vault Strike 0.87x, Dancing Route 0.95x;
  Falling Moon 1.14x (no longer at or below 1.1x).
  Corrected 2026-11-30 (cross-validation): was 0.52 / 0.82 / 0.92 / 1.01x before the rig installed RRI/RR.
- Fix: give ability strikes a neutral swing mod, or raise these abilities' potency. Status: verified-by-script.

### ABL-10 Ability arrows never get the sneak double that plain, technique and melee ability hits get
- Severity: Low. Systems: ranged abilities, arrow flight.
- Where: `arrowFlight.js:335-341`: the ability branch returns `previewDamage` and line 341 doubles only `!m.technique`;
  legacy technique arrows double inline (line 338); melee abilities double (`playerWeapon.js:408`).
- Evidence (arithmetic from catalogue mults): Quiet Shot ("unaware enemies take extra damage") on an unaware target =
  (1.72 + 0.8) = 2.52x rolled vs a plain arrow 2.0x -> only 1.26x a plain arrow; Veil Cut (melee twin) = (2.0+0.8) x 2 =
  5.6x vs a plain swing 2.0x -> 2.8x.
- Fix: apply the same unaware rule to ability arrows (and then reconcile with ABL-02). Status: verified-by-reading.

### ABL-11 The archer's-axe 'axe' opening multiplies the whole arrow (other openings add)
- Severity: Low. Where: `arrowFlight.js:350-351` `dmg = round(dmg x (1 + axeBonus))` for any arrow; every other
  opening/exploit adds to the multiplier inside `previewDamage`.
- Evidence: Split Pursuit (0.85, 9 s) x Final Verdict 10.63 = 19.7x rolled; Huntsman's Relay (1.6, 12 s, 3 targets)
  x2.6 on any arrow, ability or plain. Status: verified-by-reading.

### ABL-12 Edge Ritual: crouch variant is a fatigue generator; stand variant multiplies after everything
- Severity: Low. Where: `previewHits.js:80-88 applyEdgeRitual`, called at `playerWeapon.js:410` after the ability
  mult and the sneak double.
- Evidence: cost 2 units = 128 fatigue (`milestones.js` /3) per 15 s; refund 3 hits x 2% of max fatigue = 768 at 12 800
  max -> **+640 fatigue net per cast**; stand variant x1.25 on top of a 93x Nightfall use. Status: verified-by-reading.

### ABL-13 Six utilities have no cooldown
- Severity: Low (offline). Where: `utility.js:53-54 startCooldown` returns when `cooldownMs` is missing;
  `utilityProfiles.js`: Trailblazer, Hunter's Awareness, Deepwater Training, Riverstride, Field Antidote (Cure Poison),
  Lockbreaker (Open). Unlimited free Cure Poison and Open from any physical skill >= 50. Status: verified-by-reading.

### ABL-14 The existing balance tool misstates capstones and ability timing
- Severity: Low (tooling; affects earlier balance conclusions). Where: `tools/matchedCombat.mjs:92` adds
  `capstonePower` (about 70-137) as a flat `damageMod`; production multiplies by `1 + power/100` (`rig.js:292-295`).
  `:94` uses `(1 + potency) x share` without the 1.4 floor; timings ignore the x0.75 wind-up/recovery
  (`rig.js:48`), the measured beat tempo and recovery cancel.
- Evidence: Hundred-Fist on a 28-damage roll: tool about (28+76) x 4.6 = 478 per use; production 28 x 8.10 = 227
  (2.1x overstated). Fix: reuse `ablRig.mjs` timings and production mults. Status: verified-by-reading.

### ABL-15 Turning abilities on also adds 20% to every player hit
- Severity: Low (offline). Where: `formulas.js:388` x1.20 when `previewPhysicalActor` - plain swings and arrows too,
  undocumented in the ability text or cards. Status: verified-by-reading.

### ABL-16 Offline, legacy techniques and abilities run side by side
- Severity: Info. Where: `weaponRig.js:697-701` (`legacyBusy` only blocks abilities while a technique aims/acts;
  `abilityBusy` only blocks the technique step). A 2.7x Haymaker (9 s) can be woven between abilities. Status: verified-by-reading.

### ABL-17 Legacy technique cooldowns reset on every save restore
- Severity: Low (suspected for online use). Where: `techniques.js stepTechnique` (`_s.wait.fill(0)` when
  `restoresSoFar()` changes; `save.js:380` increments on load). Whether an online respawn/rejoin performs a `load`
  restore was not checked (NET). Status: suspected.

### ABL-18 capstonePower's Renown term is dead
- Severity: Info. Where: `capstones.js:13` reads `sigilRenown()`, which is null unless online (`sigil.js:95-96`), and
  capstones only run offline -> the `renown/250` term (up to +0.2 x base) never applies. Status: verified-by-reading.

### ABL-19 Multi-beat abilities fire on-hit procs once per beat per target
- Severity: Low (offline). Where: every beat calls `calculateAttackDamage` (`playerWeapon.js:399`), which runs Strikes
  payloads (`formulas.js` after `racialGuardDamage`) and player strike listeners (Flowing Steel, Berserker leech).
- Evidence (rig): Hundred-Fist lands 7 beats in 1.91 s (3.7 hits/s) vs plain fists 1.85 swings/s, so CastWhenStrikes
  procs about twice as often during it; Silver Tempest 6 beats in 1.66 s. Same per-hit rule as swings; the density is
  the issue. EQP owns the payloads. Status: verified-by-reading + script timing.

### ABL-20 Martial blow cap only binds one path
- Severity: Info. Where: `martialPowers.js:86-105` (min 40) and `blowRoom(.., 'martial')`. Only Ranger (beast +20 and
  marked +20) reaches 40; others top out at 15-30. Mastery (top 80) and martial multiply each other. Status: verified-by-reading.

## Hook points for other areas
- RNG: `arrowFlight.js:335-354` ability arrows (previewDamage, no sneak double, axe opening, `abilityFlightStep` range cap).
- MEL: sneak x2 (`playerWeapon.js:408`) stacking with backstab x3; katana draw cut x1.5 makes the first hit on a fresh
  foe the best ability target (`meleeRework.js:124`).
- STA: shields (ABL-05), Speed stacking past 100 (ABL-06), fatigue regen (not modelled here).
- EQP: Strikes payload density (ABL-19); blow ceiling for sigil/sets/loot/firmament.
- NET: whether online restores reset technique cooldowns (ABL-17).
