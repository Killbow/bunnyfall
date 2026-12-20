# Royal Caravan Phase D (Travel and Multiplayer) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Royal Caravan behave right in the world and online:
- four real horses in purple and gold caparisons;
- resting on its leg, held level by its pole;
- glass in its dome;
- parked outside the gates it can't pass;
- the relay deciding who owns one and who may step inside.

End with the screenshots and the checklist for turning it on (phase E).

**Architecture:**
- **Pure rig math in `wagonModels.js`:** rest pitch, the pole apart, the rig's size, the far body. Pure road rules go
  in a new `src/travel/royalRoad.js`.
- **The horse cart pool** (`horseCartPool.js`) draws four horses from `teamLayoutOf`, the pole, the glass (through a
  new `drawGlass`) and the far body.
- **The royal host** becomes a world addon, wired by `src/systems/royalWagon/royalWiring.js` in place of today's long
  deps line in `world.js`. It ticks the gate rule (`exteriorSim`) and draws the glass (`translucentDraw`).
- **The relay** gains two small modules:
  - `server/src/world/royalDeed.js` asks the account service who owns a Royal Caravan;
  - `server/src/world/royalRoomGate.js` judges joins to a royal room from the owner's park record.
- **The account service** answers the sealed ownership question on a new route.
- **Caparisons** are painted into the 3D horse's texture by `src/world/horseCaparison.js`, as a cached look of the
  horse rig.

**Tech Stack:** plain JS (ES modules, `// @ts-check`), the game's WebGL `Renderer`, the relay and the account service
on wrangler's local runtime (`selfhost/start.mjs`), `node:test`, Playwright for the screenshots.

**Spec:** `docs/archive/superpowers/specs/2026-12-02-royal-caravan-phase-d-design.md`. Context:
`2026-12-02-royal-caravan-design.md`, `2026-12-02-royal-caravan-phase-b-design.md` and `2026-12-02-royal-caravan-notes.md`
(its "After phase A" list).

## Global Constraints

- **The switch:** `royalWagon` in `src/mods/contentOff.js` stays `false` in every commit.
  - Every royal rule takes `runs = royalRuns()` as a parameter, so tests pass `true`.
  - The relay's royal parts do nothing while it is off.
  - Screenshots flip it in Vite's memory only, as phases A and B do.
- **Other kinds unchanged.** The cart, the open wagon and the Caravan:
  - keep their geometry (the phase A test "the other kinds' geometry is unchanged" stays as it is);
  - keep their pitch, team, harness, `rigLengthOf` and colliders;
  - keep their relay behaviour.
- **Palette:** reuse `ROYAL_PALETTE` from `src/world/royalCaravanArt.js`. Caparisons are royal purple `#291C40` with
  antique gold `#C5A05A`.
- **Frame:** y is up from the ground, z forward, and the rear axle at z = 0 (phase A). Sizes are in metres.
- **Host files** (`src/scenes/world.js`, `src/scenes/worldModes.js`, the relay's `Room`): no net growth in lines, and
  `node tools/worldBudgetCheck.mjs` passes. Relay frame modules (`foes.js`, `park.js`, `hello.js`) gain one call each.
- **New account-service route:** in `ROUTES` (`server-account/src/service.js`) and `index.js`. Run
  `node tools/routesCheck.mjs`. `ACCOUNT_VERSION` becomes `acct207`, and `RELAY_VERSION` becomes `world284`, each with
  its log comment.
- **Upstream configs:** `server/wrangler.toml` and `server-account/wrangler.toml` are untouched. Config changes go in
  `selfhost/relay.toml`.
- **Text:** `t('key', 'English')`, then `node tools/l10nExtract.mjs`.
- **Tests:**
  - D's tests go in a new file, `tools/royalCaravanWorld.test.mjs`.
  - Existing files are edited only where a pin must move, and each such edit is named in the task.
  - Relay tests follow the fake room of `tools/engineRelay.test.mjs`.
- **Phase C's files are not D's:** `src/world/royalRoomModel.js`, `src/systems/royalWagon/royalRoomDraw.js`,
  `src/travel/caravanRoom*.js` and the decor system (`src/homes/`, `src/net/decorLaw.js`, `server-account/src/decor.js`).
  Anything that seems to need them is reported, not edited. See "Shared with C".
- **Game data:** `ARENA2_PATH=/home/claude/dfdata/arena2`. Run `sh tools/fetch-data.sh` if it is missing.
- **Before each push:** `npm run check` passes. When a server file changed, also run the wrangler dry runs from
  `docs/GUIDE.md` "Shipping" with `selfhost/relay.toml` and `selfhost/accounts.toml`.

## Review Focus

1. **The other kinds don't move.** Pitch, team, traces, bounds, rig length and pool draws for the cart, open wagon and
   Caravan are pinned before and after (Tasks 1, 2, 6).
2. **No leaks, no duplicates.** After a reconnect, a park replay or `destroyAll`, every horse, batch, harness mesh and
   peer entry is counted. `TEAM_MAX` covers the longest team (Tasks 1, 6).
3. **The relay never trusts a stranger's royal, never blocks the owner, and sleeps when the switch is off.** Frames
   without a royal kind pass untouched, byte for byte (Tasks 4, 5).
4. **One pose everywhere.** Body, seats, driver, harness ends, door and leg all use `bodyPitchOf`. A rider never
   floats off a resting caravan (Task 2).
5. **The gate rule fires only where it should:** a Royal Caravan, in harness, in walk mode, at walled cities. It fires
   once per park, and never on a journey (Task 3).
6. **Host files:** `world.js` shrinks or stays the same (Task 3).

## Shared with C

Phase C is built on the same branch at the same time. These files are touched by both, or may be. The controller
sequences them:

| File | D's change | How to sequence |
|---|---|---|
| `src/scenes/world.js` (the `createRoyalWagonHost` line, ~7658) | Task 3 replaces the line with `royalWagon = wireRoyalWagon(...)` and moves its deps into `royalWiring.js` | If C adds deps to that line, land C's edit first, or C adds them in `royalWiring.js` after Task 3 |
| `src/systems/royalWagon/royalWagonHost.js` | Tasks 3 and 6 add `roadTick`, `drawGlass` and `dispose`, plus deps | Add new functions only; don't reorder or rename C's. Merge by hand if both touch `activateRoom` or `roomTargets` (D doesn't plan to) |
| `src/travel/horseCartPool.js` | Task 2 stops drawing the Caravan's room mesh inside the royal body | If C wants something drawn there, C asks the controller; D's line is `kind !== 'royal'` on the room draw |
| `tools/royalCaravanShots.mjs` (already modified in the working tree) | Task 8 adds `--phase=d` | One phase at a time; keep the `PHASE` list and add `'d'` |
| `tools/royalCaravan.test.mjs` | Task 1 may move one phase A pin (below) | D appends nothing else there |
| `src/net/wire.js` | Task 4 sets `RELAY_VERSION` to `world284` | If C also changes the relay, the later one takes the next number |
| `tools/codex/cards/royal-wagon.md`, `docs/GUIDE.md` royal row, `docs/archive/superpowers/specs/2026-12-02-royal-caravan-notes.md` | Task 8 edits them | Last, after C's edits to the same files |
| `locales/en/Port_Strings.csv` | Regenerated by `node tools/l10nExtract.mjs` | Rerun after both merge |
| The visit refusal words (`src/travel/caravanRoomHost.js`, C's) | Task 5 reuses refusal reasons the client already shows | If a new line is needed there, it goes to C |

---

### Task 1: Four horses

The riskiest gameplay change comes first: the rule, the pool's team and the harness move together (ruling R1 of phase
A ends here).

**Files:**
- Modify: `src/travel/wagonKinds.js`, `src/world/wagonModels.js`, `src/travel/horseCartPool.js`
- Modify, if the pin fails: `tools/royalCaravan.test.mjs` (the test 'four horses in two pairs, the rig about 19 m',
  the line `teamSidesOf('royal').length === 2`; see below)
- Create: `tools/royalCaravanWorld.test.mjs`

**Interfaces:**
- **`wagonKinds.js`:**
  - `WAGON_KINDS.royal.horses` is 4.
  - `WAGON_TEAM_TEXT.short(kind)` goes through `t()`:
    - `t('wagon.team.short1', ...)`, `t('wagon.team.short2', ...)` and `t('wagon.team.short4', ...)`;
    - the English for one and two horses is unchanged, character for character;
    - four reads "Your Royal Caravan needs four horses to pull it. Buy more at a town's Stable."
  - `wagonTeamShort` is unchanged: `0 < have < wagonHorsesOf(kind)`.
- **`wagonModels.js`:**
  - `teamSidesOf(kind)` still gives the rear pair's sides for any kind with two or more horses (`horses >= 2`).
  - `teamLayoutOf('royal')` is unchanged: four places, rear pair then leaders.
  - `traceRootsOf(kind)` gives two roots for each horse in `teamLayoutOf(kind)`, as `[slot, side, point, onBogie]`.
    Each pair's roots sit on that pair's swingletree. The leaders' tree is at `hitch + ROYAL_LEADERS_AHEAD - tree.back`.
  - `poleGeometry` is called for two-wheeled kinds whose layout has two or more horses. The condition no longer
    reads `teamSidesOf(kind).length === 2`.
- **`horseCartPool.js`:**
  - `TEAM_MAX` is the longest team `teamOf` can return: the lone horse plus four. Export it as 5.
  - **`teamOf`:**
    - a pulled team (and one in harness while parked) is `teamLayoutOf(kind)` placed along `poleForward`. Each
      horse sits at `hitch + fwd * (-back) + side * x`, and each entry carries `slot` (its index in the layout);
    - a team of one stays as today;
    - the owner's parked, unhitched team shows his horses other than the lone one, up to the layout's length less
      one, at layout slots 1 onward, beside the parked caravan (`parkedPairHorse` generalised, still only
      `mine && horses() >= 2`).
  - `harnessEnds` matches a trace root to the team entry with the same `slot`, not by side. There is one rein for
    each hitched, drawn horse, as today.
  - The pair test `wagonHorsesOf(w.model) === 2` becomes `>= 2` everywhere in the pool.

- [ ] **Step 1: Write the failing tests** in `tools/royalCaravanWorld.test.mjs`. Start the file with a pool harness
  that later tasks reuse:
  - **`poolHarness({ kind, horses })`** builds `createHorseCartPool` in node with:
    - a recording renderer (`createMesh`, `destroyMesh`, `drawMesh` with options, `createBillboardBatch`,
      `destroyBillboardBatch`, `updateMeshVertices`);
    - `bakedWagon` reading `src/assets/wagons/<kind>.json`;
    - `horses3d` returning a stub rig (`ready`, `horse`, `step`, `place`, `release`, `seen`, `pose`, `draw`) that
      counts live horses;
    - `peerAnchor` returning a point on the hitch;
    - `collider: () => null`.
    It awaits the bake.

  The tests:
  - `test('the royal needs four horses, the others as before')`:
    - `wagonHorsesOf('royal') === 4`;
    - with 2 or 3 horses `wagonTeamShort` gives the `short4` words, and with 0 or 4 it gives null;
    - cart, open wagon and Caravan give byte-identical strings to before (record them first).
  - `test('traces: two roots for each horse, on its own pair\'s tree')`:
    - `traceRootsOf('royal')` has 8 roots, with slots 0..3;
    - the leaders' roots' z is 5 m ahead of the rear pair's (±0.01);
    - `traceRootsOf('caravan')` and `traceRootsOf('openWagon')` deep-equal the values recorded before the change.
  - `test('a pulled royal team is four horses on the pole, seen by a peer too')`:
    - with the harness, `applyOwner('p1', record)` takes a Trailing record with `wk: 3`, then two `frame` calls;
    - `draw3d` draws 4 horses;
    - their feet, taken back into the wagon frame, match `teamLayoutOf('royal')` (±0.05 m);
    - the harness has 8 traces and 4 reins.
  - `test('the Caravan's pair is untouched')`: the same with `wk: 2` gives 2 horses, 4 traces and 2 reins, and their
    feet equal what was recorded before the change.
  - `test('TEAM_MAX covers the longest team')`: over the royal kinds and branches (pulled, in harness, parked with
    `horses()` from 1 to 6), `teamOf(...).length <= TEAM_MAX`, and `dropTeamBatches` leaves no batch behind (created
    minus destroyed is 0 after `destroyAll`).
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravanWorld.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the Interfaces. If the phase A pin `teamSidesOf('royal').length === 2` still holds, leave
  it. If the implementation needs it to change, change only that line and say so in the report.
- [ ] **Step 4: Run the tests and checks.** Run
  `node --test tools/royalCaravanWorld.test.mjs tools/royalCaravan.test.mjs tools/royalWagon.test.mjs && node tools/l10nExtract.mjs`.
  Expected: PASS.
- [ ] **Step 5: Commit:** "Royal Caravan: four horses on the pole, for the owner and for everyone".

### Task 2: The rig at rest and its size

**Files:**
- Modify: `src/world/wagonModels.js`, `src/travel/horseCartPool.js`
- Test: `tools/royalCaravanWorld.test.mjs`

**Interfaces:**
- **`wagonGeometry(bake)`:**
  - For a two-wheeled kind with a pole (the royal), it returns `pole: { geometry, root }` apart from `statics`. `root`
    is `[0, ROYAL_POLE_Y - LIFT, MEASURED[kind].frontZ]`, and the yokes and swingletrees travel on the pole.
  - `statics` no longer holds the pole. The cart has no pole and the four-wheelers keep theirs on the bogie, so their
    geometry doesn't change.
- **`buildBakedWagonParts(geo)`** adds:
  - `pole: { model, root } | null`;
  - `restPitch`: the pitch when not in harness. It is `-restPitchOf(kind)` for the royal and 0 for every other kind
    (the cart's bake is already at rest);
  - `poleRest`: the pole's own pitch about `root` at rest, so its tip touches the ground;
  - `bounds` from the cabin, wheels and bogie only, never the pole;
  - `poleHeld: { yokeY } | null` (used in Task 3).
- **`bodyPitchOf(parts, hitched)`** returns `hitched ? parts.hitchPitch ?? 0 : parts.restPitch ?? 0`. Every pool use
  of `f.hitched ? parts.hitchPitch ?? 0 : 0` becomes `bodyPitchOf(parts, f.hitched)`: in `drawWagon`, `seatDrawn`,
  `driverDrawn`, `bodyMatrixOf` and `seatWorld`.
- **`poleRestPitchOf(kind)`** is the pole's extra pitch in degrees, about its root, with the body at rest, so the tip
  is 0.02 to 0.1 m above the ground. It is 0 for kinds without `pole`.
- **`rigLengthOf('royal')`** runs from the cabin's rear to the leaders' noses: `-rearZ + hitch + ROYAL_LEADERS_AHEAD +`
  the horse's nose reach. That is 19 ± 0.5. Other kinds keep their numbers exactly.
- **`teamBoxHalfOf(kind)`** returns `Math.max(PEER_TEAM_BOX_HALF_M, rigLengthOf(kind))`.
  `peerTeamBox(at, out, half = PEER_TEAM_BOX_HALF_M)` takes it, and `teamVerdict` passes the kind's half.
- **The pool's `drawWagon`:**
  - draws the pole: `bodyMatrix × pole(root, hitched ? 0 : poleRest)`;
  - doesn't draw the Caravan's room mesh (`roomGpu`) inside a royal (Shared with C).

- [ ] **Step 1: Write the failing tests:**
  - `test('one pitch rule: level in harness, on its leg at rest')`:
    - for the royal, `bodyPitchOf(parts, true) === 0` and `bodyPitchOf(parts, false)` equals `-restPitchOf('royal')`;
    - at rest, the leg's foot (`pitchedPoint` with that pitch) is at y = 0 (±0.03);
    - at rest, the bottom step (`[door.x, door.stepY, (z0 + z1) / 2]`) is between 0.05 and 0.3 m;
    - for the cart, the values are `0` at rest and `CART_REST_PITCH_DEG` in harness; for the Caravan and the open
      wagon, 0 and 0.
  - `test('the pole lies on the ground at rest and is held at the collars in harness')`:
    - at rest, the pole tip's y is between 0.02 and 0.1;
    - in harness it is `TEAM.yokeY - LIFT` (±0.05).
  - `test('the collider is the cabin, not the pole')`:
    - the royal `bounds.max[2] <= MEASURED.royal.noseZ + 0.3`;
    - the cart, open wagon and Caravan bounds deep-equal the values recorded before the change.
  - `test('rig length counts the whole team')`:
    - `rigLengthOf('royal')` is 19 (±0.5);
    - the cart gives 5.67, the open wagon 9.2 and the Caravan 9.8 (±1e-9);
    - `rigGrowOf` of the other kinds is unchanged for g in {1, 3, 10}.
  - `test('the team box covers the leaders in every heading')`: for yaw 0..350 in steps of 10, both leaders' noses lie
    in `peerTeamBox(at, out, teamBoxHalfOf('royal'))`, and the half for the other kinds is `PEER_TEAM_BOX_HALF_M`.
  - `test('a parked royal draws on its leg with its pole apart and no Caravan room')`:
    - pool harness, an unhitched Deployed royal: the drawn body matrix lowers the nose by the rest pitch;
    - the meshes drawn are the body, the pole and two wheels, and never the Caravan room;
    - a parked Caravan still draws its room.
  - `test('a seat and the driver follow the body\'s pitch')`: at rest, `seatDrawn('', 0)` and the body's matrix agree
    on the seat's point (±1e-6).
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravanWorld.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the Interfaces.
- [ ] **Step 4: Run the tests.** Run
  `node --test tools/royalCaravanWorld.test.mjs tools/royalCaravan.test.mjs tools/royalWagon.test.mjs`. Expected: PASS.
  If `tools/royalWagon.test.mjs`'s `rigLengthOf('royal') > rigLengthOf('caravan')` still holds, leave it.
- [ ] **Step 5: Commit:** "Royal Caravan: rests on its leg, pole on the ground, the whole rig counted".

### Task 3: The road (the pole-held pitch, the town gates and the wiring)

The gate measurement can change the design: if the rig fits, the park-outside step is left out. It comes early for
that reason.

**Files:**
- Create: `src/travel/royalRoad.js`, `tools/royalGateProbe.mjs` and `src/systems/royalWagon/royalWiring.js`
- Modify:
  - `src/travel/horseFollow.js` (`hitchedPoseStep`) and `src/travel/horseCart.js` (its one call, line ~1124);
  - `src/travel/townWalkHost.js` (`townWalled`);
  - `src/systems/royalWagon/royalWagonHost.js`;
  - `src/scenes/world.js` (the `createRoyalWagonHost` line only).
- Test: `tools/royalCaravanWorld.test.mjs`

**Interfaces:**
- **`royalRoad.js`** (pure):
  - `poleHeldUp(axleGround, hitchGround, axleNormal, length, yokeY)` returns the unit up vector of a body whose pole is
    held at `yokeY` over `hitchGround`. Its pitch comes from the axle-to-yoke line, its roll from `axleNormal`'s
    sideways part.
  - `offTrack(R, L)` returns `R - Math.sqrt(Math.max(0, R * R - L * L))`.
  - `CITY_GATE_CLEAR`: frozen `{ width, height }` in metres, the numbers printed by the probe, with the probe's name in
    a comment.
  - `ROYAL_GATE_MARGIN` is 0.2. `rigFitsGate(m = MEASURED.royal, gate = CITY_GATE_CLEAR)` returns true when
    `2 * m.overX + 2 * margin <= gate.width && m.crownY + margin <= gate.height`.
  - `royalGateVerdict({ kind, pulled, walk, hitchWalled, cabinWalled, fits = rigFitsGate(), runs = royalRuns() })`
    returns `'none' | 'parkHere' | 'parkAtEdge'`:
    - `'none'` unless `runs && kind === 'royal' && pulled && walk && !fits`;
    - then `'parkAtEdge'` if `cabinWalled`;
    - else `'parkHere'` if `hitchWalled`;
    - else `'none'`.
  - `ROYAL_ROAD_TEXT`:
    - `gate`: `t('royal.road.gate', 'The Royal Caravan is too wide for the city gate. You leave it parked outside the walls.')`;
    - `edge`: `t('royal.road.edge', 'The Royal Caravan cannot stand inside the walls. It waits for you outside the town.')`.
- **`hitchedPoseStep(..., held = null)`:** with `held` (`parts.poleHeld`), the up vector comes from `poleHeldUp`.
  Without it, the code path is today's. `horseCart.js` passes `wagonVisual.parts?.poleHeld ?? null`.
- **`townWalk.townWalled(n)`** is true when the native point `n` is inside a city with `cityGates` and in a nav part
  that doesn't reach the grid's edge (`townPace`'s own test). It is false in unwalled towns and the countryside.
  `townPace` is unchanged.
- **`royalWiring.js`:**
  - `royalWagonDeps(w)` builds the object today's `world.js` line passes, from `w`, a getter bag `world.js` hands
    over;
  - `wireRoyalWagon(w, worldAddons)` creates the host, registers `{ exteriorSim: host.roadTick, dispose: host.dispose }`
    and returns the host.
  - The `world.js` line becomes `royalWagon = wireRoyalWagon({ ...getters }, worldAddons);`.
  - New deps: `townWalled`, `townRect(n)` (the location rect the Warden uses), `walk()` (walk mode and not the travel
    view), `transport()` (the runtime's `tryUseTransport` and `TRANSPORT.Foot`), and `edgePark(at)` (moves the parked
    wagon the way the Warden's local throw does, `adoptYeet` in `horseCart.js`, to `landingOf(rect, at)`).
- **The host's `roadTick(now, dt)`:**
  - judges at most 4 times a second;
  - on `'parkHere'`, calls `transport(Foot)` (the wagon parks where it stands, from the trailing pose) and says
    `gate` once;
  - on `'parkAtEdge'`, parks the same way, calls `edgePark`, and says `edge` once;
  - doesn't judge again until the caravan is pulled again.
- **`tools/royalGateProbe.mjs`** loads `CITY_GATE_OPEN_MODEL_ID` with the game's model reader, in metres. It prints:
  - the passage's clear width at heights 0 to 5 m in 0.5 m steps, and its clear height;
  - `offTrack(R, rig)` for R in {8, 10, 12, 15, 20} with `rig = hitch - rearZ`;
  - its exported `measureGate(arena2)`.

- [ ] **Step 1: Measure.** Run `ARENA2_PATH=/home/claude/dfdata/arena2 node tools/royalGateProbe.mjs`. Put the numbers
  in `CITY_GATE_CLEAR`, and keep the printout for the report and the notes. If `rigFitsGate()` is true, skip the
  `parkHere` and `parkAtEdge` behaviour in Step 3. Keep the verdict function and its tests: everything answers
  `'none'`. Say so in the report.
- [ ] **Step 2: Write the failing tests:**
  - `test('a pole-held body pitches by its pole')`:
    - flat ground gives up `[0, 1, 0]` (±1e-6);
    - a uniform 10% slope gives a pitch of `atan(0.1)` (±0.2°);
    - a dip (flat axle normal, hitch ground 1 m higher over 10.1 m) gives a pitch of `atan(1 / 10.1)` (±0.2°);
    - a sideways axle normal gives a roll that matches its tilt (±0.2°).
  - `test('the four-wheelers and the cart keep the ground rule')`: `hitchedPoseStep` with `held = null` deep-equals
    the poses recorded before the change, for three fixed inputs.
  - `test('the gate verdict')`: a table over every branch (another kind, not pulled, not walk, fits, runs false, hitch
    only, cabin inside).
  - `test('the gate is measured from the game', { skip: !process.env.ARENA2_PATH })`: `measureGate` equals
    `CITY_GATE_CLEAR` (±0.05).
  - `test('only walled cities count')`: on small nav fixtures (build them as the townWalk tests do),
    `townWalled` is false in an unwalled town, true inside walls, and false in a walled grid's countryside part.
  - `test('the host parks the royal at the gate once')`:
    - host with fake deps: `pulled`, `townWalled` true for the hitch, recorded `transport` and `say`;
    - three `roadTick`s give one park and one line;
    - with the cabin inside, `edgePark` is called once.
- [ ] **Step 3: Implement** the Interfaces. Moving the deps line comes first: check the line count of `world.js`
  before and after (`wc -l`). It must not grow.
- [ ] **Step 4: Run the tests and checks.** Run
  `node --test tools/royalCaravanWorld.test.mjs tools/royalWagon.test.mjs && node tools/l10nExtract.mjs && node tools/worldBudgetCheck.mjs`.
  Expected: PASS.
- [ ] **Step 5: Commit:** "Royal Caravan: pitched by its pole, parked outside gates it can't pass".

### Task 4: The relay decides who owns a Royal Caravan

**Files:**
- Create:
  - `src/net/royalWagon/royalDeed.js` (law);
  - `server/src/world/royalDeed.js` (relay part);
  - `server-account/src/royalDeed.js` (service part).
- Modify:
  - `server/src/message/frames/foes.js` and `server/src/message/frames/park.js` (one call each);
  - `server-account/src/index.js`, and `server-account/src/service.js` (`ROUTES`, `ACCOUNT_VERSION` `acct207` and its
    log line);
  - `selfhost/relay.toml` (`ROYAL_DEED_URL = "https://accounts.internal/v1/mod/royal-deed"`);
  - `src/net/wire.js` (`RELAY_VERSION` `world284`, with a comment line);
  - `tools/royalWagon.test.mjs` (the `RELAY_VERSION` pin, line ~93, becomes `'world284'`).
- Test: `tools/royalCaravanWorld.test.mjs`

**Interfaces:**
- **`royalDeed.js` (law):**
  - constants: `ROYAL_DEED_V = 'royal-deed1'`, `ROYAL_DEED_PATH = '/v1/mod/royal-deed'`, `ROYAL_DEED_SIG_HEADER`,
    `ROYAL_DEED_POST_MS`, `ROYAL_DEED_AGE_MAX_MS`;
  - `sealRoyalDeed(note, privateKey, { subtle })` and `openRoyalDeed(body, sig, publicKey, { subtle, now })` work the
    way `src/net/hiddenSeen.js` does. The note is `{ v, id, at, s }`.
  - `savesHoldRoyal(objs)` is pure. It is true when any parsed save holds an item with
    `templateIndex === TRANSPORT_SMALL_CART` and `wagonKind === 'royal'`.
- **Service:** `royalDeedAnswer({ db, env }, request)` returns `{ owns }`.
  - It opens the seal the way the hidden-seen route does, or refuses.
  - It reads `realm_characters` rows of player `s` whose `obj` contains `"wagonKind":"royal"` (a `LIKE` or `instr`
    prefilter), then confirms with `savesHoldRoyal`.
- **Relay:**
  - `royalDeedOn(env)` is true when `ROYAL_DEED_URL` is an https URL and `GATE_SIGNING_KEY` is set. Without it, the
    royal kind passes as today, and the room logs one line.
  - `royalOwns(room, sub)` returns `true | false | null` (`null` while the answer is pending). It is cached per `sub`
    on the room for the session, with at most one post in flight per `sub`.
  - `royalHv(room, a, data, message, runs)` returns `{ data, message }`. It is unchanged unless `data.hv?.wk === 3`
    and the answer is `false`. Then `wk` is removed and `message` re-serialised.
  - `royalParkRecord(room, a, r, runs)` returns `Promise<r>`. For `r.wk === 3` it awaits the answer. Without
    ownership (false, or no answer within `ROYAL_DEED_POST_MS`), it returns `r` without `wk`.
  - Both return their input as is when `runs` is false.

- [ ] **Step 1: Write the failing tests:**
  - `test('a save holds a royal only as a royal wagon item')`: true for `{ templateIndex: 93, wagonKind: 'royal' }`;
    false for a Caravan, for a horse with a stray `wagonKind`, and for malformed saves.
  - `test('the deed opens only sealed, fresh and whole')`: a round trip works, an altered body gives null, and a note
    older than `ROYAL_DEED_AGE_MAX_MS` gives null.
  - `test('a stranger\'s royal is stripped, the owner\'s passes, frames without it are untouched')`. On the fake room,
    with the service stubbed:
    - `false` gives `wk` stripped in the fanned frame;
    - `true`, and `null` (pending), give it unchanged;
    - a frame without `wk: 3` is fanned with the very same `message` string.
  - `test('a royal is stored only for its owner')`: a park frame with `wk: 3` from a non-owner stores a record without
    `wk`, and from the owner with `wk: 3`.
  - `test('the relay asks once per account')`: three frames from one `sub` make one post.
  - `test('switch off or no key: the relay does nothing')`: with `runs = false`, or with no `ROYAL_DEED_URL`, there
    are no posts and the frames are untouched.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravanWorld.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the Interfaces. Add the route to `ROUTES` as well as `index.js`.
- [ ] **Step 4: Run the checks and try it against the real service.**
  - Run
    `node --test tools/royalCaravanWorld.test.mjs tools/royalWagon.test.mjs tools/engineRelay.test.mjs && node tools/routesCheck.mjs`,
    then both wrangler dry runs. Expected: PASS.
  - Run `BUNNYFALL_DATA=/tmp/claude-0/-home-user-bunnyfall/487d2c0d-fa1c-5160-8126-36d55ad16f3f/scratchpad/bf-d node selfhost/start.mjs`.
    Expected: an unsealed POST to `/v1/mod/royal-deed` is refused, and the service doesn't answer `not-found`.
- [ ] **Step 5: Commit:** "Royal Caravan: the relay asks the accounts who owns one".

### Task 5: The relay decides who may enter

**Files:**
- Create: `src/net/royalWagon/royalRoomLaw.js` (pure) and `server/src/world/royalRoomGate.js`
- Modify:
  - `server/src/message/frames/hello.js` (one line, after the `owned:` gate);
  - `server/src/world/park.js` (reading one record);
  - `server/src/room/doors.js` (routing the internal read);
  - `src/net/wire.js` (`PARK_INTERNAL_READ = '/internal/park/read'`, next to `PARK_INTERNAL_REG`).
- Test: `tools/royalCaravanWorld.test.mjs`

**Interfaces:**
- **`royalRoomVerdict(rec, { subject, staff, royalSeen })`** returns `'today' | 'admit' | 'refuse-private' | 'refuse-gone'`:
  - `'admit'` when `staff`, or when `rec?.sub === subject`;
  - `'today'` when the record isn't royal (`rec.r.wk !== 3`), or when there is no record and the room never held a
    royal (`!royalSeen`): today's behaviour, unchanged;
  - `'refuse-gone'` when there is no record but `royalSeen`, or when the record's kind isn't `Deployed`;
  - `'refuse-private'` when the door is private (`we` absent);
  - `'admit'` for `we` anyone, and for party or guild. Those two are still judged by the client, as today, unless
    the builder finds that the caravan room's attachment already knows the joiner's party and guild tag. Then they
    are judged here too, and the report says so.
- **`royalRoomAdmits(room, key, subject, staff, now, runs)`** returns `null | reason`:
  - it is `null` for a key that isn't a caravan room, or when `runs` is false;
  - otherwise it asks `parkreg:<k>` for the cell, then the cell for `park:<k>`, both through
    `PARK_INTERNAL_READ`;
  - it keeps a `royal:seen` mark in the room's storage for `PARK_TTL_MS` once it has read a royal record;
  - it maps the verdict to the refusal reasons the client already shows for private rooms (`'private room'`), plus
    `'the caravan has moved on'` for gone.
- **`hello.js`:** after the `owned:` check, one line:
  `{ const no = await royalRoomAdmits(this, a.key, who.subject, isStaff(who.glyphs) || !!who.hid, now); if (no) { this._refuse(ws, no); return; } }`.

- [ ] **Step 1: Write the failing tests:**
  - `test('who may enter a royal room')`: a verdict table over owner, staff, stranger, door private, anyone, party
    and guild, parked and not parked, no record with and without `royalSeen`, and a non-royal record.
  - `test('the relay turns a stranger away from a private or moving Royal Caravan')`. On the fake rooms (registry,
    cell, caravan room):
    - a stranger's hello is refused when the record is private, refused when the kind is Trailing, and admitted
      when the door is open to anyone;
    - the owner is always admitted;
    - each hello makes one registry read and one cell read.
  - `test('a Caravan\'s room is judged as today')`: a `wk: 2` private record gives a stranger's hello the same answer
    as before the change.
  - `test('only the owner publishes the room\'s furniture')`: a `caravan` frame from a non-owner to a royal room is
    junked and stores nothing. This checks today's `parkKeyOf` rule on a royal room. Phase C's decor rides on it.
  - `test('switch off: no gate')`: with `runs = false`, every hello is answered as today.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravanWorld.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the Interfaces. Find what the visitor's client shows for each refusal. If it shows
  nothing for one of them, report it under "Shared with C" instead of editing `caravanRoomHost.js`.
- [ ] **Step 4: Run the checks.** Run `node --test tools/royalCaravanWorld.test.mjs tools/engineRelay.test.mjs`,
  then both wrangler dry runs. Expected: PASS.
- [ ] **Step 5: Commit:** "Royal Caravan: the relay keeps strangers out of a private or moving caravan".

### Task 6: Glass in the world, the far body, the gold harness, and clean peers

**Files:**
- Modify:
  - `src/world/wagonModels.js` (`far` geometry, `ROYAL_GLASS_ALPHA_OUT`);
  - `src/travel/horseCartPool.js`;
  - `src/systems/royalWagon/royalWagonHost.js` (`drawGlass`);
  - `src/systems/royalWagon/royalWiring.js` (register `translucentDraw`).
- Test: `tools/royalCaravanWorld.test.mjs`

**Interfaces:**
- **`wagonGeometry(bake).far`** (royal only) is the statics without `FAR_DROP_ROLES = ['trim', 'lantern', 'banner', 'step']`,
  with the `domeGlass` faces folded in as opaque. `buildBakedWagonParts` gives `far` as a model.
- **The pool's `loadBaked`** uploads `glass`, `far` and `pole` once per kind, shared by every caravan of that kind.
  They are never freed per owner.
- **`ROYAL_FAR_M`** (pool export; the builder picks it between 80 and 200): beyond it, `drawWagon` draws `far`, the
  wheels and the pole, with no glass.
- **The pool's `draw`** records the near royals it drew this frame (matrix and remap). The new
  `drawGlass(r = renderer)` draws each one's `glass` with `{ translucent: ROYAL_GLASS_ALPHA_OUT }` and returns the
  count. `destroyAll` clears the record.
- **The harness** of a royal team uses the gold record (`TEX.rcTrim`, or `TEX.rcBrass` if it reads better on the
  shots). Other kinds keep `TEX.harness`. The key of `_harness` includes the record, so a change of kind rebuilds it.
- **The host's `drawGlass()`** calls the pool's. `royalWiring.js` registers `translucentDraw: () => host.drawGlass()`.
  `airFrame.js` already runs it after the opaque passes.
- **No new lights** outdoors.

- [ ] **Step 1: Write the failing tests:**
  - `test('the dome glass is drawn in the translucent pass, once per near royal')`. With the pool harness and a parked
    royal near:
    - `draw` draws no translucent mesh;
    - `drawGlass` draws exactly one, with alpha `ROYAL_GLASS_ALPHA_OUT`;
    - a Caravan or a cart gives `drawGlass() === 0`.
  - `test('a far royal draws its simple body and no glass')`:
    - with the eye 200 m away, the body drawn is `far`, and `drawGlass() === 0`;
    - `far` has fewer than 0.8 times the statics' triangles and holds faces with `TEX.rcGlass`, so there is no hole.
  - `test('a royal team\'s harness is gold')`: the harness mesh's slot record is the gold record for `wk: 3`, and
    `TEX.harness` for `wk: 2`.
  - `test('a reconnect leaves one of everything')`. With a peer royal pulled, run `frame`, then `clearPeers`,
    `applyOwner` again and `frame`. Then:
    - 4 rig horses are alive;
    - 1 harness mesh is alive;
    - billboard batches number at most `TEAM_MAX`.

    A park replay (`replaceKept`) at the same spot keeps one team. After `destroyAll`, created minus destroyed counts
    only the shared per-kind meshes (body, pole, wheels, glass, far), and the rig holds no horse.
  - `test('remote players see the royal\'s pose')`, with peer records:
    - Deployed and unhitched: the body is pitched by the rest and the pole lies on the ground;
    - Deployed with `wh`: level, with 4 horses;
    - Trailing on flat ground: level, with 4 horses.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravanWorld.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the Interfaces.
- [ ] **Step 4: Run the tests and checks.** Run
  `node --test tools/royalCaravanWorld.test.mjs tools/royalCaravan.test.mjs tools/royalWagon.test.mjs && node tools/worldBudgetCheck.mjs`.
  Expected: PASS.
- [ ] **Step 5: Commit:** "Royal Caravan: glass in the world, a far body, a gold harness, clean peers".

### Task 7: Caparisons

**Files:**
- Create: `src/world/horseCaparison.js`
- Modify:
  - `src/world/horseModel.js` (the texel map gains `body`);
  - `src/world/horseRig.js` (dressed looks);
  - `src/travel/horseCartPool.js` (`pose3dTeam` passes `dressed`).
- Test: `tools/royalCaravanWorld.test.mjs`

**Interfaces:**
- **`startTexelMap`'s map** gains `body: Float32Array(n * 3)`: each hide texel's raw `along`, `down` and `across`, as
  `texelPlanes` computes them before its noise offsets. The existing fields are unchanged.
- **`horseCaparison.js`:**
  - `CAPARISON`: frozen zones in body units:
    - the blanket, from the withers to the croup, down to the belly line;
    - the crinet, along the neck's top;
    - the border's width;
    - the stars' spacing.
    Colours come from `ROYAL_PALETTE` (purple, gold).
  - `dressHorseTexelRows(src, out, width, map, r0, r1)` paints hide texels in the zones:
    - purple, shaded by the source texel's value so the folds still show;
    - a gold band at the blanket's edges;
    - small gold stars on a lattice.
    Other texels are unchanged.
  - `dressedLookKey(code)` returns a key that can never equal a coat code (for example `-1 - code`).
- **`horseRig`:**
  - `step(h, { ..., dressed = false })` picks the texture `lookTex(dressed ? dressedLookKey(code) : code)`;
  - the tick's job dyes, then dresses, when the key is dressed;
  - dressed textures are counted in `HORSE3D_LOOKS_KEPT` like any look;
  - `tick` frees them the same way.
- **Pool:** `pose3dTeam` passes `dressed: true` for every horse in a royal team that is `hitched` (pulled, in harness,
  or standing by the parked caravan). The lone horse ridden away is plain. The 2D billboard fallback is plain.

- [ ] **Step 1: Write the failing tests:**
  - `test('the caparison: purple blanket, gold border, legs and head untouched')`. On a synthetic map, with a grid of
    hide texels with known `body`:
    - texels in the blanket are near `#291C40` (±24 per channel after shading);
    - the border band is near `#C5A05A`;
    - texels below the belly line or ahead of the neck, and non-hide texels, are byte-identical.
  - `test('dressed is its own look, and the cache stays bounded')`. With a rig on a fake renderer, four horses with
    one coat, dressed:
    - make one dressed texture;
    - the plain look of the same code is a separate texture;
    - after 30 frames, `kept().length <= HORSE3D_LOOKS_KEPT + 1`.
  - `test('only a royal team is dressed')`, with the pool harness:
    - a Caravan team steps with `dressed: false`;
    - a royal pulled team steps all four with `dressed: true`;
    - the owner's horse ridden away from his royal steps plain.
- [ ] **Step 2: Run them to see them fail.** Run `node --test tools/royalCaravanWorld.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the Interfaces. Check the look in `tools/royalWagonProbe.mjs` (four dressed horses) before
  Task 8.
- [ ] **Step 4: Run the tests.** Run
  `node --test tools/royalCaravanWorld.test.mjs tools/royalCaravan.test.mjs`. Expected: PASS.
- [ ] **Step 5: Commit:** "Royal Caravan: royal purple and gold caparisons".

### Task 8: Screenshots, cards, notes and the switch-on checklist

**Files:**
- Modify: `tools/royalCaravanShots.mjs` (`--phase=d`) and, if needed, `tools/royalWagonProbe.mjs`
- Create: `tools/codex/cards/royal-caravan-world.md`
- Modify:
  - cards: `tools/codex/cards/royal-wagon.md`, `wagons-kinds-and-hitching-overview.md`,
    `wagons-bench-team-and-harness.md` and `wagons-caravan-room-paint-and-visits.md`;
  - `docs/GUIDE.md` (the Royal Caravan row);
  - `docs/archive/superpowers/specs/2026-12-02-royal-caravan-notes.md` (a phase D section and the checklist below).

- [ ] **Step 1: Extend the shot script** with `--phase=d`. It saves to
  `/tmp/claude-0/-home-user-bunnyfall/487d2c0d-fa1c-5160-8126-36d55ad16f3f/scratchpad/royal-shots-d/`:
  - **`parked-day.png` and `parked-night.png`:** three-quarter view, unhitched. The leg and the pole are on the
    ground, and the dome has glass with no hole.
  - **`parked-hitched.png`:** in harness, level, with the four horses on the pole.
  - **`team-pulled.png` and `team-above.png`:** pulled on a road. Four caparisoned horses and a gold harness.
  - **`dome-close.png`:** the dome glass close up, with the sky behind it.
  - **`far.png`:** from about 150 m (the far body, no hole).
  - **`gate.png`:** outside a walled city after the gate rule fired, with its line on screen. If the rig fits, the rig
    passing the gate instead.
  - **`peer-view.png`:** another player's Royal Caravan, pulled. Two pages on `selfhost/start.mjs` where it runs.
    Otherwise one page fed a peer record through the pool's `applyOwner`, and the report says which.

  The switch flips in Vite's memory only, as in phases A and B. `ARENA2_PATH` is `/home/claude/dfdata/arena2`.
- [ ] **Step 2: Run the script and look at every picture.** Each must hold:
  - the dome is glass, not a hole;
  - four horses, purple and gold;
  - the harness is joined;
  - the caravan is on its leg at rest and level in harness;
  - nothing floats;
  - no text reads `undefined`.

  Fix and re-run until they all hold.
- [ ] **Step 3: Write the cards.**
  - **`royal-caravan-world`** (250 words or fewer) covers:
    - the rest and pole pitch, the rig length and the team box;
    - four horses and `TEAM_MAX`;
    - the gate measurement and rule;
    - the glass pass and far body;
    - caparisons as a dressed look;
    - the relay's deed and room gate, and their versions (`world284`, `acct207`).
  - **`royal-wagon.md`** loses phase A's ruling R1 and points to the new card.
  - **The wagon cards** say four horses for the royal.
  - **The GUIDE row** names `royalRoad.js`, `royalWiring.js`, `horseCaparison.js`, `server/src/world/royalDeed.js`
    and `royalRoomGate.js`.

  Then run `npm run codex -- diff main HEAD`, `npm run codex:check` and `npm run check`. Expected: all exit 0, and
  `git diff --quiet src/mods/contentOff.js` holds.
- [ ] **Step 4: Write the notes.** Add a "Phase D (built)" section to the notes:
  - the gate measurement and the off-tracking table;
  - the screenshot paths;
  - anything reported to C;
  - the switch-on checklist below.
- [ ] **Step 5: Commit:** "Royal Caravan: phase D shots, cards and the switch-on checklist".

## The switch-on checklist (phase E)

Turning `royalWagon` on needs all of these. Task 8 copies the list into the notes, with each item's state.

1. **Phases A to D are built,** and the owner has judged their screenshots, including the open phase A points: the
   rib end, the opaque room panes, night lighting, the noisy inside walls, and now the caparisons.
2. **Phase C is built:** furnishing, the room's own decor scene, and no "Caravan" words left in the royal room.
3. **The play tests owed,** done in a browser on `selfhost/start.mjs` with two players:
   - buying a tier at the Star Reader;
   - the homing star, alone and with the party (tier 4);
   - refusing homing aboard a ship;
   - hitching with 2, 3 and 4 horses;
   - driving to a walled city's gate;
   - parking, resting and re-hitching;
   - a guest entering with each door setting, turned away while the caravan moves;
   - a reconnect while the other player's royal is in view;
   - frame time with two Royal Caravans on screen, within the game's budget on the owner's box.
4. **The servers on the box:**
   - `GATE_SIGNING_KEY` is set (without it the relay trusts the kind);
   - `ROYAL_DEED_URL` is in `selfhost/relay.toml`;
   - deploy order: account service `acct207`, then relay `world284`, then the site.
5. **PR #324** (Security against overland hold-ups) is merged, or the owner accepts turning on without it.
6. **The flip:** `royalWagon: true` in `src/mods/contentOff.js`, read by the client and the relay, so both are
   rebuilt.
7. **The words:** a plain-words `CHANGELOG.md` line for players, and `node tools/l10nExtract.mjs` rerun.
8. **Checks:** `npm run check`, all `tools/royal*.test.mjs`, the wrangler dry runs, and the codex cards updated for
   "switched on".
