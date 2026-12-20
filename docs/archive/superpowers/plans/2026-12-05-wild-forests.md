# Wild Forests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Woods that read the carved land, with ages, deadfall, glades, a forest floor and a wood per climate.

**Architecture:** A pure forest law (`src/world/forest/`) replaces Real Forests' per-tile scatter in the terrain worker
when the `wild-forests` switch is on. It emits nature flats with a scale `ts`, a 33x33 canopy lattice per pixel, and
deadfall placements. Low Poly Trees, colliders and cover draw and read those flats; a terrain shader twin darkens the
ground from the lattice; a floor carpet paired with the meadow grows under canopy; a generated deadfall kit lies on it.

**Tech Stack:** plain ES modules, WebGL2 GLSL ES 3.00, `node --test` for `tools/*.test.mjs`, Playwright probe
`tools/wildLandsShots.mjs`.

**Spec:** `docs/archive/superpowers/specs/2026-12-05-wild-forests-design.md`

## Global Constraints

- Placement is a pure function of world tile, shaped samples (and ghost samples past the edge), tiles, roads, places:
  never a preset, setting or the Low Poly Trees toggle. Hashes are integer `tileDraw`-style; no `Math.random`.
- Switch `wild-forests` (pref `wildForests`, kinds `['enhanced']`, initial `true`, `online: true`), read once at world
  load by `wildForestsOn(search)` in `src/scenes/shared.js`; `?wildforests=off` honoured offline only. Needs
  `realForestsOn()`; off reproduces today's layout byte for byte.
- Ground heights untouched. Water by the tile tests (ground records 1, 2, 3 only, beach test) plus a `waterOf` hook.
- Host files grow by a line or two per hook (`node tools/worldBudgetCheck.mjs`).
- Text through `t('key', 'English')`, then `node tools/l10nExtract.mjs`.
- Ages: sapling 0.35-0.55, young 0.55-0.8, mature 0.8-1.3, old 1.3-1.6, giant 1.8-2.5 (giants >= 30 m apart).
- Glade cells 32 tiles; about one in eight deep cells; radius 10-22 m.
- Flats per wooded pixel within +20% of today's `layoutForests` count on the same pixel.
- Frame cost within 1.5 ms of today in the densest wood, default preset.
- Commit with `git -c user.name=Killbow -c user.email=emanuelpietroiuorno@gmail.com commit`, message ends
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never merge into `main`.

## Review Focus

1. **Pixel seams**: two neighbouring pixels must agree on canopy and hollowness at their shared edge, or the floor
   tint shows a line. Test in Task 3 and Task 4 (edge lattice rows equal).
2. **Ecotone borders**: a border tile owned by a neighbour's archive must use the wild law with that archive's roles,
   not crash on a missing role table (Subtropical 501, Mountain 510, desert 503 has none). Test in Task 4.
3. **Switch off** must equal today exactly (existing pixels, saved camps re-stand). Test in Task 4.
4. **Snow reskin rebuild** (`pixelBuild.js` around line 1149) rebuilds batches from `flatLog`; scaled centres must keep
   `ts`. Test in Task 5 (`groupFlats` keeps the property).
5. **Deadfall on journeys**: no piece within the road verge or a location rect. Test in Task 9.

---

### Task 1: The switch

**Files:**
- Modify: `src/mods/features.js` (row after `real-forests`), `src/scenes/shared.js` (beside `realForestsOn`),
  `src/scenes/world.js` (read once beside `const forests = realForestsOn();`, pass `wildForests` into the pixelBuild
  host object next to `forests`), `src/world/pixelBuild.js` (job `forests: { ..., wild: !!wildForests }`)
- Test: `tools/wildForests.test.mjs`

**Interfaces:** Produces `wildForestsOn(search?: string) => boolean`; job field `forests.wild: boolean`.

- [ ] Test `wildForestsOn('?wildforests=off') === false` offline, `true` with no params (pref default), and
  `true` for an online page with `wildforests=off`.
- [ ] Implement as `realForestsOn` does; row title 'Wild forests', note: 'Woods follow the land: thick and old in
  the valleys, thin on the ridges, with fallen trees, saplings, dark forest floors and the odd glade. Off keeps the
  plain forests.'
- [ ] Run `node --test tools/wildForests.test.mjs`, then `node tools/l10nExtract.mjs`; commit.

### Task 2: Species roles

**Files:** Create `src/world/forest/forestRoles.js`; test in `tools/wildForests.test.mjs`.

**Interfaces:** Produces `FOREST_ROLES: Record<number, { broad: number[], conifer: number[], giant: number[],
twisted: number[], wet: number[], snag: number[], stump: number[], log: number[], shrub: number[], fern: number[],
flower: number[], mushroom: number[], bones: number[] }>` for archives 500, 501, 502, 504, 506, 508, 510, and
`rolesOf(archive: number) => roles|null` (a winter archive maps to its summer twin, as `getNatureArchive` pairs them).

From the record sheets (checked against ARENA2):
- 504: broad 12 16 17 18 14 15, conifer 13 25, giant 12 16 17, snag 24 30, stump 19 20, log 31, shrub 27 28 1,
  fern 7 8 29, flower 21 22, mushroom 23.
- 506: broad 14 15 16, conifer 5 11 12 13 25 30, giant 13 16, snag 24, stump 19 20, shrub 27 9 26, fern 8 29 31,
  flower 21 22.
- 508: broad 13 15, twisted 25 18 16, giant 13 25, snag 24 30 16, stump 19 20, log 31, shrub 27 28 2, fern 7 8 29
  14, mushroom 22 23, bones 11.
- 502: broad 12 13 16 17, wet 18 24 25, giant 16 13, snag 15 30, shrub 27 29 20, fern 7 8 21, flower 14.
- 500: broad 18 30, conifer (palms) 12 13 14 15 16, giant 18 30, shrub 1 9 10 25, fern 7 8, flower 2 6 20 22.
- 501: broad 12 13 16 30, giant 11 30, shrub 23 3 10, fern 9 29, flower 25 26.
- 510: broad 15 16, conifer 5 11 12 13 25 30 21, giant 13 30, snag 24 31, stump 19 20, shrub 9 27, fern 29.

- [ ] Test: every tree-like role (broad, conifer, giant, twisted, wet, snag) record is in `TREE_RECORDS[archive]` or a
  Low Poly Trees key exists for it (`LPT_CROWNS[`${a}_${r}`] !== undefined`); every `giant` has `LPT_CROWNS >= 4`
  or is listed in a `GIANT_PICTURE` allowance (classic only, no model); `rolesOf(505) === rolesOf(504)`;
  `rolesOf(503) === null`.
- [ ] Implement; fix any list the test rejects against the sheets; commit.

### Task 3: Reading the land

**Files:** Create `src/world/forest/forestLand.js`; test in `tools/wildForests.test.mjs`.

**Interfaces:**
- Consumes `ghostSampler(woods, px, py, hDim, landforms)` from `terrainSampler.js` (heights in samples' units, any
  x/y including outside 0..128), `rockShareAt(ny)` from `rockPaint.js`.
- Produces `FOREST_LAND = { lattice: 4, ring: 6, hollowM: 8, ... }` and
  `forestLand(samples: Float32Array, ghost: (x: number, y: number) => number) => { at(x: number, y: number) =>
  { ny: number, rock: number, hollow: number, north: number } }` where x, y are tile coordinates (0..128),
  `hollow` in [-1, 1] (negative = valley: the point is lower than the ring mean about 6 lattice steps out, divided by
  `hollowM` metres, clamped), `north` in [-1, 1] (the downhill direction's z component, + = faces north),
  `ny` the ground normal's y, `rock = rockShareAt(ny)`. Values on a 33x33 lattice (every 4 tiles), bilinear between.
  Inside the pixel it reads `samples`; past the edge, `ghost`.

- [ ] Tests: (a) a flat sample field gives `hollow 0`, `ny 1`, `rock 0`; (b) a bowl (height grows with distance from
  the centre) gives `hollow < -0.5` at the centre and `> 0` near the rim; (c) seam: build two adjacent pixels' land
  from one continuous height function (ghost = that function) and assert `left.at(128, y)` equals `right.at(0, y)`
  for y in 0..128 step 4, within 1e-9.
- [ ] Implement; run; commit.

### Task 4: The forest law

**Files:** Create `src/world/forest/forestLaw.js`; modify `src/world/terrainNature.js` (`layoutNature` and
`withEcotone` choose the wild tiles when `opts.forests?.wild`); test in `tools/wildForests.test.mjs`.

**Interfaces:**
- Consumes Tasks 2 and 3; `forestField`, `placesPull`, `tileDraw`, `FOREST`, `NATURE_CLEARANCE`, `groundAt` from
  `terrainNature.js`; `opts.forests = { archive, pois, paths, wild: true, ghost, waterOf? }`.
- Produces
  `wildForestTiles(heightmap, tilemap, opts) => { tile(x: number, y: number, archive: number) => Flat[] ;
  canopy() => Uint8Array /* 33*33, row-major y then x, 255 = full canopy */ ; deadfall() => Fall[] }`, with
  `Flat = { record, x, y, z, wood, ts, archive? }` and
  `Fall = { kind: 'giant'|'trunk', x, z, yaw, len, r, seed }` (pixel metres), and
  `WILD_FOREST` constants (ages, glade cell 32, glade share 0.125, mantle 10 m, giant spacing 30 m, budget).

The law per tile (one candidate, a jittered spot, plus an understory candidate in a stand's heart):
- `stand = clamp(forestField + placesPull)` shaped by land: `+0.35 * max(0, -hollow)`, `-0.45 * max(0, hollow)`,
  `* (1 - rock)`, steep thinning from `ny`; groves: a second warped noise (cell 24 tiles) multiplies density
  between 0.55 and 1.15 so stands have hearts and gaps.
- Role pick by land: conifer weight `0.3 + 0.5 * max(0, hollow) + 0.4 * max(0, north)` (more where high, crest and
  north-facing), broad the rest, wet near water tiles within 3 tiles, twisted and snag on crests and in haunted.
- Age: by a draw skewed by `stand` (edge and gaps young, hearts old); giants only from `giant` records, `stand > 0.85`,
  `hollow < 0`, one per 30 m (a giant claims a hash cell of 5 tiles and is kept only if its cell's draw is the minimum
  of the 3x3 neighbour cells).
- Mantle: where `stand` is between 0.25 and 0.5, shrubs and saplings double.
- Snags, stumps, logs: share of tree candidates rising with age and on crests (haunted x3).
- Glades: cells of 32 tiles; a cell whose centre `stand > 0.8` and draw < 0.125 clears a disc (radius 10-22 m) and
  places its centrepiece by draw: lone giant; fallen giant (a `Fall`) with 3-6 saplings; mushroom ring (8-12 mushroom
  records on a circle, where the archive has mushrooms); flower glade (flower and fern records); bones and snag ring
  (haunted). Glades never in clear rects, on paths or water.
- `canopy()`: `stand` (after glades) sampled on the lattice, times 255, rounded.
- `deadfall()`: fallen giants near giants and in glades, fallen trunks where an old tree's draw says so; each with
  yaw down the slope.
- Keep-outs: every refusal `forestTiles` has today, plus `rock > 0.5`, plus `opts.forests.waterOf?.(x, y)`.

- [ ] Tests: (a) determinism: two calls give identical flats, canopy and deadfall; (b) switch-off equality:
  `layoutNature` without `wild` equals the pre-change output for three fixed pixels (capture a snapshot hash before
  the change); (c) keep-outs: no flat inside a location rect plus clearance, on a path tile, on a tile whose ground
  record is water, or where a test ground's slope gives `rock > 0.5`; (d) budget: count within 1.2x of
  `layoutForests` on a deep-wood pixel; (e) ages: giants present on a big deep valley test field, all pairwise >= 30 m;
  (f) valley denser than crest on a ridge/valley test field; (g) ecotone: a border with archive 510 and 503
  neighbours runs without throwing and places no tree for 503; (h) seam: `canopy()` edge column of a pixel equals the
  neighbour's opposite edge column on a continuous test field.
- [ ] Implement; wire into `layoutNature` / `withEcotone`; run; commit.

### Task 5: Worker wiring and scale reaching gameplay

**Files:** Modify `src/world/terrainGen.js` (pass `ghost` and `wild` into `natureOpts.forests`, return `canopy`
and `fallen`), `src/world/natureWire.js` (`ts` in `SHAPED` and the unpack), `src/world/pixelBuild.js` (nature loop
passes `ts`; `addFlat` sets `c.ts`; LPT groups get `own` from `c.ts`; billboard batches get `scales`; the piece keeps
`canopy` and `fallen`), `src/world/propBodies.js` (`flatBody` scales size by `c.ts`), `src/ai/cover.js`
(`coverProxies` scales by `base.ts`).

**Interfaces:** Produces on the built pixel `p.canopy: Uint8Array|null`, `p.fallen: Fall[]`; centres carry `ts`.

- [ ] Tests: `packNature`/`unpackNature` round-trip keeps `ts`; `flatBody([0,0,0] with ts 2, ...)` has twice the
  radius and height of `ts 1`; `coverProxies` likewise; `groupFlats` keeps the same centre arrays (so `ts` survives).
- [ ] Implement; run tests; boot the probe on `woods-edge` and confirm no page error; commit.

### Task 6: First look and tuning

- [ ] Run the probe (`SHOT_CLEAN=1`, `biomeprecip=off`) tag `after1` on the 15 forest spots; make a contact sheet next
  to `before`; tune `WILD_FOREST` numbers until valleys read dense and old, crests thin, edges hemmed, glades found.
- [ ] Commit tuning with the sheet described in the message.

### Task 7: Forest floor tint

**Files:** Create `src/render/forestFloorGlsl.js`; modify `src/render/renderer.js` (include in `TERRAIN_FS` and
`EL_TERRAIN_FS` beside `rockPaintGlsl()`, call after `rockPaint`; uniform locations next to `tRock`; `drawTerrain`
gains a trailing `floor = null` argument), `src/scenes/frame/sceneFrame.js` and `src/world/outsideViewWorld.js`
(pass `p.floor ?? null`), `src/world/pixelBuild.js` (`p.floor = floorDrawOf(canopy, climate)`).

**Interfaces:** Produces `packCanopy(canopy: Uint8Array) => Uint32Array /* 69 uvec4 = 276 uints */`,
`floorDrawOf(canopy, climateIndex) => { lat: Uint32Array, litter: Float32Array(3) } | null`,
`canopyAt(lat: Uint32Array, lx: number, lz: number) => number /* 0..1, the CPU twin of the shader */`,
`FOREST_FLOOR = { darken: 0.35, litterMix: 0.45, ... }`, per-climate litter colours. GLSL `forestFloor(vec3 tex,
vec2 local, float rockW)` returns the tinted ground; uniforms `uFloorOn`, `uFloorLat[69]` (uvec4), `uFloorLitter`.

- [ ] Test: `canopyAt(packCanopy(c), x, z)` equals the bilinear lattice value for random points (CPU twin of the
  shader's unpack); `floorDrawOf(null) === null`.
- [ ] Implement; probe exits 0 (it fails on any shader compile message); commit.

### Task 8: Floor carpet

**Files:** Create `src/render/forestFloorArt.js`, `src/world/forest/forestFloorHost.js`; modify
`src/scenes/world.js` (create beside `jungleFloor`), `src/scenes/frame/airFrame.js` (meadow yields where it claims;
pair it; update and draw beside the jungle floor).

**Interfaces:** `createForestFloorHost({ gl, pictures, density, provoke })` with the jungle floor's shape:
`claims(x, z)`, `update(ex, ez, keep, ground, slope, canopyAt, archiveAt)`, `pair(meadow)`, `drawBeside(meadow)`,
`destroy()`; one renderer and field per nature archive met (at most 3 alive). `forestFloorArt(archive, pictureOf)`
builds from the roles' fern, shrub, flower, mushroom records plus the meadow tuft.
Claim rule: `canopyAt >= 0.35 + 0.15 * hash(x, z)`.

- [ ] Test: plant shares from `forestFloorArt` sum to 1 at both ends; claims false where canopy is 0.
- [ ] Implement; probe pictures `*-in` show ferns not meadow; commit.

### Task 9: Deadfall kit

**Files:** Create `src/world/forest/deadfallMesh.js` (pure builder), `src/render/deadfallArt.js` (bark, end grain,
roots and soil per climate, uploaded under `DEADFALL_ARCHIVE = 9303`), `src/world/forest/deadfallPlace.js`
(seating and keep-outs); modify `src/world/pixelBuild.js` (one call after the nature loop), `src/scenes/world.js`
(upload the art when wild forests are on).

**Interfaces:** `buildDeadfall({ kind, len, r, seed, tint }) => { positions, normals, uvs, indices, subMeshes, doors: [],
solid: { positions, indices } }` (local frame: trunk along +x from 0, base at y 0); `placeDeadfall(fallen, { samples,
vergeNet, px, py, rects, rocks }) => Array<{ cpu, matrix, box }>` seating each along the ground (pitch from the two
ends' heights) and dropping any whose box meets the verge (`vergeClear`), a rect or a rock footprint.

- [ ] Tests: builder deterministic by seed; `solid` exists and its box is inside the drawn box; a giant's root plate
  stands at least 2 m; `placeDeadfall` drops a piece across a road and one inside a location rect.
- [ ] Implement; wire with `addStatic(cpu, matrix, false)`, `late.add(key, solid.positions, solid.indices, matrix,
  ...)`, `unionBox(box)`; probe; commit.

### Task 10: Presets, budget, cards, changelog, pictures

- [ ] Floor carpet density follows the `grass` preset (it is built with `grassDensity`); deadfall branch stubs drop
  on Low (`detail: false` passed to the builder when the graphics preset is low): drawing only.
- [ ] Measure frame time at `woods-in`, `rainwoods-in`, `swamp-in` with switch on and off (`window.__frameStats` or
  the meter) and record it in the card.
- [ ] Codex cards `wild-forests-law`, `wild-forests-floor`, `wild-forests-deadfall` (<= 250 words each); a
  `docs/GUIDE.md` row; `CHANGELOG.md` line; `node tools/worldBudgetCheck.mjs`, `node tools/uiCheck.mjs`,
  `node tools/routesCheck.mjs`, eslint on changed files.
- [ ] Final before/after sheets per climate sent to the owner; commit and push the branch.
