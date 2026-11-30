# EQP: Equipment, materials, itemization and item enchantments

Audited commit: **66b316864** (main, after the fast-forward from a7a848ee4; none of the item files cited here changed in
that range except `formulas.js` (+4 lines, re-read, line numbers below are from 66b316864) and the new `sentinelShop.js`).
Investigator: EQP. Status: **done** (phase 2). No production file changed.

Tools written (all read-only, import production modules):

| Script | What it does |
|---|---|
| `tools/combatAudit/itemDatasets.mjs` | Writes the six datasets below from the live tables. `node tools/combatAudit/itemDatasets.mjs` |
| `tools/combatAudit/itemProgression.mjs` | The itemization ladder (section 3), every roll enumerated. `--csv docs/combat-audit/data/item_progression.csv` |
| `tools/combatAudit/eqpProbes.mjs` | Reproduces EQP-01, 01b, 02, 03, 05, 06, 10, 12; prints PASS while the defect is present, FIXED after. |

Datasets (`docs/combat-audit/data/`): `weapons.csv` (21), `materials.csv` (27), `rarity_quality.csv` (14),
`equipment_modifiers.csv` (166: every affix kind x tier, every gem line x grade, every Legendary/Gilded/Aetheric record
with its power), `enchantments.csv` (175: every Item Maker row, cost, side effect, runtime effect), `sigil_sets.csv` (70),
`item_progression.csv`.

---

## 1. Item-power pipeline (item field -> fold -> combat consumer)

### 1a. Weapon blow, in order (stock core `src/combat/formulas.js:231 weaponAttackDamage`; PCAAO core mirrors it at `pcaao.js:334-350`)

| # | Layer | Source field | Code | Cap / ceiling |
|---|---|---|---|---|
| 1 | Template roll min..max | `templateIndex` (+ `craftMods.h`) | `weapons.js:189-191 itemMin/MaxDamage` (`hardened` scales min and max by `1+h/100`) | **none**; `h` not validated (EQP-01) |
| 2 | Roll mods (`weaponDamageMods`, `entityMods.js:75`) | | registry order: `lootRarity` affix, `projectLegacy` heirloom, `melee-steady` | **outside every blow ceiling** (EQP-04) |
| 2a | Affix `damage` % (+ gem `damage` lines) | `affixes[]` | `lootRarity.js:1686 affixWeaponDamage` via `readLines` (gem lines per piece capped at Rare max, `:1474-1486`) | affix <= 40 (`validAffix`), gems <= 25 per piece; no total |
| 2b | Heirloom | `heirloom.gen` | `heirloom.js:108 heirloomWeaponDamage` 5%/gen, gen <= 5 | 25% (field undeclared, EQP-01b) |
| 3 | + Strength `damageModifier`, + material `WEAPON_MATERIAL_MODIFIER` | live STR (gear stat lines fold here), `material` | `formulas.js:239-240`, table `formulas.js:86` [-1,0,0,1,2,3,3,4,5,6] | STR clamps at 100 (+10 flat) |
| 4 | `weaponBlowMods` (`entityMods.js:26`, opens a `blowRoom` ceiling) | | melee-rework row + family (MEL), sigil `sigil.js:122`, sets `sigilSetPowers.js:137/172`, loot `lootPowers.js:135/160`, firmament, mastery, martial | per registry `BLOW_TOPS` {sigil 12, sets 200, loot 240, firm 50, mastery 80, martial 40}; composite `BLOW_MOST` 43.18x. **melee-rework row/family never calls `blowRoom`** (MEL hook) |
| 4f | Flats inside `lootBlow` | elemental affix/gem lines, venom power | `lootPowers.js:141-151` | added after `blowRoom`, uncapped (<= 6 fire + 6 frost gem + 10 affix + 16 venom) |
| 5 | `blowTaken` / guards / mentor scales | | `formulas.js:~395-405` | GUARD side, not EQP |
| 6 | Strikes payloads (whole blows only) | `enchantments[]` | `formulas.js:410 -> enchantments.js:426 doItemEnchantmentPayloads` | PotentVs +5 flat, LowDamageVs -5, **VampiricEffect heals 100% of the final blow** (EQP-02), CastWhenStrikes spells, artifacts (Razor instant kill, Mace) |
| 7 | Strike listeners (after the blow) | | `lootPowers.js:165 lootStrike`: affix leech (`LEECH_CAP` 10%), echo (repeat whole blow, `:179`), quake/chain/dragonfire splash, flow/undertow stacks; `sigilSetPowers` set listeners | echo/dragonfire/splash land **after** the ceiling (EQP-04) |

### 1b. Entity folds (recomputed by `computeEntityMods`, `entityMods.js:37`)

Triggers: every equip/unequip (`equip.js:330 fireEquipChange`, batched by `oneEquipAct`), every magic round
(`worldTick.js:169`), Renown/duel/sigil changes (`onlineWorld.js:337/510/963/1600/1615`), path picks. Socketing a worn
piece calls `notifyEquipChange` (`reforge.js:278`); reforge/hone/imbue/imprint refuse worn pieces. **Verified: no stale
cache longer than one magic round; no bonus survives unequip** (equip table is the only source; `wornItems`,
`wornPieces`, `wornSetPieces`, `equippedEnchantedItems` all read `entity.equip.slots`).

| Fold | Code | Channels | Caps |
|---|---|---|---|
| `lootRarity` | `lootRarity.js:1613 affixFold` | armorParts (piece's own parts), stats, skills, resist, weight, standing, warmth, dry | rolled resist only: `RESIST_CAP` 45 minus non-rolled resist (`:1643-1645`). Stats saturate at `MAX_STAT_VALUE` in `liveStat` (`statMods.js:46`). Skills: `SKILL_HARD_CAP` 200 (STA) |
| `lootPowers` | `lootPowers.js:445 wardrobeFold` | climate, road, standing, hood skill | none needed |
| `sigilSets` | `sigilSetPowers.js:82 setFold` | armour every part, stats, skills, **resist (uncapped)**, magicka | none (EQP-03) |
| `projectLegacy` | `heirloom.js:93 legacyFold` | heirloom armour 2/gen, blessings | gen 5, blessing 9 |
| classic enchantments | `enchantments.js:482 computeEnchantmentMods` (own `_enchantMods`, refreshed on equip change and each magic round) | EnhancesSkill +15/row (stacks across rows and items), StrengthensArmor -5 (min-set), ExtraSpellPts +75 MP, weight +25/50% (max-set), AbsorbsSpells | none on EnhancesSkill |

### 1c. Per-wearer loot caps (all in `lootPowers.js:39-46`)

| Cap | Value | Applied at | Bypass channels found |
|---|---|---|---|
| `THORNS_CAP` | 10 per hit | `lootLanded :244` (affix thorns) | Malacath 4pc Spite 10-30% (own path, non-lethal), **Ring of Namira 100% / 200% vs undead, lethal** (`artifactEffects.js:213`, EQP-09) |
| `LEECH_CAP` | 10% | `lootStrike :169` (weapon affix + gem leech on the striking weapon) | **VampiricEffect 100%** (EQP-02); kill heals (rage 10%, sanctified 10%, undertow 10%) are separate |
| `FOCUS_CAP`/`SPELL_CUT_MOST` | 30 / 50 | `lootCastCost :354` | arcane paths (MAG) |
| `CAST_SPEED_CAP` | 30 | `lootCastSpeed :375` | |
| `POTENCY_CAP`/`SPELL_POWER_MOST` | 30 / 50 | `lootSpellPower :366` | |
| `WELLSPRING_CAP` | 10 | `lootKill :329` | |
| `RESIST_CAP` | 45 rolled per element | `affixFold :1640` | **Aetheric lines, sigil-set resist, race** (EQP-03) |
| `BLOW_TOPS.loot` | 240 | `lootBlow :160` | affix `damage`, gems, heirloom, echo, dragonfire (EQP-04) |
| `GUARD_TOPS.loot` | 55 | `lootDamageMod :267-273` (hex, bedrock, laststand) | bulwark -5/-6 flat, dawnward every 6th hit 0, evade 15%, unyielding 25%-of-max hit cap: all outside `GUARD_LEAST` (documented) |

---

## 2. Datasets (generated, see table at top)

Key numbers pulled from them:

- Weapons: Dai-katana 3-21 (avg 12) is the top melee roll; Crossbow 8-30 (avg 19); Dagger 1-6. Melee-rework rows
  (x1.00..x1.42, bows 1.34-1.60) apply to bows and crossbows too (they sit in `WEAPON_POWER`).
- Materials: damage mod Iron -1 .. Daedric +6, to-hit x10 (-10..+60); Daedric enchant power x3 (multiplier 2.0), condition
  x8 (12,800 for a weapon). Armour AV: Leather 3, Chain 6, plate 7/9/9/11/13/15/15/17/19/21 (Iron..Daedric); each AV point
  = 5 hit-chance points. Shields ignore material (AV 1-4).
- Rarity bands (magic / rare / legendary): damage 5-12 / 10-25 / 20-40 %, armour 3-6 / 6-12 / 12-20 points, stat 2-5 / 5-10 /
  10-15, skill 5-10 / 10-20 / 20-30, resist 10-20 / 20-35 / 35-50, leech 2-4 / 4-7 / 7-10, thorns 1-3 / 3-6 / 6-10.
  Counts: magic 1-2, rare 3-4 (+1 kept curse line), legendary record lines (+1 Exalted line in [mid,max], 10%).
  Sockets: Rare 15%, Legendary 30% (+weapon pass 12/25/40% first, 30/45% more), weapon sockets 1 short / 2 one-hand /
  3 two-hand. Crafted quality: Fine x1.15 condition, Superior = magic, Masterwork = rare or 3 chosen legendary-band lines;
  `craftMods` h/t/l/a each +-20 (+-40 craftwork).

---

## 3. Itemization progression (from `itemProgression.mjs`, average damage per swing, neutral target)

Dai-katana (123), Strength 50 unless stated. "roll" layers multiply only the template roll; flats then add; blow layers
multiply everything.

| Step | Per swing | x vs step 0 | Layer contributes |
|---|---|---|---|
| 0 Iron, common | 11.00 | 1.00 | template 3-21, material -1 |
| 1 Daedric | 18.00 | 1.64 | +6 flat, +60 to-hit |
| 2 + STR 100 from gear stat lines | 28.00 | 2.55 | +10 flat (`damageModifier`) |
| 3a Magic damage 12% (honed) | 28.95 | 2.63 | +0.95 |
| 3b Rare damage 25% | 30.63 | 2.78 | +2.63 |
| 3c Legendary damage 38% | 32.05 | 2.91 | +4.05 |
| 4 + 3 perfect diamonds (gem cap -> +25%) | 35.05 | 3.19 | +3.00 |
| 5 + Heirloom gen 5 (x1.25 roll) | 39.47 | 3.59 | +4.42 |
| 6 + melee-rework row x1.12 | **44.21** | **4.02** | item-side ceiling before blow mods |
| 6c alt: crafted Masterwork, h +40, damage 40 (+ rework) | 43.34 | 3.94 | crafted path |
| 6d alt: crafted Masterwork + heirloom | 49.28 | 4.48 | best legit pre-blow (heirloom allowed: no sigil) |
| 7 alt: step 4 + rework + weapon sigil 12 (no heirloom: sigil pieces cannot be heirlooms) | 43.97 | 4.00 | sigil x1.12 |
| 8 + firmament 50, mastery 80, martial 40 | 167.12 | 15.2 | non-item registries |
| 9 + sets 200, loot 240 at caps (conditional: unaware, execute, first hit, slayer, set procs) | **1704.58** | **155** | x43.18 composite |
| 10 + PotentVs | 1709.58 | 155 | +5 flat after the ceiling |
| X forged `craftMods.h` 1000 on step 5 | 318.03 (pre-blow) | 28.9 | EQP-01 |

Longsword (120): 8 -> 33.27 (step 6) -> 1303 (step 10). Defense, chest part, hit-chance points removed from an enemy swing:

| Step | Points | Layer |
|---|---|---|
| Leather / Iron / Daedric plate | 15 / 35 / 105 | AV x5 |
| Crafted Daedric h +20 / +40 | 125 / 145 | `hardArmour` (`armorMaterials.js:44`) |
| + legendary/masterwork armour line 20 | 165 | 1:1 points (EQP-07) |
| + heirloom gen 5 | 175 | 1:1 |
| + Malacath 2pc Ascendant | 180 | 1:1, every part |
| forged h 1000 Daedric | 1155 | EQP-01 |

Percentage guards at all registry caps keep 10.71% (`GUARD_LEAST`); item-derived share: loot 0.45 x sets 0.50 = 0.225.

**Exponential interactions.** Item layers are *additive inside the roll* (affix + gems share one sum) and multiplicative
across roll -> heirloom -> craftMods.h, but the flats (material +6, STR +10) dominate low rolls, so the whole item roll stack
is x1.58 (step 2 -> 6: 28 -> 44.2). The real multiplication is the blow stage: three item-derived registries (sigil 1.12,
sets 3.0, loot 3.4) give x11.4, times x4.02 pre-blow = **x45.9 from items alone**, x155 with the non-item registries. Quality
x rarity x upgrade do not compound with each other (quality only decides the tier; upgrade only moves material); the
compounding pair is **rarity roll x blow registries**, and the uncapped tail is echo (+10-12% expected) and VampiricEffect.

---

## 4. Findings

Severity scale: Critical / High / Medium / Low / Info. "Verified" = reproduced by `eqpProbes.mjs` or a node probe.

### EQP-01 - `craftMods` is unvalidated and multiplies base damage, armour and enchant power (High)
- Systems: item law, account judge, market/vault trades, weapon damage, armour, Item Maker.
- Where: `weapons.js:189 hardened`, `armorMaterials.js:44 hardArmour`, `enchanting.js:102 itemEnchantmentPower`; absent
  from `itemFields.js ITEM_FIELDS` and from `itemLaw.js:116 itemFindings`; `judge.js:170 judgeProducts` reads the signed
  product `record` but compares only template, material, quality and master lines (`:184-188`).
- Root cause: the signed product record carries the mods (`productRecord.js:53 modsOk`, `|v| <= CRAFTWORK_SWING` 40) but
  nothing compares `item.craftMods` with it, and an item without provenance may carry `craftMods` at all.
- Expected: `|h|,|t|,|l|,|a| <= 40`, only on a provenance piece, equal to `modsOf(record)`. Actual: any integer passes.
- Repro: `node tools/combatAudit/eqpProbes.mjs` -> `EQP-01 PASS findings=[] maxDamage 21 -> 231; Daedric chest AV 21 -> 231;
  enchant power 2100 -> 23100`. Pre-blow Dai-katana 39.5 -> 318 per swing (x8). `lawfulItem` passes, so the piece can be
  listed at the market (`market.js:225/333`) or put in a vault (`accountVault.js:93`).
- Fix: declare `craftMods: rec(v => keys h,t,l,a ints, |v| <= CRAFTWORK_SWING)` in `ITEM_FIELDS`; in `itemFindings` add
  'crafted' when `craftMods` is present without `provenance`; in `judgeProducts` compare `modsOf(row.record)` with the
  piece's mods (carry them in `provenances` like `l`). Bump `ITEM_LAW_VERSION`.
- Regression risk: low; legacy crafted pieces minted before `g` existed have no record mods: treat absent `g` as "no
  craftMods allowed" only for records at or after the mint version that introduced `g`.
- **EQP-01b (Low):** `heirloom` is also undeclared; a forged `{line, gen: 99}` passes (`gen` is clamped to 5 at read, so the
  ceiling is +25% roll and +10 armour points per part). Fix: declare it with `gen` 0..5 and `line` string.
- Verification: reproduced (node).

### EQP-02 - Item Maker Vampiric Effect "when strikes" is an uncapped 100% lifesteal (High)
- Systems: classic enchantments, sustain, LEECH_CAP.
- Where: `enchantments.js:281` (`entity.health = min(max, health + damage)`), catalogue `enchantmentCatalogue.js`
  `VampiricEffect: [2000, 1000]`, item-maker flag 1 (no WeaponOnly).
- Root cause: the Rare flavour was retired for balance (`lootRarity.js` RARE_FLAVOURS `retired: true`, card
  `balance-arc-reflection-leech-and-arcane-caps`), and affix leech was cut to `LEECH_CAP` 10, but the Item Maker still sells
  the same row, and the payload heals the full post-ceiling blow, without `healMine`, without `regenShare`, without the
  `target.isPlayer` guard every loot power has (only `target.warded`).
- Expected: total weapon lifesteal <= 10% of the blow (LEECH_CAP). Actual: 100%. At step 9 of the ladder one blow heals
  1,705 HP; at step 6 (no blow mods) 44 HP per swing.
- Access: Daedric Dai-katana power 2100 vs cost 1000 -> `enchant`; Steel (700) needs side effects (HealthLeech, SoulBound,
  ItemDeteriorates add budget); any identified Rare weapon enters the Item Maker through `rareKeeps` (EQP-06).
- Repro: `eqpProbes.mjs` -> `EQP-02 PASS item maker on Daedric Dai-katana: enchant cost 1000/2100; Rare flavour retired=true`.
- Fix (pick one): drop VampiricEffect from `powerTypes()` in the Item Maker (keep the payload for classic magic items), or
  route the heal through `healMine(entity, damage * min(LEECH_CAP, …)/100)` and refuse `target.isPlayer`.
- Regression risk: classic `item.magic` VampiricEffect items (law `REGULAR_MAGIC_TYPES`) would also be clamped if the payload
  changes; the catalogue change touches only new enchanting. Duels are unaffected (stub weapon carries no enchantments,
  `duelCombat.js:65`).
- Verification: reproduced (enchant decision + code read); live heal not run in a browser.

### EQP-03 - Item resist outside the rolled cap reaches spell immunity (High)
- Systems: resist folds, saving throw (`spellcast.js:56 savingChance`, immune at `saving >= 100`, pierce applied after).
- Where: `affixFold` counts only rolled-tier lines against `RESIST_CAP` (`lootRarity.js:1640-1645`); Aetheric/Gilded
  lines are "own" and uncapped; `setFold` adds set resist straight into `mods.resist` (`sigilSetPowers.js:96-114`).
  `validSetMarks` leaves Regalia values uncapped up to the legendary max (`aetheric.js:290`).
- Expected (`RESIST_CAP` comment): "rolled lines capped at 45 per element never make a body immune alone". Actual: one
  Ruhn's Gate-Shield (resist magic 50) -> immune to every Magic-flag spell, and spell pierce cannot break it.
- Numbers, best Aetheric piece per slot (one item per slot): fire 178 (helm 50, boots 43, shield 35, five Regalia 10s),
  magic 85 (helm 35 + shield 50; all magic lines but the helm sit on shields), poison 198, shock 148, frost 93; set folds at Ascendant: Ruhn fire 45, Coilscale frost 30, Starspun poison 30,
  Eltheric shock 30, Panoply all 15, Wyrd magic 15, Numidium magic/shock 10. Sentinel shop's Garrison Wall carries resist
  magic 40 and the Envoy's Signet 30; both are Legendary (a rolled tier), so together they are held at 45.
- Repro: `eqpProbes.mjs` -> `EQP-03 PASS Ruhn's Gate-Shield resist magic 50 -> savingChance {"immune":true,"chance":100}`.
- Fix: cap the *item* share of `entityResistMod` per element (rolled + own + set) at `RESIST_CAP`, e.g. clamp
  `mods.resist[el]` for the item folds after all folds run, or make the immunity test ignore item resist above 45.
- Regression risk: Medium; players already wearing Aetheric resist pieces lose immunity (balance-visible). STA owns racial
  and Firmament resist; coordinate.
- Verification: reproduced (node).

### EQP-04 - Item roll multipliers and post-ceiling procs sit outside `BLOW_MOST` (Medium)
- Systems: power ceiling (`powerCeiling.js`), `weaponDamageMods`, `lootStrike`.
- Where: `entityMods.js:75 weaponDamageMods` (no `openBlowCeiling`), `lootRarity.js:1686`, `heirloom.js:108`,
  `weapons.js:189`; post-ceiling `lootPowers.js:179` (echo repeats the whole blow), `:221 dragonfire` (+33% on Daedra),
  `:229 quake`, `formulas.js:410` PotentVs.
- Expected (cards `power-ceiling-overview`, `combat-formulas-and-power-ceiling`): composite damage bounded at 43.18x.
  Actual: the roll stage adds up to x2.04 (found Legendary 63% + heirloom) or x2.45 (crafted Masterwork h40 + damage 40 +
  heirloom) on the template roll, and echo adds +10% (+12% Sentinel "Standard Raised") expected damage after the ceiling;
  `tools/powerCeiling.mjs` lists none of these.
- Numbers: step 2 -> step 6 = 28.0 -> 44.2 (x1.58 per swing with flats); echo on a 1,705 blow = +170.5 expected.
- Fix: either register the roll stage as a `BLOW_TOPS.roll` entry (e.g. 100) with `blowRoom`, or document it as its own
  budget and add it to `tools/powerCeiling.mjs` and the cards. Echo: pass the repeat through `blowRoom(…,'loot')`.
- Regression risk: low if only documented; Medium if clamped (Legendary damage lines lose value).
- Verification: static + ladder script.

### EQP-05 - Imprint ignores the Legendary record's `templates` (Medium)
- Where: `lootCodex.js:115 imprintChoices` and `lootRarity.js:884 validImprint` test only `recordFitsGroup` + `powerFits`.
- Expected: a power keeps the record's weapon list (Nightwhisper/Silent Death: daggers, tanto, shortsword, wakizashi;
  Warp-Edge echo: broadsword, claymore, dai-katana). Actual: any Rare weapon of the group. Silent Death (+100% vs unaware)
  goes on a Long Bow or a Dai-katana; echo goes on anything.
- Repro: `eqpProbes.mjs` -> `EQP-05 PASS nightwhisper templates 113,114,116,117 on 123: findings=[]`.
- Fix: add `(!rec.templates || rec.templates.includes(item.templateIndex))` to both functions; bump `ITEM_LAW_VERSION`;
  grandfather existing imprints (law change would flag them).
- Regression risk: Low-Medium (existing imprinted pieces). Verification: reproduced.

### EQP-06 - A Rare out-stacks a Legendary: imprint + sockets + sigil + Item Maker + kept curse line (Medium, design)
- Where: `enchanting.js:72 rareKeeps` (identified Rare enters the Item Maker), `keptEnchantments` returns null for any
  `legendary` (incl. Masterwork); imprint is Rare-only; sockets Rare 15% (+weapon pass); `cursePiece` adds a 5th line kept
  after lifting; reforge chooses the line, hone sets it to the band top.
- Numbers (Daedric Dai-katana, STR 100, rework, per swing before blow mods): crafted Rare h40 + damage 25 + heirloom 45.9;
  found Legendary 38 + 3 gems + heirloom 44.2; found Rare + gems + sigil 42.3. The Rare then adds an imprinted power (any
  weapon power, EQP-05) and Item Maker Vampiric Effect + Potent Vs (+5 flat): `eqpProbes.mjs EQP-06 PASS enchant (2000/2100)`.
- Fix: decide the intended ladder; options: refuse the Item Maker for imprinted Rares, or let Legendaries into it with
  kept record rows. Regression risk: design-level.

### EQP-07 - Armour points from affixes/heirloom/sets are displayed as armour rating but work at 1/5 (Medium)
- Where: effect `formulas.js:186` (`armorValues[part] + entityArmorMod`, and `entityArmorMod = enchant - armorPoints`,
  `entityMods.js:64`), PCAAO `pcaao.js:217` (also 1:1); display `nativeInventory.js:154 armorLabelValue = (100-av)/5 +
  armorMod` and `entityMods.js:65 entityArmorDisplayMod = … + armorParts`.
- Expected: "+20 armor" on a tooltip and +20 on the paper doll mean what 20 AV of material means (100 hit-chance points).
  Actual: 20 hit-chance points (= 4 AV). A Daedric chest (AV 21) with a legendary "+20 armor" line shows 41 and works as 25.
- Fix: either scale `armorParts` by 5 in `entityArmorMod` / `entityArmorPoints` (a large defense buff, needs ENM/STA
  sign-off) or show `armorParts / 5` on the doll and word the line "+20 armour points (-20% to be hit)".
- Regression risk: High if the effect is scaled; none if only the display changes. Verification: static (code read).

### EQP-08 - Per-wearer caps are invisible; unidentified worn lines work silently (Low)
- Caps THORNS 10, LEECH 10, FOCUS 30, CAST_SPEED 30, POTENCY 30, WELLSPRING 10 are read only in `lootPowers.js`; no UI
  file references them (grep). Seven armour pieces at "6 thorns" display 42, deal 10.
- `affixFold` and `linesOf` fold lines of unidentified worn pieces (`wornItems` has no identified filter) while
  `rolledResistOf`/`lineComparison` filter identified: functional-but-undisplayed.
- Fix: a "capped at N" note on the stats page / tooltip totals; filter unidentified pieces or show their lines as "?".

### EQP-09 - Classic artifacts bypass every Bunnyfall cap (Medium, verify vs bosses in ENM)
- Ring of Namira (`artifactEffects.js:213`): reflects 100% (Daedra 50%, Undead 200%) of every hit taken, lethal, through
  the foe door or a raw `attacker.health -=`; no `paidBack` non-lethal rule, no `THORNS_CAP`.
- Mehrunes' Razor (`:77`): failed Magic save -> `strikesModulateDamage = target.health` (instant kill).
- Mace of Molag Bal: drains magicka into permanent-until-decay max magicka.
- Fix: route Namira through `paidBack` and `THORNS_CAP` (or a separate cap), and respect boss hit caps for the Razor.
  Verification: static; boss hit-cap interaction not run (hand to ENM/NET).

### EQP-10 - `REFORGES_MAX` is a counter clamp, not a limit (Low)
- `reforgeRefusal` (`reforge.js:100`) never reads the count; `reforgeAffix` clamps the stored count at 31 and keeps going.
  Flat price per reforge (card says "up to 31"). Combat effect nil (choice is deterministic), economy only.

### EQP-11 - Client-side mutations: upgrade, temper, hone, reforge, imprint, imbue (Info)
- `server-account/src/upgrade.js upgradeMaterial` debits metal and grants XP; the item itself is changed on the client.
  Offline reforge/hone/imprint/imbue are fully client-side. The item law validates the end state (bands, counts, material
  0..9), so "past max" values are refused, but material and line choice are client-trusted (within the friends-group trust
  model). No upgrade past Daedric is lawful.

### EQP-12 - Shop-only Legendary records are unknown to the account worker's item law (Medium, NET/judge)
- Sentinel gear (`items/sentinelShop.js:96`), Nyx gear (`world/wild/nyxShop.js:78`) and Hoper's Hold imprints
  (`world/wild/hopersHold.js:10`) call `registerLegendary` from client-only modules; `itemLaw.js` and the worker never
  import them. A bought Banner's Edge judged worker-side: `findings ["legendary"]`; a Rare imprinted with a Hoper's Hold
  power: `imprint`. `verdict.js:83` turns law findings into holds/strikes.
- Repro: `eqpProbes.mjs` -> `EQP-12 PASS record known=false, findings=["legendary"]`.
- Fix: move the shop records to a leaf rows file imported by `itemLaw.js` (as `LAW_ONLY` rows are), or side-effect import
  them there. Verification: node probe; not run against a live worker.
- Balance note (owner's call): the Sentinel envoy sells Daedric Legendaries for Garrison Tokens (donor currency) at or above
  drop power: Banner's Edge damage 30 + PotentVs + echo 12% (Warp-Edge drop: 10%), Garrison Wall bulwark 6 (drop: 5) and
  resist magic 40.

### Checked, no defect found
- Bonuses applied twice: `weaponDamageMods` runs once per swing per core; `affixWeaponDamage` reads only the striking
  weapon; leech reads only the striking weapon; `wornPowers` dedupes by power id; weapon powers fire only for the weapon
  that carries them (`blowPowers`, `lootPowers.js:127`).
- Slot stacking: rings/jewellery are never set pieces; one weapon per set counts (`sigilSets.js:301-308`); a Legendary
  power worn twice counts once. Ten jewellery slots do stack stat/skill/resist lines, bounded by STAT 100, skill 200 and
  EQP-03.
- Equip-for-proc swaps: Cast When Held removes its pinned effect on unequip (`enchantments.js:434`); free re-wear inside
  6 h is a condition bill only; Dawnward charges and Flow stacks persist across unequip but act only while worn.
- Upgrades past max: hone stops at the band top, imbue clamps to the new band, Exalted line in [mid,max], material <= 9.
- Duels: stub weapons carry only template, material and condition (`duelCombat.js:62-69`), so no item power reaches a duel.

## 5. Hook points for other investigators
- MEL: `melee-rework` blow mod and `melee-steady` roll floor are not inside `blowRoom`; registry order of
  `weaponDamageMods` decides whether `melee-steady` floors the affix-scaled roll or the raw one.
- STA: gear STR to 100 is worth +10 flat per swing (the largest single item layer at low tiers); EnhancesSkill +15 per row
  stacks with affix skill 30 per piece; race resist +30 with any 20 item resist -> immunity.
- ENM/NET: Ring of Namira and Razor vs boss hit caps; shop legendaries vs worker law (EQP-12).
- MAG: CastWhenStrikes spell payloads (Vampiric Touch, Energy Leech) on Item Maker weapons.
