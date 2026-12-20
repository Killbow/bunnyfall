# Paperdoll Looks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Custom paperdolls switch in game, per character, by hand or by situation rules, live for everyone nearby, and skinned riders sit on a drawn horse.

**Architecture:** The account service stores each character's default skin and situation rules (`skin_looks`). A pure resolver turns "situation + rules + hand pick" into a skin id; a client runtime ticks it, settles changes to one per 2 s, and feeds the id to `composeLook`, whose `sk` already reaches peers through the existing look frame. Peers keep their previous look while new art loads; skinned riding peers get a horse from the shipped 3D horse rig with the doll lifted to its seat.

**Tech Stack:** Plain ES modules with `// @ts-check`, `node:test` + `node:sqlite` tests in `tools/*.test.mjs`, Cloudflare-style account service on wrangler local runtime, WebGL billboard batches.

**Spec:** `docs/archive/superpowers/specs/2026-12-01-paperdoll-looks-design.md`

## Global Constraints

- Work on a new branch `feat/paperdoll-looks` cut from `main` (the current checkout is the unrelated `fix/sifrit-rift-open-floor`). Never merge to `main`.
- Situation order, first match wins: `beast` (no skin, game form), `swim`, `ride` (horse only, not cart or boat), `drawn`, `rest`, `inside`, `dungeon`, `town`, `night`; then the character default, then the account's `skin_worn`, then the usual paperdoll.
- Rule keys are exactly `swim, ride, drawn, rest, inside, dungeon, town, night`; each value is a skin id matching `SKIN_ID_RE`.
- The chosen skin changes at most once every **2000 ms**; quick toggles settle to the latest result.
- A hand pick holds until the first matching situation (set or not) changes.
- No account-service call per swap. `skin_worn` keeps its meaning (main menu, Discord patrons, last fallback).
- Character ids are checked with `CHAR_ID_RE` (`/^[A-Za-z0-9_-]{4,64}$/`, `server-account/src/service.js:163`).
- New account routes go in `SKIN_ROUTES` and `ROUTES` in `server-account/src/service.js`; `node tools/routesCheck.mjs` passes.
- Keep `src/scenes/world.js` and `src/net/onlineWorld.js` growth to wiring lines; `node tools/worldBudgetCheck.mjs` passes.
- Player-facing text goes through `t('skins.looks.*', '...')`.

## Review Focus

1. A rule points at a skin that was deleted, rejected or banned since: the rule is skipped and the next one applies (Task 2 test `skips ids that are no longer approved`).
2. The account service is unreachable on entering the world: last cached rules for that character apply, no error toast loop (Task 4 test `falls back to the cached copy`).
3. Loading a different character in the same session: that character's rules load, and any hand pick is dropped (Task 4 test `a new character starts fresh`).
4. A peer's new skin turns out gone (`skin-gone`): they drop to their ordinary look instead of keeping the old skin forever (Task 6 test `gone art falls back to the plain look`).
5. Drawing and sheathing five times within 2 s: one change goes out, and it ends on the latest state (Task 4 test `settles quick toggles`).

---

### Task 1: Skin looks on the account service

**Files:**
- Create: `server-account/migrations/0231_skin_looks.sql`
- Modify: `src/net/skinLaw.js` (add situation list and rules sanitiser)
- Modify: `server-account/src/skins.js` (handlers, `SKIN_ROUTES`, ban clears looks)
- Modify: `server-account/src/routes/worldRoutes.js:114-120` (dispatch)
- Modify: `server-account/src/service.js:325` (`ROUTES`)
- Test: `tools/skinLooks.test.mjs`

**Interfaces:**
- Produces (in `src/net/skinLaw.js`): `SKIN_SITUATIONS: readonly ['swim','ride','drawn','rest','inside','dungeon','town','night']` and its JSDoc type `/** @typedef {'swim'|'ride'|'drawn'|'rest'|'inside'|'dungeon'|'town'|'night'} SkinSituation */`. Underwater counts as `swim`; `skinRules(v: unknown): Record<string,string>` (keeps only known keys with `skinIdOk` values).
- Produces (routes): `POST /v1/skins/looks/get { character }` → `{ default: string|null, rules: Record<string,string> }`; `POST /v1/skins/looks/set { character, default, rules }` → `{ ok: true, default, rules }`. Errors: `skin-bad` (bad character id), `skin-not-approved` (an id is not an approved skin of this account), `skin-disabled`, `skin-need-account`.

- [ ] **Step 1: Write the failing tests** in `tools/skinLooks.test.mjs`, using the `DatabaseSync` fixture pattern of `tools/holdVotes.test.mjs` (create `players`, exec `0192_skins.sql`, `0193_skin_ban.sql`, `0231_skin_looks.sql`; seed approved `sk-aaaaaaaaaaaa`, approved `sk-bbbbbbbbbbbb`, pending `sk-cccccccccccc` for player `a`, approved `sk-dddddddddddd` for player `b`):
  - `skinRules drops unknown keys and bad ids`: `skinRules({ ride: 'sk-aaaaaaaaaaaa', fly: 'sk-aaaaaaaaaaaa', town: 'nope' })` deep-equals `{ ride: 'sk-aaaaaaaaaaaa' }`.
  - `set then get round-trips per character`: set `c1` default `sk-aaaaaaaaaaaa`, rules `{ ride: 'sk-bbbbbbbbbbbb' }`; get `c1` returns them; get `c2` returns `{ default: null, rules: {} }`.
  - `refuses skins that are not approved or not yours`: rules `{ night: 'sk-cccccccccccc' }` → `skin-not-approved`; default `sk-dddddddddddd` → `skin-not-approved`.
  - `refuses a bad character id`: `character: 'x'` → `skin-bad`.
  - `a skin ban clears looks`: after `staffSkins(... '/v1/staff/skins/ban' ...)` for `a`, get returns `{ default: null, rules: {} }` and set returns `skin-disabled`.
  - `guests are refused`: a player with no handle (as `accountKind` reads it) → `skin-need-account`.
- [ ] **Step 2: Run** `node --test tools/skinLooks.test.mjs`. Expected: FAIL (missing exports / table).
- [ ] **Step 3: Write `0231_skin_looks.sql`**: `skin_looks (player TEXT NOT NULL, char_id TEXT NOT NULL, default_skin TEXT, rules TEXT NOT NULL DEFAULT '{}', updated_at INTEGER NOT NULL, PRIMARY KEY (player, char_id))`, with the dated `-- BUNNYFALL` header comment the other migrations use.
- [ ] **Step 4: Implement** `SKIN_SITUATIONS`, `skinRules` in `skinLaw.js`; `skinLooksGet(ctx, player, body)` and `skinLooksSet(ctx, player, body)` in `skins.js` (one `SELECT id FROM skins WHERE player = ? AND status = 'approved'` to check every id); add both paths to `SKIN_ROUTES` and `ROUTES`; dispatch on `path.endsWith('/looks/get')` / `'/looks/set'` in `worldRoutes.js`, mapping `skin-not-approved` and `skin-bad` to 400; add `DELETE FROM skin_looks WHERE player = ?` to the ban batch in `staffSkins`.
- [ ] **Step 5: Run** `node --test tools/skinLooks.test.mjs` and `node tools/routesCheck.mjs`. Expected: PASS, routes check clean.
- [ ] **Step 6: Commit** `feat(skins): store a look per character on the account service`.

### Task 2: The resolver

**Files:**
- Create: `src/characters/skinResolve.js`
- Modify: `src/net/accountClient.js:1006` (two calls)
- Test: `tools/skinResolve.test.mjs`

**Interfaces:**
- Consumes: `SKIN_SITUATIONS` (Task 1).
- Produces:
  - `skinLooksGet(io, character)` and `skinLooksSet(io, { character, default, rules })` in `accountClient.js`, shaped like `skinsWear`.
  - `/** @typedef {{ beast: boolean, swim: boolean, ride: boolean, drawn: boolean, rest: boolean, inside: boolean, dungeon: boolean, town: boolean, night: boolean }} Situation */`
  - `matchedSituation(s: Situation): 'beast'|SkinSituation|null`: first true key in the global order.
  - `resolveSkin({ situation, rules, defaultSkin, accountWorn, approved, hand }): { id: string|null, why: 'beast'|SkinSituation|'hand'|'default'|'account'|'usual' }`. `approved` is a `Set<string>`; `hand` is `undefined` (no hand pick) or `string|null` (picked; `null` = usual paperdoll).

- [ ] **Step 1: Write the failing tests**:
  - `beast always wins`: beast + ride rule set → `{ id: null, why: 'beast' }`, even with a hand pick.
  - `first matching set rule wins`: ride + town + night, rules `{ night: N, ride: R }` → `{ id: R, why: 'ride' }`; ride false → `{ id: N, why: 'night' }`.
  - `the spec example`: riding into town at night with rules `{ ride, night, inside }` → ride; dismounted in town at night → night; inside → inside.
  - `falls through default, account, usual`: no rule matches → default; default `null` → accountWorn with `why: 'account'`; both null → `{ id: null, why: 'usual' }`.
  - `skips ids that are no longer approved`: rules `{ ride: X }` with `X` not in `approved` → falls through; a non-approved default or accountWorn is skipped too.
  - `a hand pick overrides rules`: `hand: H` → `{ id: H, why: 'hand' }`; `hand: null` → `{ id: null, why: 'hand' }`.
  - `matchedSituation reports the first true key, set or not`: town + night → `'town'`.
- [ ] **Step 2: Run** `node --test tools/skinResolve.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** `skinResolve.js` (pure, no imports beyond `skinLaw.js`) and the two `accountClient.js` calls.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skins): resolve the skin a situation calls for`.

### Task 3: The look's skin id is the live one

**Files:**
- Modify: `src/characters/customSkins.js`
- Modify: `src/net/remotePlayers.js:199` (`composeLook` default `skin`)
- Test: `tools/customSkinsLook.test.mjs`

**Interfaces:**
- Produces (in `customSkins.js`): `setLookSkin(id: string|null|undefined): void` (`undefined` = no override, use the account's worn skin); `lookSkinId(): string|null` (override when set, else `wornSkinId()`); `skinArtState(id): 'ready'|'loading'|'gone'` (`gone` while `failedUntil` is in the future after a `skin-gone` answer); `approvedSkins(): Array<{ id, name }>` from the last `skinsMine` result; `_seedSkinForTests(art)`.
- Changes: `ownSkinArt()` reads `lookSkinId()`; `composeLook` defaults `skin = lookSkinId()`; `setLookSkin` fires `onSkinsChange` listeners only when the id changes.

- [ ] **Step 1: Write the failing tests**: override beats worn and `undefined` restores worn; listeners fire once per real change; `skinArtState` is `ready` after `_seedSkinForTests`, `loading` for an unknown id right after `skinArtOf` asks; `composeLook({...}).sk` follows `setLookSkin`.
- [ ] **Step 2: Run** `node --test tools/customSkinsLook.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the exports; `connectSkins` stores the approved list from `skinsMine`.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skins): the look carries the live skin id`.

### Task 4: The looks runtime

**Files:**
- Create: `src/characters/skinLooks.js`
- Test: `tools/skinLooksRuntime.test.mjs`

**Interfaces:**
- Consumes: `resolveSkin`, `matchedSituation` (Task 2); `setLookSkin`, `approvedSkins`, `skinArtOf` (Task 3); `skinLooksGet`, `skinLooksSet` (Task 2).
- Produces: `SKIN_SETTLE_MS = 2000`; `createSkinLooks({ io, character, situation, now, storage })` where `character(): string|null`, `situation(): Situation`, `now(): number`, `storage` is `appStorage()`; returns `{ tick(): void, pickByHand(id: string|null): void, followRules(): void, save(def: string|null, rules: Record<string,string>): Promise<any>, state(): { id: string|null, why: string, defaultSkin: string|null, rules: Record<string,string> } }`.
- Behaviour: on the first tick for a character id (and whenever it changes) it loads `skinLooksGet`, falling back to `storage` key `bunnyfall.skinLooks.<charId>` and caching each successful load and save there; a new character drops the hand pick. Each tick resolves; a hand pick is dropped when `matchedSituation` differs from the one at pick time; the resolved id is passed to `setLookSkin` only if `SKIN_SETTLE_MS` has passed since the last change (otherwise held as pending and applied on the first tick after). After load and save it calls `skinArtOf` for every id used, to prefetch.

- [ ] **Step 1: Write the failing tests** with a fake clock, fake io and an in-memory storage:
  - `settles quick toggles`: toggle `drawn` five times over 1500 ms → `setLookSkin` saw one change; at 2000 ms after it, the state matches the latest toggle.
  - `a hand pick holds until the situation changes`: pick `H` while `town`; ticks keep `H`; set `inside` → rules apply again.
  - `falls back to the cached copy`: io rejects → rules come from storage.
  - `a new character starts fresh`: hand pick on `c1`; `character()` returns `c2` → `c2` rules load and the pick is gone.
  - `prefetches rule skins`: after load, `skinArtOf` was asked for each rule id.
- [ ] **Step 2: Run** `node --test tools/skinLooksRuntime.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** `skinLooks.js`.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skins): looks follow situations and hand picks`.

### Task 5: Wire the runtime into the world

**Files:**
- Create: `src/characters/skinSituation.js`
- Modify: `src/scenes/world.js` (a few wiring lines inside `bootWorld`, next to `connectSkins` at about line 7051)
- Modify: `src/net/onlineWorld.js:319` (`ONLINE_LOOK_CHECK_MS`)

**Interfaces:**
- Produces: `readSkinSituation(deps): Situation` in `skinSituation.js`, with `deps` supplying: `beast: liveLycanthropy(playerEntity)?.isTransformed`, `swim: player.isPlayerSwimming`, `ride: player.riding && player.transportMode !== TRANSPORT_MODES.Cart` (boats do not set `riding`; confirm, and exclude if they do), `drawn: !weaponRig.playerWeapon.sheathed`, `rest: playerEntity.isResting`, `inside: _mode() === 'interior'`, `dungeon: _mode() === 'dungeon'`, `town: _isPlayerInTownStrict()`, `night: isNight(minuteNow())`.
- Wiring: build `createSkinLooks({ io: insigniaIo, character: () => characterIdOf(playerEntity), situation: () => readSkinSituation(...), now: () => performance.now(), storage: appStorage() })` and call `tick()` from the frame loop a few times a second (every 250 ms is enough). Expose it as `shared.skinLooks` for Tasks 8–10. Leaving the world calls `setLookSkin(undefined)`.
- Change `ONLINE_LOOK_CHECK_MS` from `1000` to `250`. `setLook` keeps only the latest look and `_flushLook` retries, so the wire's `LOOK_HZ_MAX` still holds.

- [ ] **Step 1: Write a failing test** `tools/skinSituation.test.mjs`: `readSkinSituation` with a cart transport gives `ride: false`, with a horse `ride: true`, with sheathed weapon `drawn: false`.
- [ ] **Step 2: Implement** `skinSituation.js` and the wiring. Run the test: PASS.
- [ ] **Step 3: Run** `node tools/worldBudgetCheck.mjs` and `npm run types`. Expected: both clean.
- [ ] **Step 4: Browser check** (`preview_start`, signed-in test account with two approved skins): set a `drawn` rule, ready the weapon, and the inventory paperdoll changes within about 2 s.
- [ ] **Step 5: Commit** `feat(skins): looks run in the world`.

### Task 6: Peers keep their look while new art loads, and puff on a swap

**Files:**
- Modify: `src/net/remotePlayers.js:231-243` (`peerLook`)
- Create: `src/render/skinSwapPuff.js`
- Modify: `src/net/onlineWorld.js` (one line: call the puff for peers whose skin changed; one for yourself)
- Test: `tools/peerSkinLook.test.mjs`

**Interfaces:**
- Consumes: `skinArtState`, `_seedSkinForTests` (Task 3).
- Produces: `peerLook(peer)` keeps the previous output while the new `sk`'s state is `loading` and the previous output had an `sk`; `gone` falls to the plain look. Sets `peer._skinSwapAt = Date.now()` when the drawn `sk` changes. `createSkinSwapPuff({ renderer })` → `{ at(feet: number[], height: number): void, frame(dt: number): void }`: a 0.6 s billboard burst at mid-body, using Daggerfall's magic spell burst `TEXTURE.379` frames (if that set is not available through the loader, the closest smoke texture, noted in the commit).

- [ ] **Step 1: Write the failing tests**: `keeps the old skin while the new one loads` (peer wore seeded `A`, look switches to unseeded `B` → output still has `sk: A`); `shows the new skin once loaded` (seed `B` → `sk: B`); `gone art falls back to the plain look` (mark `B` gone → no `sk`); `hidden skins stay hidden` (`skinShownFor` false → no `sk` throughout).
- [ ] **Step 2: Run** `node --test tools/peerSkinLook.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** `peerLook` changes, `skinSwapPuff.js`, and the calls.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Browser check with two signed-in clients** (two browser tabs, two test accounts): A swaps by rule, and B sees the new skin with a puff, with no frame of the plain body.
- [ ] **Step 6: Commit** `feat(skins): peers swap skins cleanly`.

### Task 7: Skinned riders on a horse

**Files:**
- Create: `src/net/skinRiders.js`
- Modify: `src/net/onlineWorld.js:1848-1856` (route skinned riding peers to `skinRiders`)
- Modify: `src/net/remotePlayers.js:742-765` (`_syncDollPeer` takes a seat lift)
- Modify: `src/player/eotbBody.js:638` (own doll allowed while riding when wearing a skin, lifted onto your own horse)
- Test: `tools/skinRiders.test.mjs`

**Interfaces:**
- Consumes: `horseRigFor(renderer)` from `src/world/horseRig.js` (`horse(seed)`, `step(h, { feet, yaw, speed, dt, look, gallops })`, `seat(h)`, `draw(h, canvas, cam)`, `release(h)`), drawn the way `src/world/standingHorses.js:86` does; `HORSE_SEAT`, `horseFeetUnder` as in `src/player/mwView.js:291`.
- Produces: `skinSeatOrigin(seat: number[], dollH: number, grow: number): number[]` (pure: the doll's feet origin so its hips, at `SKIN_HIP_SHARE = 0.45` of its height, sit on `seat`); `createSkinRiders({ renderer })` → `{ sync(peers, toScene, dt): void, seatOf(id): number[]|null, draw(canvas, cam): number, destroy(): void }`.
- Wiring: in `onlineWorld.js`, a skinned peer with `shown.rd === POSE_RIDE.Horse` goes to `skinRiders.sync` (horse stepped from the peer's feet, yaw and speed, coat `shown.rc`, gallop `!shown.hs`). `remotePlayers.sync` gets `seat: (id) => skinRiders.seatOf(id)`, and `_syncDollPeer` places the batch at `skinSeatOrigin(...)` instead of the feet when a seat is given. The horse draw joins the pass that draws `standingHorses`. For yourself: while riding a horse with a skin, `eotbBody` uses the doll lifted to your horse's seat from the same rig (your own horse comes from `createSkinRiders` keyed `'self'` when `mwViewHorseRig()` is not already drawing one).

- [ ] **Step 1: Write the failing tests**: `skinSeatOrigin([0, 2, 0], 1.8, 1)` gives `y = 2 - 0.45 * 1.8`; scale by `grow`; `sync` takes a horse for a riding peer and `release`s it when they dismount or leave (fake rig counting `horse`/`release`).
- [ ] **Step 2: Run** `node --test tools/skinRiders.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** `skinRiders.js`, the `_syncDollPeer` seat path, the `onlineWorld.js` routing and the own-body path.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Browser check with two clients**: A rides wearing a skin. B sees a horse with A's skin seated on it, from the front and from behind, at a walk and a gallop. A in third person sees the same. With A's skin hidden on B, B sees the ordinary rider.
- [ ] **Step 6: Commit** `feat(skins): skinned riders sit on a horse`.

### Task 8: The Looks window

**Files:**
- Create: `src/ui/skinLooksPanel.js`
- Modify: `src/ui/enhancedInventory.js` (a "Looks" button by the paperdoll opens it)
- Modify: `src/ui/skinsPanel.js:358` (the worn message)

**Interfaces:**
- Consumes: `shared.skinLooks` (Task 5) `state()`, `save()`, `pickByHand()`, `followRules()`; `approvedSkins()` (Task 3).
- Produces: `openSkinLooks({ looks, doc })`: a window, styled like `.bf-skinwin` in `skinsMenu.js`, showing the current look and its reason ("Riding", "Picked by hand", ...), this character's default (a select: the usual paperdoll or an approved skin), one row per situation in the global order with a select (none or an approved skin), a "Follow my rules again" button shown while `why === 'hand'`, a grid of approved skins to pick by hand, and a link to the skins page (`selfSiteUrl('skins.html')`). Saves on change. A guest sees the register message from `skinsPanel.js`.
- `skinsPanel.js:358` worn text becomes `t('skins.panel.worn', 'Done. Players near you see it in a moment.')`.

- [ ] **Step 1: Implement** the window and the button.
- [ ] **Step 2: Browser check**: set a rule in the window, close and reopen it, and the rule is still there. Reload, enter the same character, and the rule is still there.
- [ ] **Step 3: Run** `npm run lint` and `npm run types`. Expected: clean.
- [ ] **Step 4: Commit** `feat(skins): a Looks window by the paperdoll`.

### Task 9: `/skin`

**Files:**
- Modify: `src/net/skinCommands.js` (`skin` op)
- Modify: `src/net/chatSafetyHost.js:171` (`skinCommand` handles it)
- Modify: `src/net/chatCommands.js:134,181` (`HOST_COMMANDS`, help line)
- Test: `tools/skinCommands.test.mjs`

**Interfaces:**
- Produces: `parseSkinCommand('/skin ...')` → `{ op: 'wear', name }` | `{ op: 'off' }` | `{ op: 'auto' }` | `{ op: 'mine' }`; `pickSkinByName(name, approved): { id }|{ error: 'none'|'many' }` (case-insensitive, exact match first, else a unique prefix).
- Handler: `wear` → `looks.pickByHand(id)`; `off` → `pickByHand(null)`; `auto` → `followRules()`; `mine` lists approved skin names. Help line: `'/skin <name>, /skin off, /skin auto, /skin: wear a skin, the usual paperdoll, follow your rules, or list your skins'`.

- [ ] **Step 1: Write the failing tests** for the four parse results, an exact match beating a prefix, and `many` on an ambiguous prefix.
- [ ] **Step 2: Run** `node --test tools/skinCommands.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.** Run the test: PASS.
- [ ] **Step 4: Commit** `feat(skins): /skin picks a look by name`.

### Task 10: Quick-pick ring

**Files:**
- Create: `src/ui/skinRing.js`
- Modify: `src/ui/inputActions.js` (`SkinRing` in `ACTIONS`, `PORT_ACTIONS` and an `ACTION_GROUPS` row `['SkinRing', t('input.action.skinRing', 'Paperdoll ring (held)')]`; no entry in `DEFAULT_BINDINGS`)
- Modify: the places that open `modeWheel` on its held key (`src/scenes/dungeon.js:23`, `src/scenes/exterior.js:219`, `src/scenes/world.js:332`; search `MODE-WHEEL`)
- Test: `tools/skinRing.test.mjs`

**Interfaces:**
- Produces: `ringSpokeOf(dx, dy, n, deadZone = 18): number|null` (spoke 0 straight up, clockwise, `null` inside the dead zone); `createSkinRing(doc)` with the open/steer/release shape of `createModeWheel` in `src/ui/modeWheel.js`, its spokes being "The usual paperdoll" plus `approvedSkins()`; release on a spoke calls `looks.pickByHand(id)`.

- [ ] **Step 1: Write the failing tests**: `ringSpokeOf(0, -50, 4)` is `0`; `(50, 0, 4)` is `1`; `(0, 50, 4)` is `2`; `(5, 5, 4)` is `null`; `n = 16` splits evenly.
- [ ] **Step 2: Run** `node --test tools/skinRing.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the ring and wire it like the mode wheel. Run the test: PASS.
- [ ] **Step 4: Browser check**: bind a key in Settings, Key bindings; hold it, steer to a skin, release, and the look changes. With no binding, nothing happens.
- [ ] **Step 5: Commit** `feat(skins): a quick-pick ring`.

### Task 11: Words, card and full check

**Files:**
- Modify: `CHANGELOG.md` (top day)
- Modify: `docs/GUIDE.md:148` (custom paperdolls row: add `skinLooks.js`, `skinResolve.js`, `skinSituation.js`, `skinRiders.js`, `skinLooksPanel.js`, `skinRing.js`)
- Modify: `tools/codex/cards/characters-paperdoll-and-bodies.md`, or add a `<= 250`-word card `custom-paperdoll-looks.md`

- [ ] **Step 1: Changelog line**: "Custom paperdolls can now change while you play: each character has its own default and can switch skins on their own when riding, swimming, drawing a weapon, resting, indoors, in a dungeon, in town or at night. Pick one by hand from the new Looks button by your paperdoll, with `/skin <name>`, or with a paperdoll ring you can bind in Key bindings. Players near you see the change in a moment, and a rider wearing a skin now sits on their horse."
- [ ] **Step 2: Card and guide row**, then `npm run codex -- diff main HEAD` and `npm run codex:check`. Expected: clean.
- [ ] **Step 3: Run** all new tests (`node --test tools/skinLooks.test.mjs tools/skinResolve.test.mjs tools/customSkinsLook.test.mjs tools/skinLooksRuntime.test.mjs tools/skinSituation.test.mjs tools/peerSkinLook.test.mjs tools/skinRiders.test.mjs tools/skinCommands.test.mjs tools/skinRing.test.mjs`) and `npm run check`. Expected: all pass.
- [ ] **Step 4: Commit** `docs(skins): changelog, guide and card for paperdoll looks`.
