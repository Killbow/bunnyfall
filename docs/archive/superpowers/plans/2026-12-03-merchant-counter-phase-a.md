# Merchant's Counter, Phase A Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A home owner opens their trader as a shop, haggles with townsfolk and creature traders one at a time, each offer ruled by the account service, each sale paid on the spot; counter takings fill a per-account League ledger that unlocks five titles.

**Architecture:** One shared rules file (`src/net/counterLaw.js`) holds the customer draw and the haggle ruling, read by the account service (which alone knows budgets) and the client (which shows only the public view). The service keeps one shift per character (`counter_shifts`, version compare-and-swap, request receipts, like `tavern_service`) and settles a sale with the same statements a patron sale uses. The client is a host module (flow + network), a haggle window, a customer presenter, and a line of wiring in `worldModes.js` / `world.js`.

**Tech Stack:** Browser ES modules (`// @ts-check` JSDoc), Cloudflare-Workers-style account service on D1/SQLite, `node:test` with the in-memory SQLite fixture pattern of `tools/tavernServiceServer.test.mjs`.

**Spec:** `docs/archive/superpowers/specs/2026-12-03-merchant-counter-design.md` (Phase A only: counter shift at the home trader, haggle, caps, faucet kind, League reputation and ledger, titles). Prior art to mirror throughout: `docs/TAVERN-SERVICE.md`, `src/net/tavernServiceLaw.js`, `server-account/src/tavernService.js`, `src/scenes/tavernServiceHost.js`.

## Global Constraints

- Sale price ceiling **200% of worth**; dial range 10%–200% in steps of 5.
- Daily counter gold cap **50,000 per account** (UTC day), separate from `PATRON_SELLER_DAY_GOLD`, checked per sale.
- **6 customers** per shift; shift expires after **3600 s**; next customer no sooner than **15 s** after the last walked in.
- Budgets, patience and mood **never leave the service**; every client-facing object goes through `counterView`.
- Worth is `patronWorth(item, itemWorth)`; single items only (`own + bought <= 1`), as patrons.
- Refused stock: quest items, living keepsakes, template `PATRON_KEEPSAKE_TEMPLATE`, stolen items, items with `socketBought`, and items with `counterBought === true` but no finite `counterPaid`. A counter-bought item's price is capped at its `counterPaid`.
- Overland land goods (ids 2200..2216) are never stock (they cannot be listed today; do not change the cargo lock).
- Tax, fee and tithe: exactly `goldSaleOf(0, price)` as patron sales; gold lands in `market_gold` of the listing's `(seller, char_id)`; logged with `faucetStatement(db, 'counter', hour, gets)`.
- Ledger titles (account-wide, from `players.counter_ledger`): `peddler` 10,000 · `shopkeeper` 100,000 · `tradesmerchant` 500,000 · `merchantprince` 2,000,000 · `coinsovereign` 10,000,000. Shown names: Peddler, Shopkeeper, Merchant of the League, Merchant Prince, Coin Sovereign. No auras in Phase A.
- League reputation goes to the character who worked the shift, on `factionRep` faction **2004**.
- Content switch `merchantCounter` in `src/mods/contentOff.js` (on), read through `contentOn('merchantCounter')`.
- Online only; refuse with `VENDOR_COLD_LINE` wording where the trader cannot trade.
- Player-facing text through `t(key, fallback)`; windows follow the active UI skin as the tavern windows do.
- Host files stay under budget: `node tools/worldBudgetCheck.mjs` passes.
- `ACCOUNT_VERSION` becomes `acct208` in `selfhost/accounts.toml` with a matching header line in `server-account/src/service.js`.
- Phase A scope note: the town **prosperity band** in the draw is deferred to Phase C (the service does not know a town's band; it arrives with the place-driven stall crowd). Phase A draws from kind weights and the home's region only.

## Review Focus

1. **The item at the counter sells elsewhere mid-haggle** (another player buys it, the owner takes it back, a patron reckoning lands): the next `ask` answers `gone`, no pay, streak kept, the customer leaves. Test in Task 2.
2. **A retried request after a lost answer** (same `txn`): returns the stored answer and never pays twice. Test in Task 2.
3. **The daily cap reached mid-shift**: no customer is dealt a want whose 200% price exceeds the headroom; with nothing left that fits, `next` answers `{ ok: true, ended: 'cap' }` and the shift ends. Test in Task 2.
4. **A reload mid-haggle**: `read` returns the public view of the customer at the counter with the service's patience; the client rebuilds the window and the customer. Test in Task 4.
5. **A forged ask** (pct outside 10..200, not a multiple of 5, non-number, or an `ask` with no customer) is refused `counter-bad` without changing state. Test in Task 2.

---

### Task 1: Shared counter law

**Files:**
- Create: `src/net/counterLaw.js`
- Modify: `src/mods/contentOff.js` (add `merchantCounter: true` with a one-line `// Off:` comment like its neighbours)
- Test: `tools/counterLaw.test.mjs`

**Interfaces:**
- Produces (all exported from `src/net/counterLaw.js`):
  - Constants: `COUNTER_CUSTOMERS = 6`, `COUNTER_SHIFT_MAX_S = 3600`, `COUNTER_NEXT_MIN_S = 15`, `COUNTER_PCT_MIN = 10`, `COUNTER_PCT_MAX = 200`, `COUNTER_PCT_STEP = 5`, `COUNTER_DAY_GOLD = 50_000`, `COUNTER_OFFERS_MAX = 60` (per shift), `COUNTER_LEAGUE_FACTION = 2004`, `COUNTER_READ_BLIND = 30` (tongue skill below which a creature's read is hidden).
  - `COUNTER_KINDS`: frozen array of `{ id, skill, lo, hi, patience, weight, homes }` — `skill` is a `SKILLS` id or `null`, `lo/hi` budget % of worth, `homes` region indices. Values:

    | id | skill | lo | hi | patience | weight | homes |
    |---|---|---|---|---|---|---|
    | commoner | null | 70 | 120 | 3 | 50 | [] |
    | noble | Etiquette | 100 | 160 | 2 | 20 | [] |
    | rogue | Streetwise | 60 | 130 | 4 | 18 | [] |
    | orc | Orcish | 120 | 180 | 2 | 2 | [16, 26] |
    | giant | Giantish | 120 | 180 | 2 | 1 | [1, 16] |
    | centaur | Centaurian | 120 | 180 | 2 | 2 | [6, 8, 27] |
    | imp | Impish | 120 | 180 | 2 | 1 | [7, 57] |
    | nymph | Nymph | 120 | 180 | 2 | 1 | [9, 12] |
    | spriggan | Spriggan | 120 | 180 | 2 | 2 | [4, 59] |
    | harpy | Harpy | 120 | 180 | 2 | 1 | [13, 14] |
    | dragonkin | Dragonish | 120 | 180 | 2 | 1 | [0, 1] |
    | daedra | Daedric | 120 | 180 | 2 | 1 | [7, 52] |

    A creature kind's weight is ×4 when the home's region is in its `homes`.
  - `counterTakes(item: any): boolean` — false for the refused stock listed in Global Constraints.
  - `counterPriceCap(item: any, worth: number): number` — `min(2 * worth, counterPaid)` for counter-bought items, else `2 * worth`.
  - `counterSkills(save: any): { merc: number, personality: number, skills: number[], rank: number, member: boolean }` — from a realm save: `save.skills` (clamped 0..100), `save.stats.personality` (default 50), `save.modData?.BunnyGuilds?.merchants` (`rank` 0..9, `member` true when present).
  - `dealCustomer({ seed: number, index: number, region: number, shelf: { id: string, worth: number, cap: number }[], headroom: number, skills })`: returns `null` when no shelf row has `cap <= headroom`; else a **secret customer** `{ index, kind, want: string /* listing id */, worth, cap, budget, patience, mood, offer, res: number }`. Draw with an FNV/LCG stream from `(seed, index)` like `createTavernShift`'s `draw`: kind by weight; want uniform among fitting rows; `budget` uniform in `[lo, hi]` + `sway` where `sway = floor(merc / 5) + rank + floor((personality - 50) / 10)`, then clamped to `COUNTER_PCT_MAX`; `mood` uniform 0..20; `patience` = kind patience + (matching skill ≥ 50 ? 1 : 0) − (creature and its tongue < `COUNTER_READ_BLIND` ? 1 : 0), at least 1; opening `offer` = `budget * 0.7` rounded down to a multiple of 5, at least `COUNTER_PCT_MIN`; `res` = public 32-bit hash of `(seed, index)` for the client's resident pick (`patronOf`).
  - `askCustomer(customer, pct: number)`: returns `{ outcome: 'sale', pct } | { outcome: 'counter', offer, customer } | { outcome: 'walk' } | { error: 'counter-bad' }`. Rule: `pct` must be an integer in 10..200 and a multiple of 5. If `pct <= budget` → sale at `pct`. Else if `pct <= budget + mood` and `patience > 1` → counter: `patience - 1`, new `offer` = previous offer moved halfway to `budget`, rounded down to 5. Else walk.
  - `counterGold(cap: number, worth: number, pct: number): number` — `min(cap, round(worth * pct / 100))`.
  - `counterRead(customer, skills)`: `null` for a creature whose tongue < `COUNTER_READ_BLIND`; else `{ lo, hi }` (multiples of 5) containing `budget`, of width `max(10, 60 - floor((merc + social) / 4))` where `social` is the matching skill (Mercantile for commoners), placed by a hash of `(res, budget)` so the width alone leaks nothing more.
  - `counterView(customer, skills)`: `{ index, kind, want, worth, offer, read, res }` — never `budget`, `patience`, `mood`, `cap`.
  - `counterRep(pct: number, streak: number): number` — `pct >= 100 ? (streak >= 3 ? 2 : 1) : 0`.
  - `COUNTER_TITLES` (frozen `[key, threshold]` pairs, Global Constraints), `counterTitlesFor(total: number): string[]`, `counterTitleCrossed(before: number, after: number): string | null` — same shape as `farmTitlesFor` / `farmTitleCrossed` in `src/net/farm/farmWorkLaw.js`.
  - `counterRuns = () => contentOn('merchantCounter')`.

- [ ] **Step 1: Write the failing tests** in `tools/counterLaw.test.mjs` (`node:test`, `assert/strict`):
  - `counterTakes`: false for `{ questItem: true }`, `{ stolen: true }`, `{ socketBought: [[0, 5]] }`, `{ counterBought: true }`; true for `{ counterBought: true, counterPaid: 40 }` and a plain `{ templateIndex: 100 }`.
  - `counterPriceCap({ counterBought: true, counterPaid: 40 }, 100) === 40`; `counterPriceCap({}, 100) === 200`.
  - `dealCustomer` is deterministic: same args → deep-equal result; `index` 0 and 1 differ in `res`.
  - `dealCustomer` with `shelf: [{ id: 'a', worth: 100, cap: 200 }]`, `headroom: 199` → `null`; with `headroom: 200` → `want === 'a'`.
  - Over 2,000 seeds with `merc: 0, personality: 50, rank: 0` and a commoner-only draw (assert on `kind === 'commoner'` results): every `budget` in 70..120; with `merc: 100` every commoner budget in 90..140; no budget ever above 200.
  - Over 2,000 seeds with `region: 26`, the share of `orc` is more than with `region: 17`.
  - `askCustomer({ budget: 120, mood: 10, patience: 2, offer: 80 }, 120)` → `{ outcome: 'sale', pct: 120 }`; `…, 125)` → `counter` with `customer.patience === 1` and `offer === 100`; then asking 125 on that customer → `walk`; `…, 135)` on the original → `walk`; `…, 7)` and `…, 205)` and `…, 'x')` → `{ error: 'counter-bad' }`.
  - `counterView` of any dealt customer has no `budget`, `patience`, `mood` or `cap` key.
  - `counterRead` for an orc with Orcish 10 is `null`; for a commoner with Mercantile 100 has `hi - lo === 10` and `lo <= budget <= hi`.
  - `counterGold(40, 100, 150) === 40`; `counterGold(500, 100, 150) === 150`.
  - `counterTitlesFor(99_999)` deep-equals `['peddler']`; `counterTitleCrossed(9_000, 10_500) === 'peddler'`; `counterTitleCrossed(10_500, 11_000) === null`.
  - `counterRep(95, 5) === 0`, `counterRep(100, 0) === 1`, `counterRep(150, 3) === 2`.

- [ ] **Step 2: Run to see them fail**
  Run: `node --test tools/counterLaw.test.mjs`
  Expected: FAIL, cannot find module `../src/net/counterLaw.js`.

- [ ] **Step 3: Implement `src/net/counterLaw.js`** and the `merchantCounter` switch. Import `SKILLS` from `../characters/skills.js`, `PATRON_KEEPSAKE_TEMPLATE` from `./patronLaw.js`, `contentOn` from `../mods/contentOff.js`. The file imports nothing from `src/scenes` or `src/ui` (the service reads it).

- [ ] **Step 4: Run the tests**
  Run: `node --test tools/counterLaw.test.mjs`
  Expected: all PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/net/counterLaw.js src/mods/contentOff.js tools/counterLaw.test.mjs
  git commit -m "Counter: shared haggle and customer law"
  ```

---

### Task 2: Account service — `/v1/counter/shift`

**Files:**
- Create: `server-account/migrations/0250_counter.sql`
- Create: `server-account/src/counterShift.js`
- Modify: `server-account/src/budget.js:81` (`FAUCET_KINDS` gains `'counter'`)
- Modify: `server-account/src/routes/townRoutes.js` (route beside `/v1/tavern/service`, same shape: POST only, `409` on `seq`, `400` otherwise, `429` on `counter-rate`)
- Modify: `server-account/src/service.js` (`'/v1/counter/shift'` in `ROUTES` next to `'/v1/tavern/service'`; header line `// acct208: …`)
- Modify: `selfhost/accounts.toml` (`ACCOUNT_VERSION = "acct208"`)
- Test: `tools/counterServer.test.mjs`

**Interfaces:**
- Consumes: Task 1 (`dealCustomer`, `askCustomer`, `counterView`, `counterSkills`, `counterTakes`, `counterPriceCap`, `counterGold`, `counterRep`, `counterRuns`, constants). From the service: `realmAtOf`, `recordMovedOf`, `prepareRealmRecord`, `dropIfUnnamed`, `dropObjects`, `realmSaveTextOf`, `mustChange` (`./realm.js`); `marketOpenFor`, `goodOf` (`./marketShared.js`); `goldSaleOf`, `MARKET_GOLD_HELD_MAX` (`../../src/net/marketLaw.js`); `faucetStatement` (`./budget.js`); `escrowSpentSteps` (`./ledger.js`); `ledgerKeyOf` (`./judge.js`); `patronActStatements` (`./townEcon.js`); `patronWorth` (`../../src/net/patronLaw.js`); `itemWorth`, `lawfulItem` (`../../src/items/itemLaw.js`); `goodRefusal` (`marketLaw.js`); `utcDay` (`../../src/net/marksLaw.js`); `VENDOR_STATION` (`../../src/net/vendorLaw.js`).
- Produces: `counterShiftAct(ctx: { db, bucket, nowS, rand, runs? }, player: any /* who.player */, body, env): Promise<object>` (the route passes `env`; the switch is read as `(ctx.runs ?? counterRuns)()`).
  - Body common: realm `at` fields (as tavern), `txn` (`/^[A-Za-z0-9_-]{8,80}$/`), `op`, `version` (all ops but `read`), `vendor: { map, id }` (via `vendorOf`).
  - `op: 'read'` → `{ ok, version, view: { phase, index, streak, earned, sold, customer: counterView | null, dayLeft } | null }`.
  - `op: 'open'` → checks: the switch (else `counter-off`), `marketOpenFor(player, env)`, linked account, the station is a `home_decor` row with `json_extract(place,'$.station') = 'vendor'` in a home with `player = player.id AND guild_id IS NULL AND (deed = 0 OR char_id = character)` (the `OWNS` rule of `decor.js`), the save's `interior.building` is that home (`buildingKey` and `townMapId === map`), no live shift elsewhere (`counter-other-shift`), counter gold left today. Creates state `{ shift, map, vendor, region /* homes.region */, seed /* rand u32 */, started, index: 0, phase: 'idle', customer: null, streak: 0, sold: 0, earned: 0, offers: 0, dealtAt: 0 }`.
  - `op: 'next'` → phase `idle`, `nowS - dealtAt >= COUNTER_NEXT_MIN_S` (else `counter-too-soon`), `index < COUNTER_CUSTOMERS`; reads the shelf (`market_listings` with `vendor_map = map AND vendor_id = id AND state = 'open' AND currency = 'gold' AND kind = 'item' AND own + bought <= 1`), filters `counterTakes` + `lawfulItem` + `!goodRefusal`, builds `{ id, worth, cap }`, calls `dealCustomer` with `headroom` = 50,000 − today's counter gold; `null` → phase `done`, answer `{ ok: true, ended: 'cap', view }`. Else phase `haggle`, `dealtAt = nowS`, `index + 1`.
  - `op: 'ask', pct` → phase `haggle`, `offers < COUNTER_OFFERS_MAX` (else `counter-rate`). If the wanted listing is no longer open/unchanged → `{ ok, outcome: 'gone' }`, phase `idle`, streak kept. Else `askCustomer`; on `sale` settle (below); on `walk` streak 0, phase `idle`; on `counter` keep `haggle`. Streak rule: a sale at `pct >= 100` makes `streak + 1`, a sale under 100 sets it to 0; `counterRep` is computed with the streak after the sale. Every answer carries `view`.
  - `op: 'refuse'` → phase `idle`, streak unchanged.
  - `op: 'close'` → phase `done`.
  - Settlement batch on `sale` (one `db.batch`, beside the shift CAS update and the receipt, as tavern does): guarded `INSERT INTO counter_sales … SELECT … FROM market_listings l WHERE l.id = ? AND l.state = 'open' AND l.price = ? … AND (today's counter gold + gold) <= 50000 AND market_gold + gets <= MARKET_GOLD_HELD_MAX`, `mustChange(db)`, `UPDATE market_listings SET own = 0, bought = 0, state = 'sold', closed_at = ?`, `market_gold` upsert of `gets` for the listing's `(seller, char_id)`, `faucetStatement(db, 'counter', hour, gets)`, `escrowSpentSteps` when the item has a ledger key, `patronActStatements(db, seller, map, day)`, `UPDATE players SET counter_ledger = counter_ledger + gold, counter_today = CASE WHEN counter_day = ?day THEN counter_today + gold ELSE gold END, counter_day = ?day WHERE id = ?`. When `counterRep(pct, streak) > 0`, `prepareRealmRecord` adds it to `record.factionRep` for faction 2004 (clamped to 100) exactly as tavern adds Bards' rep, and the answer carries `rep` and `realm.seq`. The answer carries `gold`, `title` (`counterTitleCrossed`) and the new `view`.
  - Every patron-relevant op (`open`, `next`, `ask`) also runs `UPDATE market_listings SET patron_hour = ?hour WHERE vendor_map = ? AND vendor_id = ? AND state = 'open' AND (patron_hour IS NULL OR patron_hour < ?hour)` with `hour = floor(nowS / PATRON_HOUR_S)`, so patron catch-up never sells the shelf for shift hours.
  - Replays, `version` CAS (`counter-version`), lease checks and the failure path mirror `tavernServiceAct` line for line. Shifts past `COUNTER_SHIFT_MAX_S` answer `counter-expired` on any op but `read`/`open`.
  - Errors are added to the client refusal words in Task 4: `counter-bad`, `counter-version`, `counter-place`, `counter-not-yours`, `counter-other-shift`, `counter-too-soon`, `counter-rate`, `counter-expired`, `counter-off`, `counter-empty` (no listing can be offered at all at `open`).
- Migration `0250_counter.sql` (comment header like `0217_farm_work.sql`):
  - `counter_shifts (character TEXT PRIMARY KEY REFERENCES realm_characters(id) ON DELETE CASCADE, player TEXT NOT NULL, version INTEGER NOT NULL, state TEXT NOT NULL, updated_at INTEGER NOT NULL)`
  - `counter_txns (character, txn, result, at, PRIMARY KEY (character, txn))` as `tavern_service_txns`.
  - `counter_sales (listing TEXT PRIMARY KEY, player TEXT NOT NULL, char_id TEXT NOT NULL, seller TEXT NOT NULL, map INTEGER NOT NULL, kind TEXT NOT NULL, pct INTEGER NOT NULL, price INTEGER NOT NULL, tax INTEGER NOT NULL, fee INTEGER NOT NULL, gets INTEGER NOT NULL, at INTEGER NOT NULL, day INTEGER NOT NULL)` + index on `(player, day)`.
  - `ALTER TABLE players ADD COLUMN counter_ledger INTEGER NOT NULL DEFAULT 0; … counter_day INTEGER NOT NULL DEFAULT -1; … counter_today INTEGER NOT NULL DEFAULT 0;`

- [ ] **Step 1: Write the failing tests** in `tools/counterServer.test.mjs`, building a fixture like `fixture()` in `tools/tavernServiceServer.test.mjs` plus minimal `players`, `homes`, `home_decor`, `market_listings`, `market_gold`, `realm_faucets`, `item_uids` tables (columns the statements touch) and migration 0250; seed one linked player, one home with a vendor station, three single-item listings (worth via a known template), and a save whose `interior.building` is that home. Pass `rand` that returns fixed bytes and `runs: () => true`. Tests:
  - `open` then `next` returns a `view.customer` with no `budget`/`patience`/`mood`/`cap` anywhere in the JSON text of the answer.
  - `next` twice within 15 s → `counter-too-soon`; at +15 s → ok.
  - `ask` with the dealt customer's secret budget (read from `counter_shifts.state` in the test) → `outcome: 'sale'`; the listing is `sold`; `market_gold.gold` rose by `gets`; `realm_faucets` has a `counter` row; `players.counter_ledger` and `counter_today` equal the price.
  - Replaying that `ask` with the same `txn` returns `replayed: true` and `market_gold` is unchanged.
  - Selling the wanted listing directly in SQL before `ask` → `outcome: 'gone'`, no `market_gold` change, `streak` unchanged.
  - With `counter_today = 50_000 - 150` for today and every listing's cap ≥ 200 → `next` answers `ended: 'cap'` and the shift is `done`.
  - `ask` with `pct: 7`, `205`, `'x'`, and `ask` in phase `idle` → `counter-bad`, state version unchanged.
  - `open` from a save standing in another building → `counter-place`; on a home of another player → `counter-not-yours`.

- [ ] **Step 2: Run to see them fail**
  Run: `node --test tools/counterServer.test.mjs`
  Expected: FAIL, cannot find module `../server-account/src/counterShift.js`.

- [ ] **Step 3: Write the migration, `counterShift.js`, the faucet kind, the route, `ROUTES`, and the version bump.**

- [ ] **Step 4: Run the tests and the route check**
  Run: `node --test tools/counterServer.test.mjs tools/counterLaw.test.mjs && node tools/routesCheck.mjs`
  Expected: all PASS; routesCheck prints no missing route.

- [ ] **Step 5: Commit**
  ```bash
  git add server-account/migrations/0250_counter.sql server-account/src/counterShift.js server-account/src/budget.js server-account/src/routes/townRoutes.js server-account/src/service.js selfhost/accounts.toml tools/counterServer.test.mjs
  git commit -m "Counter: account service shift route, per-sale settlement and daily cap"
  ```

---

### Task 3: League ledger titles

**Files:**
- Modify: `src/net/identityToken.js` (`TITLES` gains the five keys)
- Modify: `src/ui/playerBadge.js` (`TITLE_TEXT` names; `TITLE_RGBA` colours in a coin family: peddler `[0.55,0.45,0.30,1]`, shopkeeper `[0.72,0.58,0.30,1]`, tradesmerchant `[0.85,0.68,0.25,1]`, merchantprince `[0.95,0.78,0.20,1]`, coinsovereign `[1,0.86,0.10,1]`)
- Modify: `server-account/src/titles.js` (`titlesHeld`: inside the `handle` block, `for (const t of counterTitlesFor(player?.counter_ledger)) if (!held.includes(t)) held.push(t);`)
- Modify: `src/ui/collections/wardrobeCatalogue.js` (five `E('world', 'open', () => t('coll.how.<key>', 'Earn <N> gold selling at your own shop counter.'))` entries beside the farm titles)
- Test: `tools/counterTitles.test.mjs`

**Interfaces:**
- Consumes: `counterTitlesFor` (Task 1); `players.counter_ledger` (Task 2; `SELECT *` already loads it).

- [ ] **Step 1: Write the failing test**: `titlesHeld({ handle: 'a', counter_ledger: 600_000 }, {})` includes `peddler`, `shopkeeper`, `tradesmerchant` and not `merchantprince`; `titlesHeld({ counter_ledger: 600_000 }, {})` (guest, no handle) includes none of them; every `COUNTER_TITLES` key is in `TITLES` and has a `TITLE_TEXT` entry.
- [ ] **Step 2: Run** `node --test tools/counterTitles.test.mjs` — Expected: FAIL.
- [ ] **Step 3: Make the four edits.**
- [ ] **Step 4: Run** `node --test tools/counterTitles.test.mjs` — Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add src/net/identityToken.js src/ui/playerBadge.js server-account/src/titles.js src/ui/collections/wardrobeCatalogue.js tools/counterTitles.test.mjs
  git commit -m "Counter: League ledger titles"
  ```

---

### Task 4: Client counter host, words and haggle window

**Files:**
- Create: `src/trade/counter/counterHost.js`
- Create: `src/trade/counter/counterWords.js`
- Create: `src/ui/counterWindow.js`
- Test: `tools/counterHost.test.mjs`

**Interfaces:**
- Consumes: `/v1/counter/shift` answers (Task 2); `counterView` shape, constants and `COUNTER_KINDS` (Task 1); `tallySkill`, `SKILLS` (`src/characters/skills.js`); `changeReputation` (`src/guilds/factionRep.js`).
- Produces:
  - `createCounterHost(deps)` where `deps = { entity: () => any, hour: () => number, act: ((body, apply) => Promise<any>) | null, vendor: () => ({ map, id }) | null, say: (line: string) => void, showWindow: (view) => void, closeWindow: () => void, nameOfWant: (listingId: string) => string, customers: { arrive(res: number, kind: string): void, leave(happy: boolean): void, clear(): void } | null, now?: () => number }`. Returns `{ offerRow(): { label, action } | null, open(): Promise<void>, read(): Promise<void>, frame(dt: number): void, live(): boolean, close(): Promise<void> }`.
    - `offerRow()` is non-null only for the owner at their own online trader with `counterRuns()`, and only in the living day's business hours (`PATRON_OPEN_H`, 9 to 17, read from `deps.hour()`, a new dep returning the sky hour): label `t('counter.open', 'O: open the shop')`. Outside the hours it says `t('counter.closedHours', 'Customers only come by between 9 and 17.')`.
    - Flow: `open` → `next` immediately → show window; after each `sale`/`walk`/`gone`/`refuse` the host waits until `COUNTER_NEXT_MIN_S` since the last walk-in (the walk-out plays meanwhile) and sends `next`; after the sixth customer or `ended: 'cap'` it shows the shift summary line and clears.
    - Each `ask` answer: `tallySkill(entity, SKILLS.Mercantile, 1)` and, for a kind with a skill, `tallySkill(entity, kind.skill, 1)`; on `sale` one more Mercantile tally. Rep is applied in the `apply` callback with `changeReputation(entity.factionRep, 2004, rep)`, as `tavernServiceHost` applies Bards' rep. A `title` in the answer is said with `counterTitleLine(title)`.
    - Requests carry a fresh `txn`; an unanswered request keeps its `txn` for retry (as the tavern host). `busy` blocks a second request while one is out.
    - `read()` is called on entering the home; a live shift rebuilds the window and calls `customers.arrive(view.customer.res, view.customer.kind)`.
  - `counterWords.js`: `counterKindName(kind)`, `counterGreeting(kind, wantName, offerGold)`, `counterCounterLine(kind, offerGold)`, `counterSaleLine(kind, gold)`, `counterWalkLine(kind)`, `counterGoneLine()`, `counterSummaryLine({ sold, earned })`, `counterTitleLine(title)`, `counterRefusalText(error)` — every string through `t('counter.…', fallback)`; creature greetings say they speak through gestures when `read` is `null`.
  - `createCounterWindow({ view, worthGold: number, onAsk(pct), onRefuse(), onClose() })` in `src/ui/counterWindow.js`: shows the customer, the item name, their offer as gold and %, the read band (or "You can't read them"), and a dial 10–200 in steps of 5 driven by Left/Right (±5), Up/Down (±25), Enter to ask, R to refuse, Esc to close the shop; touch buttons for the same. The dial shows the gold for the chosen %. It uses the active skin the way `src/ui/tavernServiceWindow.js` does, and has a `waiting` state ("{name} weighs your offer…") while a request is out, never a spinner.

- [ ] **Step 1: Write the failing tests** in `tools/counterHost.test.mjs` with a fake `act` that records bodies and returns scripted answers, a fake entity `{ skillUses: new Array(35).fill(0), skills: new Array(35).fill(20), factionRep: { ids: [2004], rep: [0] } }`, and fake `customers`/`showWindow`:
  - `open()` sends `op: 'open'` then `op: 'next'`, and `customers.arrive` is called with the answer's `res` and `kind`.
  - An `ask` answered `outcome: 'sale'` with `rep: 1` raises Mercantile `skillUses` by 2 and faction 2004 rep by 1 (through `apply`).
  - An `ask` for a noble answered `counter` raises Etiquette `skillUses` by 1.
  - After a `walk`, no `next` is sent before 15 s of fake time have passed in `frame`; one is sent after.
  - `read()` answered with a live `haggle` view shows the window and calls `customers.arrive` once.
  - A thrown `act` keeps the same `txn` on the retry.
- [ ] **Step 2: Run** `node --test tools/counterHost.test.mjs` — Expected: FAIL.
- [ ] **Step 3: Implement the three files.**
- [ ] **Step 4: Run** `node --test tools/counterHost.test.mjs` — Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add src/trade/counter/counterHost.js src/trade/counter/counterWords.js src/ui/counterWindow.js tools/counterHost.test.mjs
  git commit -m "Counter: client host, words and haggle window"
  ```

---

### Task 5: Customers in the room and wiring into the world

**Files:**
- Create: `src/trade/counter/counterCustomers.js`
- Modify: `src/scenes/worldModes.js` (`openHomeVendor`: for the owner, show a `ChoiceWindow` with `T: the trader's shelf` (today's `host.homeVendor.open`) and the host's `offerRow()`; construct `createCounterHost` beside `createTavernServiceHost`; call its `read()` on entering an owned home, `frame(dt)` in the interior frame, and draw the customers with the room's other people)
- Modify: `src/scenes/world.js` (`counterAct: realmSession ? (body, apply) => realmGoldAct({ session: realmSession, checkpoint: () => onlineCheckpoint(), needsAnswer: true, apply, read: body.op === 'read', call: (at) => accountCall(realmIoNow(), '/v1/counter/shift', { ...body, ...at }) }) : null` beside `tavernAct`)
- Test: `tools/counterCustomers.test.mjs`, browser probe `tools/counterUiProbe.mjs`

**Interfaces:**
- Consumes: `createCounterHost` deps (Task 4); `patronOf(seed, residents)` (`src/systems/livingWorld/patrons.js`); the town's residents through the living world host (`livingTownOfMap(mapId).residents`, `src/systems/livingWorld/livingWorldHost.js`); `createTravellerSprites` as `livingIndoors` is given it at `livingWorldHost.js:574-576`.
- Produces: `createCounterCustomers({ sprites, residents: () => any[], door: () => number[] | null, counter: () => number[] | null, collider: () => any })` → `{ arrive(res: number, kind: string): void, leave(happy: boolean): void, clear(): void, frame(dt: number): void, draw(...sameArgsAsLivingIndoorsDrawBodies): void, standing(): boolean }`. One customer at a time: the resident `patronOf(res, residents())` (a creature kind keeps that resident's body; dress or flat is a later art task) walks from `door()` (the home's landing, `interiorCtx.landing`) to 1.2 m in front of `counter()` (the vendor piece's position) at `INDOOR_WALK_SPEED`, faces the counter, and on `leave` walks back to the door and vanishes. With no residents (town not loaded) it shows a generic townsperson.

- [ ] **Step 1: Write the failing test** in `tools/counterCustomers.test.mjs` with a fake `sprites` recording placements: `arrive` then `frame` for 10 s places the customer within 1.3 m of the counter; `leave` then `frame` for 10 s removes them; `arrive` twice in a row replaces the first customer.
- [ ] **Step 2: Run** `node --test tools/counterCustomers.test.mjs` — Expected: FAIL.
- [ ] **Step 3: Implement `counterCustomers.js`** and the wiring. Keep `worldModes.js` and `world.js` additions to construction, the vendor row, and frame/draw/enter hooks.
- [ ] **Step 4: Run** `node --test tools/counterCustomers.test.mjs && node tools/worldBudgetCheck.mjs` — Expected: PASS; budget check passes.
- [ ] **Step 5: Browser check.** With `ARENA2_PATH=/home/claude/dfdata/arena2`, run `npm run dev` and `node selfhost/start.mjs`; write `tools/counterUiProbe.mjs` (Playwright, modelled on `tools/tavernServiceUiProbe.mjs`) that opens the counter window with a scripted view and screenshots the dial in Classic and Enhanced Plus skins. Then in the game: an owner with a stocked trader opens the shop, a customer walks in, a haggle reaches a sale, takings appear on the trader's page, a walkout plays, reload mid-haggle restores the customer.
- [ ] **Step 6: Commit**
  ```bash
  git add src/trade/counter/counterCustomers.js src/scenes/worldModes.js src/scenes/world.js tools/counterCustomers.test.mjs tools/counterUiProbe.mjs
  git commit -m "Counter: customers walk in; open the shop from your trader"
  ```

---

### Task 6: Docs, codex and the full check

**Files:**
- Create: `tools/codex/cards/merchant-counter-overview.md` (≤ 250 words, front matter like `living-world-ii-patrons-and-player-traders.md`: files, routes `/v1/counter/shift`, tables `counter_shifts`, `counter_txns`, `counter_sales`, invariants: budgets never leave the service; per-sale cap 50,000/account/day; patron hours advanced during a shift; traps: `next` waits 15 s)
- Modify: `docs/GUIDE.md` (one row in the feature table: "Merchant's Counter: run your trader as a shop, haggle per customer, League ledger titles (switch `merchantCounter`)" with its files and card)
- Modify: `CHANGELOG.md` (under today's date: "Added: Open your home's trader as a shop and work the counter yourself. Townsfolk, nobles, rogues and creature traders come in with an offer; haggle each sale with Mercantile, Etiquette, Streetwise and the creature tongues. Gold earned at the counter fills your Merchants' League ledger and earns five new titles, from Peddler to Coin Sovereign.")

- [ ] **Step 1: Write the card, the guide row and the changelog line.**
- [ ] **Step 2: Run the codex diff and check**
  Run: `npm run codex -- diff main HEAD && npm run codex:check`
  Expected: the diff lists the new modules/route/tables; check passes.
- [ ] **Step 3: Run every counter test and the full check**
  Run: `node --test tools/counter*.test.mjs && npm run check`
  Expected: all tests PASS; lint, worldBudgetCheck, routesCheck, codex:check, types and build all pass.
- [ ] **Step 4: Commit and push**
  ```bash
  git add tools/codex/cards/merchant-counter-overview.md docs/GUIDE.md CHANGELOG.md
  git commit -m "Counter: card, guide row and changelog"
  git push -u origin claude/vibrant-albattani-l8ebn4
  ```
