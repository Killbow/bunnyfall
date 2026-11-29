---
slug: close-interior-gaps
title: "Close Interior Gaps: Seam Fill and Fitted Doors"
domain: rendering
kind: subcard
parent: webgl2-renderer-and-textures
files:
  - src/render/seamFill.js
  - src/render/staticBatch.js
  - src/world/doorFrameFit.js
  - src/scenes/interiorContext.js
  - src/mods/features.js
routes: []
tables: []
related:
  - webgl2-renderer-and-textures
invariants:
  - "The Close interior gaps row (`closeInteriorGaps`, off by default) is read once per building, when `buildInteriorContext` builds the room."
  - "Only placements whose `objectType` is not `PROP_MODEL_TYPE` take part in the fill, on either side of a slit."
  - "With the row off, `StaticBatchBuilder` takes no new path and its merge is the same as without the option, and `doorFitter` hands back each door's shared mesh and own matrix."
  - "A fitted door keeps its fitted mesh in every swing state, so its size does not change as it opens."
traps:
  - "The fill replaces the merged arrays, so everything after it in `_merge` (counts, bounds, `shadowCells`) must read `merged.*`, not the merge's locals."
  - "The fill and the fitted door copies change only what is drawn. The collider and the automap keep Daggerfall Unity's models; a door's collider keeps its model's size at the moved matrix."
dfu:
  - "Assets/Scripts/Internal/DaggerfallInterior.cs"
tags:
  - interiors
  - seams
  - static-batch
---

# Close Interior Gaps: Seam Fill and Fitted Doors

Interior models often stop a few millimetres to a few centimetres short of the face they meet, and doors hang in
slightly larger doorways, so thin lines show through. Daggerfall Unity places them the same way
(`DaggerfallInterior.cs`). The Close interior gaps row, under Textures & looks, closes them.

- **Seam fill (`src/render/seamFill.js`):** an edge of a marked triangle whose samples stand more than `CLEAR`
  (0.2 mm) and at most `REACH` (6.25 cm) from another marked triangle gets a two-sided strip to the plane of the
  nearest face, in the edge's sub-mesh and picture.
- **Batch (`src/render/staticBatch.js`):** `StaticBatchBuilder({ fill })` and `add(..., { fill })` mark the models
  that take part; the fill runs after the merge.
- **Doors (`src/world/doorFrameFit.js`):** `doorFitter` measures each closed door against the room's faces, props left
  out. A door proud of its wall moves back to `RECESS` (3 mm) inside it, at most 10 cm. Each narrow face with a face
  0.5 mm to 10 cm away moves out by that gap, on a copy of the door's mesh.
- **Wiring (`src/scenes/interiorContext.js`):** the room fills when the row is on, every placement but a prop taking
  part, and hangs its doors through the fitter.
