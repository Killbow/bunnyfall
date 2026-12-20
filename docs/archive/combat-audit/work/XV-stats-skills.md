# XV-B: cross-validation of stats / skills claims (spec B s.1.1, 2.1, 2.2, bugs 6-10, 12; spec A 3.1/3.2)

Worker XV-B, 2026-11-30, branch `audit/cross-validation` (tree = `f7bff1fac`). Line numbers are today's.
Probe: `node tools/combatAudit/xvOver100.mjs` (production code imported and run, seeded mulberry32, deterministic:
two runs diff clean). Data: `docs/archive/combat-audit/data/xv_skill_ceiling.csv` (skill, legal max, consumer, output at
100 / 140 / 200 / max). Status: DONE. The probe borrows `makePlayer` / `makeWeapon` / `makeFoe` and the PCAAO
install from `meleeCore.mjs` (edited in parallel by XV-T2); re-run after that lands (output was unchanged at hand-off).

Verdict words: CONFIRMED / PARTIAL / REFUTED / ALREADY-KNOWN / UNVERIFIABLE-HERE. How: script / read.

## Central question: is effective skill bounded?

**No.** `skillValue` (`src/characters/skills.js:62-74`) returns `effectiveSkill(permanent)` (max 140) **plus** the
enchantment fold (`_enchantMods.skillMods`, +15 per `EnhancesSkill` row, `src/magic/enchantments.js:307-310`, no
per-item or per-skill dedup), every racialOverride `skillMods`, and the entity folds (`_mods.skills`,
`src/characters/entityMods.js:49`: Rare/legendary `skill` affix lines `src/items/lootRarity.js:1627`, Firmament,
sigil sets, heirloom). Nothing clamps the sum.

Measured (script, `measureCeiling`): a mastered skill at raw 200 (eff 140), 25 pieces equipped through `equipItem`
(10 jewellery, 2 crystals, 7 armour incl. a tower shield, 4 garments, 1 katana: **25 worn**), each piece given one
`EnhancesSkill(skill)` row through the Item Maker's own commit path (`enchantmentSettings` + `enchantDecision` +
`applyEnchantments`; the garments fund the 900 points with `UserTakesDamage` in holy places), the 23 tier-group
pieces rolled Rare with a `skill` line at the Rare band top (20). **Every piece passes `itemFindings` (0 unlawful).**

| Build | skillValue |
|---|---|
| no gear | 140 |
| 1 / 5 / 10 pieces | 175 / 315 / 490 |
| 25 pieces, Item Maker rows only (no Rare) | **515** |
| 25 pieces, Rare line + Item Maker row | **975** (any skill) |
| + fold caps not equipped (Firmament 15-20, heirloom 9, Dagon sigil 12 for crit) | **999-1,011** |

The picker hides a second `EnhancesSkill` of the same param (`enchantmentCatalogue.js:357`, flag `1|4` at :274), but
the item law counts by kind and lets it through (`itemLaw.js:406`): an amulet with two `EnhancesSkill(CriticalStrike)`
rows has 0 findings (script). That widens the ceiling further for a modified client (bug 4, XV-A owns it).

What the measured maximum does (script, `xv_skill_ceiling.csv`):

| Skill | Consumer | 100 | 140 | 200 | max |
|---|---|---|---|---|---|
| CriticalStrike (1,011) | crit chance at LUC 100 | 50% | 70% | **100%** | 100% |
| | crit multiplier (outside BLOW_MOST) | x2.0 | x2.4 | x3.0 | **x11.1** |
| | mean per hit, daedric katana, STR 100 | 29.4 | 39.1 | 59.0 | **217.8** (x7.4) |
| Dodging (999) | level-30 class foe hit chance on the player | 96.9% | 94.9% | 64.3% | **3% (floor)** |
| HandToHand (999) | mean per hit, STR 100 | 26.3 | 33.8 | 45.1 | **194.0** |
| Orcish (984) | pacify, sheathed, PER 100 | 60% | 80% | **100%** | 100% |
| Daedric (984) | pacify, unsheathed | 42.5% | 62.5% | 92.5% | 100% |
| Running (999) | run m/s at SPD 100 | 11.7 | 13.0 | 14.9 | **40.2** |
| LongBlade (999) | player hit chance vs Dodging-100 class foe | 97% | 97% | 97% | 97% (clamp) |

So the audit's crit model (x2-2.4, MEL-05/4.6) and STA's "live skill can exceed 140 (e.g. 185)" understate the reach:
crit 200 (four Item Maker rows) is already 100% crits at x3.0. Filed as **STA-14 (critical)**.

Stat ceilings (script): Luck tops at **115** (base 100 + Fortify + Firmament statMax 15; no `combatPercent` ability
targets Luck, the only other statMax source is the Mace of Molag Bal, Strength only) -> the Luck divisor cliff
(>= 125 / 150 / 175) is **not live**. Speed: 115, **173** with the STA-05 set {8,12,14,10,6}%, 193 with all six
distinct speed percents {6,8,10,12,14,18}. Strength via the Mace of Molag Bal: unbounded (530 after 200 strikes).

## Verdict table

| # | Claim (spec, section) | Verdict | Today's file:line | How | Notes |
|---|---|---|---|---|---|
| 1 | B 1.1 caps: LEVEL_CAP 45, soft 100 / hard 200, 3+2+1 masteries, EFFECTIVE_SKILL_MAX 140 | CONFIRMED | `levelCap.js:2`, `skillSoftcap.js:5-6,45`, `masterSkills.js:62` | read + script (EFFECTIVE_SKILL_MAX = 140) | |
| 2 | B 1.1 `skillValue` adds enchant (+15/row), racialOverride and `_mods.skills` 1:1 after the softcap, no upper clamp | CONFIRMED | `skills.js:62-74`, `enchantments.js:43,307-310`, `entityMods.js:49` | script | 975 on 25 lawful pieces. New **STA-14** (critical). EQP s.1b mapped "+15/row stacks, no cap" as a fact; never measured or filed. |
| 3 | B 1.1 observed live 522 (`P-5c9c2269`), 678 (`P-d3c8a919`) | UNVERIFIABLE-HERE | - | - | corpus only; both sit below the measured lawful 975 |
| 4 | B 1.1 craftable max: CriticalStrike 1,035, Destruction 1,392, Daedric 1,365, others 999-1,074 | PARTIAL | as row 2; folds `firmamentLaw.js` statDef (15/20), `heirloom.js:17` (9), `sigilSets.js:74` (12) | script | Measured 975 gear for every skill + fold caps = 999-1,011 (CriticalStrike 1,011, spec 1,035; "999 others" matches). Destruction/Daedric extras come from SoulBound forced duplicate rows (bug 4, XV-A), not measured here. Law accepts same-param duplicates (`itemLaw.js:406`), so a modified client goes higher. |
| 5 | B 1.1 / bug 8: `climbedSkill` reads permanent skill only; `schoolPotency`, `weaponClimb`, `combatEdge` ignore gear | CONFIRMED (mechanism); not a defect | `skillSoftcap.js:172,176`, `spellPower.js:16`, `weaponMastery.js:28` | read | Given STA-14, excluding gear is what keeps these bounded; spec's fix (`climbed + 0.5*(eff-climbed)`) would import the runaway into potency, mastery and enemy scaling. Do not adopt before STA-14 is fixed. |
| 6 | B 1.1 / bug 8 / A 3.1: `displaySkillValue` omits `effectiveSkill` (+60 UI) | CONFIRMED | `skills.js:83-87` | script | shown 1,035 vs used 975 (raw 200 shown, eff 140 used). New **STA-17** (low). |
| 7 | B 1.1 `liveStat` clamps to `100 + maxMod` (115 with Firmament); burst SPD 173, STR 127, END 124 | CONFIRMED / ALREADY-KNOWN | `statMods.js:46-48`, `firmamentPowers.js:60-61` | script (SPD 173) + read | burst is STA-05 (combatPercent after the clamp); 193 SPD with all six distinct speed percents |
| 8 | B 1.1 constants: MAX_ENCHANTMENTS 10 (11 rows in law), CAST_COST_FLOOR 5 before `_costMods`, BLOW_MOST 43.18272, GUARD_LEAST 0.1071, RESIST_CAP 45, ITEM_LAW_VERSION 16, JUDGE/WEALTH_VERSION 2, PSIJIC_SEAL_EPOCH 0 | CONFIRMED | `enchanting.js:16`, `itemLaw.js:62,357`, `spellcost.js:8,169-173`, `powerCeiling.js:6-7`, `lootRarity.js:1643` (spec says lootPowers.js), `judge.js:16,22`, `psijicSealsLaw.js:4` | read + node (BLOW/GUARD) | 3-slot nuke numbers, Riftwalker/Spire 0 SP and "22,233 live" belong to XV-C / corpus |
| 9 | B 1.1 BLOW_MOST bypassed by crit 11.35x, rework, backstab x3, sneak x2 | ALREADY-KNOWN | `pcaao.js:796-801,866` | script | MEL-04 / MEL-03; crit factor measured x11.1 at 1,011 (x11.35 at 1,035 by the same formula) |
| 10 | B bug 6: LUC 150-174 divides crit by zero, >= 175 0%, 101-124 +0 gain | ALREADY-KNOWN (latent, not live) | `pcaao.js:280-285` | script | MEL-05 / STA-11. Luck ceiling 115 (script). The real crit runaway is the skill: crit 200 = 100% at LUC 100 with any divisor. Not raised. |
| 11 | B bug 7 / A 3.2: bow cooldown has no floor, <= 0 at SPD >= 180, 0.07 s at 173, 2.286 shots/s | PARTIAL | `weaponStates.js:89-91,209`, `playerWeapon.js:352-356` | script | Cooldown 0.816 s @100, 0.071 @173, 0 @180, negative @193. Cadence (state machine, 60 fps) 0.78 -> 1.82 -> **2.13 shots/s** (animation-bound, not 2.286); crossbow 0.48 -> 1.62 -> 2.13 (its x2 penalty vanishes). Reach: 173 needs the STA-05 set at once, 180 needs >= 57% of distinct speed percents (theoretical, 1-2 round effects). New **STA-16** (low, depends on STA-05). |
| 12 | B bug 9 / A 3.2: Mace of Molag Bal adds 1..6 STR max per hit on 0-MP foes, uncapped -> natDR >= armour row -> 0 kept | CONFIRMED | `artifactEffects.js:120-127`, `pcaao.js:743-748` | script | 200 strikes in the 12-game-minute window: STR 105 -> 216 (50) -> 530 (200); gain continues after the target is drained to 1; natDR 0.63, daedric-plated part takes **-29 of 100** edged; damage modifier +48/hit. New **STA-15** (high); MEL-06 medium -> high. |
| 13 | B bug 10 / A 3.2: Vampire Ancient (30) missing from `SILVER_DOUBLED_CAREERS` | CONFIRMED (code); PCAAO parity UNVERIFIABLE-HERE | `pcaao.js:329,339` | script | silver longsword vs Vampire 18.45 / steel 9.23; vs Vampire Ancient 9.23 / 9.23. `vendor/pcaao` ships no C#, so whether the mod's list omits 30 too cannot be checked. New **MEL-20** (low). Spec A's 32/33 (liches): no reference doubles them (DFU `FormulaHelper.cs:740-750` doubles only Skeletal Warrior): a design wish, not a bug. |
| 14 | B bug 12: `saving >= 100` immunity before WIL / clamp | ALREADY-KNOWN | `spellcast.js:92` | read | STA-01 |
| 15 | B bug 12: offline spell cost goes below 0 SP at skill >= 111 | PARTIAL | `spellcost.js:13-17,145,169` | script | Raw per-effect SP is negative offline (-3 @111, -322 @200), but `calculateCastCost` floors the spell at 5, so a cast never costs < 5. The negative term **cancels other effects**: Destruction 200 + Restoration 50 spell = 5 SP offline vs 339 online. Online is safe. Raw negative also reaches `absorption.js:17` (XV-C). New **STA-19** (low, offline). |
| 16 | B bug 12: offline Mercantile >= 234 buys at 1 gp | PARTIAL | `shopStock.js:500-522`, floor `tradeModes.js:226` | script | 1,000 gp item: buy 375 @100, 0 @233, **-2,168** @1,004; shop buys floor at 1 gp/piece (so "1 gp" holds there); sell 671 -> 3,039 (arbitrage). Guild cure, spellbook, travel take the raw (negative) price (not traced to the gold write). Online clamp at 100 holds (`shopStock.js:502`). New **STA-18** (low, offline). |
| 17 | B 2.1 languages 4-12 RUNAWAY: `(s + trunc(PER/10) + (sheathed ? 10 : -25)) / 200`, 100% at 180 / 215 | CONFIRMED | `formulas.js:476-488`, `hostCombat.js:452-469` | script | Orcish 60% @100 -> 100% @200; Daedric unsheathed 42.5% -> 92.5% -> 100%. First encounter only; quest foes and `pacifyImmune` skip (boss flags: XV-C). Part of STA-14. |
| 18 | B 2.1 Dodging RUNAWAY: `-trunc(s/2)` uncapped pins attackers to the 3% floor | CONFIRMED | `pcaao.js:238,255-266` | script | 96.9% @100, 64.3% @200, **3%** @999. "-220 live @440" is corpus (UNVERIFIABLE). Not weight-gated (spec A 3.2): reads the skill only. Part of STA-14. |
| 19 | B 2.1 Running RUNAWAY: `((SPD+150)/39.5)(1.35 + s/200)`, 53.52 m/s @ SPD 173 / 1,039 | PARTIAL | `motor.js:179-184` | script | formula reproduces 53.5 at those inputs; measured max Running is 999 (40.2 m/s at SPD 100, ~51.9 at SPD 173). No relay speed check outside the arena (`arenaLaw.js:209`). |
| 20 | B 2.1 Hand-to-Hand RUNAWAY: `floor(s/10)+1 .. floor(s/5)+1`, 157 avg @1,041 | CONFIRMED | `formulas.js:66-67`, `pcaao.js:312-327` | script | 26.3/hit @100 -> 194.0 @999 (STR 100). Extends MEL-16 (<= 140). |
| 21 | B 2.1 CriticalStrike RUNAWAY: 100% @200 (LUC 100), x(1 + 0.05 trunc(s/5)) outside BLOW_MOST: 6.20 @522, 7.75 @678, 11.35 @1,035 | CONFIRMED | `pcaao.js:280-285,796-801,866` | script | 100% @200; x3.0 @200, x11.1 @1,011; mean per hit x7.4 of the skill-100 value. Part of STA-14. |
| 22 | B 2.1 weapon skills 28/29/31/32/33 to-hit `ceil(1.5 s)` RUNAWAY (+1,499 @999) | REFUTED (as a runaway) | `pcaao.js:793,255-266` | script | the 97% clamp already binds at skill 100, even vs a Dodging-100 class foe (97% at 100/140/200/999). Only matters vs gear Dodging (PvP), which it cancels. CLIFF parts (capstonePower <= 120) not checked. |
| 23 | B 2.1 DEAD sample: Etiquette (1) | REFUTED (not dead) | `formulas.js:478-480` | script | humanoid pacify 20% @100, 25% @200, **65%** @1,004: slow (/10) but still climbing |
| 24 | B 2.1 DEAD sample: Lockpicking (13) | CONFIRMED | `actionSystem.js:147-150` | script | 95 at every value |
| 25 | B 2.1 DEAD sample: Mercantile (14) | CONFIRMED (online) | `shopStock.js:502` | script | online buy 375 at every value; offline runs away (row 16) |
| 26 | B 2.1 DEAD sample: Backstabbing (19) | CONFIRMED | `pcaao.js:272-277`, `hostCombat.js:155-160` | script + read | x3 chance 100% at 100; the +s to-hit is inside the 97 clamp |
| 27 | B 2.1 DEAD sample: Climbing (18) | CONFIRMED | `skillSoftcap.js:47-50`, `climbing.js:23-27` | script | 1.4x at 140 and above; slip chance clamped 95 |
| 28 | B 2.2 A7 Luck: crit divisor cliff at 150 / 175 | ALREADY-KNOWN (not live) | `pcaao.js:280-285` | script | as row 10; Luck ceiling 115. Defender Luck counted twice: STA s.1 table (`pcaao.js:230-235`). `luckMult` clamp not checked. |
| 29 | B 2.2 A6 Speed: bow <= 0 s at >= 180; cast speed clamped at 100 | PARTIAL / CONFIRMED | `weaponStates.js:89-91`, `castSpeed.js:14` | script / read | bow as row 11; cast rate `min(S,100)` confirmed; melee 98/100 not checked |
| 30 | B 2.2 A0 Strength: Molag Bal unbounded | CONFIRMED | as row 12 | script | `swingHeft` clamp not checked |
| 31 | B 2.2 A2 Willpower bypassed by gear `saving >= 100` | ALREADY-KNOWN | `spellcast.js:92` | read | STA-01 |
| 32 | B 2.2 A4 Endurance: natDR `(END-50)*0.002` unclamped | ALREADY-KNOWN | `pcaao.js:743-748` | script (row 12) | MEL-06 |
| 33 | A 3.1 crit divisor `4 - luckTerm` reaches 0 | ALREADY-KNOWN | `pcaao.js:280-285` | script | MEL-05 / STA-11, latent (row 10) |
| 34 | A 3.1 crit multiplier linear, 6.20x-11.35x, 11.10x at 1,011 (Vitae T4) | CONFIRMED | `pcaao.js:798` | script | x11.1 at 1,011 exactly; root reach is STA-14 |
| 35 | A 3.1 H2H past 100 keeps scaling; "monks vs 4.02x enchanted weapons" (`P-5c9c2269`) | ALREADY-KNOWN / UNVERIFIABLE-HERE | `formulas.js:66-67` | script | scaling: MEL-16 + row 20; the 4.02x comparison and the save are corpus |
| 36 | A 3.1 `displaySkillValue` skips `effectiveSkill` | CONFIRMED | `skills.js:83-87` | script | STA-17 (row 6) |
| 37 | A 3.1 creature pacification uncapped | CONFIRMED | `formulas.js:476-488` | script | row 17; boss `pacifyImmune` is XV-C |
| 38 | A 3.1 DEAD clamps (Mercantile parity, parkour, Backstabbing, Lockpicking) | PARTIAL | rows 23-27 | script | sampled 5; Etiquette is not dead; parkour not checked |
| 39 | A 3.2 MEL-01 armour row identifier needs `clamp(1..10)` | ALREADY-KNOWN | `pcaao.js:393-395,609-612` | read | MEL-01, code unchanged |
| 40 | A 3.2 Dodging not weight-gated; > 100 pins enemies to 3% | CONFIRMED | `pcaao.js:238` | script | row 18; the "dead below 100" side is STA-02 |
| 41 | A 3.2 Molag Bal STR cap +30, natDR clamp | CONFIRMED | `artifactEffects.js:120-127` | script | row 12 (STA-15, MEL-06 -> high) |
| 42 | A 3.2 bow SPD >= 180 clamp | PARTIAL | `weaponStates.js:89-91` | script | row 11 (STA-16) |
| 43 | A 3.2 Skeletal Warrior / silver careers need `isMonster(target)` | ALREADY-KNOWN | `pcaao.js:335-341` | read | MEL-07 |
| 44 | A 3.2 add Vampire Ancient 30 (and 32, 33) to silver | PARTIAL | `pcaao.js:329` | script | 30 confirmed (MEL-20); 32/33 have no reference (row 13) |

Not counted (not bug claims or not XV-B's): spec A 3.1 "gate a low-skill accuracy floor on `isPlayer`" (a proposal;
no such floor exists today); spec A 3.2 StrengthensArmor / WeakensArmor / BadReactions / HealthLeech (XV-A); Sifrit
(XV-C); spec B bug 12 boss pacify and ally ExtraSpellPts (XV-C).

**Not checked** (spec B 2.1 / 2.2 rows outside the sample): Medical, Streetwise, Jumping, Pickpocket, Stealth,
Swimming, the six magic schools beyond the Destruction cost row (potency, Shield pool, Identify re-index, necromancy),
the CLIFF halves of rows 28-33 (capstonePower <= 120, weapon mastery pace), A1 Intelligence, A3 Agility, A5
Personality, the melee tempo / `swingHeft` / `luckMult` clamps, and the 20 profession / custom systems.

## Counts

44 rows (mixed rows counted by their first word): CONFIRMED 22 (row 5 mechanism only, row 13 with PCAAO parity
unverifiable), PARTIAL 9, REFUTED 2, ALREADY-KNOWN 10 (rows 10, 28, 33 latent / not live), UNVERIFIABLE-HERE 1
(plus the corpus halves of rows 13, 18, 35).

## New findings and reclassifications

- **STA-14 critical**: gear and fold skill bonuses stack per piece with no cap; lawful 975-1,011 effective skill.
- **STA-15 high**: Mace of Molag Bal Strength gain is uncapped and not tied to the real drain.
- **STA-16 low**: bow / crossbow / ballista cooldown has no floor (0 at SPD 180).
- **STA-17 low**: `displaySkillValue` shows the raw overcap (up to +60 over what the formulas use).
- **STA-18 low**: offline Mercantile past ~233 makes buy prices 0 and negative; sell keeps climbing.
- **STA-19 low**: offline cast cost: a negative per-effect cost cancels the other effects of the spell.
- **MEL-20 low**: Vampire Ancient takes no silver double while Vampire does.
- **MEL-06 medium -> high** (live via the Mace of Molag Bal, STA-15).
- Not raised: MEL-05 / STA-11 stay latent (Luck ceiling 115).
