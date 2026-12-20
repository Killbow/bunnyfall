# 08 - Defence and survivability

Audited tree: `main` @ 66b316864. Evidence: `work/STA-stats-defense.md` section 4 and findings STA-01..04, STA-08,
STA-10, STA-13; `work/MEL-core-melee.md` section 1b, 4.8; `work/EQP-equipment.md` 1c; `work/MAG-magic.md` 2.3, 3.
Data: `sta_ehp_physical.csv` (n = 2000 seeded blows a cell, real enemies through `pcaaoAttackDamage`),
`sta_ehp_magic.csv` (production `savingChance` and the exact expectation over `savingThrow`), `melee_enemy_to_player.csv`.

## 1. How damage reaches the player (order)

1. PCAAO hit roll (`C[3,97]`): the player's armour term is a flat `100 - enchant - armourPoints`, so a class foe lands
   91-97% and a monster 48% (its 50% reflex gate) whatever the build.
2. Crit, natural resist (END/STR/WIL), PCAAO shield block, armour % reduction by the struck piece's material row,
   armour pierce.
3. Tail: `damageScale`, blight x1.25 / corruption x1.15, `blowTaken` (shield-block share 5-18%, tactics tells), racial
   guard 15% (each min 1).
4. Party `partyFoeHits` x(1 + 0.1(n-1)), telegraph x1.25-1.75.
5. `hurtPlayer`: evasions -> guard ceiling (loot 55, sets 50, firmament 15, martial 30, arcane 20: product >= 10.71%) ->
   Unyielding cap 25% max HP, Bulwark -5/-6 -> shield pool -> one-shot guard -> death saves -> health -> Stendarr.

## 2. Effective health by build (measured)

| Tier | Build | HP | Monster hit | Mean taken / monster swing | Class-foe hit | Mean / class swing | EHP vs naked (class) |
|---|---|---|---|---|---|---|---|
| L5 | light | 65 | 0.42 | 2.25 | 0.97 | 7.25 | 76 |
| L5 | heavy | 105 | 0.43 | 1.75 | 0.97 | 6.08 | 146 |
| L5 | mage | 49 | 0.44 | 2.78 | 0.97 | 8.34 | 50 |
| L20 | light | 196 | 0.48 | 11.52 | 0.96 | 8.12 | 244 |
| L20 | heavy | 348 | 0.48 | 4.93 | 0.94 | 3.49 | 1,006 |
| L20 | mage | 127 | 0.48 | 13.11 | 0.96 | 9.32 | 138 |
| L20 | hybrid (chain) | 348 | 0.48 | 7.12 | 0.95 | 5.19 | 677 |
| L40 | light | 404 | 0.48 | 15.89 | 0.97 | 8.70 | 548 |
| L40 | heavy | 706 | 0.48 | 5.68 | 0.91 | 1.95 | 4,271 |
| L40 | mage | 269 | 0.48 | 23.40 | 0.97 | 10.12 | 314 |
| L40 | hybrid | 706 | 0.48 | 9.49 | 0.92 | 3.62 | 2,299 |

- **Heavy armour is the whole defence system**: at L45 a plated warrior keeps 18% of an iron sword's damage before any
  registry, a leather thief 72%, an unarmoured mage 85% (`character_scaling.csv`, PCAAO keep column). There is no light-armour or dodge path (STA-02): Dodging 100 and AGI 100 change nothing.
- Physical EHP spread at L40: heavy 4,271 vs mage 314 = **13.6x**. Mage survival comes only from magic (shields,
  Regenerate, MAG-07), which is so strong that the gap reverses once spellmaking is used.

## 3. Ceilings and floors

| Layer | Scaling | Bound |
|---|---|---|
| PCAAO armour rows | multiplicative per piece, by material row and condition | Daedric edged keeps 34%; rows past 10 fall off the table (MEL-01: 0% reduction) |
| Natural resist | linear in END/STR/WIL | unclamped (MEL-06): stats 150 -> negative damage through Daedric (latent) |
| Guard registries | multiplicative inside one ceiling | each registry alone; product >= 10.71% |
| Outside the ceiling | shield-block share, racial guard, evasions, Bulwark, Unyielding, shield pools, one-shot guard, death saves | **no bound**: 0.8% kept at L40 heavy (STA-03) |
| Saves vs magic | additive points, then immune at >= 100 | fold resist before the test makes 50 points = immunity (STA-01) |
| Elemental Resistance chance | sum of held items | can reach 100% (STA-13, classic parity) |

Diminishing returns exist only inside the guard ceiling (each registry capped). Everything else multiplies freely,
so the end-game heavy build approaches total immunity in steps that each look small.

## 4. Immortality and infinite sustain (found)

1. **Elemental / magic immunity** from 50 points of fold resist: rolled 45 + Firmament 20 = immune to fire, frost,
   shock, poison and magic; one Ruhn's Gate-Shield = magic immune; Breton + Firmament 20 = magic immune; Nord +
   Firmament 20 = frost immune (STA-01, EQP-03).
2. **One-shot guard with no cooldown**: every lethal enemy blow from full health leaves 1 HP (50/50 in the probe);
   any burst heal back to full restarts it (STA-04).
3. **Heavy plate + guards + evasions**: 0.8% of naked damage, ~1 HP per class-foe swing, EHP ~88,500 from 706 HP;
   Firmament hpRegen alone (7.1 HP per 5 s round) out-heals anything dealing under ~1.4 DPS after mitigation (STA-03).
4. **Crafted self Regenerate**: 2,987 HP every 5 s for 23 sp at L30 (MAG-07). The strongest L40 monster does 20.5 DPS.
5. **Ability shields** (offline): one pool refilled each cast, up to 6.9% max HP per second (ABL-05).
6. **Vampiric Effect** from the Item Maker heals 100% of every blow dealt (EQP-02).
7. Buffs survive death (STA-08); death-save cooldowns reset on reload (STA-07).

Not found: negative damage from guards, resist turning into heals, absorption without magicka room.

## 5. Incoming damage from enemies

Enemies hit the player hard only at level 1-10 and in multiplier zones (ENM 2-3): median kill cost 43% of player HP per
1v1 kill at level 1, 3.4% at level 30. The four Speed-100+ casters (Ancient Lich, Daedra Lord, Lich, Ancient Vampire)
stay dangerous past L20 only because enemy swing rate grows with the player's level (ENM-01). Wild-zone elites reach
x40 HP and x24 damage (Daedra Lord: 6,856 HP, kills a 410-HP L40 player in 1.4 s; ENM-05): the only content where
defence matters at the end game, and there it is binary.

## 6. Recommendations (detail in 13)

1. One damage-taken pipeline with one composite floor (e.g. at least 15-20% of the post-armour blow is always taken),
   counting armour rows, shield block, racial guard, registries and evasions (STA-03).
2. Give light builds a defence: a real Dodging/AGI term in PCAAO or a glance mechanic (STA-02).
3. Resist folds after the immunity test, capped per element across all sources (STA-01, EQP-03).
4. One-shot guard: once per fight or per 60 s (STA-04). Clear combat buffs on death (STA-08).
5. Price healing magic by total output (MAG-07) and cap leech everywhere (EQP-02).
6. Clamp natural resist and fix the armour row lookup (MEL-06, MEL-01).
