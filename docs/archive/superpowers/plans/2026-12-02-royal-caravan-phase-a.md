# Royal Caravan, Phase A: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Royal Caravan's look: the exterior and four-horse team, the interior room with the real sky
through the dome, and the turning Star Reader. Prove it with screenshots for the owner.

**Architecture:**
- A rewritten bake tool writes `src/assets/wagons/royal.json` from procedural geometry. The textures are new
  procedurally painted records in the wagons' picture archive.
- The loader in `wagonModels.js` learns two-wheeled kinds and a four-position team layout.
- The room and the Star Reader are JS-built meshes. Per-frame drawing (rings, core, glass, the indoor sky) lives in
  `royalWagonHost.js`, with one-term hooks in the host files.

**Tech Stack:** plain JS (ES modules, `// @ts-check`), the game's WebGL `Renderer`, `node:test`, Vite, Playwright with
the pre-installed Chromium.

**Spec:** `docs/archive/superpowers/specs/2026-12-02-royal-caravan-design.md`. Read it with
`docs/archive/superpowers/specs/2026-12-02-royal-caravan-notes.md`, which holds the owner's brief and the measurements.

## Global Constraints

- **The palette, exactly:** royal purple `#291C40`, midnight blue `#18263D`, antique gold `#C5A05A`, dark walnut
  `#493025`, astral blue `#A3D9EF`.
- **Sizes**, in metres, which are game units. Tests take ±0.15 m unless a test says otherwise.
  - Cabin: 8.3 long and 3.7 wide; 4.5 wide over the wheels.
  - Heights: eaves 3.1, dome top 4.6, crown top 5.0.
  - Rear wheels: 2 m across, centres 1.8 m ahead of the cabin's rear.
  - Door: on the right side, 5 to 6 m from the cabin's rear.
  - Team: horse pairs at 11 to 14.5 and 16 to 18.5 m from the cabin's rear. The whole rig is about 19 m.
- **The wagon's frame:** y is up from the ground, z points forward, and the rear axle is at z = 0. So the cabin's rear
  is z = -1.8, the cabin's front z = 6.5, and sheet distance d (from the cabin's rear) is z = d - 1.8.
- **Procedural only:** no image, model or texture file is read or added, except the baked `royal.json`. Nothing is
  painted into the dome glass to look like stars.
- **Star Reader:** a pedestal 1.3 m across, 2.4 m tall overall, 4 nested rings with the outer one 1.6 m across, and a
  core. Ring angles and the core pulse are pure functions of elapsed seconds.
- **The switch:**
  - `royalWagon` in `src/mods/contentOff.js` stays `false` in every commit.
  - Screenshots that need it on use an in-memory override (a Vite transform in the shot script), never a file edit.
- **Kind data:**
  - The kind key stays `royal`, and `WAGON_KINDS.royal.horses` stays `2` (ruling R1).
  - The player-facing name becomes `Royal Caravan`.
- **Unchanged:** the Caravan's room, its dims, its scene name `CARAVAN_SCENE_NAME`, and the cart, open wagon and
  Caravan bakes.
- **Repository rules:**
  - Host files must not grow: `node tools/worldBudgetCheck.mjs` passes.
  - Player text goes through `t()`, then `node tools/l10nExtract.mjs`.
  - `npm run check` passes before every push.
  - Commits end with the session's attribution lines.

## Rulings made while planning

- **R1. `horses` stays 2 until plan D.**
  - Why: `horseCartPool.js` draws a team only when `wagonHorsesOf(kind) === 2`, and the upkeep runtime takes that
    many horses. Changing it now breaks driving and upkeep with no way to test them.
  - What phase A does instead: it adds `teamLayoutOf(kind)` with four positions for the probe and screenshots, while
    `teamSidesOf('royal')` keeps giving the rear pair. Plan D switches the rule and the pool together.
  - Cost if wrong: plan D changes one number.
- **R2. The exterior shots come from the probe, over a plain sky gradient.**
  - Why: drawing the exterior dome glass in the world's translucent pass and running a parked caravan in the world
    belong to plan D. Only the room shots use the game's own sky.
  - Cost if wrong: one more shot script in plan D.
- **R3. The front support leg is part of the bake.**
  - What it means: the cabin rests pitched forward on it, like the small cart on its shafts.
  - How: the rest pitch is computed from the leg's foot and the wheel's contact point, as `CART_REST_PITCH_DEG` is
    for the cart.

## Review Focus

1. **Refactoring two-wheeled kinds must not change the cart, the open wagon or the Caravan.** Their geometry counts
   stay the same before and after. Pinned in Task 3.
2. **The Caravan's room stays the Caravan's.** Same dims, same scene name, no sky hook, no Star Reader. Pinned in
   Tasks 5 and 6.
3. **Ring and pulse motion stay finite and smooth over long sessions or after a hidden tab.** Pinned in Task 4 with
   t = 1e7 s.
4. **Entering the royal room, leaving and entering again adds no second set of meshes or lights.** Pinned in Task 6.
5. **Furnishing zones and walkways don't overlap.** Zones A and B never overlap the Star Reader's walkway or the
   door's clear area, so plan C's decor rules start from valid data. Pinned in Task 5.

---

### Task 1: The Royal Caravan's pictures

**Files:**
- Create: `src/world/royalCaravanArt.js`
- Modify: `src/world/wagonArt.js`. Add records to `TEX` and `WAGON_TILE`, register their painters in `wagonArt()`,
  and route the `royal` look list to the new painters.
- Test: `tools/royalCaravan.test.mjs` (new; later tasks add to it)

**Interfaces:**
- **Produces:**
  - `ROYAL_PALETTE`: frozen `{ purple, midnight, gold, walnut, astral }`, each `[r, g, b]` from the hex values.
  - `royalCaravanPainters(look = null)` returns `{ [texKey]: () => picture }` for the new keys.
  - New `TEX` keys: `rcWall`, `rcLower`, `rcEnd`, `rcTrim`, `rcBrass`, `rcGlass`, `rcFloor`, `rcRoomWall`, `rcPillar`,
    `rcCaparison`, `rcBanner`, `rcWheel`, `rcLantern`, `rcCore`. They are numbered after `jewel` (29 upward).
  - Each picture is the archive's usual square (`GALLEON_TEX_SIZE`).
  - `wagonLookArt('royal', i, name)` now repaints `rcWall`, `rcEnd`, `rcCaparison` and `rcBanner`. The six
    `ROYAL_PAINTS` names stay valid, each tinting the purple panels. Look 0 is the owner's palette.

- [ ] **Step 1: Write the failing tests** in `tools/royalCaravan.test.mjs`:
  - `test('the palette is the owner's five colours')`: deep-equal against
    `[[0x29,0x1C,0x40],[0x18,0x26,0x3D],[0xC5,0xA0,0x5A],[0x49,0x30,0x25],[0xA3,0xD9,0xEF]]` in the key order above.
  - `test('every new record has a painter and a square picture')`:
    - `wagonArt()` holds every new `TEX` record exactly once;
    - each picture's width and height equal `GALLEON_TEX_SIZE`.
  - `test('the wall picture is mostly purple and midnight with gold trim')`:
    - over 50% of `rcWall` texels lie within 40 (RGB distance) of purple or midnight;
    - at least 3% lie within 40 of gold.
  - `test('the glass picture is astral and has no star dots')`:
    - the `rcGlass` mean colour is within 50 of astral;
    - no texel is brighter than 1.25× the mean luminance.
  - `test('the royal looks repaint the same records and differ from look 0')`: for i in 1..5,
    `wagonLookArt('royal', i, name)` returns records `lookRecord(rec, i)` for exactly `rcWall`, `rcEnd`, `rcCaparison`
    and `rcBanner`, and its `rcWall` picture differs from look 0's.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravan.test.mjs`. Expected: FAIL (module not
  found).
- [ ] **Step 3: Implement `src/world/royalCaravanArt.js`** with the helpers `galleonArt.js` exports (`picture`,
  `put`, `mix`, `shade`, `paintNoise`, `paintBand`, `planks`). Add the celestial motifs (small gold stars and moons)
  on `rcWall`, `rcEnd`, `rcBanner` and `rcCaparison`, never on `rcGlass`. Wire it into `wagonArt.js` as described
  under Interfaces.
- [ ] **Step 4: Run the tests and the old ones.** Run
  `node --test tools/royalCaravan.test.mjs tools/royalWagon.test.mjs`. Expected: the new tests PASS. If an old test
  pins the previous royal records' look list, update it to the new record keys in this task and name it in the
  report.
- [ ] **Step 5: Commit:** "Royal Caravan: its procedural pictures in the owner's palette".

### Task 2: The bake (geometry at the sheet's size)

**Files:**
- Rewrite: `tools/bakeRoyalWagon.mjs`. Keep its CLI, `OUT`, `bakeRoyalWagon()` and `royalMeasures(parts)`.
- Regenerate: `src/assets/wagons/royal.json`
- Test: `tools/royalCaravan.test.mjs`

**Interfaces:**
- **Consumes:** Task 1's `TEX` keys, which the loader's skin uses in Task 3. The bake itself records polygons and
  roles only.
- **Produces:**
  - Part roles: `body`, `lower`, `trim`, `dome`, `domeGlass`, `crown`, `driverBox`, `step`, `supportLeg`, `fender`,
    `axleRear`, `wheelRearRight`, `wheelRearLeft`, `banner`, `lantern`. There is no `wheelFront*` and no bogie role.
  - `royalMeasures(parts)` returns `{ twoWheel: true, axleY, floorY, innerX, sideX, overX, bedZ: [rearZ, frontZ],
    frontZ, rearZ, eavesY, domeY, crownY, dome: { y, rx, rz }, leg: [0, y, z], door: { x, z0, z1, stepY }, bench,
    seats }`. `seats` has 6 entries of `[x, y, z, yaw]`, all inside the cabin on the floor.
  - An exported `SCALE = 1` multiplies every length.

- [ ] **Step 1: Write the failing tests:**
  - `test('the bake is procedural and bakes the same again')`:
    - the committed `royal.json` deep-equals `JSON.parse(bakeJson(bakeRoyalWagon()))`;
    - its size is under 600 000 bytes;
    - it has under 15 000 triangles in total.
  - `test('the cabin is the sheet's size')`, with each expected value under Global Constraints:
    - from the `body` part's box: length 8.3, width 3.7, rear at -1.8;
    - over all parts but `step`, `driverBox`, `banner` and `lantern`: width 4.5 (±0.1);
    - `eavesY` 3.1, `domeY` 4.6, the `crown` top 5.0.
  - `test('two rear wheels 2 m across and nothing at the front')`:
    - exactly two `wheel*` roles, both `wheelRear*`, with radius 1.0 (±0.05) about z = 0;
    - no part below y = 0.3 ahead of z = 4.0 except `supportLeg`.
  - `test('the door and steps are on the right, 5 to 6 m from the rear')`:
    - `door.x > sideX`;
    - `door.z0 >= 3.2 - 0.15` and `door.z1 <= 4.2 + 0.15`;
    - the `step` part's box lies at x > sideX within `door.z0..z1`.
  - `test('the dome glass is its own part under the dome ribs')`: `domeGlass` exists, and its box lies inside the
    `dome` part's box grown by 0.05.
  - `test('six seats inside the cabin')`: every seat has |x| < innerX, `rearZ < z < frontZ` and `y === floorY`.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravan.test.mjs`. Expected: FAIL (old
  sizes, front wheels).
- [ ] **Step 3: Rewrite the bake.**
  - Use the existing `PartBench`, `box` and `prism`.
  - The walnut `lower` panels run from 0.5 to 1.3. The floor is 0.62, a cranked rear axle runs under it, and the
    wheels stand beside the cabin inside the `fender`s.
  - Three arched windows on each side and three on each end; the door is the right side's fourth opening.
  - The dome has brass ribs and three rings of panes, and its glass is the separate `domeGlass` part.
  - The driver's box is at z 6.7 to 8.2 with its seat about 1.7 high. The `supportLeg` is under the front of the
    cabin. The folding `step`s rise from the ground to the floor.
  - Banners and lanterns go at the corners.
  - Run `node tools/bakeRoyalWagon.mjs` to write `royal.json`, and keep the printed `MEASURED.royal` for Task 3.
- [ ] **Step 4: Run the tests.** Run `node --test tools/royalCaravan.test.mjs`. Expected: PASS.
- [ ] **Step 5: Commit:** "Royal Caravan: the procedural bake at the reference sheet's size".

### Task 3: The loader: two-wheeled kinds, the royal measures, and a four-horse layout

**Files:**
- Modify: `src/world/wagonModels.js`. Change `MEASURED.royal`, the `kind === 'cart'` and `kind !== 'cart'` checks that
  are about the front axle or rest pitch (lines about 224, 263, 276 and 313), `poleGeometry`, `teamSidesOf`,
  `doorFor`, `seatsFor` and `wagonFaceSkin` for royal roles.
- Modify: `src/travel/wagonKinds.js`. Set `royal.hitch` from the new measures (the rear pair's hitch), and set
  `royal.name` to `'Royal Caravan'`.
- Test: `tools/royalCaravan.test.mjs`, plus updates to the pinned royal tests in `tools/royalWagon.test.mjs`
  (sizes, door, wheels, steer).

**Interfaces:**
- **Consumes:** Task 2's `royalMeasures` output. Paste it into `MEASURED.royal`.
- **Produces:**
  - `isTwoWheel(kind)` returns `MEASURED[kind]?.twoWheel === true`. `MEASURED.cart` gains `twoWheel: true`.
  - `restPitchOf(kind)` returns degrees: `CART_REST_PITCH_DEG` for the cart, and for royal the angle from the wheel's
    ground contact to `leg`.
  - `teamLayoutOf(kind)` returns frozen `[{ x, back }]`, where `back` is metres behind the hitch:
    - royal: four entries, pair 1 at `back = 0`, pair 2 at `back = -5.0` (5 m ahead), x = ±`TEAM.side`;
    - other kinds: their `teamSidesOf` sides with `back = 0`.
  - `teamSidesOf('royal')` still returns the rear pair only (ruling R1).
  - `doorFor('royal')` returns `{ step: [door.x + 0.9, -LIFT, (door.z0 + door.z1) / 2], yaw: 90 }`.
  - `wagonGeometry('royal')` returns `glass` (the `domeGlass` geometry) apart from `statics`, and no bogie.

- [ ] **Step 1: Write the failing tests:**
  - `test('the other kinds' geometry is unchanged')`:
    - before touching the loader, record `wagonGeometry(k)` vertex and index counts for `cart`, `openWagon` and
      `caravan` as literals in the test;
    - assert they hold after the change.
  - `test('royal loads as a two-wheeled kind with its glass apart')`:
    - `isTwoWheel('royal')` and `isTwoWheel('cart')` are true, and `isTwoWheel('caravan')` is false;
    - `wagonGeometry('royal')` has 2 wheels, no bogie, and a non-empty `glass`.
  - `test('royal rests forward on its leg')`: `0 < restPitchOf('royal') < 12`, and the leg's foot lands at
    y = 0 ± 0.03 after `pitchedPoint` at that pitch.
  - `test('four horses in two pairs, the rig about 19 m')`:
    - `teamLayoutOf('royal')` has 4 entries with backs `[0, 0, -5, -5]`;
    - the leaders' front reaches z = 17.2 ± 0.8 (sheet 19 m);
    - `teamSidesOf('royal').length === 2`.
  - `test('the royal door is on the right')`: `doorFor('royal').yaw === 90`, and `step[0] > MEASURED.royal.sideX`.
  - `test('the name is Royal Caravan')`: `WAGON_KINDS.royal.name === 'Royal Caravan'`.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravan.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement the loader changes** listed under Interfaces.
  - For royal, `poleGeometry` starts the pole under the cabin's front (z = `frontZ`, y about 0.8) and runs it to the
    leaders' collars.
  - Update the pinned old tests in `royalWagon.test.mjs` to the new sizes, door and wheels. Drop the front-wheel steer
    test, since there are no front wheels. Name each changed test in the report.
- [ ] **Step 4: Run the tests.** Run `node --test tools/royalCaravan.test.mjs tools/royalWagon.test.mjs`. Expected:
  PASS.
- [ ] **Step 5: Commit:** "Royal Caravan: two-wheeled loading, the four-horse layout and the side door".

### Task 4: The Star Reader

**Files:**
- Rewrite: `src/world/starReaderModel.js`
- Test: `tools/royalCaravan.test.mjs`

**Interfaces:**
- **Produces:**
  - `starReaderParts()` returns `{ base, rings: [m0, m1, m2, m3], core }`. Each is a mesh in the wagons' archive
    records, built at the origin with its foot at y = 0. The rings are centred on the sphere's centre
    `STAR_READER_CENTRE`.
  - `STAR_READER_CENTRE = [0, 1.6, 0]`.
  - `RING_RADII = [0.8, 0.66, 0.52, 0.38]`.
  - `ringTurns(tSec)` returns 4 angles in radians: ring i turns about its own axis at `RING_SPEEDS[i]`. The speeds
    are distinct, each between 0.05 and 0.4 rad/s, with alternate signs.
  - `corePulse(tSec)` returns a number from 0.6 to 1, with a 4 s period.
  - `STAR_READER_BOX` covers the pedestal and the outer ring.
  - `starReaderModel()` stays as a static whole (rings at t = 0) for the existing room block, until Task 6 moves the
    rings to per-frame drawing.

- [ ] **Step 1: Write the failing tests:**
  - `test('the reader is 2.4 m tall, its pedestal 1.3 m across, its outer ring 1.6 m')`: from the parts' boxes.
  - `test('ring angles depend only on time and differ per ring')`:
    - `ringTurns(10)` deep-equals `ringTurns(10)`;
    - the four speeds are distinct;
    - `ringTurns(3)[i] - ringTurns(0)[i]` equals `3 * RING_SPEEDS[i]` (mod 2π, ±1e-9).
  - `test('motion stays finite after a very long session')`: every value of `ringTurns(1e7)` and `corePulse(1e7)` is
    finite, angles lie in [0, 2π), and the pulse lies in [0.6, 1].
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravan.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
  - The pedestal is walnut and brass, and the rings are `rcBrass`.
  - The core is `rcCore`, a faceted sphere about 0.18 m in radius.
  - Reduce each angle modulo 2π from `tSec` itself, so there is no accumulated state.
- [ ] **Step 4: Run the tests.** Run `node --test tools/royalCaravan.test.mjs tools/royalWagon.test.mjs`. Expected:
  PASS. Update the room test's reader box if it pinned the old size, and name it in the report.
- [ ] **Step 5: Commit:** "Royal Caravan: the armillary Star Reader with time-driven rings".

### Task 5: The royal room

**Files:**
- Create: `src/world/royalRoomModel.js`
- Modify: `src/world/caravanRoomModel.js` (`WAGON_ROOM_DIMS.royal` becomes `ROYAL_ROOM`, and `STAR_READER_AT` moves
  to the royal module and is re-exported from here if something imports it). Modify `src/travel/caravanRoom.js` (add
  `roomSceneNameOf(room)`).
- Test: `tools/royalCaravan.test.mjs`

**Interfaces:**
- **Consumes:** `MEASURED.royal` (Task 3), and `STAR_READER_BOX` and `RING_RADII` (Task 4).
- **Produces:**
  - `ROYAL_ROOM`: frozen `{ halfX, floorY, eavesY, domeY, rearZ, frontZ }`, 6 cm inside the cabin walls.
  - `ROYAL_SCENE_NAME`, a string distinct from `CARAVAN_SCENE_NAME`.
  - `ROYAL_ZONES`: frozen `{ A: { x0, x1, z0, z1 }, B: {...} }`, with A at the front and B at the rear.
  - `ROYAL_READER_AT = [0, floorY, centre z]`.
  - `ROYAL_WALKWAY = 0.8 + 0.9`, the clear radius around the reader.
  - `ROYAL_DOOR_CLEAR`: a rectangle inside the right wall at the door.
  - `royalRoomModel({ records })` returns the opaque room: floor, walls with window openings, pillars and eaves, with
    the dome left open.
  - `royalRoomGlass()` returns the translucent dome panes. `royalRoomRibs()` returns the opaque brass ribs.
  - `roomSceneNameOf(room)` returns `ROYAL_SCENE_NAME` for a royal room and `CARAVAN_SCENE_NAME` otherwise.

- [ ] **Step 1: Write the failing tests:**
  - `test('the room fits the cabin and the dome opens over the reader')`:
    - `ROYAL_ROOM` lies within `MEASURED.royal`'s cabin;
    - the dome opening's footprint contains `ROYAL_READER_AT` x and z.
  - `test('zones, walkway and door never overlap')`:
    - A and B don't intersect each other;
    - neither intersects the walkway circle or `ROYAL_DOOR_CLEAR`;
    - the walkway circle lies inside the room.
  - `test('the caravan's room is unchanged')`:
    - `WAGON_ROOM_DIMS.caravan === CARAVAN_ROOM`;
    - `roomSceneNameOf` of a caravan descriptor is `CARAVAN_SCENE_NAME`, and of a royal one `ROYAL_SCENE_NAME`.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravan.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement it** in the style of `caravanRoomModel.js` (`MeshBench`, `planarUv`, the archive records
  from Task 1).
  - Use `roomSceneNameOf` at `src/scenes/worldModes.js` `privateRoomSceneName`, the one-line change near line 2627,
    with no new lines.
  - Wire `caravanRoomEntry` so a royal descriptor builds `royalRoomModel` and the reader at `ROYAL_READER_AT`.
- [ ] **Step 4: Run the tests and the budget check.** Run
  `node --test tools/royalCaravan.test.mjs tools/royalWagon.test.mjs && node tools/worldBudgetCheck.mjs`. Expected:
  PASS.
- [ ] **Step 5: Commit:** "Royal Caravan: its own room, zones and scene name".

### Task 6: Drawing the room: the sky, glass, rings, core and light

**Files:**
- Modify: `src/systems/royalWagon/royalWagonHost.js`
- Modify: the interior frame that draws the caravan room. Find where interior mode draws the room's opaque meshes,
  and follow the indoor sky precedent at `src/scenes/worldModes.js:11354`. Add one term or one call, with no new
  lines, so `worldBudgetCheck` passes.
- Modify: player text in the yard, the Star Reader and the room. "Royal Wagon" becomes "Royal Caravan" through
  `t()`. Then run `node tools/l10nExtract.mjs`.
- Test: `tools/royalCaravan.test.mjs`

**Interfaces:**
- **Consumes:** `ringTurns`, `corePulse`, `starReaderParts` and `STAR_READER_CENTRE` (Task 4);
  `royalRoomGlass`, `royalRoomRibs` and `ROYAL_READER_AT` (Task 5).
- **Produces**, on the object `createRoyalWagonHost` returns:
  - `skyIndoors()`: true only while the player is in their own royal room.
  - `drawRoom({ renderer, nowMs })`: it does nothing outside the royal room. Inside it, it draws:
    - the ribs, opaque;
    - each ring with its own model matrix from `ringTurns(nowMs / 1000)`;
    - the core;
    - then the glass with `renderer.drawMesh(glass, I, null, { translucent: 0.25 })`.
  - `roomLights()`: at most 2 point lights, a warm lantern and the core's glow, whose strength is `corePulse(t)`.
  - Meshes are uploaded once per room entry and released on leaving.

- [ ] **Step 1: Write the failing tests** with a fake renderer that records `drawMesh` calls and uploads:
  - `test('the sky and room draw only in my own royal room')`: in the caravan room, a guest's room and outdoors,
    `skyIndoors()` is false and `drawRoom` makes no calls.
  - `test('a frame draws ribs, four turning rings, the core, then translucent glass last')`:
    - the calls are in that order, with 4 ring calls;
    - the last call has `translucent > 0`;
    - the ring matrices at `nowMs` 0 and 3000 differ.
  - `test('two lights at most, the core's following the pulse')`.
  - `test('entering twice keeps one set of meshes')`: enter, leave, enter, then count the live uploads. It equals one
    room's set.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravan.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement the host methods and the host-file hook.**
  - The sky call is the same `host.drawSky?.(...)` the dungeon frame makes. It runs after the room's opaque meshes
    and before the flats, when `host.royalWagon?.skyIndoors?.()` holds.
  - `drawRoom` runs after the sky.
  - Remove the static reader from the room block, since the reader is now drawn per frame.
- [ ] **Step 4: Run the tests and the checks.** Run
  `node --test tools/royalCaravan.test.mjs tools/royalWagon.test.mjs && node tools/worldBudgetCheck.mjs && node tools/l10nExtract.mjs`.
  Expected: PASS. The extract reports the new strings.
- [ ] **Step 5: Commit:** "Royal Caravan: the real sky through the dome and the turning Star Reader".

### Task 7: Screenshots, cards, and the owner's review

**Files:**
- Modify: `tools/royalWagonProbe.mjs` (exterior shots).
- Create: `tools/royalCaravanShots.mjs` (room shots in the real game).
- Modify: `tools/codex/cards/royal-wagon.md` and `tools/codex/cards/wagons-kinds-and-hitching-overview.md`, plus the
  `docs/GUIDE.md` row.

**Interfaces:**
- **Consumes:**
  - everything above;
  - `teamLayoutOf('royal')` for the four horses;
  - `restPitchOf('royal')` for the standing shot.

- [ ] **Step 1: Extend the probe.** Draw `wagonGeometry('royal')` with its glass translucent, the four horses at
  `teamLayoutOf`, the pole, and a vertical sky gradient behind (ruling R2). Save the shots under the scratchpad:
  - `ext-34-day.png`, `ext-side-day.png`, `ext-34-night.png`;
  - `ext-rest-leg.png`, pitched by `restPitchOf`;
  - `team-top.png`;
  - `reader-t0.png` and `reader-t3.png`, the Star Reader alone at `nowMs` 0 and 3000.
- [ ] **Step 2: Write the room shot script.**
  - It starts Vite with a transform plugin that turns `royalWagon: false` into `true` in memory, for
    `src/mods/contentOff.js` only.
  - It loads the game with `ARENA2_PATH` (run `sh tools/fetch-data.sh` first) in Playwright with Chromium.
  - It stages the player inside a royal room. The builder picks the staging (a parked caravan in a dev save, or the
    room entry called directly), and the script's top comment says how.
  - It saves `room-front-day.png`, `room-rear-day.png`, `room-dome-day.png`, `room-dome-night.png` and
    `room-reader-night.png`.
  - `git status` shows no change to `contentOff.js` after the run.
- [ ] **Step 3: Run both scripts and look at every picture.**
  - The dome shows the game's sky, with stars at night and clouds or a blue sky by day.
  - Nothing is black or missing.
  - The rings in `reader-t0` and `reader-t3` differ.
  - Fix and re-run until every shot passes these checks. Note any fix in the report.
- [ ] **Step 4: Update the cards and the guide row** (the bake tool, the measures, the room, the hooks and rulings
  R1 to R3). Each card stays 250 words or fewer. Run `npm run codex:check && npm run check`. Expected: both exit 0.
- [ ] **Step 5: Commit and push to `feat/royal-wagon`:** "Royal Caravan: the probe, room shots and cards".
- [ ] **Step 6: Send the owner the screenshots** with one line each, and ask for their verdict before plans B to D.
