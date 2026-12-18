---
slug: "combat-abilities-afterimages"
title: "Combat Abilities: Short Blade Afterimages"
domain: "combat"
kind: "subcard"
parent: "combat-abilities-overview"
files:
  - "src/combat/abilities/afterimages.js"
  - "src/combat/abilities/rig.js"
  - "src/combat/core/playerDoor.js"
  - "src/combat/glance.js"
  - "src/magic/hostMagic.js"
routes: []
tables: []
related:
  - "combat-abilities-budgets-shields-and-procs"
  - "defence-guard-floor-and-glance"
invariants:
  - "AFTERIMAGES (afterimages.js) names the short blade abilities whose type 35 shield becomes charges: rig.js release drops that shield from the caster's bundle and calls grantAfterimages for the shield's rounds x ROUND_SECONDS."
  - "A guard grant never stacks: it tops up to max(held, granted) and renews the time. A strike in STRIKE_IMAGES (Veil Cut, Kidney Step, Vaulting Riposte) adds its charge on top, up to STRIKE_IMAGES.cap. They end when the time runs out, the charges are spent, or the ability load changes (stepAfterimages)."
  - "applyPlayerDamage asks deps.afterimage for a marked enemy blow or a boss blow (`hurtPlayer(..., { bossBlow: true })`: Sifrit's landed zones, the Orrery Heart's shards), after evasion and before guards: a charge takes the whole blow. Spells, hazards, falls and Sifrit's tangle burn never spend one."
  - "glanceBlow gives one charge back on a glance while charges last, up to the largest count granted."
  - "Shared Resolve's companions still get the shield: castOnPlayer takes `companionBundle`."
  - "GUARD_IDS (broadsword Adaptive Guard and Perfect Form, staff Sweeping Ward) use the same charges, named a guard in messages and on the HUD."
traps:
  - "afterimages.js has no imports, so playerEntity.js and glance.js can import it without a cycle. Keep it that way."
tags:
  - "abilities"
  - "short-blade"
  - "shield"
  - "balance"
---

# Combat Abilities: Short Blade Afterimages

Short blade guards (Battle Prayer, Twin Guard, Shared Resolve, Hundredfold Blessing) used to grant a share-of-health
shield from the shared ability pool. A broken pool stayed empty for 50 to 100 s, so recasts gave nothing, and one hard
blow broke a 12% shield at once. The owner chose charges instead (2026-12-11): each stops one enemy blow outright, and
a glance gives one back, which rewards the dodge and leather play short blades lean on.

The counts (2, 2, 3, 4) are placeholders for the owner's balance review. The cast says "Afterimages: N", and each block
says how many are left on the message line. There is no HUD counter yet.
