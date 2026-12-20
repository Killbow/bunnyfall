# Build menu, furniture names and build gizmo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every placeable piece gets a real name and a room-style group, the build menu leads with those groups, placing gets an aim-click-drag gizmo in fantasy colours, and a dozen new procedural pieces join the five royal ones in homes.

**Architecture:** A hand-written names table (`src/homes/decorNames.js`) feeds `decorCatalogue()`; the panel filters by its groups. The gizmo is a new module (`src/homes/decorGizmo.js`) that reuses the POI editor's gizmo maths and render pass, driving new absolute setters on the placer; `decorTool.js` only routes input to it. New pieces are code-built meshes in the style of `src/world/royalDecorModels.js`.

**Tech Stack:** Plain ES modules with `// @ts-check`, WebGL through `render/poiGizmoPass.js`, tests with `node:test` in `tools/*.test.mjs` (run `node --test tools/<file>.test.mjs`).

**Spec:** `docs/archive/superpowers/specs/2026-12-02-build-menu-gizmo-design.md`

## Global Constraints

- Names and groups are client-only display data; `kind` keeps every current meaning. No change to `src/net/decorLaw.js`, the relay or the account service, prices or saves.
- E / Interact while aiming places at once as today; left click drops and holds under the gizmo.
- Gamepad: no held state; a drop places at once.
- Royal pieces keep their names and `nameKey`s, stay free in the Royal Caravan, cost the normal size price elsewhere.
- Gizmo palette: gold `#f2c46b` floor arrows, violet `#b48cff` turn ring, teal `#5fe0c8` raise, rose-gold `#e8a68f` size; hovered handle brighter; under the no-bloom cap.
- Snap (the `/` grid toggle): move 0.25 m, turn 15°, size 10%. Shift while dragging: no snap.
- New subsystems in their own modules; `decorTool.js` (2,260 lines) must not grow by more than ~60 lines; pass `node tools/worldBudgetCheck.mjs`.
- User-facing words go through `t()` / `localizedStrings` with English defaults.
- Commits as `git -c user.name=Claude -c user.email=noreply@anthropic.com commit`, message ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Branch `feat/build-gizmo`; never merge to `main`.
- On this Windows PC `npm run build` (EMFILE) and `codex:check` (CRLF) fail for environment reasons; run lint, types, `worldBudgetCheck`, `routesCheck` and the tests here.

## Review Focus

1. A home saved before this change: its placed pieces show the new names in "In this room", and a player's own rename still wins.
2. Searching "fire" finds the classic fireplaces, the new stone hearth and fire lights; "hearth" finds the fireplaces too.
3. Holding a piece against a wall: dragging an arrow into the wall stops at the wall (as numpad nudge does), not through it.
4. Leaving the held state any way (Place, Escape, closing the panel, leaving the room, alt-tab) gives the mouse look back and leaves no cursor hold behind.
5. A phone: touch build still works with its bar buttons; dragging a handle with a finger moves the piece; nothing needs a mouse.

---

### Task 1: Picture sheets of every catalogue piece

**Files:**
- Create: `tools/decorSheets.mjs`
- Test: `tools/decorSheets.test.mjs`

**Interfaces:**
- Produces: `decorSheetLayout(count: number, cols: number, cell: number) -> { width, height, at(i) -> [x, y] }` (exported for the test); CLI `ARENA2_PATH=<dir> node tools/decorSheets.mjs --out <dir>` writing `sheet-<group-of-kind>-<n>.png` (8×6 cells of 128 px, key printed under each picture as a 5×7 pixel font) and `keys.json` (every key offered by `decorCatalogue` with its current kind and name).

- [ ] **Step 1:** Test `decorSheetLayout(50, 8, 128)`: width 1024, height `7 * (128 + 12)`, `at(9)` is `[128, 140]`.
- [ ] **Step 2:** Run `node --test tools/decorSheets.test.mjs`; expect FAIL (module missing).
- [ ] **Step 3:** Implement. Load ARCH3D, BLOCKS and TEXTURE files as `tools/poiAssetCatalogue.mjs` does; build the catalogue with `collectDecor` + `addDecorNature` + `decorCatalogue` (`src/homes/decorCatalogue.js`) plus `royalDecorEntries()`; draw models with `createPoiModelReader` + `modelThumbPieces` + `renderThumbShown` (`src/poi/poiModelThumbs.js`, `src/poi/poiThumb.js`), passing a `fetch` that reads from `ARENA2_PATH`; draw flats from `TextureFile.getRecord`-style RGBA; write PNGs with `encodePng`.
- [ ] **Step 4:** Test passes; run the CLI with `ARENA2_PATH=C:/Users/emanu/Documents/Codex/bunnyfall-data/ARENA2` into the session scratchpad; open two sheets to confirm pictures and keys are readable.
- [ ] **Step 5:** Commit (`tools/decorSheets.mjs`, test). Sheets are not committed.

### Task 2: The names table and groups

**Files:**
- Create: `src/homes/decorNames.js`
- Modify: `src/homes/decorCatalogue.js` (`decorCatalogue`, `filterDecor`)
- Test: `tools/decorNames.test.mjs`

**Interfaces:**
- Produces:
  - `DECOR_GROUPS`: frozen ordered object `{ seating, tables, beds, storage, shelves, hearths, lights, kitchen, wall, floor, altars, arms, treasure, clothing, plants, outdoor, dungeon, doors, stations, people, mods, misc }` → English label via `localizedStrings` ("Seating", "Tables", "Beds", "Storage", "Shelves and books", "Hearths and fires", "Lights", "Kitchen and food", "Wall hangings", "Rugs and floor", "Altars and shrines", "Arms and armor", "Treasure and trinkets", "Clothing", "Plants", "Outdoors", "Dungeon", "Doors", "Crafting stations", "Vendors", "Mod furnishings", "Odds and ends"). The builder may merge or add groups after seeing the sheets; keep ids short.
  - `DECOR_NAMES`: frozen `{ [key: string]: readonly [name: string, group: string, also?: string] }` — `also` is space-separated search synonyms.
  - `decorNaming(key: string, kind: string) -> { name: string|null, group: string, also: string }` — table row if present, else `name: null` and the group from `KIND_GROUP[kind]` (bed→beds, storage→storage, shelf→shelves, furniture→misc, door→doors, light→lights, clothing→clothing, boxes→misc, arms→arms, books→shelves, misc→misc, treasure→treasure, decor→misc, people→people, dungeon→dungeon, outdoor→outdoor, nature→plants, mods→mods).
  - Catalogue entries gain `group: string` and `also: string`; `filterDecor` gains `groups?: Iterable<string>|null` and its text search matches `name`, the group label and `also`.

- [ ] **Step 1: Tests** in `tools/decorNames.test.mjs`:
  - every `DECOR_NAMES` row's group is a key of `DECOR_GROUPS`; no name is empty or matches `/^(Furniture|Decoration|Model|Picture) \d+$/`.
  - `decorNaming('m41116', 'furniture').group === 'hearths'` and `/hearth/.test(decorNaming('m41116','furniture').also + decorNaming('m41116','furniture').name.toLowerCase())`.
  - `decorNaming('m1', 'bed')` → `{ name: null, group: 'beds' }`.
  - `decorCatalogue(new Map([['m41116', { model: 41116, flat: null, count: 1, from: 'room' }], ['m41117', { model: 41117, flat: null, count: 1, from: 'room' }]]))` gives both entries `group: 'hearths'`, distinct names.
  - an unknown key keeps today's numbered name ("Furniture", "Furniture 2") and group `misc`.
  - `filterDecor(entries, { text: 'hearth' })` returns the fireplaces; `filterDecor(entries, { groups: ['hearths'] })` returns only hearths.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement `decorNames.js` and the `decorCatalogue` / `filterDecor` changes: in `decorCatalogue`, the table name replaces `own ?? KIND_ONE[kind]` as `base` when present; numbering of duplicates is unchanged.
- [ ] **Step 4: Name every piece.** Go through the Task 1 sheets group by group and write a `DECOR_NAMES` row for every key in `keys.json` whose current name is numbered or generic (all room models and flats, dungeon furnishings, street pieces, the hall board, royal pieces; nature records may be named by tree/plant kind). Names say what the thing is, with a telling word when two look alike. Commit in batches of about 150 rows.
- [ ] **Step 5:** Test: add an assertion that every key in the committed fixture `tools/fixtures/decorKeys.json` (copy of `keys.json` minus mod keys) has a row. Run all tests; PASS.
- [ ] **Step 6:** Commit.

### Task 3: The build menu leads with groups

**Files:**
- Modify: `src/ui/decorPanel.js` (`drawChips`, `row`, `decorRowSub`, filter lines ~419-445, CSS)
- Modify: `src/homes/decorScan.js` (`decorScanDeps`, `createDecorScan` → `sizeOf`)
- Test: `tools/decorPanelGroups.test.mjs`

**Interfaces:**
- Consumes: `DECOR_GROUPS`, entry `group` / `also`, `filterDecor({ groups })` from Task 2.
- Produces: scan `sizeOf(entry) -> [w: number, d: number, h: number] | null` in metres (models: ARCH3D vertex extents × `GLOBAL_SCALE`, custom models from `customModelFor(id).positions`; flats: billboard `w`, `0`, `h`); the panel view gains `sizeOf`; `decorRowSub(entry, radius, size?)` returns e.g. `"Hearths and fires - 1.6 × 0.6 × 1.4 m - gives light"`.

- [ ] **Step 1: Tests:** `decorRowSub({ kind: 'furniture', group: 'hearths', storage: false, light: {} }, 0.9, [1.6, 0.6, 1.4])` equals `'Hearths and fires - 1.6 × 0.6 × 1.4 m - gives light'`; with `size` null it falls back to today's size word; a station entry adds `crafting station`.
- [ ] **Step 2:** Run; FAIL.
- [ ] **Step 3:** Implement: the Type chips become **group** chips (All first, then groups present in this room's offer, each with its count, icon from the existing `dficon` set by nearest kind) shown as the first filter line; Size moves into the folded "more" line beside Sort and Show only; `f.kinds` becomes `f.groups`, persisted the same way; looks mode (`lookOf().looks`) keeps filtering by kind. Rows and the pick line use the new `decorRowSub`.
- [ ] **Step 4:** Tests PASS; `npm run lint` clean.
- [ ] **Step 5:** Commit.

### Task 4: Absolute setters on the placer

**Files:**
- Modify: `src/homes/decorPlacer.js`
- Test: `tools/decorPlacer.test.mjs` (create if absent)

**Interfaces:**
- Produces on the object `createDecorPlacer` returns: `setNudge([x, z]) -> [x, z]` (each clamped to ±`DECOR_NUDGE_MAX`, rounded to mm), `setYaw(deg)` (through `wrapTurn`, 0.1° rounding), `setRaise(m)` (clamped to `DECOR_RAISE_MIN..MAX`), `setScale(k)` (ignored for figures, clamped to `DECOR_SCALE_MIN..MAX`). `state()` already reports them.

- [ ] **Step 1: Tests:** `setNudge([5, -0.1234])` → state nudge `[4, -0.123]`; `setYaw(200)` → yaw `-160`; `setRaise(9)` → `3`; `setScale(2)` on a figure entry leaves `1`; on a normal entry → `min(2, DECOR_SCALE_MAX)`.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS. **Step 5:** Commit.

### Task 5: The gizmo module

**Files:**
- Create: `src/homes/decorGizmo.js`
- Test: `tools/decorGizmo.test.mjs`

**Interfaces:**
- Consumes: Task 4 setters; `gizmoSize`, `beginGizmoDrag`, `dragResult`, `rayPlane` (`src/poi/poiGizmo.js`); `gizmoParts`, `pickGizmo`, `gizmoDraw`, `viewForward`, `GIZMO_ARM_PX`, `GIZMO_DIM` (`src/poi/poiGizmoLook.js`).
- Produces:
  - `DECOR_GIZMO_COLORS` (frozen): `x`, `z` gold `#f2c46b` / amber `#e0a94a`, `y` teal `#5fe0c8`, `view` violet-white, `all` rose-gold `#e8a68f`, `hover` `#fff2c2`, `ring` violet `#b48cff`, `rune` gold at 35% alpha — as `[r,g,b,a]` 0..1.
  - `createDecorGizmo({ placer, entry, centre: () => number[]|null, room: (dir: number[]) => number }) -> { pick(o, d, view) -> string|null, begin(handle, o, d, view) -> boolean, drag(o, d, { snap: boolean, fine: boolean }) -> { readout: string } | null, end(), lines(view) -> { lines, tris, L } | null }`, where `view = { eye, viewDir, fovY, h, proj, viewM }`.
  - Handles: `x`, `z` (floor arrows along the piece's yaw-turned axes), `y` (raise), `xz` (floor square), `ring` (turn about vertical, drawn and picked by this module: a 48-segment circle of radius `1.15 L` on the floor plane through the centre; picked when the ray's hit on that plane is within `POI_GIZMO_PICK_PX` screen px of the circle), `size` (a rune diamond at `centre + [0, 1.35 L, 0]`, dragged with mode `size` handle `all`; absent when `decorEntrySized(entry)` is false), `body` (no handle hit but the ray hits the piece's box: slide on the floor plane).
  - Move results map to `placer.setNudge(start + delta.xz)` and `placer.setRaise(start + delta.y)`; turn to `setYaw(start + deg)`; size to `setScale(start * f)`. Snap uses `{ move: 0.25, turn: 15, size: 0.1 }` unless `fine`. A slide's length toward `dir` is clipped to `room(dir)`.
  - Mounted entries (`entry.mount`): only `x` (along the wall), `y`, and `ring` turning the mount's own spin (`rot[2]`, via `setYaw`); no `z`, `xz`, `size` unless sized.
  - `lines(view)` also draws the rune footprint: a 32-segment `rune`-coloured circle on the floor under the centre, radius = the placer's measured radius × scale, with four short tick marks at its quarters.
  - `readout`: `"0.75 m"` for moves, `"45°"` for turns, `"×1.2"` for size.
- [ ] **Step 1: Tests** (`tools/decorGizmo.test.mjs`, with a stub placer recording calls and a fixed view looking down -z from `[0, 1.6, 3]` at a centre `[0, 0, 0]`):
  - dragging `x` by a ray moved 1 m right with snap → `setNudge([1, 0])`; with `fine` and 0.37 m → `[0.37, 0]`.
  - the piece turned 90° makes `x` slide along world z.
  - `ring` drag of 50° with snap → `setYaw(45)`; readout `"45°"`.
  - `size` handle absent for a figure entry (`pick` never returns `'size'`).
  - `room` returning 0.3 clips a 1 m slide to 0.3.
  - mount entry: `pick` never returns `z` or `xz`.
  - `DECOR_GIZMO_COLORS.ring` equals `[0xb4, 0x8c, 0xff, 255].map(v => v / 255)`.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS. **Step 5:** Commit.

### Task 6: Hold, drag and place in build mode

**Files:**
- Create: `src/homes/decorHold.js` (input routing for the held state)
- Modify: `src/homes/decorTool.js` (`onPress`, `arm`, `togglePreview`, `frame`, `endPlacing`, Move entry, bar hints), `src/scenes/worldModes.js` (decor deps: `view`, `cursor`), `src/scenes/frame/airFrame.js` (draw hook), `src/ui/decorPanel.js` (`createDecorBar` hint text)
- Test: `tools/decorHold.test.mjs`

**Interfaces:**
- Consumes: Task 5 `createDecorGizmo`; `holdCursor`, `requestLook` (`src/player/pointerLock.js`); `rayDirFromScreen` (`src/player/tapRay.js`), `canvasPoint` (`src/player/travelPick.js`); `PoiGizmoPass` (`src/render/poiGizmoPass.js`).
- Produces: `createDecorHold({ gizmo, lockAt: (point, normal, yaw) => void, cursor: { hold: () => () => void, look: () => void }, ray: (x, y) => { o, d } | null, view: () => view|null, place: () => void, back: () => void }) -> { active(), enter(), leave(), down(e), move(e), up(e), key(e) -> boolean, lines() }`; `decorTool` gains `drawGizmo(proj, viewM) -> boolean`; worldModes exposes it to the frame as `shared.decorGizmoLines`, and `airFrame.js` calls it next to `shared.poiEditor?.drawLines` with `renderer.markForeignPass()`.
- Behaviour (exact): while aiming, **Interact/E → `commit()`** (unchanged); **left mouse** (not touch, not pad) → set `p.lock` from the aim (as `togglePreview` does) and `hold.enter()`. In hold: cursor shown via `holdCursor()`; left-down on a handle begins a drag, on empty floor relocks the aim there (nudge reset), on the piece body slides it; mouse-move drags; right mouse held → `requestLook` while held, cursor back on release; `/` snap toggle; Shift = fine; E / Enter / bar Place → `commit()` then `leave()`; Escape / bar Back → `leave()` and back to aiming with the same piece and its yaw/raise/scale. Move from the panel enters hold at once. Every way out (`endPlacing`, panel open, room left, `blur`) calls `leave()`, releasing the cursor hold. Pads (`deps.stick` active / no mouse) never enter hold. Touch: a finger on a handle drags it; a finger elsewhere keeps today's look.
- [ ] **Step 1: Tests** (`tools/decorHold.test.mjs` with stubs): left-down while aiming calls `lockAt` and `cursor.hold`; E while aiming calls `place` and never `cursor.hold`; Escape in hold calls the release function returned by `cursor.hold` and `back`; right-down/up calls `cursor.look` then re-holds; `leave()` twice releases once.
- [ ] **Step 2:** FAIL. **Step 3:** implement `decorHold.js`, then the wiring. **Step 4:** PASS; `node tools/worldBudgetCheck.mjs` passes.
- [ ] **Step 5: Browser.** Start the dev server with ARENA2 (see `.claude/launch.json`, port 5178, `/play/?world&shot`), get a character into a home, open build mode: place a chair with E (one press); place a table with left click, drag gold arrows, violet ring, teal arrow, rune; snap on/off; push into a wall; Escape back to aim; Move a placed piece. Screenshot the gizmo.
- [ ] **Step 6:** Commit.

### Task 7: Royal pieces in homes

**Files:**
- Modify: `src/homes/decorCatalogue.js` (`decorRoomEntries`), `src/world/royalDecorModels.js` (`royalDecorEntries`), the price path that makes them free (`honorRewardForPiece`-style check in `decorTool.js` / `decorPlacer.js` `free` flag)
- Test: extend `tools/royalCaravan.test.mjs`

**Interfaces:**
- Produces: royal entries carry `royalFree: true` instead of the `royal` gate; `decorRoomEntries` offers them everywhere furniture is offered; the placer is created with `free: true` only when `entry.royalFree && room.royal`.
- [ ] **Step 1: Tests:** `decorRoomEntries(entries, { kind: 'home' })` includes the five royal keys; placer price for a royal entry in a home equals `decorPrice(radius)`; in a `{ royal: true }` room it is 0.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS. **Step 5:** Commit.

### Task 8: Twelve new procedural pieces

**Files:**
- Create: `src/world/homeDecorModels.js`, `src/world/homeDecorArt.js`
- Modify: `src/homes/decorScan.js` (register and list them), `src/homes/decorNames.js` (rows), `locales/en/Port_Strings.csv`
- Test: `tools/homeDecor.test.mjs`

**Interfaces:**
- Consumes: `MeshBench`, `planarUv`, `prism` (`src/world/galleonMesh.js`); the `block`/`cushion`/`turned`/`bead` helpers — move them from `royalDecorModels.js` into a shared `src/world/decorMeshKit.js` and import them in both.
- Produces: `HOME_DECOR_PIECES` (frozen `{ id, model, nameKey, name }`, models `991850`–`991861`, texture archive `99185`), `homeDecorEntries()`, `registerHomeDecor()`. Pieces: `hearth` Stone hearth (light, flicker colour `[1, 0.7, 0.35]`), `armchair` Padded armchair, `roundtable` Round table, `rug1`/`rug2` Woven rug (two patterns, 0.01 m tall), `wallshelf` Wall shelf with jars (mount-style back against the wall), `candelabra` Standing candelabra (light), `canopybed` Canopy bed (`kind: 'bed'`), `fern` Potted fern, `lectern` Reading lectern, `wardrobe` Painted wardrobe (`storage: true`), `banner` Hanging banner, `footstool` Footstool. Palette leans to the royal file's warm woods, gold, deep violet and teal so they sit with the gizmo's look.
- [ ] **Step 1: Tests:** every piece builds a mesh with positions, normals, uvs, indices and ≥1 submesh; its box sits on y=0 (except banner/shelf hung from origin), fits within 2.5 × 2.5 × 3 m; hearth and candelabra entries have `light`; canopy bed has `kind: 'bed'`; wardrobe `storage: true`; every key has a `DECOR_NAMES` row; every texture record has a square picture.
- [ ] **Step 2:** FAIL. **Step 3:** implement the kit move (royal tests must still pass), then the pieces. **Step 4:** PASS; render them with `tools/decorSheets.mjs` and look at the sheet; fix anything that reads wrong. **Step 5:** Commit.

### Task 9: Finish

**Files:**
- Modify: `CHANGELOG.md`, `tools/codex/cards/` (new card ≤ 250 words: names table + groups + gizmo hold)

- [ ] **Step 1:** Changelog line, newest day first: "Building: every piece has a real name and a group (Seating, Hearths and fires…), the menu shows each piece's size, a glowing gizmo lets you drag, turn and raise what you place (E still places at once), the royal pieces come to homes, and twelve new pieces join them."
- [ ] **Step 2:** Codex card; `npm run codex -- diff main HEAD`.
- [ ] **Step 3:** `npm run lint`, `npm run types`, `node tools/worldBudgetCheck.mjs`, `node tools/routesCheck.mjs`, every new and touched `node --test tools/…test.mjs`. Expected: all pass (build and `codex:check` noted as Windows-only failures).
- [ ] **Step 4:** Browser pass over the Review Focus list; screenshots of the menu and the gizmo.
- [ ] **Step 5:** Commit; push `feat/build-gizmo` and open a PR only when the owner says so.
