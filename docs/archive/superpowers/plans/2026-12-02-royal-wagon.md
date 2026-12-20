# Royal Wagon Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fourth wagon kind, the Royal Wagon (100,000 gold, bound, online only), whose Star Reader opens a star menu
where an account spends gold and Star/Heart Cinders on three upgrade tracks (Speed, Security, Homing star), with Star
gates shown as a locked track.

**Architecture:** One pure law (`src/net/royalWagon/royalWagonLaw.js`) holds every number and is shared by the client
and the account service. The account service keeps the account's tiers and the homing cooldown (migration 0232) and
sells a tier in one batch: gold from the character save (`prepareRealmRecord` + `payFromSave`), cinders from
`engine_cinders`, the tier guarded by its expected value. The client reads the tiers through one small state module and
applies them where the game already decides ride speed, encounter avoidance and teleports. The wagon itself is a new
`royal` kind with its own procedurally built model and the Caravan's walk-in room, generalised from `kind === 'caravan'`
to the `enterable` flag.

**Tech Stack:** Plain ES modules with `// @ts-check`, `node:test` tests in `tools/*.test.mjs` (run as
`node --test tools/<name>.test.mjs`), `tools/lib/d1Sqlite.mjs` for account-service tests, the account service
(`server-account/`, D1/SQLite migrations), `MeshBench` (`src/world/galleonMesh.js`) for the model.

**Spec:** `docs/archive/superpowers/specs/2026-12-01-royal-wagon-engine-fall-design.md`, Part 2 (Star gates excluded: they get
their own design).

**Base:** branch `feat/royal-wagon`, cut from `feat/royal-wagon-engine-fall` (PR #336), because the cinder balance
(`engine_cinders`, migration 0231) lives there. Overland trade (PR #324) is not in the base; Task 11 waits for it.

## Global Constraints

- Owner's decisions (2026-12-02): its own switch `royalWagon` in `src/mods/contentOff.js`, `false` until the owner has
  played it; **a new model built from scratch**, not a dressed Caravan; built on its own branch after PR #336.
- `royal` goes **last** in `WAGON_KIND_ORDER` (wire code 3). 100,000 gold, 2,500 kg, 6 seats, walk-in room, 2 horses.
- Sold only at the transport yards of regional capitals (`hubAtMapId(regionHubs, mapId) != null`), online, registered
  accounts only, and only when `contentOn('royalWagon')`.
- **Bound**: `bound: true` on the item: cannot be traded, sold, listed or vaulted. Offline it is a plain wagon (no tiers).
- Upgrades belong to the **account**. A tier costs gold from the buying character's save and cinders from the account.
- Numbers (all from the spec):
  - Speed 5 tiers, +6% a tier. Gold 20k, 40k, 60k, 80k, 100k. Cinders 60, 120, 180, 240, 300.
  - Security 10 tiers. +4% avoid chance and +4 to its cap a tier; +3 s safe window a tier; hold-up chance −6% a tier.
    Gold 15k, 20k, 25k, 30k, 40k, 50k, 60k, 70k, 80k, 90k. Cinders 40, 60, … 220. Hearts 2, 3, 5 at tiers 8, 9, 10.
  - Homing 5 tiers. Cooldown 6 h, 3 h, 1 h, 1 h (tier 4 adds party), 20 min. Gold 30k, 40k, 50k, 60k, 70k. Cinders
    100, 120, 140, 160, 180. Hearts 5 at tier 4, 10 at tier 5.
  - Totals: 1,030,000 gold, 2,900 cinders, 25 Heart Cinders.
  - Star gates: locked; shows as "opens at Security 6 and Homing star 3". Never buyable in this plan.
- Homing star is refused for every `portalHold` reason, inside an event ground (`eventGroundAt`), and when this
  character's wagon is not a parked (`WAGON_MODE.Deployed`) Royal Wagon. The wagon never moves.
- `GUIDE.md` rules: hosts don't grow (`node tools/worldBudgetCheck.mjs`); English through `t()` then
  `node tools/l10nExtract.mjs`; new wire fields through `src/net/wire.js`; new routes in `ROUTES`
  (`server-account/src/service.js`) and in a routes module (`node tools/routesCheck.mjs`); a codex card
  (`npm run codex:check`); a `CHANGELOG.md` line; `npm run check` before a push.
- Version floors: `RELAY_VERSION` `world282` → `world283` with `ROYAL_RELAY_MIN = 283` in `src/net/wire.js`;
  `ACCOUNT_VERSION` `acct205` → `acct206`.

## Review Focus

1. **A tier bought twice.** A double press or a retry after a lost answer must charge once. The buy carries the tier
   the client saw (`from`); the server refuses `stale` when it no longer matches. Tested in Task 5.
2. **Half a payment.** Enough cinders but not enough gold in the save (or the other way round) must spend nothing.
   Tested in Task 5.
3. **Homing with no parked Royal Wagon.** The account has Homing tiers, but this character drives an Open Wagon, or
   their Royal Wagon is following them. The homing star refuses with words, and the cooldown is not used. Tested in
   Task 8.
4. **An old client or relay meets a Royal Wagon.** A park word with kind code 3 or 6 riders must not be thrown away by
   a peer on `world283`, and a client never offers the Royal Wagon to a relay below 283. Tested in Task 2.
5. **Selling it back.** The yard's buy-back, the stable's whole-wagon sale and the market must all refuse a bound
   Royal Wagon. Tested in Task 2.

---

### Task 1: The royal law and the switch

**Files:**
- Modify: `src/mods/contentOff.js` (add `royalWagon: false` after `engineFall`, with a one-line comment like its neighbours)
- Create: `src/net/royalWagon/royalWagonLaw.js`
- Test: `tools/royalWagon.test.mjs`

**Interfaces:**
- Produces:
  - `ROYAL_TRACKS = ['speed', 'security', 'homing']`, `ROYAL_MAX = { speed: 5, security: 10, homing: 5 }`.
  - `ROYAL_COSTS`: per track an array of `{ gold, cinders, hearts }`, index `tier - 1`, the spec's numbers.
  - `royalRuns(): boolean`: `contentOn('royalWagon')`.
  - `validTiers(t: any): { speed: number, security: number, homing: number }`: integers clamped to `0..ROYAL_MAX`.
  - `nextTierCost(track: string, tier: number): { gold, cinders, hearts } | null` (`null` at max or unknown track).
  - `royalSpeedMult(tier: number): number`: `1 + 0.06 * tier`.
  - `royalAvoid(tier: number): { bonus: number, cap: number, safeS: number }`: `{ 4 * tier, 4 * tier, 3 * tier }`.
  - `royalHoldUpFactor(tier: number): number`: `1 - 0.06 * tier`.
  - `homingCooldownMs(tier: number): number | null`: `null` at 0; 6 h, 3 h, 1 h, 1 h, 20 min.
  - `homingBringsParty(tier: number): boolean`: `tier >= 4`.
  - `gatesOpen(tiers): boolean`: `security >= 6 && homing >= 3` (shown, never bought here).
  - `ROYAL_TEXT`: refusal words keyed `guest`, `offline`, `short-gold`, `short-cinders`, `short-hearts`, `stale`, `max`,
    `cooldown`, `no-wagon`, `no-tier`, `event`, `realm-only`, plus `PORTAL_HOLD_TEXT` reasons reused as they are.

- [ ] **Step 1: Write the failing tests**

```js
test('the tracks add up to the spec totals', () => {
  let gold = 0, cinders = 0, hearts = 0;
  for (const k of ROYAL_TRACKS) for (const c of ROYAL_COSTS[k]) { gold += c.gold; cinders += c.cinders; hearts += c.hearts; }
  assert.deepEqual([gold, cinders, hearts], [1_030_000, 2_900, 25]);
  assert.deepEqual(ROYAL_COSTS.security.slice(7).map((c) => c.hearts), [2, 3, 5]);
  assert.deepEqual(ROYAL_COSTS.homing.map((c) => c.hearts), [0, 0, 0, 5, 10]);
});
test('next tier cost walks the table and stops at the top', () => {
  assert.deepEqual(nextTierCost('speed', 0), { gold: 20_000, cinders: 60, hearts: 0 });
  assert.equal(nextTierCost('speed', 5), null);
  assert.equal(nextTierCost('gates', 0), null);
});
test('effects scale with the tier', () => {
  assert.equal(royalSpeedMult(5), 1.3);
  assert.deepEqual(royalAvoid(10), { bonus: 40, cap: 40, safeS: 30 });
  assert.ok(Math.abs(royalHoldUpFactor(10) - 0.4) < 1e-9);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(homingCooldownMs), [null, 21_600_000, 10_800_000, 3_600_000, 3_600_000, 1_200_000]);
  assert.equal(homingBringsParty(3), false);
  assert.equal(homingBringsParty(4), true);
});
test('tiers from the wire are clamped and gates need Security 6 and Homing 3', () => {
  assert.deepEqual(validTiers({ speed: 9, security: -1, homing: 2.7 }), { speed: 5, security: 0, homing: 0 });
  assert.equal(gatesOpen({ speed: 0, security: 6, homing: 3 }), true);
  assert.equal(gatesOpen({ speed: 5, security: 5, homing: 5 }), false);
});
test('the switch is off', () => assert.equal(royalRuns(), false));
```

- [ ] **Step 2: Run** `node --test tools/royalWagon.test.mjs`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the law exactly as the Interfaces list. Non-integer tiers count as 0.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `feat(royal-wagon): royal law and switch`.

---

### Task 2: The `royal` wagon kind, bound, 6 seats and the enterable flag

**Files:**
- Modify: `src/travel/wagonKinds.js` (`WAGON_KINDS`, `WAGON_KIND_ORDER`, `stableWagonName`, `newWagonItem`)
- Modify: `src/items/itemFields.js:141` (`oneOf` gains `'royal'`)
- Modify: `src/travel/wagonUpkeep.js:28` (`KIND_WEAR.royal = 0.6`)
- Modify: `src/travel/wagonSeats.js:9` (`MAX_SEATS = 6`), `src/world/wagonModels.js:243` (`seatsFor`: six positions,
  the 4 existing plus `[-x, 2.3, 90]`, `[x, 2.3, -90]` scaled to the royal bed in Task 3)
- Modify: `src/net/wire.js` (`PARK_WAGON_KINDS_MAX = 3`, `RELAY_VERSION = 'world283'` with a bump comment,
  `ROYAL_RELAY_MIN = 283`, `relaySupportsRoyal(v)`), `server/src/relay.js` if it restates the version
- Modify every `=== 'caravan'` / `!== 'caravan'` that means "has a room" to `WAGON_KINDS[k].enterable`:
  `src/travel/caravanVisit.js:16,20`, `src/net/caravanVisitLink.js:12`, `src/systems/naval/seasWorld.js:289`,
  `src/systems/naval/csaRuntimeWorld.js:284`, `src/travel/horseCartPool.js:429`, `src/world/wagonModels.js:230,252`,
  `src/travel/wagonLooks.js:61,71`. `src/travel/caravanRoom.js` keeps its descriptor kind `'caravan'`.
- Test: `tools/royalWagon.test.mjs`

**Interfaces:**
- Consumes: nothing from Task 1 except the file.
- Produces:
  - `WAGON_KINDS.royal = { key: 'royal', name: 'Royal Wagon', kg: 2500, value: 100000, floor: 100000, hitch: <from
    Task 3, start 8.4>, seats: 6, enterable: true, icon: 112493, rank: 3, horses: 2 }`.
  - `newWagonItem('royal')` returns the item with `bound: true`.
  - `hasWagonRoom(kind: string): boolean` in `wagonKinds.js`.
  - `relaySupportsRoyal(v: string): boolean`.

- [ ] **Step 1: Write the failing tests**

```js
test('royal is the fourth kind, code 3, bound, with six seats and a room', () => {
  assert.equal(wagonKindCode('royal'), 3);
  assert.equal(wagonKindOfCode(3), 'royal');
  const it = newWagonItem('royal');
  assert.equal(it.bound, true);
  assert.equal(isBound(it), true);
  assert.equal(hasWagonRoom('royal'), true);
  assert.equal(hasWagonRoom('openWagon'), false);
  assert.equal(seatsFor('royal').length, 6);
});
test('a royal wagon item passes item law and has the wagon worth ceiling', () => {
  const it = newWagonItem('royal');
  assert.deepEqual(itemFindings(it).filter((f) => f !== 'bound'), []);
  assert.ok(worthCeiling(it) >= 400_000);
});
test('a bound royal wagon is refused by trade, market and vault', () => {
  const it = newWagonItem('royal');
  assert.ok(tradeRefusal(it));
  assert.equal(tradeableRecord({ ...it }), false);
});
test('park words carry kind 3 and six riders on world283', () => {
  assert.ok(validParkData({ /* a park word built by horseCartPool's parkWord with model 'royal' */ }));
  assert.ok(validPassengers(new Array(6).fill(0).map((_, i) => `acct${i}`)));
  assert.equal(relaySupportsRoyal('world282'), false);
  assert.equal(relaySupportsRoyal('world283'), true);
});
```

Build the park-word fixture with the same helper `horseCartPool.js:1264` uses (`parkWord`), not by hand.

- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the kind and every listed edit. For the stable sale (`wagonSoldWhole`, `wagonUpkeep.js:124`)
  and the yard buy-back (`yardBuysItem`), refuse a bound wagon with `BOUND_TEXT` from `itemBound.js`; add a test line
  for each to the test above.
- [ ] **Step 4: Run** the tests, then `node --test tools/onlineFrames.test.mjs tools/engineClient.test.mjs`. Expected:
  PASS (no wagon or wire regressions).
- [ ] **Step 5: Commit** `feat(royal-wagon): the royal kind, bound, six seats, rooms by flag`.

---

### Task 3: The royal model, built from scratch

**Files:**
- Create: `tools/bakeRoyalWagon.mjs` (builds the model with `MeshBench`, `box`, `prism` from `src/world/galleonMesh.js`
  and writes `src/assets/wagons/royal.json` in the same shape `tools/bakeWagons.mjs` writes: `{ bake, source, sha256,
  creator, wagon: 'royal', frame, parts: [{ role, object, positions, polygons, material, triangles, triangleOf, split,
  origin }] }`, with `source: 'procedural'`)
- Create: `src/assets/wagons/royal.json` (generated)
- Modify: `src/world/wagonModels.js` (`WAGON_MODEL_URLS.royal`, `MEASURED.royal`, a `royal` branch in `wagonFaceSkin`)
- Modify: `src/world/wagonArt.js:65-66,368-369`, `src/travel/wagonLooks.js:9` (`WAGON_OUTSIDE_LOOKS.royal`)
- Test: `tools/royalWagon.test.mjs`

**Interfaces:**
- Produces: `MEASURED.royal = { axleY, floorY, innerX, sideX, bedZ, frontZ, frontAxle, rearZ, endTopY, bench }` (same keys
  as `MEASURED.caravan`), a baked JSON whose roles are exactly those `wagonGeometry` reads (`body`, `bench`, `step`,
  `axleRear`, `axleFront`, four `wheel*`) plus decoration roles `trim`, `canopy`, `banner*` and `orrery`, which
  `wagonGeometry` must accept as body-attached.

The look, a coach rather than a cart: about 7.6 m long and 2.9 m wide over the wheels; a closed cabin with a domed
roof, arched windows on each side and a rear door; tall red-spoked rear wheels larger than the front pair; a raised
driver's box with a footboard; gilded mouldings along the roofline and the cabin's corners; two short banner poles at
the rear corners; and a small brass orrery (two crossed rings around a red bead) on the roof's crown, echoing the
Orrery Heart. Six seats: four on the bed rails beside the cabin, two on the roof behind the orrery.

- [ ] **Step 1: Write the failing test**: `royal.json` loads, `wagonGeometry(bake)` accepts it, its wheel boxes touch
  `y = 0`, `doorFor('royal')` is at the rear inside the body's z range, `seatsFor('royal')` lie within `sideX` and above
  `floorY`, and `rigLengthOf('royal')` is finite.
- [ ] **Step 2: Run** it. Expected: FAIL (no `royal.json`).
- [ ] **Step 3: Write `bakeRoyalWagon.mjs`** and run `node tools/bakeRoyalWagon.mjs`. Set `MEASURED.royal` from the
  numbers the bake prints, and `WAGON_KINDS.royal.hitch` to its measured hitch.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Make a preview for the owner**: a three-quarter and a side picture through the game's own wagon renderer
  (the `run` skill, or a `tools/royalWagonProbe.mjs` with Playwright at deviceScaleFactor 2, hitched to two horses).
  Send the pictures to the owner and wait for their word on the look before Task 4.
- [ ] **Step 6: Commit** `feat(royal-wagon): the royal coach model`.

---

### Task 4: The yard sells it in regional capitals

**Files:**
- Modify: `src/world/merchantYards/merchantYards.js:60` (`yardStock(kind, { mapId, day, online, owned, priced,
  capital, registered, royalRelay })`)
- Modify: `src/world/merchantYards/merchantYardModels.js:22` (a fourth display slot), `merchantYardsHost.js:29`
  (`WAGON_SHOW_LINE.royal`)
- Modify: `src/scenes/worldModes.js:3839` (`openYardCounter` passes `capital: hubAtMapId(regionHubs, mapId) != null`,
  `registered: storedSession(appStorage())?.kind === 'linked'`, `royalRelay: relaySupportsRoyal(<relay version>)`)
- Test: `tools/royalWagon.test.mjs`

**Interfaces:**
- Produces: `royalOnSale({ online, capital, registered, royalRelay }): boolean` in `merchantYards.js`
  (`royalRuns() && online && capital && registered && royalRelay`).

- [ ] **Step 1: Write the failing tests**: the transport stock holds `royal` only when every flag is true; a hamlet,
  a guest, an offline page, a relay at `world282` or the switch off each drop it; the other three kinds are unchanged.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement.** Read the relay version where `relaySupportsEngine` is read on the client.
- [ ] **Step 4: Run** the tests and `node tools/worldBudgetCheck.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(royal-wagon): sold at the yards of regional capitals`.

---

### Task 5: Account tiers, the tier sale and the homing stamp

**Files:**
- Create: `server-account/migrations/0232_royal_wagon.sql`: `royal_wagon(account TEXT PRIMARY KEY REFERENCES
  players(id) ON DELETE CASCADE, speed INT NOT NULL DEFAULT 0, security INT NOT NULL DEFAULT 0, homing INT NOT NULL
  DEFAULT 0, homing_at INT NOT NULL DEFAULT 0)`.
- Create: `server-account/src/royalWagon.js`
- Modify: `server-account/src/routes/playRoutes.js` (three routes beside `/v1/engine/*`), `server-account/src/service.js`
  (`ROUTES`, `ACCOUNT_VERSION = 'acct206'` with a changelog line)
- Test: `tools/royalWagonServer.test.mjs`

**Interfaces:**
- Consumes: Task 1's `nextTierCost`, `validTiers`, `homingCooldownMs`, `ROYAL_MAX`.
- Produces:
  - `royalOf(ctx, playerId) → { tiers: {speed, security, homing}, cinders, hearts, homingAt }`.
  - `buyRoyalTier(ctx, player, { track, from, character, realm }) → { ok: true, tiers, cinders, hearts, realm: { seq } }
    | { ok: false, why: 'guest' | 'realm-only' | 'max' | 'stale' | 'short-gold' | 'short-cinders' | 'short-hearts' }`.
  - `useHoming(ctx, player) → { ok: true, at, readyAt } | { ok: false, why: 'guest' | 'no-tier' | 'cooldown', readyAt }`.
  - Routes: `GET /v1/wagon/royal`, `POST /v1/wagon/royal/buy`, `POST /v1/wagon/royal/homing`.

`buyRoyalTier` follows `realmClaim` in `server-account/src/homes.js:46`: `realmActFirst`, then
`prepareRealmRecord(ctx, player.id, at, (save) => payFromSave(save, cost.gold) ? null : 'short-gold')`, then one
`db.batch([...prep.steps, <upsert royal_wagon SET track = from + 1 WHERE track = from>, <UPDATE engine_cinders SET
cinders = cinders - ?, hearts = hearts - ? WHERE account = ? AND cinders >= ? AND hearts >= ?>, mustChange(db)])`.
Check cinders and hearts before preparing the save so the refusal names what is short; the guarded statements keep the
batch honest if they change in between. A refusal drops the prepared blob as `realmClaim` does.

- [ ] **Step 1: Write the failing tests** with `d1Sqlite()`, `seedPlayer` and the save fixture of
  `tools/tavernServiceServer.test.mjs:12-50`:

```js
test('a tier costs gold from the save and cinders from the account, once', async () => {
  // seed: engine_cinders 100 cinders, save with 25,000 gold
  const r = await buyRoyalTier(ctx, player, { track: 'speed', from: 0, character, realm: at });
  assert.equal(r.ok, true);
  assert.equal(r.tiers.speed, 1);
  assert.equal(goldInSave(), 5_000);
  assert.equal(cindersRow().cinders, 40);
  const again = await buyRoyalTier(ctx, player, { track: 'speed', from: 0, character, realm: next(at) });
  assert.deepEqual([again.ok, again.why], [false, 'stale']);
  assert.equal(cindersRow().cinders, 40);
});
test('short gold spends no cinders; short cinders spends no gold', async () => { /* both directions */ });
test('hearts are needed from Security 8', async () => { /* from 7 with 0 hearts → short-hearts */ });
test('a guest is refused and the max tier is refused', async () => { /* why: guest, why: max */ });
test('homing stamps the cooldown of the account tier', async () => {
  // homing tier 1 at nowS = 1000 → ok, readyAt = 1000 + 21600; again at 2000 → cooldown, readyAt unchanged
});
test('homing with no tier is refused', async () => { /* why: no-tier */ });
```

- [ ] **Step 2: Run** `node --test tools/royalWagonServer.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the migration, module and routes.
- [ ] **Step 4: Run** the tests and `node tools/routesCheck.mjs`. Expected: PASS, no missing route.
- [ ] **Step 5: Try the real service** (GUIDE "Test a server feature against the real service"): start both servers on
  a scratch `BUNNYFALL_DATA`, make a guest, call `GET /v1/wagon/royal`, expect `{ ok: false, why: 'guest' }` or zeros.
- [ ] **Step 6: Commit** `feat(royal-wagon): account tiers, tier sale and homing stamp`.

---

### Task 6: Client API and the royal state

**Files:**
- Modify: `src/net/accountClient.js` (beside `accountEngine` at `:1298`: `readRoyal(io)`, `buyRoyalTier(io, body)`,
  `useHoming(io)`, an `accountRoyal({ fetch, storage })` group, words for each refusal in `ROYAL_TEXT`)
- Create: `src/systems/royalWagon/royalState.js`
- Test: `tools/royalWagon.test.mjs`

**Interfaces:**
- Produces `createRoyalState({ api, online, registered, now })` with:
  - `tiers(): { speed, security, homing }`: the last known tiers, synchronous, all 0 offline, for guests or with the
    switch off. Safe to call every frame.
  - `refresh(): Promise<void>`: re-reads; retries every 30 s on failure, like `engineRewards.js`.
  - `adopt(answer)`: takes the tiers and balance out of a buy or homing answer.
  - `balance(): { cinders, hearts } | null`, `homingReadyAt(): number`.

- [ ] **Step 1: Write the failing tests** with a stubbed `api`: offline gives zeros without calling the api; a read
  fills `tiers()`; `adopt` of a buy answer updates `tiers()` without a new read; a failed read keeps the old tiers.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement**, modelled on `src/systems/engineFall/engineRewards.js`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(royal-wagon): client api and royal state`.

---

### Task 7: The Star Reader and the star menu

**Files:**
- Modify: `src/travel/caravanRoom.js` (`readCaravanRoom` accepts any `hasWagonRoom` kind; `caravanRoomBlock(enter,
  lantern, extras)` takes extra records; a `STAR_READER_FLAT` record for the royal room; room size from the wagon's
  `MEASURED` so the royal room fits its body)
- Modify: `src/world/caravanRoomModel.js:33` (`caravanRoomModel({ records, dims })`, `dims` defaulting to `CARAVAN_ROOM`)
- Modify: `src/travel/caravanRoomHost.js` (pass the kind; serve the reader model)
- Create: `src/ui/starMenuWindow.js` (the Broker skin pattern of `src/ui/nyxWindow.js`)
- Create: `src/systems/royalWagon/royalWagonHost.js` (opens the menu when the reader is pressed, buys through the realm)
- Modify: `src/scenes/world.js` (one line: `createRoyalWagonHost({...})`, passing the account api and `realm`)
- Test: `tools/royalWagon.test.mjs`

**Interfaces:**
- Consumes: Task 1 law, Task 6 state, `realm.act` (`src/saves/realmSaves.js:794` via the same seam
  `buyOnlineHome` in `src/homes/onlineHomes.js:529` uses).
- Produces:
  - `starMenuRows(tiers, balance, purse): Array<{ track, title, now, next, cost, buy: 'ok' | 'max' | 'short-gold' |
    'short-cinders' | 'short-hearts' | 'locked' }>`, pure, in `starMenuWindow.js`. The Star gates row is always
    `locked` with the words "Opens at Security 6 and Homing star 3" (or "Coming later" once `gatesOpen`).
  - `createStarMenu(deps)`: `{ purse(), rows(), buy(track) => Promise<{ ok, text }>, onClose? }`.

- [ ] **Step 1: Write the failing tests** for `starMenuRows`: costs and effects for tier 0 and a mid tier, `max` at the
  top, each short reason, the gates row locked in both states, and the royal room block holding the reader record
  (`caravanRoomBlock` with the royal kind).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the room changes, the window and the host. A buy calls `realm.act({ reserve:
  walletReserve(...).reserve, apply, call: (at) => api.buyRoyalTier({ track, from, character, realm: at }) })`, then
  `state.adopt(answer)`.
- [ ] **Step 4: Run** the tests, `node tools/worldBudgetCheck.mjs`, `node tools/l10nExtract.mjs`. Expected: PASS.
- [ ] **Step 5: Play it**: with `royalWagon: true` locally, buy the wagon at Daggerfall's yard, park it, walk in,
  press the reader, buy Speed 1 with seeded cinders; the menu shows Speed 1 and the purse drops 20,000. Put the switch
  back to `false`.
- [ ] **Step 6: Commit** `feat(royal-wagon): Star Reader and star menu`.

---

### Task 8: Speed, Security and the Homing star in play

**Files:**
- Modify: `src/systems/upkeep/upkeepRuntime.js:114-124` (Cart branch: `k *= royalSpeedMult(tiers.speed)` when the
  active wagon is `royal`)
- Modify: `src/travel/travelOptions.js` (`avoidEncounterChance(luck, stealth, maxAvoidChance, bonus = 0)` adds `bonus`
  and raises the cap by it, never above 100; `attemptAvoidEncounter` reads `deps.royalAvoid?.()` for the bonus and adds
  its `safeS` to `IGNORE_ENCOUNTERS_SECONDS`)
- Modify: `src/scenes/world.js:4604-4660` (one dep: `royalAvoid: () => royalAvoidNow()`)
- Create: `src/systems/royalWagon/homingStar.js`
- Modify: `src/systems/royalWagon/royalWagonHost.js` (`royalAvoidNow`, and creates the homing star)
- Modify: `src/ui/travelMapWindow.js` (a "Homing star" button, shown when `tiers.homing > 0`, with its cooldown)
- Test: `tools/royalWagon.test.mjs`

**Interfaces:**
- Consumes: Task 1 law, Task 6 state, `portalHoldNow` (`src/travel/travelMapWorld.js:50`), `eventGroundAt`,
  `parkedCaravanAt` (`src/travel/caravanRoomHost.js:30`), the Recall landing (`recallToAnchor`, `makeAnchor` in
  `src/travel/teleportAnchor.js:25`).
- Produces:
  - `royalAvoidNow()`: `royalAvoid(tiers.security)` when the wagon goes on the journey (`wagonGoesOnJourney()`) and the
    active kind is `royal`, else zeros. Lives in `royalWagonHost.js`.
  - `homingRefusal({ hold, inEvent, park, kind, tier, readyAt, now }): string | null`, pure: the `portalHold` reason,
    then `event`, `no-wagon` (no park, not `Deployed`, or kind not `royal`), `no-tier`, `cooldown`.
  - `createHomingStar(deps)`: `{ ready(): boolean, use(): Promise<{ ok, text }> }`. `use` checks `homingRefusal`,
    calls `api.useHoming()`, and only on `ok` lands the player beside the wagon's door (`hcc.parkedDoor()`) by the
    Recall pattern.

- [ ] **Step 1: Write the failing tests**:

```js
test('avoid chance adds the security bonus and lifts its cap', () => {
  assert.equal(avoidEncounterChance(70, 70, 95, 0), 90);
  assert.equal(avoidEncounterChance(80, 80, 95, 0), 95);
  assert.equal(avoidEncounterChance(80, 80, 95, 20), 100);
  assert.equal(avoidEncounterChance(60, 60, 95, 40), 100);
});
test('homing refuses in order and asks nothing of the server when refused', () => {
  const ok = { hold: null, inEvent: false, park: { Mode: WAGON_MODE.Deployed }, kind: 'royal', tier: 1, readyAt: 0, now: 1 };
  assert.equal(homingRefusal(ok), null);
  assert.equal(homingRefusal({ ...ok, hold: 'enemies' }), 'enemies');
  assert.equal(homingRefusal({ ...ok, inEvent: true }), 'event');
  assert.equal(homingRefusal({ ...ok, kind: 'openWagon' }), 'no-wagon');
  assert.equal(homingRefusal({ ...ok, park: { Mode: WAGON_MODE.FollowingPlayer } }), 'no-wagon');
  assert.equal(homingRefusal({ ...ok, tier: 0 }), 'no-tier');
  assert.equal(homingRefusal({ ...ok, readyAt: 5 }), 'cooldown');
});
test('a refused homing never calls useHoming', async () => { /* createHomingStar with a spy api */ });
test('ride scale grows with Speed only for the royal kind', () => { /* rideScale with royal vs caravan */ });
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Offline, guests and the switch off all read tier 0, so nothing changes for them.
- [ ] **Step 4: Run** the tests and `node tools/worldBudgetCheck.mjs`. Expected: PASS.
- [ ] **Step 5: Play it**: with Homing 1, park the wagon, ride 2 km away, press the Homing star: you stand at the
  wagon's door; pressing again shows the cooldown. Then try it with an enemy near (refused).
- [ ] **Step 6: Commit** `feat(royal-wagon): speed, security and the homing star`.

---

### Task 9: Homing star tier 4: the party comes along

**Files:**
- Modify: `src/party/partyTravelLaw.js` (`TRIP_HOMING = 8` beside `TRIP_SHIP = 4`; `tripAskRows` words for it:
  "<leader> calls the homing star to their Royal Wagon. Come along?")
- Modify: `src/party/partyTravel.js` (a homing trip skips the fare and lands members by `besideLandingOf` around the
  leader's arrival)
- Modify: `src/systems/royalWagon/homingStar.js` (at tier 4+ with a party, `use()` first asks the party through the
  trip round, waits up to `PARTY_READY_TIMEOUT_MS`, then goes with whoever accepted)
- Test: `tools/royalWagon.test.mjs`

**Interfaces:**
- Consumes: `createPartyTravel(host)`, `tripBits`/`tripOptionsOf`, `besideLandingOf`.
- Produces: `tripOptionsOf(TRIP_HOMING).homing === true`.

The members' teleport is free and uses no cooldown of their own; each member's client still checks its own
`portalHold` and refuses for itself with words.

- [ ] **Step 1: Write the failing tests**: the bit survives `tripBits`/`tripOptionsOf`; a homing ask costs no fare
  (`fareText`); below tier 4 `use()` never opens a trip round; a member who declines stays.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Play it** with two browser tabs on a local relay, both in one party.
- [ ] **Step 6: Commit** `feat(royal-wagon): the homing star brings the party at tier 4`.

---

### Task 10: Words, cards, changelog and the check

**Files:**
- Create: `tools/codex/cards/royal-wagon.md` (the kind, the account tiers, the routes, the trust split: tiers on the
  account service, effects judged by the client)
- Modify: `docs/GUIDE.md` (one row in "Where Bunnyfall's own things live"), `CHANGELOG.md` (one plain-words line,
  noting it is switched off until tried), `locales/en/Port_Strings.csv` (via `node tools/l10nExtract.mjs`)

- [ ] **Step 1:** Write the card (`<= 250` words) and run `npm run codex:check`. Expected: PASS.
- [ ] **Step 2:** Run `npm run codex -- diff main HEAD`; update every impacted card it lists (wagon kinds, caravan room,
  travel options, merchant yards).
- [ ] **Step 3:** Run `npm run check` and every `tools/royalWagon*.test.mjs` and `tools/engine*.test.mjs`. Expected:
  all pass.
- [ ] **Step 4:** Wrangler dry runs for both services (`docs/GUIDE.md`, "Shipping" step 3). Expected: no errors.
- [ ] **Step 5: Commit** `docs(royal-wagon): card, guide and changelog`, push `feat/royal-wagon`, and ask the owner
  before opening the PR (base: `feat/royal-wagon-engine-fall` while #336 is open, else `main`).

---

### Task 11: Security lowers overland hold-ups (after PR #324 is merged)

Do this task only once `src/trade/overland/` is in the base (merge `main` into `feat/royal-wagon` first).

**Files:**
- Modify: `src/trade/overland/roadDanger.js:42` (`rollHoldUp({ ..., factor = 1 })`, `chance *= factor`)
- Modify: `src/trade/overland/holdUpHost.js:146` (`factor: deps.royalHoldUp?.() ?? 1`)
- Modify: the `createHoldUpHost` wiring (one dep: `royalHoldUp: () => royalHoldUpNow()`, which is
  `royalHoldUpFactor(tiers.security)` when the active kind is `royal`, else 1)
- Test: the overland trade test file for `rollHoldUp`

- [ ] **Step 1: Write the failing test**: with crates aboard, the gap passed and `rand = () => 0.07`, danger 3
  (chance 0.12) holds up with `factor: 1` and not with `factor: 0.4` (Security 10, chance 0.048); with no `factor` the
  old behaviour holds. Also assert no file in `src/trade/overland/` names a wagon kind, so the Royal Wagon counts as a
  trade wagon as the spec asks.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(royal-wagon): security lowers overland hold-ups`.
