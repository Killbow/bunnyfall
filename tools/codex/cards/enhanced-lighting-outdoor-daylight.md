---
slug: enhanced-lighting-outdoor-daylight
title: "Enhanced Lighting Outdoors: Sky Fill, Seasonal Sun Path, and Outdoor AO"
domain: rendering
kind: subcard
parent: enhanced-lighting-lane-overview
files:
  - src/render/outdoorLight.js
  - src/scenes/frame/skyFrame.js
  - src/world/worldClock.js
  - src/render/enhancedSky.js
  - src/render/renderer.js
  - src/render/enhancedLighting.js
  - src/render/airPass.js
routes: []
tables: []
replacesBible: []
related:
  - enhanced-lighting-lane-overview
  - enhanced-lighting-air-pass-post-chain
  - enhanced-lighting-shadow-maps-and-casters
  - sky-weather-and-lighting
invariants:
  - "Only the Enhanced lane changes: skyFrame calls outdoorLight when renderer.lightingLane and renderer.outdoorLight are set (syncLightingLane, off with ?outdoorLight=dfu). Otherwise exteriorAmbient, SUN_RIG_COLOR, sunTilt 0 and the 0.8 m AO remain as in Daggerfall Unity."
  - "The host tints the flat ambient (moon, dread, sunbaby, brass, Ether) first; outdoorTrilight shapes that result into sky and ground, so every tint reaches all three."
  - "sunDirection and sunSkyDirection share worldClock's sunTilt, so the drawn sun and the shadows agree. sunTiltFor puts a noon at 19 degrees (midwinter) to 65 degrees (midsummer)."
  - "renderer.setAoReach lasts one world frame: interiors and dungeons, which skip skyFrame, fall back to AIR_AO_RADIUS and AIR_AO_STRENGTH."
traps:
  - "The terrain takes the trilight's sky value as its ambient; billboards, characters and water still read the flat ambient (the sides)."
dfu: []
tags:
  - lighting
  - sun
  - ambient
  - ao
---

# Enhanced Lighting Outdoors

Daggerfall Unity lights the open world with a flat 0.9 ambient, a 0.6 sun and a lamp on the player, and its sun climbs straight overhead all year. Through the lane's tone curve, sunlit and shaded walls differed by only a few percent, and shadows were short stubs.

`src/render/outdoorLight.js` (LIGHT1) replaces that on the Enhanced lane:

- **Sky fill:** the sides use `OUTDOOR_EQUATOR_CLEAR`, the sky above is bluer (`OUTDOOR_SKY_K_*`), and the ground bounce is warm and dim (`OUTDOOR_GROUND_K`). Overcast keeps the light in the sky fill. Night is unchanged.
- **Sun:** the lane applies `OUTDOOR_SUN_GAIN = 2.6` to the clock's sun, which warms from `OUTDOOR_SUN_HIGH` to `OUTDOOR_SUN_LOW` below a height of 0.32. The arc leans south (+z) by `sunTiltFor(dayOfYear)` (latitude 48, solstice day 351).
- **Player lamp:** the lamp uses `OUTDOOR_INDIRECT_GAIN = 0.3`.
- **AO:** the reach is `OUTDOOR_AO_REACH = 2.2` m at strength 1.8, so buildings look grounded.
