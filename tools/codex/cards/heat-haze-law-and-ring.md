---
slug: "heat-haze-law-and-ring"
title: "Heat Haze Law, Daylight Ramp, and Fade"
domain: "rendering"
kind: "subcard"
parent: "weather-arc-overview"
files:
  - "src/weather/heatHaze.js"
routes: []
tables: []
replacesBible: []
related:
  - "weather-arc-overview"
invariants:
  - "Haze runs only outdoors in the Desert or Desert2 climate (Subtropical when `allowSubtropical` is on), between hours 6 and 18, under sunny weather (strength 1) or cloudy weather (0.5)."
  - "Strength is scaled by a 30-minute smoothstep daylight ramp at dawn and dusk."
  - "Intensity eases toward its target with `1 - exp(-dt / 0.8)` and drops to 0 at once when the frame is ineligible or the mod is off."
traps:
  - "`hazeNoise` must keep single-precision math and the draw order (red lattice value, then green, per point), or the noise bytes differ from the original."
dfu: []
tags:
  - "weather"
  - "haze"
  - "desert"
---

# Heat Haze Law, Daylight Ramp, and Fade

`createHeatHaze` in `src/weather/heatHaze.js` returns the haze ring each frame from the climate, hour, and weather. `meetsRules` decides eligibility, `daylightStrength` ramps at dawn and dusk, and `tick` eases the current intensity toward its target.
