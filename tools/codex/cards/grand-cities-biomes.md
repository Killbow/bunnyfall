---
slug: grand-cities-biomes
title: "Grand Cities: Each Climate's Look and the Float Audit"
domain: world
kind: subcard
parent: grand-cities-streets
files:
  - src/world/city/biomeLook.js
  - src/world/city/propArt.js
  - src/world/city/cityArt.js
  - src/world/city/props/hall.js
  - src/world/city/props/square.js
  - src/world/city/props/index.js
  - src/world/city/wallWalk.js
  - src/world/city/cityStreetBuild.js
  - src/world/pixelBuild.js
  - src/scenes/world.js
  - tools/lib/floatAudit.mjs
  - tools/cityCompare.mjs
  - tools/cityPropSheet.mjs
  - tools/biomeLook.test.mjs
routes: []
tables: []
related:
  - grand-cities-squares
  - grand-cities-crowds
  - grand-cities-ground-towers
invariants:
  - "A town's look comes from its climate base alone (cityStyle): desert 0, mountain 100, swamp 400, anything else temperate."
  - "Pictures swap at upload (biomeRemap through withBiome), so a season's turn re-dresses the same meshes without rebuilding them."
  - "A swapped picture spans what the one it replaces spans (PROP_TILE), since the swap keeps the mesh's UVs."
  - "No snow in the desert, whatever the season."
  - "Every ground piece is seated on the lowest ground under its foot, 2 cm in (cityStreetBuild.js seat): none floats on a slope."
traps:
  - "Wrap both key resolvers (own and climate) and the reskin path in pixelBuild, or a season's turn drops the biome swap."
  - "A piece with a shape of its own per climate takes `style` in its build; propMesh caches by name and style."
  - "Model 445's parapet is one sloped face, not a block: stand things on parapetAt(z), never on its top height."
dfu: []
tags:
  - grand-cities
  - climate
---

# Grand Cities: Each Climate's Look

`cityStyle` (biomeLook.js) names a town's look from its climate base. `biomeRemap` swaps pictures of the town's own
pieces: sandstone, whitewash and desert bunting in the desert; granite and thatch in the mountains; mossy stone and
turf in the swamps (the wall walk's roof too); then snow on every roof in the winter (propArt.js and cityArt.js paint
them).

The desert also gets its own shapes: the market hall becomes a souk (SOUK_LAW: pointed arches, a crenellated flat roof,
a drum and glazed-tile dome, domed corner kiosks), the market cross ends in a little dome, and the wall walks carry a
striped canvas shade on poles (SHADE_LAW). In the mountains and swamps the hall keeps its shape, its lantern spire in
dark shingles.

The float audit (tools/lib/floatAudit.mjs, run by `MODE=find node tools/cityCompare.mjs`) compares each ground
piece's foot, each outside stair and each person of the crowd with `__heightAt` and prints FLOATS. Check:
`node --test tools/biomeLook.test.mjs`; sheets `STYLE=desert node tools/cityPropSheet.mjs out.png square`.
