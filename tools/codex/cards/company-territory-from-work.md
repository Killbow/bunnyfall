---
slug: company-territory-from-work
title: Company Territory from Work
domain: account
kind: subcard
files:
  - src/net/territoryLaw.js
  - server-account/src/territory.js
  - server-account/src/profHarvest.js
  - server-account/src/profCraft.js
  - server-account/src/farms.js
  - src/guilds/companyTerritory.js
  - tools/territoryWork.test.mjs
routes:
  - /v1/territories
  - /v1/prof/harvest
  - /v1/prof/craft
  - /v1/prof/make
  - /v1/farms/chore
tables:
  - company_territory
  - company_territory_work
related:
  - homes-camps-guilds-and-territories
invariants:
  - "`WORK_TERRITORY_XP` and `WORK_TERRITORY_DAY_MAX` in `territoryLaw.js` are the one table of numbers."
  - The cap is per account per UTC day, summed across Companies, so one member cannot carry a Company.
  - Only acts the service has just decided credit; a repeat (`rid` seen before) never does.
traps:
  - "`creditWork` banks and credits in one batch keyed by a fresh nonce (`n`), so it credits exactly the `last` it banked; reading the total before and after would race."
  - A harvest credits only on confirmed ground (the March's rule) and never for hides or cave veins, which have no ground.
  - A craft has no place the service can check, so it credits the crafter's hall region; a member without a hall earns none from crafting.
tags:
  - territories
  - companies
  - professions
---

# Company Territory from Work

Owner decision D-5 (a), roadmap L2: Company territory grows from server-decided work as well as Renown.

- **Harvest** (`harvestNode`): 40 xp in the node's region, after a fresh harvest on confirmed ground.
- **Craft** (`craftCore`, anvil and bench): 60 xp in the crafter's hall region.
- **Farm chore** (`farmChore`): 80 xp in the farm's stored region.

`creditWork` in `territory.js` banks the act in `company_territory_work (day, guild_id, player)` under `WORK_TERRITORY_DAY_MAX` (600), adds what it banked to `company_territory`, and drops the account's rows older than 14 days. Territory strength only counts xp in the hall's region, as before.

`/v1/territories` answers `work: { today, max }` to a signed-in caller; the Company page shows "Your work today".
