---
slug: legend-ysmay-veil
title: "Legend Chapter 8: The Veil"
domain: account
kind: subcard
parent: legend-ranks-overview
files:
  - src/quests/files/LG08.js
  - src/systems/legend/ysmayLaw.js
  - src/systems/legend/ysmayHost.js
  - src/systems/legend/ysmayShow.js
  - src/systems/legend/legendPurse.js
  - src/systems/legend/legendActions.js
  - src/world/ysmay/ysmayModel.js
  - src/ui/legend/ysmayPlate.js
  - tools/ysmay.test.mjs
routes: []
tables: []
related:
  - legend-fight-staging
  - legend-veyl-causeway
invariants:
  - "The veil is the made level `0x7ffffe00` (block index 901400, salt 19, texture archive 38780): a round floor of the old city, Ysmay Arden in a ring at its heart, six thread anchors round it (none on the way in)."
  - "Only the bright thread cuts (`ANCHOR_HITS` blows on its anchor); a blow on another is warded. Every two threads cut raise the tier of the barrier."
  - "Patterns run in `PATTERN_SEQ`: spiral and walls of orbs, lanes, the verdict (stand in gold, violet lies), the flood (behind a raised stone, on its far side). Each warning is shown before it lands and judged where shown."
  - "Menders walk to a cut thread and mend it after `MEND_S` unless struck down. All six cut: `ysmay-door` is noted, her cage sinks, she speaks, the fight ends."
  - "`legend weave <n> <branch>` takes Dusk Tokens through the purse in legendBus.js (legendPurse.js names the purse kept by nyxShop.js); the branch is `given` or `short`."
traps:
  - "Nyx cannot be cast in a quest file, so her runner speaks for her in an ordinary tavern."
  - "Each client runs its own fight; only party credit shares it. Every number in `ysmayLaw.js` is unplaytested balance."
dfu: []
tags:
  - legend
  - arena
  - main-quest
---

# The Veil

`LG08` sends the player to Nyx's runner in a local tavern, takes ten Dusk Tokens (`legend weave 10 tokens`), and opens
the veil (`legend arena ysmay`). Probe parts: `cut`, `all`, `next`, `mender`, or a pattern's name.
