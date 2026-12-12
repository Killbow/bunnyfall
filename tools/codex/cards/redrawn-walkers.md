---
slug: redrawn-walkers
title: "Redrawn Walkers: New Art for the Walking Townsfolk"
domain: world
kind: overview
parent: null
files:
  - src/characters/walkerArt.js
  - src/characters/walkerSheets.json
  - src/scenes/shared.js
  - src/characters/mobilePerson.js
  - tools/walkerSprites.mjs
routes: []
tables: []
replacesBible: []
related:
  - wild-critters
  - townsfolk-outfits-overview
invariants:
  - "Every walker archive has one sheet, public/art/bunnyfall-walkers/<archive>.png, and all 22 rectangles in walkerSheets.json: records 0-4 with 4 frames each, record 5 with 2."
  - "A redrawn frame keeps the classic frame's canvas at twice its resolution, with the same foot line and centre, so the walker stands and moves as the classic one did."
traps:
  - "The entries are not lazy: walker frames are drawn the moment they are asked for, and a lazy entry is skipped when its archive preloads, so the classic art would show."
  - "The world preloads every race's walker archives, so all 24 sheets load at boot: one file per walker keeps that to 24 requests."
  - "Never let the image tool invent the walk cycle: its frames do not alternate the legs. Repaint the classic pose sheet (a trace-over) instead."
  - "With Morrowind People on, the nearest walkers are drawn as 3D bodies; the sprites show for the rest."
dfu: []
tags:
  - townsfolk
  - sprites
  - art
---
# Redrawn Walkers: New Art for the Walking Townsfolk

The classic walking townsfolk (`PERSON_TEXTURES` in `mobilePerson.js`, archives 381-398 and 451-456) have redrawn
frames. Each walker is one sheet (`public/art/bunnyfall-walkers/<archive>.png`) with its frame rectangles in
`walkerSheets.json`. `walkerArt.js` registers every frame with `addVendorTextures` as a `build` entry that crops it
from the sheet, downloaded and decoded once. `installWalkerArt` runs with the other art installs in `shared.js`. The
guard (399) keeps its classic art.

## Making the frames (`tools/walkerSprites.mjs`)

1. `pose --archive N` draws the classic archive as a 1024x1536 pose sheet: 4 columns by 6 rows of 256-pixel cells
   (front, front three-quarter, side, back three-quarter and back walk rows, then idle), each frame at twice its size
   and the idle row at its size in the world.
2. The image tool repaints that sheet in the new style and keeps every pose and place. The prompt names the
   character and asks for the same grid and poses on a transparent background.
3. `slice sheet.png --archive N` maps each repainted cell back onto its classic frame through the same placement,
   drops specks and the soft glow, packs the frames into the archive's sheet and writes its rectangles into
   `walkerSheets.json` (`--frames dir` also writes loose frames). Check each result by eye: the tool sometimes paints
   an opaque panel behind the figures, and the answer is a new repaint.

The game plays the 4 walk frames in order at 4 per second and mirrors rows 1-3 for the other side.
