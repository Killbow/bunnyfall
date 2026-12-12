---
slug: weapon-technique-roster-and-affix-line
title: "Technique Roster, Affix Line, and Item Validation (retired, lines are passives)"
domain: items
kind: subcard
parent: weapon-techniques-overview
files:
  - src/combat/technique/techniqueRoster.js
  - src/items/lootRarity.js
  - src/items/techniqueLegacy.js
  - src/items/lootPowers.js
  - src/items/rarityTier.js
  - src/items/itemLaw.js
  - src/characters/testRoom.js
  - tools/combatAudit/techniqueGain.mjs
  - tools/combatAudit/techniquePeriods.mjs
routes: []
tables: []
replacesBible:
  - "05-Combat/Weapon-Techniques.md"
related:
  - weapon-techniques-overview
  - economy-ledger-and-item-judge
  - integrity-item-law-holds-and-wealth-budget
invariants:
  - "RETIRED (R6.2, D14a). `techniquePass` adds no line, but still draws what it drew when it rolled one (`TECHNIQUE_PER_MILLE` chance 120/300/450, then the id and value), so the later pieces of a seeded loot roll are unchanged."
  - "The item validation rules still recognize the line: `TECHNIQUE_BANDS` `[5, 15]`, `[15, 30]`, `[30, 50]`; at most one per piece, placed last among the piece's own lines and before gem lines; `AFFIX_WORTH.technique` 30. No `ITEM_LAW_VERSION` bump."
  - "`TECHNIQUE_PASSIVE` holds each id's gain at both ends of each band; a value between the ends is read off the straight line between them. `techniqueLinePct` is 0 on a Royal Ballista."
  - "The card shows `<Name>: +N% damage` with no band (`affixLine`); `techniqueDetail` is the retired note."
traps:
  - "Changing a technique's base, cooldown or band changes nothing now; the passive table is fixed. Regenerate it with `techniquePeriods.mjs --table` only on purpose."
  - "`techniqueFamily` resolves RRI weapon classes even when RRI is off, so old lines are not flagged."
dfu: []
tags:
  - techniques
  - loot
  - affix
  - item-law
  - retired
---

`src/combat/technique/techniqueRoster.js` keeps the twelve technique rows (`volley`, `pierce`, `leap`, `whirlwind`, `shadowstep`, `lunge`, `cleave`, `execute`, `slam`, `crush`, `kick`, `haymaker`) because item validation, the reforge, and the passive conversion read them.

## The passive

`src/items/techniqueLegacy.js` turns a line into `+N% damage`. N is the sustained gain measured by `tools/combatAudit/techniqueGain.mjs`: one target, the family's reference weapon attacking back to back (period from the live attack timing, `techniquePeriods.mjs`), one attack per cooldown replaced by the technique (multiplier x hits, the wounded bonus of Headsman's Chop at half health, the to-hit bonus over a 75% plain hit). `lootPowers.js techniquePassivePctOf` reads the line on the striking piece (bare hands: the worn Gauntlets) into `lootBlow`.

Volley counts all six arrows on the aimed enemy, so it converts to the largest passive (+18.6% to +30.4%), and Ground Slam converts to the smallest (+1.0% to +4.5%).
