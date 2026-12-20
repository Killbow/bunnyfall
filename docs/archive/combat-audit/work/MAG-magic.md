# MAG: magic system audit (work notes)

Audited commit: **66b316864** (main, fast-forwarded from a7a848ee4 during the audit; `git diff a7a848ee4 66b316864`
touches nothing under `src/magic/`; in scope only `src/characters/skills.js tallySkill` changed: an honor multiplier on
skill use, no effect on any formula below). Investigator: MAG. No production file was changed.

Tools (import production modules, change nothing at runtime; rerun to regenerate every number in this file):

| Script | Output | What it runs |
|---|---|---|
| `node tools/combatAudit/magicCatalogue.mjs` | `data/spells.csv` (133 spells), `data/spell_effects.csv` (163 effect rows) | `calculateCastCost`, `effectCost`, `classicCastingCost`, `savingChance` on SPELLS.STD + Bunnyfall ready-mades + 15 signature spells + 20 Disciplines |
| `node tools/combatAudit/magicSpellmaker.mjs --n=1000` | `data/spellmaker_best.csv` | grid search over legal Spell Maker settings, priced by `calculateCastCost`, damage checked by `applySpell` / `tickActiveEffects` (1000 seeds) |
| `node tools/combatAudit/magicSustain.mjs --n=1000` | `data/mage_sustain.csv` | seeded 5/15/60/300 s fights, production cost mods, `castRate`, `applySpell`, DoT rounds, `pathLanded` |
| `node tools/combatAudit/magicParalyze.mjs` | stdout | crafted Paralyze price and land rate via `applySpell` |

Reference target used everywhere unless stated: normal tolerance, Willpower 50 => saving 55 => mean damage share
**0.555**, full save 34% of rolls (see section 2.3).

---

## 1. Pipeline: cast input to health write

Client-side unless stated. Every player spell on a local enemy (dungeon, wilderness, interior, champions, local
bosses) is resolved entirely on the casting client. Relay-run bodies (gate/elite/raid bosses, arena, serpent) go
through `src/worldEvents/standInSpell.js countOnStandIn` and are sent as a claim the relay caps with
`standInBlowCap` (`src/world/gateBoss.js:39`) -> NET's area.

| # | Step | File:function:line | Notes |
|---|---|---|---|
| 1 | Ready spell | `src/magic/hostMagic.js:readySpell:906` | price = `calculateCastCost(sp, player).sp` captured once at ready (`:915`); refuses if `magicka < cost`; silence gate (free readies skip it). CasterOnly spells cast immediately (`:940`). |
| 2 | Price | `src/magic/spellcost.js:calculateCastCost:155` | per effect `effectCost:122` -> gold = sum of `component(c, base, plus, per) = trunc(off + A*base + B*trunc(plus/per))` (`:113`) over duration/chance/magnitude; sp per effect = `skillScaledCost(gold, skill, 400)` (`:13`) truncated **per effect**; sum x `TARGET_COST_MULT` {self 1, touch 1, range 1.5, area-caster 2, area-range 2.5} (`:164`), trunc; `minimumCastingCost` -> 5; floor `CAST_COST_FLOOR`=5 (`:169`); then player cost mods **multiplicatively, min 1** (`:172`); free casts -> 0 (`:175`). |
| 2a | Skill term | `spellcost.js:skillScaledCost:13` | offline or skill<=100: `trunc(gold*(110-skill)/400)`; online skill>100: `trunc(gold*1000/(skill*400))`. Skill = `skillValue` (`skills.js:62`) = effectiveSkill(raw) + item/Firmament/Mora mods. Raw 200 -> effective 140 (`skillSoftcap.js:effectiveSkill:39`). |
| 3 | Click / spend | `hostMagic.js:castInput:868` | gates: combat ability busy, knocked down, barred, warded, silence, cast in progress, hands busy, touch target present. Spends captured price with **no re-test** (`:895`, clamps at 0). |
| 4 | Cast time | `src/combat/weaponRig.js:castSpellAnim:582` -> `fpsSpellCasting.playOneShot:98` | release on frame 5: `5*0.04/rate` = 0.20 s; next cast blocked by `CAST_RECOVER_S/rate` = **0.70 s / rate** (`fpsSpellCasting.js:23`). `castRate` (`src/magic/castSpeed.js:castRate`) = `1+(Speed-50)/200` + registered % (loot <=30, Firmament <=15, Riftwalker 20), clamped **0.5..2.0** => fastest repeat 0.35 s. |
| 5 | Release | `hostMagic.js:releaseFrame:760` | self -> `applySpellToPlayer`; touch -> `pickTouch` (3 m, 0.25 m sphere); area-around-caster -> `sweepFoes(eye, 4 m)`; range/area-range -> missile. Skill tally `tallyCastSkills:703`. `tellPlayerCast` (Panoply/sigil listeners). |
| 6 | Missile / hit test | `hostMagic.js:update:984` | speed 25 m/s, life 8 s, collider 0.45 m vs enemy capsule (`spellcast.js:missileHitsFoe:199`). **No to-hit roll** for spells. Area-at-range explodes 4 m (`explodeAt:678`) and also hits the caster if within 4 m. |
| 7 | Landing wrapper | `hostMagic.js:applySpellToFoe:565` | refuses yielded/executing foes; `noteSkillChallenge`; wraps `hurt`: `o.whole \|\| o.round ? n : blowTaken(n, ...)` (`:577`), i.e. **Disintegrate and DoT rounds skip `blowTaken`** (tell-stagger/overreach/revenant multipliers). |
| 8 | Bundle loop | `src/magic/effects.js:applySpell:388` | per effect, in order: paralysis immunity -> **absorption** (`tryAbsorption`, Destruction effects only, needs magicka room, `:430`) -> **reflection** (only first reflecting effect bounces the bundle, `:438`) -> **spell resistance** (non-self only, `:446`) -> effect law. |
| 9 | Magnitude roll | `src/magic/spellcast.js:rollMagnitude:115` | `U[lo..hi] + U[llo..lhi] * floor(level/per)`. **Skill does not enter damage** (below 100). Level = `effectiveLevel` (party level when mentored). |
| 10 | Saving throw | `spellcast.js:savingThrow:100` / `savingChance:56` | elemental resistance roll first (whole resist); saving = 50 + race/career tolerance + biography + `entityResistMod` ; immune at >=100; + `floor(WIL/10)`; - pierce (Damage Health/CDH only); clamp 5..95. roll<=S: share `100-5*(S-roll)` if roll>=S-20 else 0. Not rolled for CasterOnly. |
| 11 | Damage scaling | `effects.js:casterDamageScaled:308` | enemy caster: `damageScale`, `foeDamageMult`, mentor taken; player caster on non-player: `spellPowerMult` (`spellPower.js:31`) = `schoolPotency` (1 + 0.01/effective point past 100, max 1.4) **x** `max(0.5, 1 + sum(pct)/100)` (sum of loot <=50, Firmament <=30, arcane path passives). All multiplicative: potency x additive-pct block. |
| 12 | Health write | host `foeSinks.hurt` -> e.g. `src/characters/exteriorFoes.js:damageFoe:545`, `src/scenes/dungeonContext.js:~6846` | Sifrit kill immunity, `strikeTraits` (boss traits; bypassed when `whole`), `bossTakeAt` (bypassed when whole), circle ward, `damageShieldPool`, health. |
| 13 | Riders | `spellPower.js:tellSpellLanded` -> `arcanePowers.js:pathLanded:162` | signature riders (splash via `hurtFoe` directly into `foeSinks.hurt`, no `blowTaken`), refunds (`manaMine`). |
| 14 | DoT rounds | `src/world/worldTick.js:runMagicRoundsFor:150` -> `effects.js:tickActiveEffects:908` | one round = one classic minute = **5 real s** offline and online (`CLASSIC_MINUTES_PER_SECOND = 12/60`, `wire.js ONLINE_MINUTES_PER_MS`). Magnitude and save re-rolled each round; spell power re-applied. |

Multiplicative vs additive: magnitude x save share x [potency x (1 + sum of %)] x blowTaken-mods (instant only) x
host traits. Cost: (sum of truncated per-effect sp) x range mult -> floor 5 -> x each cost mod in turn -> min 1.

## 2. Catalogue (standard and Bunnyfall spells)

Full table: `docs/archive/combat-audit/data/spells.csv` (costs offline/online at skill 25/50/75/100/140, damage at L1/10/20/30/45,
save share, dmg per sp). Effect table with coefficients: `data/spell_effects.csv`. Damage columns are expected
magnitude before saves; DoT rows are the total over the full duration.

### 2.1 Direct-damage spells (sp at skill 50 / 75 / 100 offline / 140 online; expected damage at L10 / L20 / L30)

| Spell | Target | sp s50/s75/s100/s140on | dmg L10/L20/L30 | dmg/sp @L30 s100 |
|---|---|---|---|---|
| Frostbite | touch | 19 / 11 / 5 / 5 | 15 / 25 / 35 | 7.0 |
| Shock | touch | 38 / 22 / 6 / 5 | 35.5 / 60.5 / 85.5 | 14.3 |
| Wizard's Fire | range | 48 / 27 / 7 / 5 | 33 / 58 / 83 | 11.9 |
| Lightning | range | 76 / 45 / 12 / 9 | 43 / 73 / 103 | 8.6 |
| Gods' Fire | range | 175 / 102 / 28 / 19 | 125.5 / 225.5 / 325.5 | 11.6 |
| Fireball | area at range | 47 / 27 / 7 / 5 | 41 / 81 / 121 | 17.3 (per target hit) |
| Ice Storm | area at range | 142 / 82 / 22 / 15 | 45.5 / 75.5 / 105.5 | 4.8 |
| Fire Storm | area around caster | 84 / 48 / 14 / 10 | 40.5 / 70.5 / 100.5 | 7.2 |
| Force Bolt (+Paralyze) | range | 303 / 175 / 49 / 34 | 70.5 / 125.5 / 180.5 | 3.7 |
| Vampiric Touch (Transfer) | touch | 123 / 71 / 20 / 14 | 38 / 68 / 98 | 4.9 |
| Wildfire (CDH, total) | range | 102 / 58 / 16 / 12 | 1178 / 4148 / 8918 (98/round at L30, 91 rounds) | per round 6.1 |
| Meteor (bunny) | area at range | 285 / 165 / 47 / 30 | 28.5 / 34.5 / 42.5 | 0.9 (fudge-priced Meteor effect 320 gold) |
| Frost Nova (bunny) | area around | 140 / 80 / 22 / 14 | 22 / 32 / 42 | 1.9 |
| Signature DH (Aegis Bolt, etc.) | range | 61-75 / 36-43 / 9-12 / 6-9 | 36-39 / 61-64 / 86-89 | 7.4-9.6 |
| Soul Lance (signature) | range | 508 / 295 / 82 / 60 | 34 / 59 / 84 | 1.0 |
| Discipline Blood Fire | range | (Vitae 12, 20 s cd) | 52.5 / 72.5 / 92.5 | n/a |

Skill only moves price: skill 100 costs 1/6 of skill 50 (10 vs 60 in the `(110 - skill)` term); damage rises only
with level (and potency past 100 online). Standard spells hit the 5-sp floor at skill 100 for every cheap spell.

### 2.2 Magicka pool and regeneration

- Max = `floor(INT x mult)` (`combat/formulas.js:spellPointsFor:59`, `chargen.js SPELL_POINT_MULTIPLIERS`
  {3.0, 2.0, 1.75, 1.5, 1.0, 0.5}). INT 100: 50/100/150/175/200/300. Plus Firmament `mp` + `mpPct` (cap +75 combined
  via `capAt`), sigil Panoply +10..30, enchant ExtraSpellPts, renown layer.
- In combat there is **no natural regeneration** (classic). Sources: Firmament `mpRegen` <=1.0% max/round (5 s),
  loot "Wellspring of Artaeum" attune 1% (2% below half)/round, rest `spellPointRecoveryRate = max/8 per hour`
  (`player/rest.js:36`).
- Kill restores (per kill, % of max): loot wellspring affix <=10 (`lootPowers.js:329`), loot Soul Siphon 15
  (`:338`), Firmament killMana <=6 (`firmamentPowers.js:126`), Necromancer 5 / Soulbinder 10 (20 if trapped)
  (`arcanePowers.js:pathKill:147`). Stackable to **51% of max per kill**.
- Per-cast/per-hit refunds: Spellbreaker Unravel 1/3 of paid on hit (`arcanePowers.js:189`), Soulbinder Soul Lance
  25% of damage dealt (`:213`), Enchanter Beguile full refund on pacify, loot Conduit +2..3 sp per weapon hit,
  sigil Panoply 5..15% of last spell cost **per weapon hit** (`sigilSetPowers.js:returned:232`), absorption 50% of the
  absorbed effect's price (`absorption.js ABSORB_REFUND_SCALE`).

### 2.3 Saves (WIL and tolerance), share of damage that lands

| Target | saving | mean share | full save |
|---|---|---|---|
| WIL 0 / 50 / 100, normal | 50 / 55 / 60 | 0.605 / 0.555 / 0.505 | 29% / 34% / 39% |
| WIL 50, Resistant (+25) | 80 | 0.305 | |
| any WIL with 55 pierce (loot 15 + Firmament 10 + Sunder 10 + Psychic Lance 20) | 5 (clamp) | **0.995** | 0% |

## 3. Spellmaking

Price per effect (`spellcost.js:113-145`): `gold = sum over components of trunc(off + A*base + B*trunc(plus/per))`,
with `base = trunc((lo+hi)/2)`, `plus = trunc((llo+lhi)/2)`; Damage Health A=20, B=28; Continuous Damage magnitude
A=40, B=28, duration A=28, B=8; Disintegrate chance A=80, B=140; Paralyze duration 28/100, chance 28/100; Heal
Health 20/28; Regenerate magnitude 8/8, duration 100/20; Shield magnitude 80/60, duration 28/8. Spinners
(`spellMaker.js:91`): base/plus 1..100, per-level 1..20, durations 1..60, chances 1..100; 3 effects; duplicates
allowed (as in DFU).

Damage per gold: base part 1/A; per-level part `floor(L/per) * plus / (B * trunc(plus/per))` = about L/B. At L30
the per-level part is **21x** more damage per gold than the base part. All best spells put everything in the
per-level part. Best legitimately makeable (production prices, `data/spellmaker_best.csv`; measured = mean through
`applySpell` vs WIL 50):

| Case | L | skill | sp | expected dmg | dmg/sp | measured |
|---|---|---|---|---|---|---|
| Best dmg/sp at range, 1-2 + 69-70 per 10 lv | 30 | 100 | 6 | 210 | 35.0 | 118 |
| Best dmg/sp at range, 1-2 + 71-72 per 6 lv | 30 | 140 online | 7 | 359 | 51.3 | 202 |
| Best dmg/sp touch, 1-2 + 59-60 per 5 lv | 45 | 140 online | 5 | 537 | 107.4 | 303 |
| Max Damage Health 100+100/lv at range | 30 | 100 / 140on | 180 / 127 | 3100 | 17 / 24 | 1746 |
| 3x max Damage Health at range | 30 | 140 online | 382 | 9300 | 24.4 | 5161 |
| Three zero-sp effects (1-2 + 19-20 per 20 lv each) | 40 | 100 | 5 | 121.5 | 24.3 | 67 |
| Three zero-sp effects (1-2 + 1-2 per lv each, 48 gold < 56) | 45 | 140 online | 5 | 207 | 41.4 | 114 |
| CDH 1-2 + 99-100/lv per round, 1+1/lv rounds, first round only | 30 | 100 | 106 | 2987 | 28.2 | 1683 |
| same, 60 s (first round + 12 ticks) | 30 | 100 | 106 | 38 825 | 366 | **21 634** |
| Disintegrate chance 1+99 per 20 lv (100% from L20) | 20+ | 100 / 140on | 24 / 16 | kill | - | **64.7% kills** |
| Paralyze 1+19/20lv rounds, 1+99/20lv chance | 20+ | 50/100/140on | 102 / 16 / 12 | 100 s hold | - | 64.7% land |
| Self Regenerate 99.5/lv per round, 1+1/lv rounds | 30 | 100 / 140on | 23 / 16 | 2987 HP/round x 31 | - | - |
| Self Heal Health 1-2 + 99.5 per 10 lv | 30 | 100 | 6 | 300 HP | 50 HP/sp | - |
| Self Shield 99.5/lv pool, 1+1/lv rounds | 30 | 100 | 151 | 2987 pool x 31 rounds | - | - |

For comparison, the best standard spell at L30 skill 100 is Gods' Fire (325.5 for 28 sp, 11.6/sp) and the best
standard AoE Fireball (121 per target for 7 sp).

## 4. Sustained mage damage (seeded, 1000 seeds, unkillable WIL-50 target, `data/mage_sustain.csv`)

Profiles: L1 INT 70 x2 Destr 40; L10 INT 75 x2 Destr 65; L20 INT 85 x2 Destr 90; L30 INT 100 x2 Destr 100 (no gear,
no regen in combat). "Kit" = online L30, Destruction raw 200 mastered (effective 140, potency 1.4), INT 100 x3,
loot spell power 50 + Firmament 30, loot cut 50% + Firmament cut 25%, cast speed +45% (Speed 100 -> rate 1.70,
0.412 s per cast), mp 375, mpRegen 1%/round.

| Profile | Rotation | 5 s | 15 s | 60 s | 300 s | casts / sp spent / refunded in 300 s |
|---|---|---|---|---|---|---|
| L1 | best: Shock (44 sp) | 21 | 21 | 21 | 21 | 3 / 132 / 0 |
| L10 | custom nuke (148 sp) | 175 | 175 | 175 | 175 | 1 / 148 |
| L10 | custom efficient | 92 | 243 | 243 | 243 | 21 / 147 |
| L20 | STD Fireball (15 sp) | 358 | 494 | 494 | 494 | 11 / 165 |
| L20 | custom efficient | 269 | 810 | 1152 | 1152 | 34 / 170 |
| L30 | STD Gods' Fire (28 sp) | 1255 | 1255 | 1255 | 1255 | 7 / 196 |
| L30 | STD Fireball (7 sp) | 600 | 1671 | 1871 | 1871 | 28 / 196 |
| L30 | custom efficient | 1045 | 2909 | 3857 | 3857 | 33 / 198 |
| L30 | custom DoT once + efficient spam | 4262 | 8413 | 23 377 | 53 469 | 16 / 196 |
| Kit | STD Fireball (2 sp) | 2195 | 6279 | 24 696 | 50 658 | 300 / 600 |
| Kit | custom nuke (fits pool) | 34 382 | 34 382 | 34 382 | 51 725 | 12 / 564 |
| Kit | custom efficient | 6523 | 18 650 | 69 920 | 100 030 | 200 / 600 |
| Kit | custom DoT once + efficient | 14 465 | 34 842 | 119 615 | 225 614 | 191 / 599 |
| Kit + Soulbinder | Soul Lance spam | 1523 | 4353 | 17 105 | **85 104** | 727 / 16 721 / **16 525** |
| Online no gear + Soulbinder | Soul Lance spam | 389 | 389 | 389 | 389 | 6 / 361 / 97 (not self-sustaining) |

Reading: below skill 100 and without gear a mage is pool-bound (one or two pools per fight, no regen). From skill
100 the custom per-level spells make one pool worth 2-4 enemy health bars at L30 (enemy max HP: monsters 54-154,
class enemies 206 at L30; boss reference 2000). Online kit removes the pool limit entirely (Fireball at 2 sp: 300
casts in 300 s). Missile travel time is ignored (25 m/s).

Infinite-sustain loops found: Soul Lance + cost cuts (verified, sim), Panoply per-hit refund (code + arithmetic),
kill-restore chains in AoE (arithmetic), see MAG-08/09/12. Not loops: Spell Absorption self-feeding (`tryAbsorption`
caps self-cast drink at `min(cost, paid)` and refunds 50%, net loss; but a free cast has `paid` 0, see MAG-20), enchant Cast When Used (10 condition per use,
`enchantments.js:207-218`), Disciplines (Vitae + 20-120 s cooldowns; Blood Fire 92.5 dmg at L30 every 20 s).

---

## 5. Findings

### MAG-01 Per-level magnitude makes spell damage scale with character level at a skill-only price (Critical)
- Systems: Spell Maker, all damage/heal/shield effects, enemy HP budget. Files: `src/magic/spellcast.js:rollMagnitude:115`,
  `src/magic/spellcost.js:component:113`, `src/magic/spellMaker.js:SPINNER_RANGES:91`.
- Root cause: damage = `base + plus*floor(level/per)` with plus up to 100 per level; price of the plus part is
  `28*trunc(plus/per)` gold, independent of level, and divided by `(110-skill)` (or `skill` online). Classic DF
  inheritance; Bunnyfall adds level cap 45 and online potency past 100, with no ceiling on spell damage.
- Expected vs actual: expected a skilled mage to out-damage a fighter by a bounded factor; actual one 177-sp cast
  (skill 100, L30) deals 3100 expected / 1746 after saves, 15-30x a monster's health; 3x stacked 9300 at 382 sp online.
- Repro: `node tools/combatAudit/magicSpellmaker.mjs`, rows "max Damage Health" and "DH biggest cast".
- Fix: cap `magnitudeLevelHigh` (and duration/chance mods) in the maker for player spells (e.g. <= 5 per level),
  or price the per-level part at the caster's level (`B * plus * floor(L/per)` instead of `B * trunc(plus/per)`), or a
  per-cast damage ceiling tied to `BLOW_MOST`. Regression risk: high (changes every made spell's price and saved
  spells), DFU parity loss. Verified: script (production `calculateCastCost` + `applySpell`).

### MAG-02 Truncation prices up to (per-1) per-level points and half a base point at 0 (High)
- File: `spellcost.js:component:113-114` (`trunc(increase / max(1, per))`) and `:140-141` (`trunc((lo+hi)/2)`).
- Actual: plus 19-20 per 20 levels costs 0 gold (`trunc(19/20)=0`); 99-100 per 10 lv priced as 9; best dmg/sp at range
  L30 s100 = 35 (210 dmg for 6 sp) vs best standard 17.3 (Fireball) and 11.6 (Gods' Fire); online s140 L45 touch 107/sp.
- Fix: price `plus/per` as a real number (ceil), price base on `(lo+hi)/2` unrounded. Risk: low-medium (cost
  display and saved spells reprice). Verified: script.

### MAG-03 Per-effect sp truncation + duplicate effects + floor 5 + post-floor mods to 1 (Medium)
- Files: `spellcost.js:effectCost:145` (trunc per effect), `:169` floor, `:172` mods `Math.max(1, round(n))`.
- Three Damage Health effects each priced 0 sp at skill 100 (gold < 40) or online 140 (gold < 56) make a 5-sp spell
  of 3 rolls: 121.5 dmg at L40 (s100), 207 at L45 (online). With the kit's cost cuts the 5 becomes 2 (Fireball shows
  2 sp in the sim). DFU does the same per-effect truncation (`FormulaHelper.cs:CalculateTotalEffectCosts:2341-2349`),
  so a fix is a deliberate parity break: sum gold before the skill term, or floor each effect at 1 sp. Verified: script.

Parity note for MAG-01..05: the formulas are faithful DFU ports (`FormulaHelper.cs:2324-2440`); the severity comes
from Bunnyfall's context (level cap 45, potency past 100, online cost cuts, bosses/champions as local enemies), not
from a porting error.

### MAG-04 Continuous Damage is priced like one hit but deals one hit every 5 s for minutes (Critical)
- Files: `effects.js:applySpell:480-489` (first round lands at assignment via `pushActive`), `runEffectRound:322`,
  `spellcost.js '1,0'` row (duration B=8, magnitude same as Damage Health).
- Actual: one 106-sp cast (L30, skill 100; 1-2 + 99-100/lv per round, 1+1/lv rounds) = 1683 at once and **21 634
  measured in 60 s** vs WIL 50, 31 rounds; durationMod 60 per level costs +12 sp for 1801 rounds. Standard Wildfire
  already deals 8918 total at L30 for 16 sp. Round hurts skip `blowTaken` (`hostMagic.js:577`). One incumbent per
  target limits stacking (MAG-13).
- Fix: price duration multiplicatively with per-round magnitude (cost ~ magnitude x rounds), cap rounds for damage
  effects, or cap per-round damage. Risk: medium (poison spells `!Arsenic` etc. use the same law). Verified: script.

### MAG-05 Crafted Disintegrate kills any local non-Sifrit enemy for 24 sp (High)
- Files: `effects.js:applySpell:490-500` (hurt `left` with `{ whole: true }`), `hostMagic.js:577` (whole skips
  `blowTaken`), `bossTraits.js:bossStrike:103 / bossTake:119` (whole bypasses traits and wards),
  `exteriorFoes.js:damageFoe:551-553` (only Sifrit immune), `spellEffects.js:24` (craftable).
- Actual: chance 1 + 99 per 20 levels = 100% from L20 for `80 + 140*trunc(99/20)=640` gold -> **24 sp** at skill 100
  (16 online, 144 at skill 50); production kill rate vs WIL 50: **64.7% per cast** (saves only on roll < S-20).
  Champions and local bosses with traits die outright; relay bosses get only `STAND_IN_WHOLE`-capped claims (NET).
- Fix: make Disintegrate not craftable (as Morph Self/Resurrect, `spellEffects.js:56-57`) or make it destroy
  equipment as DFU's name suggests / cap to a % of max health and exclude bosses/champions. Risk: low. Verified: script.
- Reclassified 2026-11-30 (cross-validation): critical -> high, because outdoor staff bosses are not killed:
  `exteriorFoes.js:556-560` applies the spell share (x0.1) and `staffBossHit` before the whole-kill test at `:614`, so
  a Disintegrate takes 1% of a staff boss (1660 -> 166 -> 17, `tools/combatAudit/xvMagicBosses.mjs` s4); Sifrit is
  immune in both doors and relay bosses are capped. Elites (wild 40x HP), champions, trait raid leaders and Hunter's
  Mark targets still die at 64.7% a cast. See `work/XV-magic-bosses.md` row A4.

### MAG-06 Crafted Paralyze: 16 sp, 64.7% land, 100 s hold, renews unconditionally (High)
- Files: `effects.js:632-650` (recast renews before chance and save), `isEntityImmuneToParalysis:150` (only Free
  Action, `staffBoss`, career/race flags). Repro: `node tools/combatAudit/magicParalyze.mjs`.
- Actual: L20+, skill 100: 16 sp, lands 64.7%, 20 rounds = 100 s; L45: 195 s. Once landed, every recast renews with
  no roll. Fix: cap paralysis rounds on enemies (e.g. 2 rounds), diminishing returns, boss/champion immunity. Verified: script.

### MAG-07 Self heals/regeneration/shields priced like damage, scale with level (High, cross-ref STA)
- Files: `spellcost.js '10,8'` (20/28), `'18,255'` (magnitude A=8, B=8), `'35,255'`; `effects.js:463-470, 620-631, 665-681`.
- Actual (L30 s100): Regenerate 2987 HP per round for 31 rounds for 23 sp (16 online); Heal 300 HP for 6 sp; Shield
  pool 2987 for 151 sp. Any caster with Restoration 100 is unkillable by non-burst damage. Fix: as MAG-01, plus cap
  Regenerate per round (e.g. % of max health). Verified: script (price, magnitude formula).

### MAG-08 Soulbinder Soul Lance + cost cuts = infinite magicka (High)
- Files: `arcanePowers.js:pathLanded:213-214` (`manaMine(landed * 1/4)`), cost mod chain `spellcost.js:170-174`.
- Actual (kit, sim): 727 casts in 300 s, spent 16 721, refunded 16 525 (+225 regen): self-sustaining, 85 104 damage.
  Without cost cuts (online no gear): refund 97 of 361 spent, not sustaining. Refund reads `took` (clamped to the
  target's remaining health), so it is unbounded against high-health targets (bosses). Fix: refund a share of
  `cast.cost` (as Unravel) capped below 1, or cap refund per cast at 50% of paid. Verified: sim through production `pathLanded`.

### MAG-09 Panoply "Discipline" refunds the last spell's cost on every weapon hit, forever (High)
- File: `src/items/sigilSetPowers.js:setCast:226-231`, `returned:232-235`, called from `setStrike:189` on every
  whole blow (melee and ranged); `_s.lastCost` is never consumed.
- Actual: cast one pool-sized spell (e.g. 375 sp), then each hit returns 15% = 56 sp; at 1 hit/s a spell-blade
  regains more magicka than any spell costs. Expected (tooltip "Each weapon hit restores X% of your last spell's
  cost") probably meant once per cast. Fix: clear `lastCost` after the first refund or cap refunds per cast.
  Risk: low. Verified: code read + arithmetic (owned with EQP).

### MAG-10 No composite ceiling on spell power (Medium)
- File: `spellPower.js:spellPowerMult:31-40`; contributors loot <=50 (`lootPowers.js:368-371`), Firmament <=30,
  arcane passives (Sanguine <=25, Unseen Strike 25, Dawn's Ward 20, Conflux 15, Spellsteel 15) not routed through
  `powerCeiling.js blowRoom`, unlike weapon blows.
- Actual: max `1.4 x (1 + (50+30+25)/100) = 2.87x` on every damage and DoT round. Shadowcaster keeps Unseen Strike up
  with its own Shadow Bolt rider (`arcanePowers.js:186-187`). Fix: route the summed % through a spell ceiling.
  Verified: code read.

### MAG-11 Cost mods multiply and run after the floor (Medium)
- Files: `spellcost.js:170-174`; loot `SPELL_CUT_MOST 50` (`lootPowers.js:352-363`), Firmament `CAST_COST_CAP 25`,
  Mora +5..15%, Wardwright 20%; Mora +2..6 school skill and Firmament +15 school skill also lower the skill term.
- Actual: `0.5 x 0.75 x 0.85 x 0.8 = 0.255x`, min 1: every standard spell at skill 100 costs 1-2 sp (sim: Fireball
  2 sp, Gods' Fire 8 sp). Fix: sum cost cuts into one capped % (e.g. <= 50) before applying. Verified: sim.

### MAG-12 Kill-restore stacking reaches 51% max magicka per kill (Medium)
- Files: `lootPowers.js:lootKill:325-338`, `firmamentPowers.js:firmamentKill:121-127`, `arcanePowers.js:pathKill:147-157`.
- Wellspring 10 + Soul Siphon 15 + Firmament 6 + Soul Well 20 (trapped) = 51% per kill; one AoE Fireball (2-7 sp)
  that kills 3 trash mobs restores 1.5 pools. Fix: one shared per-kill cap (e.g. 15%). Verified: code read.

### MAG-13 Continuous Damage incumbent is shared by every caster and keeps its first magnitude (Low)
- File: `effects.js:applySpell:483-484` (`findInc((a) => a.kind === 'continuousDamage')`, `renewActing` only renews
  rounds). A weak DoT blocks a stronger one; a strong DoT can be kept alive by a 5-sp DoT; kill credit stays with the
  first caster. Fix: replace when the new per-round magnitude is larger, or key incumbents by caster. Verified: code read.

### MAG-14 Transfer Health skips all caster scaling (Low)
- File: `effects.js:544-556`: `magnitude(e)` only, no `casterDamageScaled` (no enemy `damageScale`/`foeDamageMult`/
  mentor taken, no player spell power/potency); caster heals the full `n` even past the target's remaining health.
  Affects Vampiric Touch and Discipline Blood Siphon. Fix: route through `casterDamageScaled`, heal `took`. Verified: code read.

### MAG-15 Online, "Inability To Regen Spell Points" is a free -14 class disadvantage (Medium)
- Files: `src/player/rest.js:restIgnoresNoRegen:34` (`= isOnlinePage()`), `:36-37`, `lootPowers.js:394`;
  price `specialAdvantages.js:106` (`inabilityToRegen: -14`).
- Online the disadvantage does nothing but still pays 14 points at class creation (pairs with Spell Absorption
  general +14 for an Atronach-like build at no net cost). Fix: hide/reprice it online or keep its effect.
  Verified: code read.

### MAG-16 Spell pierce stacks to 55 points (Medium)
- Files: `spellPower.js:spellPierce:49`, `spellcast.js:savingChance:95`; loot "Magnus's Gaze" 15, Firmament 10,
  Sunder 10, Psychic Lance 20. Saving clamps to 5 => damage share 0.995 vs 0.555 (x1.79). Fix: cap total pierce
  (e.g. 20). Verified: arithmetic with production `savingChance` logic.

### MAG-17 Offline, skill past 110 makes effect prices negative (Low, offline only)
- File: `spellcost.js:skillScaledCost:16`. Item Fortify skill or Mora +6 on skill 100 -> `(110-skill) < 0`; mixed
  bundles price down to the floor 5. Known trap on card `spell-cost-skill-scaling-and-callers`. Fix: clamp
  `(110 - skill)` at a minimum (e.g. 5) offline. Verified: code read.

### MAG-18 Disintegrate and DoT rounds skip `blowTaken`; rider splashes skip it too (Info)
- Files: `hostMagic.js:577`, `arcanePowers.js:hurt:72` -> `playerDoor.hurtFoe` (`hostMagic.js:236`). Intended for
  whole kills; for DoT rounds it means stagger/aimed/revenant multipliers never apply (neither bonus nor malus).
  No action unless parity with instant hits is wanted. Verified: code read.

### MAG-19 Discipline cooldowns are memory-only (Low)
- File: `src/systems/vampire/disciplines.js:96,108,137` (`_ready` Map, not saved): a reload resets every cooldown
  (Vitae still paid). Fix: store ready times with the vampirism state. Verified: code read.

### MAG-20 A free (Cast When Used) area spell that lands on its caster refills magicka through absorption (Medium)
- Systems: Spell Absorption (career flag, active effect, absorbing enchantment), Cast When Used items, free readies.
  Files: `src/magic/absorption.js:tryAbsorption:43`, `src/magic/effects.js:applySpell:430,861-866`,
  `src/magic/hostMagic.js:readySpell:906-924`, `castInput:886`, `releaseFrame:805,857`, `explodeAt:695-698`,
  `src/magic/hostEnchant.js:86`, `src/magic/enchantments.js:CastWhenUsed:207-218`.
- Root cause: the self-cast guard reads what the cast spent. A Cast When Used spell is readied `free`, so `cast.cost`
  is 0 and `lastCastCost` is set to 0 at release; when its area-at-range missile explodes within 4 m of the caster,
  `tryAbsorption` gets `paid: 0`, and `paid > 0 ? min(cost, paid) : cost` drinks the full price at the caster's own
  Destruction; the bundle cap at `effects.js:863` needs `selfCastCost > 0` and is skipped. Half is refunded.
- Expected: a free spell refunds nothing (as `hostMagic.js:651` already does for Identify: "a free cast gets none").
  Actual: each use of the item adds `floor(price / 2)` magicka and the absorbed effect deals no damage.
- Numbers (production `applySpell`, career Always, L30): Fireball +35 / +23 / +13 / +3 sp per use at Destruction
  25 / 50 / 75 / 100; Ice Storm up to +101 (Destruction 25) and +11 (100). Paid casts of the same spell still lose
  (spend 70, regain 35). Bounded by magicka room (`absorption.js:44`) and 10 condition per use
  (`enchantments.js:38 DURABILITY_LOSS_ON_USE`), so a renewable battery fed by repairs, strongest for low-Destruction
  absorbers. Section 4's "not loops" line holds for absorption and Cast When Used alone, not combined.
- Reproduction: `node tools/combatAudit/xvMagicBosses.mjs` section 3. In game: an absorbing character uses a
  Cast When Used Fireball item at a wall at their feet with magicka below max.
- Fix: treat a self-hit from a free cast as paid 0 (`drink = paid > 0 ? min(cost, paid) : 0` when
  `caster.entity === target`), or carry an explicit free flag on `newCast`. Regression risk: low (absorbing an enemy's
  spell keeps `paid` unset and is unchanged).
- Verified: script (absorption arithmetic and bundle refund) + code read (the free-ready path); not run in the browser.
- Source: cross-validation of external spec B (bug 5) and spec A (s3.3.2), 2026-11-30.

### MAG-21 ExtraSpellPts "near Undead/Daedra/Humanoids/Animals" counts the player's own allies (Low)
- Systems: classic enchantment ExtraSpellPts params 7-10 (and BadReactionsFrom, same helper); summons, necromancy
  minions, companions. Files: `src/magic/enchantments.js:ExtraSpellPts:242-251`, `anyNearbyOfAffinity:421-425`,
  `src/magic/hostEnchant.js:nearbyFoes:105-115`.
- Root cause: `nearbyFoes` lists every live foe record within range, `team: 'PlayerAlly'` included, and
  `anyNearbyOfAffinity` tests only the affinity. The artifact hooks filter allies themselves (`artifactEffects.js:135,167`).
- Expected: the bonus when enemies of that kind are near. Actual: +75 max magicka (`EXTRA_SPELL_PTS_MAX_INCREASE`, `:42`)
  as long as a matching ally stands within 18 m, i.e. always on for a necromancer with an undead minion. The flip side:
  an allied Daedra or companion triggers BadReactionsFrom (`:396`).
- DFU parity: `ExtraSpellPts.cs` uses `PlayerGPS.GetNearbyObjects` with no team filter; Bunnyfall's permanent allies
  make it matter. Reproduction: code read. Fix: skip `team === 'PlayerAlly'` and spared foes in `anyNearbyOfAffinity`.
  Regression risk: low. Verified: code read (production and DFU sources).
- Source: cross-validation of external spec B (bug 12), 2026-11-30.

## 6. Hook points for other areas (not audited here)

- NET: relay stand-in claims and `standInBlowCap` (`gateBoss.js:39`) bound MAG-01/04/05 on relay bosses only.
- ENM: monster HP is fixed per type (54-154 at any level, sampled with `makeEnemyEntity`), class enemies 206 at L30;
  which enemies carry Spell Reflection/Absorption/paralysis immunity decides MAG-05/06 exposure.
- STA: MAG-07 (self heal/regenerate/shield) and the enemy-side Spell Absorption career flag.
- EQP: MAG-09 (Panoply), loot `potency/surge/focus/conduit/wellspring/siphon` caps, Cast When Used/Strikes durability.
- Necromancy summons (`src/systems/necromancy/necroLaw.js`): minion health grows 1:1 with spell magnitude for greater
  minions (`greaterHealth = my/3 + m + ...`), magnitude priced with 500-gold offsets; not measured.
