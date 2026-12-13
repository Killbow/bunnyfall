---
slug: caverns-mine-traits-hazards
title: "Caverns: Hazard Traits (Gassy, Lava-veined, Abandoned dig) and Climate"
domain: economy
kind: subcard
parent: caverns-mine-traits
files:
  - src/net/mine/mineHazards.js
  - src/net/mine/mineClimates.js
  - tools/mineClimateBuild.mjs
  - src/net/mine/mineTraits.js
  - src/net/mine/mineBrain.js
  - src/systems/mine/mineTraitStand.js
  - src/magic/spellBursts.js
  - src/systems/mine/mineClient.js
  - tools/mineHazards.test.mjs
related:
  - caverns-frozen-flooded
  - caverns-mine-traits
  - caverns-depth-tiers
invariants:
  - "Trait weights depend on the mine's climate kind (`mineClimateOf`, a table baked from CLIMATE.PAK by tools/mineClimateBuild.mjs, because the relay has no game files). Lava-veined rolls only in desert mines; Haunted weighs 6 in the Haunted Woodlands. Gassy and Lava-veined clash."
  - "Where things stand is a pure roll over the plan (`mineHazards.js`, salt 47): gas pockets and vents only in Deep and Abyss chambers (never the den), miners' piles in Upper and Deep, the orc camp in the first Deep hall."
  - "A pocket goes up once per reset: the relay's `blast` op (world302, `MINE_TRAITS_RELAY_MIN`) takes `MINE_GAS.stab` (by the mine's wear) and records it in `blasts`. Each page hurts only its own player."
  - "Vents surge on the wall clock (`lavaStage`): every page sees them about together, and the relay plays no part."
  - "An Abandoned dig's rotten shoring (`MINE_ROT_WOOD`) gives way when its section falls under `MINE_ROT.under`, costing `drop` per piece. It does not count towards `MINE_PROPS_MAX`, and a plank may replace it."
tags:
  - caverns
  - mining
---

Batch B traits add things to deal with. In a Gassy cavern the deep chambers hold gas pockets: a smell warns you, and a fire or shock spell, or an open torch (not a lantern), sets one off. In a Lava-veined cavern the deep halls hold vents ringed on the floor, which glow for 2.5 s and then burn for 1.2 s every 15 s. An Abandoned dig starts with rotten shoring and three dead miners' piles. An Orc-held cavern has a camp chest. In a Haunted cavern the dead may drop ectoplasm. Piles are laid once per browser per mine reset (`bf.mineTraitPiles`), each holding its own player's roll.
