# The Mech Companion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A per-character mech, built and upgraded in eight steps at the Mining Society's desk, that follows its
maker as a companion, shoots their enemies, rebuilds when destroyed, and shows its step to everyone.

**Architecture:** A pure law (`src/net/mine/mineMech.js`) holds the steps, costs, strength and looks. The account
service sells steps (`mine_mech`, `/v1/society/mech`). On the page the mech is an allied Archer foe stood by
`createCrewAshore`, its sprite hidden by `foeDraw` and its code-built model drawn at it by a drawer that
`hostMagic.drawFx` calls. Peers learn a companion is a mech from a new foes-frame field `cm`.

**Tech Stack:** plain JS + JSDoc (`// @ts-check`), node:test, D1 (SQLite) via `tools/lib/d1Sqlite.mjs`, meshKit.

**Spec:** `docs/archive/superpowers/specs/2026-12-04-mech-companion-design.md`

## Global Constraints

- Eight steps, bought in order; step 1 builds. Costs, multipliers and level needs exactly as the spec's table.
- `MECH_REBUILD_MIN = 180` game minutes; Archer mobile `141`; model records `316` and up of `MINE_ART_ARCHIVE`.
- Migration `0252`; `ACCOUNT_VERSION` `acct209` in `server-account/src/service.js` and `selfhost/accounts.toml`.
- No relay change; `RELAY_VERSION` stays `world289`.
- Content switch `mechCompanion` (on) in `src/mods/contentOff.js`.
- Host files get one-line hooks only; new code in dedicated modules; `npm run check` passes.

## Review Focus

1. A double click on a step (two buys in flight): ore and parts taken once, the second refused `mech-order` - Task 2.
2. Enough ore but one mech part short at step 7: nothing debited, `parts-short` - Task 2.
3. A level-5 maker with a step-8 mech: it fights as step 2 (the highest its level allows) but looks step 8 - Task 1.
4. A peer's `cm` that is not an array, is longer than `cp`, or carries 9, -1, 1.5 or a string: ignored per entry, no
   throw - Task 1.
5. Three companions already out: the mech cannot be taken; out with slots then filled elsewhere, it still counts as
   one - Task 4.

---

### Task 1: The mech's law

**Files:**
- Create: `src/net/mine/mineMech.js`
- Modify: `src/mods/contentOff.js` (add `mechCompanion: true` with a comment)
- Test: `tools/mineMech.test.mjs`

**Interfaces:**
- Produces:
  - `MINE_MECH: ReadonlyArray<{ step: 1..8, id: string, cost: ReadonlyArray<{ ore: string, n: number }>, parts: number, hpK: number, dmgK: number, shotK: number, level: number }>`
    ids `frame`, `plating`, `twin`, `braced`, `triple`, `silver`, `heart`, `masterwork`.
  - `MINE_MECH_TOP = 8`, `MECH_REBUILD_MIN = 180`, `MECH_MOBILE = 141`.
  - `mechStep(v: unknown) -> 0..8` (integer in range, else 0).
  - `mechRefused(want: number, held: number, stores: (ore) => number, parts: number) -> null | 'mech-top' | 'mech-order' | 'ore-short' | 'parts-short'`
    (checked in that order; `ore-short` before `parts-short`).
  - `mechFights(step: number, level: number) -> number` the highest step `<= step` whose `level` need is met (0 for 0).
  - `mechStrength(step: number, level: number) -> { hpK, dmgK, shotK }` of `mechFights` (all 1 for 0).
  - `mechLooks(step: number) -> { barrels: 1|2|3, plates: null|'metal:iron'|'metal:silver', trim: boolean, heart: boolean, crest: boolean, scale: number }`.
  - `mechOres(step: number) -> string[]` the ores step `step + 1` asks for (empty at the top).
  - `peerMechs(cp: unknown, cm: unknown) -> Map<number, number>` seq to step, per entry; skips bad entries.

- [ ] **Step 1: Write the failing tests** in `tools/mineMech.test.mjs`:
  - `the table`: 8 steps; step 1 cost `[{metal:iron,500},{metal:copper,200}]`; step 7 `parts` 1; step 8 `parts` 2 and
    `hpK` 2.15; levels `[1,1,8,12,16,20,24,28]`; `hpK` strictly increasing.
  - `refusals`: `mechRefused(1,0,()=>1e9,0)` null; `(2,0,..)` `mech-order`; `(1,1,..)` `mech-order`; `(9,8,..)`
    `mech-top`; `(1,0,()=>0,0)` `ore-short`; `(7,6,()=>1e9,0)` `parts-short`; `(7,6,()=>0,0)` `ore-short`.
  - `the level cap`: `mechFights(8,5)` 2; `mechFights(8,28)` 8; `mechFights(5,12)` 4; `mechFights(0,45)` 0;
    `mechStrength(8,5)` equals step 2's numbers; `mechStrength(0,30)` `{1,1,1}`.
  - `looks grow`: barrels `[1,1,2,2,3,3,3,3]` for steps 1..8; plates null at 1, iron at 2..5, silver at 6..8; heart
    from 7; crest only at 8; scale 1 at 1..3, 1.15 at 4..7, 1.3 at 8.
  - `peerMechs is total`: `peerMechs([4,5,6],[0,3,9])` is `Map{5=>3}`; `peerMechs(null,[1])`, `peerMechs([1],'x')`,
    `peerMechs([1,2],[1.5,-1])` and `peerMechs([1],[1,2,3])` (longer `cm` read only up to `cp`) never throw;
    at most 3 entries are read (`COMPANION_SLOTS`).
  - `mechOres(0)` is `['metal:iron','metal:copper']`; `mechOres(8)` `[]`.
- [ ] **Step 2: Run** `node --test tools/mineMech.test.mjs`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `src/net/mine/mineMech.js` (frozen table as `mineLadder.js` does) and the switch.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `feat(caverns): the mech's law - steps, costs, strength by level, looks`.

### Task 2: The account sells steps

**Files:**
- Create: `server-account/migrations/0252_mine_mech.sql`, `server-account/src/mineMech.js`
- Modify: `server-account/src/society.js` (state adds `mech`, `mechParts`, `mechOre`), `server-account/src/service.js`
  (ROUTES `'/v1/society/mech'`; `ACCOUNT_VERSION = 'acct209'` with its history line), `selfhost/accounts.toml`,
  `server-account/src/routes/playRoutes.js` (dispatch map)
- Test: `tools/mineMechService.test.mjs`

**Interfaces:**
- Consumes: Task 1's `MINE_MECH`, `mechRefused`, `mechStep`, `mechOres`.
- Produces: `mineMechOf(db, player, character) -> Promise<number>`, `mineMechParts(db, player, character) -> Promise<number>`,
  `mineMechOres(db, player, character) -> Promise<Record<string, number>>` (the next step's ores, own only),
  `mineMechBuy({db}, player, {character, step}) -> Promise<{ok:true, mech:number} | {error}>`.

- [ ] **Step 1: Write the failing tests** (`d1Sqlite`, `seedPlayer`, ids matching `ID_RE`; seed `prof_stores` own ore
  and `mine_mech_parts`):
  - `builds and climbs`: step 1 with 500 iron + 200 copper -> `{ok, mech:1}`, iron 0 left of 500; step 2 next.
  - `a double click takes ore once`: two `mineMechBuy` of step 1 in `Promise.all` -> one ok, one `mech-order`;
    iron debited once.
  - `parts-short takes nothing`: at step 6 with all step-7 ore and 0 parts -> `parts-short`; ore and step unchanged.
  - `parts are spent`: step 7 with 1 part -> ok, parts 0; step 8 with 1 part -> `parts-short`.
  - `ore of the market is not spent`: iron with `origin='market'` only -> `ore-short`.
  - `guests and the switch`: no handle -> `need-account`; `mech-off` when the switch is off (pass `on` as a parameter
    the way `mineLadderClaim` does, or stub `contentOn`; rule and ledger which).
  - `society state`: `societyState` returns `mech`, `mechParts`, `mechOre` for the next step.
  - `route`: `ROUTES.has('/v1/society/mech')`; `ACCOUNT_VERSION === 'acct209'`; `selfhost/accounts.toml` says it too.
- [ ] **Step 2: Run** `node --test tools/mineMechService.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** as `server-account/src/mineLadder.js`'s buy: one batch, `INSERT OR IGNORE` the row, the
  guarded step move with `mustChange`, each ore's guarded debit with `mustChange`, then (parts > 0) the guarded parts
  debit `UPDATE mine_mech_parts SET parts = parts - ?3 WHERE ... AND parts >= ?3` with `mustChange`. The catch
  re-reads and maps to `mech-order`/`mech-top`, else re-runs `mechRefused` for `ore-short`/`parts-short`, else `busy`.
- [ ] **Step 4: Run** the test and `node tools/routesCheck.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(caverns): the Society builds and upgrades a mech (mine_mech, /v1/society/mech)`.

### Task 3: The mech's model

**Files:**
- Create: `src/world/mine/mechModel.js`
- Test: `tools/mechModel.test.mjs`

**Interfaces:**
- Consumes: `mechLooks` (Task 1), `createMeshKit`, `MINE_ART_ARCHIVE`, `MINE_ORE_TINT`, `tintPicture`.
- Produces:
  - `MECH_RECORDS = { frame: 316, leg: 317, barrel: 318, iron: 319, silver: 320, trim: 321, heart: 322, crest: 323 }`.
  - `mechBodyModel(step) -> model` (frame, turret, barrels, plates, heart, crest per `mechLooks`; local space: feet
    on y 0, facing +z, unscaled; `mechLooks.scale` is applied by the drawer).
  - `mechLegModel() -> model` (one tapered segment y 0..1, drawn by a segment matrix as the widow's legs).
  - `mechLegs(t: number, speed: number) -> Array<[hip: number[], knee: number[], foot: number[]]>` four legs; still
    when `speed` is 0.
  - `mechPictures() -> Record<number, picture>`, `mechGlows() -> Record<number, picture>` (the heart glows).
- [ ] **Step 1: Write the failing tests**: step 8's body has more vertices than step 1's; step 3's more than step 2's
  (a barrel); every body vertex within x,z ±1.2 and y 0..2; `mechLegs(0,0)` feet on y 0 and equal to `mechLegs(5,0)`;
  `mechLegs(t,2)` feet move with `t`; `mechPictures()` has a picture for every record; submeshes only name records
  of `MECH_RECORDS` and archive `MINE_ART_ARCHIVE`.
- [ ] **Step 2: Run** `node --test tools/mechModel.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** with meshKit `lathe`/`box`/`extrude`, after `src/world/mine/widowModel.js`.
- [ ] **Step 4: Run**. Expected: PASS.
- [ ] **Step 5: Commit** `feat(caverns): the mech's model, built per step`.

### Task 4: The mech follows and fights

**Files:**
- Create: `src/party/mechCompanion.js`
- Modify: `src/party/retinue.js` (create it beside thralls, tick it, clear it with `clearSworn`), `src/characters/enemyAttack.js`
  (the bow roll `< BOW_SHOT_CHANCE * (this.shotK ?? 1)`), `src/scenes/world.js` (dep `mechRead` reading the step through `societyCall('/v1/society')`)
- Test: `tools/mechCompanion.test.mjs`

**Interfaces:**
- Consumes: Task 1 (`mechStep`, `mechStrength`, `MECH_REBUILD_MIN`, `MECH_MOBILE`), `createCrewAshore`,
  `registerCompanionCount`/`registerCompanionRoster`/`companionSlotFree`/`COMPANION_SLOTS_FULL`, `registerModSaveData`.
- Produces:
  - `mechParty({ level: () => number, on?: () => boolean })` -> the crewAshore party object with one cached member
    `{ boat:'mech', name:'mech', key:'mech:1', title, role, mobile: 141, gender:'male', health, maxHealth, mech }`,
    and `setStep(step)`, `out()`, `takeOut() -> null | 'full' | 'none'`, `leave()`, `downUntil`.
  - `mechStood(c, rec, level)`: `rec.mech = c.mech`, `e.maxHealth = round(base * hpK)`, `e.health` kept from `c.health`
    when set, `e.damageScale = (e.damageScale ?? 1) * dmgK`, `rec.attack.shotK = shotK`, `rec.attack.rangedAttack = true`.
  - `createMechHost({ place, leader, now, say, playerEntity, read })` -> `{ tick(), clear(), bodies(), stepKnown(step), party }`.
  - The save vendor `bunnyfall-mech` keeps `{ out: boolean }`.
- [ ] **Step 1: Write the failing tests** with a fake place (`spawn` resolving a record with `entity` and `attack`),
  as `tools/` crewAshore tests do:
  - `not out, nothing stood`; `out with step 0 (none built), nothing stood`.
  - `out, stood once, stats by step and level`: step 8 at level 5 -> health x1.4 (step 2), damageScale x1.0, shotK 1.0;
    `rec.mech === 8`.
  - `knocked, it rebuilds`: `knock` at minute 100 -> not in the party until 280, back at 280; a line said.
  - `slots`: with `companionsWithYou()` at 3, `takeOut()` is `'full'` and stays in; out, it counts 1 in
    `companionsWithYou`; while knocked it still counts 1 (it keeps its slot).
  - `the switch off`: party empty, counts 0.
  - `enemyAttack shotK`: an `EnemyAttack` with `shotK` 2 fires about twice as often over a fixed `rolls` sequence
    (or assert the comparison through a stubbed `rolls` returning 0.04: fires with shotK 2, not with 1).
- [ ] **Step 2: Run** `node --test tools/mechCompanion.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** after `src/scenes/vampire/thrallHost.js` and `thralls.js`'s party; the step is read once
  when out and unknown (`read()`; a failure waits 60 s), and set by the desk after a buy.
- [ ] **Step 4: Run**, then `node --test tools/crew*.test.mjs tools/thrall*.test.mjs tools/enemyAttack*.test.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(caverns): the mech follows its maker and shoots, and rebuilds when it falls`.

### Task 5: The mech is drawn, its sprite is not

**Files:**
- Create: `src/party/mechDraw.js`
- Modify: `src/combat/combatVisuals.js` (`foeDraw` returns hidden for `foe.mech > 0`), `src/magic/hostMagic.js`
  (`drawFx` calls `drawMechs(renderer)` once), `src/party/retinue.js` (`setMechFoes(() => current pool's foes)`)
- Test: `tools/mechDraw.test.mjs`

**Interfaces:**
- Consumes: Task 3's models and pictures, Task 1's `mechLooks`.
- Produces: `setMechFoes(fn: () => any[])`, `drawMechs(renderer) -> boolean`, `mechMatrix(feet, yaw, scale) -> Float32Array`.
- [ ] **Step 1: Write the failing tests**: `foeDraw({entity:{}, mech:3})` is hidden and `foeDraw({entity:{}})` plain;
  with a fake renderer recording `uploadTexture`, `createMesh`, `drawMesh`: two live mech foes (steps 1 and 8) and one
  dead -> pictures uploaded once per renderer, one body mesh per step built once, body + 8 leg draws per live mech;
  a second renderer re-uploads; no foes -> `false`.
- [ ] **Step 2: Run** `node --test tools/mechDraw.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement**; the foe's yaw is `f.ai.yaw` (radians; check the pool), its feet `f.ai.feet`, its speed from
  the feet's change since the last frame.
- [ ] **Step 4: Run** the test and `node tools/worldBudgetCheck.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(caverns): the mech's model is drawn where its body stands`.

### Task 6: Other players see it

**Files:**
- Modify: `src/characters/exteriorFoes.js` (send `cm` beside `cp`; on a puppet set `nf.mech` from `peerMechs`),
  `src/scenes/dungeonContext.js` (the same, both places it sets a puppet's companion)
- Test: `tools/mechPeers.test.mjs`

**Interfaces:**
- Consumes: Task 1's `peerMechs`; `mechCm(mates: any[]) -> number[]` (Create it in `mineMech.js`: each mate's `mech`
  step or 0; `[]` when the switch is off).
- [ ] **Step 1: Write the failing tests**: `mechCm([{mech:3},{},{mech:9}])` is `[3,0,0]`; with the switch off `[]`;
  a round trip `peerMechs([7,8,9], mechCm(...))` gives `Map{7=>3}`.
- [ ] **Step 2: Run** `node --test tools/mechPeers.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the helper and the four one-line hooks (two sends, two receives).
- [ ] **Step 4: Run** the test and `node tools/worldBudgetCheck.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(caverns): a mech companion shows as a mech to other players`.

### Task 7: The Mech tab

**Files:**
- Create: `src/guilds/societyMech.js` (`MINE_MECH_TEXT`, `mechRows(held, stores, parts, level)`)
- Modify: `src/guilds/societyDesk.js` (tab `['mech', 'Mech']` when `contentOn('mechCompanion')`; `REFUSED` gains
  `mech-order`, `mech-top`, `parts-short`, `mech-off`; Buy posts `/v1/society/mech`; a take/leave button through a
  new dep `mech`), `src/guilds/societyLadder.js` (`ladderBoughtAfter` refreshes the Stores for `/v1/society/mech` and
  calls `deps.mechBought?.(step)`), `src/scenes/worldModes.js` (deps), `src/scenes/world.js` (host wiring)
- Test: `tools/societyMech.test.mjs`

**Interfaces:**
- Produces: `mechRows(held, stores, parts, level) -> Array<{ step, id, name, effect, cost, state: 'held'|'next'|'locked', buyable, weak: boolean }>`
  (`weak`: held but above what the level allows, shown with "fights as step N until level L").
- [ ] **Step 1: Write the failing tests**: states for held 2; step 7's cost text names "mech part"; `buyable` false
  when parts short; `weak` true for held 8 at level 5; `ladderBoughtAfter('/v1/society/mech', ...)` refreshes the
  Stores and calls `mechBought`.
- [ ] **Step 2: Run** `node --test tools/societyMech.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement**; the tab reuses `row()`/`hint()`; the take/leave button says `COMPANION_SLOTS_FULL` when full.
- [ ] **Step 4: Run** the test and `node tools/uiCheck.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(caverns): the Society desk's Mech tab`.

### Task 8: Docs, check and a look in the browser

**Files:** `CHANGELOG.md`, `docs/GUIDE.md`, `tools/codex/cards/caverns-mech-companion.md`, locales (`node tools/l10nExtract.mjs`).
- [ ] **Step 1**: changelog line, guide row, card (<= 250 words); `npm run codex:check`.
- [ ] **Step 2**: `npm run codex -- diff main HEAD`; `npm run check`. Expected: pass.
- [ ] **Step 3**: in the browser, stand the mech at steps 1 and 8 (a dev hook or a test page) and screenshot it.
- [ ] **Step 4: Commit** `docs(caverns): the mech's card, guide and changelog`.
