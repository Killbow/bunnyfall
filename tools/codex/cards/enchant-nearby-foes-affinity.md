---
slug: enchant-nearby-foes-affinity
title: "Enchantments Near Enemies: Extra Spell Points and Bad Reactions From"
domain: magic
kind: subcard
parent: item-maker-identified-rare-keeps-and-curse-lift
files:
  - src/magic/enchantments.js
  - src/magic/hostEnchant.js
  - src/items/artifactEffects.js
routes: []
tables: []
replacesBible: []
related:
  - enchant-armor-value-signs
invariants:
  - "`createEnchantCtx` `nearbyFoes(range)` lists live foes within range with `mobileType`, `team` (`PlayerEnemy` unless set) and `spared` (`sparedByPlayer`)."
  - "`anyNearbyOfAffinity` counts a foe only when its team is not `PlayerAlly` and the player has not spared it, so Extra Spell Points near an affinity (+75 max magicka within 18 m) and Bad Reactions From (within 8 m) ignore the player's own minions, summons, thralls and allies."
  - "`computeEnchantmentMods` caps stacked `ExtraSpellPts` at `extraSpellPointsCap(level) = Math.min(600, 150 + 10 * level)` (`src/combat/balance/items.js`), preserves Darkness/Light `_mageryModifier`, and runs after `computeEntityMods` on equip swaps. When gear lowers `maxMagicka`, paid buffs keep running and magicka clamps to the new max."
traps:
  - "A caller of `nearbyFoes` that wants only hostiles must filter `team` itself, as `artifactEffects.js` and `anyNearbyOfAffinity` do; the list includes allies."
dfu:
  - Assets/Scripts/Game/MagicAndEffects/Effects/Enchanting/ExtraSpellPts.cs
tags:
  - enchantments
  - magic
  - necromancy
---

# Enchantments Near Enemies

Fix plan S1.8 (MAG-21). Extra Spell Points "near undead" and the related enchantments read the enemies around the player. Before
the fix they also counted the player's own necromancy minions, so a Skeletal Warrior minion nearby gave the player +75
max magicka all the time. Bad Reactions From shares the helper. Both now count only enemies that are hostile and not
spared.
