---
slug: garrison-troop-roles
title: Garrison Troop Roles and the Blight
domain: account
kind: subcard
files:
  - src/net/garrisonLaw.js
  - src/net/blightLaw.js
  - server-account/src/garrisons.js
  - server-account/src/blight.js
  - src/justice/garrisonBook.js
  - src/guilds/rodneyBlight.js
  - tools/garrisonLaw.test.mjs
routes:
  - /v1/garrisons
  - /v1/garrisons/orders
tables:
  - garrisons
  - rodney_blight
related:
  - homes-camps-guilds-and-territories
invariants:
  - "`TROOP_ROLES` in `garrisonLaw.js` is the one table of role numbers (push, saves, reach, slow); both ends read it."
  - An all-spear garrison keeps the pre-role numbers; `marchPushPx(n)` and `marchLoss(n)` with a bare count read as spearmen.
  - Blight growth per sector never drops below `BLIGHT_GROW_MIN_PX_DAY`.
traps:
  - Orders stay counts. The march takes `MARCH_ORDER` (fighters, then healers); the patrol takes the rest in `PATROL_ORDER` (crossbows and battlemages first). Changing either order changes every garrison's effect.
  - The watch ring's reach comes from the account service (`all[].reach`); the client draws it but never computes it from troops.
tags:
  - garrisons
  - blight
  - companies
---

# Garrison Troop Roles and the Blight

Each troop type has a role (owner decision D-4 a, roadmap L1).

- **Spearmen:** the cheap body; count once toward the march's push and die first (`LOSS_ORDER`).
- **Knights:** count twice toward `marchPushPx` (the cap of three tens stays).
- **Healers:** each marching healer saves one of the day's losses; a march of healers pushes nothing.
- **Crossbowmen:** on patrol, 1 px each (up to `PATROL_REACH_MAX`) of a full-strength ring round the garrison's town that the blight cannot cross (`garrisonWatches`, `rodneyBlight` patches).
- **Battlemages:** on patrol, slow the blight's daily growth in the garrison's sector by 0.1 px each, up to `PATROL_SLOW_MAX` per garrison (`blightSlows` in `blight.js`, read when the blight grows).

`reckon` in `garrisons.js` runs each day through `garrisonDay`, nudges the blight by the march mix's push, and writes `saved`, `reach` and `slow` into the report. The Orders panel previews the same numbers through `garrisonOrdersText`.
