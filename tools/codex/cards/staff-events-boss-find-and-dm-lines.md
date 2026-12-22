---
slug: staff-events-boss-find-and-dm-lines
title: "Staff Event Boss Placement, Finding It, DM Lines, and the Enemy Roster"
domain: multiplayer
kind: subcard
parent: staff-events-overview
files:
  - src/worldEvents/staffBossPlace.js
  - src/worldEvents/eventBossMark.js
  - src/worldEvents/eventPillarHost.js
  - src/worldEvents/raidingParties.js
  - src/net/staffEvent/staffEventLaw.js
  - src/net/staffEvent/staffEnemyRoster.js
  - src/tools/staffEventWords.js
  - server-account/src/staffEvents.js
  - server/src/world/grant.js
routes:
  - "/v1/staff/events"
tables: []
replacesBible: []
related:
  - staff-events-overview
  - staff-events-order-book-and-meter
  - staff-events-packs-and-mini-boss
invariants:
  - "The boss and mid bosses are placed by staffBossSpawnAt (group of players, else the pillar), never forced to the pillar foot; only packs gather at the pillar."
  - "After STAFF_BOSS_PLACE_TRIES (6) empty spawns, counted at most once per STAFF_BOSS_TRY_GAP_MS (1 s), the event's first raider kind that may be a boss takes its place, under the same call (one boss per call)."
  - "EXHAUSTED: a message with ex calls the boss once (led.xc) when no boss is due, even with no kills credited; the event is done when that boss falls."
  - "The relay keeps a boss past its kind's bound (grant.js _staffBossOf) only when its record has both an sb and a raid tag and its health is within staffBossBoundOf of the event in the room's book or fetched copy (staffEventKnown); the client's staffBossBound reads the same rule."
  - "MID-TAG: a mid boss's sb tag is its size negated, so peers' puppets get staffBoss.mid (no beam, no compass mark)."
  - "STAFF_EVENT_BOSS_BARRED (11, 41, 42) may raid but never be the boss; staffEnemyRoster.js marks them land: false, and tools/staffEnemyRoster.test.mjs keeps the two in step."
traps:
  - "Field bo is the east/north offset in meters from the pillar (scene +x east, +z north), clamped to STAFF_BOSS_OFFSET_MAX (4000); a malformed bo is dropped and the rest of the message is kept."
  - "Offline, sayEvent returns false and staff lines fall back to the raid notice."
dfu: []
tags:
  - staff-events
  - mini-boss
  - dm
---

# Staff Event Boss Placement, Finding It, DM Lines, and the Enemy Roster

- **Placement (`staffBossPlace.js`):** tries 0-1 place the boss 8-45 m from `staffBossSpot`'s group (else the pillar), 2 and 3 widen to 45-90 and 90-150 m, 4-5 place it 4-20 m from the runner. `raid.bossTries` counts empty spawns; `raid.bossSwapped` marks a stand-in.
- **Report:** the runner's message carries `bo` (offset), `sw` (swapped) and `ex` (spent event). The cell stores `bo`, `rn` (runner's name), and `sw` on the ledger and sends them to the hub, and `/v1/staff/events` rows show `bossAt`, `runner`, `swapped`, formatted by `staffBossWords`.
- **Finding it:** `eventPillarHost` draws a gold `EVENT_BOSS_BEAM_COLOR` column over each live boss; `bossMark` feeds the HUD compass (`eventBoss`). The default boss line adds `bossWhereWords` when this client sees the boss.
- **DM lines:** the event's optional `dc` color (`STAFF_EVENT_COLOUR_RE`) sends its start, boss, end, and board lines through `shared.dmSay` (the `/dm` banner and chat line).
- **Roster:** `STAFF_ENEMY_ROSTER` lists classic kinds, the 50 Enemy Expansion kinds, Sifrit, the Wererat, the Magebreaker Sentinel, and the Cromwark kinds by family for the panel's pickers.
