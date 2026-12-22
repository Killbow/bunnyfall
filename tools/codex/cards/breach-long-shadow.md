---
slug: breach-long-shadow
title: "The Breach's bosses and the Long Shadow's shadow strikes"
domain: combat
kind: subcard
parent: duty-finder
files:
  - src/systems/breach/shadowLaw.js
  - src/systems/breach/longShadow.js
  - src/bestiary/enemies/breach-wall-warden.js
  - src/bestiary/enemies/breach-lampless-abbess.js
  - src/bestiary/enemies/breach-long-shadow.js
  - tools/breach.test.mjs
related:
  - duty-finder
  - bestiary-moves-and-combos
invariants:
  - "The Breach is the duty `breach` (net/duty/dutyLaw.js); its three bosses are duty kit files 3250-3252, placed and scaled like every duty boss."
  - "The cold light is the Long Shadow's layout spot (the run's enemy list), so every client knows it without the wire. A shadow points from it through a player's feet, SHADOW_LEN long by phase."
  - "The cold light is also a real point light (SHADOW_LIGHT), handed to the dungeon pass through dutyHost lights() -> dutyWiring lights() -> world.js modeLights, on every client that draws the boss."
  - "Only the client that runs the boss (not ctx.isPuppetFoe) marks players: it moves the boss to a shadow's far end and sets a lunge into the brain's `_tac` as its wind-up. The foe stream carries the move and the lunge (`wk` lunge, `wp` its length)."
  - "ai/blowShapes.js bossifyBlow turns a lunge of mobile type 3252 into the lane (shadowLaneBlow: dims from `ahead`, `every`); puppetBlows sets `ahead` before it, so a peer builds the same lane and draws it."
  - "Everyone in the lane is judged on their own client: the boss's target through the blow's verdict, others through bestiary/kitShots.js (`dim.every`). The blow's `key` is a getter for the boss's current target, so a change of target does not break the wind-up."
  - "No new relay or account state: a client that takes the boss over starts a fresh fight state, its phase read off the boss's health."
traps:
  - "The boss file must never name `lunge` in its combos: every lunge from 3252 is a shadow lane."
  - "The look (sink, rise, lines) is played from the lunge each client sees, so it needs no wire of its own; f.portalFx is local."
  - "Peers only reach the director through dutyHost `deps.peers`; without it the runner marks itself and the boss's target alone."
tags:
  - dungeon
  - boss
  - party
---

Numbers (gaps 12/10/7 s, wind-ups 1.9/1.8/1.6 s, lane width 2.2 m, weight 2.5, shade cap 3) are for the owner's
review: docs/notes/duty-finder.md.
