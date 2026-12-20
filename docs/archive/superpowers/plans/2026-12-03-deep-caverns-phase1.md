# Deep Caverns, Phase 1 (caverns and rock walls) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the dome-and-tube wild mines with large winding caverns carved from a rock volume, with rock walls broken by melee and rope shortcuts to reached caverns.

**Architecture:** A pure **plan** (`cavernLayout(mineId, reset)`) keeps today's `MineLayout` shape (sections = regions, chambers = areas, tunnels, rails, mouth) so the brain, veins, haul receipts and account service keep working, and adds cavern extras (`gen`, lobes, pillars, rocks, den, halls). Which generator a mine uses is carried by its `reset` number. The client builds the **shape** from the plan: a signed field sampled on a grid and meshed per chunk (surface nets) in a module worker, awaited during the dungeon transition. Rock walls and reached caverns live in the relay's mine state.

**Tech Stack:** plain ES modules with `// @ts-check` JSDoc, `node:test` tests in `tools/*.test.mjs` (run with `node tools/<name>.test.mjs`), Vite module workers, the relay's `MinePart` (`server/src/world/mine.js`).

**Spec:** `docs/archive/superpowers/specs/2026-12-03-deep-caverns-design.md` (Phase 1 section, Rollout, Constraints).

## Global Constraints

- Every rule file keeps `// @ts-check`; new files start with it.
- `mineLayout(mineId, reset)` stays a pure, deterministic, deep-frozen function of its two numbers; client, relay and account service draw rolls in the same order.
- Wire bounds stay inside `MINE_WIRE_MAX` (`s: 8`, `c: 6`, `w: 12`, `reset: 99999`); hole index `0..9`; `oreWork` keys match `/^[0-7]:[0-5]:[0-9]$/`.
- Generator by reset: `MINE_CAVERN_FROM = 1000`; a reset is a cavern iff `reset >= 1000 && reset % 2 === 0`. Resets only ever grow (haul receipt ids `mine:reset:count:taker` must never repeat).
- Switch: `deepCaverns` in `src/mods/contentOff.js`; the relay reads it only when it creates or turns over a mine.
- Target machines: mid- to low-range PCs. `CAVERN_TRI_BUDGET = 300000` triangles per mine; meshing runs in a worker.
- Host files stay small: new code goes in `src/net/mine/`, `src/world/mine/`, `src/systems/mine/`; `worldModes.js` and `dungeonContext.js` get one-line hooks only. `node tools/worldBudgetCheck.mjs` must pass.
- Player-visible text goes through `t(...)` like the existing `MINE_TEXT` / `MINE_CLIENT_TEXT` lines.
- Before the final push: `npm run check`, every `tools/mine*.test.mjs` and `tools/cavern*.test.mjs`, and a browser run.
- `tools/mineWire.test.mjs` already fails on `main` (it pins `world279`, the relay is `world284`); Task 6 fixes it.
- Run `npm ci` once if `node_modules/` is missing (lint, types and `worldBudgetCheck` need it).

## Review Focus

1. **A mine the client has never heard of.** The client guesses its reset (`mineHeardReset`); with the switch on the guess must be `1000` so a brand-new mine is entered without the "shifted" bounce. Test in Task 1.
2. **Old relay state on new code.** A stored dome mine state (no `rocks`, no `reached`) must keep working after deploy until it turns over, and `smash`/`reach` on it must be refused, not throw. Test in Task 6.
3. **Everything placed by the plan must stand in open air on solid floor**: the start marker, holes, lamps, torches, ropes, rock plugs, tunnel points. A hole in rock or a start marker in a wall strands the player. Tests in Tasks 3 and 4.
4. **The switch flipped back.** A cavern mine turning over with the switch off must get an odd (dome) reset larger than its current one, never a reused number. Test in Task 1.
5. **Leaving during the build.** The worker build is awaited during the transition; walking out or loading a save mid-build must abandon the context and drop the result. Test in Task 5.

---

### Task 1: Reset encoding and the `deepCaverns` switch

**Files:**
- Create: `src/net/mine/mineResets.js`
- Modify: `src/mods/contentOff.js` (add `deepCaverns: false` with a one-line comment in the house style), `src/net/mine/mineBrain.js:65` (`turnedOver`), `server/src/world/mine.js:25` (new mine), `src/systems/mine/mineMouths.js:45` (`mineHeardReset` default)
- Test: `tools/mineResets.test.mjs`

**Interfaces:**
- Produces: `MINE_CAVERN_FROM` (1000), `mineIsCavern(reset: number): boolean`, `mineFirstReset(caverns: boolean): number` (1000 or 0), `mineNextReset(reset: number, caverns: boolean): number`.

- [ ] **Step 1: Write the failing test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { MINE_CAVERN_FROM, mineIsCavern, mineFirstReset, mineNextReset } from '../src/net/mine/mineResets.js';
import { MINE_RESET_MAX } from '../src/net/mine/mineVeins.js';

test('which resets are caverns', () => {
  assert.equal(MINE_CAVERN_FROM, 1000);
  for (const r of [0, 1, 2, 999, 1001, 1003]) assert.equal(mineIsCavern(r), false, r);
  for (const r of [1000, 1002, 5000]) assert.equal(mineIsCavern(r), true, r);
});
test('a new mine starts on the switch', () => {
  assert.equal(mineFirstReset(true), 1000);
  assert.equal(mineFirstReset(false), 0);
});
test('turning over grows the reset and lands on the switch', () => {
  assert.equal(mineNextReset(3, false), 4);
  assert.equal(mineNextReset(3, true), 1000);
  assert.equal(mineNextReset(1000, true), 1002);
  assert.equal(mineNextReset(1000, false), 1001);
  assert.equal(mineNextReset(1001, false), 1003);
  assert.equal(mineNextReset(1001, true), 1002);
  for (let r = 0; r < 3000; r += 7) for (const on of [true, false]) {
    const n = mineNextReset(r, on);
    assert.ok(n > r && n <= MINE_RESET_MAX);
    if (n >= MINE_CAVERN_FROM) assert.equal(mineIsCavern(n), on);
  }
});
test('a mine never heard of is guessed at the switch\'s first reset', async () => {
  const { mineHeardReset } = await import('../src/systems/mine/mineMouths.js');
  const { contentOn } = await import('../src/mods/contentOff.js');
  assert.equal(mineHeardReset(1, 1), mineFirstReset(contentOn('deepCaverns')));
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node tools/mineResets.test.mjs`
Expected: FAIL, cannot find module `mineResets.js`.

- [ ] **Step 3: Implement `mineResets.js`** (it imports nothing, so the relay, client and account service can all read it). Below `MINE_CAVERN_FROM` the next reset is `reset + 1` when off; when on, `max(reset + 1, 1000)` then bumped to even; when off and at/above 1000, bumped to odd.

- [ ] **Step 4: Wire the three readers**
  - `mineBrain.js` `turnedOver`: `mineLayout(st.mine, mineNextReset(st.reset, contentOn('deepCaverns')))`.
  - `server/src/world/mine.js` `_mnOf`: a fresh mine is `createMineState(mineLayout(room.id, mineFirstReset(contentOn('deepCaverns'))), nowS)`.
  - `mineMouths.js` `mineHeardReset`: default `mineFirstReset(contentOn('deepCaverns'))` instead of `0`.
  - `src/scenes/world.js:5110` `window.__mine(px, py)` passes `reset: mineHeardReset(px, py)` instead of `0`.

- [ ] **Step 5: Run the tests**

Run: `node tools/mineResets.test.mjs && node tools/mineBrain.test.mjs && node tools/mineMouths.test.mjs && node tools/mineTwoPlayers.test.mjs`
Expected: PASS (switch is still `false`, so old behaviour holds).

- [ ] **Step 6: Commit** — `git commit -m "Caverns: the reset number carries the mine's generator; deepCaverns switch (off)"`

---

### Task 2: The cavern plan

**Files:**
- Create: `src/net/mine/mineDepthOres.js` (move `SHALLOW`/`MIDDLE`/`DEEP`, `MINE_ORES_BY_DEPTH`, `MINE_RICH_ORES`, `mineOresAt`, `mineIsRich` here; `mineLayout.js` re-exports them so existing imports keep working)
- Create: `src/net/mine/cavernLayout.js`
- Modify: `src/net/mine/mineLayout.js` (rename today's body `domeLayout`; `mineLayout` returns `mineIsCavern(reset) ? cavernLayout(mineId, reset) : domeLayout(mineId, reset)`)
- Test: `tools/cavernLayout.test.mjs`

**Interfaces:**
- Consumes: `mineIsCavern` (Task 1); `gateHash`; `mineSignatureOre`; `minedMaterial`.
- Produces: `cavernLayout(mineId, reset): Readonly<CavernLayout>` where `CavernLayout` is `MineLayout` plus:
  - `gen: 'cavern'`
  - each chamber: `kind: 'hall'|'grotto'|'den'`, `lobes: Array<{ c: number[], rx: number, rz: number, h: number }>`, `pillars: Array<{ a: number[], b: number[], r: number }>`
  - `rocks: Array<{ i: number, s: number, tunnel: number, at: number[], dir: number[], r: number, hp: number, side: boolean }>` (`at` on the tunnel floor, `dir` unit along the passage, `r` the passage radius)
  - `den: { s: number, c: number }` (the last region's last main area)
  - `halls: Array<{ s: number, c: number, at: number[] }>` (every `kind === 'hall'` area in plan order; `at` a landing spot on its floor, clear of holes, pillars and walls by ≥ 2 m)
  - `bounds: { min: number[], max: number[] }` (everything open, padded 4 m)
- Constants (exported, tested): `CAVERN_REGIONS = [4, 6]`, `CAVERN_AREAS = [2, 4]` main areas per region plus an optional grotto (total ≤ 5), `CAVERN_HALL_R = [14, 26]`, `CAVERN_HALL_H = [10, 22]`, `CAVERN_GROTTO_R = [6, 10]`, `CAVERN_DEN_R = [16, 20]`, `CAVERN_DEN_H = 14`, `CAVERN_LOBES = [1, 3]`, `CAVERN_PILLARS = [0, 3]`, `CAVERN_TUNNEL_R = [2.4, 3.4]`, `CAVERN_DROP_M = [8, 16]` per region, `CAVERN_MAX_GRADE = 0.5`, `CAVERN_HOLES = [2, 4]`, `CAVERN_ROCK_HP = [60, 90, 120, 160, 200, 240]` by region, `CAVERN_ROCKS_MAX = 16`.

Shape rules the implementer must honour (the tests check them):
- Regions run downhill overall, but tunnels wind in 3D: a tunnel may climb up to 4 m before dropping, and turns up to 110° from its heading. Each point-to-point step of every tunnel has `|dy| / horizontal ≤ CAVERN_MAX_GRADE`.
- The mouth is at `[0, 0, 0]`; the first tunnel leaves it like today's (`tunnels.find(t => t.from === 'mouth')`).
- Halls have 1–3 lobes: sub-spaces off the main one, some with floors 3–6 m higher (ledges) joined to the hall's floor by a slope within the grade limit.
- Holes lie on the hall's flat inner floor (within 0.55 of its radii), ≥ 2 m from pillars, rails and walls. Wall slots (`walls`, 6–12) sit on the `(rx, rz)` ellipse at `c.y + 1`, facing inward.
- One blocking rock (`side: false`) sits on the main tunnel into every region after the first. Each grotto's tunnel gets a side rock (`side: true`). Rocks sit ≥ 4 m from both tunnel ends.
- The den has `holes: []` and no rock inside it.
- Non-adjacent features keep ≥ 3 m of rock between them, so carving never merges passages by accident.

- [ ] **Step 1: Write the failing tests** in `tools/cavernLayout.test.mjs` over `IDS = 80` mine ids × resets `[1000, 1002, 1004]`:
  - `same inputs give the same deep-frozen layout; another reset gives another layout`
  - `mineLayout dispatches: an odd or sub-1000 reset is the dome layout, an even reset from 1000 the cavern` (`mineLayout(id, 3).gen === undefined`, `mineLayout(id, 1000).gen === 'cavern'`, deepEqual to `cavernLayout(id, 1000)`)
  - `bounds fit the wire`: `sections.length` in `CAVERN_REGIONS`, every region `chambers.length ≤ 5`, every `walls.length` in `[6, 12]`, every `holes.length ≤ 4`, `rocks.length ≤ CAVERN_ROCKS_MAX`
  - `every tunnel step is walkable`: grade ≤ 0.5 for every consecutive pair of `pts`
  - `the caves are bigger`: mean over the sample of (total tunnel length + sum over areas of `rx + rz`) is ≥ 2× the same measure for `mineLayout(id, 0)`
  - `the den is the last region's last main area, holeless`; `halls` lists every hall in order; `rocks` rule above (one blocking rock per region after the first)
  - `holes and landings stand clear` (≥ 2 m from pillars' axes minus radius, from walls, from each other)
  - `ores follow depth, rich mines and signature regions` (copy the expectations of the matching `tools/mineLayout.test.mjs` cases onto cavern layouts)
  - `mineVeins works unchanged on a cavern` (`mineVeins(L).length ≤ MINE_VEINS_MAX`, slots `0..n-1`, every `tier ≥ 1`)
  - `clearance`: for every pair of tunnels sharing no endpoint, the minimum distance between their polylines ≥ `r1 + r2 + 3`
- [ ] **Step 2: Run them to see them fail** — `node tools/cavernLayout.test.mjs`: FAIL, module missing.
- [ ] **Step 3: Move the ore tables to `mineDepthOres.js`**, re-export from `mineLayout.js`; run `node tools/mineLayout.test.mjs && node tools/mineVeins.test.mjs` → PASS (no behaviour change).
- [ ] **Step 4: Implement `cavernLayout`.** Grow the graph like `domeLayout` grows it (a heading that turns, areas placed by a fit test against everything placed so far, tunnels as Catmull-Rom floors through wobbling control points), but in 3D: control points get a vertical wobble, and placement rejects any candidate breaking grade or clearance. Rolls start at `FIRST_ROLL = 16` and are drawn in one fixed order.
- [ ] **Step 5: Run the tests** — `node tools/cavernLayout.test.mjs && node tools/mineLayout.test.mjs && node tools/mineVeins.test.mjs && node tools/mineBrain.test.mjs`: PASS.
- [ ] **Step 6: Commit** — `"Caverns: the cavern plan (regions, halls, lobes, pillars, winding tunnels, rocks, the den)"`

---

### Task 3: The cavern field

**Files:**
- Create: `src/world/mine/cavernField.js`
- Test: `tools/cavernField.test.mjs`

**Interfaces:**
- Consumes: `CavernLayout` (Task 2).
- Produces: `cavernField(layout): { bounds: { min: number[], max: number[] }, sample(x: number, y: number, z: number): number }`. Negative is open air, positive is rock, units are metres (an approximate distance, smooth enough for normals by central differences). Constants: `CAVERN_NOISE_M = 1.2`, `CAVERN_FLOOR_FLAT = 0.7`.

Field rules:
- An area (and each lobe) is the open intersection of an ellipsoid and the half-space above its floor `c.y`. Its outline at `c.y + 1`, before noise, lies within 0.6 m of the `(rx, rz)` ellipse; its peak height is `h`.
- Seeded 3D value noise (`gateHash(mineId, reset, …)`) of amplitude `CAVERN_NOISE_M` displaces walls and ceilings. It fades to zero on the floor within `CAVERN_FLOOR_FLAT` of the radii, so floors under holes, rails and landings are flat.
- Pillars are rock capsules subtracted from the open space.
- A tunnel is a capsule swept along `pts` (lifted `0.5 r`), clipped below by the floor interpolated along `pts`, so tunnel floors are flat across and follow `pts` in height.
- The union is a smooth minimum (blend radius 1.5 m), so joints read as one cave.
- Speed: primitives are binned into a uniform 8 m grid by their bounding boxes; `sample` reads only its bin.

- [ ] **Step 1: Write the failing tests** over 20 cavern layouts:
  - `open where the plan stands things`: `sample < -0.3` at every `hole.at + [0, 1, 0]`, every `halls[i].at + [0, 1, 0]`, every tunnel point `+ [0, 1, 0]`, every `rock.at + [0, 1, 0]`, and the start marker's spot (the mouth tunnel's second point `+ [0, 0.3 + 0.9, 0]`)
  - `solid under them`: `sample > 0` at every `hole.at - [0, 0.5, 0]` and tunnel point `- [0, 0.5, 0]`
  - `rock outside`: `sample > 0` at `bounds.max + [5, 5, 5]` and 20 random points ≥ 8 m outside every primitive's box
  - `a wall slot faces rock`: from `wall.at`, stepping along `-wall.n` crosses from `< 0` to `> 0` within 4 m
  - `deterministic`: two fields from the same layout give identical samples at 1000 points
  - `fast enough`: 1,000,000 samples on one layout take < 1500 ms in node
- [ ] **Step 2: Run to see it fail** — `node tools/cavernField.test.mjs`.
- [ ] **Step 3: Implement `cavernField`.**
- [ ] **Step 4: Run the tests** — PASS.
- [ ] **Step 5: Commit** — `"Caverns: the cavern's rock field"`

---

### Task 4: The cavern mesh

**Files:**
- Create: `src/world/mine/cavernMesh.js`
- Create: `tools/cavernRay.mjs` (test helper: `rayHit(positions: Float32Array, origin, dir, max): number` returning the nearest hit distance or `Infinity`; brute force)
- Test: `tools/cavernMesh.test.mjs`

**Interfaces:**
- Consumes: `cavernField` (Task 3).
- Produces: `meshCavern(field, { cell = CAVERN_CELL_M, chunk = CAVERN_CHUNK_M } = {}): Array<{ key: string, model: { positions: Float32Array, normals: Float32Array, uvs: Float32Array, indices: Uint32Array, subMeshes: Array<{ textureRecord: 0|1|2, startIndex: number, primitiveCount: number }> } }>` with `textureRecord` 0 wall, 1 floor, 2 ceiling, as `mineModel.js`'s `WALL`/`FLOOR`/`CEILING`. Constants: `CAVERN_CELL_M = 1`, `CAVERN_CHUNK_M = 32`, `CAVERN_TRI_BUDGET = 300000`.

Mesh rules:
- Naive surface nets on one global grid; each chunk owns cells `[start, start + chunk)` and reads one extra sample layer, so chunk edges share vertices exactly (no cracks).
- Normals from the field's gradient (central differences), pointing into open air.
- Record by normal: `n.y > 0.6` floor, `n.y < -0.5` ceiling, else wall. UVs triplanar on the dominant normal axis, scaled `0.5` per metre like `mineModel.js` `UV`.
- Empty chunks are dropped.

- [ ] **Step 1: Write the failing tests** over 12 cavern layouts:
  - `on the surface`: every vertex `v` has `|field.sample(v)| ≤ 0.6`
  - `seamless`: for neighbouring chunks, every vertex on the shared face plane in one chunk exists (to 1e-5) in the other
  - `standing room`: from every tunnel point and every hole, `rayHit(all, p + [0, 1, 0], [0, -1, 0], 3)` is within `1 ± 0.35`, and the hit upward from `p + [0, 0.1, 0]` is ≥ 2.0 m
  - `the start marker lands`: same downward test at the mouth tunnel's second point
  - `budget`: total triangles ≤ `CAVERN_TRI_BUDGET` for every sampled layout; log the max
  - `records`: all three records appear; floor triangles under every hole
  - `time`: meshing one layout in node takes < 4000 ms (log the max; a mid-range PC runs about as fast as CI)
- [ ] **Step 2: Run to see it fail.**
- [ ] **Step 3: Implement `meshCavern`.**
- [ ] **Step 4: Run the tests** — PASS. If the budget fails, raise `CAVERN_CELL_M` to 1.25 before shrinking the cave sizes, and record the change in the spec's "calls" list.
- [ ] **Step 5: Commit** — `"Caverns: surface-nets mesh per chunk"`

---

### Task 5: Building the cavern in a worker, and standing it

**Files:**
- Create: `src/world/mine/cavernWorker.js` (module worker: `{ mineId, reset }` in; chunk models and one collider `Float32Array` out, all buffers transferred)
- Create: `src/world/mine/cavernBuild.js`
- Modify: `src/systems/mine/mineHost.js` (`stand` returns a `Promise` for a cavern; per-chunk meshes; teardown destroys them), `src/scenes/worldModes.js:10242` (await it), `src/world/mine/mineLocation.js` (torches for caverns), `src/world/mine/mineModel.js` `mineChamberTop` (cavern: `ch.c[1] + ch.h`)
- Test: `tools/cavernBuild.test.mjs`, and extend `tools/mineLocation.test.mjs`

**Interfaces:**
- Consumes: `cavernLayout`, `cavernField`, `meshCavern`.
- Produces: `buildCavern(layout, { worker = typeof Worker !== 'undefined', makeWorker } = {}): Promise<{ chunks: Array<{ key: string, model: any }>, collider: Float32Array }>`; in-thread when `worker` is false. `mineHost.stand(ctx, loc): void | Promise<void>`.

- [ ] **Step 1: Write the failing tests**
  - `cavernBuild.test.mjs`: `buildCavern(layout, { worker: false })` resolves; `collider.length` equals the sum of the chunks' triangle positions (non-indexed, as `mineHost` feeds `collider.addMesh`); a fake `makeWorker` that answers asynchronously gives deep-equal output; a worker that errors rejects with the error.
  - `mineLocation.test.mjs`: for a cavern reset, the start marker equals the mouth tunnel's second point lifted `MINE_START_UP_M`; every hall gets 1 torch plus 1 per lobe; every tunnel longer than 25 m gets a torch every 25 m on its floor (and none inside a rock's 3 m).
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement `cavernWorker.js` and `buildCavern`.** Keep the literal `new Worker(new URL('./cavernWorker.js', import.meta.url), { type: 'module' })` spelling (Vite, see `src/ai/navClient.js:45`).
- [ ] **Step 4: Stand it.** In `mineHost.stand`, when `layout.gen === 'cavern'`: upload the surface pictures as today, `await buildCavern(layout)`, then (only if `standCtx`'s build is still this one) `createMesh` each chunk model with the texture records mapped as `buildMineModel` maps them, push one dynamic draw per chunk, `addMesh(MINE_BUCKET, collider, idx, identity())`, and run the rest of today's `stand` body. Dome layouts keep today's synchronous path. In `worldModes.js`, the line becomes: `if (hit.mine) { const p = mineHost.stand(ctx, hit.dfLocation); if (p?.then) { await p.catch((e) => console.warn('[mine] the cavern would not build', e?.message ?? e)); if (!live()) { abandonContext(ctx); dungeonCtx = null; return false; } } }` (one line, the house comment tag `// BUNNYFALL (2026-12-03, deep caverns)`).
- [ ] **Step 5: Snap cave veins to the rock.** For a cavern, the vein draws in `src/professions/mineHost.js` (`L = mineLayout(mine, reset)` at `:228`) use `ctx.collider.raycast(vein.at, -n, 4)` to move each glint onto the surface; a miss leaves it at `vein.at`. The relay and the account service keep using `vein.at`.
- [ ] **Step 6: Run** `node tools/cavernBuild.test.mjs && node tools/mineLocation.test.mjs && node tools/mineClient.test.mjs && node tools/mineTwoPlayers.test.mjs` → PASS.
- [ ] **Step 7: Leaving during the build** (Review Focus 5): add a case to `tools/mineClient.test.mjs` or a new `tools/cavernStand.test.mjs` with a fake ctx and a build that resolves after the ctx's teardown ran: no mesh is created and nothing is pushed to the torn-down ctx.
- [ ] **Step 8: Commit** — `"Caverns: built in a worker and stood in the mine"`

---

### Task 6: Rock walls and reached caverns in the brain, the wire and the relay

**Files:**
- Create: `src/net/mine/mineRocks.js`
- Modify: `src/net/mine/mineBrain.js` (state and ops), `src/net/mine/mineWire.js` (new words, `st` fields, `MINE_CAVERN_RELAY_MIN`), `src/net/wire.js:761` (`RELAY_VERSION = 'world285'`), `server/src/world/mine.js` (route `smash` and `reach`, a per-socket smash interval)
- Test: `tools/mineRocks.test.mjs`; fix `tools/mineWire.test.mjs`

**Interfaces:**
- Produces:
  - `ROCK_DAMAGE` (frozen, by weapon material index `0..9`): `[6, 7, 8, 9, 10, 11, 12, 13, 14, 15]`; `rockDamage(material: number): number` (clamps)
  - `ROCK_STAB_COST = 0.3` per hit (half a strike), `ROCK_NOISE = 1` alarm per hit, `ROCK_SWING_MS = 350` per socket
  - state fields: `rocks: number[]` (hp, from `layout.rocks[i].hp`; `[]` for a dome), `reached: number[]` (indices into `layout.halls`, sorted, unique)
  - ops: `{ op: 'smash', r, m, by }` → wears `rocks[r]` by `rockDamage(m)`, wears region `layout.rocks[r].s` stability by `ROCK_STAB_COST` (weak-wall multiplier as for strikes), adds `ROCK_NOISE` alarm; at 0 emits `rock:<r>`; errors `no-rock` (bad index or a dome), `broken` (hp 0), `sealed`. `{ op: 'reach', h }` → adds `h` to `reached` and emits `hall:<h>`; errors `no-hall`; an index already there is a no-op with no event.
  - wire in: `{ t: 'mn', k: 'smash', r: 0..31, m: 0..9 }`, `{ t: 'mn', k: 'reach', h: 0..29 }` (neither needs `s`/`c`; check them before the `s`/`c` guard)
  - wire out: `st.rocks` optional, ≤ 32 numbers in `0..1000`; `st.reached` optional, ≤ 30 ints, each `< 30`
  - `MINE_CAVERN_RELAY_MIN = 285`, `relaySupportsCaverns(v)`

- [ ] **Step 1: Write the failing tests** (`tools/mineRocks.test.mjs`)
  - `a new cavern state holds every rock at full hp and nothing reached`
  - `a smash wears the rock, the region and the alarm` (exact numbers: hp − `rockDamage(m)`, stab − `0.3`)
  - `the last smash breaks it once`: event `rock:<r>`, hp 0; next smash → `broken`
  - `a dome state refuses smash and reach with no-rock / no-hall and does not throw` (Review Focus 2: also a stored state object without `rocks`/`reached` fields at all)
  - `reach records a hall once`
  - `a turnover resets rocks and reached`
  - `the wire takes the new words and refuses out-of-range ones`; `validMineOut` accepts states with and without `rocks`/`reached`
- [ ] **Step 2: Fix `tools/mineWire.test.mjs`** to pin `RELAY_VERSION === \`world${MINE_CAVERN_RELAY_MIN}\`` and keep the older gates' checks.
- [ ] **Step 3: Run to see them fail.**
- [ ] **Step 4: Implement** the law, the brain ops, the wire, and the relay routing: `smash` → `{ op: 'smash', r, m, by }` after a `ROCK_SWING_MS` check on the socket's bucket (`b.smashMs`), refusing with `no`/`slow`; `reach` → `{ op: 'reach', h }`.
- [ ] **Step 5: Run** `node tools/mineRocks.test.mjs && node tools/mineWire.test.mjs && node tools/mineBrain.test.mjs && node tools/mineTwoPlayers.test.mjs` → PASS.
- [ ] **Step 6: Commit** — `"Caverns: rock walls and reached caverns in the mine's brain and the relay (world285)"`

---

### Task 7: Rock walls in the world (model, collider, melee)

**Files:**
- Create: `src/world/mine/mineRockModel.js`
- Create: `src/systems/mine/mineRocksHost.js` (stands rocks for `mineHost`: draws, collider buckets, crack stages, rubble, the ray test for a swing)
- Modify: `src/systems/mine/mineHost.js` (create it in `stand`, feed it state, expose `smash(eye, dir, weapon): boolean`), `src/systems/mine/mineClient.js` (`smash(r, m)` sends; events `rock:<r>` say a line and play a sound), `src/systems/mine/mineSounds.js` (`rock-hit`, `rock-break` from existing Daggerfall sounds), `src/scenes/dungeonContext.js:4694` (one hook), `src/scenes/worldModes.js` (one opts line passing `rockStrike`)
- Test: `tools/mineRockModel.test.mjs`, `tools/mineRocksHost.test.mjs`

**Interfaces:**
- Consumes: `layout.rocks` (Task 2), state `rocks` (Task 6), `rockDamage` for nothing client-side (the relay decides).
- Produces:
  - `mineRockModel(rock, stage: 0|1|2, seed: number): Model`: a lumpy plug from `createMeshKit` that fills the passage (radius `1.15 r`, depth `1.6 m` along `dir`), with visible cracks growing per stage (crack lines drawn as a darker texture record `MINE_ROCK_CRACK_RECORDS = [303, 304, 305]` in `MINE_ART_ARCHIVE`, after the drill's 300–302); `mineRubbleModel(rock, seed): Model` (a low heap, no collider).
  - `createMineRocksHost({ renderer, ctx, layout, send })`: `.state(rocks: number[])`, `.ray(eye, dir, reach): number` (rock index or −1), `.dispose()`.
  - Stage: hp fraction > 0.66 → 0, > 0.33 → 1, > 0 → 2, 0 → rubble (collider bucket `mine:rock:<i>` removed).
  - `mineHost.smash(eye, dir, weapon)`: `ray` within `MINE_SMASH_REACH_M = 2.6`; on a hit sends `smash` with `m = weapon?.material ?? 0` and returns `true`.
  - dungeonContext hook, before `envAttack` at `:4694`: `if (!hitEnemy && !abilityBlow && lookDir && opts.rockStrike?.(eye, lookDir, playerWeapon.strikingWeapon)) return true;`
  - activation namer for a rock: `MINE_TEXT.rock()` "Loose rock" with sub-line `MINE_TEXT.rockHint()` "Break it with a melee weapon".
- [ ] **Step 1: Write the failing tests**
  - `mineRockModel.test.mjs`: deterministic per seed; its box covers the passage disc of radius `r` at `at` (every direction ⟂ `dir` reaches ≥ `r`); each stage uses its crack record; rubble's top ≤ `at[1] + 0.8`.
  - `mineRocksHost.test.mjs` with a fake renderer and collider: standing adds one collider bucket per unbroken rock; `state([0, …])` removes bucket 0 and swaps in rubble; `ray` hits a rock straight ahead within reach and misses past it and through rubble.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement** the model, the rocks host, and the two one-line hooks.
- [ ] **Step 4: Run** the two new tests and `node tools/mineClient.test.mjs` → PASS; `node tools/worldBudgetCheck.mjs` → PASS.
- [ ] **Step 5: Commit** — `"Caverns: rock walls that melee breaks"`

---

### Task 8: Rope shortcuts

**Files:**
- Create: `src/systems/mine/mineRopes.js`
- Modify: `src/systems/mine/mineHost.js` (stand ropes; on each frame, report a newly entered hall), `src/scenes/worldModes.js` (one line: pass `moveTo(feet)` into `createMineHost`, placing the player the way the dungeon's start marker does), `src/world/mine/mineDrillModel.js` or the new module (a rope model from `createMeshKit`: a coil and a hanging line)
- Test: `tools/mineRopes.test.mjs`

**Interfaces:**
- Consumes: `layout.halls`, state `reached` (Task 6), `send('reach', { h })`.
- Produces: `createMineRopes({ layout, send, moveTo })`: `.frame(feet)` (sends `reach` once per hall when `feet` stand inside that hall's `(rx, rz)` ellipse within 3 m of its floor, and not already reached), `.state(reached)`, `.targets()` (activation targets), `.press(key)`.
  - At the mouth: one rope per reached hall, in a row along the mouth tunnel's first 6 m (0.8 m apart, on alternate sides), each named `MINE_TEXT.ropeDown(n, depth)` "Rope down to cavern {n} ({depth} m down)". Pressing one calls `moveTo(halls[h].at)`.
  - In each reached hall: a rope at `halls[h].at` named `MINE_TEXT.ropeUp()` "Rope up to the mouth"; pressing it calls `moveTo` to the start marker's spot.
  - A collapse turns the mine over, so `reached` empties and the ropes go.
- [ ] **Step 1: Write the failing tests**: entering a hall sends one `reach`; standing there again sends nothing; `state([0, 2])` gives exactly two mouth ropes and two hall ropes; pressing the mouth rope for hall 2 calls `moveTo(halls[2].at)`; every rope spot is in open air on floor (reuse `cavernField` and `cavernRay` from Tasks 3–4).
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `node tools/mineRopes.test.mjs` → PASS.
- [ ] **Step 5: Commit** — `"Caverns: ropes from the mouth to every cavern reached"`

---

### Task 9: Switch it on, write it down, check it in the browser

**Files:**
- Modify: `src/mods/contentOff.js` (`deepCaverns: true`), `CHANGELOG.md` (today's lines, plain words), `tools/codex/cards/caverns-mines-overview.md` (rewrite for caverns; `<= 250` words), new card `tools/codex/cards/caverns-cavern-plan-and-shape.md` (plan/shape split, reset encoding, rocks, ropes; invariants and traps)
- Test: the whole mine suite and `npm run check`

- [ ] **Step 1:** Flip the switch; run every `tools/mine*.test.mjs` and `tools/cavern*.test.mjs`. Expected: all PASS.
- [ ] **Step 2:** Changelog lines, e.g. "Mines are now deep, winding caverns: big halls, ledges and long tunnels, different every reset." / "Loose rocks block the way down: break them with any melee weapon. Careless smashing shakes the roof." / "Reach a cavern once and a rope at the mouth takes everyone straight back down to it until the mine resets."
- [ ] **Step 3:** Codex cards; `npm run codex:check` → PASS; `npm run codex -- diff main HEAD` reviewed.
- [ ] **Step 4:** `npm run check` → PASS (lint, budget, routes, codex, types, build).
- [ ] **Step 5: Browser run.** Start the app (`npm run dev`, the relay through `selfhost/start.mjs` per `docs/GUIDE.md`), enter a mine with `window.__mine(px, py)` at a mine pixel, and confirm with Playwright screenshots: the cave builds with no long freeze (log the build time from `stand`), the player lands on the floor at the start, a hall and a winding tunnel look right, a rock blocks a tunnel and breaks after enough swings (two tabs: both see it break), the rope appears at the mouth after reaching a hall and takes you down, ore holes and veins can be mined. Record frame time with `npm run perf` if it covers dungeons.
- [ ] **Step 6: Commit and push** — `"Caverns: deep caverns on"`, then `git push -u origin claude/brave-archimedes-2xo345`.
