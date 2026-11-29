---
slug: sifrit-arena-rift-and-court
title: "Sifrit's Arena: The Hall Rift and the Flat Court"
domain: enemies
kind: subcard
parent: sifrit-forbidden-one-overview
files:
  - src/systems/sifrit/sifritArenaLaw.js
  - src/systems/sifrit/sifritArenaHost.js
  - src/world/sifritArena/sifritArenaLocation.js
  - src/world/sifritArena/sifritArenaModel.js
  - src/systems/sifrit/sifritScript.js
  - src/systems/sifrit/sifritDirector.js
  - src/systems/eliteDungeons/edFight.js
  - src/scenes/worldModes.js
routes: []
tables: []
related:
  - elite-dungeon-summon-and-cleanse
invariants:
  - "When an elite hall's defenders are down (`r.met`), `edFight` calls `deps.portal` instead of standing Sifrit, and `sifritArenaHost.open` opens a crack in reality (`sifritCrackOpen`, drawn by `spriteFxPass.js`) `PORTAL_AHEAD_M = 5` m ahead, armed after `PORTAL_ARM_MS`, open `PORTAL_OPEN_MS`."
  - "Walking into the rift sets `pendingSifritArena` in `worldModes.js`: the next dungeon frame exits the hall, then `enterSifritArena` builds a made level (`SIFRIT_ARENA_LOCATION_ID = 0x7ffff600`, salt `11`), a flat disc of `ARENA_R = 25` m and a wall."
  - "The court's location copies the hall's `eliteDungeon` record, so `isEliteDungeon`, the summon, the kill tally and the cleanse claim all treat it as that hall; `begin` sets `met` at once and she is stood at `ARENA_SIFRIT_AT`."
  - "Her blows are `sifritScript.js` mechanics (Void, Tendrils, Raid, Breeze, Twist, Spray) played by `sifritDirector.js` in the court; she no longer throws foe blows, and `SIFRIT_HIT_CAP = 0.02` caps any hit on her."
traps:
  - "Each client plays its own copy of the script from when it first sees her and judges only its own player, so peers' timelines can drift."
  - "The relay room is `dungeon:m<mapId>` from `sifritArenaMapId(px, py)`, so everyone through the same hall's rift shares one court."
  - "Her fall calls `won`: the rift home carries everyone out after `ARENA_WIN_HOLD_MS`. The only other way out is that rift, which lands at the hall's door outside."
dfu: []
tags:
  - sifrit
  - elite-dungeons
  - made-level
  - portal
---

# Sifrit's Arena: The Hall Rift and the Flat Court

Her fight no longer happens in the dungeon's own rooms. A rift opens in the hall, and the court beyond it is a flat round floor sized for her lanes, cone, and ring.
