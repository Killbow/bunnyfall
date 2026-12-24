# Dusk Dungeons and Duskglass

Owner's design (2026-12-22): a Dusk Amulet costs 50 Dusk Tokens at any Mages Guild and is burned with an animation in
any dungeon to turn it into a harder Dusk Dungeon with high-Mining Duskglass ore. Duskglass is a blue step past
Daedric and needs special drops from the Dusk Dungeons. Only the 50-token price came from the owner. The other
numbers below were proposed with the build and approved by the owner on 2026-12-22.

## Numbers

| What | Value | Where |
| --- | --- | --- |
| Amulet price | 50 Dusk Tokens (owner) | `DUSK_AMULET_PRICE` |
| Burns per account per UTC day (joins are free) | 4 | `DUSK_BURNS_DAY` |
| Party | up to 4, the burner's party when it burns | `DUSK_PARTY_MAX` |
| Run open for entry | 2 hours after the burn | `DUSK_RUN_LIFE_S` |
| Foes per marker | 2 | `DUSK_FOE_COPIES` |
| Plain foe health / damage | x3 / x2 | `DUSK_HEALTH_SCALE`, `DUSK_DAMAGE_SCALE` |
| Foe level | dungeon level + 3, at least 16 | `DUSK_LEVEL_ADD`, `DUSK_LEVEL_MIN` |
| Elite foes | 4 | `DUSK_ELITE_FOES` |
| Loot drop and quality | x1.4 each | `DUSK_LOOT_DROP_MULT`, `DUSK_LOOT_QUALITY_MULT` |
| Respawn | the Elite dungeon timer | `dungeonRespawnMs` |
| Duskglass veins per run | 3, each once per member, mining rank 90 | `DUSK_VEINS`, `DUSK_VEIN_TIER` |
| Dusk Cores | 1 per elite, 5% from any other foe, within 40 m | `DUSK_CORE_ELITE`, `DUSK_CORE_CHANCE` |
| Duskglass ingot | 2 Duskglass Ore + 1 Dusk Core | `SMELT_RECIPES` |
| Weapon step | +1 to the material modifier (to-hit and damage) | `DUSKGLASS_WEAPON_STEP` |
| Plate step | +2 armour per piece; shields +1 | `DUSKGLASS_PLATE_STEP`, `DUSKGLASS_SHIELD_STEP` |
| Condition / value | x1.25 / x1.5 of the Daedric piece | `DUSKGLASS_CONDITION`, `DUSKGLASS_VALUE` |
| Bench stats | 31 points, 2 over the tier budget of 29 | `materialStats.js` |

What a run is worth, by these numbers: 3 veins of 2 to 3 ore give about 7 or 8 ore, so 3 to 4 ingots, and the four
elites alone give 4 cores. A longsword takes 3 ingots, a cuirass 6, a full plate set about 25 (7 or 8 runs, about
375 Dusk Tokens). The piles and foes also roll at x1.4.

## Decisions taken without the owner

- Owner's rule (2026-12-24): at most 4 burns a day per account, whichever character is seated. Joining a party member's
  run does not count as a burn.
- 2026-12-24: Duskglass veins stand by interior-block, dry foe markers only. Measured on the game's data (101 dungeons,
  every online shape): with all markers, 40 to 55% of veins stood in border blocks, whose rooms are mostly sealed off;
  with interior markers every vein still stands. They are marked at the Deep Delver reach for everyone in the run.
- Owner's rule (2026-12-23): small dungeons (`dungeonSizeClass` 'small', the size the label shows) refuse the amulet;
  medium and large ones take it.

- Duskglass is Daedric (material 9) plus a recipe marker. A new classic material index would change every material
  table and the saves, so it was left out. It sits at mining tier 7 (rank 90) instead of a new tier.
- Duskglass is kept out of material upgrades and repair kits. Salvage gives Daedric ingots.
- The amulet is bound, as Dusk Tokens are. Dusk Cores trade.
- A party member joins only from inside the same dungeon: the burner's layout is the room's layout there.

## Not playtested

Nobody has played a Dusk Dungeon. Tests cover the law, the service (burns, cap, members, veins) and the host, but not
a live run with two clients. Unknowns: how the burner's exit and re-entry feels, whether three Duskglass veins find
walls in every layout, and whether the foes are too hard at level 16.

## Known overlaps

- The metal was first called "Star Glass". The owner renamed it Duskglass (2026-12-22), since "Starfall Glass"
  (`src/items/starglass.js`) and the naval good "starglass" already exist.
- Migration 0275 may clash with another branch using the same number; renumber on merge if so.
