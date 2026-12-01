---
slug: weapon-techniques-overview
title: "Weapon Techniques: Overview (retired in R6.2)"
domain: combat
kind: overview
parent: null
files:
  - src/combat/technique/techniqueRoster.js
  - src/combat/techniques.js
  - src/combat/technique/techniqueBlow.js
  - src/combat/technique/techniqueFx.js
  - src/items/lootRarity.js
  - src/items/techniqueLegacy.js
  - src/items/lootPowers.js
  - src/combat/weaponRig.js
  - src/ui/inputActions.js
routes: []
tables: []
replacesBible:
  - "05-Combat/Weapon-Techniques.md"
related:
  - weapon-technique-roster-and-affix-line
  - weapon-technique-runner-and-refusals
  - weapon-technique-blow-shafts-and-feel
  - martial-passives-signatures-and-riders
  - combat-formulas-and-power-ceiling
invariants:
  - "RETIRED (fix plan R6.2, owner decision D14a): no loot technique runs for anyone, online or offline. Abilities replace them."
  - "An old `{ id: 'technique', param, value }` line stays in the save and stays lawful (no item-law change); it reads as a passive `+N% damage` (`techniqueLegacy.js`) on its own piece's blows against foes, in the gear category."
  - "New drops never gain the line: `techniquePass` still draws its rolls (seeded doors keep every later piece) but adds nothing."
  - "R6.2b (M15) retired the martial signatures too: the `WeaponTechnique` key is hidden and unbound (keybinds v4) and `stepTechnique` is gone; `techniques.js` holds only the ability rig's aim and flight geometry."
traps:
  - "The technique blow shafts, flights and FX stay: the ability rig reuses them."
  - "Code identifiers such as `foeUnderLook` keep the legacy word; prose here says enemy."
dfu:
  - Assets/Scripts/Game/Formulas/FormulaHelper.cs
tags:
  - techniques
  - combat
  - affix
  - retired
---

Weapon techniques were active skills rolled as a single affix line on weapons and Gauntlets. Fix plan R6.2 (owner decision D14a) retired them for good on every weapon; combat abilities take their place.

## What remains

- **Item lines**: an existing technique line is a passive of equal budget. `src/items/techniqueLegacy.js` maps each technique and band to the technique's measured sustained gain (one plain attack replaced by the technique once per cooldown). `lootPowers.js lootBlow` adds it under the `loot` registry, which sits in the gear category of the offence composite. It sleeps in duels and never acts on players, like the technique did. A Royal Ballista line converts to nothing (it never took a technique).
- **The runner**: retired with the martial paths (R6.2b). An old save's `techniques` cooldown book is passed over.
- **Checks**: `itemProgression.mjs` case `techniqueLegacy` (every line within 5% of its measured gain), `eqpProbes.mjs` `R6.2-legacy-lines` (no law findings), `ballistaBurst.mjs` (no runner) and `maxHitChain.mjs --online` (no technique path).
