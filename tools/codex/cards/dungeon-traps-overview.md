---
slug: dungeon-traps-overview
title: "Dungeon Traps Port: Seeded Layout, Triggers, and Room Settings"
domain: systems
kind: overview
parent: null
files:
  - src/systems/dungeonTraps/trapLaw.js
  - src/systems/dungeonTraps/trapArt.js
  - src/systems/dungeonTraps/dungeonTraps.js
  - src/systems/dungeonTraps/dungeonTrapsHost.js
  - src/scenes/dungeonContext.js
  - src/platform/onlineLane.js
  - vendor/dungeon-traps/README.md
routes: []
tables: []
replacesBible: []
related:
  - online-coop-shared-dungeon-and-interior-rooms
  - dungeon-exploration-aids-overview
invariants:
  - "Traps are laid on the first dungeon frame from editor markers 199.15 and 199.19, seeded by the map id, with every layout ray filtered to the static `dungeon` collider bucket, so every client lays the same traps whichever doors are open."
  - "Traps are placed at least 3 m from doors and movers, measured from their rest matrix (`object.base`) and bounding sphere, never their live matrix."
  - "Online `dungeon-traps` is a whole room mod (ONLINE_WHOLE_MODS): every key reads its shipped default."
  - "Each client runs its own traps for its own player; no trap state goes on the wire, and monsters neither trigger nor take trap damage."
  - "Trap meshes live in pseudo-archive 112396 (TRAP_ARCHIVE) and join the level's `dynamicDraws` only while shown."
traps:
  - "City castles, made levels (gate arena, arena floor, ketch, Shattered Hour, Super tier) and the Ocean Holes abyss get none (`trapsBelongHere`)."
  - "A same-dungeon load calls `dungeonTraps.reset()`, which re-lays the traps on the next frame."
dfu: []
tags:
  - dungeon
  - traps
  - mod-port
  - goatboy-11
---

# Dungeon Traps Port

GoatBoy-11's Dungeon Traps 1.2.1, ten of its twenty kinds: spikes, arrows, darts, blades, bear traps, rockfall, glyphs, gas, alarms, flame jets. `trapLaw.js` holds the pure rules (`pickSites`, `detectChance`, `disarmResult`, `trapDamage`); `dungeonTraps.js` lays and runs them; `dungeonTrapsHost.js` reads the settings and lends poison, fire saves, glyph spells (cast with `bypassChance`, saves still apply) and the movement hold (`registerPlayerHold('dungeonTraps')`).

The dungeon host wires it with `TRAPS1` lines: the frame tick in `drawFoes`, `targets()`, the `trap:<i>` arm of `takeLoot` (Grab presses the trigger, Steal tries to disarm it, and Info describes it), the hover namer, `reset()` on load and `dispose()` on destroy.
