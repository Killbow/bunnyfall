---
slug: enemy-species-combat-and-group-pressure
title: Enemy Species Combat and Group Pressure
domain: ai
kind: overview
files:
  - src/ai/enemyMoves.js
  - src/ai/encounterPressure.js
  - src/ai/tactics.js
  - src/ai/puppetBlows.js
  - src/characters/enemyTargets.js
  - src/revenants/revenant.js
related:
  - enemy-ai-navmesh-and-combat-tactics
invariants:
  - "Enemy move dimensions are reconstructed from mobile type and the existing blow shape on peers."
  - "Nearby engaged hostiles targeting the same player count toward group pressure. Ordinary retreat requires isolation."
  - "Visible nearby players outrank incidental faction rivals. Bout, raid, and companion targeting still follow their own rules."
tags:
  - combat
  - tactics
---

# Enemy Species Combat and Group Pressure

Enhanced AI gives the Spider a pounce, the Werewolf a leap into a claw sweep, the Orc Sergeant a shove in response to damage pressure, the Harpy a dive, and the Giant a stomp and sweep. These moves use the existing telegraphs, collision, and recovery.

Groups of four and seven raise the melee engagement limit to three and four, respectively. Groups of four can also field a third ranged attacker. Waiting melee enemies circle closer. Supported enemies stand their ground, and isolated enemies have lower flee thresholds.
