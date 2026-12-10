---
slug: world-texture-filter-sharp
title: "Sharp World Texture Filter"
domain: rendering
kind: subcard
parent: world-texture-filter
files:
  - src/render/sharpTexels.js
  - src/render/sharpWorldSets.js
  - src/render/retroSharp.js
  - src/render/worldTextureFilter.js
  - src/render/liveWorldSampling.js
  - src/render/renderer.js
  - src/ui/settingsLaw.js
  - src/mods/features.js
  - src/ui/enhancedMenu.js
routes: []
tables: []
replacesBible: []
related:
  - world-texture-filter
  - world-texture-filter-edges
invariants:
  - "Under Point, Bilinear and Trilinear the world programs are built from the plain shaders, as before Sharp existed."
  - "A world set and the variants it builds later (the terrain's clip and snow programs) share one sharpness, and a lane is built with the classic set's sharpness."
  - "Under Sharp, a world texture without mip maps (the weapon, the spell hands) stays NEAREST with anisotropy 1."
traps:
  - "The clip and snow variants are cut from the set's plain `terrainFs` and then rewritten, because `terrainClipFs` and `snowTerrainFs` look for plain text."
  - "A world-art sample written in a form `sharpenWorldFs` does not know stays smooth under Sharp."
dfu:
  - TextureReader.cs
tags:
  - texture-filter
  - shaders
---

# Sharp World Texture Filter

`Video/MainFilterMode` 3 is Sharp, a value DFU does not have (`parseMainFilterMode`; the GUI filter keys keep DFU's three). Point stays the default.

- **Shaders:** `sharpenWorldFs` (`src/render/sharpTexels.js`) rewrites a world fragment shader's world-art samples (`texture(uTex|uEmissionTex, vUV|uv)`, `textureGrad(uTileArr|uEcoArr1-3, ...)`). Each moves its coordinate to the texel's center, with a ramp one screen pixel wide at each texel edge, and keeps the original gradients, so the mip level and the anisotropy follow the real footprint. Where a texel is smaller than a pixel the coordinate is unchanged.
- **Samplers:** mip-mapped world art samples as Trilinear, with the quality level's anisotropy. Sprites without mips stay nearest at their own size. Cut-outs are bled and the ground repeats, as off Point (`world-texture-filter-edges`).
- **Programs:** each world set is built Sharp or plain (`setFragment`). Once a frame, `followSharpWorldSets` (`src/render/sharpWorldSets.js`, called from `refreshWorldSamplingOnChange`) swaps the classic and lane sets for their twins when the filter crosses Sharp. A twin is built once and cached.
- **Retro modes:** in a retro frame, `applyRetroSharp` (`src/render/retroSharp.js`, from `_beginLane`) sets `uSharpRetro`: the edge ramp is dropped, so near texels match Point, and with Retro Mip Maps on the Retro Mip Bias row (`retroMipBias`, 0 to -2) biases the mip level. DFU fixes -0.75 in `TextureReader.cs`; the row starts there, and is disabled (`inactive()`) with no bias while Retro Mip Maps is off.
- **Not rewritten:** the seabed decorations and the meadow atlas sample as Trilinear under Sharp; the lighting lane decal's offset probes stay plain.
