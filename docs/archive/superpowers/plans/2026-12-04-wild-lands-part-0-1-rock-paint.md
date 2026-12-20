# Wild Lands Parts 0 and 1 (probe and rock paint) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mountains stop reading as green boulders: the ground's colour follows the real slope and height (rock faces,
scree, banded cliffs, snow that slides off faces, a rock per climate), near and on the horizon, with a screenshot
probe that shows the owner before and after.

**Architecture:** One law module (`src/world/rockPaint.js`, pure, shared by CPU and GLSL generator), one art module
(`src/render/rockPaintArt.js`, generated 64-px rock layers in Daggerfall's look), one GLSL chunk
(`src/render/rockPaintGlsl.js`) included by both terrain fragment shaders after `snowGround`, one texture array on a
new unit, and a per-draw `ivec4` choosing the rock layer for the pixel's own ground and its three ecotone neighbours.
The far ring gets the same rule on the CPU in its vertex colours. A feature row `rock-paint` switches it.

**Tech Stack:** plain ES modules, WebGL2 GLSL ES 3.00, `node --test`, Playwright + Vite probes.

**Spec:** `docs/archive/superpowers/specs/2026-12-04-wild-lands-terrain-design.md` (Parts 0 and 1). Parts 2, 3 and 4 get their
own plans after the owner has seen Part 1.

**Deferred from the spec's Part 1, on purpose:** winter twin rock layers (the snow lane and the slope hold cover
winter; classic-season winter shows bare rock), stone footsteps on rock (no per-fragment material lookup exists for
feet today; it belongs with Part 3's formations), and pale limestone on coasts specifically (no coast climate
exists; limestone goes to Rainforest). Part 2 revisits all three.

## Global Constraints

- Everything stays in Daggerfall's palette and pixel scale: 64-px textures passed through `dfLook` (`src/world/dfLook.js`).
- The land is identical for every player: rock paint is a pure function of the ground's normal, world position and
  climate. No `Math.random`; hashes only.
- Shader changes go into every terrain lane: `TERRAIN_FS` (`src/render/renderer.js:850`), `EL_TERRAIN_FS`
  (`src/render/enhancedLighting.js:743`); the classic-shadows lane, clip and snow variants are cut from these two, so
  they follow automatically (check them compile).
- Snow's GPU (`snowCoverGlsl.js`) and CPU (`snowCoverAt`) paths change together.
- Host files do not grow beyond a wiring line each (`node tools/worldBudgetCheck.mjs` passes).
- Feature row `rock-paint`: `{ store: 'prefs', key: 'rockPaint', initial: true, online: true }`, kinds
  `['enhanced']`, offline page switch `?rock=off`.
- Target: mid-range to high-range PCs; Part 1 adds at most one texture fetch per rock-weighted array per fragment, and
  none where the rock share is 0.
- New rules get a codex card of at most 250 words; `npm run codex:check` passes. Players' visible change gets a
  `CHANGELOG.md` line under today's date.
- Before the push: `npm run check` passes.
- Commit messages end with the session's attribution lines.

## Review Focus

1. **Flat ground must be pixel-identical to today** (towns, roads, meadows): rock share is exactly 0 for slopes under
   the scree start, so nothing changes there. Pinned by `rockShareAt(1) === 0` and `screeShareAt(cos 20 deg) === 0`
   tests (Task 1) and the probe's town spot (Task 0) compared before and after.
2. **Ecotone borders** between a mountain pixel and a temperate pixel: the rock must blend with the ground's own
   shares, never change at the pixel seam. Pinned by the `rockPickOf` test (Task 1) and the border spot in the probe.
3. **Snow lane off** (classic seasons) and **winter**: rock faces show rock, never a black or missing layer. Pinned by
   the probe run with `season=winter` (Task 4).
4. **Town and interior-adjacent draws** (`src/scenes/exterior.js` calls `drawTerrain` without the new argument): they
   must draw exactly as today. Pinned by the null-argument branch test in Task 3 Step 5 (probe town spot).
5. **Distant ground (stride-4 LOD pixels) and the far ring** must not show a band where near rock ends. Pinned by the
   long-view shots in Task 5.

---

### Task 0: Data, the wild-lands probe, and the "before" shots (Part 0)

**Files:**
- Create: `tools/wildLandsShots.mjs`
- Create: `tools/wildLandsSpots.json`
- Modify: `src/scenes/worldModes.js` (inside `installShotProbes`, beside `window.__warpTo` near line 12415): add
  `window.__look(yaw, pitch)` only if no way to set the pitch exists there already.

**Interfaces:**
- Produces: `node tools/wildLandsShots.mjs <tag> [extraQuery]` writes `tools/shots/wild/<spot>-<tag>.png` for every
  spot, and exits non-zero if the page logged a `pageerror` or a console line containing `shader` or `GLSL`.
- Produces: `tools/wildLandsSpots.json`: `[{ "name": string, "region": string, "loc": string, "move": [dx, dy, dz],
  "yaw": number, "pitch": number }]`.

- [ ] **Step 1: Fetch the game data**

Run: `sh tools/fetch-data.sh && ls /home/claude/dfdata/arena2 | head`
Expected: ARENA2 files listed. Export `ARENA2_PATH=/home/claude/dfdata/arena2` for every later run.

- [ ] **Step 2: Prove the existing screenshot tool renders the wilds here**

Run: `ARENA2_PATH=/home/claude/dfdata/arena2 SHOT_QUERY='shot&exterior' node tools/screenshot.mjs /tmp/claude-0/s/981939943722/scratchpad/first.png`
Expected: `screenshot: ...` printed and a non-black image (open it with Read).

- [ ] **Step 3: Pick the spots**

Choose seven spots, each a start location (`region`, `loc` as `?region=&loc=` accepts, `src/scenes/world.js:933`)
plus a `__move` offset into open land and a view direction: a Wrothgarian peak, a Dragontail ridge, the Alik'r, a
haunted wood, a high coast, a mountain/temperate climate border, and a plain town street (the "nothing changed"
control). Write them to `tools/wildLandsSpots.json`.

- [ ] **Step 4: Write `tools/wildLandsShots.mjs`**

Same boot as `tools/screenshot.mjs` (Vite in-process, Chromium with SwiftShader flags, wait `__shotReady`). For each
spot: open `/play/?shot&exterior&region=…&loc=…&nofoes=1` plus `extraQuery`, call `__move`, set yaw and pitch, wait
`__streamIdle()`, wait 400 ms, screenshot at deviceScaleFactor 1 to `tools/shots/wild/<name>-<tag>.png`. Collect
errors as in Interfaces. Add `tools/shots/wild/` to `.gitignore` if `tools/shots/` is not already ignored.

- [ ] **Step 5: Take the "before" set**

Run: `ARENA2_PATH=/home/claude/dfdata/arena2 node tools/wildLandsShots.mjs before`
Expected: seven PNGs, exit 0. Look at each; adjust spots until each shows what its name says.

- [ ] **Step 6: Commit**

```bash
git add tools/wildLandsShots.mjs tools/wildLandsSpots.json src/scenes/worldModes.js .gitignore
git commit -m "Wild Lands: screenshot probe for chosen wilderness spots"
```

---

### Task 1: The rock law

**Files:**
- Create: `src/world/rockPaint.js`
- Test: `tools/rockPaint.test.mjs`

**Interfaces:**
- Produces, from `src/world/rockPaint.js`:
  - `ROCK_PAINT` frozen object: `{ face: { from: 0.82, full: 0.72 }, scree: { from: 0.94, full: 0.84 },
    strata: { period: 3.2, warp: 1.1, warpCell: 24, depth: 0.22 }, snowHold: { from: 0.62, full: 0.84 },
    edgeNoise: { cell: 2, amp: 0.05, salt: 0x524f434b } }`. Values are normal-y (cosine of slope): `face` blends
    rock in from 35 to 44 degrees, `scree` from 20 to 33 degrees.
  - `ROCK_LAYERS` frozen array of names in layer order: `['granite', 'mossy', 'sandstone', 'darkWet', 'basalt',
    'limestone']`.
  - `rockShareAt(ny: number): number` in [0, 1], 0 for `ny >= face.from`, 1 for `ny <= face.full`, smoothstep between.
  - `screeShareAt(ny: number): number` likewise on `scree`, and 0 where `rockShareAt` is 1.
  - `snowSlopeHold(ny: number): number` in [0, 1]: 1 for `ny >= snowHold.full`, 0 for `ny <= snowHold.from`.
  - `rockLayerOfClimate(climate: number): number` (index into `ROCK_LAYERS`): Mountain → granite, MountainWoods and
    Woodlands → mossy, Desert and Desert2 and Subtropical → sandstone, Swamp and Ocean → darkWet, HauntedWoodlands →
    basalt, Rainforest → limestone. Unknown → mossy.
  - `rockLayerOfArchive(archive: number | null): number`: 2 → sandstone, 102 → granite, 302 → mossy, 402 → darkWet,
    null → -1.
  - `rockPickOf(climate: number, archives: ReadonlyArray<number | null>): Int32Array` of length 4: `[own by climate,
    arr1 by archive, arr2 by archive, arr3 by archive]`.

- [ ] **Step 1: Write the failing tests** (`node:test`, `node:assert/strict`, import `CLIMATES` from
  `src/formats/mapsTables.js`)

```js
test('flat and gentle ground keep no rock', () => {
  assert.equal(rockShareAt(1), 0);
  assert.equal(screeShareAt(Math.cos(20 * Math.PI / 180)), 0);
});
test('steep faces are rock, the band below is scree', () => {
  assert.equal(rockShareAt(Math.cos(50 * Math.PI / 180)), 1);
  assert.ok(screeShareAt(Math.cos(30 * Math.PI / 180)) > 0.5);
  assert.equal(screeShareAt(Math.cos(50 * Math.PI / 180)), 0);
});
test('rock share rises monotonically with slope', () => {
  let last = -1;
  for (let d = 0; d <= 90; d += 1) { const s = rockShareAt(Math.cos(d * Math.PI / 180)); assert.ok(s >= last); last = s; }
});
test('snow holds on flats and slides off faces', () => {
  assert.equal(snowSlopeHold(1), 1);
  assert.equal(snowSlopeHold(Math.cos(60 * Math.PI / 180)), 0);
});
test('each climate has its rock', () => {
  assert.equal(ROCK_LAYERS[rockLayerOfClimate(CLIMATES.Mountain)], 'granite');
  assert.equal(ROCK_LAYERS[rockLayerOfClimate(CLIMATES.HauntedWoodlands)], 'basalt');
  assert.equal(ROCK_LAYERS[rockLayerOfClimate(CLIMATES.Desert)], 'sandstone');
  assert.equal(ROCK_LAYERS[rockLayerOfClimate(CLIMATES.Rainforest)], 'limestone');
});
test('a draw picks its own rock by climate and its neighbours by ground set', () => {
  assert.deepEqual([...rockPickOf(CLIMATES.HauntedWoodlands, [102, null, 2])],
    [ROCK_LAYERS.indexOf('basalt'), ROCK_LAYERS.indexOf('granite'), -1, ROCK_LAYERS.indexOf('sandstone')]);
});
```

(`CLIMATES` is in `src/formats/mapsTables.js`: Ocean 223 … HauntedWoodlands 232.)

- [ ] **Step 2: Run and see them fail**

Run: `node --test tools/rockPaint.test.mjs`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `src/world/rockPaint.js`** with the Interfaces above (`// @ts-check`, a two-line header
  saying what the module is and that `rockPaintGlsl.js` must match it term for term).

- [ ] **Step 4: Run and see them pass**

Run: `node --test tools/rockPaint.test.mjs`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/world/rockPaint.js tools/rockPaint.test.mjs
git commit -m "Wild Lands: rock paint law (slope shares, snow hold, rock per climate)"
```

---

### Task 2: The rock art

**Files:**
- Create: `src/render/rockPaintArt.js`
- Test: `tools/rockPaintArt.test.mjs`

**Interfaces:**
- Consumes: `ROCK_LAYERS` (Task 1), `dfLook` (`src/world/dfLook.js`).
- Produces: `buildRockLayers(): { size: 64, layers: Uint8Array[] }`: one RGBA 64×64 per `ROCK_LAYERS` entry,
  tileable on both axes, deterministic. `rockMeanColour(layer: number): [r, g, b]` (0-255, the layer's mean, cached),
  used by the far ring.

Each layer is a cracked-stone pattern in the climate's colours: granite cool greys with dark fissures, mossy greys
with green-brown patches, sandstone reds and ochres with horizontal grain, darkWet near-black browns, basalt
blue-black with a faint sick green, limestone pale cream. Patterns from integer hashes on a wrapped lattice (no
`Math.random`), then `dfLook(pic, seed)` for the palette and dither.

- [ ] **Step 1: Write the failing tests**

```js
test('six tileable 64-px layers', () => {
  const { size, layers } = buildRockLayers();
  assert.equal(size, 64);
  assert.equal(layers.length, ROCK_LAYERS.length);
  for (const l of layers) assert.equal(l.length, 64 * 64 * 4);
});
test('the same bytes every time', () => {
  const a = buildRockLayers(), b = buildRockLayers();
  a.layers.forEach((l, i) => assert.deepEqual(l, b.layers[i]));
});
test('the rocks are told apart by colour', () => {
  const m = ROCK_LAYERS.map((_, i) => rockMeanColour(i));
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 18;
  for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) assert.ok(far(m[i], m[j]), `${ROCK_LAYERS[i]} vs ${ROCK_LAYERS[j]}`);
});
test('sandstone is warm, basalt is dark', () => {
  const s = rockMeanColour(ROCK_LAYERS.indexOf('sandstone')), b = rockMeanColour(ROCK_LAYERS.indexOf('basalt'));
  assert.ok(s[0] > s[2] + 30);
  assert.ok(b[0] + b[1] + b[2] < 3 * 70);
});
```

- [ ] **Step 2: Run and see them fail** — `node --test tools/rockPaintArt.test.mjs`, FAIL.
- [ ] **Step 3: Implement `src/render/rockPaintArt.js`.**
- [ ] **Step 4: Run and see them pass** — same command, PASS. Also write the six layers side by side to
  `/tmp/claude-0/s/981939943722/scratchpad/rocks.png` with a scratch script and look at them; reject and redo any
  that read as noise rather than rock.
- [ ] **Step 5: Commit**

```bash
git add src/render/rockPaintArt.js tools/rockPaintArt.test.mjs
git commit -m "Wild Lands: generated rock textures for six climates"
```

---

### Task 3: Rock in the terrain shaders, the switch, and the first look

**Files:**
- Create: `src/render/rockPaintGlsl.js`
- Modify: `src/render/renderer.js` (`TERRAIN_FS` main after `snowGround`, line ~926; uniform lookups beside
  `this.tSnow` ~1806; `drawTerrain` ~5825 gains `rock = null` as its last parameter; texture upload on a new unit)
- Modify: `src/render/enhancedLighting.js` (`EL_TERRAIN_FS` after `snowGround`, line ~820)
- Modify: `src/world/terrainLodWorld.js` (`ecoDraw`, ~34: attach `e.rock = rockPickOf(p.climate, e.archives)`)
- Modify: the two world callers of `drawTerrain` (`src/scenes/frame/sceneFrame.js:319`,
  `src/world/outsideViewWorld.js:52`): pass the pixel's rock pick (from the eco object, or
  `rockPickOf(climate, [null, null, null])` when there is none) when `rockPaintOn()`; else `null`.
- Modify: `src/mods/features.js` (row `rock-paint` after `climate-blend`, ~571), `src/ui/settingsMap.js:86`
  (`"feat:rock-paint"` after `"feat:climate-blend"`), `src/scenes/shared.js` (`rockPaintOn(search)` beside
  `climateBlendOn`, page switch `rock`).
- Modify: `src/scenes/world.js` (one line where `climateBlendOn()` is read, ~1035, handing `rockPaintOn()` to whoever
  passes the draw argument).

**Interfaces:**
- Consumes: Task 1's law, Task 2's `buildRockLayers`.
- Produces: `ROCK_UNIT = 20` exported from `rockPaintGlsl.js` (grep `_UNIT = 20` first; pick the next free unit if
  taken). `rockPaintGlsl(decode = ''): string` declaring `uniform sampler2DArray uRockArr; uniform highp ivec4
  uRockPick; uniform float uRockOn;` and `vec3 rockPaint(vec3 ground, vec4 ew, vec3 n, vec3 world, vec2 local,
  vec2 gx, vec2 gy)`. `renderer.uploadRockLayers({ size, layers })` creating a mipmapped `TEXTURE_2D_ARRAY` on
  `ROCK_UNIT`. `drawTerrain(..., snow = null, rock = null)` where `rock` is `Int32Array(4) | null`; `null` sets
  `uRockOn = 0` and the shader returns `ground` untouched.

`rockPaint` in GLSL, term for term with `rockPaint.js`:

```glsl
// share = rockShare(n.y) jittered by ecoNoise(local/6.4, edgeNoise.cell, salt) * edgeNoise.amp
// rock  = sum over k in 0..3 of ew[k] * layer(uRockPick[k]) where uRockPick[k] >= 0, renormalised by the
//         weights that had a layer; no layer at all -> return ground
// layer(i) sampled TRIPLANAR on world xyz / 6.4 (weights |n|^4 normalised), each plane with textureGrad
// strata: on rock only, darken by strata.depth * band, band = smoothstep on fract((world.y + warp) / period)
// scree = screeShare(n.y): mix(ground, mix(ground, rock, 0.55) * 0.92, scree)
// out = mix(scree-mixed ground, strata rock, share)
```

- [ ] **Step 1: Write a failing test for the GLSL text**

`tools/rockPaintGlsl.test.mjs`: the chunk contains the law's numbers (`ROCK_PAINT.face.from`, `.full`,
`scree.from`, `strata.period`) formatted as GLSL floats, declares `uRockArr`, `uRockPick`, `uRockOn`, and defines
`rockPaint(`; and both `renderer.js` and `enhancedLighting.js` source text call `rockPaint(` after `snowGround(`
(read the files as text).

- [ ] **Step 2: Run, see it fail.** `node --test tools/rockPaintGlsl.test.mjs`
- [ ] **Step 3: Implement the chunk, the renderer upload, the uniform plumbing, the draw argument, the feature row,
  the reader, and the wiring line.** The art is built and uploaded once at renderer world-set build time when
  `rockPaintOn()`. Keep `uRockOn` and `uRockPick` cached like `_tSnowArr` so unchanged draws write nothing.
- [ ] **Step 4: Run the tests.** `node --test tools/rockPaintGlsl.test.mjs tools/rockPaint.test.mjs tools/rockPaintArt.test.mjs` → PASS.
- [ ] **Step 5: Take the "after" set and the switch-off set**

Run: `node tools/wildLandsShots.mjs rock` and `node tools/wildLandsShots.mjs rockoff 'rock=off'`
Expected: exit 0 (no shader errors); every mountain spot shows grey/red/black rock on its steep faces; the town spot
and every `rockoff` shot match `before` (compare by eye, and by a pixel diff script for the town spot: identical).

- [ ] **Step 6: Commit and show the owner**

```bash
git add src/render/rockPaintGlsl.js src/render/renderer.js src/render/enhancedLighting.js src/world/terrainLodWorld.js src/scenes/frame/sceneFrame.js src/world/outsideViewWorld.js src/mods/features.js src/ui/settingsMap.js src/scenes/shared.js src/scenes/world.js tools/rockPaintGlsl.test.mjs
git commit -m "Wild Lands: rock faces, scree and strata on steep ground"
```

**Checkpoint (replaces the spec's throwaway hack):** send the owner the before/after pairs of the mountain spots.
Tune `ROCK_PAINT` values and the art on their word before Task 4.

---

### Task 4: Snow that slides off faces

**Files:**
- Modify: `src/render/snowCoverGlsl.js` (remove the "No slope term" comment's claim; `snowCoverAt` gains
  `ny = 1` as its last parameter and multiplies by `snowSlopeHold(ny)`)
- Modify: `src/render/renderer.js` and `src/render/enhancedLighting.js` main: `snowC *= snowSlopeHold(normalize(vNormal).y)`
  right after `snowCover(...)`, inside the rock chunk's `uRockOn > 0.5` gate so the switch-off look is unchanged
  (`snowSlopeHold` GLSL comes from `rockPaintGlsl.js`).
- Test: `tools/rockPaint.test.mjs`

**Interfaces:**
- Consumes: `snowSlopeHold` (Task 1).
- Produces: `snowCoverAt(cover, lx, lz, ox, oz, ny = 1)`; callers that do not pass `ny` behave as today.

- [ ] **Step 1: Failing test**

```js
test('the CPU snow twin lets a face shed its snow', () => {
  assert.ok(snowCoverAt(0.95, 10, 10, 0, 0) > 0.9);
  assert.equal(snowCoverAt(0.95, 10, 10, 0, 0, Math.cos(60 * Math.PI / 180)), 0);
});
```

- [ ] **Step 2: Run, see it fail.** `node --test tools/rockPaint.test.mjs`
- [ ] **Step 3: Implement** (GPU and CPU together).
- [ ] **Step 4: Run, see it pass.** Then `node tools/wildLandsShots.mjs winter 'season=winter'`: peaks white on
  flats and ledges with dark rock streaks on faces; exit 0. Also `'season=winter&rock=off'` matches today's winter.
- [ ] **Step 5: Commit**

```bash
git add src/render/snowCoverGlsl.js src/render/renderer.js src/render/enhancedLighting.js src/render/rockPaintGlsl.js tools/rockPaint.test.mjs
git commit -m "Wild Lands: snow holds on ledges and slides off rock faces"
```

---

### Task 5: The horizon shows rock and snow

**Files:**
- Modify: `src/ui/overworldModel.js` (new `ringRockTint(tint, climate, byte, ny): [r, g, b]`)
- Modify: `src/render/farRing.js:74` (apply `ringRockTint` with the vertex normal's `y` when `rockPaintOn()` is
  handed in; the build function takes it as an option)
- Test: `tools/rockPaint.test.mjs`

**Interfaces:**
- Consumes: `rockLayerOfClimate`, `rockShareAt` (Task 1), `rockMeanColour` (Task 2).
- Produces: `ringRockTint(tint, climate, byte, ny)`: above `TREELINE_BYTE` blends `tint` toward the climate's
  `rockMeanColour` by `max(heightShare, rockShareAt(ny) * 1.6 clamped)`, where `heightShare` rises from 0 at
  `TREELINE_BYTE` to 0.7 at `SNOWLINE_BYTE`; the existing snowline whitening stays on top. Below the treeline,
  returns `tint` unchanged.

- [ ] **Step 1: Failing tests**: low ground unchanged (`ringRockTint(t, CLIMATES.Mountain, 10, 1)` deep-equals `t`);
  a high Wrothgarian byte between treeline and snowline is greyer than `overworldTint` alone; a desert high byte
  is redder than a mountain one.
- [ ] **Step 2: Run, see them fail.**
- [ ] **Step 3: Implement.** The 3D world map (`src/ui/worldMap3d/worldMapData.js`) keeps `overworldTint`; it is
  outside this part.
- [ ] **Step 4: Run, see them pass.** Then add a far view to the probe: two spots with `pitch` near 0 looking across
  a range; `node tools/wildLandsShots.mjs horizon`; no visible band where near rock meets the ring.
- [ ] **Step 5: Commit**

```bash
git add src/ui/overworldModel.js src/render/farRing.js tools/rockPaint.test.mjs tools/wildLandsSpots.json
git commit -m "Wild Lands: distant peaks show their rock"
```

---

### Task 6: No grass growing on rock

**Files:**
- Modify: `src/render/labGrass.js` (where a blade's ground is judged eligible: next to `floorRecordsOf`; find the
  place that rejects roads and water and add `rockShareAt(groundNy) >= 0.5` as a rejection when `rockPaintOn()`)
- Test: `tools/rockPaint.test.mjs` (only if the eligibility function is pure and exported; otherwise the probe)

**Interfaces:**
- Consumes: `rockShareAt` (Task 1). If the grass placement has no ground normal at hand, compute it from the pixel's
  `samples` the way `terrainNature.js` computes steepness (its 50-degree test, `terrainNature.js:13`, :236-245).

- [ ] **Step 1: Read the grass placement path and write the test against its pure part, or note that only the probe
  covers it.**
- [ ] **Step 2: Run, see it fail (if a test).**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Probe.** `node tools/wildLandsShots.mjs grass`: no blades on rock faces at the Dragontail and
  Wrothgarian spots; meadows unchanged at the town spot.
- [ ] **Step 5: Commit**

```bash
git add src/render/labGrass.js tools/rockPaint.test.mjs
git commit -m "Wild Lands: grass keeps off bare rock"
```

---

### Task 7: Card, changelog, guide, full check

**Files:**
- Create: `tools/codex/cards/wild-lands-rock-paint.md` (front matter as other cards: slug, title, domain `rendering`,
  kind `overview`, files, invariants: "rock share is 0 at or under the scree start", "GPU and CPU snow change
  together", "the draw argument null means today's ground"; traps: "the rock unit must stay free in every terrain
  program")
- Modify: `CHANGELOG.md` (under `## 2026-12-04`, a plain line: mountains now show bare rock on their cliffs, scree
  below, snow that slides off steep faces, and each land has its own stone)
- Modify: `docs/GUIDE.md` (a row in the "where each feature lives" table)

- [ ] **Step 1: Write the three.**
- [ ] **Step 2: Run** `npm run codex -- diff main HEAD` and `npm run codex:check` → clean.
- [ ] **Step 3: Run** `npm run check` → passes (lint, world budget, routes, UI, codex, types, build).
- [ ] **Step 4: Final probe run** `node tools/wildLandsShots.mjs final` → exit 0; send the owner the before/final
  pairs.
- [ ] **Step 5: Commit and push**

```bash
git add tools/codex/cards/wild-lands-rock-paint.md CHANGELOG.md docs/GUIDE.md
git commit -m "Wild Lands: rock paint card, changelog and guide row"
git push -u origin claude/trusting-thompson-nkv9ge
```
