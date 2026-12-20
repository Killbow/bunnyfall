# Merchant's Counter, Phase B Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A home shop that grows: shop level and experience on the house, a daily counter cap that rises with level,
upgrades and flex furniture bought with gold at the Merchants' League clerk (members only), two ledger auras, a streak
end bonus, a reopen cooldown and one open shift per account.

**Architecture:** One new pure law module (`src/net/counterShopLaw.js`) read by client and service, as `counterLaw.js`
is. The Phase A shift service (`server-account/src/counterShift.js`) reads the house's shop row for its cap, customer
count and draw, and adds experience in the sale batch. A new clerk route sells upgrades (on the house) and flex unlocks
(on the account) from the purse through `prepareRealmRecord`, as `rentRoom` does. The decorator offers unlocked flex
pieces the way it offers Honor Shop pieces, and the service checks them as `honorDecorAllowed` does.

**Tech Stack:** Plain ES modules (`// @ts-check`), Cloudflare-Workers-style service on D1/SQLite run by wrangler's local
runtime, `node --test` with the in-memory `node:sqlite` D1 shim used by `tools/counterServer.test.mjs`.

**Spec:** `docs/archive/superpowers/specs/2026-12-03-merchant-counter-phase-b-design.md` (builds on
`docs/archive/superpowers/specs/2026-12-03-merchant-counter-design.md`; Phase A is built on this branch).

## Global Constraints

- Everything stays behind `merchantCounter` (`counterRuns()` / `contentOn('merchantCounter')`): off means no clerk entry,
  no flex offers, no service work beyond refusing.
- Shop levels 1-5; experience thresholds `[0, 1750, 5250, 8750, 14000]` (level 2 at 1,750 … level 5 at 14,000).
- Experience per settled sale `floor(price / 100)`, ×1.5 (floored) when `pct ≥ 100`; walkouts give none.
- At most **250 experience per house per UTC day** (sales and streak bonus together).
- Daily counter cap for a sale = `50,000 + 12,500 × (level − 1)` of the shop making the sale; the account's day total
  (`counter_today`) is one number: a sale fits when `counter_today + price ≤ that shop's cap`.
- Upgrades (id, needs level, gold, requires): `customers1` 2 20,000 —; `clientele1` 2 40,000 —; `sign` 3 80,000 —;
  `shelf1` 3 60,000 —; `customers2` 4 150,000 `customers1`; `clientele2` 4 200,000 `clientele1`; `shelf2` 5 450,000
  `shelf1`.
- Customers per shift: 6, 8 with `customers1`, 10 with `customers2`.
- Shop sign: all nine creature kinds stay possible without it; it raises the creature share and the weight of kinds far
  from their homeland.
- Trader limit per account `60 + 20 × (shelf upgrades of the best house the account owns)`, max 100;
  `VENDOR_STOCK_SHOWN` rises with it. Existing listings are never removed when the limit falls.
- Flex pieces (id, needs title, gold): `coinpiles` peddler 10,000; `scales` peddler 25,000; `strongbox` shopkeeper
  50,000; `tapestry` shopkeeper 75,000; `charter` tradesmerchant 150,000; `gildedcounter` merchantprince 250,000.
  Names: Coin piles, Merchant's scales, Strongbox, Rich tapestry, League charter frame, Gilded counter.
- Flex pieces are account unlocks, bought once, placed free in any home of the account; pure decoration; the sign
  piece comes with the `sign` upgrade and is placeable only in that house.
- The clerk serves **Merchants' League members only** (faction 2004, any rank, read from the checkpointed save as
  `counterSkills(save).member`). Shifts, ledger, titles and auras need no membership.
- Buyer must own the house (main owner or co-owner) for upgrades; gold comes from that character's purse. No refunds.
- Auras: **Gilded Ledger** at ledger 2,000,000, **Golden Scales** at 10,000,000, granted in `aurasHeld` from
  `counter_ledger`.
- Streak end bonus: when a shift ends with a live streak of N ≥ 2 sales at `pct ≥ 100`, add `floor(streakGold / 1000)`
  experience (within the daily limit) and `min(5, N)` League reputation; never gold.
- One open shift per **account**; an account cannot open until **600 s** after its last shift closed or expired.
- A shift uses the house's upgrades as they were at `open`; purchases apply from the next shift.
- Shop level, experience and upgrades are keyed by the house (map, building key): they stay with it on sale/transfer
  and are deleted with it; the sale and transfer prompts warn the seller.
- Every clerk purchase is recorded (account, character, what, house or piece, gold, time).
- New routes in `ROUTES` (`server-account/src/service.js`) and `index.js`; bump the `ACCOUNT_VERSION` header and
  `selfhost/accounts.toml` as Phase A did; host files stay small (`node tools/worldBudgetCheck.mjs`).
- Tests in `tools/counter*.test.mjs`; `npm run check` passes at the end of every task that touches `src/` or
  `server-account/`.

## Review Focus

1. **A level-1 shop on an account that already sold more today at a higher-level shop** — the shop opens "full for
   today" (no negative headroom, no deal), never sells past its own cap. Test in Task 2.
2. **A retried sale or close request after experience or the streak bonus was added** — experience, reputation and
   the daily experience count move once. Test in Task 2.
3. **A clerk purchase sent twice (double click, lost answer)** — gold is taken once and the upgrade/unlock lands once;
   a second distinct purchase of an owned item is refused before gold moves. Test in Task 3.
4. **An edited client placing a flex piece the account never unlocked** — the service refuses (`bad-decor`); pieces
   already placed stay when re-saved. Test in Task 3.
5. **The UTC day rolls over mid-shift** — the experience limit and the cap both reset for sales after midnight, using
   the sale's own day. Test in Task 2.

---

### Task 1: Shop law (`src/net/counterShopLaw.js`) and the draw's shop inputs

**Files:**
- Create: `src/net/counterShopLaw.js`
- Modify: `src/net/counterLaw.js` (`dealCustomer` takes `shop`)
- Test: `tools/counterShopLaw.test.mjs`; extend `tools/counterLaw.test.mjs`

**Interfaces:**
- Consumes: `COUNTER_KINDS`, `COUNTER_TITLES`, `counterTitlesFor`, `dealCustomer` from `src/net/counterLaw.js`.
- Produces (all exported from `counterShopLaw.js`, which imports only `counterLaw.js`):
  - `COUNTER_LEVEL_XP = [0, 1750, 5250, 8750, 14000]`, `COUNTER_XP_DAY = 250`, `COUNTER_REOPEN_S = 600`,
    `COUNTER_SHELF_BASE = 60`, `COUNTER_SHELF_STEP = 20`
  - `counterLevelOf(xp: number): 1|2|3|4|5`, `counterNextLevel(xp): { level: number, xp: number } | null`
  - `counterDayCap(level: number): number`
  - `counterSaleXp(price: number, pct: number): number`, `counterStreakXp(gold: number): number`
  - `counterXpAdd(shop: { xpDay: number, xpToday: number }, day: number, xp: number): { add: number, xpDay: number, xpToday: number }` (clamps to `COUNTER_XP_DAY`, resets on a new day)
  - `COUNTER_UPGRADES: ReadonlyArray<{ id, name, level, gold, requires: string|null }>`, `counterUpgradeOf(id)`
  - `counterUpgradeRefusal({ level, owned: string[] }, id): null | 'counter-no-upgrade' | 'counter-owned' | 'counter-level' | 'counter-requires'`
  - `counterCustomersFor(owned: string[]): 6|8|10`
  - `counterShopDraw(owned: string[]): { clientele: 0|1|2, sign: boolean }`
  - `counterShelfMax(bestShelf: number): number` (bestShelf = count of `shelf1`/`shelf2` on the account's best house)
  - `COUNTER_FLEX: ReadonlyArray<{ id, name, title, gold }>`, `counterFlexOf(id)`
  - `counterFlexRefusal({ titles: string[], owned: string[] }, id): null | 'counter-no-flex' | 'counter-owned' | 'counter-title'`
  - `counterStreakRep(n: number): number` (`n ≥ 2 ? min(5, n) : 0`)
- `dealCustomer({ …, shop })`: `shop = { clientele: 0|1|2, sign: boolean }`, default `{ clientele: 0, sign: false }`
  (Phase A behaviour unchanged when absent).

- [ ] **Step 1: Write the failing tests** in `tools/counterShopLaw.test.mjs`:
  - `counterLevelOf`: 0→1, 1749→1, 1750→2, 5250→3, 8750→4, 14000→5, 99999→5; `counterNextLevel(14000) === null`,
    `counterNextLevel(0)` → `{ level: 2, xp: 1750 }`.
  - `counterDayCap`: 1→50000, 2→62500, 3→75000, 4→87500, 5→100000.
  - `counterSaleXp(1000, 90) === 10`, `counterSaleXp(1000, 100) === 15`, `counterSaleXp(99, 200) === 0`;
    `counterStreakXp(4999) === 4`.
  - `counterXpAdd({ xpDay: 5, xpToday: 240 }, 5, 30)` → `{ add: 10, xpDay: 5, xpToday: 250 }`;
    same with day 6 → `{ add: 30, xpDay: 6, xpToday: 30 }`.
  - `COUNTER_UPGRADES` matches the Global Constraints table exactly (ids, levels, gold, requires) and sums to 1,000,000.
  - `counterUpgradeRefusal`: level 1 + `customers1` → `'counter-level'`; level 4 + `customers2` without `customers1`
    → `'counter-requires'`; owned → `'counter-owned'`; unknown id → `'counter-no-upgrade'`; level 2 + `customers1` → null.
  - `counterCustomersFor([])===6`, `(['customers1'])===8`, `(['customers1','customers2'])===10`.
  - `counterShelfMax(0)===60`, `(1)===80`, `(2)===100`, `(9)===100`.
  - `COUNTER_FLEX` matches the table (ids, titles, gold, names); `counterFlexRefusal` → `'counter-title'` without the
    title, `'counter-owned'` when owned, null when held and not owned; every `title` is in `COUNTER_TITLES`.
  - `counterStreakRep(1)===0`, `(2)===2`, `(9)===5`.
- [ ] **Step 2: Extend `tools/counterLaw.test.mjs`** — over 4,000 draws with fixed seeded bytes and a region that is
  home to no creature kind: (a) `shop` absent equals `{ clientele: 0, sign: false }` draw for draw; (b) `sign: true`
  raises the creature share by at least 1.5× and every creature kind still appears without the sign; (c) mean budget
  rises strictly with `clientele` 0 → 1 → 2, and nobles' share rises; (d) budgets stay within
  `COUNTER_PCT_MIN..COUNTER_PCT_MAX`.
- [ ] **Step 3: Run** `node --test tools/counterShopLaw.test.mjs tools/counterLaw.test.mjs` — expect FAIL (module
  missing).
- [ ] **Step 4: Implement** `counterShopLaw.js` and the `shop` input of `dealCustomer`. Clientele shifts each kind's
  `lo`/`hi` up by `8 × clientele` points before clamping, and multiplies the noble weight by `1 + 0.5 × clientele`.
  The sign multiplies every creature kind's weight by 2, and by a further 1.5 for kinds whose `homes` exclude the region.
- [ ] **Step 5: Run** the two test files and `node --test tools/counter*.test.mjs` — expect PASS (Phase A tests
  unchanged).
- [ ] **Step 6: Commit** `Counter B: shop law (levels, cap, upgrades, flex, draw)`.

### Task 2: Migration and the shift service reading the shop

**Files:**
- Create: `server-account/migrations/0251_counter_shop.sql`
- Modify: `server-account/src/counterShift.js`, `server-account/src/market.js` (vendor limit), `server-account/src/marketVendors.js` (shown limit)
- Test: `tools/counterShop.test.mjs` (new, same D1 shim and fixtures as `tools/counterServer.test.mjs`)

**Interfaces:**
- Consumes: Task 1 exports.
- Produces:
  - Table `counter_shops (map_id INTEGER, building_key INTEGER, xp INTEGER NOT NULL DEFAULT 0, xp_day INTEGER NOT NULL DEFAULT -1, xp_today INTEGER NOT NULL DEFAULT 0, upgrades TEXT NOT NULL DEFAULT '', PRIMARY KEY (map_id, building_key), FOREIGN KEY (map_id, building_key) REFERENCES homes (map_id, building_key) ON DELETE CASCADE)`; `upgrades` is space-separated ids.
  - Table `counter_unlocks (player TEXT, piece TEXT, at INTEGER NOT NULL, PRIMARY KEY (player, piece))`.
  - Table `counter_spends (player TEXT NOT NULL, txn TEXT NOT NULL, char_id TEXT NOT NULL, what TEXT NOT NULL, item TEXT NOT NULL, map_id INTEGER, building_key INTEGER, gold INTEGER NOT NULL, result TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (player, txn))`.
  - Column `players.counter_closed_at INTEGER NOT NULL DEFAULT 0`.
  - Helper exported from `counterShift.js`: `async function counterShopOf(db, map, building): Promise<{ xp, xpDay, xpToday, upgrades: string[] }>` (zeros when no row).
  - Helper exported from `server-account/src/market.js` or a new small module: `async function vendorStockMaxOf(db, player): Promise<number>` = `counterShelfMax(best shelf count across the account's homes)` when `counterRuns()`, else `VENDOR_STOCK_MAX`.
  - The shift's `view` gains `shop: { level, xp, next: { level, xp } | null, cap }`; `read`/`open` refusals gain
    `counter-cooldown` (with `until` seconds) and `counter-account-busy`.

- [ ] **Step 1: Write the failing tests** in `tools/counterShop.test.mjs` (fixtures: an account owning a house with a
  stocked trader, as `counterServer.test.mjs` builds):
  - `open` snapshots the house's upgrades into the shift state; buying an upgrade (direct row update) after `open`
    does not change this shift's customer count; the next shift has 8 customers with `customers1`.
  - The per-shop cap: house at xp 14000 (level 5) has `view.shop.cap === 100000`; at xp 0, 50,000.
  - **Review Focus 1:** account `counter_today = 60000` on today's day; `open` at a level-1 house answers
    `ended: 'cap'` (or the Phase A "full today" answer) and deals nobody; a level-5 house deals.
  - A settled sale adds `counterSaleXp` to the house within the 250 daily limit; at `xp_today = 245` a 20-xp sale adds 5.
  - **Review Focus 5:** a sale whose day differs from `xp_day` resets `xp_today` and the account's `counter_today`.
  - **Review Focus 2:** replaying the same `ask` txn that settled a sale returns the stored answer and leaves `xp`,
    `xp_today`, reputation and `counter_today` unchanged; replaying `close` leaves the streak bonus applied once.
  - Streak bonus: three sales at ≥ 100% then `close` adds `floor(streakGold/1000)` xp (within the limit) and 3 League
    reputation to the record; a walkout in between resets it.
  - One shift per account: character B's `open` while character A's shift is live answers `counter-account-busy`.
  - Cooldown: after `close`, `open` within 600 s answers `counter-cooldown` with `until`; at 600 s it opens. An expired
    shift starts the cooldown from its expiry.
  - Deleting the `homes` row deletes its `counter_shops` row (cascade).
  - Vendor limit: an account whose best house has `shelf1` can list an 80th trader item; at the limit the refusal is
    `vendor-full`; a house leaving the account drops the limit but keeps existing listings.
  - Migration 0251 applies after all earlier migrations on a database that already has Phase A rows.
- [ ] **Step 2: Run** `node --test tools/counterShop.test.mjs` — expect FAIL.
- [ ] **Step 3: Implement.** In `counterShift.js`: load the shop row at `open` (store `customers`, `draw` and `level`
  in the shift state); replace `COUNTER_DAY_GOLD` and `COUNTER_CUSTOMERS` uses with the state's cap and count (cap is
  recomputed from the house's current level on each sale, so a level gained mid-shift raises the cap at once); pass
  `shop: state.draw` to `dealCustomer`; add the experience upsert (`INSERT … ON CONFLICT DO UPDATE` with the day reset
  and the 250 clamp done in SQL or computed from the row read in the same CAS-guarded batch) to the sale batch; track
  `streakGold` in the state; apply the streak bonus in whichever request ends the shift (`close`, the last customer's
  settlement, or the next request that finds it expired); refuse `open` while another shift of the same `player` is
  not `done`/expired; write `players.counter_closed_at` when a shift ends and refuse `open` before `+ 600`. In
  `market.js`/`marketVendors.js`: use `vendorStockMaxOf` for the trader limit and shown count.
- [ ] **Step 4: Run** `node --test tools/counter*.test.mjs` — expect PASS.
- [ ] **Step 5: Run** `npm run check` — expect exit 0.
- [ ] **Step 6: Commit** `Counter B: shop level, per-shop cap, experience, streak bonus, cooldown`.

### Task 3: The League clerk route and flex pieces on the service

**Files:**
- Create: `server-account/src/counterClerk.js`, `server-account/src/counterFlexDecor.js`
- Modify: `server-account/src/routes/townRoutes.js`, `server-account/src/service.js` (ROUTES, `ACCOUNT_VERSION`),
  `server-account/src/index.js` if routes are listed there, `selfhost/accounts.toml`, `server-account/src/decor.js`,
  `server-account/src/decorBatch.js`
- Test: `tools/counterClerk.test.mjs`

**Interfaces:**
- Consumes: Task 1 law; Task 2 tables and `counterShopOf`; `prepareRealmRecord` and `payFromSave` as used by
  `rentRoom` in `server-account/src/rent.js`; `counterSkills` (`member`); `counterTitlesFor(players.counter_ledger)`.
- Produces:
  - Route `POST /v1/counter/clerk` → `counterClerkAct(ctx, player, body, env)` with `body.op`:
    - `read` → `{ ok, member: boolean, ledger, titles: string[], houses: [{ map, building, name?, level, xp, next, upgrades: string[] }], flex: string[] }` (houses the character owns or co-owns).
    - `upgrade` `{ txn, character, map, building, id }` → `{ ok, gold, house, realm: { seq } }`.
    - `flex` `{ txn, character, id }` → `{ ok, gold, flex: string[], realm: { seq } }`.
    - Refusals: `counter-member` (not a League member), `counter-not-owner`, Task 1's refusal codes, `realm-gold`
      (purse short), `counter-off` when the switch is off.
  - Each purchase writes one `counter_spends` row keyed `(player, txn)`; a replayed txn returns the stored `result`
    without moving gold.
  - `counterFlexDecorAllowed(ctx, player, piece, { existing, yard, house }): Promise<boolean>` — a piece whose
    `flexId` (see Task 5) is a `COUNTER_FLEX` id needs a `counter_unlocks` row; the `sign` piece needs `sign` in the
    house's upgrades; `existing` keeps a placed piece; yards refuse. Called next to `honorDecorAllowed` in `decor.js`
    and `decorBatch.js`.

- [ ] **Step 1: Write the failing tests** in `tools/counterClerk.test.mjs`:
  - Non-member `upgrade`/`flex` → `counter-member`, purse unchanged; `read` still answers with `member: false`.
  - Member at a level-2 house buys `customers1`: purse −20,000, house `upgrades` has it, one `counter_spends` row.
  - **Review Focus 3:** same txn sent twice → gold taken once, one row, same answer; a new txn for the owned upgrade →
    `counter-owned` before gold moves.
  - Level gate, prerequisite gate, purse short (`realm-gold`), not owner (`counter-not-owner`), co-owner allowed.
  - `flex` `coinpiles` without Peddler → `counter-title`; with ledger ≥ 10,000 → unlocked, −10,000.
  - **Review Focus 4:** `counterFlexDecorAllowed` refuses a `coinpiles` piece for an account without the unlock,
    allows it with one, allows an `existing` piece, refuses the sign piece in a house without `sign`.
  - Switch off → `counter-off`.
- [ ] **Step 2: Run** `node --test tools/counterClerk.test.mjs` — expect FAIL.
- [ ] **Step 3: Implement** the clerk mirroring `rentRoom`'s `prepareRealmRecord` flow (purse check and debit inside
  the record preparation, the shop/unlock write and the spends row in the same batch), and the decor check; register
  the route; run `node tools/routesCheck.mjs`.
- [ ] **Step 4: Run** `node --test tools/counter*.test.mjs` and `npm run check` — expect PASS / exit 0.
- [ ] **Step 5: Commit** `Counter B: League clerk route, flex unlocks and their decor check`.

### Task 4: Ledger auras

**Files:**
- Modify: `src/net/identityToken.js` (`AURAS`), `src/ui/playerBadge.js`, `src/render/auraRing.js` (`AURA_LOOK`),
  `server-account/src/titles.js` (`aurasHeld`), `src/ui/collections/wardrobeCatalogue.js`, `src/net/counterShopLaw.js`
  (`COUNTER_AURAS`)
- Test: extend `tools/counterTitles.test.mjs`

**Interfaces:**
- Produces: `COUNTER_AURAS = [['gildedledger', 2000000], ['goldenscales', 10000000]]` and
  `counterAurasFor(total): string[]` in `counterShopLaw.js`; ids appended to `AURAS`; badge names "Gilded Ledger",
  "Golden Scales".

- [ ] **Step 1: Write the failing tests:** `aurasHeld({ counter_ledger: 1999999 })` holds neither;
  `2000000` holds `gildedledger`; `10000000` holds both; `auraRefusal('goldenscales', …)` is null when held and
  `'not-held'` otherwise; both ids are in `AURAS`, have a `playerBadge` name and an `AURA_LOOK` entry (not the
  `dagonfire` fallback); existing aura positions in `AURAS` are unchanged (append only).
- [ ] **Step 2: Run** `node --test tools/counterTitles.test.mjs` — expect FAIL.
- [ ] **Step 3: Implement**; looks in the gold/coin family reusing an existing ring `kind` with gold colours if a new
  shader kind is costly; wardrobe entries say how each is earned.
- [ ] **Step 4: Run** `node --test tools/counter*.test.mjs` and `npm run check` — PASS / exit 0.
- [ ] **Step 5: Commit** `Counter B: Gilded Ledger and Golden Scales auras`.

### Task 5: The clerk window, flex pieces in the decorator, and the shop in the haggle window

**Files:**
- Create: `src/ui/counterClerkWindow.js`, `src/trade/counter/counterClerk.js` (client host: calls the route through
  `realmGoldAct`, keeps the last `read`), `src/trade/counter/counterFlexArt.js` (flex and sign piece definitions:
  model or flat ids)
- Modify: `src/guilds/bunnyServices.js` (Merchants' League hall: `L - League clerk`), `src/homes/decorTool.js` (offer
  unlocked flex pieces and the sign piece, as Honor Shop pieces are offered), `src/ui/counterWindow.js` and
  `src/trade/counter/counterWords.js` (shop level line, cooldown text, new refusals), the house sale/transfer prompt
  (find it from `server-account/src/homeTransfer.js`'s client caller, e.g. `src/homes/onlineHomes.js`), wiring in
  `src/scenes/worldModes.js` / `src/scenes/world.js` as Phase A did (keep host files small)
- Test: `tools/counterClerkHost.test.mjs`; extend `tools/counterHost.test.mjs`; probe `tools/counterUiProbe.mjs` gains
  the clerk window

**Interfaces:**
- Consumes: Task 3 route and answers; Task 2 `view.shop` and refusals; Task 1 tables for names, prices and gates.
- Produces: decor pieces carrying `flexId` (a `COUNTER_FLEX` id or `'sign'`) so the service can check them; the clerk
  host `createCounterClerk({ act, say }) → { read(), upgrade(map, building, id), flex(id) }` each sending a fresh txn
  and resending the same txn on a transient failure.

- [ ] **Step 1: Write the failing tests** in `tools/counterClerkHost.test.mjs` with a fake `act`: `upgrade` sends one
  txn and resends the same txn after a transient error; a `counter-member` answer shows the members-only line;
  prices and gates shown come from `COUNTER_UPGRADES`/`COUNTER_FLEX`. Extend `counterHost.test.mjs`: the haggle
  window's shop line shows level, xp and next threshold from `view.shop`; `counter-cooldown` shows the time left.
- [ ] **Step 2: Run** them — expect FAIL.
- [ ] **Step 3: Implement.** The hall entry appears only when `counterRuns()`; non-members see "The League sells only
  to its own." Each house row lists owned upgrades, buyable ones with price, and locked ones with their need. The flex
  list shows title gates and prices. The decorator lists unlocked flex pieces (free, any home of the account) and the
  sign piece (only in a house with `sign`). Flex art: existing Daggerfall models or flats in the gold/coin family
  (left to the builder), defined once in `counterFlexArt.js`. The sale/transfer prompt adds "This house's shop
  (level N and its upgrades) goes with it." when the house has a shop row.
- [ ] **Step 4: Run** `node --test tools/counter*.test.mjs`, `npm run check`, and the probe
  `node tools/counterUiProbe.mjs` (screenshots of the clerk window at phone and desktop width).
- [ ] **Step 5: Commit** `Counter B: League clerk window, flex pieces in the decorator, shop line`.

### Task 6: Docs, codex, changelog, full check

**Files:**
- Modify: `tools/codex/cards/merchant-counter-overview.md` (≤ 250 words) or add `merchant-counter-shop.md`,
  `docs/GUIDE.md` (counter row), `CHANGELOG.md` (one plain-words line for today), the Phase B spec's status line.
- [ ] **Step 1:** Update the card(s) and GUIDE with the new files, route and rules; add the changelog line.
- [ ] **Step 2: Run** `npm run codex -- diff main HEAD`, `npm run codex:check`, `node --test tools/counter*.test.mjs`,
  `npm run check` — all pass.
- [ ] **Step 3: Commit** `Counter B: docs, codex card, changelog`.
