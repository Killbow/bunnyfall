---
slug: caverns-mines-overview
title: "Caverns: Shared Mines, Stability, Shoring and the Collapse"
domain: economy
kind: subcard
parent: professions-arc-overview
files:
  - src/net/mine/mineSites.js
  - src/net/mine/mineLayout.js
  - src/net/mine/mineVeins.js
  - src/net/mine/mineBrain.js
  - src/net/mine/mineWire.js
  - src/world/mine/mineModel.js
  - src/net/mine/mineResets.js
  - src/world/mine/mineSurfaces.js
  - src/world/mine/mineLocation.js
  - src/world/mine/mineArt.js
  - src/systems/mine/mineHost.js
  - src/systems/mine/mineClient.js
  - src/systems/mine/mineSounds.js
  - src/systems/mine/mineMouths.js
  - src/ui/mineMapMark.js
  - src/ui/mineDrillReadout.js
  - src/travel/travelViewMarks.js
  - server/src/world/mine.js
  - src/net/mine/mineDrill.js
  - src/net/mine/mineHaulLaw.js
  - src/net/mine/mineRegions.js
  - src/net/mine/mineReceipt.js
  - server-account/src/mineHaul.js
  - tools/mineArtBake.mjs
routes:
  - /v1/mine/haul
tables:
  - mine_hauls
related:
  - professions-gathering-nodes-and-motherlodes
  - caverns-cavern-plan-and-shape
  - caverns-vaskarra-the-ore-widow
invariants:
  - "A mine is one relay room (`dungeon:m<mapId>`) over the `mn` frame; `MINE_RELAY_MIN` (278) gates the client."
  - "Cave veins (`cvein:`) are server-checked harvests with no ground test, capped at `MINE_VEINS_PER_DAY` (150). A vein stands beside its wall slot (`VEIN_SIDE_M` along the rim), never on the plank point, whose look it would take."
  - "A collapse seals the mine for `MINE_SEAL_S` (3600 s) and the next opening moves its `reset` (`mineNextReset`), which reshuffles the layout; resets only grow, so haul receipts never repeat."
  - "No rock stands within `MOUTH_CLEAR_M` (20 m) of a mine's door: pixelBuild.js drops World of Daggerfall rock pieces and sites (`mouthClearing`, read as a gate clearing) and landRocks.js keeps off `mouthFootprint`, while mines run (`mineMouthsOn`)."
  - "A room state whose `reset` differs from the mine the page entered puts the player out: a sealed mine through the collapse, an open one at once with `MINE_TEXT.shifted`."
traps:
  - "The player's `pos` is the feet: the start marker sits 0.3 m over the mouth tunnel's floor, never 1.75 m up."
  - "Billboard batch centres are the base; never add half the height."
  - "Wall markers sit above the raised cavern rim and share their horizontal position with the shoring target."
  - "Walking into a mouth runs from onlineWorld's frame alone; offline probes call `window.__mine()`."
  - "A mouth stays disarmed after entry or a landing until the player steps beyond `MOUTH_REARM_M` (`8` m), or the way out lands them straight back inside."
tags:
  - caverns
  - mining
  - shoring
---

Mouths stand in the wilds on pixels `mineAt` rolls (`MINE_CHANCE` by climate, never on a location). The V map shows orange dots at close zoom; Travel shows nearby entrances under Gathering.

Inside, `mineLayout(mineId, reset)` is the plan every side shares (client, relay, account service). With `deepCaverns` on (`contentOff.js`) a new or turned-over mine is a cavern (`mineIsCavern`: reset `>= 1000` and even); older resets keep the dome plan. The cavern's plan, its hall kinds, shape, rocks, ropes and foe leash are `caverns-cavern-plan-and-shape`. Holes name their ore and seam; walls are sound or weak.

The relay's `MinePart` runs `stepMine`: strikes (and rock smashes) wear a section's stability (`MINE_COST`, weak walls 1.5x), a Stores plank shores it, and falling stability says dust, creak, rumble, then collapse, which puts everyone out. Noise fills an alarm (`MINE_ALARM`) that calls `wave:s:c:n`; the minute tick may send a `stray`. A drill runs a shift into a hopper its setter or crew empties, and its setter may take it up early (`stop`, a second press on an empty hopper: whole runs hauled, the run under way lost, the rest left in the seam); the relay signs each haul (`mineReceipt.js`) and `/v1/mine/haul` pays it once. A deposit holds 15 runs, then depletes for the reset. A Surveyor is told the mine's ores on entry; a lamp keeps strays from a chamber. A cavern's last hall is Vaskarra's den (`caverns-vaskarra-the-ore-widow`).
