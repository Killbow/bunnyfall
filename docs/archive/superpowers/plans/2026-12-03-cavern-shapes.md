# Cavern Shapes (hall kinds, verticality, rough rock) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn Phase 1's bead-string caverns into Deep Rock Galactic-style caves: five hall kinds, cliffs and climbable shafts with rest ledges, rough rock, 120-200 m deep, with mine enemies that back off when a player climbs out of reach.

**Architecture:** The pure plan (`cavernLayout`) grows a per-chamber **kit** of open volumes and rock pieces: `rooms` (ellipsoid or vertical-walled), `ramps`, `shafts`, rock `slabs` (shelves, stairs, rest ledges), rock `lips`, rock `drips` (stalactites), plus `floors`, `climbs`, `spawn` and `lamp`. Hall kinds are recipes over that kit. The field (`cavernField`) turns the kit into rock, with warped noise calmed on climb faces and floors. The page stands lamps, walls, spawns, torches and rope reaches at the true heights the plan gives. A small mine-only leash makes walking foes that cannot reach the player flee for a while. No server reads any y, so only the relay version moves.

**Tech Stack:** plain ES modules with `// @ts-check` JSDoc; `node:test` in `tools/*.test.mjs` (run `node tools/<name>.test.mjs`); Vite module worker (`cavernWorker.js`); Playwright for the render tool and browser checks.

**Spec:** `docs/archive/superpowers/specs/2026-12-03-cavern-shapes-design.md` (and Phase 1's `docs/archive/superpowers/specs/2026-12-03-deep-caverns-design.md`, whose rules still hold).

## Global Constraints

- Every rule file keeps `// @ts-check`; new files start with it.
- `cavernLayout(mineId, reset)` stays pure, deterministic and deep-frozen; page, relay and account service draw rolls in the same order. Only cavern resets (`>= 1000`, even) change; dome mines are untouched.
- Servers read no y. Walls' and holes' **xz** must stay deterministic; within a chamber no wall may stand within `VEIN_HOLE_M` (2 m) in xz of a hole on another floor.
- A **zone** is a plan section. No shaft, sinkhole or climb crosses from one zone to another: every rock wall still gates its zone.
- The **walkable route** (tunnels and ramps, grade `<= CAVERN_MAX_GRADE` 0.5, no climb, no drop) joins the mouth to every zone's first area and to the den.
- **Jump-down drops `<= CAVERN_JUMP_M = 8` m.** Anything taller is climb-only and has **rest points at most `CAVERN_REST_M = 8` m apart** along every climb line.
- **Climb faces:** surface normal `|n.y| <= 0.64` (within 50 degrees of vertical), no overhang, sampled along every plan `climbs` line.
- **Lips:** top `0.45-0.7` m over the floor they guard (over the 0.4 m enemy step, under a hop).
- **No stalagmites or floor pillars** on walkable floors; drip tips stand `>= 3` m over the floor below them.
- Depth: the den's floor stands **120-200 m** under the mouth for at least 90% of sampled mines, and never above 100 m or below 230 m.
- Budget: `CAVERN_TRI_BUDGET = 300000` triangles per mine (kept: the owner said 300k are fine); `buildCavernNow` median under 1.5 s in this container over 20 seeds.
- Hall kinds: `'bubble' | 'chimney' | 'ravine' | 'terrace' | 'sinkhole'`; the den and grottos stay `'bubble'`.
- Host files stay small: one-line hooks in `worldModes.js` / `dungeonContext.js` only; `node tools/worldBudgetCheck.mjs` passes.
- Player-visible text goes through `t(...)`.
- Before the final push: `npm run check`, every `tools/mine*.test.mjs` and `tools/cavern*.test.mjs`, `node tools/mineRelayProbe.mjs`, and a browser run.

## Review Focus

1. **A hole, lamp, spawn or wall slot on a floor that is not there**: a ledge the noise or a shaft ate, a spawn over a ravine's crack or a sinkhole. Pinned in Task 5 (field) and Task 6 (page).
2. **A walker trapped below**: a floor reachable only by dropping (crack floor, lower tier, sinkhole bottom) with no walkable way back up. Pinned in Task 4 (`routeWalkable` covers every floor not marked `climb`).
3. **A wave spawned where the player cannot be reached, then the leash fleeing forever**: foes that flee, come back, and flee again must not lose the player when they become reachable. Pinned in Task 7.
4. **Old relay on the new page** (and the reverse): a page on world286 entering a mine served by world285 must be refused, not desynced. Pinned in Task 8.
5. **Leaving or dying mid-climb in a shaft**: ropes' "reach" and the leash must not fire from a stale floor after the context is torn down. Pinned in Task 6 (reach) and Task 7 (leash dispose).

---

### Task 1: The kit, and bubble and terrace halls

**Files:**
- Modify: `src/net/mine/cavernLayout.js`
- Create: `tools/lib/cavernPlanChecks.mjs`
- Test: `tools/cavernLayout.test.mjs` (extend), `tools/cavernKinds.test.mjs` (new)

**Interfaces:**
- Produces (on every chamber of a cavern layout, besides today's `id kind c rx rz h holes walls lobes pillars`):
  - `shape: 'bubble'|'chimney'|'ravine'|'terrace'|'sinkhole'`
  - `rooms: Array<{ c: number[], rx: number, rz: number, h: number, wallH: number }>`: open volumes, `c` the floor's middle; `wallH === 0` is today's ellipsoid, `wallH > 0` a vertical elliptic wall from the floor to `wallH` then an ellipsoid dome to `h`.
  - `ramps: number[][][]`: walkable floor polylines (radius `CAVERN_RAMP_R`).
  - `shafts: Array<{ a: number[], b: number[], r: number }>`: open vertical cylinders, `a` the bottom floor point, `b` the top.
  - `slabs: Array<{ c: number[], r: number, t: number }>`: rock discs, top at `c[1]`, thickness `t`.
  - `lips: Array<{ a: number[], b: number[] }>`: rock ridges on the floor along a drop edge.
  - `drips: Array<{ at: number[], len: number, r: number }>`: rock cones, base at `at`, tip `len` lower.
  - `floors: Array<{ at: number[], r: number, climb: boolean }>`: standable floors; `floors[0]` the main floor; `climb` true when only a climb reaches it.
  - `climbs: Array<{ a: number[], b: number[], n: number[] }>`: vertical climb lines, `a` bottom and `b` top on the face, `n` the horizontal direction into open air.
  - `spawn: number[]`, `spawnR: number`: a main-floor point and radius foes may spawn around.
  - `lamp: number[]`: the lamp hook on the main floor.
  - each hole gains `f: number` (its floor index); each wall's `at[1]` is its floor's y + `WALL_Y`.
- Produces from `tools/lib/cavernPlanChecks.mjs`: `routeWalkable(L): string[]`, `dropsFair(L): string[]`, `climbsRested(L): string[]`, `veinsKept(L): string[]`; each returns a list of problems (empty when fine).
- Exports `CAVERN_JUMP_M = 8`, `CAVERN_REST_M = 8`, `CAVERN_SHAPES`, `CAVERN_SHAPE_WEIGHTS` from `cavernLayout.js`.

- [ ] **Step 1: Write the failing tests.** `cavernKinds.test.mjs`: over 60 seeds, every chamber has the kit fields above with numbers finite; `floors[0].at[1] === c[1]`; grottos and the den are `'bubble'`; at least one `'terrace'` appears; for every terrace the tiers step down `4..CAVERN_JUMP_M` m, each tier joins the next by a ramp in `ramps`, and every tier edge over a lower tier carries `lips`; `routeWalkable`, `dropsFair` and `veinsKept` return `[]` for every seed. Extend `cavernLayout.test.mjs`: the den and grottos keep today's room as `rooms[0]` with `wallH === 0`.
- [ ] **Step 2: Run** `node tools/cavernKinds.test.mjs` → FAIL (no `shape`).
- [ ] **Step 3: Write `cavernPlanChecks.mjs`.** `routeWalkable` builds a graph: mouth, each area's `floors[f]` (non-`climb`), joined by tunnels (grade check on `pts`) and by ramps whose ends land within 2 m of two floors; it reports any non-`climb` floor and the den not reached from the mouth. `dropsFair` reports a lip whose drop (floor y minus the floor under the lip's far side) exceeds `CAVERN_JUMP_M` without a `climbs` line beside it. `climbsRested` reports a climb line with a gap over `CAVERN_REST_M` between consecutive rest heights (its foot, any slab top or floor within 2.5 m of the line, its top). `veinsKept` reports a wall within 2 m xz of a hole whose `f` is not 0.
- [ ] **Step 4: Implement the kit and two shapes.** Bubble: today's ellipsoid as `rooms[0]`, lobes as now (their rooms join `rooms`, their ramps join `ramps`), `floors` from the main floor and each ledge lobe. Terrace: 2-3 `wallH > 0` tier rooms overlapping by about a third, each 4-8 m under the last, walls on the top tier's rim. Kinds drawn by `CAVERN_SHAPE_WEIGHTS` (bubble 0.2, the other four 0.2 each; a draw the area cannot take, like a sinkhole on a zone's last area, falls back to bubble). Draw all rolls after Phase 1's existing ones for the same area, so the order stays fixed.
- [ ] **Step 5: Run** `node tools/cavernKinds.test.mjs && node tools/cavernLayout.test.mjs && node tools/cavernVeins.test.mjs && node tools/mineBrain.test.mjs` → PASS.
- [ ] **Step 6: Commit** `"Caverns: a hall kit, and terraced halls"`.

### Task 2: Chimney and ravine halls

**Files:**
- Modify: `src/net/mine/cavernLayout.js`
- Test: `tools/cavernKinds.test.mjs`

**Interfaces:**
- Consumes: Task 1's kit and checks.

- [ ] **Step 1: Write the failing tests.** Over 60 seeds, at least one `'chimney'` and one `'ravine'`. Chimney: one `rooms` entry with `wallH >= 25` and `wallH >= 2.5 * max(rx, rz)`; spiral `slabs` at most `CAVERN_REST_M` apart in height, each overlapping the next in angle so a climb line runs between them; a stair of slabs (rise `<= 0.35` m each) from the floor to the lowest shelf; at least one hole with `floors[h.f].climb === true` on a high shelf. Ravine: a crack room with `rx >= 3 * rz` (or the reverse); a walkway floor 4-`CAVERN_JUMP_M` m over the crack floor along one long wall, with `lips` along its edge; the crack floor not `climb` and joined to the walkway by a ramp at the far end. All four checks `[]`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** the two recipes. The chimney's tunnels meet its floor; the ravine's meet its walkway. Wall slots follow each kind's main floor outline.
- [ ] **Step 4: Run** `node tools/cavernKinds.test.mjs && node tools/cavernLayout.test.mjs` → PASS.
- [ ] **Step 5: Commit** `"Caverns: chimney and ravine halls"`.

### Task 3: Sinkholes, deeper zones

**Files:**
- Modify: `src/net/mine/cavernLayout.js`
- Test: `tools/cavernKinds.test.mjs`, `tools/cavernLayout.test.mjs`

**Interfaces:**
- Consumes: Task 1's kit and checks.
- Produces: a sinkhole hall's `shafts[0]` from its floor down to a lower floor of its own (`floors` entry, not `climb`, joined to the main floor by a helical ramp in `ramps`); tunnels onward leave from that lower floor. This is the plan's in-zone shaft (the spec's "shafts stay inside one zone"); the chimney is its other tall climb.

- [ ] **Step 1: Write the failing tests.** At least one `'sinkhole'` over 60 seeds. Its shaft is 15-40 m tall, its outer face is a `climbs` line flush with the lower room's vertical wall (`wallH` reaches the shaft's foot) and rested every `CAVERN_REST_M`; the shaft's top edge carries `lips`; the helical ramp keeps grade `<= 0.5`; the shaft and ramp stay inside the hall's zone. Depth: over 200 seeds, the den's floor (`-den chamber c[1]`) lies in 120-200 m for at least 90%, and every one in 100-230 m. The existing "features that do not meet keep rock between them" test still passes.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** A sinkhole needs a lower floor within its zone: carve it as the hall's own lower well room under one side of the hall, shaft on that side, helix around the shaft. Raise `CAVERN_DROP_M` (between zones) and the drop between areas of one zone until the depth test holds; tunnels stay at grade 0.5, so they grow longer.
- [ ] **Step 4: Run** `node tools/cavernKinds.test.mjs && node tools/cavernLayout.test.mjs && node tools/mineRocks.test.mjs && node tools/mineBrain.test.mjs` → PASS.
- [ ] **Step 5: Commit** `"Caverns: sinkholes, and deeper"`.

### Task 4: Richer ore up high, and the whole-plan invariants

**Files:**
- Modify: `src/net/mine/cavernLayout.js`
- Test: `tools/cavernKinds.test.mjs`

- [ ] **Step 1: Write the failing tests.** Over 200 seeds: all four checks `[]` for every mine (this is the route test of Review Focus 2: every non-`climb` floor walkable from the mouth); every hole with `floors[h.f].climb` has `rich === 3` and its ore from the top of the zone's band (`mineOresAt(i)`'s last entry, or the rich ore in a rich mine's last zone); no `climbs` line crosses a section boundary; `drips` tips stand `>= 3` m over every floor whose disc lies under them; no floor has a `rooms` or `slabs` entry rising from it inside `floors[k].r` except stairs and shelves (no stalagmites).
- [ ] **Step 2: Run** → FAIL on the ore rule (and any invariant the earlier tasks missed).
- [ ] **Step 3: Implement** the ore rule and drips (2-6 per hall ceiling, none over stairs, ramps or climb lines), and fix any invariant the run reports.
- [ ] **Step 4: Run** `node tools/cavernKinds.test.mjs && node tools/cavernLayout.test.mjs && node tools/cavernVeins.test.mjs` → PASS.
- [ ] **Step 5: Commit** `"Caverns: richer ore where you climb, stalactites"`.

### Task 5: The rock: new pieces and rough noise

**Files:**
- Modify: `src/world/mine/cavernField.js`
- Test: `tools/cavernField.test.mjs` (extend), `tools/cavernShapesField.test.mjs` (new)

**Interfaces:**
- Consumes: the kit (Task 1).
- Produces: `cavernField(layout)` unchanged in signature; `CAVERN_NOISE_M` stays the floor-calm amplitude; new `CAVERN_ROUGH_M = 2.2` (walls and ceilings) and `CAVERN_CALM_M = 3` (distance from a climb line within which noise falls to 0.4 of its amplitude).

- [ ] **Step 1: Write the failing tests** (`cavernShapesField.test.mjs`, 12 seeds covering every kind):
  - every `climbs` line: march from `a + n*1.5` toward `-n` at heights every 0.5 m to the surface, estimate the gradient there; `|normal.y| <= 0.64` and no point overhangs (open air directly above the face point within 0.3 m);
  - every hole, `lamp`, `spawn`, floor centre and slab top: `cavernFloorAt(field, x, y + 1.5, z)` within 0.15 m of the plan y;
  - every lip: rock from floor+0.05 to between floor+0.45 and floor+0.7, open above;
  - every drip: rock 0.2 m above its tip, open from 0.2 m under its tip down to 3 m under it;
  - every wall slot: rock within 1.5 m along `-n` from `at`;
  - every shaft: open along its axis from `a[1] + 0.5` to `b[1]`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** prims `well(room)` (vertical ellipse wall, dome), `shaft` (open vertical cylinder, a part of its own so it cuts through the floor above), rock `slab`, `lip` (capsule, r 0.3, centre at floor + 0.25) and `drip` (cone), all binned like today's; replace the noise with domain-warped value noise of amplitude `CAVERN_ROUGH_M` that falls to `CAVERN_NOISE_M` toward floors and to 0.4 within `CAVERN_CALM_M` of a climb line. Rock prims keep applying last (`max`).
- [ ] **Step 4: Run** `node tools/cavernShapesField.test.mjs && node tools/cavernField.test.mjs && node tools/cavernMesh.test.mjs` → PASS.
- [ ] **Step 5: Commit** `"Caverns: rough rock, shelves, lips, shafts and stalactites"`.

### Task 6: Cost, and the page at true heights

**Files:**
- Modify: `src/world/mine/cavernMesh.js` (budget constant), `src/world/mine/mineLocation.js` (torches), `src/systems/mine/mineHost.js` (lamp, wall markers), `src/systems/mine/mineFoes.js` (spawn), `src/systems/mine/mineRopes.js` (reach)
- Test: `tools/cavernBudget.test.mjs` (new), `tools/cavernStand.test.mjs`, `tools/mineLocation.test.mjs`, `tools/mineFoes.test.mjs`, `tools/mineRopes.test.mjs`

**Interfaces:**
- Consumes: kit fields `lamp`, `spawn`, `spawnR`, `floors`, wall `at[1]`.
- Produces: `mineRopes` reach = feet within `floors[k].r` in xz and 3 m in y of any floor of a hall; `standMineFoes` spawns around `ch.spawn` (ring `spawnR * MINE_FOE_RING`), falling back to `ch.c` for dome layouts.

- [ ] **Step 1: Write the failing tests.**
  - `cavernBudget.test.mjs`: 20 seeds; every mesh `<= 300000` triangles; median `buildCavernNow` under 1500 ms; print the navmesh bake time (`bakeSoup` over the collider, anchor at the start marker) for the first 6 seeds and assert under 15000 ms (the bake took 8.5-20 s on these mines before this plan).
  - `cavernStand.test.mjs`: the lamp post and its light stand at `ch.lamp`; wall markers at `w.at[1] - 1`.
  - `mineFoes.test.mjs`: a cavern chamber spawns around `ch.spawn` at `spawn[1]`; a dome chamber still around `ch.c`.
  - `mineRopes.test.mjs`: feet on a chimney's high shelf count as reaching that hall; feet 5 m over a floor do not; after `dispose()`, `frame()` sends nothing.
  - `mineLocation.test.mjs`: a hall gets one torch per started 12 m of its main floor's perimeter, at most 6, plus one per non-climb floor; every torch within 0.3 m of `cavernFloorAt`.
- [ ] **Step 2: Run** them → FAIL.
- [ ] **Step 3: Implement** each change at its file. If the budget fails, coarsen far-from-route rock first (bigger cells in chunks with no floor), then lower `CAVERN_ROUGH_M`; record the call as a ruling.
- [ ] **Step 4: Run** `node tools/cavernBudget.test.mjs && node tools/cavernStand.test.mjs && node tools/mineLocation.test.mjs && node tools/mineFoes.test.mjs && node tools/mineRopes.test.mjs && node tools/cavernVeins.test.mjs` → PASS.
- [ ] **Step 5: Commit** `"Caverns: within budget, and everything at its own height"`.

### Task 7: Foes that back off

**Files:**
- Create: `src/systems/mine/mineLeash.js`
- Modify: `src/systems/mine/mineHost.js` (track spawned foes, tick the leash in `frame`, dispose on teardown)
- Test: `tools/mineLeash.test.mjs`

**Interfaces:**
- Produces: `createMineLeash({ now = () => performance.now() } = {}) => { track(foe): void, frame(playerFeet: number[]|null, dt: number): void, dispose(): void }`; constants `MINE_LEASH_WAIT_S = 4`, `MINE_LEASH_FLEE_S = 7`, `MINE_LEASH_GAP_M = 2.5`. A foe is `{ dead: boolean, ai: { feet: number[], flies: boolean, flee(from: number[], seconds: number, pace?: number): void, fleeLeft: number } }`.
- Rule: a tracked, living, non-flying foe that is not fleeing, whose feet are `>= MINE_LEASH_GAP_M` under or over the player's, and that has not closed its xz distance to the player by 1 m over the last `MINE_LEASH_WAIT_S` seconds, is told `ai.flee(playerFeet, MINE_LEASH_FLEE_S, 0.8)`; its clock restarts when the flee ends.

- [ ] **Step 1: Write the failing tests:** a foe 6 m under the player, not moving, flees after 4 s and not before; a foe that keeps closing never flees; a flying foe never flees; a foe on the player's level never flees; after a flee ends and the player is now level with it, it chases (no second flee); dead or untracked foes are ignored; after `dispose()`, `frame()` touches no foe.
- [ ] **Step 2: Run** `node tools/mineLeash.test.mjs` → FAIL.
- [ ] **Step 3: Implement** `mineLeash.js`; in `mineHost`, keep the leash per stood mine, `track` each foe the wave's `spawnFoeNear` promise resolves (ignore `null`), call `frame(feet, dt)` from `mineHost.frame`, `dispose` in teardown.
- [ ] **Step 4: Run** `node tools/mineLeash.test.mjs && node tools/cavernStand.test.mjs && node tools/mineClient.test.mjs` → PASS.
- [ ] **Step 5: Commit** `"Caverns: foes back off from a player they cannot reach"`.

### Task 8: Relay, docs, render and browser check

**Files:**
- Modify: `src/net/wire.js` (`RELAY_VERSION` `'world286'`), `src/net/mine/mineWire.js` (`MINE_CAVERN_RELAY_MIN = 286`), `tools/engineRelay.test.mjs`, `tools/royalWagon.test.mjs` (pins), `CHANGELOG.md`, `tools/codex/cards/caverns-cavern-plan-and-shape.md`, `tools/codex/cards/caverns-mines-overview.md`
- Test: `tools/mineWire.test.mjs`, `tools/mineMouths.test.mjs`, `tools/mineRelayProbe.mjs`

- [ ] **Step 1: Write the failing test:** `mineWire.test.mjs`: `relaySupportsCaverns('world285')` is false and `relaySupportsCaverns('world286')` true; `mineMouths.test.mjs`: an online session with `cavernOk` false is refused a mouth (`mineRelayFits`).
- [ ] **Step 2: Run** → FAIL. **Step 3:** bump the version and pins. **Step 4:** run `node tools/mineMouths.test.mjs && node tools/mineWire.test.mjs && node tools/engineRelay.test.mjs && node tools/royalWagon.test.mjs` → PASS, then `node tools/mineRelayProbe.mjs` → `all passed`.
- [ ] **Step 5: Docs.** CHANGELOG lines (2026-12-03): new hall kinds, climbing and shafts with rest ledges, richer ore up high, foes backing off. Rewrite the plan-and-shape card for the kit (`<= 250` words) and run `npm run codex:check`.
- [ ] **Step 6: Look at it.** `node tools/cavernRender.mjs <scratch>` for 4 seeds that between them show all five kinds; send the shots to the owner. Browser run (the Phase 1 recipe: Playwright over Vite, world at `region=Dragontail%20Mountains&loc=Madla`, `window.__mine(px, py)`, `window.__pose`): per hall kind, a wave called on its chamber (`window.__mineHeard`) spawns on the main floor; a player posed on a climb-only shelf sees the walking foes flee within about 5 s.
- [ ] **Step 7:** `npm run check` → exit 0. **Step 8: Commit** `"Caverns: hall shapes on, written down"` and push.
