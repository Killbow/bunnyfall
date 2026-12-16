---
slug: sifrit-arena-rift-and-court
title: "Sifrit's Arena: The Crack, the Court, and Her Script"
domain: enemies
kind: subcard
parent: sifrit-forbidden-one-overview
files:
  - src/systems/sifrit/sifritArenaLaw.js
  - src/systems/sifrit/sifritArenaHost.js
  - src/systems/sifrit/sifritRiftSpot.js
  - src/systems/sifrit/sifritScript.js
  - src/systems/sifrit/sifritDirector.js
  - src/systems/sifrit/sifritFx.js
  - src/world/sifritArena/sifritArenaLocation.js
  - src/world/sifritArena/sifritArenaModel.js
  - src/render/sifritCrackPass.js
  - src/scenes/sifritCourtView.js
  - src/audio/sifritAudio.js
  - src/systems/eliteDungeons/edFight.js
  - src/scenes/worldModes.js
routes: []
tables: []
related:
  - elite-dungeon-summon-and-cleanse
invariants:
  - "When an elite hall's defenders are down, `edFight` calls `deps.portal` instead of spawning her, and `sifritArenaHost.open` opens a crack (`sifritCrackOpen`, drawn by `sifritCrackPass.js`) where `sifritRiftSpot` finds open floor on the hall's collider: `PORTAL_AHEAD_M = 5` m ahead if the chest-height line is clear, else turning through 16 bearings and nearer (4, 3, 2.2 m), else the most open bearing, sized to the walls and ceiling (2..4 m wide, 2.4..5 m tall); walking into the crack once it is about 90% open sets `pendingSifritArena`, the next frame exits the hall and `enterSifritArena` builds the court (`SIFRIT_ARENA_LOCATION_ID = 0x7ffff600`, a flat disc of `ARENA_R = 25` m)."
  - "`prepareSifritCourtView` renders the real court (mesh, torches, her sprite) into an offscreen target through `renderer.portalViewFrame` before the world pass; the crack samples it."
  - "The court's location copies the hall's `eliteDungeon` record, so the summon, kill tally and cleanse claim treat it as that hall, and `edFoeStood` adds no elite scaling there."
  - "Her blows are `sifritScript.js` mechanics played by `sifritDirector.js` in the court (`'court'`) and around where she is in the open world (`'open'`); she does not melee, holds her ground (`sifritStill`), and since R4.4 every blow on her meets her per-fighter budget (`bossBudgetTake`); `guardSifritHealth` still limits any other drop of her own copy's health to `SIFRIT_HIT_CAP` (2% of her health). Her health is `sifritHpFor(players)`."
traps:
  - "A spot ahead with no wall check lands in rock in a small dungeon's corridors, out of everyone's reach until it reopens (`PORTAL_REOPEN_MS`, 200 s): keep choosing the rift's spot with `sifritRiftSpot`. Without a collider (the open world) it is still 5 m ahead."
  - "A zone's `magic: true` (Void, Twist, Twisted Iron) reaches `deps.hurt(share, magic)` but the host's `hurt` reads only the share: every zone lands as a raw share of maximum health through `hurtPlayer` (no resistance, reflection or absorption). Owner decision D19 keeps this behavior (ENM-17); passing `{ magic }` to `hurtPlayer` alone would change nothing, a magic rule needs its own arm there."
  - "The owner of her copy leads the script and writes each step on her record; the others play that step from its shared start (`sifrit-director-beat`). Each client still judges only its own player."
  - "The relay room is `dungeon:m<mapId>` from `sifritArenaMapId(px, py)`; leaving or winning lands players at the hall's door outside."
dfu: []
tags:
  - sifrit
  - elite-dungeons
  - made-level
  - portal
---

# Sifrit's Arena: The Crack, the Court, and Her Script

Her fight no longer happens in the dungeon's rooms. A crack in reality opens in the hall, and the court beyond it is a flat round floor sized for her mechanics.
