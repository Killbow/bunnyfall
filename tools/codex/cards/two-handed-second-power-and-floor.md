---
slug: two-handed-second-power-and-floor
title: "Two-Handed Melee Weapons: Second Power and Minimum-Damage Floor"
domain: combat
kind: subcard
parent: pcaao-combat-overhaul-overview
files:
  - src/items/lootRarity.js
  - src/items/lootCodex.js
  - src/items/itemLaw.js
  - src/magic/enchanting.js
  - src/ui/hopersHold.js
  - src/characters/weapons.js
  - src/combat/balance/offence.js
  - src/systems/legacy/heirloom.js
  - tools/twoHandedWeapons.test.mjs
routes: []
tables: []
replacesBible: []
related:
  - item-power-budget
  - two-handed-cleave-once-per-swing
invariants:
  - "`holdsTwoPowers(item)` is true for a weapon whose `WEAPON_HANDS` entry is `Both` and whose skill is not Archery (staff, claymore, dai-katana, flail, warhammer, war axe)."
  - "Such a Rare keeps an imprint and Item Maker rows together: `imprintRefusal` does not answer `enchanted`, `imprintedPiece` is false, and the item law's `imprintEraFindings` and maker-row check skip the one-power rule. No law version step: the rule was relaxed."
  - "`itemMinDamage` adds `twoHandMinBonus` (`OFFENCE.TWO_HAND_MIN_BONUS` by material index, +0/+1/+2 for Iron-Silver, Elven-Adamantium, Ebony-Daedric) after craft hardness, never above `itemMaxDamage`. It applies to every wielder, enemies included."
  - "`heirloomDamagePct` counts the floor in the template roll, so it takes none of the `ROLL_MOST` room."
traps:
  - "The floor numbers are placeholders awaiting the owner's review."
  - "The Longsword and Claymore also keep the melee rework's player-only steady floor (`STEADY_FLOOR`), which reads the raised minimum."
dfu: []
tags:
  - two-handed
  - imprint
  - item-maker
  - damage
---

# Two-Handed Melee Weapons: Second Power and Minimum-Damage Floor

A two-hander gives up the off-hand piece that a dual wielder or a shield bearer enchants, so it carries both kinds of
power itself: a Rare two-hander takes a Legendary imprint and Item Maker rows in either order. Bows keep one.

Its minimum roll also rises with material (`TWO_HAND_MIN_BONUS`), which makes low rolls less punishing without raising
the maximum. Measured with the dual-wield probe: about +3 to 5% plain-swing DPS at Elven and above.
