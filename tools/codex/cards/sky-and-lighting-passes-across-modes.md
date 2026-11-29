---
slug: sky-and-lighting-passes-across-modes
title: "Sky and Lighting Passes Across Modes"
domain: rendering
kind: overview
parent: null
files:
  - src/scenes/shared.js
  - src/render/skyRenderer.js
  - src/render/enhancedSky.js
  - src/render/dynamicSkiesRenderer.js
  - src/render/bazaarSkyPass.js
  - src/render/bazaarPortalPass.js
  - src/render/sdSky.js
  - src/render/enhancedLighting.js
  - src/scenes/bazaarBetwixtRoom.js
  - src/scenes/frame/skyFrame.js
  - src/scenes/frame/sceneFrame.js
  - src/scenes/frame/airFrame.js
  - src/scenes/world.js
  - src/scenes/worldModes.js
  - src/systems/eliteDungeons/edAtmos.js
routes: []
tables: []
replacesBible: []
related:
  - sky-weather-and-lighting
  - enhanced-lighting-lane-overview
  - enhanced-lighting-air-pass-post-chain
  - bazaar-betwixt-sanctum-and-portal
  - sky-ketch-look-hourly-light-and-air
invariants:
  - "`syncLightingLane` (`src/render/enhancedLighting.js`) installs `EL_LANE` (`EL_MAX_LIGHTS = 48`, linear `elDecode3`/`elDecodeN`, and `elTonemapRGB`) onto `Renderer` across all hosts."
  - "`createSkyFrame` (`src/scenes/frame/skyFrame.js`) drives exterior weather fronts, `setMoonlight`, `setLighting`, `setIndirectLight`, and `setWindowEmission` before `sceneFrame.js` and `airFrame.js`."
  - "Interior and dungeon frames in `src/scenes/worldModes.js` explicitly clear `setMoonlight(null)` and `setIndirectLight` so exterior night globals never leak indoors."
  - "Bespoke stages override shell lighting in `worldModes.js`, including `BazaarSkyPass` (`src/render/bazaarSkyPass.js`), `SdSkyRenderer` (`src/render/sdSky.js`), `isGateArena`, `isEgHall`, `isKetchShip`, and `edAtmosFrame`."
traps:
  - "Classic `SkyRenderer` (`src/render/skyRenderer.js`) caches at most `SKY_FILES_KEPT` (`2` in `src/scenes/shared.js`) `SKY??.DAT` panoramas; fast travel and save loads must call `sky.weatherJump()` so fronts snap instead of easing."
  - "Building interiors apply `interiorGrade` (`adaptMax: 1.2`) and `interiorLightColor` (`EL_INTERIOR_LIGHT_SCALE = 0.5`), except `bazaarBetwixt`, which runs `applyBazaarLighting` (`src/scenes/bazaarBetwixtRoom.js`)."
  - "Dungeons must set `windowEmissionRGB('day')` every frame so night window tints left on `Renderer` by exterior scenes do not tint dungeon textures amber."
dfu: []
tags:
  - sky
  - lighting
  - tonemap
  - weather
  - bazaar
  - wilds
  - interiors
  - dungeons
  - stages
---

# Sky and Lighting Passes Across Modes

Sky panoramas, weather fronts, point-light culling, ambient curves, and linear tonemapping share `Renderer` state with per-mode overrides.

- **Exterior skies (`src/scenes/shared.js`, `src/scenes/frame/skyFrame.js`):** `shared.js` mounts `SkyRenderer` (`SKY??.DAT` day frames and `nightSkyImageName` stars in `src/render/skyRenderer.js`, capped at `SKY_FILES_KEPT = 2`), `EnhancedSkyRenderer` (`src/render/enhancedSky.js`), `DynamicSkiesRenderer` (`src/render/dynamicSkiesRenderer.js`), and `SunbabySkyRenderer`, easing over `WEATHER_EASE_MINUTES`. `frameWeatherPhase` and `frameSkyPhase` set sun, `setMoonlight`, `setIndirectLight`, fog, and `setWindowEmission`; `sceneFrame.js` uploads `nearestLights` via `setPointLights`, and `airFrame.js` draws grass, precipitation, and haze.
- **Enhanced Lighting (`src/render/enhancedLighting.js`):** `syncLightingLane` installs `EL_LANE` (`EL_MAX_LIGHTS = 48`), decoding sRGB inputs (`elDecode3`, `elDecodeN`), evaluating clustered lights (`EL_CLUSTER_GLSL`) and `elScatter`, and tonemapping via `elTonemapRGB`.
- **Interiors, dungeons, and stages (`src/scenes/worldModes.js`):** Interiors clear moonlight and indirect light, scale bulbs with `interiorLightColor`, cap exposure with `interiorGrade`, and call `everyLightCasts`. Dungeons apply `dungeonAmbient`, `dungeonTrilight`, `dungeonFog`, `lanternColor`, and `windowEmissionRGB('day')`. Scenario stages override these defaults: `bazaarBetwixt` runs `applyBazaarLighting` (`src/scenes/bazaarBetwixtRoom.js`) and `BazaarSkyPass` (`src/render/bazaarSkyPass.js` via `src/render/bazaarPortalPass.js`) for the Aurbic sky, while dungeon stages branch for `isGateArena`, `isSdRealm` (`SdSkyRenderer` in `src/render/sdSky.js`), `isEgHall`, `isArenaFloor`, `isKetchShip`, and `edAtmosFrame` (`src/systems/eliteDungeons/edAtmos.js`).

## Invariants

- `Renderer` lighting globals persist across frames, so each mode writes ambient, moonlight, indirect light, fog, and window emission before `beginFrame`.
- When `EL_LANE` is off, `iilSyncLane` warms and shadows indoor and non-mine dungeon lamps.

## Traps

- Running `interiorLightColor` or `iilSyncLane` inside `bazaarBetwixt` dims Aurbic sanctum lights meant for `applyBazaarLighting`.
- Reapplying weather dim in `airFrame.js` grass draws double-darkens rainy fields.
