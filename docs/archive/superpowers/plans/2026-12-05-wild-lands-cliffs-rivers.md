# Wild Lands Part 2: Cliffs, Rivers and Waterfalls Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Real cliffs with guaranteed passes, and a real river network (streams, rivers, great rivers, lakes, waterfalls)
with water at its own height that players wade, swim and boat on, across the whole Iliac Bay.

**Architecture:** Cliffs are runtime terms in a new pure module (`cliffForms.js`) applied inside the landform shaper,
with a warped lattice of pass lanes that suppresses walls. Rivers come from a two-stage bake: `bakeErosion.mjs` carves
with Hazelnut's courses forced in and towns kept out, then `bakeRivers.mjs` finds drainage over the whole bay, traces the
network, reads the finished runtime ground for water surfaces, falls, lakes and crossings, and writes one file that
`riverField.js` serves to the shaper (channel carve), the renderer (ribbons, falls), swimming and boats (`waterTop.js`).

**Tech Stack:** Plain ES modules, WebGL2 (the existing renderer), Node 20 worker threads for bakes, `node --test`.

**Spec:** `docs/archive/superpowers/specs/2026-12-05-wild-lands-cliffs-rivers-design.md`

## Global Constraints

- Ground maths uses only `cosPi`, `sinPi`, `expNeg`, `cellHash`, `perlinNoise`, `Math.floor`, `Math.sqrt` and products;
  never `Math.cos/sin/exp/pow` or `**` (`landforms.js` law). A sample on a pixel seam is the same float from both sides.
- Units: horizontal sample = 6.4 m (`span` = 127 samples per 819.2 m map pixel); heights in scaled units, 0.8 units per
  metre (1 unit = 1.25 m). Walk limit 70 degrees (`SLOPE_LIMIT_DEG`); pass slope target at most 55 degrees.
- Knee (heights at or under `LANDFORM_KNEE` untouched), `LANDFORM_FLOOR`, coast ease, sea-cliff fade, town pulls, road
  bank hold and road easing keep working; town rects, road centrelines and dungeon doors keep their heights.
- `GROUND_LAW` 2 → 3 and `RELAY_VERSION` 'world291' → 'world292' (`src/net/wire.js`).
- Host files do not grow: new modules, wired by one or two lines (`node tools/worldBudgetCheck.mjs` passes).
- Shader changes reach every terrain lane (classic, EL, classic shadows, clip, snow, LOD grid, far ring).
- New feature row `rivers` (forced online); reader `riversOn(search)` next to `rockPaintOn` in `src/scenes/shared.js`;
  `?rivers=off` offline only. With rivers on, Hazelnut's `RiversAndStreams` ditch, valley carve and water paint are off.
- River sizes: stream 2–6 m wide, ≤ 1 m deep, no boats; river 10–30 m, 2–3 m deep, rowboat and Large Boat; great river
  40–120 m, ≥ 4 m deep, any hull whose draft fits. Crossings at most 2.5 km apart along rivers and great rivers.
- Cliff scale: mountain bands 15–40 m, ledges 30–100 m, highest faces 80–120 m; escarpments 10–25 m; canyons 30–60 m
  deep with floors 50–200 m; crags 5–20 m; sinkholes 20–60 m across, 10–25 m deep; sea cliffs up to 50 m.
- Pass lane spacing: mountain 400 m, woodland escarpments 300 m, canyons 500 m; lane width 20–30 m.
- Windows: `ARENA2_PATH=C:/Users/emanu/Documents/Codex/bunnyfall-data/ARENA2`; tests needing it skip when it is unset.
  `npm run build` EMFILE and `codex:check` CRLF failures here are environment noise; the full check runs on the box.
- Commit with `git -c user.name=Killbow -c user.email=emanuelpietroiuorno@gmail.com commit`, message ending
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push to `claude/wild-cliffs-rivers-67fd8b`; never main.

## Review Focus

1. A river vertex or a crossing inside a town rect, a location footprint or a dungeon door clearance: must never exist
   (Task 5 test `no river in towns`).
2. A boat placed or carried to the lip of a waterfall: it must stop, not fall or float in air (Task 10 test `fall lip`).
3. A river whose water stands above its banks where the valley floor is flat: water edge must meet the ground (Task 5
   test `surface under banks`).
4. A wall made where two climates meet (terrace from one, escarpment from the other) with no lane: the way-through
   check must still pass (Task 2 test on climate borders).
5. A journey on a cart reaching a great river with no bridge in sight: it routes to a crossing within 2.5 km, never
   swims, never stops "stuck" (Task 13 probe route `alikr-river-cart`).

---

### Task 1: Cliff shapes and pass lanes (pure module)

**Files:**
- Create: `src/world/cliffForms.js`
- Test: `tools/cliffForms.test.mjs`

**Interfaces:**
- Produces:
  - `CLIFF_DIALS` (frozen): per land key (`mountain`, `mountainWoods`, `woodlands`, `desert`, `desert2`, `haunted`,
    `coast`) the band heights, depths and `lane: { spacing, width }` in ground samples (spacing 400 m = 62.5 samples).
  - `passLane(gx, gy, spacing, width) -> number`: 0 at a lane's centre, 1 outside lanes; lanes are lines
    `frac((gx + warpX) / spacing) = 0` and `frac((gy + warpY) / spacing) = 0`, warp from `perlinNoise` (amplitude
    about 0.3 × spacing, scale about 2 × spacing).
  - `cliffShape(gx, gy, land, shares, base) -> number`: the finished land height `land` (scaled units, absolute) turned
    into cliffed land; `shares` is the per-land weight array `landforms.js` already fills (`_share`, made exportable as
    `landSharesAt(gx, gy, climates, span) -> Float64Array`); `base` is the shaper's `macro` (for the knee and coast).
  - `bowlsIn(gx0, gy0, gx1, gy1) -> Array<{ kind: 'sinkhole'|'cirque'|'oasis', gx, gy, r, pool: boolean }>`: the bowls
    whose centre falls in the rectangle (enumerated from the same `cellHash` lattice the shapes use).
- Shapes inside `cliffShape`, each faded by its land's share and by `passLane` (1 − lane → shape off):
  - Mountain terraces: soft quantisation `t(h) = B·floor(h/B) + B·smooth((frac(h/B) − (1 − w)) / w)` with band height
    `B` warped between 15 and 40 m (12–32 units) by noise, wall fraction `w` about 0.15, applied to the height above the
    knee; cirques as bowls under peaks.
  - Escarpments (woods): a step of 10–25 m where a low-frequency noise crosses zero (`smooth` across 1–2 samples).
  - Canyons (desert): a carve where `|ridgeNoise| < c`, flat floor, wall profile run through the terrace function with
    two or three steps, ramps at the canyon's ends from the lanes.
  - Haunted: crags (sharp `cellHash` spikes 5–20 m) and sinkholes (bowls, one ramp sector chosen by hash, using a dot
    product with a hashed direction, no trigonometry).
  - Coast: where the cliff fade holds and the land behind is high, one band whose foot is the knee (up to 50 m).
  - Each shape mean-corrected: the census in Task 2 measures the mean shift; the constant is stored in `CLIFF_DIALS`.

- [ ] **Step 1: Write the failing tests** in `tools/cliffForms.test.mjs`:
  - `law`: the source of `cliffForms.js` contains none of `Math.cos`, `Math.sin`, `Math.exp`, `Math.pow`, `**`.
  - `lanes`: for 10 000 random points on a 2-spacing square, every straight segment of length `spacing * 1.5` in any of
    16 directions passes a point with `passLane < 0.05`.
  - `deterministic`: `cliffShape` gives the identical float for the same inputs twice and for inputs reached by
    `gx + 0` from two pixel origins (`gx = px * 127 + x` for adjacent `px`).
  - `knee`: `cliffShape(gx, gy, h, shares, base)` returns `h` exactly when `h <= LANDFORM_KNEE`.
  - `terrace walls`: on a synthetic mountain ramp (land rising 0.5 units per sample, mountain share 1) away from lanes,
    at least one step per 40 m of rise exceeds 70 degrees; inside a lane none exceeds 55 degrees.
  - `bowls`: `bowlsIn` over a 4-pixel square returns the same list from both halves of the square joined.
- [ ] **Step 2: Run** `node --test tools/cliffForms.test.mjs`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `src/world/cliffForms.js` with the signatures above; export `landSharesAt` from
  `landforms.js` (a thin wrapper over the existing `landShares`, returning a copy).
- [ ] **Step 4: Run** `node --test tools/cliffForms.test.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `Wild Lands: cliff shapes and pass lanes`.

### Task 2: Cliffs in the ground, the way-through check and the spike pictures

**Files:**
- Modify: `src/world/landforms.js` (`createLandforms` option `cliffs = true`; `landAt` calls `cliffShape` on `l` before
  `pullTo`), `src/net/wire.js:483` (`GROUND_LAW = 3`), `src/net/wire.js:769` (`RELAY_VERSION = 'world292'`)
- Create: `tools/wayThrough.mjs` (exported checker + CLI), `tools/cliffCensus.mjs`
- Modify: `tools/wildLandsSpots.json` (add `wroth-bands`, `escarpment`, `alikr-canyon`, `haunted-sinkhole`,
  `sea-cliff`, each `aim: "steepest"`; pick the regions and locations by looking at the spike's census output)
- Test: `tools/wayThrough.test.mjs`, `tools/landformsGuard.test.mjs`

**Interfaces:**
- Consumes: `cliffShape`, `passLane`, `CLIFF_DIALS` (Task 1).
- Produces:
  - `createLandforms({ ..., cliffs = true })` (the bake passes `cliffs: false`).
  - `wayThrough(heights: Float32Array, dim: number, cellM: number, limitDeg = 70) -> { walls: number, worst: number }`:
    on a grid, every pair of walkable cells on opposite sides of a wall cell is joined by a walkable path (slope ≤ limit
    between 8-neighbours); `worst` is the largest ratio of that path's length to the straight distance, over pairs 2
    cells apart across each wall cell.

- [ ] **Step 1: Write the failing tests.**
  - `tools/wayThrough.test.mjs`: a synthetic grid with a straight wall and one gap gives `worst` equal to the detour
    expected; a wall with no gap gives `worst = Infinity`.
  - `tools/wayThrough.test.mjs` (ARENA2, skipped without it): for 20 pixels each of Mountain, MountainWoods, Woodlands,
    Desert, HauntedWoodlands and 10 pixels on climate borders, built with `sampleKernel(..., createLandforms({ woods,
    climates }))` at 128 samples and stitched 3×3, `worst <= 4` (a 400 m lane spacing bounds a detour to about four
    times the crossing).
  - `tools/landformsGuard.test.mjs` (ARENA2): with cliffs on vs off, (a) every sample inside every location footprint
    rect of 40 sampled towns differs by under 0.01 units, (b) samples on 200 Hazelnut road centre points differ by under
    0.5 units, (c) a sample on each seam of 50 pixel pairs is equal from both pixels' shapers, (d) heights at or under
    the knee are unchanged.
- [ ] **Step 2: Run** `node --test tools/wayThrough.test.mjs tools/landformsGuard.test.mjs` with `ARENA2_PATH` set.
  Expected: FAIL (`wayThrough` missing, cliffs not wired).
- [ ] **Step 3: Implement** `tools/wayThrough.mjs`, the `cliffs` option and the call in `landAt`, and
  `tools/cliffCensus.mjs` (per climate: share of ground past 55 and 70 degrees, mean height change cliffs on vs off);
  set each shape's mean correction in `CLIFF_DIALS` from the census so each climate's mean moves by under 1 unit.
- [ ] **Step 4: Run** the tests again. Expected: PASS. Run `node tools/cliffCensus.mjs 40` and keep its output for the
  card.
- [ ] **Step 5: Bump** `GROUND_LAW` and `RELAY_VERSION`; run `node --test tools/erosionField.test.mjs` (still PASS).
- [ ] **Step 6: Spike pictures:** `SHOT_MODS='{"snowfall":{"General.ActivationOverride":2},"seasons-iliac-bay":{"Enabled":false}}' ARENA2_PATH=... node tools/wildLandsShots.mjs cliffs1 "weather=sunny&tod=16:30" wroth-bands,escarpment,alikr-canyon,haunted-sinkhole,sea-cliff,wrothgarian`
  and the same spots with `&cliffs=off` (a page parameter read offline only by `cliffsOn(search)` in `shared.js` and
  passed to `createLandforms`, kept for comparisons). Send before/after
  pictures to the owner (`SendUserFile`), tune band widths and lane warp until walls read as walls, and go on.
- [ ] **Step 7: Commit** `Wild Lands: cliffs in the ground (GROUND_LAW 3)`.

### Task 3: The river file and its reader

**Files:**
- Create: `src/world/riverField.js`
- Test: `tools/riverField.test.mjs`

**Interfaces:**
- Produces:
  - Records (ground coordinates `gx, gy` as in `landforms.js`; heights scaled units):
    - `Reach { id, cls: 0|1|2 (stream|river|great), pts: Float32Array [gx, gy, width, bed, surf] * n, down: id|-1 }`,
      points in downstream order.
    - `Fall { reach, at: index, gx, gy, top, foot, width, dirX, dirY }`.
    - `Lake { gx, gy, r, level, outline: Float32Array [gx, gy] * n }`.
    - `Crossing { gx, gy, dirX, dirY, kind: 'bridge-stone'|'bridge-timber'|'bridge-high'|'footbridge'|'ford',
      span, deck }` (`deck` = height of the way, scaled units).
  - `encodeRivers({ reaches, falls, lakes, crossings }, deflate) -> Uint8Array` (magic `RIV1`, little-endian, indexed
    by erosion tile `EROSION_TILE_PX` so a reader can list what touches a tile).
  - `decodeRivers(bytes) -> RiverNet | null`.
  - `setRiverSource(net: RiverNet | null)`, `riversOnField() -> boolean`, `riverFolder()`/`riverFetcher()` (same
    pattern and `?rivers=off` rule as `erosionFolder`), `loadRivers(folder) -> Promise<void>` and a synchronous
    `loadRiversSync(folder)` for the terrain worker.
  - `riverAt(gx, gy) -> { surf, depth, flowX, flowY, cls, kind: 'river'|'lake' } | null`: nearest reach segment within
    half its width (squared distance, segments of the tile and its 8 neighbours in a global order), surface and width
    interpolated along the segment; lakes by outline (point-in-polygon, even-odd).
  - `riversNearPixel(px, py) -> { reaches, falls, lakes, crossings }`: everything touching the pixel and a 1-pixel ring.
  - `riverCarve(gx, gy, h) -> number`: `min(h, surf − depthProfile(distance, width, cls))` inside `width/2 + bank`,
    banks blended over `bank` = 1.5 samples; at fords the bed rises to `surf − 0.4 units`; never below `LANDFORM_FLOOR`
    for a reach above sea level.

- [ ] **Step 1: Write the failing tests** in `tools/riverField.test.mjs`:
  - `round trip`: a synthetic net (two reaches joining, one fall, one lake, one bridge) survives encode/decode with
    every float equal.
  - `query`: `riverAt` at a reach's centre gives its `surf` and `depth > 0`; at `width/2 + 0.01` beyond it gives null;
    inside the lake gives `level` and flow 0.
  - `seam`: `riverAt` and `riverCarve` give the identical float for a point on a tile seam reached from either tile.
  - `carve`: `riverCarve(gx, gy, h)` equals `h` farther than `width/2 + bank` from every reach and is at most
    `surf − 0.8` (1 m) at a river's centre.
  - `off`: with `setRiverSource(null)`, `riverAt` is null and `riverCarve` returns `h`.
- [ ] **Step 2: Run** `node --test tools/riverField.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** `src/world/riverField.js`.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `Wild Lands: the river network file and its reader`.

### Task 4: The carve bake: Hazelnut forced, towns kept out, cliffs off

**Files:**
- Modify: `tools/bakeErosion.mjs`
- Create: `tools/riverSeeds.mjs` (Hazelnut masks → polylines; town and door rects for the bake)
- Test: `tools/riverSeeds.test.mjs`

**Interfaces:**
- Consumes: `vendor/roads-hazelnut/riverData.bytes`, `streamData.bytes`, `roadData.bytes`, `trackData.bytes`
  (1000×500 compass masks, bits as `src/world/pathData.js`); `landformSites`/`locationFootprintRect`.
- Produces:
  - `hazelnutPolylines(mask: Uint8Array, span = 127) -> Array<Float32Array>` (chains of `[gx, gy]`, one per connected
    run, ordered, with corners cut by two Chaikin passes as `inkMap.js` does for drawing).
  - `keepOutRects(maps) -> Array<{ gx0, gy0, gx1, gy1 }>`: every location footprint rect grown by 60 m (9.4 samples).
  - In `bakeErosion.mjs`: `createLandforms({ woods, climates, cliffs: false })`; the starting ground lowered by 3 cells
    (77 m) within 1.5 cells of each Hazelnut river polyline and 1.5 cells within 1 cell of each stream polyline, eased
    by `smooth01`; cells inside keep-out rects raised by 2 cells and excluded from the uplift's cutting (their `h` held
    at `h0`), so channels bend round them.

- [ ] **Step 1: Write the failing tests** (`tools/riverSeeds.test.mjs`): a hand-made 6×6 mask with an L-shaped run gives
  one polyline through every set pixel's centre in order; an empty mask gives none; `keepOutRects` (ARENA2) gives a rect
  containing Daggerfall's centre.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `tools/riverSeeds.mjs` and the bake changes.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Spike bake** on a block holding the Wrothgarian and a Hazelnut river (pick tiles from `riverData`
  pixels near the Greensley Plantation): `node tools/bakeErosion.mjs --tiles a,b,c,d --out scratch/ero-spike --temp scratch/ero-temp`.
  Check in the slope census and two screenshots that the Hazelnut course sits in a carved valley.
- [ ] **Step 6: Commit** `Wild Lands: the carve bake follows Hazelnut's rivers and keeps out of towns`.

### Task 5: The river bake

**Files:**
- Create: `tools/bakeRivers.mjs`, `tools/riverTrace.mjs` (pure: drainage, tracing, surfaces, falls; testable)
- Test: `tools/riverTrace.test.mjs`, `tools/riverBake.test.mjs` (ARENA2 + baked file)

**Interfaces:**
- Consumes: erosion tiles (Task 4 output), `hazelnutPolylines`, `keepOutRects` (Task 4), `bowlsIn` (Task 1),
  `createLandforms` with cliffs on and erosion on, `encodeRivers` (Task 3), Hazelnut road and track polylines.
- Produces (in `tools/riverTrace.mjs`):
  - `drainage(h: Float32Array, W, H, outlet: (i) => boolean) -> { rec: Int32Array, area: Float32Array, order: Int32Array }`
    (priority flood plus D8, the bake's own algorithm lifted out).
  - `traceNetwork(drain, W, H, cellSamples, thresholds: { stream, river, great }) -> Reach[]` (cells with area above
    `stream`, traced from sources down, joined at confluences, `cls` from area, `width` from area by
    `w = clamp(a · area^0.5)` per class within the spec's ranges).
  - `settleSurfaces(reach, groundAt: (gx, gy) => number, seaLevel) -> { reach, falls: Fall[] }`: `surf` at each point
    = min of the ground at the centre and at `±width/2` minus 0.4 units, then made non-increasing downstream; where
    the surface drops more than 4 m (3.2 units) within 2 points a `Fall` is recorded and the reach's points across the
    drop are split at the lip; the last points ease to `seaLevel` over the mouth, whose width doubles over its last
    1.5 km.
  - `crossingsOf(reaches, roads, tracks, spacingM = 2500) -> Crossing[]` (`bridge-stone` road×river/stream,
    `bridge-timber` track×river, ford track×stream, `bridge-high` road or track × great, then a `ford` (river) or
    `footbridge` (great) wherever the gap between crossings along a reach exceeds 2.5 km, placed at the narrowest point).
  - `lakesOf(bowls, groundAt) -> Lake[]` (rim = min over 32 ring samples at `1.2 r`; `level` = rim − 1 m; outline =
    the 32 points where the ground meets `level`; only bowls with `pool` and depth ≥ 2 m).
- `bakeRivers.mjs` pipeline: a global grid at 8 cells per map pixel (102 m) of the carved ground (cliffs off) with
  Hazelnut polylines lowered by the same rule as Task 4 and keep-out rects raised; `drainage`; `traceNetwork` with
  thresholds tuned so the bay has about 3–6 great rivers per large region; drop any reach cells inside keep-out rects
  (split the reach); refine each point to the lowest ground within `±width` across the flow at 6.4 m; `settleSurfaces`
  on the finished ground; `lakesOf`; `crossingsOf`; write `public/rivers/rivers.bin`; then rewrite
  `public/erosion/horizon.bin` by sampling the finished ground (cliffs, erosion and `riverCarve`) at `HORIZON_R`.
  Prints counts: reaches per class, falls per region, lakes per region, crossings by kind.

- [ ] **Step 1: Write the failing tests** (`tools/riverTrace.test.mjs`, synthetic):
  - `drainage`: on a tilted plane with a V valley, the valley cells have the largest area and drain to the low edge.
  - `trace`: the V valley gives one reach, points in downstream order, `cls` rising with area.
  - `surfaces`: on a ground with a 10 m step, `settleSurfaces` gives one `Fall` with `top − foot` ≈ 8 units and every
    reach point's `surf` non-increasing downstream and ≤ the ground at `±width/2`.
  - `mouth`: the last point of a reach ending at the sea has `surf === seaLevel`.
  - `crossings`: a road across a river gives one `bridge-stone` at the intersection; a 6 km reach with no road gets
    footbridges/fords so no gap exceeds 2.5 km.
  - `lakes`: a bowl of depth 5 m with `pool` gives one lake with `level` 1 m under the rim.
- [ ] **Step 2: Run** `node --test tools/riverTrace.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** `tools/riverTrace.mjs` and `tools/bakeRivers.mjs`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Spike** on the Task 4 spike block (`--tiles` as Task 4, output to `scratch/`); print falls and lakes;
  if a mountain block has none or more than about 30 falls, tune `thresholds` and the fall drop; send the counts and a
  screenshot to the owner and go on.
- [ ] **Step 6: Full rebake in the background** (`run_in_background`): `ARENA2_PATH=... node tools/bakeErosion.mjs`
  (all tiles, fresh `--temp`), then `node tools/bakeRivers.mjs`. While it runs, do Tasks 6–12 against the spike files.
- [ ] **Step 7: Write the failing baked-file test** (`tools/riverBake.test.mjs`, ARENA2 and `public/rivers/rivers.bin`):
  `no river in towns` (no reach point or crossing inside any keep-out rect), `surface under banks` (for 2 000 random
  reach points, `surf <= finished ground at ±width/2`), `downstream` (surfaces never rise), `mouths at sea level`,
  `crossing spacing` (≤ 2.5 km along every river and great river), `every Hazelnut river pixel has a reach within one
  pixel`, `lakes flat` (outline points within 1 unit of `level`). Run after the rebake. Expected: PASS.
- [ ] **Step 8: Commit** the tools, `public/erosion/*`, `public/rivers/rivers.bin`: `Wild Lands: rebake with rivers`.

### Task 6: Rivers in the ground at runtime

**Files:**
- Modify: `src/world/landforms.js` (when the river field is on: water layers' `nets` are null; the shaper's result
  passes through `riverCarve` last), `src/mods/features.js` (row `rivers`), `src/scenes/shared.js` (`riversOn`),
  `src/platform/onlineLane.js` (`RiversAndStreams: false` in `ONLINE_ROOM_MOD_KEYS`, `rivers` forced on),
  `src/world/roadPainter.js` caller (no river/stream paint when `riversOn`), `src/world/terrainGenClient.js` and
  `terrainGenWorker.js` (load the field in the worker like erosion)
- Test: extend `tools/landformsGuard.test.mjs`

**Interfaces:**
- Consumes: `riverCarve`, `riverFetcher`, `loadRiversSync` (Task 3).
- Produces: ground with channels; `riversOn(search) -> boolean`.

- [ ] **Step 1: Extend the failing guard test:** with the river file loaded, (a) seam samples equal on 50 pixel pairs
  crossed by reaches, (b) town rect samples unchanged vs rivers off, (c) at 200 reach points the ground at the centre is
  at least 0.8 units under `surf` for rivers and great rivers.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the wiring.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `Wild Lands: rivers cut their channels`.

### Task 7: River and lake water, and the one water query

**Files:**
- Create: `src/world/waterTop.js`, `src/world/riverMesh.js`, `src/render/riverWater.js`
- Modify: `src/world/pixelBuild.js` (one line: build the pixel's river meshes), `src/render/renderer.js` (one or two
  lines: draw river meshes after the water sheet with the same uniforms)
- Test: `tools/riverMesh.test.mjs`, `tools/waterTop.test.mjs`

**Interfaces:**
- Consumes: `riverAt`, `riversNearPixel` (Task 3); `waterUniforms` (`render/waterSurface.js`).
- Produces:
  - `waterTopAt(worldX, worldZ) -> { y, depth, flowX, flowZ, kind: 'sea'|'river'|'lake' } | null` in world units
    (converts with the same world↔ground mapping `terrainSurface.js` uses; sea = `WATER_LEVEL` where the tile is
    water), the only water query for swimming, boats and the camera.
  - `buildRiverMeshes(px, py, net) -> { positions: Float32Array, flow: Float32Array, depth: Float32Array,
    indices: Uint32Array } | null`: ribbons 4 to 12 vertices across by width, one row every 6.4 m along, lake fans,
    mouths overlapping the sea sheet by one row at sea level.
  - `createRiverWater(gl, renderer) -> { draw(mesh, frameUniforms) }`: the water surface shader's look plus flow-aligned
    scrolling normals (speed from flow), bank foam by depth, darker with depth; fog, reflections, wake and weather as the
    sea; programs for every lighting lane.
- [ ] **Step 1: Write the failing tests:** `riverMesh`: a straight 10 m reach over one pixel gives a ribbon whose
  vertices all sit at `surf` and whose outer columns are `width/2` from the centre; a pixel with no rivers gives null.
  `waterTop`: a point over a reach answers `kind: 'river'` with `y` from `surf`; a sea tile answers `'sea'`; land answers
  null.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the three modules and the wiring.
- [ ] **Step 4: Run** the tests. Expected: PASS. Add spots `river-valley`, `great-river`, `river-mouth`, `tarn` to
  `tools/wildLandsSpots.json` (pick from the spike file's reaches), take pictures, check every lane (`?el=off`,
  shadows, snow) shows the water, fix, and send the pictures.
- [ ] **Step 5: Commit** `Wild Lands: river and lake water`.

### Task 8: Waterfalls

**Files:**
- Create: `src/world/waterfallMesh.js`, `src/render/waterfallFx.js` (curtain shader, mist particles),
  `src/audio/waterfallAudio.js`
- Modify: `src/world/pixelBuild.js` (one line), `src/render/renderer.js` (one line), the soundscape host (one line)
- Test: `tools/waterfallMesh.test.mjs`

**Interfaces:**
- Consumes: `Fall` records (Task 3).
- Produces: `buildFallMesh(fall) -> { positions, uv, indices }` (a curtain from `top` to `foot`, bowed outward by
  10% of the height, `width` across); falls 20 m and taller added to the Land View's far models
  (`travelViewDungeonModels.js` pattern); `waterfallAudio.attach(host)` plays a roar whose volume falls with distance
  (audible to about 150 m for a 30 m fall).
- [ ] **Step 1: Failing test:** a fall of top 100 and foot 80 units gives a curtain spanning 80–100 in y and `width`
  across.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** **Step 4: Run.** Expected: PASS. Add spot `waterfall`,
  take a picture by day and dusk, send it.
- [ ] **Step 5: Commit** `Wild Lands: waterfalls`.

### Task 9: Wading and swimming in rivers and lakes

**Files:**
- Create: `src/world/riverSwim.js`
- Modify: `src/scenes/frame/motorFrame.js` and `src/scenes/exterior.js` where `exteriorSwimming` is decided (one line
  each: pass `waterTopAt`'s answer), the camera underwater test (same)
- Test: `tools/riverSwim.test.mjs`

**Interfaces:**
- Consumes: `waterTopAt` (Task 7).
- Produces: `riverSwimState({ feetY, top }) -> { swimming: boolean, wading: boolean, push: [x, z] }`: swimming when
  `top.depth > 1.1 m` and the body's swim check is under `top.y` (same thresholds as `deepWaterSwim.js`); wading below
  that (speed × 0.7); `push` = flow × 0.6 for swimmers, × 0.2 for waders; lakes push 0.
- [ ] **Step 1: Failing tests:** depth 0.5 m → wading, not swimming; depth 2.5 m with the body under → swimming with a
  push along the flow; a lake → push `[0, 0]`.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS). Try it in the browser at `river-valley`: wade a stream, swim a
  river, climb out.
- [ ] **Step 5: Commit** `Wild Lands: swim and wade in rivers and lakes`.

### Task 10: Boats on rivers and lakes

**Files:**
- Create: `src/systems/naval/riverBoats.js`
- Modify: `src/systems/naval/comeSailAway.js` (`seaTop`, `nodeReadingAt`, placement ray, lost-boat test: each reads
  `riverBoats` through `deps` when rivers are on; a few lines)
- Test: `tools/riverBoats.test.mjs`

**Interfaces:**
- Consumes: `waterTopAt`, `riverAt`, `Fall`.
- Produces:
  - `hullWaterAt(point, draft) -> { top: number, flow: [x, z], ok: boolean, why: null|'shallow'|'fall'|'land' }`:
    `ok` when `top.depth ≥ draft + 0.3 m`; `'fall'` within 12 m of a fall's lip on the upstream side or within the fall's
    width over its drop.
  - `riverCurrent(point) -> [x, z]`, added to `state.currentVector` (scaled so a rowboat rowing upstream keeps at least
    40% of its still-water speed below a fall).
  - Drafts per hull read from `comeSailAwayHulls.js`; placing a boat on river or lake water uses `hullWaterAt(...).ok`.
- [ ] **Step 1: Failing tests:** `hullWaterAt` on a great river with a deep-draft hull is ok; on a stream not ok
  (`shallow`); 5 m upstream of a lip not ok (`fall`); `riverCurrent` points downstream and is zero on a lake.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS). In the browser: place a rowboat at `river-mouth`, row upstream
  to the first fall, see it stop at the pool; pack it, carry it up, place it above.
- [ ] **Step 5: Commit** `Wild Lands: boats ride rivers and lakes and stop at falls`.

### Task 11: Bridges and fords

**Files:**
- Create: `src/world/bridgeKit.js` (models), `src/world/riverCrossings.js` (placement and colliders per pixel)
- Modify: `src/world/pixelBuild.js` (one line)
- Test: `tools/bridgeKit.test.mjs`

**Interfaces:**
- Consumes: `Crossing` records (Task 3); `registerCustomModel` / `decorMeshKit.js` as the other generated models;
  `late.add` for colliders.
- Produces: `buildBridge(kind, span, width, seed) -> { mesh, colliders: Array<box> }`: `bridge-stone` arches (one arch
  per ≤ 12 m), `bridge-timber` trestle, `bridge-high` arches with a central span clearing 14 m over the surface (every
  hull's mast; read the tallest from `comeSailAwayHulls.js` and add 1 m), `footbridge` a narrow high arch; deck at
  `Crossing.deck`, walkable (deck slope ≤ 15 degrees, ramps where the bank is lower). Fords draw stepping stones.
- [ ] **Step 1: Failing tests:** each kind's deck colliders join both banks at `deck`; `bridge-high` leaves the
  clearance; a deck is never steeper than 15 degrees.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS). Spot `bridge` (a road over a great river): picture, send.
- [ ] **Step 5: Commit** `Wild Lands: bridges and fords`.

### Task 12: Rocks across the land

**Files:**
- Create: `src/world/landRocks.js` (placement)
- Modify: `src/world/rockFormationMesh.js` (add kinds `slab`, `shard`, `stack`, `boulders` beside the existing
  spires/crag/tor/butte/columns; `buildFormation(o)` keeps its signature), `src/world/pixelBuild.js` (one line: land
  rocks go through `rockFormationClient.js` like WoD formations), `src/platform/graphicsPresets.js` (draw distance and
  scatter density rows)
- Test: `tools/landRocks.test.mjs`

**Interfaces:**
- Consumes: `cliffShape`, `passLane`, `bowlsIn` (Task 1); `riverAt`, `riversNearPixel` (Task 3); road verges
  (`roadVerge.js`), location footprints.
- Produces: `landRocksIn(px, py, groundAt, climateAt) -> Array<{ kind, gx, gy, w, d, h, yaw, seed, stone }>`: crest
  crags and spires on ridges (curvature from 5 samples), slabs on terrace walls (outward-facing, set into the band),
  tors on woodland knobs, boulders at wall feet, hoodoos in canyons, shards in haunted crag land, sea stacks off high
  coasts, rocks in river beds that leave a lane of at least 1.5 × the reach's widest hull beam; none where
  `passLane < 1`, on roads, tracks, crossings, inside footprints or near doors.
- [ ] **Step 1: Failing tests:** for 50 ARENA2 pixels per climate, no rock's footprint touches a lane, a road centre, a
  crossing or a footprint rect; the same pixel gives the same list twice; river rocks leave the boat lane.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS). Pictures at the cliff spots, send.
- [ ] **Step 5: Commit** `Wild Lands: rocks across the land`.

### Task 13: Steering to passes and crossings, and the journey probe

**Files:**
- Create: `src/travel/passSteer.js`, `tools/journeyProbe.mjs`
- Modify: `src/travel/travelSteer.js` (when blocked by ground steeper than the walk limit or by river water a cart
  cannot cross: take `passToward`'s target as the detour line), `src/worldEvents/raidMuster.js` (guide legs pass through
  `passToward` when the next leg crosses a wall), the wilderness enemy chase in `src/ai/` (find where it moves toward
  the player outdoors; when it makes no progress against ground, steer to `passToward`) — one or two lines each
- Test: `tools/passSteer.test.mjs`

**Interfaces:**
- Consumes: `passLane`, `CLIFF_DIALS` (Task 1); `riverAt`, `Crossing` (Task 3).
- Produces: `passToward(gx, gy, headX, headY, { cart: boolean }) -> { gx, gy, why: 'lane'|'crossing'|'none' }`: the
  nearest lane centre-line point ahead (within ±90 degrees of the heading, searched along the two lane families) for a
  wall; for water a cart cannot cross (any river, great river) or a rider cannot swim (great river), the nearest
  crossing along the bank.
- A ridden journey meeting river water (`waterTopAt` kind `river`, class stream or river) swims it at the swim speed
  and does not take the sea's "ocean" stop (`travelOptions.js:928`); great rivers and lakes do take a crossing or route
  round; carts never enter water deeper than a ford.
- `tools/journeyProbe.mjs`: a node walker over the finished ground (ARENA2, erosion and river files) that follows a
  straight route, with the walk limit and `passToward` steering, and reports per route the distance, detour ratio and
  any stall (no 8 m of progress in 400 m of walking). Routes: `wroth-bands`, `dragontail-crest`, `alikr-canyon`,
  `alikr-river-cart` (cart), `haunted-sinkholes`, `escarpment`, `great-river-rider`, plus 50 random town-to-town
  journeys in mountain and haunted regions. Exits non-zero on any stall or detour ratio above 3.
- [ ] **Step 1: Failing tests** (`tools/passSteer.test.mjs`): facing a synthetic wall, `passToward` returns a point on a
  lane within `spacing` along the wall; at a great river with `cart`, a crossing.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS). Run `ARENA2_PATH=... node tools/journeyProbe.mjs`. Expected:
  every route reaches its end, exit 0. Then one real journey in the browser over `wroth-bands` with Travel Options.
- [ ] **Step 5: Commit** `Wild Lands: journeys, foes and raids find the way through`.

### Task 14: Rivers on the maps and on the horizon

**Files:**
- Modify: `src/ui/inkMap.js` and `src/travel/travelMapState.js` (river lines from the network when rivers are on:
  great thick, river thin, streams at close zoom only), the world map drawing (same source), `src/render/farRing.js`
  (one line), Create: `src/render/farRivers.js` (rivers and great rivers as coarse ribbons and lakes as fans in the far
  ring and the Land View, water-coloured, at their surface height)
- Test: `tools/farRivers.test.mjs`

**Interfaces:**
- Consumes: the decoded `RiverNet` (Task 3), `traceChains`/`simplifyChain` (`inkMap.js`).
- Produces: `riverMapChains(net, zoom) -> Array<{ cls, pts: Float32Array }>`; `buildFarRivers(net, baseX, baseY,
  radius) -> mesh`.
- [ ] **Step 1: Failing test:** `riverMapChains` drops streams below the close zoom; `buildFarRivers` gives no vertex
  for a stream and a vertex at `surf` for a great river.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS). Pictures: travel map, world map, a Land View over a great river.
- [ ] **Step 5: Commit** `Wild Lands: rivers on the maps and the horizon`.

### Task 15: Wrap up

**Files:** `tools/codex/cards/wild-lands-cliffs.md`, `wild-lands-rivers-bake.md`, `wild-lands-river-water.md`,
`wild-lands-crossings.md`, `wild-lands-land-rocks.md`, `wild-lands-way-through.md` (each ≤ 250 words);
`CHANGELOG.md`; `docs/GUIDE.md` row for Wild Lands if absent.

- [ ] **Step 1:** Write the cards (`npm run codex -- card <slug> --write <draft>`); update `wild-lands-erosion`
  (Hazelnut forcing, keep-outs) and `landforms-roads-rivers-and-town-pulls` (Hazelnut ditch off with rivers).
- [ ] **Step 2:** `CHANGELOG.md` lines under today: cliffs and passes; rivers, lakes and waterfalls you can swim and
  boat on; bridges; rocks across the land; and "Camps and things you left in the wilds may now stand on a cliff or in a
  river: go and check them."
- [ ] **Step 3:** Before and after pictures of every new spot (`tools/wildLandsShots.mjs`, tags `before` from the base
  commit's worktree and `after`), sent to the owner.
- [ ] **Step 4:** Run every new test, `node tools/worldBudgetCheck.mjs`, `npx eslint` on changed files,
  `npm run codex -- diff main HEAD`, `node tools/l10nExtract.mjs` for new English text. Expected: all pass (codex CRLF
  noise excepted, noted).
- [ ] **Step 5:** Commit and `git push -u origin claude/wild-cliffs-rivers-67fd8b`. Leave a hand-over note in the shared
  notes folder (public functions for the forests and landmarks sessions: `riverAt`, `passLane`, `landRocksIn`,
  `buildFormation`, `buildBridge`).
