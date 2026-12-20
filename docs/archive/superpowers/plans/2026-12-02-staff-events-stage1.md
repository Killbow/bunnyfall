# Staff Events Stage 1 ("make events work") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Staff events whose boss stands at the fight and can be found, never stalls silently, speaks in the DM banner, and can be any enemy in the game.

**Architecture:** Pure rules stay in `src/net/staffEvent/staffEventLaw.js` (imports nothing) and a new roster module. Client spawning logic moves out of the 1145-line `raidingParties.js` into a small `staffBossPlace.js`. New wire fields are optional, so older clients and saved books keep working; old relays drop unknown word fields in `validStaffEventIn`.

**Tech Stack:** Browser ES modules, Cloudflare-worker-style relay run locally (`selfhost/`), `node:test` files in `tools/*.test.mjs`, eslint + tsc via `npm run check`.

**Spec:** `docs/archive/superpowers/specs/2026-12-02-staff-events-overhaul-design.md` (Stage 1, sections 1a–1g).

## Global Constraints

- `src/net/staffEvent/staffEventLaw.js` imports nothing.
- Every new event/word/tell field is optional; an event without it behaves exactly as today.
- Keep host files small: new logic in new modules; `node tools/worldBudgetCheck.mjs` passes.
- Any new account-service route goes in `ROUTES` (`server-account/src/service.js`); `node tools/routesCheck.mjs` passes. (Stage 1 adds none.)
- A player-visible change gets a plain-words line in `CHANGELOG.md` (newest day first).
- Update the `staff-events-*` codex cards (each `<= 250` words); `npm run codex:check` passes.
- `npm run check` passes before the branch is offered. Never merge to `main` (the live box pulls it).
- Tests run as `node --test tools/<name>.test.mjs`.
- The staff panel session (branch `claude/staff-panel-pass-894175`) moves the event form unchanged into `src/tools/staff/events.js` (`MONSTERS`, `monsterName`, `eventRow`, `eventOp`, `eventsPage`, `startEventDialog`). If that branch has landed when a task touches the event form, edit that file instead of `src/tools/staffPanel.js`; otherwise edit `staffPanel.js` and that session carries the changes over when it rebases.

## Review Focus

1. **One call, one boss.** A failed spawn, a swap to the fallback kind, a runner hand-off or an exhausted call must never leave two bosses standing for one `fc`. Pinned in Task 3 (`one boss per call across failures and swap`).
2. **Old events and old books.** A book saved before this work (no `dc`, no `bo`) and an older client's word (no `ex`, `bo`, `sw`) must still validate and fold. Pinned in Task 4 (`old word folds as before`) and Task 6 (`event without dc validates`).
3. **Exhausted call cannot be farmed.** `ex` must call the boss at most once per event, never when a boss is already due/up, and never re-trigger the meter instantly after that boss falls. Pinned in Task 4.
4. **No group to stand beside.** With no player feet known (runner alone, peers' feet missing), the boss must still stand: at the pillar foot as before. Pinned in Task 3 (`no group falls back to pillar`).
5. **Water creature as raider.** A water-only kind may still be picked as a raider but never as the boss, in the panel and in `staffEventFault`. Pinned in Task 1.

---

### Task 0: Branch

- [ ] **Step 1:** Use superpowers:using-git-worktrees to make a worktree on a new branch `staff-events-overhaul` cut from `main`.
- [ ] **Step 2:** Copy `docs/archive/superpowers/specs/2026-12-02-staff-events-overhaul-design.md` and this plan from the original checkout into the worktree; commit `Staff events overhaul: design and stage 1 plan`.

### Task 1: Enemy roster and the boss bar

**Files:**
- Create: `src/net/staffEvent/staffEnemyRoster.js`
- Modify: `src/net/staffEvent/staffEventLaw.js` (add `STAFF_EVENT_BOSS_BARRED`, check `b` in `staffEventFault`)
- Test: `tools/staffEnemyRoster.test.mjs`

**Interfaces:**
- Produces: `STAFF_ENEMY_ROSTER: ReadonlyArray<{ id: number, name: string, family: 'Beasts'|'Undead'|'Daedra'|'Monsters'|'Humans'|'Expansion'|'Special', land: boolean, boss: boolean }>`, `staffEnemyName(id: number): string` (falls back to `#id`), `STAFF_ENEMY_FAMILIES: readonly string[]` (display order above).
- Produces (law): `STAFF_EVENT_BOSS_BARRED = Object.freeze([11, 41, 42])` (Slaughterfish, Dreugh, Lamia).

Sources: `MOBILE_TYPES` (skip `None`, ids 39 and 146, names matching `/invalid/i`), Enemy Expansion ids from the keys of `DEX_ENEMY_NAME_TEXT` (`src/mods/enemyExpansion/dexNames.js`) with their English fallback names, Sifrit (`SIFRIT_ID`, `SIFRIT_NAME` from `src/systems/sifrit/sifritLaw.js`), `WERERAT` (3143), `MAGEBREAKER_SENTINEL` (3144), `CROMWARK_ROSTER` (3136–3142). Classes (128–145) are `Humans`; custom kinds are `Special`; family of a classic kind is the builder's mapping. `land: false` exactly for the barred ids; `boss = land`.

- [ ] **Step 1: Write the failing tests** in `tools/staffEnemyRoster.test.mjs`:
  - `roster holds every enemy`: every `DEX_ENEMY_IDS` id, 3072, 3143, 3144, 3136..3142 present; 39 and 146 absent; ids unique.
  - `water kinds are not bosses`: for 11, 41, 42 → `land === false && boss === false`; and `roster.filter(e => !e.land).map(e => e.id)` deep-equals `STAFF_EVENT_BOSS_BARRED`.
  - `law refuses a water boss`: `staffEventFault({ ...goodEvent, b: 41 }) === 'boss'`; `staffEventFault({ ...goodEvent, mt: [41] }) === null`.
- [ ] **Step 2:** Run `node --test tools/staffEnemyRoster.test.mjs` → FAIL (module missing).
- [ ] **Step 3:** Implement the roster and the law change (`!staffEventKindOk(e.b) || STAFF_EVENT_BOSS_BARRED.includes(e.b)` → `'boss'`).
- [ ] **Step 4:** Run the test → PASS.
- [ ] **Step 5:** Commit `Staff events: one enemy roster with every kind; water creatures cannot be the boss`.

### Task 2: Panel monster and boss pickers use the roster

**Files:**
- Modify: `src/tools/staffPanel.js:579-581` (drop `MONSTERS`; use `STAFF_ENEMY_ROSTER`), the start dialog's monster search and boss `sel` (`~636-646`).

**Interfaces:** Consumes Task 1's roster and `staffEnemyName`.

- [ ] **Step 1:** Monster search lists matches grouped under family headings; each family heading has "Add all" (adds up to the 12-kind cap, then stops and toasts). Water kinds show a small "water" chip.
- [ ] **Step 2:** Boss picker is an `<optgroup>` per family, built only from `boss === true` entries.
- [ ] **Step 3:** `eventRow` names come from `staffEnemyName`.
- [ ] **Step 4: Verify in the browser preview:** open the panel's Events page → Start an event; search "wolf" shows Wolf and Snow Wolf under Expansion; "Add all" on Undead adds its kinds; the boss list has no Dreugh/Lamia/Slaughterfish and does list Goblin and Sifrit. Screenshot.
- [ ] **Step 5:** Commit `Staff panel: every enemy in the event pickers, grouped by family`.

### Task 3: The boss stands at the fight, with a fallback

**Files:**
- Create: `src/worldEvents/staffBossPlace.js`
- Modify: `src/worldEvents/raidingParties.js` (`spawn()` staff branch ~371, the boss branch in `raidFrame` ~470-477)
- Test: `tools/staffEventBoss.test.mjs`

**Interfaces:**
- Produces: `STAFF_BOSS_PLACE_TRIES = 6`; `staffBossSpawnAt({ group: number[]|null, foot: number[]|null, self: number[]|null, tries: number }): { near: number[], min: number, max: number, los: false } | null` — tries 0–1: `group ?? foot`, 8–45 m; 2: same centre, 45–90 m; 3: 90–150 m; 4–5: `self ?? group ?? foot`, 4–20 m; null if no centre at all. `staffBossKind(staff: StaffEvent, tries: number): number` — `staff.b` below `STAFF_BOSS_PLACE_TRIES`, else `staff.mt[0]`.
- Raid fields: `raid.bossTries` (reset when the boss stands or a new `fc` is called), `raid.bossSwapped: 0|1`.

The fix for the spec's root cause: in `spawn()`, for `kind === 'boss' || kind === 'mid'` the options come from `staffBossSpawnAt` and are not overridden by `eventFoot`; packs keep today's `near: foot` behaviour.

- [ ] **Step 1: Write the failing tests** (fake host driving `raidFrame` with a fake cell on `foldStaffWord`; the investigation's harness is the model: `maps: () => ({ regionCount: 0 })`, `picker: () => new Uint8Array(0)`, `townHere`, `playerPixel`, `standRaider`, `sendRaid` feeding `raidRelayWord({ k: 'sev', sev: staffLedgerState(led) }, worldRoom(px, py))`):
  - `boss stands beside the group, not the pillar`: `peerFeetInTown` returns two players at `[300, 0, 300]`, `eventFoot` returns `[0, 0, 0]`; after the meter fills, the `standRaider` call for kind `b` received `near` equal to `[300, 0, 300]`.
  - `no group falls back to pillar`: `peerFeetInTown` returns `[]` (and self feet unknown) → `near` equals the pillar foot.
  - `failing boss kind swaps after six tries`: `standRaider` returns null for kind `b`; the 7th boss attempt asks for `mt[0]`, that foe gets `entity.staffBoss`, and `raid.bossSwapped === 1`.
  - `one boss per call across failures and swap`: across the whole run, at most one living foe has `entity.staffBoss && !entity.staffBoss.mid`.
- [ ] **Step 2:** Run `node --test tools/staffEventBoss.test.mjs` → FAIL.
- [ ] **Step 3:** Implement `staffBossPlace.js` and wire it in; the 6-try count increments only on an empty spawn result.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `Staff events: the boss stands at the fight, widening its search and swapping kind if it cannot stand`.

### Task 4: The exhausted call and the boss report on the wire

**Files:**
- Modify: `src/net/staffEvent/staffEventLaw.js` (`validStaffEventIn`, `foldStaffWord`, `StaffEventLedger`, `staffEventTell`, `validStaffEventTell`)
- Modify: `src/worldEvents/raidingParties.js` (`sayToCell` adds the fields)
- Modify: `src/systems/quest/questsWorld.js` (host `eventOffset`)
- Test: `tools/staffEventLaw.test.mjs`

**Interfaces:**
- Word gains optional `ex: 0|1` (every monster stood and fell, no boss due), `bo: [east: int, north: int]` (boss feet minus pillar foot in metres, each clamped to ±4000; only while this client's boss stands), `sw: 0|1` (boss stood as the fallback kind).
- Ledger gains `xc?: 0|1`, `bo?: [number, number]`, `rn?: string` (name of the socket that sent `bo`, ≤32), `sw?: 0|1`.
- Tell gains optional `bo`, `rn`, `sw`; `validStaffEventTell` accepts and bounds them.
- Host: `eventOffset(raid, feet: number[]): [number, number] | null` — east/north metres from `shared.eventPillar.footOf(raid)`; the builder confirms the sign of north against the HUD compass.
- Client sends `ex: 1` when `!staffRaidRoom(raid, 0, Infinity)`, no living raider of the event, and the ledger has `bd === 0`.

Exhausted rule in `foldStaffWord`: if `w.ex === 1 && !led.bd && !led.xc && led.n > 0` → `led.xc = 1`, set `led.mc = Math.max(led.mc ?? led.bd, Math.floor(led.n / e.m))`, call `nextStaffBoss(led)`, `out.boss = true`.

- [ ] **Step 1: Write the failing tests:**
  - `exhausted word calls the boss once`: ledger with `n = 10`, `e.m = 40`; fold `{ ex: 1 }` → `bd === 1`, `out.boss`; fold `{ ex: 1 }` again after `bk` → no new call.
  - `exhausted word does nothing while a boss is due`: `bd = 1` → `xc` stays unset.
  - `boss falling after an exhausted call does not re-call at once`: after `bk`, a word with unchanged `n` → `bd` stays as is (no `nextStaffBoss`).
  - `boss report rides the tell`: fold `{ bo: [120, -40] }` from name `"Rae"` → `staffEventTell(led, now)` has `bo: [120, -40], rn: 'Rae'`; `validStaffEventTell` keeps them; `bo: [9999, 0]` is clamped or refused (builder's choice, test pins it).
  - `old word folds as before`: a word without `ex`/`bo`/`sw` folds identically to today (compare to a ledger folded by the pre-change rule on the same input).
- [ ] **Step 2:** Run `node --test tools/staffEventLaw.test.mjs` → FAIL.
- [ ] **Step 3:** Implement law, client word fields and host `eventOffset`.
- [ ] **Step 4:** Run Task 3's and Task 4's tests → PASS.
- [ ] **Step 5:** Commit `Staff events: a spent event calls its boss, and the cell learns where the boss stands`.

### Task 5: Panel row shows the boss

**Files:**
- Modify: `server-account/src/staffEvents.js:60` (`look` mapping) and `:101` (sync)
- Modify: `src/tools/staffPanel.js` `eventRow`

**Interfaces:** Consumes the tell's `bo`, `rn`, `sw` from the hub's `_sevLive` (`lookOf`). Produces row fields `bossAt: [number, number] | null`, `runner: string | null`, `swapped: boolean`.

- [ ] **Step 1:** Map them in the `look` response; keep `boss` words (`none/due/up/fallen`).
- [ ] **Step 2:** Row text: `boss up · 120 m east, 40 m south of the pillar · run by Rae` (and `· stood as {kind}` when swapped); `boss due · waiting for {runner or "a player"}` when due.
- [ ] **Step 3: Verify:** run the local stack (`selfhost/start.mjs` per `docs/GUIDE.md`), start an event as admin, read the row through `/v1/staff/events` and on the panel. Screenshot.
- [ ] **Step 4:** Commit `Staff panel: the event row says where the boss stands and who runs it`.

### Task 6: Event lines in the DM banner

**Files:**
- Modify: `src/net/staffEvent/staffEventLaw.js` (optional `dc`)
- Modify: `src/worldEvents/raidingParties.js` (`say` for staff raids)
- Modify: `src/systems/quest/questsWorld.js` (host `sayEvent`), `src/net/onlineSessionWorld.js` (`shared.dmSay`)
- Modify: `src/tools/staffPanel.js` (colour select beside the lines)
- Test: `tools/staffEventLaw.test.mjs` (add), `tools/staffEventBoss.test.mjs` (add)

**Interfaces:**
- Event gains optional `dc: string` matching `/^(#[0-9a-f]{6}|[a-z]{3,8})$/i`, else `staffEventFault` → `'colour'`. `validStaffEvent` keeps it (`''` when absent).
- `shared.dmSay(text: string, colour?: string): boolean` — pushes `{ text, at: Date.now(), dm: true }` to `shared.chatLog` and calls `dmBanner.show(text, dmColourOf(colour) ?? DM_DEFAULT)`.
- Raid host `sayEvent(line: string, colour: string): boolean`; staff raids' `say` calls it first and falls back to `eventNotice('raid', …)` when it returns false.
- Panel: colour `<select>` over `DM_COLOURS` keys, default `orange`.

- [ ] **Step 1: Write the failing tests:** `event without dc validates` (today's shape passes, `dc === ''`); `dc gold passes, dc "javascript:x" is refused as 'colour'`; in the boss harness, `staff lines go to sayEvent with the event colour` (attack, boss and end lines each reach `sayEvent` with `'gold'`).
- [ ] **Step 2:** Run both test files → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `Staff events: their lines speak in the Dungeon Master's banner`.

### Task 7: Boss beam and compass mark

**Files:**
- Modify: `src/worldEvents/eventPillarHost.js` (boss columns), `src/world/raidsWardenWorld.js:27` (pass `bosses`)
- Modify: `src/ui/enhancedHud.js` (`drawEventBossMark`, beside `drawSdMark` ~188 and ~743), `src/scenes/frame/hudFrame.js:~90` (`eventBoss:`)

**Interfaces:**
- `createEventPillar` gains dep `bosses: () => number[][]` (feet of living staff bosses, own and puppets, mids excluded); draws them with a second `SdOmenPassRenderer` coloured `EVENT_BOSS_BEAM_COLOR = Object.freeze([1.0, 0.82, 0.29])`, fading with the event.
- `eventPillar.bossMark(playerXZ): [number, number] | null` — nearest living boss feet `[x, z]` when within `EVENT_PILLAR_PX` pixels; HUD option `eventBoss`.
- Boss line: when this client sees the boss, `staffBossLine` appends the compass word and distance from the pillar (`src/ui/compassWords.js`); otherwise today's wording.

- [ ] **Step 1:** Implement the beam and mark.
- [ ] **Step 2: Verify in the browser** (`.claude/launch.json` preview, local relay): stage an open-ground event as admin, fill the meter (or "Bring the boss"), confirm the gold beam over the boss, the compass mark, and a second browser tab (another account) sees both. Screenshot both tabs.
- [ ] **Step 3:** Commit `Staff events: a gold beam and a compass mark lead players to the boss`.

### Task 8: Cards, changelog, checks

**Files:** `tools/codex/cards/staff-events-overview.md`, `staff-events-order-book-and-meter.md`, `staff-events-packs-and-mini-boss.md`; `CHANGELOG.md`.

- [ ] **Step 1:** Update the cards: roster and boss bar; boss placement and fallback (`STAFF_BOSS_PLACE_TRIES`); exhausted call (`ex`, `xc`); boss report (`bo`, `rn`, `sw`); `dc` and the banner. Keep each `<= 250` words.
- [ ] **Step 2:** `CHANGELOG.md` lines (today's date heading): the boss now appears where players are fighting, with a gold beam and compass mark; event messages show in the Dungeon Master's banner; every enemy can be used in events; an event whose monsters are all gone calls its boss.
- [ ] **Step 3:** Run `node --test tools/staffEnemyRoster.test.mjs tools/staffEventBoss.test.mjs tools/staffEventLaw.test.mjs` → all PASS.
- [ ] **Step 4:** Run `npm run codex -- diff main HEAD` and `npm run check` → PASS.
- [ ] **Step 5:** Commit `Staff events stage 1: cards and changelog`.
