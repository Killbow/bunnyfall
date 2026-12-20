# Engine Fall Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A year-round online event where an engine falls near the players who are online, they enter its star circle,
fight four waves scaled to the median level inside, then the Orrery Heart (a bullet-hell boss), and earn Star Cinders
on the account.

**Architecture:** Pure laws in `src/net/engineFall/` shared by client and relay (schedule, ledger, site choice, boss,
patterns, receipt). The relay picks the site from client proposals in the social room, keeps one ledger per fall in the
cell room (Starfall's owner-word model for waves, the Sea Serpent's relay-run brain for the boss), and mints signed
receipts the account service pays out. The client host lives in `src/systems/engineFall/`, wired by one line in
`world.js`.

**Tech Stack:** Plain ES modules with `// @ts-check`, `node:test` tests in `tools/*.test.mjs`, the relay (`server/`,
Durable-Object-style `Room` with installed Parts), the account service (`server-account/`, D1/SQLite migrations).

**Spec:** `docs/archive/superpowers/specs/2026-12-01-royal-wagon-engine-fall-design.md` (Part 1 only; the Royal Wagon gets its
own plan once this ships).

## Global Constraints

- Online only, behind `CONTENT.engineFall` in `src/mods/contentOff.js`. It stays `false` on main until the owner has
  played it (Task 12 asks).
- A fall every 2 real hours at fixed UTC times; omen 10 minutes before impact; open 30 minutes after impact.
- Gathering 60 s after the first player steps in; 4 waves; 15 s breaks; lost 15 minutes after the first wave or when
  every enrolled player is out.
- Enemy level = exact median level of the enrolled players still in, at each wave start and at the boss start,
  clamped 1..60.
- Boss rises at 2/3 and 1/3 health; sky phase about 28 s, crash about 10 s; solo allowed (R4.4 solo health).
- Shards fly at chest height, glow, are marked on the ground before they fire, and always leave a way out for a
  runner at 7.6 m/s. One shard hit costs a share of maximum health.
- Cinders: 3 per wave cleared, 10 for the boss; Heart Cinder at 25% on a boss kill, rolled on the account server.
- Cinders are an account balance (registered accounts only), never an item.
- `GUIDE.md` rules: hosts don't grow (`node tools/worldBudgetCheck.mjs`), English through `t()` then
  `node tools/l10nExtract.mjs`, new wire fields through `src/net/wire.js`, new routes in `ROUTES` and the handler
  (`node tools/routesCheck.mjs`), a codex card per subsystem (`npm run codex:check`), a `CHANGELOG.md` line.
- Song: `bielbeats-phunky-boss-fight-458803.mp3` (Pixabay), credited to bielbeats in `src/ui/credits.js`.

## Review Focus

1. **Two equal site proposals.** Two players far apart each propose a different candidate with one vote each. Every
   client must land on the same site: ties go to the earliest proposal, then the lower pixel id. Tested in Task 3.
2. **A player who disconnects mid-wave.** Their game stops talking. They must drop out of the circle after the silence
   limit, so the median and the "everyone out" check stop counting them and the fall doesn't stall. Tested in Task 2.
3. **The encounter owner leaves.** Wave kills are reported by one owner's game. When that player leaves, ownership
   passes to another player inside and the waves carry on. Tested in Task 2.
4. **The relay restarts mid-boss.** The fight resumes from its last checkpoint, and no account gets two receipts for
   one fall. Tested in Task 7.
5. **A claim sent twice.** A retried claim credits once and answers `claimed`. Tested in Task 6.

---

### Task 1: Switch and schedule law

**Files:**
- Modify: `src/mods/contentOff.js` (add `engineFall: false` with a one-line comment like its neighbours)
- Create: `src/net/engineFall/engineFallLaw.js`
- Test: `tools/engineFall.test.mjs`

**Interfaces:**
- Produces:
  - `EF_EVERY_MS = 7_200_000`, `EF_PHASE_MS = 1_800_000` (falls land at 00:30, 02:30, … UTC, clear of Starfall's top of
    the hour), `EF_OMEN_MS = 600_000`, `EF_OPEN_MS = 1_800_000`.
  - `EF_GATHER_MS = 60_000`, `EF_BREAK_MS = 15_000`, `EF_WAVES = 4`, `EF_LOST_MS = 900_000`, `EF_LEVEL_MAX = 60`,
    `EF_CIRCLE_R = 20` (m, Starfall's outer stand ring).
  - `EF_CINDERS_WAVE = 3`, `EF_CINDERS_BOSS = 10`, `EF_HEART_CHANCE = 0.25`.
  - `engineFallRuns(nowMs: number): boolean`: `contentOn('engineFall')`.
  - `engineFallN(nowMs: number): number`: the index of the next fall whose window `[omenAt, closeAt)` holds `nowMs`, or
    of the next one to come.
  - `engineTimes(n: number): { omenAt: number, fallAt: number, closeAt: number }`.
  - `medianLevel(levels: number[]): number`: integer median, the lower middle for an even count, clamped 1..60, `1`
    for an empty list.
  - `engineWaveSize(k: number, n: number): number`: re-exports Starfall's `starWaveSize`.
  - `engineCinders({ waves: number, boss: boolean }): number`.

- [ ] **Step 1: Write the failing tests**

```js
test('falls land every two hours at half past', () => {
  const t = engineTimes(5);
  assert.equal(t.fallAt % EF_EVERY_MS, EF_PHASE_MS);
  assert.equal(t.fallAt - t.omenAt, 600_000);
  assert.equal(t.closeAt - t.fallAt, 1_800_000);
  assert.equal(engineFallN(t.omenAt), 5);
  assert.equal(engineFallN(t.closeAt - 1), 5);
});
test('median level is exact, lower middle, clamped', () => {
  assert.equal(medianLevel([12, 45, 38, 36, 40]), 38);
  assert.equal(medianLevel([10, 20, 30, 40]), 20);
  assert.equal(medianLevel([90]), 60);
  assert.equal(medianLevel([]), 1);
});
test('cinders pay per wave and for the boss', () => {
  assert.equal(engineCinders({ waves: 4, boss: true }), 22);
  assert.equal(engineCinders({ waves: 2, boss: false }), 6);
});
```

- [ ] **Step 2: Run `node --test tools/engineFall.test.mjs`.** Expected: FAIL, module not found.
- [ ] **Step 3: Implement `engineFallLaw.js`** with the exports above. Its only imports are `contentOff.js` and
  `starfallLaw.js`, so the relay can import it.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine-fall): switch and schedule law`.

### Task 2: Fall ledger law

**Files:**
- Create: `src/net/engineFall/engineLedgerLaw.js`
- Test: `tools/engineFall.test.mjs`

**Interfaces:**
- Consumes: Task 1 constants, `medianLevel`, `engineWaveSize`.
- Produces:
  - `EF_PHASES = ['waiting', 'gather', 'wave', 'break', 'boss', 'held', 'lost', 'faded']`.
  - `EF_SILENT_MS = 15_000` (no word from an enrolled player for this long puts them out).
  - `newEngineLedger({ n, px, py }, nowMs) → Ledger`, where Ledger is
    `{ n, px, py, ph, at, w, wz, lv, owner, firstWaveAt, fighters: Map<acct, { lv, in: boolean, said: number, waves: number }>, kills }`.
  - `engineEnrolOpen(led) → boolean`: true in `waiting`, `gather` and `break`.
  - `foldEngineWord(led, acct, word, nowMs) → boolean`. Word kinds: `{ k: 'in', lv }`, `{ k: 'out' }` (left or died),
    `{ k: 'here' }`, `{ k: 'kill', w }` and `{ k: 'clear', w }` (owner only, for the current wave).
  - `stepEngine(led, nowMs) → void`: advances phases, puts silent fighters out, hands `owner` to the enrolled fighter
    who spoke most recently when the owner is out, sets `lv` and `wz` at each wave start, and goes `lost` or `faded`.
  - `engineEarned(led) → Array<{ acct, waves, boss: boolean }>`.

- [ ] **Step 1: Write the failing tests** (each one builds a ledger and drives it with words and clock steps):
  - `'enrolment only while the circle is open'`: an `in` during `wave` is refused; the same `in` during `break` is taken.
  - `'gathering starts at the first entrant and lasts 60 s'`: `ph` is `gather` at +59 s and `wave` at +60 s.
  - `'wave level is the median of fighters still in'`: fighters at 12, 45, 38, 36, 40, then 45 goes `out` before
    wave 2: wave 1 `lv === 38`, wave 2 `lv === 36` (lower middle of 12, 36, 38, 40).
  - `'a silent fighter drops out and the fall does not stall'` (Review Focus 2): a fighter silent for 15 s is `in: false`,
    and with every fighter silent the ledger turns `lost`.
  - `'the owner is handed on when the owner leaves'` (Review Focus 3): the owner says `out`, the next `kill` word from
    the new owner counts, and one from the old owner is ignored.
  - `'lost 15 minutes after the first wave'`.
  - `'faded when nobody starts it before closeAt'`.
  - `'earned counts waves cleared while in, boss only for fighters in at the kill'`.
- [ ] **Step 2: Run** `node --test tools/engineFall.test.mjs`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement `engineLedgerLaw.js`.** It is pure (no clock, no storage), shaped like `stepStar` in
  `starfallLaw.js`. The boss phase hands off to Task 4: `ph` stays `boss` until `foldEngineWord` sees
  `{ k: 'fell' }` from the relay brain (→ `held`).
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine-fall): fall ledger law`.

### Task 3: Site proposal and tally law

**Files:**
- Create: `src/net/engineFall/engineSiteLaw.js`
- Test: `tools/engineFall.test.mjs`

**Interfaces:**
- Consumes: `GateScan` (`scanGatePixels` in `src/worldEvents/gateSite.js`: `byRegion: Map<region, pixelId[]>`,
  `townAt`), the map width `W` used by `starfallSites.js`.
- Produces:
  - `EF_CALL_PX = 4`, `EF_CALL_MS = 60_000` (proposals are taken for the first minute of the omen),
    `EF_APART_PX = 5`.
  - `engineCandidateNear(scan, px, py, n, avoid: Array<{px,py}>) → { px, py } | null`: the scan pixel nearest to
    `(px, py)` by Chebyshev distance, no farther than `EF_CALL_PX`, not a town pixel, at least `EF_APART_PX` from every
    `avoid` site (the live Starfall star and serpent site). Ties are broken by `gateHash(n, id)`.
  - `engineTally(calls: Array<{ px, py, at }>) → { px, py } | null`: the most-proposed pixel. Ties go to the earliest
    `at`, then the lower pixel id.
  - `engineSpot(n, px, py) → { x, z }`: the impact spot inside the pixel, offset like `starSpotLocal` with its own salt.
  - `validEngineCall(m) → { n, px, py } | null`.

- [ ] **Step 1: Write the failing tests:**
  - `'nearest candidate within four pixels, never a town'` on a small hand-built scan.
  - `'no candidate beyond four pixels'` returns `null`.
  - `'avoids the live star and serpent sites'`.
  - `'tally picks the most proposed pixel'`.
  - `'equal proposals resolve the same way everywhere'` (Review Focus 1): two calls, one each, the earlier wins, and
    shuffling the input order gives the same answer.
  - `'the spot is deterministic and inside the pixel'`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement `engineSiteLaw.js`.** Pure, no map reads: the scan is passed in.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine-fall): site proposal and tally law`.

### Task 4: Boss law

**Files:**
- Create: `src/net/engineFall/engineBossLaw.js`
- Test: `tools/engineBoss.test.mjs`

**Interfaces:**
- Consumes: `bossSoloHealth(level, true)` and `bossPartyFactor(n)` from `src/combat/balance/foes.js`.
- Produces:
  - `EF_BOSS_PHASES = ['arrive', 'sky', 'crash', 'ground', 'fallen']`, `EF_ARRIVE_MS = 3_000`, `EF_SKY_MS = 28_000`,
    `EF_CRASH_MS = 10_000`, `EF_RISE_AT = [2/3, 1/3]`, `EF_HOP_MS = 6_000` (ground teleport gap).
  - `engineBossHp(level, n) → number`: `round(bossSoloHealth(level, true) * bossPartyFactor(n))`.
  - `newEngineBoss({ lv, n, seed }, nowMs) → Boss`, where Boss is
    `{ ph, at, hp, max, sky: 0|1|2|3, rose: boolean[], casts: Cast[], spot: 0..3, seed }`.
  - `stepEngineBoss(boss, nowMs, castsFor = () => []) → void`: `arrive` → `sky` (sky 1) → `crash` → `ground`; in
    `ground`, the first time health drops to or below a `EF_RISE_AT` mark it goes back to `sky` (sky 2, then sky 3). At
    each sky start it sets `boss.casts = castsFor(boss.sky, boss.seed, nowMs)`. Task 7 passes Task 5's `skyCasts`, so
    this task does not depend on Task 5. In `ground` it moves `spot` every `EF_HOP_MS`.
  - `engineBossHurts(boss) → boolean`: true only in `crash` and `ground`.
  - `engineBossTake(boss, damage) → number`: applies damage only when `engineBossHurts`, returns what was taken; at 0,
    `ph = 'fallen'`.

- [ ] **Step 1: Write the failing tests:**
  - `'no damage in the sky'`: `engineBossTake` returns 0 during `sky`.
  - `'rises at two thirds and one third, once each'`: driving health down through both marks gives sky 2 then sky 3;
    healing past a mark does not rise again.
  - `'solo health is the solo share'`: `engineBossHp(30, 1) === bossSoloHealth(30, true)`.
  - `'more fighters, more health'`: `engineBossHp(30, 4) > engineBossHp(30, 1)`.
- [ ] **Step 2: Run** `node --test tools/engineBoss.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement `engineBossLaw.js`.** Pure and seeded; the relay steps it.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine-fall): boss law`.

### Task 5: Shard pattern library

**Files:**
- Create: `src/net/engineFall/enginePatterns.js`
- Test: `tools/engineBoss.test.mjs`

**Interfaces:**
- Produces:
  - `EF_SHARD_Y = 1.3` (m above ground), `EF_SHARD_R = 0.35` (m hit radius), `EF_SHARD_V_MAX = 6` (m/s),
    `EF_WARN_MS = 900`, `EF_SHARD_HIT = 0.08` (share of max health), `EF_RUN_V = 7.6`.
  - `ENGINE_PATTERNS`: keys `ring` (expanding ring with a gap), `spiral`, `lanes` (sweeping lanes with ground marks),
    `aimed` (bursts at a fighter's position at cast time), `slam` (ground area).
  - `skyCasts(sky: 1|2|3, seed, startMs) → Cast[]`, where Cast is `{ key, at, seed, node, aim?: {x,z} }`; denser per sky.
  - `shardsAt(cast, tMs) → Array<{ x, z }>`: shard positions relative to the circle centre, in metres.
  - `shardHits(cast, tMs, pos: {x,z}) → boolean`.
  - `warningOf(cast, tMs) → Array<{ x, z, r }> | null`: the ground marks shown during `EF_WARN_MS` before it fires.

- [ ] **Step 1: Write the failing tests:**
  - `'patterns are deterministic'`: the same cast gives the same shards at the same time.
  - `'no shard faster than the cap'`: sampling every pattern, no shard moves more than `EF_SHARD_V_MAX` m in a second.
  - `'every cast leaves a way out'`: for each pattern key, sky 1..3 and 20 seeds, a reachable-set search on a 0.5 m
    grid inside `EF_CIRCLE_R`, expanding by `EF_RUN_V * dt` each 100 ms step from every start cell, never becomes empty.
  - `'warnings come first'`: every `lanes` and `slam` cast has a warning at least `EF_WARN_MS` before its first hit.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement `enginePatterns.js`.** Pure math. Tune densities until the way-out test passes for sky 3.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine-fall): shard pattern library`.

### Task 6: Receipt, account claim and cinder balance

**Files:**
- Create: `src/net/engineFall/engineReceipt.js`, `src/net/engineFall/engineClaims.js` (client claim queue, modelled on
  `src/net/starfall/starClaims.js`), `server-account/src/engineFall.js`,
  `server-account/migrations/0231_engine_fall.sql`
- Modify: `server-account/src/routes/playRoutes.js` (handlers next to `/v1/star/claim`), `server-account/src/service.js`
  (`ROUTES`), `src/net/accountClient.js` (`claimEngine`, `engineCinders`)
- Test: `tools/engineFall.test.mjs`, plus the local service check below

**Interfaces:**
- Produces:
  - `ENGINE_RECEIPT_V`: a new prefix. Check it with `grep -rn "RECEIPT_V = '" src/net`; the prefixes in use include
    `r1 l1 h1 e1 y1 j1 w1 k1 s1 t1 v1`.
  - `mintEngineReceipt(claims, key)`, `readEngineReceipt(text)`, `verifyEngineReceipt(text, publicKey)`, built like
    `starReceipt.js`. Claims are `{ n, px, py, s: account, w: waves, b: 0|1, exp }`, with a 7-day TTL and a 512-character
    cap.
  - Migration: `engine_falls(n, account, cid, waves, boss, heart, at, PRIMARY KEY (n, account))` and
    `engine_cinders(account PRIMARY KEY, cinders, hearts)`.
  - `claimEngine(ctx, receipt, cid)`: inserts the `engine_falls` row, then credits `engine_cinders` in one D1 batch.
    The Heart Cinder is rolled on the server for `b = 1`, never from the receipt. Guests get no rows.
  - Routes: `POST /v1/engine/claim` → `{ ok, cinders, hearts, heart: boolean }` or `{ ok: false, why }` with the
    `no-gate-key | receipt | not-yours | claimed` reasons; `GET /v1/engine/cinders` → `{ cinders, hearts }`.

- [ ] **Step 1: Write the failing receipt tests:** a round trip verifies; a changed body fails; a Starfall `j1`
  receipt fails; an over-cap receipt is refused.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement the receipt, the migration, `claimEngine`, both routes and the client methods.**
- [ ] **Step 4: Run the tests, then `node tools/routesCheck.mjs`.** Expected: PASS, and no missing routes.
- [ ] **Step 5: Check against the real service** (Review Focus 5). Run `BUNNYFALL_DATA=<scratch>/bf node
  selfhost/start.mjs` with a test `GATE_SIGNING_KEY`. Make a registered test account, mint a receipt with a small node
  script, and claim it twice. Expected: first `{ ok: true, cinders: 22 }`, then `{ ok: false, why: 'claimed' }`, and
  `GET /v1/engine/cinders` still says 22.
- [ ] **Step 6: Commit** `feat(engine-fall): receipts, claims and cinder balance`.

### Task 7: Relay part

**Files:**
- Create: `server/src/world/engineFall.js` (`EnginePart`), `server/src/message/frames/ef.js`
- Modify: `server/src/index.js` (`installParts(Room, EnginePart)`), `server/src/message/frames/index.js`
  (`['ef', efFrame]`), `src/net/wire.js` (`validEngineIn`, `validEngineOut`, `RELAY_VERSION` to `world282`,
  `ENGINE_RELAY_MIN = 282`, `relaySupportsEngine`)
- Test: `tools/engineRelay.test.mjs`

**Interfaces:**
- Consumes: every law above.
- Produces, as frames:
  - In the social room: client `{ t:'ef', k:'call', n, px, py }`, taken during the first `EF_CALL_MS` of the omen, one
    per account. Relay `{ t:'ef', k:'site', n, px, py }` goes to everyone when the minute ends, and again to anyone who
    asks with `{ k:'site?', n }`.
  - In the cell room: client words `in | out | here | kill | clear | hit` carrying `n, px, py`. `in` and `hit` are taken
    only from a pose within `EF_CIRCLE_R + 2` m of `engineSpot`. `hit` is taken only from enrolled fighters during
    `engineBossHurts`, through a per-fighter bucket built like the serpent's (`bossBudgetTake`-shaped).
  - Relay state `{ t:'ef', k:'st', … }` fanned out to the cell, and boss casts `{ k:'cast', casts }` at each sky start.
  - At `held`, a receipt to each earning account (`{ k:'rc', r }`), minted once per `(n, account)`.
- The boss brain steps every 250 ms on the room alarm. It checkpoints the ledger and boss to storage every 2 s under
  `efl:<n>@<px>,<py>`. A finished ledger is kept until `closeAt` plus 10 minutes, so receipts are never minted twice.

- [ ] **Step 1: Write the failing tests** against `EnginePart` installed on a minimal fake room (in-memory storage,
  captured `ws.send`; the same pattern any existing relay test in `tools/` uses, else a 40-line fake in the test file):
  - `'the site is the tally of the first minute of calls'`.
  - `'a hit from outside the circle or from a non-enrolled player does nothing'`.
  - `'one receipt per account per fall'`.
  - `'a restart resumes from the checkpoint without a second receipt'` (Review Focus 4): drop the part's memory, reload
    from storage, step to `held`, and count receipts.
- [ ] **Step 2: Run** `node --test tools/engineRelay.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement `EnginePart`, the frame and the wire validators.**
- [ ] **Step 4: Run the tests, then the dry run.** Run `node server/node_modules/wrangler/bin/wrangler.js deploy
  --dry-run --outdir <scratch>/relay -c selfhost/relay.toml`. Expected: PASS and a clean build.
- [ ] **Step 5: Commit** `feat(engine-fall): relay part`.

### Task 8: Client host: omen, site, crater, circle and waves

**Files:**
- Create: `src/systems/engineFall/engineFallHost.js` (`createEngineFallHost(host)`),
  `src/systems/engineFall/engineFallClient.js` (frames in and out), `src/ui/engineFall/engineTracker.js` (the HUD
  line: phase, wave, fighters inside, cinders)
- Modify: `src/scenes/world.js` (one line beside `createStarfallHost`, line ~182), `src/worldEvents/eventTimers.js`
  (an Engine Fall row), `src/net/onlineFrames/index.js` (route `ef`)

**Interfaces:**
- Consumes: Tasks 1 to 3 and 7. From Starfall it reuses the crater mesh and rock clearing (`starModel.js`,
  `starArt.js`, `starfallPass.js`, `gateClearance.js`) and the meteor streak (`meteorFall.js`) for the omen.
- Produces: `createEngineFallHost(host) → { tick(dt, now), dispose() }`. The host object holds what
  `createStarfallHost` is given (scene, foes, online, gate scan, player).

- [ ] **Step 1: The omen and the site.** At the omen the host sends a `call` for `engineCandidateNear(scan, myPx,
  myPy, n, avoid)`, then shows the streak and an event-board row once `site` arrives.
- [ ] **Step 2: The crater and the star circle.** Draw a red ring of radius `EF_CIRCLE_R` on the ground, bright while
  enrolment is open and dim while closed.
- [ ] **Step 3: Enrolment.** Stepping inside sends `in` with the character's level. Leaving, dying or logging out sends
  `out`. While enrolled, the host sends `here` every 5 s.
- [ ] **Step 4: The waves.** The owner spawns `wz` foes at level `lv`, using the spawn grant path Starfall's owner uses
  (`claim`, `stand` and `tend` in `starfallHost.js`). Foes are leashed to the circle and tinted star-touched. Kills and
  clears are sent as words.
- [ ] **Step 5: Verify in the browser.** Start both servers and the game (`npm run dev`, `node selfhost/start.mjs`)
  with `CONTENT.engineFall` set to `true` locally. Add a dev-build-only time offset (for example `?efShift=<ms>`, read
  by the host and passed to `engineFallN`, ignored in production builds) to bring a fall forward. Check the omen streak, the circle, enrolment refused mid-wave,
  four waves at the median level and the tracker line, with a screenshot.
- [ ] **Step 6: Run `node tools/worldBudgetCheck.mjs`, then commit** `feat(engine-fall): client host, circle and waves`.

### Task 9: The Orrery Heart on screen: sprite, shards, hits and music

**Files:**
- Create: `src/systems/engineFall/engineBoss.js` (draw and animate the boss from the relay state),
  `src/systems/engineFall/engineShards.js` (draw shards and warnings from `casts`, judge your own hits),
  `src/audio/engineAudio.js` (modelled on `src/audio/sifritAudio.js`: theme start and stop, the game's music muted
  under it), `public/art/bunnyfall-engine/` (layers), `public/sfx/engine-fall/theme.mp3`
- Modify: `src/ui/credits.js`, `public/sfx/SOURCES.md`, `src/systems/engineFall/engineFallHost.js` (wire both)

**Interfaces:**
- Consumes: `enginePatterns.js` (`shardsAt`, `shardHits`, `warningOf`), the boss state frames from Task 7, and
  `drawGateBossBar` for the health bar.
- Produces: `engineShardsTick(casts, now, me) → { hit: boolean }`. On a hit the host takes `EF_SHARD_HIT` of maximum
  health from the player.

- [ ] **Step 1: The sprite.** Draw the boss from `docs/archive/superpowers/specs/2026-12-01-engine-fall-boss-art.webp` (and the
  approved mockup) as separate layers: core, cage (closed and open), ring A, ring B and node (dim and lit). Draw it as a
  billboard of the layers, with the rings rotated in code. In `crash` the rings lie flat around it and the cage opens.
  In `ground` the rings fold to a point and open at the new spot.
- [ ] **Step 2: Effects through pixelfx.** Use the `pixelfx` skill for the shards, the slam shockwave, the ground
  warnings, the teleport fold and the cinders cooling. Export sprite sheets into `public/art/bunnyfall-engine/fx/`.
- [ ] **Step 3: The shards and the slam.** Draw every live cast's shards at `EF_SHARD_Y` and its warnings on the ground
  for everyone. Judge hits for the local player only, and only while enrolled, so watchers outside are never hurt. At
  the end of `arrive`, the slam pushes each enrolled local player straight out from the centre to `EF_CIRCLE_R - 1` m.
  It is a push, not damage, and nobody leaves the circle.
- [ ] **Step 4: The music.** Copy `C:\Users\emanu\Downloads\Mouse girl\bielbeats-phunky-boss-fight-458803.mp3` to
  `public/sfx/engine-fall/theme.mp3`. Loop it from the arrival slam until `fallen` or `lost`, and only within 120 m.
  Credit "bielbeats (Pixabay)" in `credits.js` and `SOURCES.md`.
- [ ] **Step 5: Verify in the browser** as in Task 8. Run all three sky phases and check that a shard you stand in
  hurts and one you dodged doesn't. Check that the cage opens on the crash, the teleports are visible, the music starts
  on the slam and stops on the kill, and the health bar works. Take a screenshot of each phase.
- [ ] **Step 6: Commit** `feat(engine-fall): the Orrery Heart, shards and music`.

### Task 10: Rewards on the client

**Files:**
- Create: `src/systems/engineFall/engineRewards.js`
- Modify: `src/systems/engineFall/engineFallHost.js`, `src/ui/engineFall/engineTracker.js`

**Interfaces:**
- Consumes: `engineClaims.js` and `accountClient.claimEngine` / `engineCinders` (Task 6), and the `rc` frames
  (Task 7).
- Produces: `engineRewardsOnReceipt(r)`: queues the claim, says "+N Star Cinders" (and "a Heart Cinder!" when
  `heart`) in chat, and refreshes the balance on the tracker.

- [ ] **Step 1: Implement it.** Retry only the mendable reasons, the way `starClaims.js` does.
- [ ] **Step 2: Verify in the browser.** Win a fall locally and check the chat line and the balance. Reload and check
  the balance again.
- [ ] **Step 3: Commit** `feat(engine-fall): cinder rewards`.

### Task 11: Words, cards and changelog

**Files:**
- Modify: `CHANGELOG.md`, `docs/GUIDE.md` (a row in "Where Bunnyfall's own things live"),
  `locales/en/Port_Strings.csv` (through the extractor)
- Create: `tools/codex/cards/engine-fall-overview.md` and `tools/codex/cards/engine-fall-relay-and-receipts.md`
  (each `<= 250` words)

- [ ] **Step 1: Run `node tools/l10nExtract.mjs`.**
- [ ] **Step 2: Write the two cards** with `npm run codex -- card <slug> --write <draft.md>`, then run
  `npm run codex -- diff main HEAD` and update every impacted card it lists.
- [ ] **Step 3: Add a `CHANGELOG.md` line in plain words**, under today's date.
- [ ] **Step 4: Run `npm run check`.** Expected: lint, budget, routes, codex, types and build all pass.
- [ ] **Step 5: Commit** `docs(engine-fall): cards, guide and changelog`.

### Task 12: Hand-off

- [ ] **Step 1: Run every Engine Fall test.** Run `node --test tools/engineFall.test.mjs tools/engineBoss.test.mjs
  tools/engineRelay.test.mjs`. Expected: PASS.
- [ ] **Step 2: Push the branch and open a pull request.** Do not merge to main. Leave `CONTENT.engineFall` `false`,
  and ask the owner to play a fall and decide when to switch it on.
