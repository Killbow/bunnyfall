---
slug: caverns-depth-tiers
title: "Caverns: Depth Tiers (Upper, Deep, Abyss), Society Seals and the Den Shaft"
domain: economy
kind: subcard
parent: caverns-mines-overview
files:
  - src/net/mine/mineTiers.js
  - src/net/mine/cavernLayout.js
  - src/net/mine/mineBrain.js
  - src/systems/mine/mineRopes.js
  - src/systems/mine/mineHost.js
  - src/systems/mine/mineClient.js
  - tools/mineTiers.test.mjs
related:
  - caverns-something-big-wakes
  - caverns-cavern-plan-and-shape
  - caverns-kit-ladder
  - caverns-vaskarra-the-ore-widow
  - caverns-mine-traits
invariants:
  - "A cavern's tiers are thirds of its regions (`tierOfRegion`): every cavern has Upper, Deep and Abyss, at least two Upper regions, and the last region in the Abyss. A dome is all Upper."
  - "The plan marks the plug into a tier's first region as its seal (`seal` 1 or 2 on the rock), and adds one more seal (2) in the den's tunnel, last among the rocks so older rock numbers hold (`MINE_CAVERN_PLAN` 3, relay world301)."
  - "A seal opens at once, with no stability cost and no noise, for a socket whose rung (`mk`) reaches `MINE_TIER_RUNG` (Iron braces for Deep, Rockbreaker for the Abyss), and then for everyone until the turnover. Any other swing is refused with `seal`. With `kitLadder` off, seals open to anyone."
  - "Vaskarra stays in everyone's reach: once the last Upper hall is reached, a shaft rope there (`mineDenShaft`, `mine:rope:shaft:<h>`) drops into the den."
  - "`MINE_TIER_LAW` adds creatures to waves and strays and multiplies wear for each tier, read from the state's section count (no plan is built per word)."
  - "`rocksOf` pads a state saved under an older plan with the newer plan's extra rocks at full hit points."
tags:
  - caverns
  - mining
---

A region's ores are at least its tier's band (`cavernZoneOres`): the Abyss always holds platinum, and a quarter of Abyss regions also hold the mine's rich ore. A rich mine's last region still holds its rich ore alone. A seal's hover plaque names the upgrade it needs, and its opening is said to everyone.
