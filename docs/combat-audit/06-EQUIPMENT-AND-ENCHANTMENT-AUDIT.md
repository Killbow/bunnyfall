# 06 - Equipment and enchantment audit

Audited tree: `main` @ 66b316864. Evidence: `work/EQP-equipment.md` (pipeline, caps, ladder, 12 findings), probe
`node tools/combatAudit/eqpProbes.mjs` (prints PASS while a defect is present, FIXED after; 8 of 8 reproduce).
Data (generated from the live tables by `itemDatasets.mjs` / `itemProgression.mjs`): `weapons.csv` (21), `materials.csv`
(27), `rarity_quality.csv` (14), `equipment_modifiers.csv` (166 affix kinds x tiers, gem lines, Legendary / Gilded /
Aetheric records), `enchantments.csv` (175 Item Maker rows), `sigil_sets.csv` (70), `item_progression.csv`.

## 1. How an item reaches a blow

| Layer | Field | Code | Cap |
|---|---|---|---|
| Template roll | `templateIndex`, `craftMods.h` | `weapons.js:189-191` (`hardened` scales min and max by `1 + h/100`) | **none; `h` not validated** (EQP-01) |
| Roll mods | affix `damage` % + gem lines; heirloom 5%/gen | `entityMods.js:75`, `lootRarity.js:1686`, `heirloom.js:108` | affix <= 40, gems <= 25 per piece; outside every blow ceiling (EQP-04) |
| Flats | material (-1..+6), STR from gear stat lines | `formulas.js:86, 239-240` | STR 100 (+10) |
| Blow registries | sigil, sets, loot powers (+ flat elemental adds after the ceiling) | `sigil.js:122`, `sigilSetPowers.js:137/172`, `lootPowers.js:135/160` | per registry 12 / 200 / 240 |
| Strikes payloads | `enchantments[]` | `enchantments.js:426` | PotentVs +5; **VampiricEffect heals 100% of the blow** (EQP-02) |
| Strike listeners | affix leech (<= 10%), echo (repeat whole blow), quake/chain/dragonfire splash | `lootPowers.js:165-179` | after the ceiling (EQP-04) |
| Entity folds | armour points, stats, skills, resist, magicka | `computeEntityMods` (`entityMods.js:37`), refreshed on every equip change and magic round | resist: rolled lines 45; **aetheric, set and race resist uncapped** (EQP-03) |

Verified clean: no bonus survives unequip, no cache older than one magic round, no double fold of one piece; reforge,
hone, imbue and imprint refuse worn pieces; socketing a worn piece notifies the equip change (EQP 1b, "Checked, no
defect found").

## 2. Materials, rarity, quality

- Materials (damage / to-hit): iron -1 / -10 ... daedric +6 / +60 classic; PCAAO uses `material x2 + 2` to hit. Armour
  value: leather 3, chain 6, plate 7..21 (iron..daedric), each point = 5 hit-chance points classic, a % reduction row in
  PCAAO. Daedric enchant power x3, condition x8.
- Rarity bands (magic / rare / legendary): damage 5-12 / 10-25 / 20-40%; armour 3-6 / 6-12 / 12-20 points; stats
  2-5 / 5-10 / 10-15; skills 5-10 / 10-20 / 20-30; resist 10-20 / 20-35 / 35-50; leech 2-4 / 4-7 / 7-10; thorns
  1-3 / 3-6 / 6-10. Lines: magic 1-2, rare 3-4 (+1 kept curse), legendary record lines + 10% Exalted line. Sockets: rare
  15%, legendary 30%, weapons 1-3 by hands. Crafted: Fine x1.15 condition, Superior = magic, Masterwork = rare or three
  chosen legendary-band lines; `craftMods` h/t/l/a each +-20 (+-40 craftwork).
- Seven rungs: common, magic, rare, legendary, aetheric, artifact, gilded. `validAffix` rejects values above the
  legendary band for rolled lines.

## 3. Progression ladder (Dai-katana, average per swing, neutral target, measured)

| Step | Per swing | x vs iron | What it adds |
|---|---|---|---|
| Iron, common | 11.0 | 1.00 | template 3-21, material -1 |
| Daedric | 18.0 | 1.64 | +6 flat |
| + STR 100 from gear stat lines | 28.0 | 2.55 | +10 flat |
| + Legendary damage 38% | 32.1 | 2.91 | roll x1.38 |
| + 3 perfect gems (cap 25%) | 35.1 | 3.19 | |
| + heirloom gen 5 | 39.5 | 3.59 | roll x1.25 |
| + melee rework row | **44.2** | **4.02** | item-side ceiling before blow mods |
| + firmament 50, mastery 80, martial 40 | 167.1 | 15.2 | non-item registries |
| + sets 200, loot 240 at their caps (conditional lines) | **1,704.6** | **155** | x43.18 composite |
| forged `craftMods.h` 1000 on the heirloom step | 318.0 pre-blow | 28.9 | EQP-01 |

Defence (chest, hit-chance points removed from an enemy swing, classic scale): leather 15, iron plate 35, daedric 105,
crafted daedric h+40 145, + legendary line 165, + heirloom 175, + set 180; forged h 1000: 1,155.

**Where the compounding is.** Quality x rarity x upgrade do not compound with each other (quality picks the tier,
upgrade moves material). The flats dominate low rolls, so the whole item roll stack is only x1.58. The multiplication
is **rarity rolls x blow registries**: three item-derived registries (sigil 1.12, sets 3.0, loot 3.4) give x11.4 on top
of x4.0 pre-blow = **x45.9 from items alone**, x155 with the non-item registries. The uncapped tail is echo (+10-12%
expected) and VampiricEffect.

**Does gear invalidate other progression?** At the opt tier of `benchmarks.mjs` the composed item + registry layers
(x4.67: items x1.41 times registries x3.31) are larger than everything skill, stats and level add between L15 and
L30 (x2.2 for a Claymore, 15.7 -> 35.1 DPS). Gear and
online registries are the progression; character growth is a minor term (see 11, section 1).

## 4. Findings

| ID | Severity | One line |
|---|---|---|
| EQP-01 | High | `craftMods` is undeclared, unchecked by item law and the account judge: forged `h:1000` passes `lawfulItem` and trades; Dai-katana max 21 -> 231, Daedric chest 21 -> 231, enchant power 2,100 -> 23,100. `heirloom` field undeclared too (01b). |
| EQP-02 | High | Retired Vampiric Effect "when strikes" is still sold by the Item Maker: heals 100% of the final blow, no `LEECH_CAP`, no player-target check; fits a Daedric two-hander or any Rare. |
| EQP-03 | High | Aetheric lines and sigil-set resist skip `RESIST_CAP` 45: one Ruhn's Gate-Shield (magic 50) = Magic immunity, pierce cannot break it (same root as STA-01). |
| EQP-04 | Medium | Item roll multipliers (affix + gems up to 63%, heirloom 25%, `craftMods.h` 40%) and after-blow procs (echo, dragonfire, PotentVs) sit outside `BLOW_MOST`. |
| EQP-05 | Medium | Imprints ignore the Legendary record's weapon list (dagger power Silent Death on a Dai-katana). |
| EQP-06 | Medium | A Rare out-stacks a Legendary: imprint + sockets + sigil + Item Maker powers + kept curse line. |
| EQP-07 | Medium | Armour points from affixes, heirlooms and sets show as armour rating but work at 1/5 (same root as STA-10). |
| EQP-08 | Low | Per-wearer caps are never shown; unidentified worn lines work silently. |
| EQP-09 | Medium | Classic artifacts bypass every Bunnyfall cap (Ring of Namira 100% / 200% thorns vs undead, lethal; Razor instant kill). |
| EQP-10 | Low | `REFORGES_MAX` is a counter clamp, never a limit. |
| EQP-11 | Info | Upgrade, temper, hone, reforge, imprint and imbue all run client-side. |
| EQP-12 | Medium | Sentinel, Nyx and Hoper's Hold legendaries are registered only in client code; the account worker flags them `legendary`, which becomes a hold on the character. |

## 5. Recommendations (detail in 13)

1. Declare `craftMods` and `heirloom` in `itemFields.js`, validate their ranges in item law, and have the judge compare
   them with the signed product record (EQP-01). This is the only item finding that lets a player exceed every design
   bound; fix first.
2. Remove Vampiric Effect from the Item Maker or route it through `LEECH_CAP` and the player-target guard (EQP-02).
3. Cap resist per element across all folds before the saving throw (EQP-03 with STA-01).
4. Move roll multipliers and after-blow procs inside one composite blow budget (EQP-04 with MEL-04).
5. Register the shop legendaries on the worker (EQP-12) before any judge enforcement is switched on.
6. In the reconstruction, give each item slot a power budget (section 2 of 13) so rarity sets *breadth* (more, varied
   lines) more than *height* (bigger percentages).
