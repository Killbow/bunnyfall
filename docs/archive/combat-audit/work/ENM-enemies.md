# ENM: enemies, NPCs and encounter scaling

Audited commit: **66b316864** (main, fast-forwarded from a7a848ee4 mid-audit; every file:line below was re-read or
re-grepped on 66b316864). No production file was changed.

Tools written (diagnostic only, import production modules):

| Tool | Output |
|---|---|
| `tools/combatAudit/enemyDatasets.mjs [--n 600] [--vanilla]` | `docs/archive/combat-audit/data/enemies.csv` (112 types x 5 encounter levels), `enemy_variants.csv` (13 multiplier variants x L1/L20/L40); `--vanilla` writes `*_vanilla.csv` (Meaner Monsters + PCAAO edit, no DEX) |
| `tools/combatAudit/enemyAnalysis.mjs` | cadence grid, encounter bands, native-pool medians, outliers, class growth (markdown to stdout) |
| `tools/combatAudit/bossDatasets.mjs` | `docs/archive/combat-audit/data/bosses.csv` (149 rows: Sifrit x3 contexts, staff mini-boss, gate boss, serpent, Elite Breach lords, revenant ranks, raid leader, wild giant, Cromwark) |

Model used by the datasets (state it with every number):
- Live profile: Daggerfall Enemy Expansion **on** (default `true`, `src/mods/modSettings.js:1147`), Meaner Monsters on,
  so **MUDEX** latches (`dexInstall.js:109`) and DEX's classic-row editor runs at mint; PCAAO on.
- Enemy blow = production `pcaaoAttackDamage` (hit roll, PCAAO armour, the 50% reflex gate per span) against the
  reference player of `tools/heroMeasure.mjs buildAt(L)` (armour material and HP by level; HP 40/115/210/310/410 at
  L1/10/20/30/40, extended +10/level past 30). `damageScale` multipliers are then applied as `formulas.js:391`.
- Enemy cadence = production `EnemyAttack.update` (classic timer + swing machine) with the target in reach and in
  sight, 600 s at 60 fps. Enhanced-AI tokens/telegraphs are not modelled (they only remove swings, plus one telegraphed
  x1.25-1.75 blow per 8-15 s).
- Player damage = one reference longsword swing (`pcaaoAttackDamage`) every 1.1 s (the `matchedCombat` cadence). This
  is a **plain kit** (12-22 dps); `node tools/matchedCombat.mjs ... --rank=100` (L30) measures 44-75 dps sustained and
  up to 128 dps burst for real builds, so divide the TTK columns by ~2.5-5 for a strong rank-100 player.
- "Kill cost" = HP the player loses per 1v1 kill as % of the reference HP = TTK x incoming dps / player HP.

---

## 1. How an enemy's final stats are built

### 1.1 Base row
1. `ENEMY_BASICS[id]` (`src/characters/enemyBasics.js:61`, DFU EnemyBasics). DEX registers 50 rows (256-290, 384-398,
   `dexInstall.js:111-120`) and overwrites 16 classic monster + 2 class rows in place (`dexInstall.js:127-134`).
2. At mint, `makeEnemyEntity` (`src/characters/enemyEntity.js:98-148`) edits the row:
   `editAtMint(pcaaoMeanerMonstersRow(applyMeanerMonsters(row)))` (`:100`). With DEX latched both Meaner Monsters
   edits step aside (`meanerMonstersAlone`, `dexSwitches.js`) and DEX/MUDEX's `registerMintRowEditor` re-applies its
   own rows (`dexInstall.js:136`). Without DEX: MM rows (`meanerMonsters.js:10`) then the PCAAO MM table
   (`pcaaoMeanerMonsters.js:6`), PCAAO winning field by field.
3. **Monster** (id 0-42, DEX monsters): `level = row.level` (fixed), `maxHealth = uniform[minHealth, maxHealth]`
   (`:118-119`), `armor = armorValue x 5` on all 7 parts (`:121,133`), speed = career speed from `MONSTER.BSA
   ENEMYnnn.CFG` (`:120`). **Level of the encounter does not change a monster at all.**
4. **Class** (128-146, DEX 384-398): `level = encounter level` (+3..+6 for the City Watch, `:113`),
   `maxHealth = 10 + sum_{1..level}(1 + floor(r x hpPerLevel))` (`rollEnemyClassMaxHealth :64-71`), skills
   `min(100, 5L+30)` (`:73-76`), armour from rolled gear (`enemyEquipment.js:112-160`, capped at 60 = mediocre).
5. Damage (`formulas.js:338-357`, PCAAO twin `pcaao.js:833-846`): monsters roll each of up to 3 spans; each span
   needs `dfRand()%100 < 50 - 10(reflexes-2)` **and** a hit roll; class enemies swing their weapon.

### 1.2 Multipliers (all multiplicative; `maxHealth` scaled at build, `damageScale` read at the tail of every blow)

Exterior order (`src/characters/exteriorFoes.js:292-331`):

| # | Step | HP x | Damage x | Where |
|---|---|---|---|---|
| 1 | `makeEnemyEntity` | base | base | `:292` |
| 2 | elite (`promoteEliteFoe`) - kept / Cromwark blight roll / 5% overworld (renown>=5) | 5 | 3 | `:300-304`, `eliteFoes.js:51-67` |
| 3 | 1 boss trait on non-Cromwark elites | ward +30% max (regrows), bladeturning 2x vs weapons, ... | wrathful 1.6 after 75 s | `:306`, `bossTraits.js:12-20,226` |
| 4 | place threat outdoors (`!inLocation`, lootRarity on): `placeVeteran(5 or 7)` = 0.07/0.21 x foeShare | 1+1.0v (<=1.21) | 1+0.25v (<=1.05) | `:307-311`, `skillSoftcap.js:207-226` |
| 5 | champion (7%, level>=3, not elite) | 2 (stalwart 3) | 1.25 (mighty 1.875) | `:314`, `champions.js:72-84` |
| 6 | revenant rank r, wrath w, dread | (1+0.4r)(1+0.1w)(1.5) | (1+0.15r)(1+0.05w) | `:315`, `revenant.js:695-727` |
| 7 | wild zone (not Cromwark peace) ring 1-4 | 4 x 1.25..2 = 5..8 | 5..8 | `:317`, `wildZone.js:397-411` |
| 8 | wild giant | x10 more | x4 more | `:320-323` |
| 9 | Cromwark species: **resets** HP to a fixed 100-300 (elite x1.6), `healthMult=1`, `damageScale=1` | fixed | hazards = share of player max HP, 1..32 a hit | `:325`, `cromwarkRoster.js:45-54`, `exteriorFoes.js:213-219` |
| 10 | Sifrit / staff boss | 4300 x players / x10 base | 3 (blows x4) | `:331`, `eliteFoes.js:216-235`, `sifritFight.js:12` |
| at blow | blight/corrupt/haze on the **player's** spot | - | 1.25 / 1.15 / haze (haze disabled) | `formulas.js:394`, `effects.js:304-306`, `cromwark.js:56` |
| at blow | party (shared foe, fighters within 30 s) | toughness 1+0.5(n-1) divides each blow | 1+0.1(n-1) | `exteriorFoes.js:537,610`, `partyScale.js:18-20` |
| at blow | mentor (target is mentored) | - | `damageTakenMult` <=5 | `formulas.js:399-402` |

Dungeon order (`src/scenes/dungeonContext.js:1564-1572` and `:1658-1664`): `makeEnemyEntity` at the session level ->
`applyEliteScaling` (elite foe 5x/3x, in an Elite Dungeon 7x/4x, in a Super dungeon 9x/4.5x; else Super foe 4x/2.5x;
else elite-dungeon foe 2x/2x; **champion applied here**, `:1475-1484`) -> place threat with the dungeon tier
(`:1467-1474`, up to 2x HP, 1.25x damage at tier 18) -> wild dungeon x5..8 (`:1568`) -> daily elite dungeon
x1.5 HP / x1.25 damage (`edFoes.js:22-47`) -> revenant. Champion and place swap order between the two hosts; all
are multiplications so only rounding differs (see ENM-14).

### 1.3 What the encounter level controls
`encounterLevel.js` (pure): party level = clamped lower-median average (`partyThreatLevel :20-29`; [3,20] -> 5,
[10,30,30] -> 28); place offset `round((tier-9) x 0.4)` in [-3,+4] (t4 -2, t9 0, t18 +4); wilds tier 5 day / 7 night /
4 road -> offset -2/-1/-2; dungeons fix the level for 30 min per location (`dungeonSessionLevel`). It feeds:
(a) **which table slot is drawn** (80%: slots L-3..L+3; from L17 the band is pinned to slots 14-19,
`encounters.js:64-73`; dungeon layouts use `encounterLevel.js bandedPick :57-63`); (b) **class enemies' level**; (c) placed markers stronger than 2L+4 are
re-drawn (`markerTooStrong`). It does **not** scale monster HP or damage.

---

## 2. Datasets (summary; full rows in `data/`)

### 2.1 Enemy melee cadence grows with the PLAYER's level (`enemyAttack.js:23-29`)
`resetMeleeTimer = (1500..3000 ms) - 50 x (playerLevel-10) + 450 x (reflexes-2)`, floor 0; mean 2.76 s at L1,
1.79 s at L20, 0.77 s at L40, 0.53 s at L45. `playerLevel` is `effectiveLevel(playerEntity)` of the client that runs
the foe (`exteriorFoes.js:370`). Swings/min measured on the real `EnemyAttack`:

| Enemy Speed | L1 | L10 | L20 | L30 | L40 | L45 | L45/L1 |
|---|---|---|---|---|---|---|---|
| 30 | 21.7 | 25.3 | 27.3 | 29.5 | 32.1 | 33.0 | 1.5x |
| 50 | 21.2 | 25.6 | 32.0 | 36.3 | 40.6 | 43.0 | 2.0x |
| 85 | 21.7 | 25.3 | 32.4 | 46.1 | 56.5 | 63.2 | 2.9x |
| 100 | 21.6 | 26.1 | 32.6 | 44.6 | 67.1 | 75.3 | 3.5x |

Corrected 2026-11-30 (cross-validation): the Speed-120 row (73.5 / 98.3 swings/min, 4.6x) is removed: every host feeds `EnemyAttack`
`liveStat(e, 'speed')` (`cityGuards.js:201`, `exteriorFoes.js:370`, `dungeonContext.js:1605,1691`), which clamps at
100 + statMax (`statMods.js:47`), and enemies get no statMax, so career Speed 120 (Daedra Lord, Ancient Vampire)
swings at 100. Speed 100 is the live ceiling: 75.3 swings/min at L45, 3.5x (`enemyAnalysis.mjs` no longer prints it).

### 2.2 The native encounter pool by level (the tables the live encounter door serves: DEX/MUDEX, on by default)

| encL | n types | median HP | median incoming dps | median TTK s (plain kit) | median TTD s | median kill cost | ref HP |
|---|---|---|---|---|---|---|---|
| 1 | 89 | 39.7 | 2.6 | 27.2 | 15.5 | 113.8% | 40 |
| 10 | 103 | 57.7 | 3.0 | 9.7 | 38.7 | 25.0% | 115 |
| 20 | 99 | 76.1 | 2.0 | 4.4 | 104.5 | 3.9% | 210 |
| 30 | 99 | 76.6 | 1.3 | 3.4 | 242.6 | 1.5% | 310 |
| 40 | 99 | 77.0 | 1.5 | 3.4 | 275.2 | 1.5% | 410 |

Classic tables only (`enemyDatasets.mjs --vanilla`, DEX off): n 34 / 50 / 44 / 44 / 44, median TTK 7.5 / 9.2 / 6.2 /
4.7 / 5.6 s, kill cost 54.7% / 21.1% / 4.5% / 1.7% / 2.0%.

Corrected 2026-11-30 (cross-validation): the old table (n 34 / 50 / 44 / 44 / 44; TTK 7.5 / 11.3 / 7.7 / 6.7 / 7.7 s; kill cost 43.0% /
27.2% / 10.3% / 3.4% / 3.7%) scanned the classic tables only, while DEX (`modSettings.js:1142-1147`, `Enabled: true`)
serves its 90 tables for indices 0..37 through `encounterTableDoor.js`; and it timed the reference player at a fixed
1.1 s swing without the melee rework or RRI. The reference player now swings at the period the production
PlayerWeapon machine measures with RRI's anim time (1.104 / 1.021 / 0.917 / 0.833 / 0.833 s at L1/10/20/30/40,
`playerSwingPeriod.mjs`), with the melee rework and RRI/RR installed as at boot. Pooled union of every dungeon type:
each dungeon draws one table, so per-dungeon exposure is lower than the pool suggests.

Class enemies (mean of the 19 classic classes): HP 19 / 80 / 148 / 216 / 284 at L1/10/20/30/40; taken per attack
5.9 / 6.2 / 3.9 / 2.4 / 2.5; kill cost 50% / 35% / 11% / 5.5% / 6.6%. Their HP keeps pace with the player's (~0.7x
player HP) but their blows fall behind the player's armour (their gear material and STR do not rise with L).

### 2.3 Top and bottom of the roster (encounter level 40, plain kit)

| Monster | lvl | HP | spans | speed | swings/min | taken/attack | dps | TTD s | cost |
|---|---|---|---|---|---|---|---|---|---|
| Ancient Lich #33 | 21 | 147 | 100-130 | 100 | 66.7 | 18.5 | 20.5 | 20 | 54% |
| Daedra Lord #31 | 21 | 171 | 40-100 | 100 (career 120) | 67.6 | 9.9 | 11.2 | 37 | 33% |
| Lich #32 | 20 | 131 | 80-110 | 80 | 52.1 | 16.2 | 14.1 | 29 | 24% |
| Ancient Vampire #30 | 20 | 139 | 25-60 | 100 (career 120) | 65.3 | 5.3 | 5.8 | 71 | 10% |
| ... Goblin #256 | 2 | 15 | 4-15 | 30 | 31.9 | 0.44 | 0.23 | 1746 | 0.0% |
| Mudcrab #281, Scamp #288, Bat #260, Dog #267 | 1-5 | 11-18 | | | | 0.1-0.3 | 0.1-0.2 | >2000 | 0.0% |

Corrected 2026-11-30 (cross-validation): speed is the live (clamped) value; Daedra Lord 75.4 -> 67.6 swings/min, dps 12.5 -> 11.2, TTD 33 -> 37 s;
Ancient Vampire 73.6 -> 65.3, dps 6.5 -> 5.8, TTD 63 -> 71 s. Costs fall with the measured player swing (0.833 s, not
1.1 s): Ancient Lich 72% -> 54%, Daedra Lord 49% -> 33%, Lich 31% -> 24%, Ancient Vampire 16% -> 10%.

### 2.4 Variant multipliers (from `enemy_variants.csv`, Daedra Lord #31 at L40, plain kit)

| variant | HP | dmg x | dps | TTD s |
|---|---|---|---|---|
| plain | 171 | 1 | 11.2 | 36.6 |
| champion / mighty / stalwart | 343 / 343 / 514 | 1.25 / 1.88 / 1.25 | 14.0 / 21.0 / 14.0 | 29 / 20 / 29 |
| elite overworld | 857 | 3 | 33.6 | 12.2 |
| elite-dungeon foe / elite in elite dungeon | 343 / 1200 | 2 / 4 | 22.4 / 44.8 | 18 / 9.1 |
| super foe / elite in super dungeon | 686 / 1543 | 2.5 / 4.5 | 28.0 / 50.4 | 15 / 8.1 |
| wild ring 1 / ring 4 | 857 / 1371 | 5 / 8 | 56 / 90 | 7.3 / 4.6 |
| **elite in wild ring 4** | **6856** | **24** | **269** | **1.5** |
| staff mini-boss (x10) | 1714 | 3 | 33.6 | 12.2 |

Corrected 2026-11-30 (cross-validation): dps x0.896 and TTD x1.116 on every row (the Daedra Lord's live Speed is 100, not its career 120);
old plain 12.5 dps / 32.8 s, elite in wild ring 4 300 dps / 1.4 s. HP unchanged.

---

## 3. Player / enemy progression

- Corrected 2026-11-30 (cross-validation): the live cap is level **22** (Fire Daemon #276 in four MUDEX tables: DesTemple Medium/Hard, Coven Daedra,
  VolcanicCaves Fire). Vengeful King Lysandus #275 (level 26) is in no encounter table, only DEX's quest-foe list.
- **Monsters stop at level ~21-22.** The highest classic monster is level 21 (Daedra Lord, Ancient Lich); from encounter
  level 17 the band is pinned to slots 14-19 (`encounters.js:72`), and the place offset reaches that from party level
  13 in a tier-18 dungeon. From L17 to the cap (45) the only enemy-side growth is (a) class-enemy level/HP,
  (b) the melee-timer speed-up of 2.1 (half of it driven by player level only), (c) multipliers by place
  (elite/wild/blight), none of which follow the player.
- **Player HP and power keep growing**: reference HP 210 -> 410 from L20 to L40 (plus Renown +3/level online and
  `matchedCombat`'s 44-128 dps at L30). Median kill cost of the native pool falls 114% (L1) -> 25% (L10) -> 3.9% (L20)
  -> 1.5% (L30) -> 1.5% (L40) (DEX tables; classic only 55% -> 21% -> 4.5% -> 1.7% -> 2.0%). With a rank-100 kit
  (x3-5 player dps) L30+ kill costs are well under 1%.
  Corrected 2026-11-30 (cross-validation): was 43% -> 27% -> 10% -> 3.4% -> 3.7% (classic tables, fixed 1.1 s player swing; see s.2.2).
- **Only four monsters stay dangerous past L20** (Ancient Lich, Daedra Lord, Lich, Ancient Vampire), and they do so
  mostly *because of* ENM-01: at L40 they attack 2.4-3.1x as often as at L1 (52-68 swings/min).
  Corrected 2026-11-30 (cross-validation): was "66-75 swings/min"; Daedra Lord and Ancient Vampire swing at a live Speed of 100 (67.6 / 65.3).
- **Low end is the hard end**: at L1, 60 of 89 native types cost >50% HP 1v1 (live DEX tables; Lich 3398x the
  reference HP, Ancient Lich 3066x, Daedra Lord 2019x; classic Giant lv10 1806%, Werewolf 1711%, Harpy 1232%). DEX/MUDEX
  tables put 22 monsters of level 15-22 in slots 0-5, which levels 1-3 always draw from (ENM-03).
  Corrected 2026-11-30 (cross-validation): was "18 of 34" (classic tables only).
- **Party level** pulls a strong player down (lower median), never up: [5,40,40,40] -> 38, [3,20] -> 5.

---

## 4. Bosses

| Boss | Status | HP | Damage | Phases / mechanics | Party scaling | TTK (per player dps 14 / 35 / 55 / 110), solo |
|---|---|---|---|---|---|---|
| Sifrit, open world | on (staff, /spawn) | 4300 x players within 60 m (`sifritLaw.js:16`, `sifritDirector.js:131-134`) | x3 (staff) blows x4 (`SIFRIT_BLOW_X`) | scripted court moves, iron gate <35%, 1 summon / 22 s (max 3), spells x0.5 | HP x n; per-hit cap 1% max / fighters = **43 per hit** at any n | 307 / 123 / **83 / 83** s (cap = 52 dps at a 0.833 s swing; was 110 / 110 s, 39 dps at a fixed 1.1 s) |
| Sifrit, her court | on (elite dungeons) | 4300 x n | same | same | HP x n **and** toughness 1+0.5(n-1) | n=1: 307/123/78/42 (was 55); n=4: 768/307/195/98; n=8: 1382/553/352/176 |
| Sifrit, elite dungeon hall (dead in normal play: the hall opens a rift to her court, `edFight.js:142-145`; row removed from bosses.csv) | staff spawn only | 5375 | x4.8 | summons | toughness only | n=1: 384/154/98/55; n=4: 240/96/61/31 |
| Staff mini-boss (Daedra Lord x10) | on | 1700 (or exact hp up to 1e6) | x3, silver to hit, armour 10, spells x0.1 | 1 trait; no knockback | hit cap 1% / fighters | **79-89 s at every dps >= 35 and every party size** (121 s only at 14 dps solo, under the cap; was 104-121 s at a fixed 1.1 s swing) |
| Raid leader | on | x5 | x3 | none | toughness | - |
| Gate boss (Dagon's Breach) | **OFF** | 240 s x (5+lv) x hpX per joiner | relay table | relay phases | share per joiner, bucket 3x dpsRef | L30: 240 / 240 / 80 / 80 s |
| Sea serpent | **OFF** | 150 s x ship ref (hand fighter 1500) | hull/crew shares | 3 phases at 66/33% | share per fighter | hand: 107 / 43 / 27 / 14 s |
| Elite Breach lords | **OFF** | `egTtkRef(c)` x team dps x hpX: 180 s (c1) -> 651 s (c20) -> 1176 s (c40) | lord table | 2 named phases per lord | team dps | by design 180-1176 s of reference team dps |

Notes:
- The world-boss family (gate, serpent, Elite Breach, Sifrit) budgets HP as "seconds x reference dps". Gate uses
  `dpsRef = 5 + level` (35 at L30) and Sifrit "14 dps measured". `matchedCombat` at rank 100 measures 44-75 sustained,
  so a strong solo player beats those budgets by 1.3-5x, and only the hit caps (Sifrit 43/hit, staff boss 1%/fighters,
  gate bucket 3x dpsRef) keep the fights at their intended length: the caps, not the HP, set TTK for good players.
- The staff boss cap flattens all player power: any build, any party, ~100 swings per fighter (ENM-07).
- Corrected 2026-11-30 (cross-validation): capped TTKs use the reference player's measured swing (0.833 s at L30, production PlayerWeapon + RRI,
  `playerSwingPeriod.mjs`) instead of a fixed 1.1 s: every capped row is x0.76 (Sifrit outdoors 110 -> 83 s, staff
  Daedra Lord 104-117 -> 79-89 s). The "elite dungeon hall" Sifrit row is unreachable in normal play.

---

## 5. Findings

Severity: High = wrong result in live content or a balance cliff players meet; Medium = noticeable imbalance;
Low = cosmetic, doc drift, dormant. "Verified" = measured with the production code by a tool above; "code-read" = read,
not run in the game.

### Combat balance

**ENM-01 (High) - Enemy attack rate scales with the player's level, up to 3.5x, with no cap.**
- Systems: every classic-motor enemy (melee), all hosts. `src/characters/enemyAttack.js:23-29 resetMeleeTimer`;
  fed `effectiveLevel(playerEntity)` at `exteriorFoes.js:370` (dungeon twin likewise).
- Root cause: DFU's `meleeTimer -= 50 x (level-10)` was tuned for DFU's level range; Bunnyfall's cap is 45 and the
  timer reaches 0 for low rolls from L40, so swing animation (3(115-speed)/980 s a frame) becomes the only limit.
- Expected: monster threat set by the monster. Actual: a Speed-100 enemy 21.6 swings/min at L1 vs 67.1 at L40 and
  75.3 at L45 (3.5x); Daedra Lord 67.6 at L40. The same monster's dps at L40 is 2-3.1x what its row says. This is the
  hidden reason the four Speed-80+ casters stay "hard" at L40 while everything else is trivial.
- Corrected 2026-11-30 (cross-validation): was "up to 4.6x", "75.4 at L40 (98 at L45 for Speed 120)". No live enemy swings at Speed 120:
  every host feeds `liveStat(e, 'speed')`, clamped at 100 (`statMods.js:47`; enemies have no statMax). The 98.3 came
  from a hypothetical Speed-120 row of the cadence grid, now removed. Severity unchanged.
- Also: it reads the foe-runner's level, not the target's; a peer fighting my foe gets my cadence.
- Repro: `node tools/combatAudit/enemyAnalysis.mjs` (cadence grid). Verified (production `EnemyAttack`).
- Fix: clamp the level term, e.g. `min(playerLevel, 30)` (keeps DFU's curve inside 1-30), or drive it from the
  encounter/foe level; regression risk low (one function, shared DFRandom draw count unchanged).

**ENM-02 (High, progression) - Monsters never scale past level ~22; L20-45 content is trivial except multipliers.**
- `enemyEntity.js:117-121` (monster level/HP fixed), `encounters.js:72` (band pinned at slots 14-19 from L17).
- Corrected 2026-11-30 (cross-validation): the cap is level 22 (Fire Daemon #276, MUDEX tables), not 21; Lysandus #275 (26) is quest-only.
  Kill costs below use the live DEX tables and the measured player swing (was 10.3% / 3.4% / 3.7%).
- Evidence: native-pool kill cost 3.9% (L20) -> 1.5% (L30) -> 1.5% (L40) with a plain kit; L40 bottom of the roster
  costs 0.0% (Goblin 15 HP, Bat 11 HP still spawn: DEX monsters 256-290 are low-level). With matched rank-100 dps
  (44-128) every non-caster monster dies in 1-3 s.
- The only remaining difficulty knobs are discrete place multipliers (elite 5x, wild 5-8x) - see ENM-05 cliff.
- Fix (design): a monster level/HP curve keyed by encounter level (e.g. HP x (1 + 0.04 x max(0, encL - row.level)),
  damage via `damageScale`) applied in `applyProgressionScaling`, or reinstate the dormant `heroThreat`
  (`heroThreat.js`, still exported, unused at spawn). Risk: medium (net bounds `foeBounds.js` must widen).

**ENM-03 (High) - Low-level death traps from the encounter tables (classic and, far worse, DEX/MUDEX).**
Reclassified 2026-11-30 (cross-validation): medium -> high, because DEX (on by default, `modSettings.js:1142-1147`)
serves its own 90 tables for indices 0..37 (`dexInstall.js:146-148`, `encounterTableDoor.js:14-34`), and they put 22
monsters of level 15-22 in slots 0-5: e.g. `MUDEX_Laboratory_Undead` slot 1 Ancient Lich (lv 21), `DefaultVampireHaunt`
slots 0-1 Vampire / Ancient Vampire, `MUDEX_DesTemple_Hard` slot 4 Daedra Lord, `MUDEX_Crypt_Lich` slot 5 Lich,
`MUDEX_Coven_MagicCreatures` slot 4 Ice Atronach, `MUDEX_VolcanicCaves_Fire` slot 4 Fire Daemon (lv 22). Levels 1-3
always draw slots 0-5 (`encounters.js:71`), so in those dungeons a level-1 party draws a level 20-21 caster about one
time in six. Native pool at encounter level 1: 34 -> 89 types, median kill cost 43% -> 114% (pooled over dungeon types),
60 of 89 types cost >50% of the reference HP; Lich 3398x the reference HP (TTD 2.1 s), Ancient Lich 3066x (TTD 1.7 s).
Evidence: `enemyDatasets.mjs` (now scans `encounterTableChoices`) + `enemyAnalysis.mjs`; verified-by-script.
Source: cross-validation of external spec A (s2.4), 2026-11-30.
Classic tables: at encounter level 1-3, slots 0-5 are always drawn
(`encounters.js:71`), and several tables put level 8-10 monsters there (Giant #16, Werewolf #9, Harpy #13, Skeletal
Warrior #15, Orc Sergeant #12). Kill cost 1v1 at L1: 1806% / 1711% / 1232% / 728% / 540% (TTD 11.5-26 s;
Corrected 2026-11-30 (cross-validation): was 1756 / 1742 / 1217 / 803 / 521% at the fixed 1.1 s swing). DFU
behaviour, but with no `markerTooStrong`-style guard for random draws (it guards placed markers only,
`dungeonEnemies.js:92,155-176`). Fix: apply `markerTooStrong(level, encL)` to random draws too, and audit the DEX/MUDEX
tables' slots 0-5 (or clamp a draw's monster level to encL + k). Verified for classic and DEX tables.

**ENM-04 (Medium) - Party scaling is sub-linear for normal foes: 8 players kill a shared foe 1.78x faster than 1.**
`partyScale.js:18-20`: toughness 1+0.5(n-1) divides every blow (4 -> 2.5, 8 -> 4.5); damage x(1+0.1(n-1)) (8 ->
1.7); +1 foe per 2 extra players up to 3 (`:22`). Team dps n/t: 1 / 1.33 / 1.6 / 1.78 for n=1/2/4/8. Combined with
ENM-02 this keeps groups from trivialising trash, but a full party of 8 fights each foe ~4.5x longer per head than a
solo; the 30 s fighter window (`PARTY_FIGHT_WINDOW_MS`) counts players who struck once and left. Design call; note
the curve. Code-read + arithmetic.

**ENM-05 (High) - Multiplier stacking makes 20-40x HP / 24x damage elites in wild rings and Ether isles.**
Elite 5x/3x (`eliteFoes.js:15-16`) x wild 4 x ring 2 (`wildZone.js:11-17,397-411`) = **40x HP, 24x damage**;
Daedra Lord at L40: 6856 HP, 300 dps vs 410 HP (TTD 1.4 s = one or two blows), Orc Warlord 4554 HP / 68 dps.
Cromwark is exempt (`cromwarkPeace` returns before the multipliers), Ether isles (`ETHER_KIND`) and wild dungeons are
not. Expected: a "hard" elite; actual: a one-shot. Fix: cap the product (e.g. elite in wild uses `max(elite, wild)` or
sqrt-combine), or cap damageScale at ~6. Verified (multipliers) / code-read (where wild applies; whether
`_kind` is set inside wild dungeons is unverified).

**ENM-06 (High, bug likely) - Sifrit in her court is party-scaled twice.** `sifritDirector.js:131-134` sets her max
health to 4300 x players within 60 m ("a crowd takes as long as one fighter", `sifritLaw.js:13-15`), and the dungeon
damage door divides every blow by party toughness when she is a room foe (`dungeonContext.js:6983` via `_sharedFoe`
`:6801-6804`, `isRoomFoe :1776`). The exterior door excludes staff bosses from toughness (`exteriorFoes.js:535`
`_toughFoe`). Effect (bosses.csv): at 35 dps per player, solo 123 s, 4 players 307 s, 8 players 553 s (4.5x longer
for 8 than for 1). Also the dungeon door applies neither `staffBossHit` nor the spell share (`SIFRIT_SPELL_TAKEN`
0.5), so spell builds do double the damage they do outdoors. Repro: 2+ players in the Sifrit court, compare
time-to-kill with solo. Status: code-read; that her court spawn counts as `isRoomFoe` is likely (a layout/loose
room foe) but not run. Fix: exclude `entity.staffBoss` from `_sharedFoe` toughness in the dungeon door (mirror
`_toughFoe`), and route staff-boss spell/hit caps through one shared helper.
Corrected 2026-11-30 (cross-validation, severity kept high): the "party is slower" result holds only while a blow,
divided by toughness, stays under her 2% cap. The cap is 2% of her party-scaled maximum, so once a blow reaches
86 n (1 + 0.5 (n-1)) (860 at n = 4, 3,096 at n = 8) each player needs 50 / n capped writes: a geared party of 4 kills
her 4x faster than one player in the court and 8x faster than outdoors (43 per write at any n). Every melee build
(44-128 per blow) is in the slow regime; spell nukes (MAG-01, thousands per effect) are in the fast one, and get three
writes a cast (ENM-16). Probe: `node tools/combatAudit/xvMagicBosses.mjs` s4b. Source: spec A s2.6; see
`work/XV-magic-bosses.md` row A6.

**ENM-07 (Medium, design) - Staff mini-boss and outdoor Sifrit ignore player power and party size.**
`staffBossHit = min(dmg, max(1, round(maxHP x 0.01 / fighters)))` (`eliteFoes.js:209-210`): every fighter needs
>=100 landed hits whatever their damage; TTK 76-89 s for 1-8 players at 35-110 dps (119 s for 8 fighters on the x10
Orc Warlord, whose cap rounds to 1) (bosses.csv). With 8 fighters on a x10 Orc Warlord (1140 HP) the cap is
`round(1.4)=1` damage per hit. Sifrit outdoors: cap 43/hit -> max 52 dps per fighter at 0.833 s swings; dps above
that is wasted.
Corrected 2026-11-30 (cross-validation): TTKs were 100-157 s (cited as 104-121) and the Sifrit ceiling 39 dps, from a fixed 1.1 s swing;
`bossDatasets.mjs` now converts the caps with the reference player's measured swing (0.833 s at L30, production
PlayerWeapon + RRI). The finding (caps flatten player power) is unchanged. SIM-01's numbers come from
`benchmarks.mjs`, which already uses production swing periods, so they do not move with this. Fix (design): cap per fighter-second (a bucket like the gate's
`BUCKET_RATE_X`) instead of per hit, so attack speed and party size still matter. Verified (bosses.csv arithmetic on
production constants).

**ENM-08 (Medium) - World-boss HP budgets use a reference dps 1.3-5x below measured player dps.** Gate
`dpsRef = 5 + level` (`gateBrain.js:128`, 35 at L30), Sifrit "14 dps measured" (`sifritLaw.js:12-16`) vs
`matchedCombat --rank=100`: 44-75 sustained, 100-128 burst. HP alone would give a 300 s fight in 55-98 s; the hit
caps rescue the length (ENM-07). Gate/serpent/Elite Breach are OFF today; Sifrit is live. Fix: re-measure the
reference with `matchedCombat` per level and set budgets from it.

**ENM-09 (Low) - Cromwark: champion marks are cosmetic; hazard damage stops scaling at 400 HP.**
`makeCromwarkEntity` (`cromwarkRoster.js:45-54`) runs after `applyChampion` (`exteriorFoes.js:314`) and resets
`maxHealth`, `healthMult` and `damageScale`, so a Cromwark "Stalwart" champion has no extra health though its
popup says "+50% on top of a champion's double" (`champions.js:21`); vampiric/thorned still work. Hazards deal
`ceil(maxHP x share)` capped at **32** (`exteriorFoes.js:216`): Crystal Hulk slam 0.2 -> 32 at >=160 HP; at 410 HP
it is 7.8% instead of 20%, and they ignore armour, blight and party damage factor. Code-read.

**ENM-10 (Low) - Blight/corrupt damage follows the player, and enemy spells get it against anyone.**
`foeDamageMult()` reads `blightHere()` at the local player's position (`cromwark.js:42-56`). Melee applies it only
when the target is the player (`formulas.js:394`); `casterScaledOnly` (`effects.js:304-306`) applies it to every
enemy spell whatever the target (allies, companions, other foes). Fix: add the `target?.isPlayer` test to
`casterScaledOnly`. Code-read.

**ENM-11 (Low) - Elite rule texts and tiers:** elite-dungeon *foes* get 2x/2x (`spawnedDungeons.js:16-17`) but an
elite *picked* in an Elite Dungeon gets 7x/4x in place of it (`dungeonContext.js:1476`), so within one Elite Dungeon
3-4 foes have 3.5x the HP of their neighbours (Orc Warlord 797 vs 228). Intended per comments; flag for tuning only.

### Encounter design / pacing

**ENM-12 (Medium) - The roster's spread is huge at every tier.** At L20 the top monster (Ancient Lich, 342% kill cost,
TTD 11.6 s) and the bottom (Bat/Mudcrab, 0.1%) come from the same band; DEX adds 35 low-level monsters (Goblin lv2,
Bat lv1, Dog lv3, Mudcrab lv2, Scamp lv5) that stay in high-level pools (cost 0.0% at L40). Fix: per-row level
weighting in DEX tables or minimum encounter level for DEX trash. Verified (enemies.csv).

**ENM-13 (Low) - Class enemies hit softer as you level.** Mean taken/attack 6.2 (L10) -> 2.4 (L30): their gear rolls
`randomMaterial(itemLevel)` but their STR/skills cap at 100 by L14 while player plate reaches daedric. HP grows
linearly (284 at L40) so late class fights are long and harmless (kill cost 5.5-6.6%). Design.

**ENM-14 (Low, doc drift) - Cards disagree with code.**
- `classic-enemy-placement-scaling-and-corpses`: "Build order: makeEnemyEntity, elite, progression, champion"; the
  dungeon host applies the champion inside `applyEliteScaling`, before progression (`dungeonContext.js:1477-1483`).
- `sifrit-forbidden-one-overview`: says `SIFRIT_HP = 10500`, 3 summons every 5 s (max 12), titan cap max/4; code has
  4300 per player, 1 summon / 22 s (max 3), cap 2% (`sifritLaw.js:16,70-73,36`). Update the card.
- `balance-arc-place-threat-elites-and-death`: correct that hero threat is dormant; `foeBounds.js:30-37` still folds
  it into bounds (x2.6 looser than needed) - NET's call.

**ENM-15 (Low) - Telegraph cadence adds +5-10% to incoming damage, unmodelled in datasets.** `tells.js:77`
`COOLDOWN` ordinary 8-15 s, champion 7-13, elite 6-11; shapes x1.25-1.75 (`blowShapes.js`). Not a defect; note for
SIM.

### Cross-validation additions (2026-11-30)

**ENM-16 (High) - Boss hit caps are per health write, so a three-effect spell takes three caps a cast.**
- Systems: Sifrit (court and open world), staff mini-bosses, any cap enforced at a damage door. Files:
  `src/magic/effects.js:applySpell:472-475` (one `sinks.hurt` per Damage Health effect), `src/systems/sifrit/sifritLaw.js:sifritTitanDamage:41`
  and `guardSifritHealth:49-65` (2% of max per write), `src/characters/eliteFoes.js:staffBossHit:209-210`
  (1% / fighters per write), doors `src/scenes/dungeonContext.js:damageFoe:6983`, `src/characters/exteriorFoes.js:damageFoe:556-560,614`.
- Root cause: every cap limits one call of the door, and the Spell Maker allows three (duplicate) Damage Health effects,
  each delivered as its own call. Guarding her `health` property does not help: each effect is a separate write.
- Expected: a cap bounds what one blow or one cast can take. Actual: a three-effect spell takes three caps per cast;
  at castRate 2.0 (0.35 s repeat) that is 8.57 capped writes a second.
- Numbers (`tools/combatAudit/xvMagicBosses.mjs` s4, L30, WIL-50 saves, solo): court Sifrit (cap 86) with a
  13-sp triple (1-2 + 99-100 per 20 lv, 101 per effect) 31 casts = 10.5 s, single-effect 93 casts = 32.2 s; no-save
  best case 17 casts = 5.60 s. Open-world Sifrit (cap 43 after x0.5) triple 22.4 s vs single 67.9 s. Staff boss
  Daedra Lord x10 (1660 HP, cap 17 after x0.1) triple 1-2 + 99-100 per 10 lv (27 sp) 19.6 s vs single 58.8 s. The
  melee reference (ENM-07, SIM-01) is 60-129 s; a 13-27 sp spell cuts every capped boss to a third of a single-effect
  caster's time.
- Reproduction: `node tools/combatAudit/xvMagicBosses.mjs`; in game, a three-effect Damage Health spell on Sifrit.
- Fix: cap per cast instance (sum a bundle's damage on one target before the door, or key the cap by a cast id that
  `applySpell` passes in its `hurt` options), or move the bosses to the per-fighter-second budget SIM-01 proposes,
  which is immune to how the damage is split. Regression risk: medium (every damage door; DoT rounds and riders must
  keep their own ids).
- Verified: script (production `applySpell` + the caps; the door arithmetic is restated from the cited lines, not
  run inside the hosts); not run in the browser. Same family as SIM-01/ENM-07; independent of ENM-06.
- Source: cross-validation of external spec B (bug 11) and spec A (s3.4 item 1), 2026-11-30.

**ENM-17 (Info) - Sifrit's "magic" zones lose their flag on the way to the player, and nothing would read it.**
- Systems: Sifrit court script (Void, Twist, Twisted Iron). Files: `src/systems/sifrit/sifritDirector.js:158`
  (`deps.hurt(l.z.dmg, !!l.z.magic)`), `src/scenes/worldModes.js:9782` (`hurt: (share) => hurtPlayer(...)`),
  `src/characters/playerEntity.js:hurtPlayer:181` (options `bypassShield`, `spare` only), zones `sifritScript.js:54,116,150-151`.
- Root cause: the director's typedef promises a magic flag; the host drops it and `hurtPlayer` has no magic arm.
- Expected: magic zones honour spell resistance/reflection or at least a magic-damage rule. Actual: every zone is a
  raw share of max health through the physical door (dodge evasion only on foe blows, damage mods, shield pool).
- Fix: decide the rule first (for example a resist roll via `savingThrow` with the Magic element) and pass the flag;
  passing `{ magic }` alone changes nothing. Regression risk: low. Verified: code read. Numbers: none (no effect today).
- Source: cross-validation of external spec B (bug 11), 2026-11-30.

**ENM-18 (Low) - Staff bosses and wild/elite foes can be pacified (language or Pacify/Charm spells).**
- Systems: staff events, raids, wild elites. Files: `src/characters/eliteFoes.js:promoteStaffBoss:216-238`,
  `promoteEliteFoe:51`; sway gates `src/magic/effects.js:754`, `src/magic/hostMagic.js:602`,
  `src/combat/hostCombat.js:tryLanguagePacification:459`.
- Root cause: only the relay gate stand-in (`gateBoss.js:61-63`, "every sway path ... must refuse a target with
  `pacifyImmune`"), arena bout fighters and flagged POI foes set `pacifyImmune`.
- Expected: a boss cannot be talked or charmed out of its fight. Actual: a staff boss over Daedra Lord, Ancient Lich or
  Orc Warlord has a language skill (9 / 1 / 4) and a pacify group, so a sheathed approach with the right language or a
  Calm spell makes it idle until struck; Enchanter Beguile refunds its cost on a pacify. Sifrit has neither (language
  -1, group 0) and is unaffected.
- Reproduction: code read plus a node check of `enemyLanguageSkill` / `enemyGroupOf` for ids 31, 33, 24, 3072.
- Fix: set `entity.pacifyImmune = true` in `promoteStaffBoss` (and in `promoteEliteFoe` if elites should not be swayed).
  Regression risk: low. Verified: code read + node check; not run in the browser.
- Source: cross-validation of external spec B (bug 12), 2026-11-30.

**ENM-19 (Low, DFU parity) - Enemy spells are priced with the local player's magic skills.**
- Systems: every casting enemy. File: `src/characters/enemyCasting.js:castEnemySpell:115`
  (`calculateCastCost(spell, playerEntity, { portMods: false })`); casting gate `magicka > 0` (`:20,33`).
- Root cause: DFU's default (`EntityEffectManager.cs:322-324`, `UsePlayerCharacterSkillsForEnemyMagicCost`), kept.
- Expected: an enemy's magicka lasts a set number of casts. Actual: it scales inversely with the player's skill: an
  enemy Fireball costs 70 / 47 / 27 / 7 sp against a player with Destruction 25 / 50 / 75 / 100, so a Destruction-100
  player faces up to 10x the casts of a novice; offline past 110 every enemy spell costs the 5-sp floor (MAG-17). Online
  it is the foe runner's skills, so the same foe casts more or less depending on who hosts it.
- Reproduction: `node tools/combatAudit/xvMagicBosses.mjs` s3 (price column). Fix: price with the caster's skills
  (spec A's `calculateCastCost(spell, f.entity, ...)`), after checking monsters carry sane skill rows, or with a fixed
  reference skill. Regression risk: low-medium (enemy casting frequency changes everywhere).
- Verified: script (price) + code read (DFU default). Source: cross-validation of external spec A (s3.3 item 1), 2026-11-30.

## 6. Hook points for other investigators
- Enemy -> player blow tail (MEL/STA): `formulas.js:388-410` (`damageScale`, `foeDamageMult`, mentor taken mult,
  `blowTaken`, racial guard), `effects.js:304-312` for spells.
- Net bounds (NET): `src/net/foeBounds.js` uses its own copies of elite/wild/champion constants (`:10-31`); the
  elite-dungeon 7x and super 9x are covered only via the loose dungeon bound.
- Party scaling doors (NET): `exteriorFoes.js:533-541,610`, `dungeonContext.js:6801-6814,6983`.

## 7. Verification status
- enemies.csv / enemy_variants.csv / bosses.csv regenerated on 66b316864 with `--n 600` (13 s).
- Not run in the browser: ENM-05 wild-dungeon `_kind`, ENM-06 court room-foe status, ENM-09/10 (code-read).
- DEX encounter tables not analysed (the native-pool tables use classic `ENCOUNTER_TABLES`).
