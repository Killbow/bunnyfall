---
slug: enchant-armor-value-signs
title: "Enchantment Armour Value Channels: Strengthens, Weakens, Bad Reactions"
domain: combat
kind: subcard
parent: item-maker-identified-rare-keeps-and-curse-lift
files:
  - src/magic/enchantments.js
  - src/combat/formulas.js
  - src/combat/pcaao.js
  - src/characters/entityMods.js
routes: []
tables: []
replacesBible: []
related:
  - item-maker-identified-rare-keeps-and-curse-lift
invariants:
  - "`increasedArmorMod` is a min-set (StrengthensArmor -5) and `decreasedArmorMod` a max-set (WeakensArmor +5), as `DaggerfallEntity.cs:400-418`: repeats never stack."
  - "BadReactionsFrom passes -5 to the decreased channel, which the max-set ignores, so only its -5 `chanceToHitMod` (the wearer's own to-hit) applies."
  - "`enchantArmorMod` (inc + dec) adds to the attacker's chance to hit the wearer in the stock core (`formulas.js`); a negative value makes the wearer harder to hit."
traps:
  - "PCAAO's `pcaaoArmorToHit` must use the same sign as the stock core; until fix plan S3a.5 it subtracts the enchant mod, which flips all three effects under PCAAO, the default core."
dfu:
  - Assets/Scripts/Game/Entities/DaggerfallEntity.cs
tags:
  - enchantments
  - armour
  - combat
---

# Enchantment Armour Value Channels

Fix plan S1.5 (EQP-14). Classic armour enchantments write two channels on the wearer's fold: StrengthensArmor lowers the
increased channel to -5, WeakensArmor raises the decreased channel to +5. Before the fix the decreased channel was a
min-set like the other, so WeakensArmor (a side effect worth 700 points) did nothing, and BadReactionsFrom's -5 made
the wearer harder to hit. Now WeakensArmor makes the wearer 5 points easier to hit, and BadReactionsFrom only lowers
the wearer's own chance to hit while those foes are near.
