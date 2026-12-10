---
slug: "gifted-shield-merge-and-cast-level-cap-overview"
title: "Merging Gifted Spells Into Existing Effects, Cast Level Cap, and Exact Quest Marks"
domain: "magic"
kind: "overview"
parent: null
files:
  - "src/magic/effects.js"
  - "src/magic/allyCast.js"
  - "src/net/wire.js"
  - "src/characters/playerEntity.js"
  - "src/systems/quest/questBridge.js"
  - "src/ui/questMarks.js"
  - "src/ui/questTracker.js"
  - "src/scenes/worldModes.js"
  - "src/travel/travelViewMarks.js"
routes: []
tables: []
replacesBible:
  - "01-Overview/bugs/Field-Bugs-2026-10-22d.md"
related:
  - "peer-art-lru-sweep-and-boat-arc-glide"
  - "doorless-graveyard-check-and-revenant-lair-mending"
  - "online-coop-party-quest-trade-and-ally-cast"
  - "come-sail-away-online-peer-boats-and-aboard"
  - "revenant-lairs-thefts-and-companions"
invariants:
  - "In `applySpell` (`src/magic/effects.js`), a cast identifies entries added during the current invocation against a `prior` Set captured before execution rather than array length."
  - "`findInc` merges into an entry created by the current cast only when `bundleAlly` and `bundleDuel` tags match, folding multi-Shield ally gifts into one `damageSpellShieldPool` (`src/characters/playerEntity.js`) separately from ability Shields (`abilityPool` set)."
  - "Ally and gifted cast levels clamp to `ALLY_CAST_LEVEL_MAX = 30` (`src/magic/allyCast.js`) on sender, receiver, and companion gifts; wire frames accept up to `CAST_LEVEL_MAX = 45` (`src/net/wire.js`), and gift/wire spellmaker checks enforce Method D (`magBaseHigh + 4 * magLevelHigh <= 500`, `durBase + durMod <= 120`, `chanceBase <= 50` on `20,255`, classic `<= 100` on Drain/Fortify/Heal Attribute/Summons, `durBase <= 60` on Hard CC, Wall of Earth, and Decoy), while `MAX_SCALING_LEVEL_MAX = 100` backs spellbook scaling sliders."
  - "`questMapMarks` (`src/ui/questMarks.js`) feeds from `questTracker` views, showing dungeon quest markers only at the Exact guidance tier (`dungeonQuestMarksHere` in `src/scenes/worldModes.js`)."
traps:
  - "A Cure effect inside a multi-effect bundle rebuilds `activeEffects` (`cureAllOfKind`), shifting array indices and breaking length-based slice tracking."
  - "`questBridge` logs lens failures once per session (`warnNewsOnce`) while keeping the quest machine ticking."
dfu:
  - "Assets/Scripts/Game/MagicAndEffects/EntityEffectManager.cs"
  - "Assets/Scripts/Game/Entities/DaggerfallEntity.cs"
tags:
  - "magic"
  - "ally-cast"
  - "shield"
  - "quest-marks"
---

# Merging Gifted Spells Into Existing Effects, Cast Level Cap, and Exact Quest Marks

Gifted spell bundling, cast level clamping, and quest marker filtering coordinate across `src/magic/effects.js`, `src/magic/allyCast.js`, `src/net/wire.js`, and `src/ui/questMarks.js`, alongside peer sprite bounds (`peer-art-lru-sweep-and-boat-arc-glide`) and revenant lair relocation (`doorless-graveyard-check-and-revenant-lair-mending`).

- **Incumbent merging and prior set (`src/magic/effects.js`, `src/characters/playerEntity.js`):** In `applySpell`, a cast identifies entries added during the current invocation against a `prior` Set captured before execution rather than array length, because a Cure effect (`cureAllOfKind`) rebuilds `activeEffects` and shifts array indices. `findInc` merges into an entry created by the current cast only when `bundleAlly` and `bundleDuel` tags match, folding multi-Shield ally gifts into one `damageSpellShieldPool`.
- **Cast level clamping (`src/net/wire.js`, `src/magic/allyCast.js`):** Outgoing and incoming ally and gifted cast levels clamp to `ALLY_CAST_LEVEL_MAX = 30`, so an ally gift's top magnitude stays 3100 (100 + 100 x 30), while the wire accepts `CAST_LEVEL_MAX = 45` for a player's own casts; clients older than this change refuse a cast or hit frame past the old limits (30 levels, 255 per setting).
- **Quest lens safety and exact dungeon marks (`src/systems/quest/questBridge.js`, `src/ui/questMarks.js`, `src/ui/questTracker.js`, `src/scenes/worldModes.js`, `src/travel/travelViewMarks.js`):** `questBridge` catches lens inspection failures with `{ windows: false }` and logs once per session via `warnNewsOnce` while keeping the quest machine ticking. `questMapMarks` reads `questTracker` views and renders dungeon quest markers (`dungeonQuestMarksHere`) only at the Exact guidance tier.
