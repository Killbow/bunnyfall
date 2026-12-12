---
slug: intro-film
title: "The Intro Film: Baked Game Scenes Rendered Offline"
domain: tooling
kind: overview
parent: cinema-mode
files:
  - src/scenes/capture.js
  - tools/cinema.mjs
  - tools/introRender.mjs
  - tools/introRender/render.js
  - tools/introRender/scene.js
  - tools/introRender/shaders.js
  - tools/introWalkers.mjs
  - tools/introFilm.json
  - src/ui/introScreen.js
routes: []
tables: []
replacesBible: []
related:
  - cinema-mode
  - ui-arc-front-door-intro-and-brand
invariants:
  - "Only src/assets/intro/film.webm ships; the baked scenes and walk cycles stay in scratch/bake (they hold ARENA2 pictures)."
  - "Each shot starts on a cue of src/ui/introCue.js, or a cue plus seconds ('MELODY_TIME+4.16'), and plays to the next shot's start."
  - "Billboards stand on their point and their pictures arrive bottom row first, as the game's renderer has them."
traps:
  - "Headless Chrome on Windows falls back to SwiftShader: introRender launches Chrome with --use-angle=d3d11."
  - "Terrace tops carry no tile map: the renderer borrows the one of their pixel, as sceneFrame.js does."
  - "A camera path is lifted over roofs (the roof map); a street shot already checked open sets roofs: false."
dfu: []
tags:
  - intro
  - film
  - cinema
---
# The Intro Film: Baked Game Scenes Rendered Offline

1. **Bake** (`node tools/cinema.mjs bake`): the game boots with `?world&cinema&capture`. `capture.js` keeps CPU copies
   of meshes, terrain, flats and pictures, and `window.__capture` packs the land round the camera into
   `scratch/bake/<name>.scene.bin`, with door positions in `<name>.doors.json`.
2. **Walk cycles** (`ARENA2_PATH=... node tools/introWalkers.mjs`): five walking facings of each class sprite.
3. **Render** (`node tools/introRender.mjs sheet|film [shots]`): `tools/introRender/` draws the scenes under the intro
   sky. Shots in `tools/introFilm.json` take camera `keys` (planned over ground and roofs), `sky`, `tint`, `crowd`
   (townsfolk scattered on open ground, kept `near` m from the lens) and `walkers` (class sprites on paths, facing by
   the eight sectors of the game). `film` writes VP9 `film.webm`, which `introScreen.js` plays under the live eyes, stars,
   narration and title. `map <scene>` draws a top-down planning map.
