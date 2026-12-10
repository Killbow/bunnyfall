---
slug: "dynamic-skies-port-quirks"
title: "Dynamic Skies Port Quirks"
domain: "rendering"
kind: "subcard"
parent: "weather-arc-overview"
files:
  - "src/weather/dynamicSkies.js"
routes: []
tables: []
replacesBible: []
related:
  - "weather-arc-overview"
invariants:
  - "The preset's cloud `Direction` overwrites the random wind direction rolled in `initMaterial`."
  - "`_CloudSunScale` takes the top cloud layer's `SunColorScale`, as the original mod does."
  - "`_TwinkleTex_ST` takes the stars' tiling and offset."
traps:
  - "`_MasserTidalAngle` is not a shader property, so `_MoonTidalAngle` keeps the material's value."
  - "The star field textures use bilinear filtering where the original mod imports them with point filtering. The twinkle masks and noise stay point-filtered."
dfu: []
tags:
  - "weather"
  - "sky"
  - "shader"
---

# Dynamic Skies Port Quirks

`src/weather/dynamicSkies.js` ports the dynamic skies mod onto one sky material. These quirks mark where the ported code keeps or departs from the original mod.
