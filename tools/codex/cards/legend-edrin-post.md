---
slug: legend-edrin-post
title: "Legend Chapter 6: Hale's Post"
domain: account
kind: subcard
parent: legend-ranks-overview
files:
  - src/quests/files/LG06.js
  - src/systems/legend/edrinLaw.js
  - src/systems/legend/edrinHost.js
  - src/systems/legend/edrinShow.js
  - src/systems/legend/legendMemory.js
  - src/world/edrin/edrinModel.js
  - src/ui/legend/edrinPlate.js
  - tools/edrin.test.mjs
routes: []
tables: []
related:
  - legend-fight-staging
  - legend-aldous-hall
  - quest-system-overview
invariants:
  - "The post is the made level `0x7ffffc00` (block index 901200, salt 17, texture archive 38760): a walled snowy yard, the gate in the north wall with a lintel Edrin watches from, four corner steps, two barracks doors, and a road north with four braziers to the blight."
  - "The test: soldiers wind up shown blows; each crossbowman aims on a shown line zone. `BEAT_HITS` blows make one kneel; a blow on a kneeler rallies all four. Four kneeling notes `edrin-trust`."
  - "The night (`DAWN_S`): the blight's edge creeps down the road and stops a pace short of the first lit brazier, burning it faster. Lighting an unlit one near the edge pushes it back. Creatures snuff braziers they pass; at the gate Edrin cuts one down every `EDRIN_GUARD_S`, else the gate loses `LEAK`. No hold, or the edge at the gate, starts the night again."
  - "At dawn a blow on the Guild's standard or on Edrin's shield answers him; the answer is kept as `road` and `edrin-dawn` noted."
  - "`legend keep <branch>` / `legend recall <branch>` carry a quest choice between chapters in the save (`bunnyfall-legend-memory`); a missing one reads `unknown`. LG01 keeps `badge`; LG06 recalls it."
traps:
  - "Each client runs its own post; only party credit shares it."
  - "Every number in `edrinLaw.js` is unplaytested balance."
  - "The quest's `dawn` stage says `legend arena edrin dawn`: inside, during the truce, that is a no-op; from outside it opens the post at nightfall."
dfu: []
tags:
  - legend
  - arena
  - main-quest
---

# Hale's Post

`LG06` sends the player to Dunstan Reeve, then to turn back a raid (`raid-repelled`), and the post opens (`legend arena
edrin`). Probe parts: `truce`, `night`, `dawn`, `fall`, `answer`.
