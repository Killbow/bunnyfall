# Royal Caravan Phase C (Furnishing) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The owner furnishes the Royal Caravan's room with the existing decorator and five royal pieces, only in
zones A and B. Guests look. The room loses its last "Caravan" traits: its name, the paint menu, the door's overlap
and the missing lantern.

**Architecture:**
- **The rule:** a pure zone rule in `src/systems/royalWagon/royalFurnish.js`, reached through the decorator's existing
  `placeOk` dep via `host.royalWagon.placeOk`.
- **The pieces:** code-built models registered with `registerCustomModel`. Their canvas pictures are vendor textures
  on archive `99184`. They are listed after the scanned catalogue (as `HALL_BOARD_ENTRY` is) and offered only where
  `room.royal`.
- **The room's words:** they come from one helper in `caravanRoom.js`.
- **Storage:** unchanged. The save's scene cache under `ROYAL_SCENE_NAME`, unturned, and the relay's `caravan`
  document for guests.

**Tech Stack:** plain JS (ES modules, `// @ts-check`), `MeshBench` (`src/world/galleonMesh.js`), galleonArt picture
helpers, `node:test`, Playwright for the screenshots.

**Spec:** `docs/archive/superpowers/specs/2026-12-02-royal-caravan-phase-c-design.md`. Context: the phase A and B designs and
`2026-12-02-royal-caravan-notes.md`.

## Global Constraints

- **The switch:** `royalWagon` in `src/mods/contentOff.js` stays `false` in every commit. Check with
  `git diff --quiet src/mods/contentOff.js`.
- **Host files:**
  - `worldModes.js` and `world.js` must not grow (`node tools/worldBudgetCheck.mjs`).
  - `worldModes.js` changes only the existing lines named in Tasks 1 and 2. `world.js` is not touched.
- **Phase D's files stay out:** `horseCartPool.js`, `wagonModels.js`, `tools/bakeRoyalWagon.mjs`, `royal.json`,
  horses, stable, teams, road and relay. `wagonArt.js` and `royalCaravanArt.js` are read, never changed. The shared
  files are listed in the spec's "Shared with D".
- **Palette:** only `ROYAL_PALETTE` (`src/world/royalCaravanArt.js`), mixed and shaded. No image files.
- **Ids:**
  - models `991840` to `991844` (desk, bookcase, telescope, tapestry, chaise);
  - picture archive `99184`;
  - the lantern is drawn per frame, with no id.
- **Text:** all text goes through `t()`, then `node tools/l10nExtract.mjs`. The Caravan's `CARAVAN_TEXT` stays as it
  is.
- **The Caravan is unchanged:** its words, its paint, its templates and its catalogue.
- **Before each push:** `npm run check` passes.

## Review Focus

1. **The walkway, the door lane and the reader stay clear however the caravan is parked.** A footprint that touches
   them is refused at every turn, 0, 90, -135 and 180. Pinned in Task 1.
2. **A guest never furnishes the royal room.** There is no decorator, no template draft and no Decorators row in it.
   Pinned in Task 2.
3. **The Caravan doesn't change.** Its building name, its decorator words, its paint door, its templates, and the
   catalogue offered in it are the same as before. Pinned in Tasks 2 and 3.
4. **No existing catalogue name moves, and royal pieces appear nowhere but the royal room.** Pinned in Task 3.
5. **The host files don't grow.** `worldBudgetCheck` is run in every task.

---

### Task 1: The furnishing rule (zones, door lane, placeOk)

**Files:**
- Create: `src/systems/royalWagon/royalFurnish.js`
- Modify:
  - `src/world/royalRoomModel.js` (`ROYAL_DOOR_CLEAR`, a new `ROYAL_FURNISH`);
  - `src/systems/royalWagon/royalWagonHost.js` (a returned `placeOk`);
  - `src/scenes/worldModes.js`: only the existing `charterClear: (pt) => charterClear(pt),` line in
    `createDecorTool({...})`. It gains `placeOk: (piece, foot) => host.royalWagon?.placeOk?.(piece, foot) ?? null,`
    on that same line.
- Test: `tools/royalCaravan.test.mjs` (append). Update `'zones, walkway and door never overlap'` if its door asserts
  change, and name that in the report.

**Interfaces:**
- **Consumes:**
  - `ROYAL_ROOM`, `ROYAL_ZONES`, `ROYAL_READER_AT` and `ROYAL_WALKWAY` (`royalRoomModel.js`);
  - `roomToSaved` (`caravanRoom.js`);
  - `decorTool.js` `whyNotHere = (p) => deps.placeOk?.(p.piece, footprintOf(p)) ?? charterWhyNot(p)`:
    - `piece.pos` is relative to the room's origin, in scene axes;
    - `foot` holds `[dx, dz]` corner offsets in scene axes, or `[]`.
- **Produces:**
  - **`ROYAL_DOOR_CLEAR`** keeps its shape `{ x0, x1, z0, z1 }`. `x1 = ROYAL_ROOM.halfX`, `z0` and `z1` are the
    door's. `x0` is where the door's centre line, `z = (z0 + z1) / 2`, meets the walkway's edge, about 1.03 m.
    `ROYAL_ZONES` keep their values.
  - **`ROYAL_FURNISH`:** a frozen `{ A, B }` of rectangles in the room's frame, each zone grown out to the walls it
    touches:
    - A: `x ±halfX`, `z A.z0..frontZ`;
    - B: `x ±halfX`, `z rearZ..B.z1`.
  - **`royalPlaceWhyNot(at, foot)`:** pure, in the room's own unturned frame. `at` is `[x, y, z]` and `foot` is
    `[[dx, dz]]`. It returns null when every point (`at` plus each corner, or `at` alone when `foot` is empty) lies
    inside `ROYAL_FURNISH.A`, or every one inside `ROYAL_FURNISH.B`. Otherwise it returns
    `t('royal.furnish.clear', 'Furniture goes at the front or the rear of the Royal Caravan, clear of the Star Reader and the door.')`.
  - **The host's `placeOk(piece, foot)`:**
    - It returns null unless `myRoyalRoom()`.
    - Otherwise it maps `piece.pos` and each corner (as a vector) with `roomToSaved(p, room.turn)`, the frame
      `turnCaravanScene` saves in, and returns `royalPlaceWhyNot`.

- [ ] **Step 1: Write the failing tests:**
  - `test('the door lane runs from the wall to the walkway')`:
    - `ROYAL_DOOR_CLEAR.x1 === ROYAL_ROOM.halfX`;
    - the point `(x0, mid z)` is `ROYAL_WALKWAY` from the reader, ±0.01;
    - `x0 > 0.79` (narrower than phase A's);
    - `ROYAL_ENTER` is inside the lane;
    - both zones still miss the lane and the walkway.
  - `test('furniture stands only in zone A or zone B')` checks `royalPlaceWhyNot` with a 0.4 m square footprint:
    - **Null:** at the centre of A; at the centre of B; a 0.06 m-deep piece at `x = halfX - 0.04` in A (against the
      wall).
    - **A string:**
      - at the reader;
      - at `(0, y, ROYAL_READER_AT[2] + ROYAL_WALKWAY - 0.1)`;
      - at `ROYAL_ENTER`;
      - centred on `A.z0` (straddling A and the walkway);
      - at `z = ROYAL_ROOM.frontZ + 0.2` (outside the room);
      - a footprint with one corner in A and one in B.
  - `test('the rule follows the caravan however it is parked')`:
    - for each turn in [0, 90, -135, 180], build the host with a fake room `{ kind: 'royal', turn }` and `runs: () =>
      true`;
    - turn a room-frame position and footprint into scene axes with `savedToRoom`;
    - assert `placeOk` gives the same verdict as `royalPlaceWhyNot` on the unturned ones, for the A centre (null) and
      the reader (a string).
  - `test('placeOk judges only my own royal room')`: it is null in a caravan room, on a visit and with the switch off,
    and a string for a walkway piece in my royal room.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravan.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement it** as described under Interfaces, and make the one-line `worldModes.js` edit.
- [ ] **Step 4: Run the tests and checks.** Run
  `node --test tools/royalCaravan.test.mjs tools/royalWagon.test.mjs && node tools/l10nExtract.mjs && node tools/worldBudgetCheck.mjs`.
  Expected: PASS, with `worldModes.js` non-empty lines unchanged.
- [ ] **Step 5: Commit:** "Royal Caravan: furniture only in zones A and B, the door lane meets the walkway".

### Task 2: The room's own name and menus (words, no paint, no templates)

**Files:**
- Modify:
  - `src/travel/caravanRoom.js`: add `wagonRoomText(room)`.
  - `src/travel/caravanRoomHost.js`: the building name in `caravanRoomEntry`, and `CARAVAN_TEXT.unavailable` /
    `notHere` in `createCaravanAccess` by kind.
  - `src/homes/decoratorHome.js`: `openerHere` and `caravanRoomHere` say nothing in a royal room.
  - `src/scenes/worldModes.js`, existing lines only:
    - **Line 78:** the `caravanRoom.js` import list gains `wagonRoomText`.
    - **`createDecoratorHome({...})`'s `here:` line:** its object gains `royal: interiorCabin?.kind === 'royal'`.
    - **`caravanPaintDoor()`'s first line:** it returns null when `interiorCabin.kind === 'royal'`.
    - **`decorRoomHere()`'s caravan line:** it becomes
      `return { kind: 'caravan', where: wagonRoomText(interiorCabin).where, royal: interiorCabin.kind === 'royal' };`.
    - **`exitInteriorNow`'s refusal line:** it says `wagonRoomText(interiorCabin).notHere` for a wagon room.
- Test: `tools/royalCaravan.test.mjs`

**Interfaces:**
- **Consumes:** `roomSceneNameOf`, `turnCaravanScene`, `caravanRoomEntry`, `createCaravanAccess`, and
  `createDecoratorHome`'s `deps.here()`.
- **Produces:**
  - **`wagonRoomText(room)`:**
    - It returns `CARAVAN_TEXT` itself for any non-royal room.
    - For `kind === 'royal'` it returns a frozen object with the same keys, through `t('royal.room.*', ...)`:
      - `where`: 'Your Royal Caravan';
      - `unavailable`: 'Your Royal Caravan is unavailable here.';
      - `notHere`: 'Your Royal Caravan is not here.';
      - `outside`: 'You stand outside the Royal Caravan.';
      - `enter` and `exit` keep the Caravan's words.
  - **`caravanRoomEntry`'s `building.name`:** `t('royal.room.name', 'Royal Caravan')` for royal, and 'Caravan'
    otherwise.
  - **`createCaravanAccess`:** its refusals use `wagonRoomText({ kind: at.kind })` for the parked wagon's kind.
  - **`createDecoratorHome`:**
    - `openerHere()` returns null when `deps.here()?.royal`;
    - `caravanRoomHere()` returns `undefined` when `deps.here()?.royal`. On a guest's visit, `decorRoomHere` then
      returns null, as it does for any visit.

- [ ] **Step 1: Write the failing tests:**
  - `test('the royal room has its own words, the caravan keeps its own')`:
    - `wagonRoomText({ kind: 'caravan' }) === CARAVAN_TEXT`;
    - every royal value except `enter` and `exit` contains 'Royal Caravan';
    - the royal object has the same keys as `CARAVAN_TEXT`.
  - `test('the royal room is named Royal Caravan')`: `caravanRoomEntry(royalSaved, fromNative).building.name` is
    'Royal Caravan', and 'Caravan' for a caravan descriptor.
  - `test('a royal caravan unavailable says so in its own words')`: `createCaravanAccess` with `available: () =>
    false` and a royal `parked()` says `wagonRoomText({ kind: 'royal' }).unavailable`, and a caravan one says
    `CARAVAN_TEXT.unavailable`.
  - `test('the royal scene is its own and keeps pieces unturned')`:
    - `roomSceneNameOf({ kind: 'royal' })` differs from the caravan's;
    - `turnCaravanScene(turnCaravanScene({ decor: [piece] }, 90), -90)` gives back `pos` within 1e-9 and `rot[0]`
      within 1e-9.
  - `test('no decorators and no templates in the royal room')`:
    - in `createDecoratorHome`, with `here()` giving `{ caravan: true, royal: true }`, `openerHere()` is null;
    - with `{ caravan: true }` it is a function (the Caravan is unchanged);
    - after `caravanStood` with `may` true, `caravanRoomHere()` is `undefined` when `here()` says royal.
  - `test('the host lines carry the royal guards')` reads `src/scenes/worldModes.js` as text. It asserts that:
    - the `caravanPaintDoor` guard mentions `'royal'`;
    - `decorRoomHere`'s caravan line carries `royal:`;
    - the `placeOk` hook from Task 1 is present.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravan.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement it.** Each `worldModes.js` change edits an existing line in place.
- [ ] **Step 4: Run the tests and checks.** Run
  `node --test tools/royalCaravan.test.mjs tools/royalWagon.test.mjs && node tools/l10nExtract.mjs && node tools/worldBudgetCheck.mjs`.
  Expected: PASS, with no change in `worldModes.js` non-empty lines, imports or bindings.
- [ ] **Step 5: Commit:** "Royal Caravan: its own name, no paint and no templates in the royal room".

### Task 3: The royal pieces and the zone B lantern

**Files:**
- Create:
  - `src/world/royalDecorArt.js`: the pieces' pictures, archive `99184`.
  - `src/world/royalDecorModels.js`: the five models, the lantern, the catalogue entries and the registration.
- Modify:
  - `src/homes/decorCatalogue.js`: the `decorRoomEntries` filter;
  - `src/homes/decorScan.js`: append the royal entries;
  - `src/travel/caravanRoomHost.js`: register the pieces on a royal entry;
  - `src/systems/royalWagon/royalRoomDraw.js`: the lantern mesh.
- Test: `tools/royalCaravan.test.mjs`. Update `'a frame draws ribs, four turning rings, the core, then translucent
  glass last'` for the lantern, and name it in the report.

**Interfaces:**
- **Consumes:**
  - `ROYAL_PALETTE`;
  - `picture`, `put`, `mix`, `shade` and `paintNoise` (`galleonArt.js`);
  - `MeshBench`, `planarUv` and `prism` (`galleonMesh.js`);
  - `registerCustomModel` (with `climateFree: true`) and `customModelFor` (`customModels.js`);
  - `addVendorTextures` with `build` (`textureReplacement.js`, as `honorShopArt.js` uses it);
  - `decorKey` (`decorCatalogue.js`);
  - `standInRadius` (`decorScan.js`), which sizes custom models.
- **Produces:**
  - **`ROYAL_DECOR_ARCHIVE = 99184`.** `royalDecorPictures()` returns `[[record, picture]]` for the pieces' records,
    each picture square.
  - **`ROYAL_DECOR_PIECES`:** frozen, in order desk `991840`, bookcase `991841`, telescope `991842`, tapestry
    `991843`, chaise `991844`. Each entry is `{ id, model, nameKey, name }`.
  - **`royalDecorModel(id)`:** returns a mesh in the shape `customModelFor` serves (positions in metres, as
    `standInRadius` reads them). Every sub-mesh is on `ROYAL_DECOR_ARCHIVE`.
  - **`royalLanternModel()`:** a brass lantern with astral glass, on `ROYAL_DECOR_ARCHIVE`.
  - **`royalDecorEntries()`:** frozen catalogue entries, each
    `{ key: decorKey({ model }), model, flat: null, kind: 'furniture', name, count: 0, storage: false, light: null, from: 'room', outside: false, nude: false, royal: true }`.
    `name` comes through `t()` when the list is made.
  - **`registerRoyalDecor()`:** idempotent. It registers the five models and adds the vendor textures.
  - **`decorRoomEntries`** gains the filter `&& (!e.royal || !!room?.royal)`.
  - **`createDecorScan`** lists `[...decorCatalogue(...), HALL_BOARD_ENTRY, ...royalDecorEntries()]` and calls
    `registerRoyalDecor()` first.
  - **`caravanRoomEntry`** calls `registerRoyalDecor()` on a royal entry, so a guest's client can draw the owner's
    pieces before any scan.
  - **`createRoyalRoomDraw`** uploads `royalLanternModel()` with the ribs. It draws it at `LANTERN_AT` (moved to where
    the model's light sits, if the builder changes the height), opaque, before the glass. `roomLights()` keeps the
    lantern light at that same point.

- [ ] **Step 1: Write the failing tests:**
  - `test('five royal pieces, procedural and in the palette')`:
    - the ids are `991840..991844`, unique;
    - each `royalDecorModel(id)` has finite positions and at least 12 triangles, and every sub-mesh is on archive
      `99184` with a record `royalDecorPictures()` paints;
    - each picture is square;
    - at least 60% of all picture texels lie within 48 of a palette colour or a `mix` of two (check against the five
      colours and their pairwise midpoints).
  - `test('each piece fits a zone and the room')`. From each model's bounds:
    - the footprint's half-extents fit inside both `ROYAL_ZONES.A` and `B`;
    - the desk top is 0.75 to 0.85 m;
    - the bookcase is under `ROYAL_ROOM.eavesY - ROYAL_ROOM.floorY - 0.1`;
    - the telescope is at most 2.0 m;
    - the tapestry is at most 0.08 m deep;
    - the chaise is at most 1.0 m;
    - the lantern is under 0.6 m tall.
  - `test('royal pieces are offered only in the royal room')`. With `decorRoomEntries(list, room)`, where `list` is a
    small scanned list plus `royalDecorEntries()`:
    - all five are present for `{ kind: 'caravan', royal: true }`;
    - none for `{ kind: 'caravan' }`, `{ kind: 'home' }`, `{ kind: 'ship' }` or `{ kind: 'home', yard: true }`;
    - each key equals `decorKey({ model })`.
  - `test('the scan lists the royal pieces after the catalogue, sized, without renaming anything')`:
    - `createDecorScan` over a fake one-block set reaches `done`;
    - its entries' first N names equal `decorCatalogue` of the same blocks plus `HALL_BOARD_ENTRY`;
    - the last five are the royal ones;
    - `radiusOf` gives each royal piece a finite value between 0.2 and 2.
  - `test('registering the royal pieces twice is harmless')`: two `registerRoyalDecor()` calls leave
    `customModelFor(991840)` identical, and the vendor textures are added once.
  - `test('the lantern over zone B is drawn and lit at the same spot')`:
    - a frame's draw list holds a lantern mesh, opaque and before the glass;
    - its matrix's translation, plus the model's hang point, equals the lantern light's `x, y, z` from `roomLights()`
      (within 1e-6);
    - the light still lies over zone B.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravan.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement the art, the models, the registration, the catalogue filter, the scan and the lantern draw.**
- [ ] **Step 4: Run the tests and checks.** Run
  `node --test tools/royalCaravan.test.mjs tools/royalWagon.test.mjs && node tools/l10nExtract.mjs && node tools/worldBudgetCheck.mjs`.
  Expected: PASS.
- [ ] **Step 5: Commit:** "Royal Caravan: five royal pieces for its decorator and a lantern over zone B".

### Task 4: Screenshots, card and notes

**Files:**
- Modify: `tools/royalCaravanShots.mjs` (add `--phase=c`)
- Create: `tools/codex/cards/royal-caravan-furnishing.md`
- Modify:
  - the Royal Caravan row of `docs/GUIDE.md`;
  - the phase C lines of `docs/archive/superpowers/specs/2026-12-02-royal-caravan-notes.md`. Both are shared with D: merge,
    don't overwrite.

- [ ] **Step 1: Extend the shot script** with `--phase=c`. Its default output directory is
  `/tmp/claude-0/-home-user-bunnyfall/487d2c0d-fa1c-5160-8126-36d55ad16f3f/scratchpad/royal-shots-c/`.
  - **Staging:**
    - The pieces are stood in the room through the decor pool, the way a template preview stands them
      (`interiorDecor.set`, through the stage hook). Nothing is written to a save or to the relay.
    - The switch flips only in Vite's memory, as in phases A and B.
    - `ARENA2_PATH` is `/home/claude/dfdata/arena2`. Run `sh tools/fetch-data.sh` if it is missing.
  - **The pictures:**
    - `furnished-front-day.png`: zone A with the desk, the bookcase and the telescope;
    - `furnished-rear-day.png`: zone B with the chaise, the tapestry on the rear wall, and the new lantern;
    - `furnished-night.png`: the rear view at 23:30, with the lantern lit;
    - `catalogue-royal.png`: the decorator open in the royal room, filtered to "royal" or scrolled to the royal
      pieces;
    - `refused-walkway.png`: a desk ghost held in the walkway, red, with the refusal line;
    - `door-lane.png`: the view in from the door, the lane and the walkway clear.
- [ ] **Step 2: Run the script and look at every picture.** Check that:
  - each piece reads as what it is, in the palette;
  - nothing stands in the walkway or the door lane;
  - the lantern hangs where the light is;
  - no text says "Caravan" alone in the royal room, or `undefined`.

  Fix and re-run until all of that holds.
- [ ] **Step 3: Write the card.**
  - **Card:** 250 words or fewer, `parent: royal-wagon`. It covers:
    - its files and storage (the save's scene `ROYAL_SCENE_NAME`, unturned, and the relay `caravan` document);
    - its invariants: zones only, through `placeOk`; royal pieces only where `room.royal`; ids `991840` to `991844`
      and archive `99184`; no templates and no paint in the royal room.
  - **GUIDE row:** add the new files.
  - **Notes:** a short "After phase C" list: what was built, what the owner should judge on the shots, and what D
    still owes (sync and authority for furniture).
  - **Checks:** run `npm run codex -- diff main HEAD`, `npm run codex:check` and `npm run check`. Expected: all exit 0,
    and `git diff --quiet src/mods/contentOff.js` holds.
- [ ] **Step 4: Commit:** "Royal Caravan: phase C shots, furnishing card and notes".
