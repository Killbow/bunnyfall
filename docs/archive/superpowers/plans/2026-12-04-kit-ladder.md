# The Kit Ladder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Four one-time, in-order, per-character mining upgrades bought with Stores ore at the Society desk, the
relay judging the three that change shared mine state.

**Architecture:** Pure law in `src/net/mine/mineLadder.js` (rungs, costs, effect factors). The account service keeps
the rung in `mine_ladder` and sells the next one at `/v1/society/ladder`. The rung reaches the relay as the identity
token's `mk` claim (minted with `cl`/`wa`), rides the mine socket's attachment, and scales props, rock damage and
drills in `mineBrain.js`; the page scales lamp light and shows an Upgrades tab on the desk.

**Tech Stack:** plain ES modules, node:test, D1 (SQLite in tests via `tools/lib/d1Sqlite.mjs`), Cloudflare Workers
code run by wrangler locally.

**Spec:** `docs/archive/superpowers/specs/2026-12-04-kit-ladder-design.md`

## Global Constraints

- Rungs in order: 1 Iron braces (300 `metal:iron`), 2 Bright lamps (400 `metal:copper`, 200 `metal:tin`),
  3 Rockbreaker (800 `metal:iron`, 300 `metal:silver`), 4 Deep hopper (1500 `metal:iron`, 600 `metal:gold`,
  40 `ore:mithril`). Ore is debited from `prof_stores` with `origin = 'own'` only.
- Effects: braces 1.5x plank (cap and fill); lamps 22 m (from 14); Rockbreaker 1.5x rock damage (rounded);
  Deep hopper +1 ore a run, hopper 100 (from 75).
- The claim `mk` is an integer 0..4, valid only with `rc === 1`; absent means 0.
- Switch `kitLadder: true` in `src/mods/contentOff.js`.
- New route in `ROUTES` (`server-account/src/service.js`) and `playRoutes.js`; `node tools/routesCheck.mjs`.
- Relay version `world289` (`src/net/wire.js` `RELAY_VERSION`, with its history line); `ACCOUNT_VERSION` bumped.
- The desk is a legacy window: reuse `row()`/`hint()`, no new colours (`node tools/uiCheck.mjs`).
- Player strings through `t()`; locales regenerated; CHANGELOG lines; a codex card (<= 250 words).

## Review Focus

1. A double click (two buys of the same rung in flight): ore taken once, the second refused `ladder-order` - Task 2.
2. A character with too little of one of three ores: nothing debited, `ore-short` - Task 2.
3. A token without `mk` (old service) or with `mk` 5 / without `rc` 1: rung 0 / refused - Task 3.
4. A drill set by a Deep hopper character and emptied by a crew member without it: the drill's 100 and +1 hold;
   its receipt (n up to 100) passes `mineReceiptValid` and the account pays it - Task 4.
5. The switch off: no tab, buys refused, no `mk` minted - Tasks 2, 3, 5.

---

### Task 1: The ladder's law

**Files:**
- Create: `src/net/mine/mineLadder.js`
- Modify: `src/mods/contentOff.js` (add `kitLadder: true`)
- Test: `tools/mineLadder.test.mjs`

**Interfaces:**
- Produces:
  - `MINE_LADDER: ReadonlyArray<{ rung: 1|2|3|4, id: 'braces'|'lamps'|'rockbreaker'|'hopper', cost: ReadonlyArray<{ ore: string, n: number }> }>`
  - `MINE_LADDER_TOP = 4`
  - `ladderRung(v: unknown): number` (an int 0..4, else 0)
  - `ladderRefused(rung: number, held: number, stores: (ore: string) => number): null | 'ladder-order' | 'ladder-top' | 'ore-short'`
  - `ladderPropK(mk) -> 1 | 1.5` (rung >= 1); `ladderLampM(mk) -> 14 | 22` (rung >= 2);
    `ladderRockK(mk) -> 1 | 1.5` (rung >= 3); `ladderDeep(mk) -> boolean` (rung >= 4)
  - `MINE_LADDER_TEXT` (names and effect lines through `t('mine.ladder.*')`)

- [ ] **Step 1: Write the failing test** `tools/mineLadder.test.mjs`:
  - `'four rungs in order, each with its ores'`: ids `['braces','lamps','rockbreaker','hopper']`, rungs 1..4, the
    exact costs above, every ore id in `MINE_HAUL_ORES` (`src/net/mine/mineReceipt.js`).
  - `'the next rung only, while the Stores hold every ore'`: `ladderRefused(1, 0, () => 9999) === null`;
    `ladderRefused(2, 0, …) === 'ladder-order'`; `ladderRefused(1, 1, …) === 'ladder-order'`;
    `ladderRefused(5, 4, …) === 'ladder-top'`; rung 4 with mithril 39 is `'ore-short'`.
  - `'effects by rung'`: `ladderPropK(0) === 1`, `ladderPropK(1) === 1.5`; `ladderLampM(1) === 14`,
    `ladderLampM(2) === 22`; `ladderRockK(2) === 1`, `ladderRockK(3) === 1.5`; `ladderDeep(3) === false`,
    `ladderDeep(4) === true`; `ladderRung(5) === 0`, `ladderRung('2') === 0`, `ladderRung(undefined) === 0`.
  - `'the switch is on'`: `CONTENT.kitLadder === true`.
- [ ] **Step 2: Run** `node --test tools/mineLadder.test.mjs` - Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `src/net/mine/mineLadder.js` (frozen data, pure functions) and the switch.
- [ ] **Step 4: Run** `node --test tools/mineLadder.test.mjs` - Expected: PASS.
- [ ] **Step 5: Commit** `feat(caverns): the kit ladder's law`

### Task 2: The record and the route

**Files:**
- Create: `server-account/migrations/0251_mine_ladder.sql`, `server-account/src/mineLadder.js`
- Modify: `server-account/src/society.js` (`societyState` returns `ladder`), `server-account/src/service.js`
  (`ROUTES` + `ACCOUNT_VERSION` and its history), `server-account/src/routes/playRoutes.js` (the society block)
- Test: `tools/mineLadderService.test.mjs`

**Interfaces:**
- Consumes: Task 1's `MINE_LADDER`, `ladderRefused`, `contentOn('kitLadder')`.
- Produces:
  - table `mine_ladder (player TEXT NOT NULL, char_id TEXT NOT NULL, rung INTEGER NOT NULL DEFAULT 0 CHECK (rung BETWEEN 0 AND 4), PRIMARY KEY (player, char_id), FOREIGN KEY (player) REFERENCES players(id) ON DELETE CASCADE)`
  - `mineLadderOf(db, playerId: string, character: string) -> Promise<number>`
  - `mineLadderBuy(ctx: { db, nowS }, player, body: { character, rung }) -> Promise<{ ok: true, ladder: number } | { error: string }>`
    - refusals: `need-account` (guest, as society's), `bad` (character fails `charOk` / rung not an int),
      `ladder-off`, `ladder-order`, `ladder-top`, `ore-short`.
    - one `db.batch`: `INSERT OR IGNORE` the row, `UPDATE mine_ladder SET rung = ?3 WHERE … AND rung = ?3 - 1`,
      `mustChange(db)`, then per ore a guarded `UPDATE prof_stores SET qty = qty - n WHERE … origin = 'own' AND qty >= n`
      followed by `mustChange(db)`; a throw is re-read: rung moved → `ladder-order`, else `ore-short`.
  - `societyState(...).ladder: number`
  - route `/v1/society/ladder`

- [ ] **Step 1: Write the failing test** (harness as `tools/society.test.mjs`: `d1Sqlite`, `seedPlayer`, a guest):
  - `'a guest has no ladder'`: `mineLadderBuy` for `g1` → `error === 'need-account'`.
  - `'rung 1 for 300 iron: the Stores debited once, the rung held'`: seed `prof_stores` iron 350 own; buy rung 1 →
    `{ ok: true, ladder: 1 }`; iron left 50; `mineLadderOf === 1`; `societyState(...).ladder === 1`.
  - `'a second click for the same rung is refused, nothing taken twice'`: two `Promise.all` buys of rung 1 with iron
    600 → exactly one ok, the other `ladder-order`; iron left 300.
  - `'short of one ore, nothing is taken'`: rung 2 held 1 with copper 400, tin 199 → `ore-short`; copper still 400.
  - `'bought ore and gold ore do not pay'`: iron 300 with `origin = 'bought'` only → `ore-short`.
  - `'out of order and past the top are refused'`: rung 3 at held 1 → `ladder-order`; held 4, rung 5 → `ladder-top`.
  - `'the route is listed'`: `ROUTES.includes('/v1/society/ladder')`.
- [ ] **Step 2: Run** `node --test tools/mineLadderService.test.mjs` - Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the migration, `mineLadder.js`, the `society.js`, `service.js` and `playRoutes.js` changes.
- [ ] **Step 4: Run** `node --test tools/mineLadderService.test.mjs tools/society.test.mjs` and
  `node tools/routesCheck.mjs` - Expected: PASS, routes ok.
- [ ] **Step 5: Commit** `feat(caverns): the kit ladder's record and route`

### Task 3: The rung on the token and the socket

**Files:**
- Modify: `src/net/identityToken.js` (`claimsValid`: `mk`), `server-account/src/routes/accountRoutes.js`
  (`/v1/auth/token` mints `mk` when `rc` and the rung > 0 and the switch is on), `server/src/message/entry.js`
  (`who.mk`), `server/src/message/frames/hello.js` (attach `mk` when `ci` is attached), `src/net/wire.js`
  (`RELAY_VERSION = 'world289'` and its history line)
- Test: `tools/mineLadderToken.test.mjs`

**Interfaces:**
- Consumes: Task 2's `mineLadderOf`.
- Produces: socket attachment field `mk` (1..4, absent = 0).

- [ ] **Step 1: Write the failing test:**
  - `'mk is a rung with a realm character'`: `claimsValid` of a minimal valid claim set (copy the shape the existing
    identity-token tests use) with `rc: 1, ci, mk: 3` → true; `mk: 5`, `mk: 1.5`, `mk: 2` without `rc: 1` → false.
  - `'the token minted for a character carries its rung'`: through the route as the existing auth-token tests do
    (find them with `grep -l "auth/token" tools/*.test.mjs`) with `mine_ladder` rung 2 → `verify(...).claims.mk === 2`;
    rung 0 → no `mk`.
  - `'the hello puts mk on a mine socket'`: `entry`'s mapping of claims to `who` carries `mk` (unit on the exported
    mapper, or through the existing hello test rig).
- [ ] **Step 2: Run** `node --test tools/mineLadderToken.test.mjs` - Expected: FAIL.
- [ ] **Step 3: Implement.** `realmMintFacts` stays as it is; the route reads `mineLadderOf(db, player, character)`
  only when `rc === 1`.
- [ ] **Step 4: Run** the new test plus the existing identity-token and hello tests - Expected: PASS.
- [ ] **Step 5: Commit** `feat(caverns): the kit ladder's rung reaches the relay`

### Task 4: The relay judges braces, Rockbreaker and Deep hopper

**Files:**
- Modify: `src/net/mine/mineBrain.js` (prop: `k *= ladderPropK(op.mk)`; `smashOp`: damage
  `Math.round(rockDamage(op.m) * ladderRockK(op.mk))`; `drillOp`: push `dh: 1` when `ladderDeep(op.mk)`),
  `src/net/mine/mineDrill.js` (`MINE_DRILL.hopperDeep: 100`; `drillYield(rich, dh = 0)` adds 1 when `dh`;
  `drillHopper` caps at `d.dh ? hopperDeep : hopperMax`), `src/net/mine/mineReceipt.js` (`n` up to `hopperDeep`),
  `src/net/mine/mineWire.js` (`validMineOut` drills allow `dh: 1`), `server/src/world/mine.js` (`mk: ladderRung(a.mk)`
  on the prop, smash and drill ops)
- Test: `tools/mineLadderMine.test.mjs`

- [ ] **Step 1: Write the failing test:**
  - `'braces: a plank shores 1.5x'`: two states, `prop` with `mk: 0` and `mk: 1` on the same wall → cap and stab rise
    by 1.5x as much (respecting `capMax`).
  - `'Rockbreaker: walls take 1.5x'`: `smash` with `m: 0`, `mk: 3` → the rock loses `Math.round(6 * 1.5) = 9`.
  - `'Deep hopper: the drill gives one more a run and holds 100'`: a drill set with `mk: 4` has `dh: 1`; after 15 runs
    on a rich-3 seam the hopper reads 90; a crew member's `take` pays 90; `mineReceiptValid` accepts n 90 and 100,
    refuses 101; a drill without `dh` still caps at 75.
  - `'a rung the relay was never told is rung 0'`: ops without `mk` behave as today (existing tests stay green).
  - `'the wire carries dh'`: `validMineOut` of a state with a `dh: 1` drill is accepted; `dh: 2` refused.
- [ ] **Step 2: Run** `node --test tools/mineLadderMine.test.mjs` - Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `node --test tools/mineLadderMine.test.mjs tools/mineBrain.test.mjs tools/mineDrill.test.mjs tools/mineRocks.test.mjs tools/mineWire.test.mjs tools/mineHaul.test.mjs` - Expected: PASS
  (update `mineDrill.test.mjs`'s `hopperMax === 75` assertion only if it reads the deep cap; ledger it).
- [ ] **Step 5: Commit** `feat(caverns): the relay judges the kit ladder`

### Task 5: The page - lamps and the desk's Upgrades tab

**Files:**
- Create: `src/guilds/societyLadder.js` (`ladderRows(held: number, stores: (ore) => number) -> Array<{ rung, name, effect, cost: string, state: 'held'|'next'|'locked', buyable: boolean }>`)
- Modify: `src/guilds/societyDesk.js` (tab `ladder` 'Upgrades' before `rewards`, `renderLadder()`, the `act()`
  Stores refresh covers `/v1/society/ladder`, `REFUSED` lines for `ladder-order`, `ladder-top`, `ore-short`,
  `ladder-off`; the tab hidden when the switch is off), `src/systems/mine/mineHost.js` (`standLamps` and
  `lampLights` use `ladderLampM(ladder)` where `ladder` comes from the kit read: `r.data.ladder`)
- Test: `tools/societyLadder.test.mjs`

- [ ] **Step 1: Write the failing test:**
  - `'rows: held, next, locked'`: `ladderRows(1, () => 9999)` → states `['held','next','locked','locked']`, row 2
    buyable, its cost text names copper 400 and tin 200.
  - `'the next rung is not buyable when an ore is short'`: `ladderRows(0, () => 0)[0].buyable === false`.
  - `'a mine host lights lamps 22 m with Bright lamps'`: through the cavern stand rig (`tools/cavernStand.test.mjs`
    `fakeCtx`) with a kit read returning `ladder: 2` → the lamp's light range 22; with 0 → 14.
- [ ] **Step 2: Run** `node --test tools/societyLadder.test.mjs` - Expected: FAIL.
- [ ] **Step 3: Implement**, then `node tools/uiCheck.mjs` (no new counts on the desk).
- [ ] **Step 4: Run** the test, `tools/cavernStand.test.mjs`, `tools/mineClient.test.mjs` - Expected: PASS.
- [ ] **Step 5: Commit** `feat(caverns): the kit ladder on the desk and in the lamps`

### Task 6: Docs, card, changelog, check

**Files:**
- Create: `tools/codex/cards/caverns-kit-ladder.md`
- Modify: `CHANGELOG.md` (2026-12-04), `docs/GUIDE.md` (the caverns row), `tools/codex/cards/caverns-society-contracts.md`
  (the route and table), locales (regenerate as the repo does: `grep -n "locale" package.json`)

- [ ] **Step 1:** card, changelog ("Added: the Mining Society's Upgrades: iron braces, bright lamps, a rockbreaker
  and a deep hopper, bought once with ore from your Stores."), GUIDE row, locales.
- [ ] **Step 2: Run** `npm run codex:check`, `npm run codex -- diff main HEAD`, `npm run check` - Expected: exit 0.
- [ ] **Step 3: Commit** `docs(caverns): the kit ladder's card, guide and changelog`, push.
