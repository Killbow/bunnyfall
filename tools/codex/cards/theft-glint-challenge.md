---
slug: theft-glint-challenge
title: "Theft Glint Challenge and Skill Resolution"
domain: gameplay
kind: overview
parent: null
files:
  - src/justice/theftAct.js
  - src/ui/theftChallenge.js
  - src/ui/profHud.js
  - src/ui/profReticle.js
  - src/talk/talk.js
  - src/talk/townTalk.js
  - src/player/mobileEnemyActivate.js
  - src/ui/nativeTrade.js
  - src/ui/enhancedTrade.js
  - src/scenes/world.js
  - src/scenes/worldModes.js
  - src/scenes/exterior.js
  - src/scenes/dungeon.js
  - src/scenes/frame/motorFrame.js
  - tools/theftActProbe.mjs
routes: []
tables: []
replacesBible: []
related:
  - npc-and-guard-interaction-across-modes
  - world-arc-towns-talk-and-crime
  - stolen-goods-mark-fencing-and-confiscation
invariants:
  - "Pickpocket skill scales the challenge from 20 glints at 0 skill to 3 glints at 100 skill, clamped at both ends."
  - "A bad click, an expired glint, or Escape marks the theft detected; clicking every glint keeps it unnoticed."
  - "The glint report alone controls guard alerts, while the existing Pickpocket or shoplifting roll alone controls whether an item is lifted."
  - "Private-property searches start the challenge on Yes, and closed shop shelves start it only after at least one item is taken."
  - "Theft glints project the selected world target through the live view. Mouse look releases during the challenge so the cursor can reach those glints."
traps:
  - "Do not use the item-success roll to report a crime after a browser challenge has run."
  - "Roadside walkers keep their no-town-watch exception, and hostile mobile enemies use their local hostility response."
dfu: []
tags:
  - theft
  - pickpocket
  - minigame
  - guards
  - glint
---

# Theft Glint Challenge and Skill Resolution

The theft challenge reuses the mining reticle's five glint positions and timing. `glintsForPickpocketSkill` rounds a linear scale from 20 required glints at skill 0 to 3 at mastery 100. `createTheftAct` ends clean after every glint is clicked and reports detection after an off-glint click, a timeout, or Escape.

`playTheftChallenge` releases first-person pointer lock and places the reticle at the selected target's projected position. NPC glints follow the original point selected on the same moving victim. Shelf and cupboard glints use the selected furniture, and offers without a physical target use the center of the screen. The challenge captures its own clicks before the theft flow continues.

Detection and item success are independent. NPCs still use `pickpocket`, and open-shop theft still uses `shopliftAttempt`, to decide whether gold or goods move. Only the glint report sets `CRIMES.Pickpocketing` or `CRIMES.Theft` and summons guards. A successful lift can therefore alert the watch, while a failed lift can remain unnoticed. Headless callers without a document retain the prior synchronous fallback.
