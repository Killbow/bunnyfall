---
slug: enemy-fight-profiles
title: "Enemy Fight Profiles"
domain: ai
kind: subcard
parent: feud-telegraphs-and-revenants
files:
  - src/bestiary/profiles.js
  - src/ai/profileTactics.js
  - src/ai/tactics.js
  - src/ai/tells.js
  - src/bestiary/stances.js
  - tools/tellDuel.mjs
  - tools/fightProfiles.test.mjs
routes: []
tables: []
related:
  - enemy-telegraphs-poise-and-punish
  - attack-tokens-engage-rings-and-enemy-retreat
  - bestiary-moves-and-combos
invariants:
  - "Every classic, class and Enemy Expansion creature id that throws blows maps to one of six archetypes in `PROFILE_OF` (the Horse, 39, has none)."
  - "Profiles only steer knobs the tactics brain already has (stance while waiting, wind-up and cooldown scale, feints, the step after a blow, back-off, flee, attack tokens, kite band); blow shapes, damage and the wire are unchanged."
  - "`profileFor` is null for a kit file, Sifrit, a staff boss, a revenant and an arena bout; those keep their own rules."
  - "Profiles act only with the tactics brain on, like every tell."
traps:
  - "Profiles are keyed by mobileType and are the same on every client: the owner runs them and peers see motion and blow records, so no field travels."
  - "A pack's or swarm's break counts the members on the target's board (`board.roster`), the fallen for `ROSTER_KEEP_S` after they were last seen; members another client owns are not counted."
dfu: []
tags:
  - enemies
  - tactics
---

# Enemy Fight Profiles

Before, every creature with the same movement fought the same way (an Orc and a Nymph gave identical numbers in the
duel harness). `src/bestiary/profiles.js` gives each creature id an archetype:

- **Brute**: slower wind-ups and blows; stands still after its blow (the punish window); never backs off or flees.
- **Duelist**: quicker blows, and feints at any level.
- **Pack hunter**: waits off the target's shoulder and, with its pack about, bites from the side; the pack runs once
  half of it is down.
- **Caster**: kites at 9 to 12 m and runs when alone and nearly dead.
- **Swarm**: one more of them may attack at once, fewer big shapes; the last of three or more runs.
- **Stalker**: works round to the target's back and strikes when it is turned, then backs out of reach.

`src/ai/profileTactics.js` is the door the brain calls, like `bestiary/kitTactics.js` for kit files.
`node tools/tellDuel.mjs --profiles` fights each archetype as a small group, with and without profiles, and checks
that each leads the six on its own measure.
