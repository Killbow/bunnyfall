---
slug: spellknife-assassin
title: Spellknife Assassin
domain: characters
kind: overview
files:
  - src/characters/spellknife.js
  - src/characters/spellknifeBlink.js
  - src/characters/foeBodyFit.js
  - src/characters/foeSpacing.js
  - src/characters/spellknifeInstall.js
  - src/characters/dungeonEnemies.js
  - src/characters/mobileUnit.js
  - src/characters/bossTraits.js
  - src/characters/exteriorFoes.js
  - src/scenes/dungeonContext.js
  - src/scenes/shared.js
  - src/ai/tactics.js
  - src/ai/puppetBlows.js
routes: []
tables: []
related:
  - tactics-arc-enhanced-enemy-ai-overview
invariants:
  - "The level 12 Spellknife can replace eligible random dry dungeon slots at player level 10 or higher, using the stable marker roll."
  - "A blink marks an open landing on the same floor before committing. At arrival it deals one small magic splash within 1.8 meters."
  - "Peers react to an announced landing only, and each client judges its own feet against the same origin and collision."
  - "Ordinary incoming spell damage is reduced by 40 percent. The blink attack runs with Enhanced AI disabled."
traps:
  - "The blink uses the existing leap disc and wire kind. A cancelled blink must never be inferred as a landing."
  - "Take the landing once per player even if a frame repeats or the player was outside its radius."
tags:
  - enemy
  - teleport
  - magic
---

The Spellknife Assassin uses front and rear directions, a curved blade, a brace and arrival pose, and two defeat sprites. Her blink picks alternating sides of the target, requires safe footing, and deals a 9 to 13 point magic splash before player defenses. The atlas is shipped as transparent frame PNGs.
