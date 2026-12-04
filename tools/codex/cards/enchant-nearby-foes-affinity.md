---
slug: enchant-nearby-foes-affinity
title: "Enchantments Near Foes: Extra Spell Points and Bad Reactions From"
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
  - "`computeEnchantmentMods` caps stacked `ExtraSpellPts` at `extraSpellPointsCap(level) = Math.min(600, 150 + 10 * level)` (`src/combat/balance/items.js`), preserves Darkness/Light `_mageryModifier`, runs after `computeEntityMods` on equip swaps, and expires self-cast combat buffs whose `castPaidSp > maxMagicka` only when an equip swap lowers `maxMagicka` (leaving ambient `Near X` drops and unrelated weapon swaps intact)."
traps:
  - "A caller of `nearbyFoes` that wants only hostiles must filter `team` itself, as `artifactEffects.js` and `anyNearbyOfAffinity` do; the list includes allies."
dfu:
  - Assets/Scripts/Game/MagicAndEffects/Effects/Enchanting/ExtraSpellPts.cs
tags:
  - enchantments
  - magic
  - necromancy
---

# Enchantments Near Foes

Fix plan S1.8 (MAG-21). Extra Spell Points "near undead" and its siblings read the foes around the player, and before
the fix so did the player's own necromancy minions: a Skeletal Warrior minion standing by kept +75 max magicka on all the
time. Bad Reactions From shares the helper. Both now count only foes that are hostile and not spared.
