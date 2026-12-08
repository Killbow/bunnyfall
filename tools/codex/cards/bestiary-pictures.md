---
slug: bestiary-pictures
title: Bestiary kit pictures and motion
domain: rendering
kind: subcard
files:
  - src/bestiary/pictures.js
  - src/bestiary/motion.js
  - src/characters/corpseMarker.js
  - src/characters/mobileUnit.js
  - src/scenes/dungeonContext.js
  - src/characters/exteriorFoes.js
routes: []
tables: []
related:
  - bestiary-kit-overview
  - magebreaker-sentinel
invariants:
  - "Poses mode: five poses (idle, windup, strike, hurt, dead) x three views (front, side, back) at public/art/bestiary/<slug>/<pose>-<view>.png, laid out as mobile records walk 0-4, attack 5-9, hurt 10-14, idle 15-19, dead 20 and 21."
  - "The back view is exactly the facings a backstab lands on (isBackFacing: record % 5 > 2)."
  - "Frames mode names its own archive, folder, and images per record (the Sentinel)."
  - "Base mode keeps its base enemy's sprites and archive; `wash` (an RGB tint) and `dye` (0-1) recolor it in the billboard shader (batch.tint, batch.dye; the Rattler's blue). A blight tint takes priority over `wash`."
  - "A picture that fails to load makes the enemy fall back to its base enemy's sprite, never an invisible enemy."
traps:
  - "Code motion (lean, lunge, bob, recoil) is for poses mode only; applyMotion is a single call where each host sets an enemy batch's origin."
tags:
  - enemy
  - bestiary
  - sprites
---

Pictures install as vendor textures with a billboard scale per record. tools/genArt.mjs is local only and never committed; art is made with the Codex app's image tool.
