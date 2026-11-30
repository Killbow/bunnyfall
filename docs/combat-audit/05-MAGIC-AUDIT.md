# 05 - Magic audit

Audited tree: `main` @ 66b316864. Evidence: `work/MAG-magic.md` (pipeline, catalogue, spellmaking, sustain, 19 findings).
Data: `spells.csv` (133 spells: costs offline/online at skill 25/50/75/100/140, damage at L1/10/20/30/45),
`spell_effects.csv` (163 effect rows with price coefficients), `spellmaker_best.csv` (best legal custom spells),
`mage_sustain.csv`. Every number comes from `calculateCastCost`, `applySpell`, `tickActiveEffects`, `castRate`,
`pathLanded` (1000 seeds).

## 1. Why magic has been the strongest option

One sentence: **damage scales with character level while price scales with skill only, and spellmaking lets the player
put all of a spell's damage into the per-level slot, which is priced as if the caster were level 1.**

- Magnitude = `U[base] + U[perLevel] x floor(level / per)` (`spellcast.js:115`). Skill does not enter damage below 100.
- Price per component = `trunc(A x base + B x trunc(plus/per))` (`spellcost.js:113`): the per-level part is priced once,
  regardless of the level it will be multiplied by. Damage Health: base A=20, per-level B=28. At L30 a gold spent on the
  per-level slot buys **21x** the damage of a gold on the base slot (MAG-01).
- Price x `(110 - skill)/400`: skill 100 pays 1/6 of skill 50; every cheap spell sits on the 5-sp floor at skill 100.
  Online past 100, `gold x 1000 / (skill x 400)` plus cost mods that multiply after the floor (MAG-11) take it to 1-2 sp.
- Truncation makes part of a spell free: `trunc(plus/per)` prices a per-level value of `per - 1` points as 0 extra
  (MAG-02); per-effect truncation lets three 0-sp effects ride on the 5-sp floor (MAG-03).
- There is no to-hit roll for spells; the only defence is the saving throw (mean share landed 0.555 vs WIL 50), which
  55 points of pierce remove entirely (MAG-16).

## 2. The numbers

Standard spells, L30, skill 100 offline: Gods' Fire 325.5 for 28 sp (11.6/sp), Fireball 121 per target for 7 sp, Shock
85.5 for 6 sp. Damage of the same spell: L10 -> L30 roughly x3.

Best legal custom spells (`spellmaker_best.csv`, measured through `applySpell` vs WIL 50):

| Case | Level | Skill | sp | Expected | Measured |
|---|---|---|---|---|---|
| Best damage per sp at range (1-2 + 69-70 per 10 levels) | 30 | 100 | 6 | 210 | 118 |
| Same, online | 30 | 140 | 7 | 359 | 202 |
| Touch, online | 45 | 140 | 5 | 537 | 303 |
| Max Damage Health (100 + 100/level) at range | 30 | 100 | 180 | 3,100 | 1,746 |
| Continuous Damage, one cast, 60 s | 30 | 100 | 106 | 38,825 | **21,634** |
| Disintegrate (chance 1 + 99 per 20 levels) | 20+ | 100 | 24 | kill | **64.7% kills** of any non-Sifrit foe |
| Paralyze (1 + 19 per 20 levels rounds) | 20+ | 100 | 16 | 100 s hold | 64.7% land, renews unconditionally |
| Self Regenerate (99.5 per level per round) | 30 | 100 | 23 | 2,987 HP every 5 s x 31 rounds | |
| Self Heal (1-2 + 99.5 per 10 levels) | 30 | 100 | 6 | 300 HP (50 HP/sp) | |
| Self Shield (99.5/level pool) | 30 | 100 | 151 | 2,987 pool x 31 rounds | |

A level-30 enemy has 54-206 HP; the reference boss 2,000. One 106-sp Continuous Damage cast is worth 100-400 enemy health
bars. Disintegrate for 24 sp is a two-in-three instant kill on everything except Sifrit (MAG-05).

## 3. Sustained damage (5 / 15 / 60 / 300 s)

| Profile | Rotation | 5 s | 15 s | 60 s | 300 s |
|---|---|---|---|---|---|
| L1 mage | best standard (Shock, 44 sp) | 21 | 21 | 21 | 21 |
| L10 mage | custom efficient | 92 | 243 | 243 | 243 |
| L20 mage | Fireball (15 sp) | 358 | 494 | 494 | 494 |
| L30 mage | Fireball (7 sp) | 600 | 1,671 | 1,871 | 1,871 |
| L30 mage | custom DoT once + efficient spam | 4,262 | 8,413 | 23,377 | 53,469 |
| L30 online kit | Fireball (2 sp) | 2,195 | 6,279 | 24,696 | 50,658 |
| L30 online kit | custom DoT + efficient | 14,465 | 34,842 | 119,615 | 225,614 |
| L30 online kit + Soulbinder | Soul Lance spam | 1,523 | 4,353 | 17,105 | 85,104 (spent 16,721, refunded 16,525) |

Totals, unkillable WIL-50 target. Kit = Destruction raw 200 (effective 140, potency x1.4), INT 100 x3, loot spell power
50 + Firmament 30, loot cost cut 50% + Firmament 25%, cast speed +45% (rate 1.70, 0.41 s per cast), +75 mp, 1% mp a round.

- **Below skill 100 without gear a mage is pool-bound**: one or two pools per fight, no regeneration in combat (classic).
  New and early mages are the weakest build in the game (0.1-3.8 DPS at L1-L5, `benchmarks.csv`).
- **From skill 100, custom per-level spells make one pool worth 2-4 enemy health bars at L30; the online kit removes the
  pool entirely** (300 Fireball casts in 300 s).
- Cast cadence is the only real limit online: 0.35-0.9 s per cast.

## 4. Sustain loops

| Loop | Verdict | Finding |
|---|---|---|
| Soulbinder Soul Lance (25% of damage back as magicka) + cost cuts | **infinite**: spends 16,721, gets 16,525 back in 300 s | MAG-08 |
| Panoply "Discipline": every weapon hit refunds 5-15% of the last spell's cost, forever | infinite for a battlemage | MAG-09 |
| Kill restores (wellspring 10, Soul Siphon 15, Firmament 6, Necromancer 5 / Soulbinder 10-20) | 51% of max magicka per kill; chains in AoE | MAG-12 |
| Spell Absorption self-feeding | not a loop: caps self-cast drink at the paid cost and refunds 50% | - |
| Enchanted Cast When Used | not a loop: 10 condition per use | - |
| Vampire Disciplines | bounded: Vitae + 20-120 s cooldowns (Blood Fire 92.5 at L30 every 20 s) | MAG-19 (cooldowns memory-only) |
| Continuous Damage | priced as one hit, ticks every 5 s for minutes; one incumbent per target shared by all casters keeps its first magnitude | MAG-04, MAG-13 |

## 5. Defensive magic

- Self heals, Regenerate and Shield are priced like damage and scale with level the same way (MAG-07): 2,987 HP per 5 s
  for 23 sp at L30 out-heals any enemy in the game (the strongest L40 monster does 20.5 DPS, ENM 2.3).
- Resistance: 50 points of fold resist = immunity (STA-01, EQP-03); spell pierce 55 removes saves entirely (MAG-16).
- Reflection, absorption, resistance wards take the best live chance (`bestLiveChance`), capped.
- Paralysis: 100 s hold at 64.7% for 16 sp, renewable (MAG-06): near-permanent crowd control on anything not immune.

## 6. Other magic defects

MAG-10 (no composite ceiling on spell power: up to 2.87x), MAG-11 (cost mods multiply and run after the 5-sp floor, to
1 sp), MAG-14 (Transfer Health skips caster scaling), MAG-15 (online, "Inability To Regen Spell Points" is a free -14
class disadvantage), MAG-17 (offline, skill past 110 makes effect prices negative), MAG-18 (Disintegrate and DoT rounds
skip `blowTaken`; rider splashes too).

## 7. Multiplayer

Spells on local foes are decided entirely by the casting client; relay bosses cap them through `standInBlowCap` /
the purse. Ally buffs travel as `cast` frames validated only to 0..255 per setting and level 30 (NET-05), so a party
mate can hand out buffs far beyond the spellmaker's ranges.

## 8. What a fix has to achieve (detail in 13)

1. Price per-level magnitude at the caster's level, or anchor spell damage on skill and remove the level term (MAG-01).
2. Price Continuous Damage, Regenerate and Shield by total output over their duration (MAG-04, MAG-07).
3. Cap Disintegrate and Paralyze by target level and boss flags; neither should be a spellmaker option at full strength
   (MAG-05, MAG-06).
4. Remove truncation exploits: round prices up, floor 5 after cost mods (MAG-02, MAG-03, MAG-11).
5. Put spell power under the same composite ceiling as weapons (MAG-10) and refunds under one per-second budget
   (MAG-08, MAG-09, MAG-12).
6. Then, and only then, compare a mage's sustained damage to weapons with `benchmarks.mjs`; the target is parity
   within ~1.3x over 60 s, with magic keeping range, AoE and utility as its edge.
