---
slug: bestiary-swaps
title: Bestiary kit slot swaps
domain: world
kind: subcard
files:
  - src/bestiary/swaps.js
  - src/characters/dungeonEnemies.js
  - src/characters/encounters.js
  - src/net/grantHost.js
  - tools/fixtures/dungeonPopulationBlocks.mjs
routes: []
tables: []
related:
  - bestiary-kit-overview
  - magebreaker-sentinel
invariants:
  - "A kit enemy enters the world only by taking over a slot the classic tables (or the Enemy Expansion) already picked, from a species its swap names, where and when the swap allows."
  - "A die is drawn only for a swap that holds, each on its own salt (the marker seed ^ salt), so places with no kit swap roll nothing new."
  - "Dungeon swaps take random, hostile, dry markers only; wild swaps go through encounters.js kitWild and grantSpeciesOf adds them to the spawn grant."
  - "tools/fixtures/dungeonPopulations.json pins 200 seeds x 19 dungeon types: populations must not change unless a new file swaps in."
traps:
  - "Registry order is roll order: the first swap that hits wins."
tags:
  - enemy
  - bestiary
  - spawns
---
