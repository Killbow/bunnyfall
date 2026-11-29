---
slug: world-texture-filter
title: "World Texture Filter: Point, Bilinear, Trilinear, and Quality Anisotropy"
domain: rendering
kind: overview
parent: null
files:
  - src/render/worldTextureFilter.js
  - src/render/renderer.js
  - src/platform/settings.js
  - src/combat/fpsWeapon.js
  - src/combat/weaponWidget.js
  - src/combat/fpsSpellCasting.js
  - src/ui/hud.js
  - src/ui/videoPlayer.js
routes: []
tables: []
replacesBible: []
related:
  - port-ledger-settings-layers-and-tiers
invariants:
  - "Under Point (`Video/MainFilterMode` 0, the default) every path keeps the filter it had before the setting was read: NEAREST, and NEAREST_MIPMAP_NEAREST over a mip chain."
  - "World art is a mip-mapped upload without its own `sampler` and not `smooth`, or an upload with `world: true`. Emission maps follow their albedo."
  - "Quality anisotropy applies off Point only: 1 below Beautiful, 9 (capped by the driver) at Beautiful and Fantastic."
  - "The ground arrays take the filter's magnification; Ground sharpness keeps their minification and anisotropy."
traps:
  - "A texture keeps what it was given at upload. `filterWorldTexture` records it so `refilterWorldTexture` can bring it to a later setting."
  - "`GUI/VideoFilterMode` defaults to Point through `PORT_DEFAULTS`; DFU ships Bilinear."
dfu:
  - MaterialReader.cs
  - FPSWeapon.cs
  - FPSSpellCasting.cs
  - DaggerfallVideo.cs
  - HUDCompass.cs
tags:
  - texture-filter
  - sampler
  - anisotropy
  - settings
---

# World Texture Filter

`src/render/worldTextureFilter.js` reads DFU's `Video/MainFilterMode` and applies Unity's three modes: Point, Bilinear (linear within a mip level, nearest level), and Trilinear (linear between levels too).

- **World art:** `uploadTexture` and `uploadEmissionTexture` in `src/render/renderer.js` call `filterWorldTexture`, as DFU's `MaterialReader` sets the filter on model, flat, and terrain materials. UI art, smoothed pictures, the sky, and textures with their own sampler keep their filters.
- **Later changes:** a cached texture, emission map, or glass mask is re-filtered (`Renderer._worldHit`) when a scene asks for it again.
- **Ground:** `_setGroundSampler` sets the tile arrays' magnification from the filter at upload and in `applyGroundSharpness`.
- **Weapon and spell hands:** their uploads pass `world: true`. Off Point, `spriteFilterScale` draws them 1% larger, as DFU's `FPSWeapon` and `FPSSpellCasting` do.
- **Quality level:** `Video/QualityLevel` adds anisotropy to world art off Point, as Unity's quality settings force it.
- **Video and compass:** `guiFilterOptions` gives video frames `GUI/VideoFilterMode` and the compass pictures `GUI/GUIFilterMode`; under Point it adds no sampler, so their keys stay the same.
