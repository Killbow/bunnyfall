# 03 - Stat and scaling audit

Audited tree: `main` @ 66b316864. Evidence: `work/STA-stats-defense.md` sections 1-2 (full effect map with file:line),
`data/character_scaling.csv` (3 archetypes x 9 levels through production chargen, level-up, rest and PCAAO code),
`data/melee_core.csv` (skill and STR grids), `data/spells.csv`. Findings: STA-02, STA-05, STA-06, STA-09..12, MEL-05,
MEL-06, MEL-16, MAG-01, MAG-15, MAG-17, SIM-03, SIM-04.

## 1. What every attribute actually does (online defaults)

| Attribute | Consumers that matter in combat | Value at 50 -> 100 | Verdict |
|---|---|---|---|
| **Strength** | PCAAO damage `floor((STR-50)/10)` (x2 two-handers and bows); natural resist +0.001/pt; shield block +0.3/pt; encumbrance; fatigue pool | +5 flat (+10 two-handed): Claymore +172% from STR 30 -> 100, Longsword +53% (MEL 4.5) | **Strongest offensive stat for two-handers and bows**; half value for one-handers. Double-dips through the x2 term and the rework row (dagger x1.33 multiplies the STR term too). |
| Intelligence | max magicka `INT x mult` only | 100 -> 200 sp at x2 | Pure pool. Matters only until the spell kit removes the pool limit online (MAG 4). |
| Willpower | saving throw `+floor(WIL/10)` **after** the immunity test; natural resist +0.001/pt; shield block +0.1/pt | +5 save points (a 5-point save is worth ~0.05 of each landed spell) | **Weak.** Item/Firmament resist (applied before the test) is worth ~10x per point (STA-01). |
| Agility | PCAAO to-hit `trunc(dAGI/4)` both ways; off-hand to-hit; shield block +0.3/pt | +12 to hit attacking; -12 to be hit | Attacking value is lost under the 97% clamp from skill ~75 (MEL 4.3); defending value is lost because raw enemy chance is 105-226 (STA-02). **Effectively dead past level ~10.** |
| Endurance | HP per level `floor(END/10) - 5`; natural resist +0.002/pt; rest regen; breath; shield block +0.2/pt | +5 HP per level; natural resist +0.10 | Solid. Natural resist is unclamped: END/STR/WIL 150 make armour rows negative (MEL-06, reachable only with raised maxima). |
| Speed | PCAAO to-hit `trunc(dSPD/8)`; cast rate `1 + (SPD-50)/200` (capped at SPD 100); bow cooldown `10(100-SPD)/980` s; run speed; swing animation | cast rate x1.25; bow cycle 1.27 -> 0.77 s; run 8.1 -> 10.1 m/s | **Excellent for archers and casters** (cadence), modest for melee (swing time comes from RRI STR/weight, not SPD). |
| Personality | pacification only | | No combat effect. |
| **Luck** | PCAAO crit chance divisor `4 - floor((LUC-50)/25)`; to-hit `+trunc(dLUC/10)` attacking and `-round((LUC-50)/10)` defending (counted twice); loot rarity multiplier | crit chance x2 (crit 100: 25% -> 50%) | **Strongest single stat for crit builds**, and non-monotonic past 124: 100% crit at 125-174, 0% at 175+, NaN at 150+ with crit 0 (MEL-05, STA-11). Reachable only with raised maxima today. |

Live stats are clamped at `100 + statMax` (Firmament statMax +15 at most); only ability `combatPercent` fortifies go past
it (offline: STA-05 probe Speed 100 -> 150).

## 2. What every combat skill actually does

| Skill | Effect | 25 | 50 | 75 | 100 | eff. 117 | eff. 140 |
|---|---|---|---|---|---|---|---|
| Weapon skills | to-hit `ceil(1.5 x skill)` | 38 | 75 | 113 | 150 | 176 | 210 |
| hit chance vs AV0 monster (Longsword) | measured | 24.5% | 60.3% | 95.0% | 97.4% | | 97.7% |
| Long Blade / Archery past 100 (online) | blow `+1%`/pt | | | | x1.00 | x1.17 | x1.40 |
| Axe / Blunt past 100 (online) | `+2%`/pt on half the foe's health | | | | x1.00 | x1.34 | x1.80 |
| Short Blade past 100 (online) | pace `+1%`/pt (pace cap 50%) | | | | | +17% | +40% |
| Hand-to-Hand | damage `floor(s/10)+1 .. floor(s/5)+1`, no past-100 bonus | 3-6 | 6-11 | 8-16 | 11-21 | 12-24 | 15-29 |
| Critical Strike | chance `crit/(4 - luckTerm)`; damage x`(1+0.05 trunc(c/5))`; to-hit `+c/4` | 6%, x1.25 | 12%, x1.5 | 18%, x1.75 | 25%, x2.0 | x2.15 | 35%, x2.4 |
| Dodging | `-trunc(d/2)` on the attacker's roll (only consumer) | -12 | -25 | -37 | -50 | -58 | -70 |
| Backstabbing | chance of x3 when behind = skill %; also added to hit | | | | **100% x3** | | |
| Destruction etc. | spell **price** only; potency `+1%`/effective pt past 100 (max 1.4) | sp x0.21 | x0.15 | x0.09 | x0.025 | | potency x1.40 |
| Medical | rest healing | | | | | | |
| Running | run speed x`(1.35 + Run/200)` | x1.475 | x1.6 | x1.725 | x1.85 | | x2.05 |

Raw skill climbs to 200 only for mastered skills (Master Skills, forced on online) and costs x2/x3/x4 per tier
(`skillSoftcap.js`). Effective skill 140 is the online ceiling; folds can add on top (live skill up to ~185 in PCAAO
to-hit terms).

## 3. Scaling problems

| Problem | Evidence | Finding |
|---|---|---|
| **Weapon accuracy saturates at skill ~75.** Above it, skill pays only through crit and (online) mastery. | hit 95% at 75, 97.4% at 100 (MEL 4.3) | design (MEL 4.3) |
| **Defence stats do nothing under PCAAO.** Dodging, AGI, SPD and armour never move the chance to be hit from level 5 on (raw 105-226 vs the 97 clamp). | `character_scaling.csv` toHit columns, `sta_ehp_physical.csv` hit rates 0.91-0.97 for every build | STA-02 |
| **Spell damage scales with character level, not skill.** Skill only lowers price (skill 100 = 1/6 of skill 50); damage of the same spell at L30 is 3x L10. Spellmaking turns this into 21x damage per gold in the per-level slot. | MAG 2.1, 3 | MAG-01, MAG-02 |
| **Hand-to-Hand out-scales weapons.** Bare hands beat 12/18 daedric weapons at skill 100 and every weapon at skill 140 (+53% over Longsword 140), with no metal requirement. | MEL 4.7 | MEL-16 |
| **Beast form dominates low levels.** Flat +40 stats and +30 skills on base values of 30-55. | level-1 werewolf 10x a level-1 fighter | SIM-03 |
| **Low levels are a miss lottery and high levels are trivial.** Starting skill 25-30 lands 3-25%; monsters stop at level 21 while players reach 45. | MEL 4.3, ENM 2.2 | SIM-04, ENM-02 |
| **Online flat layers compress class identity.** Warrior:mage HP ratio at L45 is 2.57 offline and 1.74 online (Renown +147, Firmament +75, even-HP floor lifting low rollers). | STA 2 | STA-12 |
| **Skill XP multiplier unbounded by design.** Party Honor x1.5 per nearby teammate, x4.5 at 8, client-applied. | STA-06, NET-07 | STA-06 |
| **Mentor mode never scales the mentor.** Dead code paths; "Firmament switches off while mentoring" is false. | STA-09 | STA-09 |
| **Firmament "Armor Rating" is worth 1/5 of an item armour point** and is the only armour PCAAO reads for to-hit. | STA-10 | STA-10, EQP-07 |
| **"Inability to Regen Spell Points" is free online** (14 class points) because nobody regenerates in combat anyway. | MAG-15 | MAG-15 |
| Offline, Destruction past 110 makes effect prices negative. | MAG-17 | MAG-17 |

## 4. Skills past 100: is continued investment reasonable?

Yes for weapons, with caveats; no for magic.

- Weapon skills 100 -> 140 (raw 100 -> 200, a large XP cost) add, for Long Blade: crit x2.0 -> x2.4 and 25% -> 35% chance,
  +40% mastery blow, ~+25% offline DPS and ~+75% online (MEL 4.6 plus mastery). That is a meaningful, bounded reward. The
  imbalance is between families: Axe/Blunt get +80% on half the fight, Short Blade +40% pace (bounded by the 50% pace cap
  shared with martial pace), Hand-to-Hand nothing extra yet already the strongest (MEL-16).
- Magic skills past 100 multiply damage by school potency (x1.4) **and** cut price (`gold x 1000 / (skill x 400)`), on top
  of level scaling. A spell that already costs the 5-sp floor at skill 100 cannot get cheaper except through cost mods,
  which run after the floor (MAG-11) and drive it to 1-2 sp online.
- Nothing is unbounded except: crit chance with Luck (latent), natural resist with stats (latent), combatPercent
  fortifies offline, and spell damage with level (live, MAG-01).

## 5. Progression curve, new to endgame (production numbers)

| Level | Warrior HP offline / online | Mage HP offline / online | Mage max sp | Longsword DPS vs AV0 (measured) | Representative foe HP | Kill cost (% HP, 1v1) |
|---|---|---|---|---|---|---|
| 1 | 45 / 45 | 31 / 31 | 130 | 2.8 | 19.5 | 43% |
| 10 | 184 / 216 | | | 5.3 at L5, 13.6 at L15 | 64.9 | 27% |
| 20 | 348 / 425 | 127 / 211 | 168 | 13.6 at L15 | 99.6 | 10% |
| 30 | 522 / 654 | | | 26.3 | 115.4 | 3.4% |
| 45 | 803 / 1072 (1285 with max Firmament) | 313 / 596 | 200 | | 139 | 3.7% |

(HP: `character_scaling.csv`; DPS: `benchmarks.csv` Tank/Weapon-master rows, which are a plain Longsword; foe and cost:
ENM 2.2.) Player HP grows ~20x and DPS ~10x from L1 to L30 while the median foe grows 6x in HP and does not grow in
damage at all: the curve front-loads difficulty and then flattens to trivial.

## 6. Recommendations (detail in 13-COMBAT-RECONSTRUCTION-PLAN.md)

1. Give AGI, Dodging and armour a real defensive term (STA-02), so light builds have a defence.
2. Move Willpower's resistance before the immunity test and resist folds after it (STA-01).
3. Clamp the PCAAO luck term and natural resist to their C# ranges (MEL-05, MEL-06): no design change, removes latent cliffs.
4. Re-anchor spell damage on skill (not level) and price per-level magnitude at the caster's level (MAG-01).
5. Bring Hand-to-Hand in line with weapons (MEL-16) and scale beast form bonuses (SIM-03).
6. Flatten the low end: starting hit chance and early encounter slots (SIM-04, ENM-03), not more monster HP.
