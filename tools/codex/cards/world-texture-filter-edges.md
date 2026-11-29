---
slug: world-texture-filter-edges
title: "Clean Edges Under Bilinear and Trilinear"
domain: rendering
kind: subcard
parent: world-texture-filter
files:
  - src/render/alphaBleed.js
  - src/render/renderer.js
  - src/render/worldTextureFilter.js
  - src/render/waterBedGlsl.js
  - src/render/tileEdgeGlsl.js
  - src/render/enhancedLighting.js
routes: []
tables: []
replacesBible: []
related:
  - world-texture-filter
invariants:
  - "Under Point every path below is unchanged: world art goes up with its own bytes, and the ground arrays clamp."
  - "`bleedTransparentTexels` returns a copy and never writes the caller's bytes, which stay cached."
  - "The ground's wrap is texture state: every program that samples a tile array reads it with the same wrap."
traps:
  - "The bleed is chosen at upload. A texture loaded under Point keeps its black edges after a switch to Bilinear or Trilinear, and one loaded off Point keeps its bled mips after a switch to Point, until it is loaded again."
dfu:
  - FPSWeapon.cs
  - ImageProcessing.cs
tags:
  - texture-filter
  - alpha
  - mipmaps
---

# Clean Edges Under Bilinear and Trilinear

- **Cut-out edges:** Daggerfall stores a cut-out's transparent texels black with alpha 0, and a linear filter or a mip level mixes that black into the edge. Off Point, `uploadTexture` uploads world art through `bleedTransparentTexels` (`src/render/alphaBleed.js`): each transparent texel takes its nearest opaque texel's colour and keeps alpha 0, and the mips are built from that. DFU dilates its weapon atlas the same way (`FPSWeapon.cs`, `ImageProcessing.DilateColors`).
- **Ground wrap:** a ground tile lies beside copies of itself, so a linear filter must blend its far edge into its near one. `groundWrap` (`src/render/worldTextureFilter.js`) gives the tile arrays a repeat off Point and DFU's clamp (`TextureReader.cs`) under Point. `_setGroundSampler` sets it with the filter, so `applyGroundSharpness` carries a change.
- **Water bed mask:** a shore tile's painted water is a mask in its alpha. Off Point, `bedMaskAt` (`src/render/waterBedGlsl.js`) keeps the sample half a texel, or the footprint at a distance, inside the tile, so the wet edge does not blend into the dry one.
- **Two-ground tiles:** a road flank or a ground transition holds two grounds, so its opposite edge is the wrong ground to blend in. `tileEdgeHold` (`src/render/tileEdgeGlsl.js`, both terrain programs) holds such a tile's coordinate inside it at each edge whose neighbour is not the same byte. `twoGroundRecords` lists every record the marching squares and the river, road and track painters write, except the pure grounds and the paving.
- **Point:** `uGroundClamped` (`groundClampedFlag`) turns both margins off.
