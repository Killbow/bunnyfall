# 09 - Enemy and encounter audit

Audited tree: `main` @ 66b316864 (`exteriorFoes.js`, `cityGuards.js`, `bossTraits.js`, `egFight.js` and `edFight.js`
changed in the fast-forward; all re-read). Evidence: `work/ENM-enemies.md`. Data: `enemies.csv` (112 types x 5
encounter levels), `enemy_variants.csv` (13 variants x L1/L20/L40), `enemies_vanilla.csv` / `enemy_variants_vanilla.csv`
(without Enemy Expansion), `bosses.csv` (149 rows). Tools: `enemyDatasets.mjs`, `enemyAnalysis.mjs`, `bossDatasets.mjs`.

Live profile: Daggerfall Enemy Expansion on (default) so MUDEX latches; Meaner Monsters on; PCAAO on.

## 1. How an enemy's numbers are built

1. Base row `ENEMY_BASICS[id]` (DEX adds 50 rows and overwrites 16 classic monsters and 2 classes).
2. Mint: monsters keep their **row level**, HP `U[min..max]`, armour `armorValue x 5`: **the encounter level never
   changes a monster**. Class enemies take the encounter level: HP `10 + sum(1 + floor(r x hpPerLevel))`, skills
   `min(100, 5L + 30)`, gear armour capped at 60.
3. Multipliers, all multiplicative (HP x / damage x): elite 5/3 (elite dungeon 7/4, super 9/4.5); one boss trait on
   elites; place threat <= 2/1.25; champion 2/1.25 (stalwart 3, mighty 1.875); revenant `(1+0.4r)(1+0.1w)(1.5)`; wild
   ring 5..8 / 5..8; wild giant x10 / x4 more; Cromwark species reset to fixed HP; staff boss x10 / x3; Sifrit
   4300 x players.
4. At the blow: blight x1.25 / corruption x1.15 (judged at the **player's** spot), party toughness `1 + 0.5(n-1)`
   dividing each blow, enemy damage `x(1 + 0.1(n-1))`.

The encounter level only picks the table slot (80% from L-3..L+3; from L17 the band is pinned to slots 14-19) and the
class enemies' level.

## 2. Player vs enemy progression

| Encounter level | Types in pool | Median HP | Median incoming DPS | Median TTK (plain kit) | Median time to die | Kill cost (% HP) |
|---|---|---|---|---|---|---|
| 1 | 34 | 19.5 | 1.6 | 7.5 s | 23.5 s | **43.0%** |
| 10 | 50 | 64.9 | 2.8 | 11.3 s | 38.8 s | 27.2% |
| 20 | 44 | 99.6 | 2.7 | 7.7 s | 76.7 s | 10.3% |
| 30 | 44 | 115.4 | 1.7 | 6.7 s | 181.7 s | **3.4%** |
| 40 | 44 | 139.0 | 2.0 | 7.7 s | 208.0 s | 3.7% |

- **Monsters stop at level ~21** (Daedra Lord, Ancient Lich). From party level ~13-17 the pool no longer changes; the
  only growth past L20 is class-enemy HP and enemy swing rate (ENM-02).
- **The game is hardest at level 1.** Classic tables put level 8-10 monsters in slots 0-5, which levels 1-3 always draw
  from: at L1, 18 of 34 native types cost more than 50% HP 1v1 (Giant 1756%, Werewolf 1742%, Harpy 1217%) (ENM-03).
- **Enemy swing rate rises with the player's level**, not the enemy's: `resetMeleeTimer` subtracts 50 ms per player
  level above 10 with a floor of 0. A Speed-120 enemy swings 21/min at L1 and 98/min at L45 (ENM-01). This is the only
  reason four monsters stay dangerous at L40 (Ancient Lich 72% kill cost, Daedra Lord 49%), while most others cost
  under 5%.
- Class enemies keep ~0.7x the player's HP but hit softer as levels rise (6.2 -> 2.4 per attack L10 -> L30: their gear
  and STR do not follow the level, ENM-13).
- With a rank-100 kit (3-5x a plain kit's DPS, `matchedCombat.mjs`), kill costs past L30 are ~1%: content intended to
  last is cleared in seconds (11, section 2: elites die in 0.2-3.3 s at the opt tier).

## 3. Variants: where difficulty actually lives

Daedra Lord at L40, plain kit (`enemy_variants.csv`):

| Variant | HP | Damage x | DPS on the player | Time to kill the player |
|---|---|---|---|---|
| plain | 171 | 1 | 12.5 | 32.8 s |
| champion / mighty / stalwart | 343 / 343 / 514 | 1.25 / 1.88 / 1.25 | 15.6 / 23.4 / 15.6 | 26 / 18 / 26 s |
| elite (overworld) | 857 | 3 | 37.5 | 10.9 s |
| elite in a super dungeon | 1,543 | 4.5 | 56 | 7.3 s |
| wild ring 4 | 1,371 | 8 | 100 | 4.1 s |
| **elite in wild ring 4** | **6,856** | **24** | **300** | **1.4 s** |
| staff mini-boss | 1,714 | 3 | 37.5 | 10.9 s |

Difficulty past L20 comes only from place multipliers, which are flat x-factors on a level-21 row: they jump from
trivial to lethal with nothing in between (ENM-05; Cromwark is exempt, the Ether isles and wild dungeons are not).

## 4. Bosses

| Boss | Status | HP | Mechanics | Party scaling | TTK |
|---|---|---|---|---|---|
| Sifrit, open world | live (staff, /spawn) | 4,300 x players in 60 m | court moves, iron gate < 35%, one summon / 22 s, spells x0.5 | HP x n; hit cap 1% / fighters = 43 per blow at any n | 100 capped blows per player: 110 s at a 1.1 s cadence (ENM), 60-69 s for an opt dagger or Claymore, 128 s for a bow (SIM-01) |
| Sifrit, her court | live (elite dungeons) | 4,300 x n | same | HP x n **and** toughness `1+0.5(n-1)`: **double** (ENM-06, NET-03) | 8 players: 1,382 s at 14 DPS each |
| Sifrit, elite dungeon hall | live | 5,375 | summons | toughness only | |
| Staff mini-boss (Daedra Lord x10) | live | 1,700 (or exact up to 1e6) | one trait, silver to hit, armour 10, spells x0.1 | hit cap 1% / fighters | **~100 capped blows per fighter at every DPS and party size**: 104-121 s at a 1.1 s cadence (ENM-07), 60-129 s by weapon cadence (SIM-01) |
| Raid leader | live | x5 | none | toughness | |
| Dagon's Breach gate | off | 240 s x (5 + level) per joiner | relay phases | one share per joiner, purse | L30: 80 s minimum |
| Sea serpent | on | 150 s x average ship reference x (1 + 0.75 (n - 1)) ships (D13) | 3 phases | purse per ship | pair at 38% aim: 7.7 min (`serpentFleetSim.mjs`) |
| Elite Breach lords | off | `egTtkRef(c)` x team DPS | 2 named phases per lord | team DPS | 180-1,176 s by design |

- Live client-side bosses are timed by **per-blow caps**, so player power and party size do not matter (SIM-01: opt and
  extreme builds both 68.9 s on the staff boss; a party of four is slower on Sifrit than a strong solo player, SIM-06).
- Relay bosses (switched off) are the well-built ones: HP in "seconds x reference DPS" and a per-fighter purse over time.
  Their reference DPS (`dpsRef = 5 + level`, 35 at L30; Sifrit "14 DPS measured") is 1.3-5x below measured player DPS
  (44-128 at rank 100), which is why the caps, not the HP, decide length (ENM-08).
- Boss challenge is mechanics plus caps, not HP sponge, but the cap model flattens all builds; with the purse model it
  would scale honestly.

## 5. Findings

| ID | Severity | Type | One line |
|---|---|---|---|
| ENM-01 | High | balance | Enemy attack rate scales with the player's level, up to 4.6x, uncapped |
| ENM-02 | High | progression | Monsters never scale past level ~21; L20-45 content is trivial except multipliers |
| ENM-05 | High | balance | Multiplier stacking: 20-40x HP / 24x damage elites in wild rings and Ether isles |
| ENM-06 | High | bug likely | Sifrit in her court is party-scaled twice (also skips the staff-boss hit and spell caps on the dungeon door) |
| ENM-03 | Medium | encounter design | Level-1 death traps from the classic tables |
| ENM-04 | Medium | balance | Party scaling sub-linear: 8 players kill a shared foe 1.78x faster than 1 |
| ENM-07 | Medium | design | Staff mini-boss and outdoor Sifrit ignore player power and party size |
| ENM-08 | Medium | pacing | World-boss HP budgets use a reference DPS 1.3-5x below measured |
| ENM-12 | Medium | roster | Huge spread at every tier (L20: Ancient Lich 342% kill cost vs many at 0%) |
| ENM-09 | Low | Cromwark | Champion marks cosmetic; hazard damage stops scaling at 400 HP |
| ENM-10 | Low | balance | Blight follows the player; enemy spells get it against anyone |
| ENM-11 | Low | text | Elite rule texts and tiers disagree |
| ENM-13 | Low | balance | Class enemies hit softer as you level |
| ENM-14 | Low | docs | Cards disagree with code; champion and place order swap between hosts |
| ENM-15 | Low | data | Telegraph cadence adds +5-10% incoming, not in the datasets |

**Combat balance vs encounter design.** ENM-01, ENM-05, ENM-10, ENM-13 are combat-number problems. ENM-02, ENM-03,
ENM-12 are encounter-table problems (which monsters appear when). ENM-07, ENM-08, ENM-04, ENM-06 are boss/party
pacing problems. The player-side problems (MAG-01, MEL-03, the uncapped layers) are what make the encounter problems
visible: even a fixed enemy curve would be trivialised by them.

## 6. Recommendations (detail in 13)

1. Clamp the melee timer's level term (`min(playerLevel, 30)`) or drive it from the foe's level (ENM-01). One line, low
   risk, removes the hidden difficulty source before anything else is tuned.
2. Give monsters a level-scaled tier above 21 (scale the row by encounter level past the row level, or add high rows),
   instead of multiplying HP (ENM-02). Do not compensate broken player damage with HP.
3. Fix the low end: draw level 1-3 slots from the row levels, not the table position (ENM-03).
4. Replace per-blow boss caps with the relay purse model on the client bosses; size HP from a measured DPS reference
   per tier (ENM-07, ENM-08, SIM-01); remove the double party scaling in Sifrit's court (ENM-06).
5. Bound place multipliers so their product stays inside a stated band (e.g. x10 HP, x4 damage) (ENM-05).
