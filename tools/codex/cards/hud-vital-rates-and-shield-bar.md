---
slug: "hud-vital-rates-and-shield-bar"
title: "HUD Vital Rates and the Shield Bar"
domain: "ui"
kind: "subcard"
parent: "ui-arc-overview"
files:
  - "src/ui/enhancedHud.js"
  - "src/ui/vitalRates.js"
  - "src/ui/hudShield.js"
  - "src/ui/statusTips.js"
  - "src/characters/playerEntity.js"
  - "src/ui/enhancedStyle.js"
  - "src/ui/enhancedPlusStyle.js"
  - "src/ui/grimoireDress.js"
  - "src/mods/features.js"
  - "src/ui/settingsMap.js"
routes: []
tables: []
related:
  - "gifted-shield-merge-and-cast-level-cap-overview"
  - "combat-abilities-budgets-shields-and-procs"
  - "ui-hud-fade-and-item-window-seams"
invariants:
  - "`createVitalRates().update` predicts per-second change from the game's own regen, fatigue, poison, and Regenerate rules plus a measured residual; while health is refereed (`hudHealth(...).from === 'referee'`) the HUD shows no health rate and no Shield bar."
  - "`shieldView` shows spell shields (`abilityPool == null`) as one stack, since a broken spell shield passes its overflow to the next (`drainShieldList`); an ability shield shows only when no spell shield is active, and the other tier follows as `+N`."
  - "Shield points are `shieldAbsorbsLeft` (points times soak mods), the same number the Shield tooltip shows."
  - "A stack that breaks shatters; one that lapses or is Dispelled fades over `SHIELD_LAPSE_MS`; a pool breaking inside an active stack drops a chunk only."
traps:
  - "`vitalRates.js` keeps its own catch-up cap: importing `worldTick` from the HUD forms an import cycle."
  - "The Shield bar sets `shielded` on the health row so the health label and percent hide under it; Calm HUD does not fade while a shield is active."
tags:
  - "hud"
  - "shield"
  - "vitals"
---

# HUD Vital Rates and the Shield Bar

Two HUD features, both on by default and listed under Settings, Interface, HUD (`vital-rates`, `shield-bar`).

- **Rates (`src/ui/vitalRates.js`):** `drawVitalExtras` in `enhancedHud.js` writes `+1.2/s` or `-3/s` between each bar's name and percent, hidden while resting, at a full or empty bar that cannot move, and on phones.
- **Shield bar (`src/ui/hudShield.js`):** a purple bar laid over the health track with a held loss strip, falling chunks, shards on a break, a stepped fade on a lapse, and the soonest lapse in seconds from the measured round rate. Grimoire draws it as a recoloured vial tube; reduced motion drops chunks and shards.
