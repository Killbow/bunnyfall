---
slug: close-interior-gaps
title: "Close Interior Gaps: Seam Fill in the Room's Batch"
domain: rendering
kind: subcard
parent: webgl2-renderer-and-textures
files:
  - src/render/seamFill.js
  - src/render/staticBatch.js
  - src/scenes/interiorContext.js
  - src/mods/features.js
routes: []
tables: []
related:
  - webgl2-renderer-and-textures
invariants:
  - "The Close interior gaps row (`closeInteriorGaps`, off by default) is read once per building, when `buildInteriorContext` builds the room."
  - "Only placements whose `objectType` is not `PROP_MODEL_TYPE` take part in the fill, on either side of a slit."
  - "With the row off, `StaticBatchBuilder` takes no new path and its merge is the same as without the option."
traps:
  - "The fill replaces the merged arrays, so everything after it in `_merge` (counts, bounds, `shadowCells`) must read `merged.*`, not the merge's locals."
  - "The fill changes only the drawn batch. The collider, the automap and the door models keep Daggerfall Unity's geometry."
dfu:
  - "Assets/Scripts/Internal/DaggerfallInterior.cs"
tags:
  - interiors
  - seams
  - static-batch
---

# Close Interior Gaps: Seam Fill in the Room's Batch

Daggerfall's interior models, and the town packs that lay them out again, often stop a few millimetres to a few
centimetres short of the face they meet, so a thin line shows through the slit. Daggerfall Unity places the same models
the same way (`DaggerfallInterior.cs`, `AddModels`) and shows the same lines. The Close interior gaps row, under
Textures & looks, closes them; off is Daggerfall Unity's look.

- **Seam fill (`src/render/seamFill.js`):** `fillSeams` finds each edge of a marked triangle whose samples at a quarter,
  a half and three quarters stand more than `CLEAR` (0.2 mm) and at most `REACH` (6.25 cm) from another marked
  triangle. It adds a two-sided strip from the edge to the plane of the face nearest the edge's middle, in the edge's
  sub-mesh, with the edge's normals and texture coordinates. A strip that would lean more than 1.5 times `REACH` is
  left out.
- **Batch (`src/render/staticBatch.js`):** `StaticBatchBuilder({ fill })` and `add(..., { fill })` mark the models
  that take part; the fill runs after the merge.
- **Wiring (`src/scenes/interiorContext.js`):** the room's builder fills when the row is on, and marks every
  placement but a prop.
