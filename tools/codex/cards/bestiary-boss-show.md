---
slug: bestiary-boss-show
title: "Bestiary kit: a hidden boss's show, its theme and pixel effects"
domain: combat
kind: subcard
parent: bestiary-hidden-bosses
files:
  - src/bestiary/bossShow.js
  - src/bestiary/bossFxSheets.js
  - src/audio/bossTheme.js
  - src/bestiary/bossHost.js
  - src/bestiary/bossWiring.js
  - tools/bestiaryFxBake.mjs
  - tools/bestiaryCheck.mjs
routes: []
tables: []
related:
  - bestiary-boss-rewards
  - bestiary-hidden-bosses
invariants:
  - "`boss.show` is optional: `theme` names public/sfx/bestiary/<theme>.mp3, and `fx` maps an event (SHOW_EVENTS: wake, phase, adds, water, falls) to one to three sheets of BOSS_FX_SHEETS. The validation rule rejects any other name (`boss-show`), and bestiaryCheck.mjs rejects a theme or sheet missing from public/."
  - "The theme plays while the boss is awake and the player is at its site or in its arena. bossThemeWant is called on every tick and acts only when the wanted theme changes. The theme fades in over the game's music, which is muted while the theme plays."
  - "The host cues `wake` at the center of the site, `phase` and `falls` at the boss for its owner, `adds` at each add's position, and `water` at the player's feet. A fighter who did not own the boss sees `falls` at the center when the site goes to sleep within BOSS_FELL_MS of its receipt."
  - "A one-shot sheet is drawn upright, facing the camera. A looping one lies flat and rotates, SHOW_LIFT above the ground (clear of the undergrowth), for SHOW_LOOP_MS."
traps:
  - "The sheets are baked by tools/bestiaryFxBake.mjs from a pixelfx checkout, and bossFxSheets.js is generated: bake again, never edit it by hand."
  - "The effects draw on the outdoor translucent pass only: a dungeon boss gets its theme but no effects."
  - "Clients other than the owner never see `phase`, because they do not know the phase."
tags:
  - bestiary
  - boss
  - audio
  - effects
---

Sir Aldric the Drowned plays "Fight" by jonasblakewood (Pixabay), and the five drowned sheets: geyser, whirlpool, wave,
splash and soul.
