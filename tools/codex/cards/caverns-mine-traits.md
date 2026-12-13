---
slug: caverns-mine-traits
title: "Caverns: Mine Traits (Brittle, Echoing, Infested, Haunted, Orc-held, Settled, Motherlode)"
domain: economy
kind: subcard
parent: caverns-mines-overview
files:
  - src/net/mine/mineTraits.js
  - src/net/mine/mineBrain.js
  - src/systems/mine/mineFoes.js
  - src/systems/mine/mineTraitText.js
  - src/systems/mine/mineMouths.js
  - src/systems/mine/mineHost.js
  - src/systems/mine/mineClient.js
  - server-account/src/mineHaul.js
  - server-account/src/profHarvest.js
  - tools/mineTraits.test.mjs
related:
  - caverns-mines-overview
  - caverns-mine-traits-hazards
  - caverns-cavern-plan-and-shape
invariants:
  - "Traits are a pure roll of (mine, reset) (`mineTraits`, `gateHash` salt 31): the page, the relay and the account service each work them out, and nothing is stored or sent. Only caverns have them (`mineIsCavern`); a dome reset has none."
  - "Motherlode is the rich-mine roll (`mineIsRich`) shown as a trait. Otherwise one trait is rolled by weight, and a second one comes 30% of the time, never clashing (`mineTraitsClash`: two creature kinds, or Settled with Brittle or Echoing)."
  - "The relay reads `mineTraitKOf`: wear (through `rockWear`), prop, alarm, forget, alarm0, wave (capped at `MINE_WAVE_MAX`, 8) and stray. `ward` drops a wave into a lit chamber in `denCalm`. The page reads foes (`MINE_TRAIT_FOE_BANDS`) and warnS. The account service reads yield (`mineTraitQty`) for drill hauls and cave veins, never XP."
  - "The page shows and plays traits only through a world302 relay (`MINE_TRAITS_RELAY_MIN`, `online.mineTraitsOk`). At the mouth they show only once this session has heard the mine's reset (`mineTraitsKnown`), because a mine turns over weekly."
  - "`mineTraits` in contentOff.js: off, no mine has traits."
tags:
  - caverns
  - mining
---

A cavern rolls new traits at every turnover. Each trait is a set of numbers in `MINE_TRAITS`: Brittle wears 1.75x, Settled 0.6x; Echoing makes 1.6x noise, adds a creature to each wave and warns 6 s before a wave arrives (`mineClient`); Infested (vermin) and Haunted (undead) ward lit chambers; Orc-held starts the alarm at 30% and forgets it at half speed. A player hears the traits on arrival (`mineTraitArrival`) and sees them on the mouth's hover plaque once known.
