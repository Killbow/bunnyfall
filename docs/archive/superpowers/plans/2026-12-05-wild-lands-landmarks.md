# Wild Lands Part 4: Landmarks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ten generated, named landmarks, five named existing places and a few hash-placed natural wonders across the
Iliac Bay. They are seen at full range, and reaching one marks it on that character's map.

**Architecture:** Siting is a pure, pixel-level function of world data, so every client agrees. Each landmark is
generated in code from a shared kit built on `rockFormationMesh.js`'s mesher, off-thread, in two levels: near and
coarse. The near model joins the pixel's static batch and colliders through one call from `pixelBuild.js`. The coarse
model is drawn far by a landmark pass in the world frame and in the travel view. Marks ride `registerModSaveData`.

**Tech Stack:** Plain ES modules (`// @ts-check`), WebGL2 renderer (`renderer.createMesh`, `renderer.drawMesh`), module
workers, node assert scripts in `tools/*.test.mjs`.

**Spec:** `docs/archive/superpowers/specs/2026-12-05-wild-lands-landmarks-design.md`

## Global Constraints

- All new code lives in `src/world/landmarks/`, `src/travel/travelViewLandmarks.js` and `src/render/landmarkArt.js`.
  Host files (`pixelBuild.js`, `world.js`, `sceneFrame.js`, `travelViewWorld.js`, `travelMapWindow.js`, `heldMap.js`)
  gain at most a few lines each. `node tools/worldBudgetCheck.mjs` passes.
- Never change ground heights. Read `horizonHeight` (`erosionField.js`) for siting and far seating, and the pixel's
  `samples` (`surfaceHeightAt`) for near seating.
- Determinism: no `Math.random`. Seeds come from `rng(seed)` (`rockFormationMesh.js`). Siting reads only world data.
- A landmark's footprint lies wholly inside one map pixel (`TERRAIN_SIZE` metres a side). The footprint radius is at
  most 350 m, and the centre sits at least `radius + 20` m from the pixel's edges.
- Feature switch `landmarks`: group world, kind enhanced, `initial: true`, `online: true` (online-forced). Off means no
  landmarks are placed, drawn or marked; saved marks are kept.
- No counter anywhere: no "n of N", no score.
- Text players see goes through `t('landmarks.<key>', '<English>')`.
- A codex card is `<= 250` words. A `CHANGELOG.md` line goes under 2026-12-05.
- Commit with `git -c user.name=Killbow -c user.email=emanuelpietroiuorno@gmail.com commit`. Messages end with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push to `claude/wild-landmarks-878cb4`, never to `main`.
- On Windows, set `ARENA2_PATH=C:/Users/emanu/Documents/Codex/bunnyfall-data/ARENA2`. Treat `npm run build` EMFILE
  failures and `codex:check` CRLF failures there as environment noise.

## Review Focus

1. **A landmark site under a pixel that later becomes a hash-spawned dungeon or a mine.** Siting must refuse those
   pixels up front. Task 2 tests this with a fake `spawnsDungeon` and `mineAt`.
2. **The horizon bake not loaded yet when siting runs.** A slow fetch or offline file must not lose or move a landmark
   for the session. Siting waits for `loadHorizon()` and caches only a full result. Task 2 tests that the result is
   `null` without a horizon and not cached.
3. **A character with marks loading with `landmarks` off, or a save with a junk mark record** (an unknown id, a
   negative day, an array). Marks are kept and filtered, never thrown away or crashed on. Task 9 tests `readMarks`.
4. **Reaching a landmark at x100 in travel view, crossing the reach radius between two 250 ms checks.** The check uses
   the segment walked since the last frame, not only the current point. Task 9 tests a fast crossing.
5. **The Gates' road gap too narrow for a horse and cart, or the near seat dropping a statue onto the road on sloped
   ground.** The gap is measured on the built solid, not the plan numbers. Task 4 tests the solid's gap.

---

### Task 1: Switch, table and names

**Files:**
- Create: `src/world/landmarks/landmarkTable.js`, `src/world/landmarks/landmarkNames.js`
- Modify: `src/mods/features.js` (new row after `rock-paint`), `src/scenes/shared.js` (reader after `rockPaintOn`)
- Test: `tools/landmarkTable.test.mjs`

**Interfaces:**
- Produces:
  - `LANDMARKS: readonly Landmark[]`, where `Landmark = { id: string, name: string, kind: string, region: string,
    anchor: [px, py], radius: number, frames?: 'road', stone?: number, place?: { region: string, location: string } |
    { cromwark: true } | { hold: true } }`. Built kinds: `sword`, `leviathan`, `giants`, `gates`, `bridge`, `crown`,
    `beacon`, `glass`, `observatory`, `sails`. Named-only rows have `kind: 'place'` and a `place`.
  - `NATURAL_KINDS = ['arch', 'splitPeak', 'monolith', 'balancedRock', 'seaStacks']`
  - `naturalName(kind, regionName, seed): string` in the region's voice
  - `landmarksOn(search?): boolean`

- [ ] **Step 1: Write the failing test** `tools/landmarkTable.test.mjs`:
  - ids are unique and match `/^[a-z][a-zA-Z]+$/`
  - every `region` is in the region list in `src/formats/mapsTables.js`
  - all 10 built kinds appear once each, plus 5 `place` rows: Privateer's Hold (`hold`), Scourg Barrow, Orsinium,
    the Adamantine Tower and Cromwark (`cromwark`)
  - the names are exactly the spec's ("The Sword of the First Ansei", and so on)
  - `radius <= 350` for every built row
  - only `gates` has `frames: 'road'`
  - `naturalName('arch', 'Wayrest', 5) === naturalName('arch', 'Wayrest', 5)`, starts with "The ", and differs across
    at least 3 of 5 seeds
- [ ] **Step 2: Run** `node tools/landmarkTable.test.mjs`. Expected: fails (module missing).
- [ ] **Step 3: Implement the table.** Anchors are hand-picked map pixels inside each region, within 3 pixels of a road
  pixel (`terrainGen.roads()` data; pick them with a one-off node script over `MAPS.BSA` and `pathData`, and keep that
  script out of the repo). The regions are the spec's. Where the spec gives two choices, pick by the deepest valley
  (Bridge) or the flattest basin (Sails, Glass).
- [ ] **Step 4: Implement `naturalName`.** Each climate gets a voice: High Rock Breton ("the Weeping Spire", "Saint
  ..."), Hammerfell Redguard ("... of the Ansei", "Hel Ra ..."), Orcish ("... Tooth", "Malacath's ..."). Pick from word
  lists with `rng(seed)`. Regions map to a voice by the existing High Rock / Hammerfell / Orsinium split (`politic` or a
  small region list in this file).
- [ ] **Step 5: Add the `landmarks` feature row and the `landmarksOn` reader.** The reader mirrors `rockPaintOn`, with
  `?landmarks=off` working offline only. The row's note: "Huge named wonders stand in the wilds: ride to one and it goes
  on your map. Off removes them."
- [ ] **Step 6: Run the test.** Expected: PASS.
- [ ] **Step 7: Commit:** "Wild Lands landmarks: table, names and switch".

### Task 2: Siting

**Files:**
- Create: `src/world/landmarks/landmarkSites.js`
- Test: `tools/landmarkSites.test.mjs`

**Interfaces:**
- Consumes: `LANDMARKS`, `NATURAL_KINDS`, `naturalName` (Task 1).
- Produces:
  - `siteLandmarks(world: SiteWorld): Site[] | null`
  - `SiteWorld = { regionIndexOf(name): number, regionAt(px, py): number, regionName(i): string, climateAt(px, py):
    number, dry(px, py): boolean, hasLocation(px, py): boolean, roadBits(px, py): number, spawnsDungeon(px, py):
    boolean, mineAt(px, py): boolean, holdPixel: [number, number], horizonHeight(px, py): number | null,
    salt: number }`
  - `Site = { id, name, kind, px, py, x, z, yaw, radius, stone, deck?: number, axis?: 'ns' | 'ew', gap?: number }`.
    `x` and `z` are the centre in the pixel's local metres (`0..TERRAIN_SIZE`), the same frame as `pixelBuild`'s
    `samples`. `stone` is the rock-paint layer from `rockPickOf(climate)`.
  - `sitesInPixel(sites, px, py): Site[]` and `placeSites(world): Site[]` for the named-only rows, with `x` and `z` at
    the location's centre
  - `createLandmarkSites(deps): { ready(): Promise<Site[]>, now(): Site[] | null }`. It runs once after
    `loadHorizon()` resolves and caches the full result.

- [ ] **Step 1: Write the failing tests** against a fake `SiteWorld` (a 60x40 test map):
  - **same input, same output:** `JSON.stringify(siteLandmarks(w))` is equal across two calls and across a
    `SiteWorld` whose methods are called in shuffled order
  - **refusals:** a site is never on a pixel where `hasLocation`, `spawnsDungeon` or `mineAt` is true, where `dry` is
    false, at `holdPixel`, or (for non-`frames` rows) where `roadBits` is non-zero on that pixel or its 8 neighbours
  - **water:** with every pixel in a column wet, no site lands in it
  - **gates:** the `gates` site is on a pixel whose road bits form a straight line (N+S only, or E+W only). Its `axis`
    matches, and `gap >= 14` metres
  - **bridge:** the site has `axis` set to the line where both neighbours stand at least 25 ground units above the
    pixel, by `horizonHeight`. `deck` is the lower neighbour's height. With no such pixel within 12 of the anchor, the
    bridge is absent (not placed on flat ground)
  - **natural wonders:** at most 2 per region, and none within 40 pixels of a built site
  - **centre inside the pixel:** `radius + 20 <= x <= TERRAIN_SIZE - radius - 20`, and the same for `z`
  - **horizon missing:** with `horizonHeight` always `null`, `siteLandmarks` returns `null`
- [ ] **Step 2: Run** `node tools/landmarkSites.test.mjs`. Expected: fails.
- [ ] **Step 3: Implement the spiral.** Start at the anchor and walk outward ring by ring up to a radius of 12 pixels,
  in a fixed order (east first, counter-clockwise). Take the first pixel that passes:
  - every refusal above
  - the slope: `max |horizonHeight(n) - horizonHeight(p)|` over the 4 neighbours stays at or under the kind's limit
    (`sword`, `giants`, `observatory`, `crown`, `beacon`: 60; `glass`, `sails`, `leviathan`: 25; `gates`: none)

  `beacon` must also have at least one 8-neighbour that is not `dry`, and its yaw faces the sea.

  The in-pixel centre is the pixel's centre, nudged by `rng(hash(salt, id))` within the allowed band. `yaw` is a
  quarter turn chosen by the hash; for `gates` it is set by `axis`.
- [ ] **Step 4: Implement the natural wonders.** For each region in index order with no built site within 40 pixels:
  1. Take 2 candidate pixels from `rng(hash(salt, region))` among the region's land pixels.
  2. Run the same refusals.
  3. The kind comes from the climate: `seaStacks` needs a wet neighbour; desert takes `arch` or `balancedRock`;
     mountain takes `splitPeak` or `monolith`; anything else takes any of them.
  4. The name comes from `naturalName`.
- [ ] **Step 5: Implement `placeSites`.**
  - Find each `place` row through `maps.getLocationByName(region, location)`.
  - Find Cromwark through the Cromwark table (`src/world/wild/cromwark.js` export).
  - Find the Hold through `HOLD_X` and `HOLD_Y` (`src/net/hopersHold.js`).
- [ ] **Step 6: Implement `createLandmarkSites(deps)`.** `deps` is `{ world: SiteWorld, horizonReady: () => Promise }`.
  It caches only a non-null result.
- [ ] **Step 7: Run the tests.** Expected: PASS.
- [ ] **Step 8: Commit:** "Wild Lands landmarks: siting".

### Task 3: The kit

**Files:**
- Modify: `src/world/rockFormationMesh.js`. Export `Mesher`, `block`, `boulder`, `rng`, `noise3`, `convexHull`. The
  `Mesher` constructor takes an optional `o.records?: [number, number, number]` and `o.archive?: number`, defaulting
  to today's `FORMATION_ARCHIVE` and `layer * 3 + g`. Existing output must be byte-identical.
- Create: `src/world/landmarks/landmarkKit.js`
- Test: `tools/landmarkKit.test.mjs`, and re-run `tools/rockFormation.test.mjs`

**Interfaces:**
- Produces, in `landmarkKit.js`:
  - `LANDMARK_ARCHIVE = 9303`
  - `MAT = { dressed: 0, weathered: 1, bone: 2, obsidian: 3, wood: 4, bronze: 5, flame: 6 }`; the record is the MAT
    value
  - `class Kit`, constructed `new Kit({ seed: number, stone: number })`. Its methods all draw into one mesh with
    sub-meshes per material:
    - `rock(b)`: `block`'s argument, in formation stone
    - `boulder(x, z, size, y0)`
    - `lathe(profile: [r, y][], { x, z, sides, mat, chip })`
    - `extrude(outline: [u, v][], depth, { x, y, z, yaw, pitch, mat })`, where the outline lies in its local u/v plane
    - `figure({ x, z, h, yaw, pose: 'stand' | 'hunch' | 'kneel', mat, weather })`: a blocky humanoid, up to 14 blocks
    - `rib({ from: V3, to: V3, bulge: number, r0, r1, segs, mat })`: a tapered bent tube made of hulls
    - `shard({ x, z, h, w, lean, mat })`
    - `hull({ len, beam, depth, x, z, yaw, roll, broken: number, mat })`: a ship's hull
    - `build(): { positions, normals, uvs, indices, subMeshes, doors: [], solid }`
  - `coarse(cpu, targetTris = 600): typeof cpu`: a reduced copy for far drawing. It keeps the silhouette by keeping the
    main-level hulls only: `Kit` tracks a `coarse` mesher alongside, fed only by calls flagged `main: true`.

- [ ] **Step 1: Write the failing tests:**
  - each method builds without throwing
  - `build()` is byte-equal for the same seed
  - every sub-mesh's `textureArchive` is 9302 (stone) or 9303 (MAT)
  - `figure` of `h = 40` has its bounding box height within 40 ± 4
  - `extrude` of a unit square, depth 2, has a box of 1 × 1 × 2
  - `coarse()` of a 20-figure kit has 1500 triangles or fewer, and its box is within 10% of the full box
  - `rockFormation.test.mjs` still passes untouched
- [ ] **Step 2: Run both tests.** Expected: the new one fails and the old one passes.
- [ ] **Step 3: Implement.** Reuse `Mesher.hull` for every solid piece so relief, push and solid colliders come free.
  Lathe rings and extrude prisms are emitted as convex pieces: a ring becomes `sides` wedges, and a non-convex outline
  is split by ear clipping into convex parts, then extruded.
- [ ] **Step 4: Run both tests.** Expected: PASS.
- [ ] **Step 5: Commit:** "Wild Lands landmarks: the kit".

### Task 4: Generators, carved and natural

**Files:**
- Create: `src/world/landmarks/gen/sword.js`, `giants.js`, `gates.js`, `natural.js` (arch, split peak, monolith,
  balanced rock, sea stacks), and `src/world/landmarks/generators.js` (`GENERATORS: Record<kind, (site, kit) => void>`)
- Test: `tools/landmarkGenerators.test.mjs`

**Interfaces:**
- Consumes: `Kit` (Task 3), `Site` (Task 2).
- Produces:
  - `buildLandmark(site: Site): { near: Cpu, far: Cpu, rest: { x, z, yaw } }`
  - `Cpu` is the kit's `build()` shape, local to the site's centre at ground 0. `rest` is the resting spot's position.

- [ ] **Step 1: Write the failing tests.** For each kind, build from a fixed site (seed 1) and check:
  - `near` is byte-equal across two builds
  - the box fits inside `radius`, and its height is in range: sword 100–140, giants 20–45 per figure, gates 70–90,
    monolith 60–120, split peak 120–220, arch 40–90 with a ride-through opening at least 12 m wide and 10 m high
    (checked by `solid` not intersecting a 12 × 10 m box across the opening), balanced rock 25–50, sea stacks 3 to 6
    columns
  - **gates:** no triangle of `solid` comes within `gap / 2` of the road axis line at any height under 12 m
  - `rest` lies inside `radius` and outside every solid triangle's bounding box
- [ ] **Step 2: Run.** Expected: fails.
- [ ] **Step 3: Implement the generators.** Shapes follow the spec's table:
  - **Sword:** an extruded blade with a central fuller step and a cracked chip; a lathe pommel; crossguard blocks; a
    sandstone butte base; 5 to 7 small lathe shrines in a ring.
  - **Giants:** 7 to 11 `hunch` and `stand` figures scattered on a hillside, weathered high.
  - **Gates:** two `stand` figures holding axes (extruded), facing out along `axis`, on plinths each side of the gap.
  - **Natural wonders:** built from `rock` and `boulder`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit:** "Wild Lands landmarks: sword, giants, gates and natural wonders".

### Task 5: Generators, ruins, bones, glass and ships

**Files:**
- Create: `src/world/landmarks/gen/leviathan.js`, `glass.js`, `observatory.js`, `crown.js`, `beacon.js`, `bridge.js`,
  `sails.js`, and register them in `generators.js`
- Test: extend `tools/landmarkGenerators.test.mjs`

**Interfaces:**
- Consumes: as Task 4.
- Produces: the same `buildLandmark` for the new kinds.
  - `beacon` also returns `flame: { x, y, z }`.
  - `crown` returns `roost: { x, y, z, r }` for the ravens.
  - `bridge` takes `site.deck` and `site.axis`, and returns `piers: { x, z }[]`.

- [ ] **Step 1: Extend the tests** with the same checks as Task 4, plus:
  - leviathan length 220–320, with a skull opening at least 4 m high
  - glass: 30 to 60 shards
  - beacon height 60–90, with `flame` within 5 m of the top
  - bridge deck at `deck ± 1` (in the site's ground units converted to metres, `worldHeight` factor), one span
    missing, and the piers' feet reaching at least 40 m below the deck
  - sails: 4 to 7 hulls, each tilted at least 8 degrees
- [ ] **Step 2: Run.** Expected: fails.
- [ ] **Step 3: Implement.**
  - **Leviathan:** a spine of `rib` vertebrae along a gentle S; 14 to 22 rib pairs, sunk 30 to 60 percent; a skull of
    bone blocks you can walk into.
  - **Glass:** obsidian shards in clusters.
  - **Observatory:** a plateau ring wall of dressed stone, a broken lathe dome (half its wedges missing), a great
    stone ring standing on edge, sighting pillars.
  - **Crown:** broken curtain walls and four towers (lathe), a split keep (two halves of an extruded block with a gap),
    rubble.
  - **Beacon:** a tapering lathe tower on a rock headland, a lantern cage of bronze bars, a flame bowl.
  - **Bridge:** piers along `axis` to the deck, extruded arches between, a parapet, king `figure`s on the piers, one
    span fallen into rubble below.
  - **Sails:** `hull`s in weathered wood with broken masts, half sunk in sand.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit:** "Wild Lands landmarks: ruins, bones, glass and ships".

### Task 6: Art, workers and the coarse level

**Files:**
- Create: `src/render/landmarkArt.js`, `src/world/landmarks/landmarkWorker.js`, `src/world/landmarks/landmarkClient.js`
- Modify: `src/scenes/world.js` (one line beside `uploadFormationArt(renderer)`)
- Test: `tools/landmarkArt.test.mjs`

**Interfaces:**
- Produces:
  - `uploadLandmarkArt(renderer)`: 7 records under 9303, 256 px each, with relief like `rockFormationArt.js`
  - `buildLandmarkOffThread(site): Promise<{ near, far, rest, ... }>`: the same pool pattern as
    `rockFormationClient.js`, falling back to the main thread
  - `landmarkModels(site): Promise<{ near, far }>`, cached per site id for the session

- [ ] **Step 1: Write the failing test:**
  - `landmarkArt()` returns 7 pictures of 256 × 256, each with `relief`, and the same bytes twice
  - `flame` is bright: mean luminance above 0.6
  - `obsidian` is dark (mean below 0.2) with highlights (max above 0.7)
- [ ] **Step 2: Run.** Expected: fails.
- [ ] **Step 3: Implement the art.** Draw it the way `rockFormationArt.js` does, using `dfLook` colours:
  - dressed stone: ashlar courses
  - weathered: pitted, streaked
  - bone: ivory with cracks
  - obsidian: black glass with conchoidal highlights
  - wood: grey grain
  - bronze: green patina
  - flame: an emissive orange to yellow ramp

  Also implement the worker and the client, transferring buffers as `rockFormationWorker.js` does (near and far).
- [ ] **Step 4: Run the test.** Expected: PASS.
- [ ] **Step 5: Commit:** "Wild Lands landmarks: art and workers".

### Task 7: Near, in the pixel

**Files:**
- Create: `src/world/landmarks/landmarkPixel.js`
- Modify:
  - `src/world/pixelBuild.js`: one call after the WoD block, near line 730. In the WoD pick filter (line 225), skip
    picks whose rect meets a landmark footprint.
  - `src/scenes/world.js`: create `landmarkSites` and pass it to `pixelBuild` deps.
- Test: `tools/landmarkPixel.test.mjs`

**Planner's call (differs from the spec's wording):** World of Daggerfall sites are only known once their region's
pack loads, so siting cannot test them up front without async region loads. Instead, the landmark holds its ground:
in that pixel, WoD picks whose rect meets the footprint are not stood. Either way, the two never overlap.

**Interfaces:**
- Consumes: `sitesInPixel` (Task 2), `landmarkModels` (Task 6).
- Produces:
  - `standLandmarks({ sites, px, py, samples, addStatic, late, key, translation, pixelRocks, models }):
    Promise<{ boxes: number[][] }>`
  - `landmarkBlocksPick(sites, px, py, rect): boolean`: true when a WoD pick's rect, in pixel metres, meets a
    footprint

- [ ] **Step 1: Write the failing test,** with fakes for `addStatic` and `late`:
  - `standLandmarks` seats each model so its matrix's y equals the lowest `surfaceHeightAt` under a 5 × 5 grid across
    its footprint (as `formationAt` does)
  - it calls `late.add` once per landmark with the `solid`
  - it pushes one `rockFootprint` per landmark
  - a pixel with no site calls nothing
  - `landmarkBlocksPick` is true for a rect overlapping the footprint circle and false 1 m outside it
- [ ] **Step 2: Run.** Expected: fails.
- [ ] **Step 3: Implement `standLandmarks`:**
  - matrix = translate(site.x, ground, site.z) × rotateY(site.yaw)
  - `addStatic(near, matrix, false, null)`
  - `late.add(key, solid.positions, solid.indices, matrix, { translation })`
  - `rockFootprint`
  - the rest spot: three bench models 41105 around `rest`, facing outward, through the same static-model path WoD
    uses for classic models, plus a campfire flat with its light as WoD campfires get theirs (`wodLightPosition`,
    `wodLightProperties`)

  Then wire the two host lines.
- [ ] **Step 4: Run the test.** Expected: PASS.
- [ ] **Step 5: Check in the browser.** Run `node tools/worldBudgetCheck.mjs`, then the probe at one landmark (Task 11)
  to see it stand.
- [ ] **Step 6: Commit:** "Wild Lands landmarks: standing in the world".

### Task 8: Far, in the world and the travel view

**Files:**
- Create: `src/world/landmarks/landmarkFar.js`, `src/travel/travelViewLandmarks.js`
- Modify:
  - `src/scenes/frame/sceneFrame.js`: one call after `frameRing()`
  - `src/travel/travelViewWorld.js`: one call beside `drawTvDungeonModels`
  - `src/scenes/world.js`: creation

**Interfaces:**
- Consumes: the `landmarkSites.now()` sites, `landmarkModels(site).far`, `horizonHeight`.
- Produces:
  - `createLandmarkFar({ renderer, state, built, sites, horizonHeight, worldHeight }): { draw(view, opts), drop() }`
  - `createTravelViewLandmarks(host): { draw(eye, up, blend), drop() }`

- [ ] **Step 1: Read how `farRing.draw` builds its own far projection.** The world's `renderer._proj` far plane may
  cut a model past the streamed pixels. If it does, draw the far meshes with the ring's projection (fovY, aspect,
  far = `RING_RADIUS` reach) through a `renderer.drawMesh` option or a small far-mesh pass in the module. Write down
  which one in the module's header comment.
- [ ] **Step 2: Implement `createLandmarkFar`.** For each site within the far ring's reach whose pixel is not in
  `built`:
  - draw `far`, seated at `horizonHeight(px, py) * worldHeight` plus the pixel translation
  - fade it with the ring's haze
  - draw at most 16, nearest first
  - when the pixel is built, the near copy takes over, with no double draw

  The distance limit scales with `graphicsPresets` (low: 0.5×).
- [ ] **Step 3: Implement `createTravelViewLandmarks`.** It mirrors `travelViewDungeonModels.js`: seat with
  `tvGroundAt`, grow with `owDungeonGrow`-style blending, and use range `TV_FAR_RANGE`.
- [ ] **Step 4: Check in the browser.** Take probe shots from 3 to 10 km away and from the travel view (Task 11).
  Expected: the landmark is visible on the horizon, seated with no float or sink beyond 5 m, and the hand-over at
  pixel build shows no pop.
- [ ] **Step 5: Commit:** "Wild Lands landmarks: seen from afar".

### Task 9: Reaching one and marks

**Files:**
- Create: `src/world/landmarks/landmarkMarks.js`
- Modify:
  - `src/travel/travelViewWorld.js`: call `landmarkFindFrame(now)` beside `dungeonFindFrame`
  - `src/ui/travelMapWindow.js` and `src/ui/heldMap.js`: draw `deps.landmarks?.()` beside the mines
  - `src/travel/travelViewMarks.js`: Land View labels for marked landmarks
- Test: `tools/landmarkMarks.test.mjs`

**Interfaces:**
- Produces:
  - `LANDMARK_VENDOR = 'Landmarks'`
  - `readMarks(rec): Record<string, number>`: keeps only known-looking ids (`/^[a-z][a-zA-Z]{1,40}$/` or
    `nat:<region>`) with a safe integer day of 0 or more
  - `isMarked(id)`, `markLandmark(id, day): boolean` (true only the first time)
  - `markedLandmarks(sites): { x, y, name, id }[]`
  - `reachedSite(sites, from: {x, z}, to: {x, z}): Site | null`: the first site whose reach circle (`radius + 60` m)
    the segment from → to meets, in world metres
  - `LANDMARK_MARK_CSS = '#d8c690'`
  - `landmarkFoundText(name) = t('landmarks.found', '{name}', { name })`
  - registered through `registerModSaveData(LANDMARK_VENDOR, ...)`, like `gatheredLog.js`

- [ ] **Step 1: Write the failing tests:**
  - `readMarks({ sword: 3, x: -1, 'bad id': 2, gates: 1.5 })` keeps `{ sword: 3 }`
  - `readMarks([])` and `readMarks(null)` give `{}`
  - `markLandmark('sword', 4)` gives true, then false; the day stays 4
  - a save round-trip through `modSaveRecords()` and `restoreModSaveRecords()` keeps marks
  - `reachedSite` finds a site whose circle a 2 km segment crosses with both ends outside it (the x100 case)
  - there's no count export anywhere in the module (the test asserts on `Object.keys(module)`)
- [ ] **Step 2: Run.** Expected: fails.
- [ ] **Step 3: Implement.**
  - `landmarkFindFrame` keeps the last feet position.
  - It runs every 250 ms in the exterior, on foot, riding or in travel view, like `dungeonFindFrame`.
  - On the first reach it calls `tvSay(landmarkFoundText(name), 6)` and `markLandmark(id, today)`.
  - Natural wonders get the id `nat:<regionIndex>:<k>`.
  - Named-only places use their row id, reached at the location's centre, with `radius` 250.
- [ ] **Step 4: Wire the map marks.**
  - Travel map: plot `LANDMARK_MARK_CSS` dots.
  - Held map: a dot with a `title` tooltip of the name.
  - Land View: a label (name only) for marked landmarks.
- [ ] **Step 5: Run the test and check in the browser.** Ride into one with the probe and see the name once and the
  mark.
- [ ] **Step 6: Commit:** "Wild Lands landmarks: reaching one marks it".

### Task 10: Moods

**Files:**
- Create: `src/world/landmarks/landmarkMoods.js`
- Modify: `src/scenes/world.js` (one creation line), the frame (one `update` and `draw` call next to `arrows.draw`)

**Interfaces:**
- Produces:
  - `createLandmarkMoods({ renderer, sites, skyMinutes, weather, built, state }): { update(dt), draw(renderer) }`
  - `beaconLit(minutes, weather): boolean`: lit when `minutes < 6*60 || minutes >= 19*60` or the weather is `storm` or
    `rain`
- Test: `tools/landmarkMoods.test.mjs`

- [ ] **Step 1: Write the failing test** for `beaconLit` (05:59 lit, 06:00 unlit in sun, 12:00 lit in storm) and for
  `ravenPositions(t, roost, n)`: n points, all within `roost.r ± 5` horizontally, the same for the same t.
- [ ] **Step 2: Implement.**
  - **Beacon:** while lit, draw the flame record as an emissive quad, add a point light near it, and add a far glow
    sprite drawn by `landmarkFar` when the Beacon is far.
  - **Ravens:** 12 to 20 small black flapping billboards (two-frame wing quads) circling `roost` by day, only when
    within 1.5 km.
  - **Black glass:** in sun, its texture's highlight gains a little specular through the existing material's shine if
    one exists; otherwise skip it.
- [ ] **Step 3: Run the test and check in the browser** at the Beacon at night and the Crown by day.
- [ ] **Step 4: Commit:** "Wild Lands landmarks: the Beacon's flame and the Crown's ravens".

### Task 11: Probe, pictures, cards, changelog

**Files:**
- Modify: `tools/wildLandsShots.mjs` (aim `"landmark"` with `"id"`, using `landmarkSites.now()` from the page's
  debug hook; add a `window.__landmarks` hook in `world.js` gated like the formation probe), `tools/wildLandsSpots.json`
- Create: cards `tools/codex/cards/wild-lands-landmarks.md` and `wild-lands-landmark-siting.md`
- Modify: `CHANGELOG.md`

- [ ] **Step 1: Add spots.** Each of the 10 built landmarks gets a near shot (`far` 1.2 × radius, `rise` 20) and a far
  shot (3 to 5 km, low). Add two travel-view shots: Alik'r with the Sword, and Wrothgar with the Gates.
- [ ] **Step 2: Run the probe:**
  `SHOT_MODS='{"snowfall":{"General.ActivationOverride":2},"seasons-iliac-bay":{"Enabled":false}}' ARENA2_PATH=... node tools/wildLandsShots.mjs landmarks "weather=sunny&tod=16:30" <spots>`.
  Add one night run for the Beacon. Look at every picture, fix what reads badly, and re-shoot.
- [ ] **Step 3: Send the best pictures to the owner** with `SendUserFile`: near and far for each, plus travel view.
- [ ] **Step 4: Write the cards** (`<= 250` words each, the format of `wild-lands-rock-formations.md`). Run
  `npm run codex -- card check` or `codex_card check`, and `npm run codex -- diff main HEAD`.
- [ ] **Step 5: Add a CHANGELOG line:** "Wonders stand in the wilds now: a giant sword in the Alik'r, the Gates of
  the Mountain Father, the Eternal Beacon and more. Ride to one and it goes on your map."
- [ ] **Step 6: Run** `npm run lint`, `node tools/worldBudgetCheck.mjs`, `node tools/uiCheck.mjs`, all
  `tools/landmark*.test.mjs` and `tools/rockFormation.test.mjs`. Expected: pass, apart from the Windows noise noted
  above.
- [ ] **Step 7: Commit and push** to `claude/wild-landmarks-878cb4`.
