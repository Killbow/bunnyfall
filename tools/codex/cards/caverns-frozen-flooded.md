---
slug: caverns-frozen-flooded
title: "Caverns: Frozen and Flooded"
domain: economy
kind: subcard
parent: caverns-mine-traits-hazards
files:
  - src/net/mine/mineHazards.js
  - src/net/mine/mineTraits.js
  - src/systems/mine/mineWaterStand.js
  - src/world/mine/mineSurfaces.js
  - src/scenes/dungeonContext.js
  - tools/mineWater.test.mjs
related:
  - caverns-mine-traits-hazards
  - caverns-depth-tiers
invariants:
  - "Both are hazards (one a mine): Frozen rolls only in mountain mines (weight 3), Flooded anywhere but the desert (2). Yield 1.2 and 1.3."
  - "Flooded: `mineFloods` fills MINE_FLOOD.share of Deep and Abyss chambers, never the den, the situation's chamber, or one whose square reaches over another chamber. Depth 1.5 m (swimming), and the lowest is a 2.4 m sump (breath). Pure of (mine, reset)."
  - "The page lays the water through `setExtraWater` (dungeonContext.js), so the swim toggle, drowning and the murk read it, and draws it with the dungeon's water quads. Floors are settled on the real rock."
  - "Frozen: iced surface pictures (records 360-362). Below the Upper workings the cold takes MINE_COLD.hurt every 10 s after 15 s, unless within a lit lamp's chamber (st.lamps). Page-only; the relay is unchanged."
tags:
  - caverns
  - mining
---

Two more mine traits that make the deep play differently. A Frozen mine makes lamps a lifeline. A Flooded mine slows you down in water, with one chamber where you have to watch your breath.
