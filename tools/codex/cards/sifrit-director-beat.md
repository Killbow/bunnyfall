---
slug: sifrit-director-beat
title: "Sifrit's Director Beat"
domain: enemies
kind: subcard
parent: sifrit-forbidden-one-overview
files:
  - src/systems/sifrit/sifritBeat.js
  - src/systems/sifrit/sifritDirector.js
  - src/systems/sifrit/sifritScript.js
  - src/scenes/dungeonContext.js
  - src/scenes/worldModes.js
  - tools/sifritBeat.test.mjs
routes: []
tables: []
related:
  - sifrit-arena-rift-and-court
invariants:
  - "The client whose Sifrit is not a puppet leads: at each step it writes `entity.sifritBeat` (step, start on the relay's shared clock in ms mod 2^30, fight seed, flags: 1 Twisted Iron, 2 hurt), and the dungeon foe stream sends it as `sd` on her record."
  - "A step's random choices come from `stepRng(seed, n)` and its aims from `stepAims`: the court's players sorted by id, the focus drawn by `focusRng(seed, n)`. Breeze and Twist aim at the focus; Demon Spray marks the first four."
  - "A follower plays each heard step once (`stepOrder`), from its shared start; zones that landed before it heard are shown as past and never judged."
  - "A step always starts at its due time, on the owner too (after a stall what fell meanwhile shows as past), so a follower can predict it: it waits `BEAT_GRACE_S` for the owner's beat, then plays the step from its own copy; a step it chose that the owner's beat contradicts (start, pace or Twisted Iron) is withdrawn where not yet landed and replaced. With no beat heard it waits `BEAT_FIRST_WAIT_S`."
  - "\"The owner\" is the client the host says runs her copy (`runByAnother`, the dungeon's `isPuppetFoe`): in her court she is a layout or own-lane foe with no `puppet` mark. `validFoeRecord` keeps `sd`."
traps:
  - "Online the director runs on the relay's shared clock (`sharedNow`), not `tacticsNow`: the foes' clock advances by clamped frame steps and stops under a window, so it cannot be mapped onto the court's time. Zones are drawn on the foes' clock by the offset at the moment they show; offline nothing changed (her script still pauses under a window)."
  - "Zones aimed at a player are placed from each client's view of that player, so they can differ by a pose's lag; the mechanic, its cardinals, its target and its start agree."
  - "The relay passes `sd` untouched (foe records are filtered only by stat bounds), and older clients ignore it."
dfu: []
tags:
  - sifrit
  - boss
  - online
---

# Sifrit's Director Beat

Before, every client in Sifrit's court played its own copy of her script: an unseeded roll, its own start, and its
own player as the target, so a group saw different zones and safe spots.

Now the owner of her copy leads. It draws a seed when the fight starts, plays each step at its due time, and writes
the step's beat on her foe record. The others play the same step from its start on the relay's shared clock, built
from the same seed and step number and from the court's players in one order. Each client still judges only its own
player.

If the owner's beat stops, a follower carries on from its own copy of the seed and count, so the fight keeps its
rhythm when the owner leaves.
