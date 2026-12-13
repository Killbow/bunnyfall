---
slug: caverns-mine-situations
title: "Caverns: Mine Situations (Society Drill, Geode, Rival Prospectors, Survey)"
domain: economy
kind: subcard
parent: caverns-mines-overview
files:
  - src/net/mine/mineSituations.js
  - src/net/mine/mineFindReceipt.js
  - src/net/mine/mineBrain.js
  - server/src/world/mine.js
  - server-account/src/mineFind.js
  - server-account/migrations/0265_mine_finds.sql
  - src/systems/mine/mineSituationStand.js
  - src/systems/mine/mineClient.js
  - tools/mineSituations.test.mjs
related:
  - caverns-surveyor-escort
  - caverns-mine-traits
  - caverns-depth-tiers
invariants:
  - "A situation is a pure roll of (mine, reset) (`mineSituation`, salt 59), caverns only; `mineSituationSpot` places it over the plan. Nothing about it is sent but its state (`sit`: planks in, run end, accounts that took a share)."
  - "The relay's `sit` op (world303, `MINE_SITUATIONS_RELAY_MIN`) judges every press: `fix` (the page spent a plank) and `take` (one share an account a reset, accounts only). A share returns `find`, signed for that socket alone as an `f1` receipt."
  - "/v1/mine/find pays a receipt once per account per find (`mine_finds`), and only for the kind that mine's reset rolls: ore by the character's rank at the find's depth tier (`widowOreOf`), Survey Seals to the account, mining XP (`MINE_FIND_PAY`)."
  - "Rival prospectors are a `rivals:` event on the first reach of their hall; the room's authority stands the band (`MINE_TRAIT_FOE_BANDS.rivals`). Their camp pile is laid on each page."
  - "`mineSituations` in contentOff.js: off, no cavern has one."
tags:
  - caverns
  - mining
---

About 70% of cavern resets roll a situation. An old Society drill in the first Deep hall takes three planks to mend, then runs two minutes, calling a big wave at the start and more by the minute (`drillHumS`: the run's seconds since the last tick, never a flat amount on each of the relay's per-word ticks); once it stops, each account takes a share. A geode glints in the deepest tier's far pocket. Rival prospectors jump whoever first reaches their Deep hall. A survey post in the first hall pays once every hall but the den has been reached. The trapped surveyor escort is not built yet.
