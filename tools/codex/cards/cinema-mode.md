---
slug: cinema-mode
title: "Cinema Mode: Clean Pictures and Film of the World"
domain: tooling
kind: overview
parent: null
files:
  - src/scenes/cinema.js
  - src/main.js
  - src/ui/namePicker.js
  - src/scenes/world.js
  - tools/cinema.mjs
  - src/scenes/capture.js
routes: []
tables: []
replacesBible: []
related:
  - ui-arc-front-door-intro-and-brand
  - intro-film
invariants:
  - "?cinema implies ?shot, ?class=1, ?novideo and ?nofoes: applyCinemaFlags writes them into the address before main.js builds its params, because many modules read location.search themselves."
  - "In cinema the name prompt never opens, the world skips frameHudPhase (HUD, weapon, hover labels) and every page element but the canvas is hidden."
  - "window.__cinema.play flies keys [seconds, x, y, z, yaw, pitch] in real time on a Catmull-Rom curve, with yaw unwrapped so it never turns the long way round."
traps:
  - "Keys are absolute world metres, and the floating origin moves them as the camera travels far: read poses in the same boot that films them, or give a shot start: relative."
  - "tools/cinema.mjs film flies the keys once at half speed to stream the land in before recording; a first flight records pop-in."
  - "The tool defaults to sunny weather and summer: the world otherwise rolls the weather, and the weather law (biomeprecip) lays snow cover from the calendar whatever ?season says, so the tool sends biomeprecip=off unless a spot sets liveWeather."
  - "Headless Chrome on Windows renders in software; the tool opens a shown window on the machine's own Chrome."
dfu: []
tags:
  - cinema
  - screenshots
  - film
  - probes
---
# Cinema Mode: Clean Pictures and Film of the World

`/play/?world&cinema&region=Daggerfall&loc=Daggerfall&tod=06:10` boots straight into the world with no character
creation, name prompt, HUD or interface: only the 3D view. It is the base for any picture or footage of the game: the
intro film, store pictures, docs.

- **The page (`src/scenes/cinema.js`):** `cinemaOn`, `applyCinemaFlags` (the implied flags), `hideCinemaPage` (one
  style rule) and `installCinemaCamera`, which gives `window.__cinema` with `pose`, `play(keys)`, `stop` and
  `record(keys)` (the canvas through `captureStream` and `MediaRecorder`, VP9 WebM as base64).
- **The tool (`tools/cinema.mjs`):** `stills <spots.json>` saves one PNG a spot, placed by `pose` (absolute) or
  `move`, `yaw`, `pitch`, `eye` (from where the place starts you; `"log": true` prints the camera for writing keys).
  `film <shots.json>` records one WebM a shot from its `keys`. `W`, `H` set the size (1920x1080 by default).
  `bake` packs the land round a place for the offline intro renderer (card `intro-film`).
