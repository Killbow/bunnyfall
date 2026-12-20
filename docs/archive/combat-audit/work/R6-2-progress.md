# R6.2 progress: retire legacy weapon techniques; their item lines become passives

Branch `combat/r6-2-techniques`, base `combat/integration` `7a6f32a8ee` (R0-R5). Before-numbers come from the same commit
(`C:/Users/emanu/Documents/Codex/bf-integration`). Decisions: D14a (retired on every weapon, equal-budget passive),
D14c (no +20% preview factor). Closes ABL-15, ABL-16 (for item techniques), RNG-03, RNG-13, ABL-17; MEL-11 needs no
change here (no legacy technique ever set a tempo; ability tempo is R6.1's).

## Done

- `src/combat/techniques.js`: `techniqueInHand` answers only a martial path signature; item lines never answer the key
  (online or offline). `LADDER_OFF_TEXT` and `GAUNTLETS_TEXT` gone; cooldown slots are `sig:<path>` only, an old save's
  retired slot (`volley`, ...) is passed over on restore. A rain use tallies Archery once (RNG-13).
- `src/items/lootRarity.js`: `rollTechniqueLine` adds no line but draws exactly what it drew before (chance, id, value),
  so every later draw at a seeded door is unchanged (checked: 40 seeded pieces, base 14 lines / branch 0, next three
  draws identical). The card shows `<Name>: +N% damage` (`affixLine`), `techniqueDetail` the retired note;
  `techniqueCardView` and `src/ui/techniqueCard.js` are gone (the inventory card no longer draws a technique box).
- `src/items/techniqueLegacy.js` (new leaf): `TECHNIQUE_PASSIVE` table (12 techniques x 3 bands, gain at both band ends,
  linear between), `techniqueLinePct` (0 on a Royal Ballista), `techniqueLineLabel`.
- `src/items/lootPowers.js`: `techniquePassivePctOf` reads the striking piece's line (bare hands: worn Gauntlets) into
  `lootBlow` (`blowRoom(pct, 'loot')`, gear category); asleep in duels, never on players.
- `src/combat/formulas.js`: the `formulas.preview-physical` x1.20 term is removed (ABL-15, D14c); `racialIdentity.js`
  keeps its gate for the racial guard, pace and accuracy stance only (comment).
- Kept: `weaponRig.js` legacy/ability busy weaving, the `WeaponTechnique` key, HUD chip, touch/pad buttons and
  `technique/` shafts and FX: martial signatures still use them (see Decisions needed). No hotbar entry type ever held a
  technique (`quickslots.js savedHotbarEntry` drops unknown types already), so nothing to clear on load.
- Text: `charsheet.js` martial key line, `tutorialCatalogue.js` combat page; `locales/en/Port_Strings.csv` edited by
  hand (`l10nExtract.mjs` exits early on main's `sifritArenaHost.js:16`, unrelated).

## Measurement (tools/combatAudit/techniqueGain.mjs, techniquePeriods.mjs)

Sustained gain = (B - 1) x T / C. B = (mult x hits + wounded x 0.5) x min(0.97, 0.75 + toHit) / 0.75; T = production
plain attack period of the family's reference weapon (level-30 reference build): bow 1.3875, longsword 0.8333,
shortsword 0.7292, war axe 0.9792, mace 0.875, bare 0.6875 s; C = cooldown. Volley counts all 6 arrows on the aimed foe.

| Technique | magic 5-15 | rare 15-30 | legendary 30-50 |
|---|---|---|---|
| Volley | 18.6-21.3 | 21.3-25.2 | 25.2-30.4 |
| Piercing Shot | 3.6-5.3 | 5.3-7.8 | 7.8-11.1 |
| Leap Strike | 6.0-7.2 | 7.2-9.1 | 9.1-11.5 |
| Whirlwind | 2.2-3.2 | 3.2-4.7 | 4.7-6.7 |
| Shadowstep | 4.8-6.1 | 6.1-7.9 | 7.9-10.4 |
| Lunge | 3.5-4.7 | 4.7-6.5 | 6.5-8.9 |
| Cleave | 5.6-7.1 | 7.1-9.5 | 9.5-12.6 |
| Headsman's Chop | 10.9-12.3 | 12.3-14.3 | 14.3-17.0 |
| Ground Slam | 1.0-1.8 | 1.8-3.0 | 3.0-4.5 |
| Skull Crack | 10.3-12.1 | 12.1-14.8 | 14.8-18.4 |
| Flying Kick | 5.0-6.1 | 6.1-7.8 | 7.8-10.1 |
| Haymaker | 11.0-12.8 | 12.8-15.5 | 15.5-19.0 |

## Acceptance

- `itemProgression.mjs` case techniqueLegacy: worst 0.30% off the measured gain (Ground Slam magic 5), through the
  table, the card's pct and the live `techniquePassivePctOf`: within 5%.
- `eqpProbes.mjs` `R6.2-legacy-lines`: 72 pieces (12 x 3 bands x both ends), itemFindings 0, judgeSave (law 18) 0 -
  identical on the base tree. No law file touched, no `ITEM_LAW_VERSION` bump.
- `ballistaBurst.mjs`: no technique in hand on a ballista or a bow with a Volley line; ballista line -> +0%, bow
  Volley 20 -> +22.55%; all cases PASS.
- `maxHitChain.mjs --online`: the key with a Skull Crack 50 mace finds no technique; Blackjack (martial) rows
  unchanged; new row: the line as a passive x1.06 of the plain swing (the gear step is small under Blunt mastery +80%,
  the R3 composite bends).
- `staProbes.mjs` `ABL-technique-reload`: old save {volley 9, pierce 999, sig:woodsman 999, sig:brawler 6} -> retired
  waits 0 and not saved again; signatures 14 (cap) / 6.
- golden, lint, types, budget, routes, codex: see the PR body.

## Decisions needed

- Martial path signatures run on the same runner and key and are kept (the plan says `martial-*` cards unchanged and
  "plain swings and martial paths" remain when abilities are off). If the owner wants them retired too, it is a
  follow-up: they would leave the key and `weaponRig.js` weaving (ABL-16 analogue for signatures).
- Volley's passive counts all six arrows on one foe (the line's whole budget), so it is the largest (up to +30%).
  Counting only arrows that land on one body would make it near 0.
- `docs/archive/combat-audit/data/mastery_abilities.csv` not regenerated (new legacy-row columns from `abilityCatalogue.mjs`);
  R6.1 changes ability rows in the same file, so regenerate after both merge.
