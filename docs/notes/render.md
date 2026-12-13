# Design notes: Render

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/render/seamFill.js`

Fills the slits in a room's merged batch, for the Close interior gaps row (mods/features.js). Daggerfall's interior
models, and the town packs that lay them out again, often stop a few millimetres to a few centimetres short of the
face they meet, and a thin line shows through the slit. Daggerfall Unity draws the same models in the same places
and shows the same lines (DaggerfallInterior.cs, AddModels).

An edge of a marked triangle is a slit when its samples at a quarter, a half and three quarters all stand clear of
every other marked triangle by more than CLEAR and within REACH of one. The fill adds a strip from the edge to its
projection on the plane of the face nearest the edge's middle, drawn from both sides, in the edge's own picture.

## `src/render/sharpTexels.js`

The Sharp world texture filter (Video/MainFilterMode 3), a fourth value beside DFU's Point, Bilinear and Trilinear.
It samples through a linear sampler, but first moves each fragment's coordinate to the centre of its texel, with a
blend about one screen pixel wide across each texel edge. Close up the texels stay square with smooth edges; where a
texel is smaller than a pixel the coordinate is left alone, and the mip chain and anisotropy filter it, so the
distance does not shimmer.

The world shaders are rewritten for Sharp as text: their world-art samples (the model and flat maps, the ground and
its neighbour sets) call the helpers below with the original coordinate's gradients, so the mip level and the
anisotropy still follow the real footprint. Every other sample (screen quads, the sky, data textures) is left alone.
