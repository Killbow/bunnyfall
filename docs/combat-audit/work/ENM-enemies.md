# ENM: enemies, NPCs and encounter scaling

Audited commit: **66b316864** (main, fast-forwarded from a7a848ee4 mid-audit; every file:line below was re-read or
re-grepped on 66b316864). No production file was changed.

Tools written (diagnostic only, import production modules):

| Tool | Output |
|---|---|
| `tools/combatAudit/enemyDatasets.mjs [--n 600] [--vanilla]` | `docs/combat-audit/data/enemies.csv` (112 types x 5 encounter levels), `enemy_variants.csv` (13 multiplier variants x L1/L20/L40); `--vanilla` writes `*_vanilla.csv` (Meaner Monsters + PCAAO edit, no DEX) |
| `tools/combatAudit/enemyAnalysis.mjs` | cadence grid, encounter bands, native-pool medians, outliers, class growth (markdown to stdout) |
| `tools/combatAudit/bossDatasets.mjs` | `docs/combat-audit/data/bosses.csv` (149 rows: Sifrit x3 contexts, staff mini-boss, gate boss, serpent, Elite Breach lords, revenant ranks, raid leader, wild giant, Cromwark) |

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
| 120 | 21.2 | 25.6 | 32.4 | 45.0 | 73.5 | 98.3 | 4.6x |

### 2.2 The native encounter pool by level (classic tables; DEX swaps its own tables in at runtime)

| encL | n types | median HP | median incoming dps | median TTK s (plain kit) | median TTD s | median kill cost | ref HP |
|---|---|---|---|---|---|---|---|
| 1 | 34 | 19.5 | 1.6 | 7.5 | 23.5 | 43.0% | 40 |
| 10 | 50 | 64.9 | 2.8 | 11.3 | 38.8 | 27.2% | 115 |
| 20 | 44 | 99.6 | 2.7 | 7.7 | 76.7 | 10.3% | 210 |
| 30 | 44 | 115.4 | 1.7 | 6.7 | 181.7 | 3.4% | 310 |
| 40 | 44 | 139.0 | 2.0 | 7.7 | 208.0 | 3.7% | 410 |

Class enemies (mean of the 19 classic classes): HP 19 / 80 / 148 / 216 / 284 at L1/10/20/30/40; taken per attack
5.9 / 6.2 / 3.9 / 2.4 / 2.5; kill cost 50% / 35% / 11% / 5.5% / 6.6%. Their HP keeps pace with the player's (~0.7x
player HP) but their blows fall behind the player's armour (their gear material and STR do not rise with L).

### 2.3 Top and bottom of the roster (encounter level 40, plain kit)

| Monster | lvl | HP | spans | speed | swings/min | taken/attack | dps | TTD s | cost |
|---|---|---|---|---|---|---|---|---|---|
| Ancient Lich #33 | 21 | 147 | 100-130 | 100 | 66.7 | 18.5 | 20.5 | 20 | 72% |
| Daedra Lord #31 | 21 | 171 | 40-100 | 120 | 75.4 | 9.9 | 12.5 | 33 | 49% |
| Lich #32 | 20 | 131 | 80-110 | 80 | 52.1 | 16.2 | 14.1 | 29 | 31% |
| Ancient Vampire #30 | 20 | 139 | 25-60 | 120 | 73.6 | 5.3 | 6.5 | 63 | 16% |
| ... Goblin #256 | 2 | 15 | 4-15 | 30 | 31.9 | 0.44 | 0.23 | 1746 | 0.0% |
| Mudcrab #281, Scamp #288, Bat #260, Dog #267 | 1-5 | 11-18 | | | | 0.1-0.3 | 0.1-0.2 | >2000 | 0.0% |

### 2.4 Variant multipliers (from `enemy_variants.csv`, Daedra Lord #31 at L40, plain kit)

| variant | HP | dmg x | dps | TTD s |
|---|---|---|---|---|
| plain | 171 | 1 | 12.5 | 32.8 |
| champion / mighty / stalwart | 343 / 343 / 514 | 1.25 / 1.88 / 1.25 | 15.6 / 23.4 / 15.6 | 26 / 18 / 26 |
| elite overworld | 857 | 3 | 37.5 | 10.9 |
| elite-dungeon foe / elite in elite dungeon | 343 / 1200 | 2 / 4 | 25 / 50 | 16 / 8.2 |
| super foe / elite in super dungeon | 686 / 1543 | 2.5 / 4.5 | 31 / 56 | 13 / 7.3 |
| wild ring 1 / ring 4 | 857 / 1371 | 5 / 8 | 62 / 100 | 6.6 / 4.1 |
| **elite in wild ring 4** | **6856** | **24** | **300** | **1.4** |
| staff mini-boss (x10) | 1714 | 3 | 37.5 | 10.9 |

---

## 3. Player / enemy progression

- **Monsters stop at level ~21.** The highest classic monster is level 21 (Daedra Lord, Ancient Lich); from encounter
  level 17 the band is pinned to slots 14-19 (`encounters.js:72`), and the place offset reaches that from party level
  13 in a tier-18 dungeon. From L17 to the cap (45) the only enemy-side growth is (a) class-enemy level/HP,
  (b) the melee-timer speed-up of 2.1 (half of it driven by player level only), (c) multipliers by place
  (elite/wild/blight), none of which follow the player.
- **Player HP and power keep growing**: reference HP 210 -> 410 from L20 to L40 (plus Renown +3/level online and
  `matchedCombat`'s 44-128 dps at L30). Median kill cost of the native pool falls 43% (L1) -> 27% (L10) -> 10% (L20)
  -> 3.4% (L30) -> 3.7% (L40). With a rank-100 kit (x3-5 player dps) L30+ kill costs are ~1%.
- **Only four monsters stay dangerous past L20** (Ancient Lich, Daedra Lord, Lich, Ancient Vampire), and they do so
  mostly *because of* ENM-01: at L40 they attack 2-3.5x as often as at L1 (66-75 swings/min).
- **Low end is the hard end**: at L1, 18 of 34 native types cost >50% HP 1v1 (Giant lv10 174 HP 1756%, Werewolf
  1742%, Harpy 1217% - classic tables put level 8-10 monsters in slots 0-5, which levels 1-3 always draw from).
- **Party level** pulls a strong player down (lower median), never up: [5,40,40,40] -> 38, [3,20] -> 5.

---

## 4. Bosses

| Boss | Status | HP | Damage | Phases / mechanics | Party scaling | TTK (per player dps 14 / 35 / 55 / 110), solo |
|---|---|---|---|---|---|---|
| Sifrit, open world | on (staff, /spawn) | 4300 x players within 60 m (`sifritLaw.js:16`, `sifritDirector.js:131-134`) | x3 (staff) blows x4 (`SIFRIT_BLOW_X`) | scripted court moves, iron gate <35%, 1 summon / 22 s (max 3), spells x0.5 | HP x n; per-hit cap 1% max / fighters = **43 per hit** at any n | 307 / 123 / **110 / 110** s (cap = 39 dps) |
| Sifrit, her court | on (elite dungeons) | 4300 x n | same | same | HP x n **and** toughness 1+0.5(n-1) | n=1: 307/123/78/55; n=4: 768/307/195/98; n=8: 1382/553/352/176 |
| Sifrit, elite dungeon hall | on | 5375 | x4.8 | summons | toughness only | n=1: 384/154/98/55; n=4: 240/96/61/31 |
| Staff mini-boss (Daedra Lord x10) | on | 1700 (or exact hp up to 1e6) | x3, silver to hit, armour 10, spells x0.1 | 1 trait; no knockback | hit cap 1% / fighters | **104-121 s at every dps and every party size** |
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

---

## 5. Findings

Severity: High = wrong result in live content or a balance cliff players meet; Medium = noticeable imbalance;
Low = cosmetic, doc drift, dormant. "Verified" = measured with the production code by a tool above; "code-read" = read,
not run in the game.

### Combat balance

**ENM-01 (High) - Enemy attack rate scales with the player's level, up to 4.6x, with no cap.**
- Systems: every classic-motor enemy (melee), all hosts. `src/characters/enemyAttack.js:23-29 resetMeleeTimer`;
  fed `effectiveLevel(playerEntity)` at `exteriorFoes.js:370` (dungeon twin likewise).
- Root cause: DFU's `meleeTimer -= 50 x (level-10)` was tuned for DFU's level range; Bunnyfall's cap is 45 and the
  timer reaches 0 for low rolls from L40, so swing animation (3(115-speed)/980 s a frame) becomes the only limit.
- Expected: monster threat set by the monster. Actual: Daedra Lord 21.6 swings/min at L1 vs 75.4 at L40 (98 at L45 for
  Speed 120). The same monster's dps at L40 is 2-3.5x what its row says. This is the hidden reason the four
  Speed-100+ casters stay "hard" at L40 while everything else is trivial.
- Also: it reads the foe-runner's level, not the target's; a peer fighting my foe gets my cadence.
- Repro: `node tools/combatAudit/enemyAnalysis.mjs` (cadence grid). Verified (production `EnemyAttack`).
- Fix: clamp the level term, e.g. `min(playerLevel, 30)` (keeps DFU's curve inside 1-30), or drive it from the
  encounter/foe level; regression risk low (one function, shared DFRandom draw count unchanged).

**ENM-02 (High, progression) - Monsters never scale past level ~21; L20-45 content is trivial except multipliers.**
- `enemyEntity.js:117-121` (monster level/HP fixed), `encounters.js:72` (band pinned at slots 14-19 from L17).
- Evidence: native-pool kill cost 10.3% (L20) -> 3.4% (L30) -> 3.7% (L40) with a plain kit; L40 bottom of the roster
  costs 0.0% (Goblin 15 HP, Bat 11 HP still spawn: DEX monsters 256-290 are low-level). With matched rank-100 dps
  (44-128) every non-caster monster dies in 1-3 s.
- The only remaining difficulty knobs are discrete place multipliers (elite 5x, wild 5-8x) - see ENM-05 cliff.
- Fix (design): a monster level/HP curve keyed by encounter level (e.g. HP x (1 + 0.04 x max(0, encL - row.level)),
  damage via `damageScale`) applied in `applyProgressionScaling`, or reinstate the dormant `heroThreat`
  (`heroThreat.js`, still exported, unused at spawn). Risk: medium (net bounds `foeBounds.js` must widen).

**ENM-03 (Medium) - Low-level death traps from classic tables.** At encounter level 1-3, slots 0-5 are always drawn
(`encounters.js:71`), and several tables put level 8-10 monsters there (Giant #16, Werewolf #9, Harpy #13, Skeletal
Warrior #15, Orc Sergeant #12). Kill cost 1v1 at L1: 1756% / 1742% / 1217% / 803% / 521% (TTD 11.6-26 s). DFU
behaviour, but with no `markerTooStrong`-style guard for random draws (it guards placed markers only,
`dungeonEnemies.js:92,155-176`). DEX replaces the tables at runtime, so verify against DEX tables. Fix: apply
`markerTooStrong(level, encL)` to random draws too. Verified for classic tables; DEX tables not checked.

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

**ENM-07 (Medium, design) - Staff mini-boss and outdoor Sifrit ignore player power and party size.**
`staffBossHit = min(dmg, max(1, round(maxHP x 0.01 / fighters)))` (`eliteFoes.js:209-210`): every fighter needs
>=100 landed hits whatever their damage; TTK 104-121 s for 1-8 players at 14-110 dps (bosses.csv). With 8 fighters on
a x10 Orc Warlord (1140 HP) the cap is `round(1.4)=1` damage per hit. Sifrit outdoors: cap 43/hit -> max 39 dps per
fighter at 1.1 s swings; dps above that is wasted. Fix (design): cap per fighter-second (a bucket like the gate's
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
