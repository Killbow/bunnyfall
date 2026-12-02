---
slug: theft-glint-challenge
title: "Theft Glint Challenge and Skill Resolution"
domain: gameplay
kind: overview
parent: null
files:
  - src/justice/theft.js
  - src/justice/theftAct.js
  - src/ui/theftChallenge.js
  - src/ui/profHud.js
  - src/ui/profReticle.js
  - src/ui/profActStyle.js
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
  - src/saves/save.js
  - tools/theftActProbe.mjs
routes: []
tables: []
replacesBible: []
related:
  - npc-and-guard-interaction-across-modes
  - world-arc-towns-talk-and-crime
  - stolen-goods-mark-fencing-and-confiscation
invariants:
  - "The challenge requires 4 glints through Pickpocket skill 50 and 3 above it. The first glint is untimed. Each correct click gives 1.5 seconds for the next glint."
  - "A bad click, an expired glint, or Escape marks the theft detected; clicking every glint keeps it unnoticed."
  - "The glint report controls guard alerts. The separate open-counter roll controls transfer and caps effective Pickpocket at 100 so shop quality and lot weight still apply."
  - "A failed shop roll removes just the attempted goods, and an online shelf sends the reduced stock when the trade window closes."
  - "Detection in a shop saves a character-specific door ban for that town and building until the next stock day, independent of the item roll."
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

The theft challenge reuses the mining reticle's five glint positions. The first glint is untimed, and each correct click starts a fresh 1.5 seconds for the next glint at every skill level. Skill 0 requires 4 glints and a click zone the size of the lit dot. Mastery 100 requires 3 glints and uses the former mining-sized click zone. The first off-target click, timeout, or Escape ends the challenge and reports detection.

`playTheftChallenge` releases first-person pointer lock and places the reticle at the selected target's projected position. NPC glints follow the original point selected on the same moving victim. Shelf and cupboard glints use the selected furniture, and offers without a physical target use the center of the screen. The challenge captures its own clicks before the theft flow continues.

Detection and item success are independent. NPCs use `pickpocket`, and open-shop theft uses `shopliftAttempt`, to decide whether gold or goods move. Both counter interfaces use `settleShoplift` to remove attempted goods on a failed shop roll. The online shelf publishes the reduced stock when the trade window closes. If caught, the character saves `shopTheftBans` by town and building key. Shop doors read that ban until the world day that restocks the shelves changes.
