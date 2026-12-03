---
slug: death-fall-topple-and-dust
title: "Death Fall: Slain Enemies Topple and Land in Dust"
domain: combat
kind: subcard
parent: combat-impact-hit-stop-and-hurt-edge
files:
  - src/combat/deathFall.js
  - src/characters/exteriorFoes.js
  - src/characters/cityGuards.js
  - src/scenes/dungeonContext.js
  - src/characters/corpseMarker.js
routes: []
tables: []
replacesBible: []
related:
  - combat-impact-hit-stop-and-hurt-edge
  - damage-and-hit-resolution-across-modes
invariants:
  - "On with combat impact only (combatFeelOn); off, the corpse replaces the body at once as before."
  - "startDeathFall copies the living batch (record, frame, size, flip, conceal, tint, dye) at the kill, before the pool releases it, and returns when the corpse may show; holdCorpse keeps the corpse at size 0 until then."
  - "The copy lands on the floor the corpse lands on (the ground option, floorLanding), so a foe slain mid-leap or a flyer falls from the floor. It only ever moves down."
  - "The copies draw with the host's flats: exteriorFoes batches() (street foes and the watch) and the dungeon's mobile list. Never from a sprite effects layer, where billboards float."
  - "A body restored dead from a save or the stream (setFoeDead) does not fall again."
traps:
  - "The fall tips with the billboard shader's uTip (batch.tip), as a felled tree does; the way uses the camera's right from the last sprite effects pass."
  - "At most MAX_LIVE (12) falls at once; the oldest lands at once."
dfu: []
tags:
  - combat
  - feel
  - corpses
---

# Death Fall (FEEL2)

`src/combat/deathFall.js`: a slain enemy stands for `HOLD_S` (0.05 s), tips over its feet under gravity for `FALL_S` (0.4 s) to `ANGLE` (84 degrees), mostly to one side (alternating) and partly away from the killer, lies `LIE_S`, then the corpse shows and a pixel dust puff plays (`dustSheet`, painted once on a canvas, drawn in the sprite effects pass). Tests: `tools/deathFall.test.mjs`.
