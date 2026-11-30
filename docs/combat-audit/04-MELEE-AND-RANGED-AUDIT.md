# 04 - Melee and ranged audit

Audited tree: `main` @ 66b316864. Evidence: `work/MEL-core-melee.md` (core pipeline, 21,720-cell grid, probes),
`work/ABL-abilities.md` (abilities, techniques, martial paths, mastery), `work/RNG-ranged.md` (ranged; read its
reconciliation note first). Data: `melee_core.csv`, `melee_enemy_to_player.csv`, `weapon_abilities.csv`,
`mastery_abilities.csv`, `ability_dps.csv`, `rotation_dps.csv`, `ranged.csv`, `weapons.csv`, `benchmarks.csv`.

## 1. What is live

| Layer | Online | Offline |
|---|---|---|
| PCAAO melee/ranged core, RRI weapon table and swing time, melee rework rows and families | yes | yes |
| 145 weapon/combination/racial/utility abilities (25/50/75/100 ladders, capstones) | **no** | `?abilities` only |
| Legacy weapon techniques (12, rolled on loot-rarity items, `WeaponTechnique` key) | yes | yes |
| 15 martial paths (weapon pairs: passives, signatures, riders) | yes | if Master Skills on |
| Weapon mastery past 100 | yes | no |

So the "recently introduced weapon ability system" does not reach players on the server (ABL-01). Its balance work
matters only if it ships; the live burst layer is techniques + martial paths + mastery + the sneak/backstab stack.

## 2. Weapon families (measured)

End build (Daedric, skill 100, STR 100), DPS vs an unarmoured monster and vs a Daedric-plated class foe (MEL 4.2):

| Weapon | vs monster | vs plate | keep | Notes |
|---|---|---|---|---|
| Claymore | 31.8 | 10.8 | 0.34 | 2H STR x2, rework x1.31, cleave x1.6 / 3 foes |
| Staff | 31.6 | 12.6 | 0.40 | blunt row, 2H, rework x1.31: top-2 in both columns |
| Warhammer | 31.3 | **18.8** | 0.60 | pierce 1/3 |
| Flail | 30.2 | 18.1 | 0.60 | pierce 1/3, x2 whip at 1/7 |
| Dai-katana | 29.4 | 10.0 | 0.34 | draw cut x1.5 at full HP (opening blow) |
| Mace | 26.4 | **18.7** | 0.71 | pierce 1/2 |
| Longsword | 22.7 | 7.6 | 0.34 | steady floor |
| Katana / Battle Axe | 21.8 / 21.3 | 7.4 / 7.3 | 0.34 | bottom of the list |
| Hand-to-hand (no weapon) | 27.6 | - | - | beats 12/18 daedric weapons; 42.3 at skill 140 (MEL-16) |

- Spread best/worst 1.49x vs monsters, 2.62x vs plate. Blunt with pierce keeps 60-71% against plate; everything else
  ~34%. Two-handers dominate one-handers because PCAAO doubles their STR term.
- Material iron -> daedric = +65% per hit (flat +7 on a small roll); to-hit +2/tier is lost under the clamp (MEL 4.4).
- Short blades are the weakest sustained weapons and the strongest openers (x1.5 unaware row, backstab, sneak).

## 3. Ranged (measured, corrected for the melee rework rows and RRI swing timing)

Corrected 2026-11-30 (cross-validation, `work/XV-tools-bench.md` R2): the Longsword reference had used the classic
0.536 s swing; the game installs RRI swing timing at boot (`rriInstall.js:46`), which gives the player's Longsword
0.828 s. Bows are therefore level with melee, not at 0.71x.

Archery 100, L30, AV0 monster (`data/ranged-summary.txt`):

| Weapon | Daedric DPS | Daedric per shot | cycle | Elven DPS / Elven Longsword (19.5 DPS, RRI) |
|---|---|---|---|---|
| Short Bow | 27.8 | 40.6 | 1.458 s | 22.1 -> 1.13x |
| Long Bow | 27.1 | 39.6 | 1.458 s | 21.8 -> 1.12x (Daedric vs Daedric Longsword 26.4: 1.03x) |
| Crossbow | 24.3 | 60.3 | 2.478 s | 20.3 -> 1.04x |
| Royal Ballista, direct | 14.1 | 49.4 | 3.499 s | 11.9 -> 0.61x; plus its own burst and one more hit per extra body |

Across all ranks and foes bows sit at 0.85-1.23x a Longsword; the crossbow is 0.80-1.24x a Long Bow (RNG-10 retracted).

What ranged pays for its safety: nothing in damage (1.03-1.12x melee), ammo (~2.3 arrows lost per 100 HP at Archery 100, 2 gold each,
not a constraint past A75), nothing else. No draw time by default (RNG-05), no movement penalty while drawn, no range
falloff to 270 m, and a running archer outpaces every chaser by 1.5-3.9 m/s. The ballista cannot kite (x0.6 foot
speed). Verdict: on open ground a bow matches melee damage at zero risk, which is the main reason ranged feels strong
despite lower numbers (RNG 4).

Defects: RNG-01 (ballista hits its direct target twice, through walls, no cap), RNG-02 (crossbow and ballista deal 0 in
refereed PvP), RNG-03 (Volley/Pierce techniques on a ballista multiply bursts: 17 blows from 6 bolts), RNG-04 (swing
modifier and draw time read at impact, so damage per shot swings 19.5 -> 28.6 with range; PvP always prices StrikeDown),
RNG-06 (autoaim makes weak points unreachable inside 45 m), RNG-07 (thrown torch fire uses each player's own setting,
unbounded online), RNG-08 (point-sampled contact misses 7% of passes at 30 fps, 58% at 10 fps).

## 4. The multiplicative stack on one blow

Order (MEL 1, ABL 3): roll -> roll mods (affix %, heirloom %) -> + STR, material -> **blow registries** (rework row and
family; sigil 12, sets 200, loot 240, firmament 50, mastery 80, martial 40, each capped alone) -> **backstab x3** ->
**crit x2.0-2.4** -> armour -> tail -> **ability/technique mult** -> **sneak x2** -> **edge ritual x1.25** -> **martial
riders** (second hit of `landed x share`, outside caps).

Only the registry percentages are under the power ceiling. Measured stacks:

| Stack | x a neutral swing | Status |
|---|---|---|
| Dagger, unaware + back-facing, crit 100, Backstabbing 100 | 8.96x | live (MEL-03) |
| Mace Blunt 200, Cutthroat Blackjack, unaware, behind, Backstabbing 200 | 11.95x | live (ABL-03) |
| Katana One Perfect Stroke, behind, unaware, Backstabbing 120, Assassin | 104x | offline abilities (ABL-02) |
| Every term at its top | ~1,290x | theoretical (MEL-04) |

The same condition ("the foe has not noticed you") is paid three to five times: PCAAO backstab (facing), the 2026-11
sneak double (detection), the short-blade rework x1.5, the loot/sets/martial/firmament "unaware" lines, and the
Cutthroat rider. This is the largest live burst problem in melee (MEL-03, ABL-03, RNG-09: same root).

## 5. Abilities (offline system) and techniques (live)

Abilities vs plain swings (`ability_dps.csv`, `rotation_dps.csv`, 1000 seeded fights a cell, median of 21 styles):

| Rank | 5 s | 60 s | capstone only, 60 s |
|---|---|---|---|
| 25 | 1.27x | 1.22x | - |
| 75 | 1.82x | 1.55x | - |
| 100 | 2.00x | 1.42x | 1.08x |
| 130 | 1.99x | 1.43x | 1.09x |

- Regular abilities beat swings meaningfully (+22-55% sustained); capstones are burst-only and lose to rank-25 abilities
  over any fight longer than one burst (ABL-08). Three abilities and two combinations are worse than swinging while in
  use (ABL-07, ABL-09). Combinations skip the /3 fatigue and +0.35 potency weapon ladders get (ABL-07).
- Loops: pressing a second ability cancels the first's recovery (ABL-04, up to 0.72 s per chain); shield abilities
  refill one pool each cast, 50-100 s shields on 6.5-11 s cooldowns = up to 6.9% max HP per second (ABL-05); six
  utilities have no cooldown (ABL-13); multi-beat abilities fire on-hit procs once per beat per target (ABL-19).
- Turning abilities on also adds a flat +20% to every player hit (`previewPhysicalActor`, ABL-15).
- Legacy techniques (live): mult `base x (1 + value/100)`, Volley 0.5-0.75 x 6 arrows, Piercing Shot 1.2-1.8 through
  5, Haymaker 1.8-2.7, Headsman's Chop 1.2-1.8 + missing health; cooldowns 9-16 s reset on every save restore (ABL-17).
  Offline with `?abilities`, techniques and abilities run side by side (ABL-16).

## 6. Martial paths and mastery (live)

| Path | Passive (inside the martial cap 40) | Signature rider (outside caps) |
|---|---|---|
| Blademaster | +3%/stack x5 | each enemy hit takes +50% again |
| Ranger | +20% vs beasts; mark +20% | only path that reaches the 40 cap |
| Cutthroat | +25% vs unaware | unaware foe "takes the blow twice" (on top of sneak x2: ABL-03) |
| Assassin | +30% first blow per enemy | Chameleon |
| Bloodletter | heal 5% per kill | below 25% health, takes the blow twice |
| Berserker | +20% dmg, +10% pace below 50% HP | 10% leech 8 s |
| Crusader | +20% vs undead/daedra | +50% again vs undead/daedra |
| Others (Vanguard, Juggernaut, Brawler, Skirmisher, Shadowdancer, Woodsman, Strider, Warblade) | defensive/utility or pace | |

The martial blow cap binds only one path (Ranger, ABL-20); riders sit outside every cap. Mastery past 100: Long
Blade/Archery +40% always, Axe +80% below half foe health, Blunt +80% at or above, Short Blade +40% pace, Hand-to-Hand
nothing (and still the strongest: MEL-16).

## 7. Other melee defects

MEL-01 (crafted armour above value 21 gets zero PCAAO reduction: Daedric h+3 takes 100 of 100), MEL-02 (two-handed
cleave fires once per struck foe and lands as a spell, skipping armour: 2.0-2.8x per foe in packs), MEL-07 (class foes
inherit monster career rules: Barbarians halve non-silver, Acrobats/Rangers take x1.7-1.9 silver), MEL-08 (unarmed
class foes deal 0), MEL-09 (melee "cone" is the whole view frustum; FOV 60-120 setting widens it), MEL-10 (hit numbers
and listeners read the pre-sneak number), MEL-11 (technique tempo divides after the 0.09 s floor), MEL-13/14 (skeletal
registry ignored, blunt vs Skeletal Warrior x0.4), MEL-17 (flail whip unseeded, saber flow global), MEL-18 (registry
order dependence, no error isolation).

## 8. Is melee, ranged and magic comparable?

| 60 s DPS (measured, corrected 2026-11-30) | L30 offline | L30 online (opt) |
|---|---|---|
| Claymore | 31.8 | 245.1 |
| Long Bow | 30.8 | 227.5 |
| Fireball | 31.6 (pool-limited: 6.3 over 300 s) | 408.1 |
| Custom efficient spell | 99.1 (19.8 over 300 s) | 1,202.0 |
| Custom DoT + efficient | **409.8** (183.4 over 300 s) | **2,025.6** |

Melee and ranged are level with each other (bows 0.85-1.23x a Longsword; ranged pays nothing for safety). Standard
spells are comparable to weapons offline in a burst and far below over a long fight, but online (spell potency x1.40,
online pricing) Fireball is 1.7x a Claymore. **Custom spells are 3-13x every weapon** (MAG-01, MAG-04): the
problem with magic is spellmaking, not the base spell list (see 05).
