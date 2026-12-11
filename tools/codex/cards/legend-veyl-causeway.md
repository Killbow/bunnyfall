---
slug: legend-veyl-causeway
title: "Legend Chapter 7: The Causeway"
domain: account
kind: subcard
parent: legend-ranks-overview
files:
  - src/quests/files/LG07.js
  - src/systems/legend/veylLaw.js
  - src/systems/legend/veylHost.js
  - src/systems/legend/veylShow.js
  - src/systems/legend/legendFoes.js
  - src/world/veyl/veylModel.js
  - src/ui/legend/veylPlate.js
  - tools/veyl.test.mjs
routes: []
tables: []
related:
  - legend-fight-staging
  - legend-edrin-post
  - magebreaker-sentinel
invariants:
  - "The causeway is the made level `0x7ffffd00` (block index 901300, salt 18, texture archive 38770): a stone road north over a wadeable marsh, a round platform with the null circle of stakes, Sentinels round it, four of Veyl's men on the road."
  - "The duel: Veyl winds up a cut, lunge or sweep shown as a zone and judged where shown. A blow while he guards or winds up is parried (breath lost, a riposte); a blow while open lands. `POISE` blows win a bout; `BOUTS` bouts bring the dark."
  - "Breath drains inside the circle; at none blows do nothing and the challenger is pushed outward every `SHOVE_S`. With nobody in the circle for `REST_RESET_S` the bout in hand resets; won bouts stay."
  - "The dark: bells and stakes, then creatures from the marsh at the men; the light returns with each stake. `MEN_LOST_MAX` men down restarts the dark. The last creature down notes `veyl-stopped`; Veyl walks back to his circle to yield."
  - "Inside the circle `castRefusal` refuses every spell (legendStages.js, worldModes.js)."
  - "`legendFoes.js` adds `Magebreaker_sentinel` (id 3144) to the quest Foes table."
traps:
  - "Each client runs its own duel; only party credit shares it."
  - "Every number in `veylLaw.js` is unplaytested balance."
dfu: []
tags:
  - legend
  - arena
  - main-quest
---

# The Causeway

`LG07` sends the player to Ilse Varrow, to the burned hall at a remote Mages Guild (two Sentinels), then up the
causeway (`legend arena veyl`). Probe parts: `bout`, `dark`, `beasts`, `yield`, `fall`. Veyl names Edrin's shield
when `road` is `me`.
