---
slug: dungeon-shapes
title: Dungeon shapes for world-sized medium dungeons
domain: world
kind: subcard
parent: dungeon-exploration-aids-overview
files:
  - src/world/dungeonShapes.js
  - src/world/smallerDungeons.js
  - src/net/dungeonRoomTags.js
  - src/net/wire.js
  - src/world/dungeonLabel.js
  - src/systems/quest/questRepair.js
  - tools/dungeonShapes.test.mjs
routes: []
tables: []
related:
  - dungeon-sizing-and-online-quest-relay
  - online-coop-shared-dungeon-and-interior-rooms
invariants:
  - "`onlineDungeonSize` still draws small, medium or full per map id. `worldDungeonSize` turns a medium draw into a shape from `DUNGEON_SHAPES` (salt `SHAPE_SALT`) and a quarter turn (salt `TURN_SALT`), so every client builds the same layout."
  - "The shape named 'medium' is the original pair: it keeps `MEDIUM_LAYOUT`, its stamps (3 or 5) and its room tag `.m`. The other shapes are laid out by `shapeRows`: interiors first (start at 0,0), then a border on every open side."
  - "Each new shape has its own save stamp (6 to 12) and its own room tag letter, so a save or a room memory from another layout is never applied to it (`needsStartWarp`, `DUNGEON_TAG_SRC`)."
  - "Elite dungeon sites read `onlineDungeonSize`, not the shape, so the site list does not move."
  - "Every interior block the shapes can draw has the same two doorways on all four sides (offsets about 15.5 m at floor 32 and 35 m at floor 12.8), so any edge-joined set of cells connects. M and S blocks never reach a shape."
traps:
  - "Reordering, renaming or reweighting `DUNGEON_SHAPES` moves dungeons to other shapes; a dungeon that changes shape gets a new stamp and room, but a change of turn alone does not. Append shapes and pin the draw in the test."
  - "Every room key pattern must use `DUNGEON_TAG_SRC`; a hand-written `[ms]` refuses the new rooms."
tags:
  - dungeon
  - dungeon-size
  - layout
---

Before the shapes, half the world's dungeons were the same two blocks in a row. A medium draw now picks one of eight shapes: pair, line of three, bend, tee, two-by-two ring, zigzag, hook and five-block cross. Small and full dungeons are unchanged, as is the offline Medium Dungeons setting.
