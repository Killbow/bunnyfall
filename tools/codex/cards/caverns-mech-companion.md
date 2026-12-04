---
slug: caverns-mech-companion
title: "Caverns: the Mech Companion (a Clockwork Walker Built by the Mining Society)"
domain: economy
kind: subcard
parent: caverns-mines-overview
files:
  - src/net/mine/mineMech.js
  - server-account/src/mineMech.js
  - src/party/mechCompanion.js
  - src/party/mechDraw.js
  - src/world/mine/mechModel.js
  - src/guilds/societyMech.js
routes:
  - /v1/society/mech
tables:
  - mine_mech
  - mine_mech_parts
related:
  - caverns-kit-ladder
  - caverns-vaskarra-the-ore-widow
invariants:
  - "Eight steps, bought in order, per character, with ore the character gathered (`origin = 'own'`) and, for steps 7 and 8, mech parts. One batch moves the step `n-1 -> n` and debits each ore and the parts, guarded, or nothing."
  - "No cost asks more than `STORES_MAX` (5000) of one material, or it could never be paid."
  - "It fights as an allied Archer (mobile 141) stood by `createCrewAshore`: health, damage and arrow chance scale by step, but only up to the step its maker's level allows (`mechFights`); the ally damage cap still applies."
  - "It takes one companion slot while out, fallen or not; fallen, it rebuilds after `MECH_REBUILD_MIN` game minutes."
  - "Its sprite is hidden (`foeDraw`); its model is drawn from `hostMagic.drawFx` in every place. Peers learn its step from `cm` beside `cp` in the foes frame."
traps:
  - "Its health is kept as a share (`healthK`), never as the member's `maxHealth`: crewAshore copies that over each new body before `onStood`, which would compound the step's multiplier."
  - "`mechCompanion` in `contentOff.js`: off, no tab, steps refused (`mech-off`), not stood, no `cm`."
tags:
  - caverns
  - mining
  - companions
---

The Mech tab on the Society desk builds the walker and sells its steps, and takes it along or leaves it at the
workshop (a choice the save keeps). Each step adds visible pieces: plates, barrels, a bigger frame, a glowing heart,
a crest.
