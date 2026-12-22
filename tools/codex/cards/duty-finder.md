---
slug: duty-finder
title: Duty Finder instanced dungeons
domain: combat
kind: subcard
files:
  - src/net/duty/dutyLaw.js
  - server-account/src/duty.js
  - src/world/duty/dutyLocation.js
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
  - "Every client builds the same blocks: the template reads the classic rows (never replaced locations) and picks blocks by a fixed seed per duty."
  - "Bosses are layout enemies (dutyFoes.js), placed before any foe stands, so the room's seat runs them; their corpses are empty."
  - "Entering a run counts one of DUTY_DAILY_RUNS per character and day, once per run; re-entry is free. The service refuses a ninth."
  - "Drops are paid on each client, once per boss per run, only to a player who saw the boss standing and is within DUTY_LOOT_REACH_M."
  - "A boss stands at the matched size until it is pulled (a target or a first wound); the runner then sets dutyBossHealth for the players in the room (deps.present) and locks it (entity.dutyN). A copy run elsewhere only marks the lock and follows kitPhase, so a hand-over neither rescales nor replays adds."
  - "Party toughness skips a duty boss (entity.dutyBoss in foeDoor.js toughLoss, and its heals in dungeonContext healFoe): its health already follows the players in the run."
traps:
  - "Boss kit files use boss.kind 'duty' (phases only). A move fires one pattern across every phase, or bestiaryCheck refuses the file."
  - "dungeonSizeFor returns 'full' for a run, so the online small/medium re-layout never touches its row."
tags:
  - dungeon
  - party
  - boss
---

The Hunters' Lodge clerk's D opens the window: duties on the left with their banner art, the chosen duty's banner, encounters and party seats on the right. A matched run opens the Duty ready call with a countdown. The Breach's mouth outside Cromwark's seal (breachMouth.js, carried by cromwarkHost.js) opens the same window with `open({ pick: 'breach' })`; offline it only says so. The art is SVG painted from theme tokens, one tone per duty. Balance numbers and the trust model are in docs/notes/duty-finder.md.
