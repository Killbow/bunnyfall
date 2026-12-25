---
slug: duty-finder
title: Duty Finder instanced dungeons
domain: combat
kind: subcard
files:
  - src/net/duty/dutyLaw.js
  - server-account/src/duty.js
  - src/world/duty/dutyLocation.js
  - src/world/duty/dutyHall.js
  - src/world/duty/dutyHallModel.js
  - src/world/duty/dutyHallDress.js
  - src/world/duty/dutyLooks.js
  - src/systems/duty/dutyStage.js
  - src/systems/duty/dutyScripts.js
  - src/systems/duty/dutyHazards.js
  - src/systems/duty/dutyFoes.js
  - src/systems/duty/dutyHost.js
  - src/systems/duty/dutyWiring.js
  - src/ui/dutyFinderWindow.js
  - src/ui/duty/dutyArt.js
  - src/ui/duty/dutyCss.js
  - src/ui/duty/dutyReady.js
  - src/systems/duty/dutyWords.js
  - src/systems/breach/breachMouth.js
  - src/systems/breach/breachMouthMeshes.js
  - src/combat/core/foeDoor.js
  - src/bestiary/enemies/duty-ashen-seducer.js
  - src/bestiary/enemies/duty-cinder-matron.js
  - src/bestiary/enemies/duty-grave-warden.js
  - src/bestiary/enemies/duty-gutrak-ironjaw.js
  - src/bestiary/enemies/duty-kragh-lord-of-embers.js
  - src/bestiary/enemies/duty-ossric-unburied.js
  - src/bestiary/enemies/duty-shaman-vrask.js
  - src/bestiary/enemies/duty-warlord-brugash.js
  - src/bestiary/enemies/duty-weeping-bride.js
routes:
  - /v1/duty/state
  - /v1/duty/queue
  - /v1/duty/leave
  - /v1/duty/go
  - /v1/duty/enter
tables:
  - duty_queue
  - duty_runs
  - duty_entries
related:
  - bestiary-hidden-bosses
  - bestiary-kit-overview
invariants:
  - "A run is a made dungeon whose map id is spawnedMapId(DUTY_SALT 40, run % 1000, floor(run / 1000)), so its relay room holds that run alone."
  - "A run is the duty's own hall (dutyHall.js): five made blocks DUTYH<k><b>.RDB laid on the duty's route (HALL_ROUTES, turning in blocks 1-3; every route starts east), each a registered model in its duty's pictures (dutyLooks.js, archives outside the dungeon texture table), with flats, lights and fixed foe markers. The template only lends the climate and record. The first room is a set piece (pit: void, lava or water; pitParts gives landings and the walkway, foes stand only on those); lava rooms add hall.burns, which dutyStage turns into damage."
  - "Bosses are added to the layout list at their arena's spot (dutyHallFoes), before any foe stands, so the room's seat runs them; their corpses are empty."
  - "dutyStage.js reads only what every client sees (boss alive, wounded, target, kitPhase): the gate ahead is shut while its boss stands; the gate behind shuts GATE_SHUT_DELAY_S after a pull, and only for a player inside; hazards are seeded by run, boss, phase and beat and judged on each client's own player."
  - "After the last boss falls, a rift and an exit door stand at the hall's end; the entrance holds the classic exit door."
  - "Entering a run counts one of DUTY_DAILY_RUNS per character and day, once per run; re-entry is free. The service refuses a ninth."
  - "Drops are paid on each client, once per boss per run, only to a player who saw the boss standing and is within DUTY_LOOT_REACH_M."
  - "A boss stands at the matched size until it is pulled (a target or a first wound); the runner then sets dutyBossHealth for the players in the room (deps.present) and locks it (entity.dutyN). A copy run elsewhere only marks the lock and follows kitPhase, so a hand-over neither rescales nor replays adds."
  - "Party toughness skips a duty boss (entity.dutyBoss in foeDoor.js toughLoss, and its heals in dungeonContext healFoe): its health already follows the players in the run."
traps:
  - "Boss kit files use boss.kind 'duty' (phases only). A move fires one pattern across every phase, or bestiaryCheck refuses the file."
  - "dungeonSizeFor returns 'full' for a run, so the online small/medium re-layout never touches its row."
  - "Spaces must meet on a shared wall at the same floor, through an opening inside both straight walls, and never overlap (tools/duty.test.mjs checks); a chamfer narrows an arena's walls. Arena openings carry axis/at/dir (HallOpening), so gates turn with the route."
  - "In the dungeon, yaw atan2(dx, dz) faces (dx, dz): +x is pi/2, -z is pi (probes: __warpTo)."
tags:
  - dungeon
  - party
  - boss
---

The Hunters' Lodge clerk's D opens the window: duties on the left with their banner art, the chosen duty's banner, encounters and party seats on the right. A matched run opens the Duty ready call with a countdown. The Breach's mouth outside Cromwark's seal (breachMouth.js, carried by cromwarkHost.js) opens the same window with `open({ pick: 'breach' })`; offline it only says so. The art is SVG painted from theme tokens, one tone per duty. Inside, each arena's fight plays the Legend show (legendShow.js `kicker`/`line`) with a song, phase lines and hazards from dutyScripts.js. Balance numbers and the trust model are in docs/notes/duty-finder.md.
