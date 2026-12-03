---
slug: air-life-birds-shafts-and-fireflies
title: "Life in the Air: Birds, Sun Shafts, Blossom, Leaves, Butterflies, Fireflies"
domain: rendering
kind: subcard
parent: weather-arc-overview
files:
  - src/weather/atmosphereHost.js
  - src/render/atmosphere.js
  - src/weather/worldWeather.js
  - src/scenes/frame/skyFrame.js
  - src/scenes/frame/airFrame.js
  - src/mods/features.js
routes: []
tables: []
replacesBible: []
related:
  - weather-arc-overview
  - enhanced-lighting-outdoor-daylight
  - sky-weather-and-lighting
invariants:
  - "AIR1: the layer is built for the Enhanced skin unless ?atmo=off; the 'air-life' feature (pref airLife, initial true) empties it at once without rebuilding. It used to need ?atmo=on."
  - "Only outdoors and never in a desolate place: indoors and in dungeons every count drops to 0 and nothing draws."
  - "Season picks the drift (spring blossom, summer motes, autumn leaves, winter none); fireflies need warm nights, butterflies fine days; rain stops all three."
  - "Sun shafts lean along the sun of the clock, tilted south by sunTiltNow (worldClock.js), so they agree with the shadows of the outdoor daylight lane."
  - "A shaft shows by how squarely the camera looks into the light through it (shaftFacing, SHAFT_SEE): full looking toward the sun, nothing with the sun behind."
traps:
  - "Every sun disc must ride the tilted arc: Dynamic Skies' sunLightDirection reads sunTiltNow too, or the disc and the light part ways (up to 70 degrees in winter)."
  - "?atmoSeason= pins the season of the air only; the ground and trees keep the calendar season."
  - "A frame or draw that throws stills the air for the session (broken) and logs [atmo] once, so a bug never takes the frame down."
dfu: []
tags:
  - atmosphere
  - particles
  - weather
---

# Life in the Air (AIR1)

`src/render/atmosphere.js` is one instanced draw of up to 700 sprites: drift on the wind, butterflies that shy from the player, fireflies near the ground, bird flocks every 14 to 26 seconds, and sun shafts while the sun stands between heights 0.1 and 0.4. `atmosphereHost.js` steps it from `skyFrame.js` and draws it in `airFrame.js`; `?atmoDebug` exposes it as `window.__atmo`.
