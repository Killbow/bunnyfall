# Merchant's Counter, Phase C Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A market stall rented at the Wagon Yard and set down outdoors in a town for 3 real hours. It is a new kind of
trader that other players and town patrons buy from. Its owner can run the Phase A haggling shift behind it, on their
best home shop's cap and experience.

**Architecture:** A pure law module (`src/net/counterStallLaw.js`) holds the fees, the timings, the spacing and reach
rules, the service's market day and the stall's crowd inputs. A new `counter_stalls` table holds each stall. A new
route, `/v1/counter/stall`, rents, places, renews, reprices and packs a stall, and answers "stalls near". A stall's
listings are ordinary trader listings whose `vendor_id` is the stall id, and whose `expires_at` is the stall's rental
end, so the existing settle path returns unsold goods to the bank. One helper, `vendorAt`, answers "which trader is
this, and does it stand". The trader page, buying, listing, patrons and the counter shift ask it instead of joining
`home_decor` themselves. On the client:
- a Wagon Yard row
- a placement ghost
- a procedural stall prop
- stalls loaded "near", the way camps are
- a kit window for the owner
- the existing single-trader page for visitors
- the existing counter window for the shift, with townsfolk walking up through the street

**Tech Stack:** Plain ES modules (`// @ts-check`), a Workers-style service on D1/SQLite run by wrangler's local runtime,
`node --test` with the in-memory `node:sqlite` D1 shim of `tools/counterServer.test.mjs`, kit windows
(`src/ui/kit/kit.js`), and Playwright probes against Vite's dev server.

**Spec:** `docs/archive/superpowers/specs/2026-12-03-merchant-counter-phase-c-design.md`. It builds on the Phase A and Phase B
specs in the same folder; Phases A and B are built on this branch.

## Global Constraints

**Switch, fees and timings**
- Everything stays behind `merchantCounter` (`counterRuns()`). When it is off: no yard row, no stalls drawn, and
  every `/v1/counter/stall` op except `near` and `read` answers `counter-off`.
- Fee by the town's band (client-supplied): Booming 2,000, Thriving 1,500, Steady 1,000, Struggling 600,
  Destitute 300 gold. Any other band is refused (`stall-bad`).
- The fee is paid from the character's purse when the stall is **set down** (and on renewal), never at renting. It is
  recorded in `counter_spends` with `what = 'stall'` and `item = 'place'` or `'renew'`.
- Renting gives a hold: the stall must be set down within **600 s**, or the hold lapses and nothing is paid.
- Rental: **3 real hours** (10,800 s) from setting down. Renewing adds 10,800 s to the end, at that day's band fee,
  only while `until + 10,800 − now ≤ 21,600` (at most 6 hours ahead).
- **One stall per account** (held or standing), enforced by a unique partial index.

**Placement and standing**
- Outdoors in a town. The client checks the ground: inside the town's location rect, not inside a building
  footprint, at least **4 m** from any door, not on water.
- The service checks three things:
  - the checkpointed save is outdoors (`interior` null, `locationKey === 'world'`)
  - the spot is within **6 m** of the checkpointed position
  - the spot is at least **8 m** from every standing stall
- The service trusts the client's map id, region and band for the spot. This is the small-server trust model, as for
  NPC identities: a tampered client can at most pay a cheaper fee.
- "Standing at the stall": every place, renew, reprice and stocking act checkpoints first (`realmGoldAct`). The service
  then checks that the checkpointed position is within 6 m of the stall. Taking an item back (existing
  `/v1/market/cancel`) and packing up are not position-gated: both only send goods to a bank claim.
- Save to tile frame: `px = world.pixel.x`, `py = world.pixel.y`,
  `at = [(nativeX − px·32768)/40, y, (nativeZ − (499 − py)·32768)/40]`. This is the camp frame: 32,768 native units
  are 819.2 m. Distances ignore `y` (`campDistance`).

**Stock and buyers**
- Stall id `cstall-` + 16 hex. This fits `DECOR_ID_RE`, so `vendorOf` is unchanged. `vendor_map` is the town's map id.
- The stall belongs to the character who set it down. Only that character stocks it, reprices it or runs its shift.
- Up to **12** listings per stall. They count toward the account's trader limit (`vendorStockMaxOf`). They are listed
  with `expires_at = stall.until`, and renewing moves them to the new end.
- When the rental ends, or on an early pack-up, `until` (and every open listing's `expires_at`) becomes the end.
  The existing settle path then returns unsold items as `market_deliveries` `'returned'`. Takings are already in
  `market_gold`.
- Stalls are never on the region's Traders board or in trader search. Only "stalls near", the owner's trader list
  and the single-trader page show them.
- Patrons buy from a standing stall through the existing reckoning, at the existing caps. A stall's patron rows carry
  `building_key = 0`. The cron's town list includes towns where only stalls stand.

**The crowd and the shop**
- Crowd at a stall: noble weight ×1.5 for Booming and Thriving, ×1 for Steady, ×0.5 for Struggling and Destitute.
- On market day: +2 customers and +5 budget points.
- Market day = `marketDay({ mapId }, day, null)` with `day = floor(skyClassicMinutes(nowS·1000) / 1440)`. It is
  computed by the service.
- Customers at a stall: 6 (8 on market day). No clientele and no sign effects. No upgrades or flex.
- A stall shift uses the account's **best home shop**: the highest level, ties to the most experience, then the lowest
  (map, building). It uses that shop's cap (`counterDayCap(level)`), and its sales add experience to that house within
  250 per day.
- With no house: level 1, a 50,000 cap, and no experience.
- These are the same as at home: the ledger, titles, auras, League reputation, the streak bonus, one shift per account
  and the 600 s cooldown. Home shifts are unchanged.

**Repo rules**
- New route `/v1/counter/stall` goes in `ROUTES` (`server-account/src/service.js`) and in `index.js`. Bump
  `ACCOUNT_VERSION` `acct209` → `acct210` in `service.js` and `selfhost/accounts.toml`. Migration
  `0252_counter_stalls.sql`.
- Windows are built from the kit with `var(--ui-*)` tokens and never branch on the theme (`node tools/uiCheck.mjs`).
  Host files stay small (`node tools/worldBudgetCheck.mjs`). New refusal words go in
  `src/trade/counter/counterWords.js`.
- Tests go in `tools/counter*.test.mjs`. `npm run check` passes at the end of every task that touches `src/` or
  `server-account/`.

## Review Focus

1. **A rental runs out while the owner is offline with items still on the stall.** The items come back as
   `'returned'` claims at the bank on the owner's next market act. Takings stay in `market_gold`. The stall leaves
   "near" and no one can buy from it. Tested in Task 3.
2. **A place or renew request sent twice (a lost answer, a double click).** The fee is taken once, and the second
   answer replays the first from `counter_spends`. Tested in Task 2.
3. **A second character, or a second tab, of the same account rents while a stall is held or standing.** The request
   is refused `stall-have`, even when both arrive at once. Tested in Task 2.
4. **A stall shift on an account with no house.** It opens with a 50,000 cap, sells, adds no experience anywhere and
   never errors. Tested in Task 4.
5. **The owner walks more than 6 m from the stall.** Stocking, repricing and the shift's paying ops are refused
   (`stall-place` / `counter-place`). Taking an item back still works. Tested in Tasks 3 and 4.

---

### Task 1: Stall law and the draw's stall inputs

**Files:**
- Create: `src/net/counterStallLaw.js`
- Modify: `src/net/counterLaw.js` (`dealCustomer`'s `shop` gains `budget` and `noble`)
- Test: `tools/counterStallLaw.test.mjs`; extend `tools/counterLaw.test.mjs`

**Interfaces:**
- Consumes: `campPixelOk`, `campAtOf`, `campDistance` (`src/net/campLaw.js`); `skyClassicMinutes`
  (`src/net/skyLaw.js`); `lwSeed` (`src/systems/livingWorld/seed.js`); `counterLevelOf`, `counterDayCap`
  (`src/net/counterShopLaw.js`).
- Produces (all exported from `counterStallLaw.js`):
  - Constants:
    - `STALL_FEES` (frozen band → gold)
    - `STALL_RENT_S = 10800`, `STALL_AHEAD_S = 21600`, `STALL_HOLD_S = 600`
    - `STALL_GAP_M = 8`, `STALL_DOOR_M = 4`, `STALL_REACH_M = 6`
    - `STALL_SLOTS = 12`, `STALL_CUSTOMERS = 6`, `STALL_MARKET_CUSTOMERS = 2`, `STALL_MARKET_BUDGET = 5`
    - `STALL_NOBLE` (frozen band → weight)
    - `STALL_ID_RE = /^cstall-[0-9a-f]{16}$/`
  - `isStallId(id: unknown) → boolean`
  - `stallFeeOf(band: unknown) → number | null`
  - `stallMarketDay(mapId: number, nowS: number) → boolean`
  - `stallDrawOf(band: string, marketDay: boolean) → { customers: number, budget: number, noble: number }`
  - `stallBestShop(houses: { map: number, building: number, xp: number }[]) → { map, building, xp } | null`
  - `stallRenewRefusal(until: number, nowS: number) → null | 'stall-gone' | 'stall-ahead'`
  - `stallSpotOf(raw) → { px, py, at: [x, y, z], yaw } | null`: pixel by `campPixelOk`, `at` by `campAtOf`, finite
    `yaw` (default 0).
  - `stallSpotOfWorld(world) → { px, py, at } | null`: the Global Constraints formula; null when the pixel or the
    natives are missing or out of range.
  - `stallReaches(spot, stall) → boolean`: `campDistance ≤ STALL_REACH_M`.
  - `stallTooNear(spot, others: { px, py, at }[]) → boolean`: any `campDistance < STALL_GAP_M`.
  - `stallGroundRefusal({ inTown, inBuilding, doorM, water }) → null | 'stall-town' | 'stall-building' | 'stall-door' | 'stall-water'`
    (the client's ghost; checked in that order).
  - `stallOf(raw) → { id, map, region, owner, mine, px, py, at, yaw, until } | null`: sanitizes a service row for the
    client.
- `dealCustomer` keeps its signature. `shop` may now carry `budget` (integer, clamped 0..10, default 0; added to the
  budget before its clamp) and `noble` (clamped 0.25..2, default 1; multiplies the noble kind's weight).

- [ ] **Step 1: Write the failing tests** in `tools/counterStallLaw.test.mjs`:
  - `stall fees follow the band`:
    - `stallFeeOf('Booming') === 2000`, `'Thriving'` 1500, `'Steady'` 1000, `'Struggling'` 600, `'Destitute'` 300
    - `stallFeeOf('Rich') === null`, `stallFeeOf(undefined) === null`
  - `stall ids fit vendorOf`:
    - `isStallId('cstall-0123456789abcdef')` is true; `'cstall-XYZ'` and `'stall1'` are false
    - `vendorOf({ map: 5, id: 'cstall-0123456789abcdef' })` is not null
  - `the service's market day is the plain weekly one`: for maps `[1, 77, 1001, 4242, 123456]` and 60 consecutive
    `nowS` days, `stallMarketDay(map, nowS)` equals `marketDay({ mapId: map }, Math.floor(skyClassicMinutes(nowS * 1000) / 1440), null)`
    imported from `src/systems/livingWorld/trips.js`. Each map has exactly one market day in any 7 consecutive
    classic days.
  - `the crowd follows the band and market day`:
    - `stallDrawOf('Booming', false)` deep-equals `{ customers: 6, budget: 0, noble: 1.5 }`
    - `stallDrawOf('Destitute', true)` deep-equals `{ customers: 8, budget: 5, noble: 0.5 }`
    - `stallDrawOf('Steady', true).noble === 1`
  - `the best shop is the highest level, then the most experience`:
    - `stallBestShop([{map:1,building:1,xp:1800},{map:2,building:2,xp:1700},{map:3,building:3,xp:5300}])` returns the
      map-3 house
    - with two level-2 houses at 1800 and 2000 xp it returns the 2000 one
    - `stallBestShop([])` is null
  - `renewing reaches at most six hours ahead`:
    - `stallRenewRefusal(NOW + 10800, NOW) === null`
    - `stallRenewRefusal(NOW + 10801, NOW) === 'stall-ahead'`
    - `stallRenewRefusal(NOW, NOW) === 'stall-gone'`
  - `the checkpoint converts into the camp frame`: `stallSpotOfWorld({ pixel: { x: 10, y: 20 }, nativeX: 10*32768 + 400, nativeZ: (499-20)*32768 + 800, y: 3 })`
    deep-equals `{ px: 10, py: 20, at: [10, 3, 20] }`. It returns null with `pixel` missing.
  - `reach and spacing`:
    - a spot 5.9 m away reaches; one 6.1 m away does not
    - `stallTooNear` is true at 7.9 m and false at 8.1 m, including across a pixel edge (`px` 10 at x 818 and `px` 11
      at x 2)
  - `the ghost refuses in order`:
    - `stallGroundRefusal({ inTown: false, inBuilding: true, doorM: 1, water: true }) === 'stall-town'`
    - `stallGroundRefusal({ inTown: true, inBuilding: false, doorM: 3.9, water: false }) === 'stall-door'`
    - all clear returns null

  In `tools/counterLaw.test.mjs`, add `stall inputs change nothing at home`:
  - the same bytes deal the identical customer for `shop: { clientele: 0, sign: false }` and
    `shop: { clientele: 0, sign: false, budget: 0, noble: 1 }`
  - with `budget: 5`, the budget is exactly 5 higher (below `COUNTER_PCT_MAX`) for bytes that draw the same kind
  - over 2,000 seeded deals, `noble: 1.5` deals more nobles than `noble: 0.5`

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tools/counterStallLaw.test.mjs tools/counterLaw.test.mjs`
Expected: FAIL (`counterStallLaw.js` not found; the new counterLaw case fails).

- [ ] **Step 3: Implement `src/net/counterStallLaw.js` and the two `shop` fields in `dealCustomer`**

`stallMarketDay` reimplements the plain branch of `marketDay`:
`(day + lwSeed(mapId >>> 0, 0x6d6b74) % 7) % 7 === 0`. It must not import `trips.js`, which pulls in client-only
modules; the test pins the two together.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tools/counterStallLaw.test.mjs tools/counter*.test.mjs`
Expected: all PASS (the 140 existing counter tests included).

- [ ] **Step 5: Commit**

```bash
git add src/net/counterStallLaw.js src/net/counterLaw.js tools/counterStallLaw.test.mjs tools/counterLaw.test.mjs
git commit -m "Counter C: stall law (fees, timings, spacing, market day, crowd)"
```

### Task 2: The stall table and `/v1/counter/stall`

**Files:**
- Create: `server-account/migrations/0252_counter_stalls.sql`, `server-account/src/counterStall.js`
- Modify: `server-account/src/service.js` (ROUTES, `ACCOUNT_VERSION`), `server-account/src/index.js`,
  `selfhost/accounts.toml`
- Test: `tools/counterStall.test.mjs` (reuse the D1 shim and fixture shape of `tools/counterServer.test.mjs`; the save
  gets `locationKey: 'world'`, `interior: null` and a `world` checkpoint)

**Interfaces:**
- Consumes: the Task 1 law; `realmActFirst`, `prepareRealmRecord`, `recordMovedOf`, `dropIfUnnamed`, `dropObjects`,
  `realmSaveTextOf`, `mustChange` (`realm.js`); `payFromSave` (`src/net/realmGoldLaw.js`); `listingFee`, `priceOk` as
  `market.js` uses them; and the `counter_spends` receipt pattern of `counterClerk.js` (`receiptOf`/`replayOf`).
- Produces:
  - The table:
    ```sql
    counter_stalls (id TEXT PRIMARY KEY, player TEXT NOT NULL, char_id TEXT NOT NULL, owner_name TEXT NOT NULL DEFAULT '',
      map_id INTEGER NOT NULL, region INTEGER NOT NULL, band TEXT NOT NULL,
      px INTEGER, py INTEGER, x REAL, y REAL, z REAL, yaw REAL NOT NULL DEFAULT 0,
      state TEXT NOT NULL CHECK (state IN ('held','up','down')),
      rented_at INTEGER NOT NULL, placed_at INTEGER, until INTEGER NOT NULL)
    ```
    - A unique partial index on `(player) WHERE state IN ('held','up')`.
    - Partial indexes on `(px, py)` and `(map_id)` `WHERE state = 'up'`.
    - For a held row, `until` is the hold's end.
  - `export async function counterStallAct(ctx, player, body, env)`, routed at `/v1/counter/stall`. Ops:

    | Op | Body | Does |
    |---|---|---|
    | `near` | `{ px, py }` | Standing stalls (`state = 'up' AND until > now`) within ±1 pixel, at most 60, as `stallOf` rows (`mine` set). |
    | `read` | `{ character }` | `{ stall: stallOf | null, held: { map, until } | null, stock: n }`. |
    | `rent` | `{ character, realm, map, region, band }` | Inserts a held row: new id, `until = now + 600`. No gold moves. A live held row in the same map is returned with `repeat: true`. |
    | `place` | `{ character, realm, txn, spot }` | The character's live held row becomes `'up'`, at the spot, `until = now + 10800`. Pays `stallFeeOf(row.band)`. |
    | `renew` | `{ character, realm, txn, band }` | `until += 10800`, `band` updated, and every open listing of the stall gets `expires_at = until`. Pays `stallFeeOf(band)`. |
    | `pack` | `{ character }` | Sets `state = 'down'`, `until = now`, and every open listing of the stall gets `expires_at = now`. |
    | `reprice` | `{ character, realm, listing, price }` | One open listing of the stall gets the new `price` and `fee = listingFee(price)`. |

  - Before `rent`, the route marks the account's lapsed rows `'down'` (`state IN ('held','up') AND until <= now`).
  - Paying ops (`place`, `renew`) work like the clerk's purchase:
    - `prepareRealmRecord` + `payFromSave(record, fee, row.region)`
    - one batch with a guard `UPDATE … WHERE id = ? AND state = ? AND until …` + `mustChange`
    - a `counter_spends` row `(what 'stall', item 'place'|'renew', map_id = row.map_id, gold = fee)` keyed by `txn`
    - a replay answers from the receipt
  - `place`, `renew` and `reprice` also check:
    - the checkpointed save is outdoors
    - `stallReaches(stallSpotOfWorld(save.world), spot-or-stall)`
    - for `place`: `!stallTooNear(spot, standing stalls within ±1 pixel)`
  - Refusals:
    - `stall-bad`: a malformed body
    - `stall-have`: the account already has a held or standing stall
    - `stall-unrented`: no live hold for this character
    - `stall-too-near`
    - `stall-place`: not outdoors or beyond 6 m
    - `stall-gone`: no standing stall
    - `stall-ahead`
    - `stall-not-yours`: another character's stall
    - `realm-gold`: the purse is short
    - `counter-off`

- [ ] **Step 1: Write the failing tests** in `tools/counterStall.test.mjs`:
  - `renting holds a stall for ten minutes and takes nothing`: after `rent`, a `held` row exists with
    `until = NOW + 600`, and the purse is unchanged. `place` at `NOW + 601` returns `stall-unrented` and takes no gold.
  - `setting down pays the band's fee once`:
    - a Thriving rent, then `place` 2 m from the checkpoint: the purse drops 1,500, the row is `'up'` with
      `until = NOW + 10800`, and one `counter_spends` row is `('stall','place',1500)`
    - re-sending the same `txn` returns the same answer with `replayed: true`, and the purse drops no further
  - `one stall per account`:
    - a second character of the same account renting gets `stall-have`
    - two `rent` calls from two characters in one tick leave exactly one held row (the unique index)
  - `a stall is set down within reach, outdoors, apart`:
    - `place` 7 m from the checkpoint gets `stall-place`
    - a save with `interior` set gets `stall-place`
    - a spot 7 m from another account's standing stall gets `stall-too-near`
    - a spot 9 m away succeeds
  - `renewing extends the stall and its stock`:
    - after `place`, a listing row with `vendor_id` = the stall and `expires_at = until`
    - `renew` with `'Struggling'` pays 600, moves both to `until + 10800`, and stores band `'Struggling'`
    - a second immediate `renew` gets `stall-ahead`
  - `packing up ends the stall`: after `pack`, the row is `'down'` with `until = NOW` and the listing's
    `expires_at = NOW`. `near` no longer lists it.
  - `near shows standing stalls only`: an `'up'` stall in a neighbouring pixel is listed, and a lapsed one
    (`until <= now`) or a held one is not. The owner's row has `mine: true`.
  - `reprice needs the stall's own listing and reach`:
    - a reprice of another seller's listing gets `stall-not-yours`
    - beyond 6 m it gets `stall-place`
    - within reach the price and fee change
  - `off means no stall work`: with `runs: () => false`, `rent` gets `counter-off` and `near` still answers.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tools/counterStall.test.mjs`
Expected: FAIL (`counterStall.js` not found).

- [ ] **Step 3: Write the migration, `counterStall.js`, and the route wiring** (ROUTES, `index.js`, both version strings)

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tools/counterStall.test.mjs tools/counter*.test.mjs && node tools/routesCheck.mjs`
Expected: all PASS; routesCheck lists `/v1/counter/stall`.

- [ ] **Step 5: Commit**

```bash
git add server-account/migrations/0252_counter_stalls.sql server-account/src/counterStall.js server-account/src/service.js server-account/src/index.js selfhost/accounts.toml tools/counterStall.test.mjs
git commit -m "Counter C: stall table and /v1/counter/stall (rent, place, renew, pack, reprice, near)"
```

### Task 3: A stall is a trader (list, buy, page, patrons, rental end)

**Files:**
- Create: `server-account/src/vendorStands.js`
- Modify:
  - `server-account/src/market.js`: `marketList`'s vendor branch and its INSERT guard; `marketBuy`'s stands check
  - `server-account/src/marketVendors.js`:
    - `marketVendor`, `marketMyVendors`, `vendorView`
    - `PATRON_TOWN_SQL`'s `bkey`
    - the cron town query in `reckonPatrons`
- Test: `tools/counterStallTrade.test.mjs`

**Interfaces:**
- Consumes: Task 2's table; `isStallId`, `stallReaches`, `stallSpotOfWorld`, `STALL_SLOTS` (Task 1).
- Produces:
  - `export async function vendorAt(db, vend: { map, id }, nowS) → null | { kind: 'home' | 'stall', map, id, player, char, region, buildingKey, owner, until: number | null, spot: { px, py, at } | null }`.
    - A home trader uses `VENDOR_STANDS_SQL`; its `buildingKey` is the house and `until` is null.
    - A stall needs `state = 'up' AND until > nowS`; its `buildingKey` is 0.
  - `export const STALL_STANDS_SQL`: the SQL fragment (binds `?1` map, `?2` id, and a now parameter) for a standing
    stall, for use inside INSERT guards.
  - `vendorView` adds `stall: { until, px, py, at }` for a stall vendor.
  - Listing to a stall (`/v1/market/list` with `vendor` = a stall) requires all of:
    - the caller's character is the stall's `char_id`
    - the stall stands
    - fewer than `STALL_SLOTS` open listings on it (`stall-full`)
    - within the prepare callback, the checkpointed save is outdoors and reaches the stall (`stall-place`)
  - A stall listing gets `region = stall.region` and `expires_at = stall.until`.

- [ ] **Step 1: Write the failing tests** in `tools/counterStallTrade.test.mjs`:
  - `stocking a stall`:
    - a `marketList` with the stall vendor, standing 3 m away, creates a listing with `expires_at` = the stall's `until`
    - the thirteenth gets `stall-full`
    - from 10 m away the request gets `stall-place`, and the pack keeps the item
    - from the account's other character it gets `vendor-not-yours`
  - `the stall's items count toward the trader limit`: with the account at its trader limit across home traders, a
    stall listing gets `vendor-full`.
  - `another player buys from the stall`:
    - `marketVendor({ vendor: stall })` returns the rows, with `vendor.stall.until` set
    - `marketBuy` with that vendor succeeds, and the seller's `market_gold` grows by the sale's `gets`
    - after `pack`, `marketVendor` returns `vendor-gone`
  - `stalls are not on the board`: `marketVendors(region)` rows never include a stall listing.
  - `patrons buy from a standing stall, never during a shift`:
    - `reckonPatrons` with no `maps` picks up a town where only a stall stands, and its `market_patron_sales` rows
      carry `building_key = 0`
    - a stall listing whose `patron_hour` is already the current hour (as a running shift sets it) is not sold that
      hour
  - `a lapsed rental returns the goods`:
    - set the clock past `until` and call `settle` for the seller
    - each unsold stall listing is `'expired'` with a `market_deliveries` row `why = 'returned'`, and `market_gold` is
      unchanged
    - `marketCancel` of a stall listing from anywhere returns it as `'returned'`
  - `home traders are unchanged`: the existing `tools/counterServer.test.mjs` and the market suites the change touches
    still pass. Run them in Step 4.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tools/counterStallTrade.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implement `vendorStands.js` and route each `home_decor` vendor check above through `vendorAt` / `STALL_STANDS_SQL`**

The `home_decor` checks in `homes.js` and `homeTransfer.js` are about houses and stay as they are.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tools/counterStallTrade.test.mjs tools/counter*.test.mjs && ls tools/market*.test.mjs tools/vendor*.test.mjs 2>/dev/null | xargs -r node --test`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add server-account/src/vendorStands.js server-account/src/market.js server-account/src/marketVendors.js tools/counterStallTrade.test.mjs
git commit -m "Counter C: a stall is a trader (stock, buy, page, patrons, rental end)"
```

### Task 4: The counter shift at a stall

**Files:**
- Modify: `server-account/src/counterShift.js`. Put the stall branch's lookups in `server-account/src/counterStall.js`
  so `counterShift.js` grows by as little as possible.
- Test: `tools/counterStallShift.test.mjs`

**Interfaces:**
- Consumes:
  - `vendorAt` (Task 3)
  - `stallBestShop`, `stallDrawOf`, `stallMarketDay`, `stallReaches`, `stallSpotOfWorld` (Task 1)
  - `counterShopOf` (Phase B)
- Produces:
  - `export async function counterStallShop(db, me, character, vend, save, nowS) → { error } | { region, house: { map, building } | null, customers, draw }`
    in `counterStall.js`.
    - The best house comes from `homes` (player = me, `guild_id IS NULL`, the deed rule of `counterShiftAct`) joined
      with `counter_shops`.
    - `draw = { clientele: 0, sign: false, budget, noble }`.
  - The shift state gains `house: { map, building } | null` and `stall: true` for a stall. A state without `house`
    (a home shift, or one opened before Phase C) reads as `{ map: s.map, building: s.building }`.
  - The cap and experience use `house`. With `house` null the shop is plain: level 1, cap `counterDayCap(1)`, and no
    `XP_SQL`.
  - The paying ops' place check: for a stall, the checkpointed save must be outdoors and reach the stall; otherwise
    `counter-place`.

- [ ] **Step 1: Write the failing tests** in `tools/counterStallShift.test.mjs` (a placed stall with three listings, the
  save 2 m away):
  - `a stall shift uses the best home shop`:
    - the account owns houses with 1,800 and 5,300 xp
    - `open` at the stall shows `view.shop.level === 3` and cap 75,000
    - a sale adds experience to the 5,300 house only, within its 250 daily limit
  - `no house: a plain shop`: `open` shows level 1 and cap 50,000. A sale pays the seller and writes no
    `counter_shops` row.
  - `stall customers follow the place`:
    - with the clock on a non-market day, the state's `customers === 6`
    - on the map's market day (found with `stallMarketDay`), `customers === 8` and `draw.budget === 5`
    - band Booming gives `draw.noble === 1.5`
    - the house's upgrades (`customers2`) do not change a stall's count
  - `walking off ends the selling`: with the checkpoint moved to 10 m away, `next` and `ask` get `counter-place`;
    `close` still works.
  - `one shift per account still holds`: a home shift live on the account makes a stall `open` get
    `counter-account-busy`. After `close`, an `open` within 600 s gets `counter-cooldown`.
  - `only the stall's character runs it`: the account's other character's `open` gets `counter-not-yours`.
  - `a home shift is unchanged`: `tools/counterServer.test.mjs` and `tools/counterShop.test.mjs` pass as before.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tools/counterStallShift.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implement the stall branch in `counterShiftAct` and `counterStallShop`**

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tools/counter*.test.mjs && npm run check`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add server-account/src/counterShift.js server-account/src/counterStall.js tools/counterStallShift.test.mjs
git commit -m "Counter C: the haggling shift at a stall, on the best home shop"
```

### Task 5: Client: renting, placing and seeing stalls

**Files:**
- Create:
  - `src/trade/counter/counterStall.js`: the client host. It holds the stall state, the `near` loading as camps do
    (on pixel change and every 60 s while outdoors), and the rent, place, renew, pack and reprice calls through
    `realmGoldAct`.
  - `src/trade/counter/counterStallArt.js`: a procedural stall prop (a counter with an awning, in the style of
    `counterFlexArt.js`), custom model id `991907`.
  - `src/trade/counter/stallPlace.js`: the placement ghost. It reads `stallGroundRefusal`, and uses the town rect
    (`locationWorldRect` / `isInLocationRect`), building footprints and doors from `dfLoc.exterior.buildings`, and the
    water test.
- Modify:
  - `src/net/accountClient.js` (`counterStall(body)`)
  - the Wagon Yard keeper's menu: find where the `YARD_KINDS.transport` menu rows are built. Add the row "Rent a market
    stall", which shows the town's fee and "pay when you set it down".
  - the world wiring: wire through `bootExterior` or `createWorldModes`, as `counterClerk.js` is wired
  - `src/trade/counter/counterWords.js` (the `stall-*` refusals and the yard and ghost lines)
- Test: `tools/counterStallClient.test.mjs`; `tools/counterStallArt.test.mjs`

**Interfaces:**
- Consumes: `counterStallAct` ops and refusals (Task 2); `stallOf`, `stallFeeOf`, `stallGroundRefusal`,
  `STALL_HOLD_S` (Task 1); `createTownEcon(host).bandOf(mapId)` for the band (`src/trade/townEcon.js`).
- Produces:
  - `createCounterStall(deps) → { near(): StallView[], mine(): StallView | null, rent(map): Promise, place(spot): Promise, renew(): Promise, pack(): Promise, reprice(listing, price): Promise, dispose() }`
    in `src/trade/counter/counterStall.js`.
  - `counterStallModel(): { positions, normals, uvs, indices, … }` in the shape `counterFlexArt.js` returns, under
    model id `991907`.
  - A stall interaction hook `onStallUse(stall)` for Task 6.

- [ ] **Step 1: Write the failing tests**:
  - `tools/counterStallClient.test.mjs`:
    - `renting sends the town's band`: the host with a stub API and `bandOf → 'Thriving'` sends `rent` with
      `band: 'Thriving'`. The yard line shows 1,500.
    - `a hold lapses after ten minutes`: the ghost closes at `STALL_HOLD_S`, and `mine()` is null after.
    - `near loads once per pixel and drops lapsed stalls`: two `near` calls for the same pixel within 60 s make one
      request. A stall whose `until` passed is not drawn.
    - `refusals read as words`: every `stall-*` code has a non-empty line from `counterWords.js`.
  - `tools/counterStallArt.test.mjs`: `stall model is well formed`. The indices are in range, the normals unit length,
    the bounds within 3 m × 3 m × 3 m, and the model id is 991907 and unused elsewhere.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tools/counterStallClient.test.mjs tools/counterStallArt.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implement the three modules and their wiring**

- [ ] **Step 4: Verify**

Run: `node --test tools/counter*.test.mjs && npm run check`
Expected: all PASS.

Browser check (Vite dev server, the pattern of `tools/auraProbe.mjs`), saved as `tools/counterStallProbe.mjs`:
- the stall prop renders in WebGL2 without console errors
- the ghost turns red inside a building footprint and green on open street

Record the screenshot path in the report.

- [ ] **Step 5: Commit**

```bash
git add src/trade/counter/counterStall.js src/trade/counter/counterStallArt.js src/trade/counter/stallPlace.js src/net/accountClient.js src/trade/counter/counterWords.js tools/counterStallClient.test.mjs tools/counterStallArt.test.mjs tools/counterStallProbe.mjs
git add -u
git commit -m "Counter C: rent a stall at the Wagon Yard, set it down, see stalls near"
```

### Task 6: Client: the stall window, buying, and the shift in the street

**Files:**
- Create:
  - `src/ui/counterStallWindow.js`: a kit window for the owner. It shows:
    - the time left on the rental
    - Renew, with today's fee (disabled with the `stall-ahead` line when it is too early)
    - Pack up, with a confirm: "Unsold goods go to the bank"
    - the stall's listings (up to 12) with Reprice and Take back
    - Add from pack, using the home trader's existing listing flow with `vendor` = the stall
    - Open shop, which starts the counter shift
  - `src/trade/counter/counterStreet.js`: the walk-up customers for a stall shift. Townsfolk billboards start 15–20 m
    down the street, walk to a spot 1.5 m in front of the stall and wait there, and leave the same way.
    `counterCustomers.js` has the kind looks.
- Modify:
  - `counterHost.js`: a shift whose vendor is a stall opens with the stall vendor and the counter window. Its room
    customers are replaced by `counterStreet.js` outdoors.
  - the world wiring
  - `src/ui/counterWindow.js`, only if the stall needs a label: "Your stall — counts as <house> (level N)" or
    "a plain shop"
- Test: `tools/counterStallWindow.test.mjs`, `tools/counterStreet.test.mjs`; extend `tools/counterUiProbe.mjs`

**Interfaces:**
- Consumes: `createCounterStall` and `onStallUse` (Task 5); `vendorView(...).stall` (Task 3); the shift view's `shop`
  (Task 4); the existing single-trader page (`vendorHost.js` / `accountClient.vendor(vendor)`) for visitors.
- Produces: `openCounterStallWindow(deps, stall)`; `createCounterStreet(deps) → { arrive(kind), leave(), update(dt), dispose() }`.

- [ ] **Step 1: Write the failing tests**:
  - `tools/counterStallWindow.test.mjs`:
    - `the owner sees their stall`: it lists the rows and the time left, and Renew shows the band fee
    - `a visitor gets the trader page`: `onStallUse` for another's stall opens the single-trader page with that vendor,
      not the owner window
    - `pack up asks first`: there is no `pack` call until the confirm
  - `tools/counterStreet.test.mjs`:
    - `a customer walks up and leaves`: `arrive` puts a billboard ≥ 15 m away. After enough `update` it stands within
      2 m of the front spot. `leave` takes it back out of 15 m, and `dispose` removes it.
- Extend `tools/counterUiProbe.mjs` with the stall window: four themes at 1100 and 390 px, no horizontal overflow, and
  `node tools/uiCheck.mjs` clean.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tools/counterStallWindow.test.mjs tools/counterStreet.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implement the window, the street customers and the host wiring**

- [ ] **Step 4: Verify**

Run: `node --test tools/counter*.test.mjs && node tools/counterUiProbe.mjs && npm run check`
Expected: all PASS; the probe reports the stall window in all four themes at both widths.

- [ ] **Step 5: Commit**

```bash
git add src/ui/counterStallWindow.js src/trade/counter/counterStreet.js tools/counterStallWindow.test.mjs tools/counterStreet.test.mjs tools/counterUiProbe.mjs
git add -u
git commit -m "Counter C: the stall window, buying from a stall, the shift in the street"
```

### Task 7: Docs, codex card, changelog

**Files:**
- Create: `tools/codex/cards/merchant-counter-stall.md` (≤ 250 words: the stall's rules, the tables, the route, the
  files)
- Modify:
  - `tools/codex/cards/merchant-counter-overview.md`: a link to the stall card
  - `docs/GUIDE.md`: the counter row names the stall files
  - `CHANGELOG.md`, the 2026-12-03 section: one plain-words line, "Rent a market stall at any town's Wagon Yard and
    set it down in the street for three hours: other players and townsfolk buy from it, and you can haggle behind it."
  - the Phase C spec: "Status: built (2026-12-03)"

- [ ] **Step 1: Write the card and the doc lines**

- [ ] **Step 2: Verify**

Run: `npm run codex:check && npm run codex -- diff main HEAD && npm run check`
Expected: codex check clean, the stall card listed, and `npm run check` passes.

- [ ] **Step 3: Commit**

```bash
git add tools/codex/cards/merchant-counter-stall.md tools/codex/cards/merchant-counter-overview.md docs/GUIDE.md CHANGELOG.md docs/archive/superpowers/specs/2026-12-03-merchant-counter-phase-c-design.md
git commit -m "Counter C: docs, codex card, changelog"
```
