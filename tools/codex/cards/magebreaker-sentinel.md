---
slug: magebreaker-sentinel
title: Magebreaker Sentinel
domain: characters
kind: overview
files:
  - src/bestiary/enemies/magebreaker-sentinel.js
  - src/bestiary/install.js
  - src/bestiary/swaps.js
  - src/characters/dungeonEnemies.js
  - src/characters/mobileUnit.js
  - src/characters/corpseMarker.js
  - src/characters/bossTraits.js
  - src/ai/blowShapes.js
  - src/ai/tactics.js
  - src/ai/tells.js
  - src/net/foeBounds.js
routes: []
tables: []
related:
  - tactics-arc-enhanced-enemy-ai-overview
invariants:
  - "At player level seven or above, ten percent of eligible random dry dungeon slots become a Magebreaker Sentinel. Its marker seed is stable across rebuilds."
  - "The level 10 Sentinel uses a sweep, slam, ring, or shield charge every 2.6 to 4 seconds when it has a valid opening."
  - "Incoming spell damage is halved through the shared strike path. Whole-health effects and physical damage keep their existing rules."
traps:
  - "Use the usual telegraph and enemy stream to animate the charge and judge its lane."
  - "Classic AI must still run the Sentinel's attack patterns: its file says `tactics: 'always'`."
  - "It lives in the bestiary kit with its legacy id 3144, archive 9949, and swap salt 0x92470a35 unchanged, so dungeon populations stay the same (tools/fixtures/dungeonPopulations.json)."
tags:
  - enemy
  - telegraphs
  - magic
---

The Magebreaker Sentinel is a bestiary kit file in frames mode. It uses the supplied directional frames, with a brace and a shield charge pose. Both defeat sprites share the same archive and the corpse's facing chooses its record. The Sentinel has 85 to 110 base hit points and appears in mid-level dungeons.
