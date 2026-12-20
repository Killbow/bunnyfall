# The Cavern Boss (Vaskarra, the Ore-Widow) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A drider boss in every cavern's den, run by the relay, killed by mining her ore parts while she is stuck
after a charge, with spiderlings, a den rope, signed rewards and a mech-part count.

**Architecture:** A pure law module (`mineWidowLaw.js`) holds her whole fight as a timeline of phases with start and
end times, used by the relay to decide and by every client to draw. The boss lives in the mine state the relay
already keeps (`MineState.boss`), stepped through `stepMine` ops and a boss alarm in the mine room. Clients draw her
from the timeline (procedural spider body plus a paperdoll top), judge her hits on their own player, run the
hand-mining act on her parts and claim relay-signed receipts at the account service.

**Tech Stack:** plain JS with `// @ts-check`, `node:test` tests in `tools/`, the relay (`server/`, Durable Object
parts), the account service (`server-account/`, D1/SQLite migrations), meshKit, the paperdoll compositor, Web Audio.

**Spec:** `docs/archive/superpowers/specs/2026-12-03-cavern-boss-design.md` (and its parent,
`docs/archive/superpowers/specs/2026-12-03-deep-caverns-design.md`, "Phase 2").

## Global Constraints

- Her name everywhere players see it: **Vaskarra, the Ore-Widow** ("Vaskarra" short).
- One kill per mine per reset, shared; the den stays empty after it until the mine resets.
- Weapons never hurt her; a swing at her glances off with a line saying only a pick will bite.
- Mining her costs no stability and makes no noise; while she is awake no stray or wave is stood in the den.
- She resets (parts whole, asleep) only after 5 minutes with no player anywhere in the mine.
- Ore paid is the best ore the player's rank opens (`tierOpen`), capped by the den's depth ores.
- Mech parts: one kind, a per-character count on the account service, no cap, rolled by the account service's own
  die (never read from a receipt).
- Everything both relay and client derive from the plan or the timeline uses `src/net/mine/mineMath.js` (no
  `Math.sin/cos/atan2/hypot` in shared law).
- Per-socket facts that must outlive hibernation go in the socket attachment (`_setAttach`), not meters.
- On-screen pieces are built from `src/ui/kit/kit.js`, read `var(--ui-*)` tokens, never branch on the theme
  (`node tools/uiCheck.mjs`).
- New subsystems in their own modules; `node tools/worldBudgetCheck.mjs` stays green (worldModes.js +60 lines max).
- New account route in both `ROUTES` (`server-account/src/service.js`) and its handler (`node tools/routesCheck.mjs`).
- Comment blocks at most 8 lines (`tools/plainText.test.mjs`); new strings through `t()` and
  `node tools/l10nExtract.mjs`.
- Content switch `cavernBoss` in `src/mods/contentOff.js`; off means no boss is created (the den stays empty).
- Relay version `world288` (`MINE_WIDOW_RELAY_MIN = 288`); `MINE_CAVERN_PLAN = 2` (the den's plan changes).

## Review Focus

1. **Clock skew:** a client whose clock is seconds off the relay's still sees her charge when the relay says (pose
   from the relay's `now` sent with the state) - test in Task 7.
2. **Relay restart mid-fight:** a room reloaded from storage mid-charge continues the same timeline, and receipts
   minted before the restart are handed again, never minted twice - tests in Task 4.
3. **Two miners breaking the last of the core at once:** one kill, one receipt per account - test in Task 3.
4. **A breaker who left before the kill** is still paid; a player who only stood in the den at the kill is paid; a
   guest is never minted a receipt - tests in Task 3 and Task 4.
5. **A player who stops sending den words** (alt-tab, lag) stops being a target within 3 s and is not counted
   present at the kill - test in Task 4.

---

### Task 1: Her fight as pure law

**Files:**
- Create: `src/net/mine/mineWidowLaw.js`
- Test: `tools/mineWidowLaw.test.mjs`

**Interfaces:**
- Consumes: `mSin`, `mCos`, `mAtan2`, `mHyp` from `src/net/mine/mineMath.js`; a cavern layout (`layout.den = {s, c}`,
  `layout.sections[s].chambers[c] = {id, c:[x,y,z], rx, ...}`, `layout.tunnels[] = {to, pts}`).
- Produces:
  - `WIDOW` (frozen): `{ bodyR: 2.2, speed: 9, slowPerLeg: 0.2, wakeMs: 3000, roamMs: [2500, 4500], windupMs: 1200,
    stuckMs: 7000, freeMs: 1200, spitRange: 12, spitMs: 1400, healPerS: 0.25, broodCdMs: 8000, broodMost: 4,
    presentMs: 3000, emptyResetMs: 300000, actMs: 1800, doorHalf: 0.45, hitMax: 20 }` (starting numbers; Step 7
    tunes them).
  - `WIDOW_PARTS` (frozen): `[{id:0,key:'legL',kind:'leg',hp:60},{id:1,key:'legR',kind:'leg',hp:60},
    {id:2,key:'crystalA',kind:'crystal',hp:50},{id:3,key:'crystalB',kind:'crystal',hp:50},{id:4,key:'core',kind:'core',hp:80}]`.
  - `@typedef WidowDen = { c: number[], r: number, doors: number[] }` (r is the floor radius; doors are angles).
  - `@typedef WidowState = { ph: 'sleep'|'wake'|'roam'|'windup'|'charge'|'stuck'|'free'|'spit'|'dead', a: number,
    u: number, x: number, z: number, yaw: number, fx: number, fz: number, tx: number, tz: number, tg: string|null,
    hp: number[], hit: string[], brood: number, np: number, seen: number, paid: string[], rc: Record<string,string> }`
    (`a`/`u` phase start/end in relay ms; `fx,fz` where the current move started, `tx,tz` where it ends).
  - `widowDen(layout): WidowDen|null`
  - `newWidow(den: WidowDen): WidowState`
  - `widowStep(w, { nowMs, den, present: Array<{by:string,x:number,z:number}>, anyone: boolean, roll: () => number }): { w: WidowState, events: string[] }`
    (keeps `np` = present count and `seen` = last `nowMs` with `anyone`)
  - `widowMine(w, { nowMs, part: number, pts: number, by: string, present: string[] }): { w: WidowState, events: string[], error?: string }`
    (a kill sets `paid` = `hit` plus `present`, each once)
  - `widowPose(w, nowMs): { x: number, z: number, yaw: number, ph: string, t: number }` (t in [0, 1] through the phase)
  - `widowChargeEnd(den, from: number[], aim: number[], bodyR: number): number[]|null`
  - `widowSpeed(w): number`, `widowSpits(w): boolean`, `widowCoreOpen(w): boolean`
  - Events (each 16 chars or fewer): `'w:wake'`, `'w:charge'`, `'w:stuck'`, `'w:spit'`, `'w:free'`, `'w:dead'`,
    `` `part:${id}` ``, `` `brood:${n}` ``, `'w:sleep'`.

- [ ] **Step 1: Write the failing tests** in `tools/mineWidowLaw.test.mjs`. Use a real den from
  `mineLayout(id, MINE_CAVERN_FROM)` for ids 1..40.

```js
test('the den is round, its middle on its floor, its doors the angles of its tunnels', () => { /* for 40 ids:
  den.r within the chamber's rx, den.c equals chamber.c, doors.length >= 1, each door within 0.05 rad of
  mAtan2 of the den tunnel's last point relative to den.c */ });
test('asleep until someone is present; then wake, then roam', () => { /* newWidow -> ph 'sleep'; step with
  present [] stays asleep; with one present -> ph 'wake', events include 'w:wake', u = nowMs + WIDOW.wakeMs;
  stepping to u -> ph 'roam' */ });
test('a charge runs from her spot toward the target and ends inside the den, never in a doorway', () => {
  /* 2000 random (from, aim) pairs inside the den: widowChargeEnd returns null or a point at distance
  den.r - bodyR (+-0.01) from den.c, whose angle is more than WIDOW.doorHalf from every door */ });
test('roam picks a present player, winds up at their spot, charges, sticks for stuckMs, tears free', () => {
  /* drive widowStep through phases with one present player; assert ph sequence roam, windup, charge, stuck,
  free, roam; tg = that player's by; charge's u - a = distance / widowSpeed(w) * 1000 (+-1 ms);
  stuck lasts WIDOW.stuckMs */ });
test('she spits at a far target while both crystals hold, and never once both are broken', () => { /* target
  farther than spitRange -> 'spit' phase sometimes (roll < 0.5); with hp[2] = hp[3] = 0 never */ });
test('mining lands only while she is stuck; the core only after every other part', () => { /* widowMine in
  roam -> error 'not-stuck'; in stuck -> hp drops by min(pts, WIDOW.hitMax), by joins hit; part 4 while others
  whole -> 'core-shut'; a broken part -> 'broken'; part hp reaching 0 -> event 'part:<id>' */ });
test('breaking the core kills her once, whoever strikes it', () => { /* two widowMine calls from 'a' and 'b'
  that together pass the core's hp: the first that reaches 0 gives 'w:dead' and ph 'dead'; the second gets
  error 'dead'; hit contains both */ });
test('a part heals while she is not stuck, never past its hp, never a broken one', () => {});
test('broken leg plates slow her', () => { /* widowSpeed(w) = WIDOW.speed * (1 - slowPerLeg * broken legs) */ });
test('spiderlings: a landed strike calls a brood at most every broodCdMs, more for more present', () => {
  /* widowMine success with nowMs - w.brood >= broodCdMs -> event `brood:${min(broodMost, 1 + present)}`;
  present count is w.np from the last widowStep */ });
test('nobody in the mine for emptyResetMs puts her back to sleep, whole', () => { /* w.seen set on every step
  with present or `anyone: true`; a step with nowMs - seen >= emptyResetMs and ph not 'dead' -> newWidow-like
  state, event 'w:sleep' */ });
test('the pose is continuous through a charge and the same for any two clients at the same time', () => {});
test('the fight is the same in every engine', () => { /* as tools/cavernDeterminism.test.mjs: nudge Math by
  one ulp, replay a 200-step fight, identical states */ });
```

- [ ] **Step 2: Run** `node --test tools/mineWidowLaw.test.mjs`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement `src/net/mine/mineWidowLaw.js`** to the Interfaces above. `widowStep` loops phase ends
  `<= nowMs` (a long gap replays phases in order, capped at 64 a call); heal accrues per part over the time not
  stuck. Roam targets the present player nearest her current heading (`roll` breaks ties); with nobody present
  she roams in place. A `null` charge end (a doorway) re-rolls the aim up to 4 times, else she roams again.
  Interpolation in `widowPose` is linear from `(fx,fz)` to `(tx,tz)` over `[a,u]` for `charge` and `roam`.

- [ ] **Step 4: Run** `node --test tools/mineWidowLaw.test.mjs`. Expected: PASS.

- [ ] **Step 5: Add the pacing test** and tune `WIDOW`/`WIDOW_PARTS` numbers until it passes:

```js
test('pacing: three miners take 3-5 minutes, one alone under 15', () => { /* simulate with roll seeded: present
  players stand still at random spots; each stuck window each miner lands floor(stuckMs / actMs) acts of 7
  points on the lowest-id open part; three miners -> dead between 180 and 300 s; one -> dead under 900 s */ });
```

- [ ] **Step 6: Run** `node --test tools/mineWidowLaw.test.mjs`. Expected: PASS.

- [ ] **Step 7: Commit** `feat(caverns): Vaskarra's fight as pure law`.

---

### Task 2: The den as her arena, and a rope to it

**Files:**
- Modify: `src/net/mine/cavernLayout.js` (`CAVERN_DEN_R`, the den's room, `halls`), `src/world/mine/cavernField.js`
  (a calm band on the den's wall), `src/net/mine/mineWire.js` (`MINE_CAVERN_PLAN = 2`),
  `src/systems/mine/mineRopes.js` (the den rope's name)
- Test: `tools/cavernLayout.test.mjs`, `tools/cavernShapesField.test.mjs`, `tools/mineRopes.test.mjs`,
  `tools/mineOldTab.test.mjs`

**Interfaces:**
- Consumes: `widowDen` (Task 1).
- Produces: `CAVERN_DEN_R = [18, 22]`; the den chamber's room carries `calm: true`; `layout.halls` gains the den
  last, `{ s, c, at, den: true }` with `at` 4 m inside the den from its door on its floor; `MINE_CAVERN_PLAN = 2`.

- [ ] **Step 1: Write the failing tests.**

```js
// cavernLayout.test.mjs
test('the den is a wide round arena: radius 18-22, flat, no tiers, ramps, slabs, lips or pillars', () => {});
test('the den is the last hall: a rope reaches it, standing 4 m inside its door', () => { /* 40 ids:
  layout.halls.at(-1).den === true, its s/c = layout.den, at is on the den floor, 4 +- 0.1 m from the door point */ });
// cavernShapesField.test.mjs
test('the den wall stands where the plan says from the floor to 3 m up', () => { /* for 12 ids, 36 angles,
  heights 0.5..3: the field's zero crossing along the ray from den.c is within 0.6 m of den.r */ });
// mineRopes.test.mjs
test('the den rope is named for her, and says so once she has fallen', () => { /* name of the den rope key:
  "Rope down to Vaskarra's den (<depth> m down)"; with a dead flag: "Rope down to the den (Vaskarra has fallen)" */ });
// mineOldTab.test.mjs
test('the den changed the plan: a page on plan 1 is told to update', () => { /* MINE_CAVERN_PLAN === 2 */ });
```

- [ ] **Step 2: Run** `node --test tools/cavernLayout.test.mjs tools/cavernShapesField.test.mjs tools/mineRopes.test.mjs tools/mineOldTab.test.mjs`.
  Expected: the new tests FAIL.

- [ ] **Step 3: Implement.** Den radius from `CAVERN_DEN_R`; the den room `{ ..., calm: true }`; in
  `cavernField`, a room with `calm` has noise `k = 0` below its floor + 3 m (tapering back to its normal roughness
  by + 5 m). Push the den into `halls` after the halls loop (cavernLayout.js:977). `createMineRopes` takes
  `widowDead: () => boolean` for the den rope's name. Bump `MINE_CAVERN_PLAN`.

- [ ] **Step 4: Run** the four test files and `node --test tools/cavern*.test.mjs tools/mine*.test.mjs`.
  Expected: PASS (budgets, folds and walk sweeps included).

- [ ] **Step 5: Commit** `feat(caverns): the den is Vaskarra's arena, with a rope to it`.

---

### Task 3: Her fight in the mine state

**Files:**
- Create: `src/net/mine/mineWidowOps.js`
- Modify: `src/net/mine/mineBrain.js` (state field, `copy`, dispatch, stray pick, turnover), `src/mods/contentOff.js`
- Test: `tools/mineWidow.test.mjs`

**Interfaces:**
- Consumes: Task 1 (`newWidow`, `widowStep`, `widowMine`, `widowDen`); `contentOn('cavernBoss')`.
- Produces:
  - `MineState.boss?: WidowState` - present on a cavern mine when `contentOn('cavernBoss')`, from `createMineState`
    and, for a state loaded without it, from the first `tick`.
  - `stepMine` ops: `{ op: 'den', by, x, z, ms }` (one player's den word), `{ op: 'widow', ms, present: Array<{by,x,z}>,
    anyone: boolean }` (the relay's beat), `{ op: 'bp', by, p, n, ms, present: string[] }` (a mining act on part `p` scoring `n`);
    the events are Task 1's; a kill also returns `paid: string[]` (hit plus present at the kill, guests excluded by
    the caller's `by`).
  - `CONTENT.cavernBoss = true`.

- [ ] **Step 1: Write the failing tests** in `tools/mineWidow.test.mjs`:

```js
test('a cavern mine carries a sleeping Vaskarra; a dome mine and a switched-off one do not', () => {});
test('a state from before her gets her at its next tick', () => {});
test('mining her costs no stability and makes no noise', () => { /* stab and alarm unchanged after 'bp' */ });
test('no stray is called into the den while she is awake', () => { /* tick with pick forced to the den chamber
  -> no stray event for it while boss.ph not in ['sleep','dead'] */ });
test('a sealed mine refuses her words', () => { /* sealedUntil > 0 -> 'den'/'bp' error 'sealed' */ });
test('a collapse ends the fight: the turnover brings her back whole and asleep', () => {});
test('two miners passing the core at once: one kill, each paid once', () => { /* events once 'w:dead';
  paid lists each account once */ });
test('a breaker who left before the kill and a bystander in the den at the kill are both paid', () => {});
test('after the kill her words are refused and the den stays empty until the reset', () => {});
```

- [ ] **Step 2: Run** `node --test tools/mineWidow.test.mjs`. Expected: FAIL.

- [ ] **Step 3: Implement** `widowOp(state, op, nowS, none)` in `mineWidowOps.js`, dispatched from `stepMine`
  beside `smash`/`reach` (mineBrain.js:136); add `boss` to `copy`; skip the den chamber in the `tick` stray pick
  while she is awake; add `cavernBoss: true` with its comment line to `contentOff.js`.

- [ ] **Step 4: Run** `node --test tools/mineWidow.test.mjs tools/mineBrain.test.mjs tools/mineRocks.test.mjs`. Expected: PASS.

- [ ] **Step 5: Commit** `feat(caverns): Vaskarra in the mine state`.

---

### Task 4: The wire and the relay run her

**Files:**
- Create: `server/src/world/mineWidow.js` (a room part: den presence, the boss alarm, receipts)
- Modify: `src/net/mine/mineWire.js`, `src/net/wire.js` (`RELAY_VERSION = 'world288'` and its history line),
  `server/src/world/mine.js` (route `den`/`bp`, hand receipts on `hi`), `server/src/room/alarm.js`,
  `server/src/index.js` (`installParts`), `src/net/online.js` (`sendMine` gates `den`/`bp` on the new relay)
- Test: `tools/mineWire.test.mjs`, `tools/mineWidowRelay.test.mjs`, `tools/engineRelay.test.mjs`,
  `tools/royalWagon.test.mjs` (version pins)

**Interfaces:**
- Consumes: Task 3's ops; `mintWidowReceipt` (Task 5) - stub it in this task's tests through the room's
  `_receiptKeyOf`, as `mineRocks.test.mjs` does for hauls.
- Produces:
  - `validMineIn`: `{k:'den', x, z}` (finite, |x|,|z| <= 100000) and `{k:'bp', p, n}` (p 0..4, n 1..20).
  - `validMineOut`: `st.boss` checked when present (ph in the set, finite numbers, `hp` of 5, `hit`/`paid` of at most
    32 strings, `now` a number).
  - `MINE_WIDOW_RELAY_MIN = 288`, `relaySupportsWidow(v)`.
  - Relay: `this._mnDen: Map<string, {x, z, at}>` (memory: a lost entry comes back with the next den word);
    `_mnWidowAlarm(main)` wraps the room alarm (alarm.js: `this._efAlarm(() => this._mnWidowAlarm(() => this._alarmMain()))`),
    steps `{op:'widow'}` when `boss.u <= now`, saves, fans and arms the alarm at the next `boss.u`
    (earlier-only, as `_efArm`); `_mnTick` also steps `{op:'widow'}` each minute with `anyone`, saving while she
    is awake, so `seen` stays fresh; every fan of a state with `boss` sets `boss.now = Date.now()`.
  - Receipts at a kill: one per paid account, stored in `boss.rc[by]` and saved before any is sent; sent as
    `{t:'mn', k:'rc', r}` to that account's sockets, and again on its `hi` while the receipt stands.
  - `bp` rate: at most one per `WIDOW.actMs` per socket (meter; a lost meter only resets the limit).

- [ ] **Step 1: Write the failing tests.** `tools/mineWire.test.mjs`: the new words and refusals, `world288`.
  `tools/mineWidowRelay.test.mjs` with the fake room of `tools/mineOldTab.test.mjs` (`roomWith`) plus a fake alarm:

```js
test('a den word wakes her and arms the alarm at her phase end', () => {});
test('her phases advance on the alarm, and each change is fanned with the relay clock', () => {});
test('a strike while she roams is refused not-stuck; while stuck it lands and is fanned', () => {});
test('a second strike within actMs from one socket is refused slow', () => {});
test('a player silent for presentMs is no longer a target and not paid as present', () => {});
test('reloaded from storage mid-charge, the room carries on the same timeline', () => { /* new room over the
  same storage: widowPose at the same ms is identical */ });
test('the kill mints one receipt per account, saved before sent, handed again at hello, never minted twice', () => {});
test('a guest is never minted a receipt', () => {});
```

- [ ] **Step 2: Run** `node --test tools/mineWire.test.mjs tools/mineWidowRelay.test.mjs`. Expected: FAIL.

- [ ] **Step 3: Implement** to the Interfaces. `den` and `bp` go through the existing plan check (stale pages are
  refused `update`), the sealed check and `_spend`.

- [ ] **Step 4: Run** `node --test tools/mineWire.test.mjs tools/mineWidowRelay.test.mjs tools/mineRocks.test.mjs tools/mineOldTab.test.mjs tools/engineRelay.test.mjs tools/royalWagon.test.mjs`.
  Expected: PASS.

- [ ] **Step 5: Commit** `feat(caverns): the relay runs Vaskarra (world288)`.

---

### Task 5: Her rewards at the account service

**Files:**
- Create: `src/net/mine/mineWidowReceipt.js`, `server-account/src/mineWidow.js`,
  `server-account/migrations/0250_mine_widow.sql`
- Modify: `server-account/src/service.js` (`ROUTES`), `server-account/src/routes/playRoutes.js`,
  `src/net/accountClient.js` (`accountMine().claimWidow`), `src/systems/mine/mineClient.js` (an `rc` starting
  `b1.` is claimed with `claimWidow`)
- Test: `tools/mineWidowReceipt.test.mjs`, `tools/mineWidowClaim.test.mjs`, `tools/mineClient.test.mjs`

**Interfaces:**
- Consumes: the signing pattern of `src/net/mine/mineReceipt.js`; `drillHaulPaid`-style stores and XP writes of
  `server-account/src/mineHaul.js`; `tierOpen` (`src/net/professionLaw.js`); the den's depth ores
  (`src/net/mine/mineDepthOres.js`).
- Produces:
  - Claims `{ v:'b1', m: mine, z: reset, u: account, p: parts this account landed on (0..5), d: den depth tier,
    rich: 0|1, i, e }`; `mintWidowReceipt(c, key, {subtle, nowS})`, `readWidowReceipt(r)`,
    `verifyWidowReceipt(r, publicKey, {subtle, nowS, skewS})`, `widowReceiptId(c) = `${m}:${z}:${u}``.
  - Migration: `mine_widow_kills (id TEXT PRIMARY KEY, player, char_id, at, nonce)` and
    `mine_mech_parts (player, char_id, parts INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (player, char_id))`, both
    `REFERENCES players ON DELETE CASCADE`.
  - `claimMineWidow(ctx {db, nowS, subtle, rand}, player, env, {receipt, character}, publicKey)` ->
    `{paid, ore, xp, mech}` or `{paid: 0, why}` (`'claimed'`, `'guest'`, `'not-yours'`, `'receipt'`); route
    `/v1/mine/widow`. Ore: the highest-tier ore of the den's depth table the character's mining rank opens; amount
    `WIDOW_ORE_BASE + WIDOW_ORE_PER_PART * p`, doubled when `rich`; mech part when `rand() < WIDOW_MECH_CHANCE`
    (start 0.08).

- [ ] **Step 1: Write the failing tests** (mirror `tools/mineHaul.test.mjs`: `d1Sqlite()`, `seedPlayer`, a real
  Ed25519 key from `webcrypto.subtle`):

```js
test('a receipt round-trips and refuses a forged, expired or foreign one', () => {});
test('paid once per account per kill, into the character who claims it', () => {});
test('a beginner is paid the best ore their rank opens, a master the den\'s best', () => {});
test('the mech part is the service\'s own roll: a receipt cannot ask for one', () => {});
test('a guest and a stranger\'s receipt are refused', () => {});
test('the page claims a b1 receipt at the widow route and a haul at the haul route', () => {}); // mineClient
```

- [ ] **Step 2: Run** `node --test tools/mineWidowReceipt.test.mjs tools/mineWidowClaim.test.mjs tools/mineClient.test.mjs`. Expected: FAIL.

- [ ] **Step 3: Implement** to the Interfaces; wire the relay's kill (Task 4) to `mintWidowReceipt`.

- [ ] **Step 4: Run** the three files, `tools/mineWidowRelay.test.mjs` and `node tools/routesCheck.mjs`. Expected: PASS.

- [ ] **Step 5: Commit** `feat(caverns): Vaskarra's rewards and the mech-part count`.

---

### Task 6: Her body

**Files:**
- Create: `src/world/mine/widowModel.js` (the spider body and its parts), `src/world/mine/widowDoll.js` (her top)
- Test: `tools/widowModel.test.mjs`

**Interfaces:**
- Consumes: `createMeshKit` (`src/world/eliteGates/meshKit.js`), `MINE_ART_ARCHIVE`, `MINE_ORE_TINT`,
  `tintPicture` (`src/world/mine/mineArt.js`); `composePaperDollPixels` (`src/ui/paperDoll.js`) as
  `src/net/remotePlayers.js` uses it (`peerStubEntity`, crop, upload, `createBillboardBatch`).
- Produces:
  - `WIDOW_RECORDS = { body: 309, legs: 310, parts: [311, 312, 313, 314, 315] }` (mine art records after the rope's 308).
  - `widowBodyModel()`, `widowLegModel()` (one leg, drawn eight times), `widowPartModel(partId)`: meshKit packs.
  - `widowLegPose(ph, t, legIndex, speed): { hip: number[], knee: number[], foot: number[] }` (walk cycle, rear-up in
    `windup`, splayed and twitching in `stuck`, curled in `dead`).
  - `WIDOW_LOOK`: her fixed paperdoll look (`{ race, gender, faceIndex, items }`, a dark-elven woman in a dark
    robe and a miner's circlet); `widowDollTexture(deps, renderer): Promise<{ rec, w, h }>`.

- [ ] **Step 1: Write the failing tests:** every model packs, finite positions and normals, the body's bounds
  about 4.4 m wide; each part model sits where `WIDOW_PARTS` names it (legs at the knees, crystals on the
  abdomen, the core under it); `widowLegPose` keeps each foot on the floor (y within 0.05) while roaming and within
  1.5 m of the body in every phase.
- [ ] **Step 2: Run** `node --test tools/widowModel.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** with `createMeshKit` (`lathe` for the abdomen, `sweep` for leg segments, lumpy
  `tri` crystals as `mineRockModel.js`); parts tinted from `MINE_ORE_TINT`.
- [ ] **Step 4: Run** `node --test tools/widowModel.test.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(caverns): Vaskarra's body`.

---

### Task 7: She stands, moves, hurts and is heard

**Files:**
- Create: `src/systems/mine/widowHost.js`, `src/audio/widowAudio.js`, `src/ui/widowBar.js`
- Test: `tools/widowHost.test.mjs`

**Interfaces:**
- Consumes: Tasks 1, 6; the mine host's drawing pattern (`renderer.createMesh`, `ctx.dynamicDraws`,
  `ctx.addTeardown`); `standMineFoes`-style spawning through `ctx.spawnFoeNear(MOBILE_TYPES.Spider, feet, lo, hi)`.
- Produces:
  - `createWidowHost({ renderer, ctx, layout, say, hurt, audio, clock })` with
    `state(boss|null)` (from each `st`), `frame(feet: number[], nowMs: number)`, `heard(events: string[])`,
    `glance(eye: number[], dir: number[]): boolean` (a weapon ray within reach of her body: says the line, returns
    true), `part(eye, dir): number|null` (the part a ray points at, only while stuck), `inDen(feet): boolean`,
    `dispose()`.
  - `hurt(dmg: number, dir: number[], kind: 'charge'|'spit')` is the host's dep (worldModes gives `hurtPlayer` plus
    `queueBlowEffect(blowEffectOf('charge', true), ...)` for a charge).
  - Clock: `offset = boss.now - clock()` at each `state`; poses use `widowPose(boss, clock() + offset)`.
  - A charge hurts the local player once per charge when within `WIDOW.bodyR + 0.6` of her; a spit lands at the
    target's spot at the phase end and hurts within 1.5 m.
  - `brood:n` stands n spiderlings around her spot (the room authority stands, as waves).
  - `widowThemeStart()`, `widowThemeStop()`, `widowThemePlaying()` (as `src/audio/sifritAudio.js`, file
    `sfx/caverns/boss-theme.mp3`); the host plays it while she is awake and the player is in the den or within
    10 m of it, and fades it at her death or when she sleeps.
  - `createWidowBar({ doc })`: her name and five part bars, kit-built, shown while awake and the player is in the den.
  - Her lines (through `t()`, keys `mine.widow.*`): waking, stuck ("My legs! Not the rock again!"), a broken part,
    her death, the glance ("Your blade skids off her shell. Only a pick will bite.").

- [ ] **Step 1: Write the failing tests:**

```js
test('a client whose clock is 5 s off sees her where the relay says', () => {});
test('a charge hurts the player in her path once, and not one beside it', () => {});
test('a spit hurts where it lands, not where the player has moved from', () => {});
test('a weapon ray at her glances off with the line; a ray past her does not', () => {});
test('a part is pointed at only while she is stuck', () => {});
test('the theme plays while she is awake and the player is near the den, and stops at her death', () => {});
test('the bar shows her five parts from the state', () => {}); // with a fake doc, as other kit tests
```

- [ ] **Step 2: Run** `node --test tools/widowHost.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** to the Interfaces.
- [ ] **Step 4: Run** `node --test tools/widowHost.test.mjs` and `node tools/uiCheck.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(caverns): Vaskarra stands, charges, spits and sings`.

---

### Task 8: Mining her

**Files:**
- Create: `src/systems/mine/widowMining.js`
- Test: `tools/widowMining.test.mjs`

**Interfaces:**
- Consumes: `createMineAct` (`src/professions/mineAct.js`), the standalone act runner pattern of
  `src/ui/theftChallenge.js` (`createProfHud`, `hud.setMeter(act)`), Task 7's `part(eye, dir)`.
- Produces: `createWidowMining({ host, send, say, hud, pickHeld, band })` with `press(eye, dir): boolean`
  (starts an act on the part pointed at, needs a pickaxe in hand), `frame(dt, { attack, aim })`, `cancel()`;
  on the act's end it sends `send('bp', { p, n: report.strikes + report.glints })`; the act is cancelled when
  she tears free. The act's tier is 5 (`strikesFor(5)`), with no rank gate.

- [ ] **Step 1: Write the failing tests:** no act without a pick or while she roams; a finished act sends one
  `bp` with the act's points; her tearing free cancels it without sending; a broken part cannot be started.
- [ ] **Step 2: Run** `node --test tools/widowMining.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `node --test tools/widowMining.test.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(caverns): mining Vaskarra`.

---

### Task 9: Wired in, probed, written down

**Files:**
- Modify: `src/systems/mine/mineHost.js` (create `widowHost`/`widowMining` for a cavern with `st.boss`; send `den`
  about once a second while `inDen`; `smash` asks `glance` first; `press` routes a stuck part to mining),
  `src/systems/mine/mineClient.js` (`brood:` and `w:*` events to the widow host), `src/scenes/worldModes.js`
  (the `hurt` dep and the act's input, within the +60-line budget), `tools/mineRelayProbe.mjs` (a boss step),
  `CHANGELOG.md`, `docs/GUIDE.md`, `tools/codex/cards/` (new `caverns-vaskarra-the-ore-widow.md`; update
  `caverns-mines-overview` and `caverns-cavern-plan-and-shape`), `src/ui/credits.js` (the theme's line names her)
- Test: `tools/mineHost*.test.mjs` as they stand, the probe

- [ ] **Step 1: Write the failing test** in `tools/cavernStand.test.mjs`: a stood cavern with `st.boss` stands her
  in the den, sends `den` while the player stands there, and a swing at her returns the glance.
- [ ] **Step 2: Run** `node --test tools/cavernStand.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Wire** as above.
- [ ] **Step 4: Extend the probe:** both players say `den`; she wakes; the probe waits for `stuck`; both send a
  `bp`; both hear her part's hp fall; a `bp` while she roams is refused `not-stuck`.
- [ ] **Step 5: Run** `node --test tools/cavernStand.test.mjs`, `node tools/mineRelayProbe.mjs`, `npm run check`,
  `npm run codex -- diff main HEAD`. Expected: PASS, probe all `ok`.
- [ ] **Step 6: Browser check** with `ARENA2_PATH` set: walk to a den, wake her, dodge a charge, mine a part while
  she is stuck, see spiderlings come, hear the theme; screenshots at deviceScaleFactor 1 for yourself.
- [ ] **Step 7: Changelog** (2026-12-03 or the day it lands): "Added: At the bottom of every cavern waits
  Vaskarra, the Ore-Widow, a spider-woman crusted with ore. Weapons glance off her: dodge her charges, and when she
  rams the wall and sticks, mine her apart. Her spiderlings go for whoever is mining. One kill per mine per reset;
  everyone who mined her or stood in the den is paid ore, and sometimes a mech part." Plus: "Added: a rope down to
  the den once it is reached."
- [ ] **Step 8: Commit** `feat(caverns): Vaskarra wired in; changelog, guide and cards`.
