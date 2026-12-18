---
slug: hand-to-hand-gauntlet-powers
title: "Hand-to-Hand Gauntlet Powers and the Garrison Gauntlets"
domain: items
kind: subcard
parent: loot-arc-overview
files:
  - src/items/lootRarity.js
  - src/items/lootPowers.js
  - src/items/lawShopRows.js
  - src/net/sentinelLaw.js
  - tools/handToHandGear.test.mjs
routes: []
tables: []
replacesBible: []
related:
  - item-power-budget
  - loot-arc-legendary-powers-and-proc-caps
  - two-handed-second-power-and-floor
invariants:
  - "A power with `fists: true` works on bare-handed blows only: `blowPowers` keeps it when `weapon` is null and drops it otherwise, whatever piece carries it."
  - "`powerFits` lets a `fists` power onto gloves alone (Armor whose `SLOT_RULES` slot is `Gloves`), so it can be imprinted on Rare gauntlets and on nothing else."
  - "Fist Legendaries: `gauntlets-of-the-rose` (Open Hand), `iron-psalm` (flow, found among brutes) and `last-round` (execute, found among rogues), all on template 103."
  - "The Sentinel envoy's `garrison-gauntlets` (190 tokens, `SENTINEL_OFFERS`) carries a fists `quake`: 25% within 3 m, as Oathkeeper's Axe does for its blows."
traps:
  - "Gauntlets cannot take Cast When Strikes (WeaponOnly, the classic rule); the owner chose not to open it, because fists already lead plain-swing DPS."
  - "The numbers are placeholders awaiting the owner's review."
dfu: []
tags:
  - hand-to-hand
  - legendary
  - imprint
  - sentinel
---

# Hand-to-Hand Gauntlet Powers and the Garrison Gauntlets

A fist fighter's gauntlets are their weapon piece. Powers marked `fists` act like a weapon's own power for bare-handed
blows only, so they never boost a weapon worn with the same gloves. Three Legendary records carry them, all imprintable
on Rare gauntlets once found, and the Sentinel envoy sells one more, so hand-to-hand has an event piece like every
weapon skill.
