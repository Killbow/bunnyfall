# Overland Trade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Solo land trading: buy goods from a Trade Manager, haul them in your own wagon over roads that can cost you
crates, and sell them to a city's Trade Administrator, with full price only along a chain of regions you have invested
contribution points in.

**Architecture:** Pure laws in `src/trade/overland/` (goods, region graph, market, merchant book, road danger), all
state in the character save under one mod save key, a Trade window opened from the Wagon Yard keeper, and small guards
in the item-transfer and wagon code. No server routes or tables.

**Tech Stack:** Plain ES modules with `// @ts-check`, `node:test` tests in `tools/*.test.mjs`
(`node --test tools/<name>.test.mjs`), DOM windows in `src/ui/`.

**Spec:** `docs/archive/superpowers/specs/2026-12-01-overland-trade-design.md`

## Global Constraints

- Work on a branch `feat/overland-trade` in a worktree cut from `main`. Never merge to `main` unattended.
- Hosts do not grow: `world.js`, `worldModes.js`, `exterior.js` get wiring lines only. `node tools/worldBudgetCheck.mjs`
  must pass.
- Every player-facing string is `t('trade.<key>', 'English')`; run `node tools/l10nExtract.mjs` at the end.
- Tag fork changes with a `BUNNYFALL` comment where they touch existing files.
- Unlinked sale pays **30%** of value (`LINK_PAY = 0.3`). Hold-up takes **up to 30%** of crates (`HOLDUP_TAKE = 0.3`).
- Land only: regions are neighbours across land borders only; region 31 (sea coast), region `<= 0`, and Eltheric
  regions (politic `>= 128 + ETHER_REGION`, see `src/world/ethericSea.js`) never join the graph.
- Trade goods never leave the wagon except by sale, hold-up, or the owner destroying them.
- A loaded wagon cannot be summoned or sent to the stables, never follows instant travel, and stays physical even with
  Physical Persistence off. The merchant may teleport freely.
- A parked loaded wagon is never robbed while its owner is away.
- `npm run check` passes before the branch is offered.

## Review Focus

1. **Stacks from different origins merging.** Two crates of Timber bought in different regions must stay separate
   stacks, or the origin (and the link check) of one is lost. Test in Task 2.
2. **Selling where you bought.** A sale in the buying region itself is linked if that region is invested, with zero
   distance bonus; it must not throw or divide by zero. Test in Task 4.
3. **Withdrawing points from a region on a loaded chain.** Allowed (the spec says withdrawing is always free); the
   chain is checked at sale time, not at purchase. Test in Task 5.
4. **Renown dropping or offline play.** Points earned never go below points invested: if earned falls (offline
   character level lower than online Renown), investments stay but no new ones are allowed until earned exceeds spent.
   Test in Task 5.
5. **Hold-up with an empty or nearly empty wagon.** One crate: the take rounds to at least one crate when any are
   carried; zero crates: no hold-up is rolled. Test in Task 9.

---

### Task 0: Branch and worktree

- [ ] **Step 1:** Create the worktree with superpowers:using-git-worktrees, branch `feat/overland-trade` from `main`.
- [ ] **Step 2:** Copy `docs/archive/superpowers/specs/2026-12-01-overland-trade-design.md` and this plan into the worktree.
- [ ] **Step 3: Commit** `docs: overland trade design and plan`.

---

### Task 1: Land goods and their item templates

**Files:**
- Create: `src/trade/overland/landGoods.js`
- Modify: `src/items/itemLaw.js` (add `import '../trade/overland/landGoods.js';` beside the other side-effect imports)
- Modify: `src/trade/shopStock.js` (ordinary shops neither stock nor buy land goods, like `goodOfTemplate`)
- Test: `tools/landGoods.test.mjs`

**Interfaces:**
- Produces:
  - `LAND_GOODS_TEMPLATE = 2200` (templates 2200 to 2215 are free; checked 2026-12-01).
  - `LAND_GOODS: readonly { id, name, unit, units, base, kg, tier: 1|2|3|4, climates: readonly ClimateKey[], icon }[]`
  - `ClimateKey = 'desert'|'mountain'|'rainforest'|'swamp'|'subtropical'|'mountainWoods'|'woodland'|'hauntedWoodland'`
  - `climateKeyOf(climateIndex: number): ClimateKey|null` (224, 225 desert; 226 mountain; 227 rainforest; 228 swamp;
    229 subtropical; 230 mountainWoods; 231 woodland; 232 hauntedWoodland; anything else null)
  - `landGoodById(id)`, `landGoodTemplate(id)`, `landGoodOfTemplate(templateIndex)`, `isLandGood(item): boolean`
  - `mintLandGood(id: string, n: number, from: number): item` (sets `tradeFrom`, see Task 2)
  - `TIER_LEVEL = { 1: 1, 2: 10, 3: 20, 4: 35 }` (trading level needed to buy)
  - `TIER_STOCK = { 1: 40, 2: 20, 3: 10, 4: 5 }` (daily crates per good per town)

The goods (builder's call, recorded here):

| id | name | base | kg | tier | climates |
|---|---|---|---|---|---|
| timber | Timber | 8 | 15 | 1 | woodland, mountainWoods, hauntedWoodland |
| salt | Salt | 6 | 12 | 1 | desert, subtropical |
| hides | Hides | 10 | 12 | 1 | mountain, mountainWoods, swamp |
| clay | Potter's Clay | 9 | 14 | 1 | subtropical, rainforest, swamp |
| barley | Barley | 7 | 12 | 1 | woodland, subtropical |
| dyes | Dyes | 24 | 6 | 2 | rainforest, swamp |
| copper | Copper Ore | 22 | 10 | 2 | mountain, desert, mountainWoods |
| honey | Honey | 26 | 8 | 2 | woodland, hauntedWoodland |
| linen | Linen | 20 | 6 | 2 | subtropical, woodland |
| glass | Glassware | 55 | 5 | 3 | desert, subtropical |
| furs | Furs | 60 | 5 | 3 | mountain, mountainWoods, woodland |
| incense | Incense | 65 | 3 | 3 | desert, rainforest |
| tinctures | Herbal Tinctures | 50 | 3 | 3 | swamp, hauntedWoodland, rainforest |
| curios | Dwarven Curios | 180 | 4 | 4 | mountain, desert |
| silverwork | Silverwork | 160 | 3 | 4 | mountain, woodland, mountainWoods |
| saffron | Saffron | 200 | 1 | 4 | subtropical, rainforest, desert |
| nightshade | Nightshade Essence | 170 | 1 | 4 | hauntedWoodland, swamp |

(17 goods: templates 2200 to 2216.)

- [ ] **Step 1: Write the failing tests** in `tools/landGoods.test.mjs`:
  - `every climate has a good of every tier`: for each of the 8 climate keys and tiers 1 to 4, at least one good.
  - `templates are 2200 onward in list order`: `landGoodTemplate('timber') === 2200`, `landGoodTemplate('nightshade') === 2216`, `landGoodOfTemplate(2217) === null`.
  - `templates are registered and stackable`: after `await import('../src/items/itemLaw.js')`, `templateByIndex(2200).name === 'Timber'` and `.stackable === true`.
  - `no other module claims 2200..2216`: every custom row with index in range has a name from `LAND_GOODS`.
  - `climateKeyOf`: `224 -> 'desert'`, `231 -> 'woodland'`, `223 -> null`.
  - `shops refuse land goods`: the `shopStock.js` predicate that refuses sea goods also refuses `mintLandGood('salt', 1, 0)`.
- [ ] **Step 2:** Run `node --test tools/landGoods.test.mjs`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `landGoods.js` on the pattern of `src/systems/naval/tradeGoods.js` (`GOODS_ROWS`,
  `registerCustomTemplates`, `mintCondition(setItemFields(...))`), group `UselessItems2`, rarity `2 + tier`. Pick icons
  from archives 205 and 254 as the sea goods do. Add the import to `itemLaw.js` and the refusal to `shopStock.js`.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5: Commit** `trade: land goods and their templates`.

---

### Task 2: Where a crate was bought (`tradeFrom`)

**Files:**
- Modify: `src/items/itemFields.js` (new field `tradeFrom`)
- Modify: the stack-merge test used when items join a list (find it with `npm run codex -- module src/items/inventory.js`; merging must compare `tradeFrom`)
- Modify: `src/trade/overland/landGoods.js`
- Test: `tools/landGoods.test.mjs`

**Interfaces:**
- Produces: `packFrom(region: number, px: number, py: number): number` = `region * 1_000_000 + py * 1000 + px`;
  `unpackFrom(n): { region, px, py } | null` (null for anything not a safe non-negative integer or region outside
  1..61). `tradeFrom` is a validated item field (safe integer `0..61_999_999`).

- [ ] **Step 1: Write the failing tests:**
  - `packFrom round-trips`: `unpackFrom(packFrom(17, 412, 203))` deep-equals `{ region: 17, px: 412, py: 203 }`.
  - `bad tradeFrom is rejected`: `validItemField('tradeFrom', -1) === false`, `validItemField('tradeFrom', 1.5) === false`, `validItemField('tradeFrom', 5_000_000) === true`.
  - `crates from two regions never merge`: adding `mintLandGood('timber', 5, packFrom(17, 1, 1))` then `mintLandGood('timber', 5, packFrom(18, 1, 1))` to one list through the inventory's own add/merge function leaves two stacks of 5. Same origin twice leaves one stack of 10.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Add `tradeFrom` to `ITEM_FIELDS` with its validator; make the merge compare it; `mintLandGood` sets it.
- [ ] **Step 4:** Run. Expected: PASS. Also run `node --test tools/` for any item test that lists every field.
- [ ] **Step 5: Commit** `trade: crates remember where they were bought`.

---

### Task 3: The region graph

**Files:**
- Create: `src/trade/overland/regionGraph.js`
- Create: `tools/tradeRegionsReport.mjs` (needs `ARENA2_PATH`)
- Test: `tools/regionGraph.test.mjs`

**Interfaces:**
- Produces:
  - `regionOfPolitic(p: number): number|null` = `p - 128` when that is in `1..61` and not `31`; otherwise null.
  - `buildRegionGraph(politicAt: (x, y) => number, w = 1000, h = 500): Map<number, Set<number>>` — two regions are
    neighbours when two 4-connected pixels hold them.
  - `regionCost(townCount: number): 1|2|3` — `<= 10` towns 1, `<= 30` towns 2, else 3.
  - `chainLinked(graph, invested: Set<number>, from: number, to: number): boolean` — breadth-first search over
    `invested` only; `from` and `to` must both be invested; `from === to` is linked when invested.
  - `chainPath(graph, invested, from, to): number[]|null` — the regions of the shortest linked path, for the window.

- [ ] **Step 1: Write the failing tests** with a fake 6x3 map:
  ```
  A A B B C C        A=129 (1)  B=130 (2)  C=131 (3)
  A A B B 0 C        0 = water, 159 = region 31 (coast)
  D D 159 159 E E    D=132 (4)  E=133 (5)
  ```
  - `neighbours across land`: graph has 1-2, 2-3, 1-4; not 2-5 (only through coast 31); not 4-5.
  - `coast and water never join`: no key 31, no key 0.
  - `linked chain`: invested {1,2,3}: `chainLinked(g, inv, 1, 3) === true`; invested {1,3}: false.
  - `both ends must be invested`: invested {2,3}: `chainLinked(g, inv, 1, 3) === false`.
  - `same region`: invested {4}: `chainLinked(g, inv, 4, 4) === true`; invested {}: false.
  - `chainPath`: invested {1,2,3} gives `[1, 2, 3]`.
  - `regionCost`: `10 -> 1`, `11 -> 2`, `31 -> 3`.
- [ ] **Step 2:** Run `node --test tools/regionGraph.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement. The graph is built once per session from `maps.getPoliticIndex` and cached in memory.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Write `tools/tradeRegionsReport.mjs`: loads the maps from `ARENA2_PATH`, builds the graph, prints the
  connected components with region names (`REGION_NAMES` in `src/formats/mapsTables.js`), and whether High Rock and
  Hammerfell connect without the Wrothgarian Mountains (Cromwark). Run it if `ARENA2_PATH` is set and paste the output
  into the commit message; the spec accepts either answer.
- [ ] **Step 6: Commit** `trade: region graph for linking`.

---

### Task 4: The market (prices, demand, rumors, trading level)

**Files:**
- Create: `src/trade/overland/tradeMarket.js`
- Test: `tools/tradeMarket.test.mjs`

**Interfaces:**
- Consumes: `LAND_GOODS`, `TIER_LEVEL`, `TIER_STOCK` (Task 1); `townBuyFactor`/prosperity from `src/net/townEconLaw.js`.
- Produces (all pure; day = `floor(worldMinutes / 1440)`; seeds use `mulberry32` and `hashKey` as `harbourBoard.js` does):
  - `goodsMadeIn(climate: ClimateKey): Good[]`
  - `buyPrice(good): number` = `good.base`
  - `stockToday(mapId, goodId, day): number` = `TIER_STOCK[tier]` (fixed; Task 5 subtracts what you bought)
  - `demandOf(cityMapId, goodId, day, prosperity = 50): number` in `[DEMAND_MIN 0.7, DEMAND_MAX 1.5]`, seeded, then
    `+ (prosperity - 50) / 500`, clamped.
  - `distanceBonus(from: {px,py}, to: {px,py}): number` = `min(DIST_BONUS_MAX 1.0, hypot * DIST_PER_PX 0.004)`
  - `bargainOf(level): number` = `level * BARGAIN_PER_LEVEL 0.01`
  - `salePrice({ good, from, to, linked, demand, level, n }): { each, total, parts: { base, distance, demand, bargain, linked } }`
    using `each = floor(base * (1 + distance) * demand * (1 + bargain) * (linked ? 1 : LINK_PAY))`, minimum 1.
  - `rumorsOf(cityMapId, day, prosperity): { goodId, demand }[]` — the two highest-demand goods with demand `>= RUMOR_AT 1.3`.
  - `rumorFresh(rumorDay, day): boolean` — true for the rumor's day and the next.
  - `RUMOR_REACH_PX = 60`.
  - `tradeXpFor({ total, linked, tier, distancePx }): number` = `floor(total / 10 * (linked ? 1 : 0.5) * (1 + (tier - 1) * 0.25))`
  - `tradeLevelOf(xp): number` with `xpForTradeLevel(n) = 25 * n * n`, capped at `TRADE_LEVEL_MAX 50`.
  - `tierOpen(tier, level): boolean` = `level >= TIER_LEVEL[tier]`.

- [ ] **Step 1: Write the failing tests:**
  - `same day same market`: `demandOf(1234, 'salt', 900)` equals itself on a second call; differs for some other day in 900..930.
  - `demand stays in range` for 500 random (seeded) cities and days.
  - `distance bonus capped`: `distanceBonus({px:0,py:0},{px:600,py:0}) === 1`; `({px:0,py:0},{px:100,py:0}) === 0.4`.
  - `selling where you bought` (Review Focus 2): same `from` and `to`, `linked: true`, `demand: 1`, level 1: `each === floor(base * 1 * 1 * 1.01)`, no throw.
  - `unlinked pays 30%`: timber, distance 0, demand 1, level 0, linked false: `each === floor(8 * 0.3) === 2`.
  - `price parts add up`: `parts.linked === false` and `parts.distance === 0.4` for a 100 px trip.
  - `rumors are strong wants only`: every rumor has `demand >= 1.3`, at most 2.
  - `rumorFresh(10, 10) && rumorFresh(10, 11) && !rumorFresh(10, 12)`.
  - `level curve`: `tradeLevelOf(0) === 1` (everyone starts at 1); `tradeLevelOf(99) === 1`; `tradeLevelOf(100) === 2` (`xpForTradeLevel(2) === 100`); `tradeLevelOf(1e9) === 50`.
  - `tiers`: `tierOpen(4, 34) === false`, `tierOpen(4, 35) === true`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5: Commit** `trade: market law`.

---

### Task 5: The merchant's book (points, investments, level, save)

**Files:**
- Create: `src/trade/overland/tradeBook.js`
- Test: `tools/tradeBook.test.mjs`

**Interfaces:**
- Consumes: `regionCost`, `chainLinked` (Task 3); `tradeLevelOf` (Task 4).
- Produces:
  - `TRADE_VENDOR = 'OverlandTrade'`; registered with `registerModSaveData` (`src/saves/modSaveData.js`), on the
    pattern of `src/systems/hunt/gatheredLog.js`.
  - `CP_START = 5`, `CP_PER_LEVEL = 1`; `pointsEarned(renown: number|null, charLevel: number): number` =
    `CP_START + CP_PER_LEVEL * (renown ?? charLevel)`.
  - `createTradeBook(rec?)` returning:
    - `invested(): Set<number>`, `spent(costOf: (r) => number): number`
    - `invest(region, { earned, costOf }): { ok: true } | { ok: false, reason: 'points'|'held' }`
    - `withdraw(region): { ok: boolean }` (always allowed when held)
    - `xp()`, `addXp(n)`, `level()`
    - `boughtToday(mapId, goodId, day): number`, `noteBought(mapId, goodId, day, n)` (only today's rows kept)
    - `heardRumors(): { city, goodId, demand, day }[]`, `hearRumors(list, day)` (stale ones dropped, at most 24)
    - `stolen(): { hideout: string, item: object, day: number }[]`, `noteStolen(hideout, items, day)`,
      `takeStolen(hideout): object[]` (at most 40 kept, 14 days)
    - `toSave()`: a plain object; `createTradeBook(toSave())` restores it exactly.
  - Saved shape: `{ v: 1, inv: number[], xp: number, bought: [mapId, goodId, day, n][], rumors: [...], stolen: [...] }`.
    Unknown or malformed rows are dropped on restore, never thrown on.

- [ ] **Step 1: Write the failing tests:**
  - `invest within points`: earned 6, cost 2 each: two invests ok, third `{ ok: false, reason: 'points' }`.
  - `withdraw is free and always allowed` (Review Focus 3): invest 1 and 2, withdraw 1: `ok`, `invested()` is `{2}`.
  - `earned falling below spent` (Review Focus 4): invest to 6 of 6, then `invest(r, { earned: 3 })` refuses with
    `'points'`, and `invested()` is unchanged.
  - `pointsEarned(null, 12) === 17`; `pointsEarned(50, 3) === 55`.
  - `round-trip`: a book with investments, xp 140, a bought row, a rumor and a stolen crate survives `toSave()` →
    `createTradeBook()` deep-equal.
  - `bad save rows dropped`: `createTradeBook({ v: 1, inv: [1, 'x', 999], xp: -5 })` gives `invested()` `{1}`, `xp() === 0`.
  - `old days forgotten`: `noteBought(1, 'salt', 10, 5)` then `boughtToday(1, 'salt', 11) === 0`.
  - `stolen kept 14 days, at most 40`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5: Commit** `trade: the merchant's book and its save`.

---

### Task 6: The cargo lock

**Files:**
- Create: `src/trade/overland/cargoLock.js`
- Modify: `src/items/itemTransfer.js` (`planTake`: refuse a land good leaving the wagon; new `REFUSAL.tradeGoods`)
- Modify: `src/trade/tradePack.js` (`packTradeRefusal`: refuse land goods outright, as a second guard)
- Modify: `src/travel/horseCart.js` (`summonTransport`, `sendTransportAway`, `wagonGoesOnJourney`, the persistence
  setting arm near line 251)
- Test: `tools/cargoLock.test.mjs`

**Interfaces:**
- Consumes: `isLandGood` (Task 1).
- Produces:
  - `wagonHasTradeGoods(entity): boolean` (any `isLandGood` in `entity.wagonItems`)
  - `CARGO_TEXT = { leave, summon, sendAway, journey, persistence }` with `t('trade.lock.*', ...)` wording, e.g.
    `leave`: "Trade goods stay in the wagon until they are sold."
  - `REFUSAL.tradeGoods = { reason: 'tradeGoods', text: CARGO_TEXT.leave }`

- [ ] **Step 1: Write the failing tests:**
  - `planTake refuses a land good from the wagon`: entity with `wagonItems: [crate]`, `planTake(crate, { entity, usingWagon: true })` returns `{ ok: false, refusal: { reason: 'tradeGoods' } }`.
  - `planTake allows ordinary wagon items`: a plain item from the same wagon is `ok`.
  - `packTradeRefusal refuses land goods` for trade, listing, vault and selling.
  - `wagonHasTradeGoods` true with one crate, false with none or with only sea goods.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement the guards. In `horseCart.js`, through a `cargoLocked()` dep that reads
  `wagonHasTradeGoods(playerEntity)`:
  - `summonTransport` and `sendTransportAway` return `{ ok: false, text: CARGO_TEXT.summon / sendAway }` when locked.
  - `wagonGoesOnJourney` returns false when locked, and `handlePreFastTravel` converts the following wagon to wait at
    departure (the existing `convertFollowingTransportToWaitAtDeparture`), saying `CARGO_TEXT.journey` once.
  - With persistence switched off while locked, keep `physicalPersistenceEnabled` true until the wagon is empty and say
    `CARGO_TEXT.persistence`.
- [ ] **Step 4:** Run the test, then `node --test tools/` for item and wagon tests. Expected: PASS.
- [ ] **Step 5: Commit** `trade: trade goods stay in the wagon, and the wagon stays on the road`.

---

### Task 7: Buying and selling

**Files:**
- Create: `src/trade/overland/tradeDesk.js`
- Test: `tools/tradeDesk.test.mjs`

**Interfaces:**
- Consumes: Tasks 1 to 6.
- Produces:
  - `buyGoods(ctx, goodId, n): { ok: true, bought: number, cost: number } | { ok: false, reason: 'reach'|'persistence'|'tier'|'stock'|'gold'|'room'|'notMade' }`
  - `sellGoods(ctx, item, n): { ok: true, sold, gold, linked, parts } | { ok: false, reason: 'notCity'|'reach' }`
  - `quoteSale(ctx, item): { each, linked, parts, path: number[]|null }` (for the window)
  - `ctx = { entity, book, graph, town: { mapId, region, px, py, climate: ClimateKey, isCity, prosperity }, day, wagonNear: boolean, persistence: boolean, wagonKg: number, earnedPoints: number }`
- Gold goes through `addGoldPieces` / the purse helpers the harbour office uses (`src/systems/naval/harbourOffice.js`).
  Bought crates are minted with `packFrom(town.region, town.px, town.py)` and pushed into `entity.wagonItems`,
  clamped to wagon room (`canHoldAmount`), and the book notes the purchase.

- [ ] **Step 1: Write the failing tests** with a fake entity (`goldPieces`, `items: []`, `wagonItems: []`):
  - `buy needs the wagon near` → `'reach'`; `persistence: false` → `'persistence'`.
  - `buy respects tier`: level 1 buying saffron → `'tier'`.
  - `buy only what the town makes`: a woodland town buying salt → `'notMade'`.
  - `buy clamps to stock and room`: 40 timber in stock, wagon room for 10 timber → bought 10, cost 80, gold down 80.
  - `second buy same day sees the lower stock`.
  - `sell only in a city`: not a city → `'notCity'`.
  - `sell linked`: invested chain from origin to city: gold equals `quoteSale(...).each * n`; `linked: true`; xp rises.
  - `sell unlinked pays 30%`: same trip without the chain; `linked: false`.
  - `selling removes crates from the wagon` and partial sells leave the rest.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5: Commit** `trade: buying and selling at the desk`.

---

### Task 8: The Trade window and the Wagon Yard row

**Files:**
- Create: `src/ui/tradeWindow.js` (built like `src/ui/nyxWindow.js`: a window-stack window with tabs)
- Create: `src/trade/overland/tradeHost.js` (builds `ctx` from the live world and opens the window)
- Modify: `src/world/merchantYards/merchantYards.js` (`yardRowsFor('transport')` adds `{ id: 'trade', label: 'Trade goods' }`)
- Modify: `src/world/merchantYards/merchantYardsHost.js` (verb `'trade'` on the transport keeper or sign calls `tradeHost.open(site)`)
- Modify: `src/scenes/world.js` (one wiring line creating `tradeHost` with its deps)
- Test: `tools/tradeWindow.test.mjs` (view model only)

**Decision (builder's call, differs slightly from the spec):** the spec suggested a new yard slot. Yard sites already
fail to fit in some towns (`townPlacesWorld.js` logs "no room"), so the **Wagonwright doubles as Trade Manager**
through a new row, in every yard town (`TownCity`, `TownHamlet`). In cities the same row also sells (Trade
Administrator). Record this in the codex card.

**Interfaces:**
- Consumes: Task 7's `buyGoods`, `sellGoods`, `quoteSale`; Task 5's book; Task 3's graph and `chainPath`.
- Produces: `tradeView(ctx): { buy: Row[], sell: Row[], rumors: Row[], regions: { earned, spent, rows: { region, name, cost, held, neighbours }[] } }`
  — pure, tested; the window only draws it.
- `tradeHost.open(site)` reads: town from the yard site's location (`mapPixelX/Y`, `regionIndex`, climate from
  `maps.getClimateIndex` through `climateKeyOf`, `isCity` = `TownCity`), prosperity from `townEconHost`, Renown from
  `onlineWorld`'s `renownNow` (null offline), wagon reach from `canAccessWagonStorage`.

- [ ] **Step 1: Write the failing tests** for `tradeView`:
  - `locked tiers show the level needed`: a level 1 view of a mountain town lists curios with `locked: 35`.
  - `sell rows explain the price`: each row carries `parts` and `linked`, and `path` when linked.
  - `regions list shows earned and spent`: earned 17, two regions costing 2 and 3 held → `spent: 5`.
  - `sell tab empty outside cities`: `sell` is `[]` and a reason row says so.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement `tradeView`, the window (tabs Buy, Sell, Rumors, Regions; a how-many field like
  `src/ui/howManyField.js`; refusals shown with each `reason`'s `t('trade.refuse.<reason>', ...)` text), the yard row
  and the host. Opening the window hears the rumors of cities within `RUMOR_REACH_PX` (`book.hearRumors`).
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5: Browser check.** `npm run dev`, then in a city: buy a cart; open the Wagon Yard, Trade goods; buy
  timber; check the crates sit in the wagon and cannot be dragged to the pack; invest two regions; drive to a
  neighbouring region's city; sell; check the price parts and the gold. Screenshot the Sell tab.
- [ ] **Step 6: Commit** `trade: the Trade window at the Wagon Yard`.

---

### Task 9: Dangerous roads and hold-ups

**Files:**
- Create: `src/trade/overland/roadDanger.js` (pure)
- Create: `src/trade/overland/holdUpHost.js` (runtime)
- Modify: `src/scenes/world.js` (one wiring line; tick from the existing exterior tick)
- Modify: `src/systems/livingWorld/hideouts.js` (`bandChest` also fills with `book.takeStolen(hideoutKey)`)
- Test: `tools/roadDanger.test.mjs`

**Interfaces:**
- Consumes: `hideoutsOf` and `OUTLAW_REACH_PX` (`src/systems/livingWorld/outlaws.js`), road and track masks
  (`src/world/pathData.js`), `blightHere` (`src/world/wild/cromwark.js`), the book's `noteStolen`.
- Produces:
  - `dangerAt({ px, py, onRoad, onTrack, nearTown, hideoutNear, blight }): 0|1|2|3` — 3 if `hideoutNear` or `blight`;
    else 0 if `nearTown` (within 3 px of a yard town) and on a road; else 1 on a road, 1 on a track, 2 off road.
  - `HOLDUP_CHANCE = [0, 0.02, 0.06, 0.12]` per map pixel entered; `RIDERS_FACTOR = 0.6` when another player is within
    30 m; `HOLDUP_GAP_MIN = 120` game minutes between hold-ups.
  - `rollHoldUp({ danger, riders, sinceLastMin, crates, rand }): boolean` — false when `crates === 0` or the gap has
    not passed.
  - `takeShare(wagonItems, share = HOLDUP_TAKE, rand): object[]` — removes and returns about 30% of land-good crates
    across stacks, at least 1 when any are carried; never touches other items.
- Runtime (`holdUpHost`): while the player drives a loaded wagon (`wagonHasTradeGoods`, wagon following or hitched,
  owner present), each new map pixel rolls `rollHoldUp`. On a hold-up: a decision box ("Hand over the crates" /
  "Fight"); Fight spawns 4 to 6 outlaws (`OUTLAW_CLASSES`) 25 m ahead through `exteriorFoes.spawnFoe`, named for the
  local band (`outlawBandAt`). Win: all spawned foes dead, nothing lost. Hand over, flee (owner more than 150 m from
  the wagon for 30 s), or death: `takeShare` runs and the crates go to `book.noteStolen(hideoutKey, ...)`. A parked
  wagon whose owner is away is never rolled.

- [ ] **Step 1: Write the failing tests:**
  - `danger levels`: hideout near → 3; blight → 3; on a road near a town → 0; on a track → 1; off road → 2.
  - `no hold-up on an empty wagon` (Review Focus 5): `rollHoldUp({ danger: 3, crates: 0, rand: () => 0 }) === false`.
  - `gap between hold-ups`: `sinceLastMin: 60` → false.
  - `riders make it rarer`: with `rand: () => 0.1`, danger 3 rolls true alone (0.12) and false with riders (0.072).
  - `take rounds up to one crate` (Review Focus 5): one crate in the wagon → one taken.
  - `take about 30% across stacks`: stacks of 10 and 20 → 9 taken in total (floor of 30% of 30), split by stack.
  - `take never touches other items`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement `roadDanger.js`, then the host and its wiring line.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5: Browser check.** With `localStorage` debug or a temporary `HOLDUP_CHANCE` override in the console, force
  a hold-up next to a hideout; fight and win (nothing lost); force another and hand over (about 30% gone); find the
  crates in the band's camp chest.
- [ ] **Step 6: Commit** `trade: dangerous roads and hold-ups`.

---

### Task 10: Rumors in town talk

**Files:**
- Modify: `src/systems/livingWorld/lines.js` (`townEconNews()` gains a `trade` kind with lines like
  "They say {city} is paying well for {good}.")
- Modify: `src/systems/livingWorld/livingTown.js` (near line 310: pick a rumor from `rumorsOf` for a city within
  `RUMOR_REACH_PX`, fill the line, and `book.hearRumors` it)
- Test: `tools/tradeMarket.test.mjs` (add one)

- [ ] **Step 1: Write the failing test:** `rumor line names a city and a good`: the filled line for a rumor contains
  the city's name and the good's name.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS. Browser: talk to townsfolk in a town until one gives trade news.
- [ ] **Step 5: Commit** `trade: townsfolk pass on trade rumors`.

---

### Task 11: Cards, changelog, guide, checks

**Files:**
- Create: `tools/codex/cards/overland-trade-overview.md` (`<= 250` words: goods, linking, the lock, hold-ups; the
  Wagonwright decision; the region report's finding)
- Modify: `docs/GUIDE.md` (a row in "Where Bunnyfall's own things live")
- Modify: `CHANGELOG.md` (one plain line under today)
- Modify: `locales/en/Port_Strings.csv` via `node tools/l10nExtract.mjs`

- [ ] **Step 1:** Write the card, run `npm run codex:check`. Expected: clean.
- [ ] **Step 2:** `npm run codex -- diff main HEAD`; update any impacted card (wagons, item transfer, merchant yards).
- [ ] **Step 3:** GUIDE row and CHANGELOG line: "Overland trade: buy goods at a Wagon Yard, haul them by wagon, and
  sell them in a city. Invest contribution points in regions to link your routes; dangerous roads can cost you
  crates."
- [ ] **Step 4:** `node tools/l10nExtract.mjs`.
- [ ] **Step 5:** `npm run check`. Expected: lint, budget, routes, codex, types and build all pass.
- [ ] **Step 6: Commit** `trade: card, guide, changelog`.
