# SF-AUTHORING: Storyforge authoring tools, interface, permissions and moderation

Audit for the proposed Storyforge player creation framework (workshop, Storyteller / Architect / Director modes,
publication lifecycle, collaborators, moderation), 2026-12-14, from the code on this checkout. Scope: the World Builder
(POI editors), DM, storyteller and staff tooling, decoration and prop placement, world assets usable for modular
locations, the UI kit, the authorization model, moderation, audit, rate limits and quotas.

Method: the codex MCP server was down; `npm run codex -- cards|card` was used for the reference cards, then the files
named below were read. Commands run, with their results:

```
node tools/uiCheck.mjs
  uiCheck: ok (literalColours 3666, styleSites 155, legacyNames 1077, rawZIndex 329, roundCorners 274, frameSelectors 465; 0 movable)
node tools/routesCheck.mjs
  ok: all 404 handled routes are listed; all 540 client paths are served
node --test tools/poiLaw.test.mjs tools/poiDmExamples.test.mjs tools/poiDmCore.test.mjs tools/dmTools.test.mjs
  tests 70, pass 70, fail 0
node tools/worldBudgetCheck.mjs
  ok: within budget
asset catalogue entries (tools/poi-editor/public/asset-catalogue.json, key `entries`): 17426
```

Nothing was run in a browser. Findings marked **unverified** were read from code and not reproduced.

Each finding has: system, files, evidence, impact for Storyforge, recommendation, risks.

---

## 1. What exists that the workshop and the three modes can build on

### 1.1 The POI store already is a publication pipeline with immutable revisions

- **System:** POI revision store and approval gate.
- **Files:** `server-account/src/poi.js`, `server-account/migrations/0116_poi.sql`, `src/poi/poiLaw.js`,
  `src/poi/poiLawV2.js`; cards `poi-editor-and-approvals-overview`, `poi-revision-store-and-shelf`.
- **Evidence:** `poi_revs.state` is `draft | submitted | approved | rejected | withdrawn` and `kind` is
  `doc | retire | rollback` (0116_poi.sql, `poi_revs` table). The migration header states "every change is a revision
  and none reaches a player unapproved" and "nothing is deleted: the history is the record of who changed what".
  `reviewPoi` (`poi.js:210`) refuses a decision when the stored `doc_sha` differs from the one the approver saw
  (`poi-changed`), and writes the reviewer, time, note and a per-request `decision` mark in one batch. Unique partial
  indexes hold one open draft per author per POI and one pending retirement per POI. Only `poi_docs.live_rev` is in
  `GET /v1/poi/live`. Documents and assets are validated by the same `poiDocProblems` in editor, service and client.
- **Impact:** draft, review, published, retired (as archived) and rollback exist and are race-safe. Approved revisions
  are effectively immutable versions addressed by `(poi_id, rev)` plus `doc_sha`.
- **Recommendation:** model a Storyforge adventure version on `poi_revs` (or reuse it with a project table above it).
  Add the missing states as data, not as new tables per state: `validated`, `playtest`, `unlisted`, `suspended`.
- **Risks:** `poi_revs.state` has no CHECK constraint in 0116 (the card states the allowed values; the service holds
  them), so new states are cheap, but every reader that filters on `state` (`listPoi`, `poiQueue`, `poiLiveFeed`) must
  learn them. Approval writes `poi_feed` and `poi_rev_assets`; a `suspended` state must also withdraw assets from
  anonymous reads (`getPoiAsset` gates on `poi_assets.live`, `poi.js:107-110`).

### 1.2 POI document v2 already holds most of an Architect adventure

- **System:** POI v2 DM content and its runtime.
- **Files:** `tools/poi-editor/SCHEMA-V2.md`, `src/poi/poiLawV2.js`, `src/poi/poiDmCore.js`, `src/poi/poiDmRuntime.js`,
  `src/poi/poiDmEdit.js`, `src/poi/poiSettle.js`, `server-account/src/poiTrade.js`.
- **Evidence:** v2 keys (SCHEMA-V2.md, "What v2 adds"): `npcs` with route, dialogue, trade, `showWhen`; `routes`;
  `encounters` (16, 32 spawns each, `onStart`, `onComplete`); `interactives` (chest, door, switch, quest_object,
  trigger, `keyItem`, `stateVar`); `dialogues` (32 x 64 nodes, replies with conditions); `trades`; `variables` with
  scopes `event | instance | character | poi_global`; `events` (triggers `enter_area, interact, npc_talk,
  waypoint_reached, chained`; conditions `all, any, has_item, has_gold, var`; 16 actions including `give_item`,
  `start_encounter`, `open_dialogue`). Gold and item effects are settled by the service under lease and sequence guards
  with idempotent `txnId` (card `poi-runtime-and-world-builder`). `tools/poiDmExamples.test.mjs` builds four worked
  scenarios; it passes.
- **Impact:** characters, dialogue, logic, encounters, props (interactives), rewards and server-side settlement exist
  for Architect mode. Missing against the workshop list: objectives, chapters, documents (readable handouts as part of a
  document), atmosphere, quest conditions and timers. SCHEMA-V2.md:99 lists "runtimes to build for `factionId`, quest
  conditions, timers, `storage`, `station` on flats and chest contents", each to get its schema "in the same milestone as
  its runtime, not before".
- **Recommendation:** extend v2 (as v3) with `objectives` and `chapters` rather than inventing a parallel format; keep
  the rule that a schema key lands with its runtime.
- **Risks:** the runtime is per client (`poiDmRuntime.js` has no relay path; `instance` variables live on the client).
  A shared, multiplayer adventure state (party progress) does not exist. Doc size cap is 256 KiB for v2
  (`poiDocBytesOf`), 128 parts, 64 events, 64 variables: a chaptered adventure may hit these.

### 1.3 Quest files are a data-shaped objective and conversation format

- **System:** quest file law.
- **Files:** `src/quests/questLaw.js`, `src/quests/files/` (427 files), `src/quests/compile.js`,
  `tools/questCheck.mjs`; card `quest-system-overview`.
- **Evidence:** `questLaw.js` header: "A quest file in src/quests/files/ is a plain object". Typedefs define
  conversation nodes with replies, gates (skill, standing, item, choice), effects (`stage`, `give`, `take`, `gold`,
  `fight`, `moment`). Files carry `sheet.objectives` with `open` and `done` conditions (e.g.
  `src/quests/files/$CUREVAM.js`). `npm run check` runs `tools/questCheck.mjs` (`package.json:17`).
- **Impact:** objectives, stages and conversation shapes Storyforge needs are already designed and validated, but quest
  files are bundled at build time and listed by `tools/questFileList.mjs`; they are not served from the account
  service and are not player-authored.
- **Recommendation:** borrow the objective and gate vocabulary from `questLaw.js` for Storyforge objectives so one
  validator style serves both; do not make player content into bundled quest files.
- **Risks:** quest effects include `moment`, which writes world state (see 4.6). A player adventure must not get that
  effect without a namespace.

### 1.4 Storyteller tools cover most of Storyteller mode

- **System:** RP suite storyteller tools.
- **Files:** `src/rp/storyteller/` (`storyCommands.js`, `dmPanel.js`, `dmLines.js`, `storyBeacons.js`),
  `server/src/social/storyteller.js`, `server-account/src/storyteller.js`, `src/net/storytellerLaw.js`, migrations
  `0248_storyteller_grants.sql`, `0249_scene_beacons.sql`; cards `rp-storyteller-tools`, `rp-dm-tab`.
- **Evidence:** relay frame kinds `npc, scene, sound, music, handout, narrate, ask` (`storytellerLaw.js` `STORY_KINDS`).
  A scene note and music are kept with the room under `story:here` for `STORY_KEEP_MS` (6 h) and shown to anyone
  entering (`server/src/social/storyteller.js`). Handouts go to one named player or everyone near. Beacons mark scenes
  on the held map (`BEACON_ACTIVE_MAX` 40, `storytellerLaw.js:155`). The DM tab only emits chat commands
  (`dmLines.js`; `tools/dmTools.test.mjs` round-trips them through `parseStoryCommand`). Dice: `/check`, `/contest`,
  `/roll` rolled on the relay (`src/rp/rolls/`, `server/src/message/frames/rpr.js`, `roll.js`). Clues: `/note`,
  `/npcnote` leave parchment flats (card `written-world-overview`).
- **Impact:** scenes, NPC voice lines, narration, handouts, sounds, music, dice and clue notes exist and are
  rate-limited (`STORY_HZ_MAX` 2/s, burst 4). Missing: temporary props (see 1.6) and any project or scene identity: a
  scene is "whatever this room holds".
- **Recommendation:** Storyteller mode should be a thin layer over these frames, adding a scene id and owner to the
  kept `story:here` record rather than new frames.
- **Risks:** the right to use them is global (see 3.3).

### 1.5 Staff events are a working "live session" harness, admin-only

- **System:** staff events.
- **Files:** `server-account/src/staffEvents.js`, `server/src/staffEvents.js`, `src/worldEvents/staffEvents.js`,
  `src/tools/staff/events.js`; cards `staff-events-overview`, `staff-events-rewards-and-claims`,
  `staff-events-boss-find-and-dm-lines`.
- **Evidence:** the account service signs a `sevent` order and pushes it to the relay hub; the relay runs packs, a kill
  meter, a mini boss, a leaderboard and signed `e1` receipts paid once per account (`event_pay`, `INSERT OR IGNORE`).
  Gated `who.role === 'admin'` (`server-account/src/staff.js:360`).
- **Impact:** the pattern "service signs an order, relay runs it, receipts settle rewards" is what a Director-run
  encounter needs.
- **Recommendation:** reuse the signed-order and receipt shape for Director encounters, with the order carrying the
  project id and a reward budget the project was approved for.
- **Risks:** staff events can pay silver and roll item spoils (`STAFF_SPOILS_TABLE`); a creator-scoped variant must
  not reach that table.

### 1.6 Decoration, camps and the asset catalogue give placement, not temporary props

- **System:** home decorator, camps, POI asset catalogue and library shelf.
- **Files:** `src/net/decorLaw.js`, `server-account/src/decor.js`, `src/homes/decorTool.js`, `src/net/campLaw.js`,
  `server-account/src/camps.js`, `src/poi/poiAssetCatalogue.js`, `src/poi/poiShelf.js`,
  `tools/poi-editor/public/asset-catalogue.json`.
- **Evidence:** decor caps `DECOR_CAP` 400 (`decorLaw.js:12`); camps `CAMP_CAP` 100 free pieces, `CAMPS_MAX` 3
  (`campLaw.js:6,8`). Every decor write carries the `OWNS` predicate inside the SQL statement (`decor.js:50-54`). The
  catalogue has 17,426 entries (`model:`, `flat:`, `item:`, `creature:`; typedef in `poiAssetCatalogue.js`). The shelf
  holds reusable parts, `POI_SHELF_MAX` 2000 (card `poi-revision-store-and-shelf`).
- **Impact:** asset browsing, placement gizmos and reusable parts exist (modular location kits can be shelf entries).
  No mechanism places props that belong to a scene and expire: decor belongs to a home, camps to an account.
- **Recommendation:** temporary props should be a relay-kept, room-scoped list with a TTL, shaped like `story:here`,
  drawn from the catalogue's flat and model ids that `decorLaw.js` already validates.
- **Risks:** POIs stand only on the overland map: `place` is `px, py` on `POI_MAP` with `x, z` inside the pixel
  (`poiLaw.js:96-108`). v2 stores an `interior` shell, but no runtime file reads it (`grep interior src/poi/poiHost.js
  src/poi/poiRuntime.js` is empty) and the in-game editor cannot edit it (SCHEMA-V2.md, Compatibility). Interiors and
  dungeons are not authorable locations today.

### 1.7 Content review queues exist for other player uploads

- **System:** custom paperdolls (skins) and written world.
- **Files:** `src/net/skinLaw.js`, `server-account/src/skins.js`, `src/net/writtenLaw.js`, `server-account/src/written.js`.
- **Evidence:** skins have `SKIN_STATUS` `pending | approved | rejected`, `SKIN_MAX_PER_ACCOUNT` 15, `SKIN_MAX_PENDING` 3
  (`skinLaw.js:2-3,13`), reviewed through `staffSkins` with the staff audit. Notes and books hide at
  `NOTE_REPORTS_HIDE` 2 credible reports (`writtenLaw.js:69`).
- **Impact:** both a per-creator pending cap and an automatic report-to-hide rule are proven patterns to copy.
- **Recommendation:** give adventures a pending cap per creator and a credible-report hide threshold.
- **Risks:** see 4.2 for the audit gap on book hiding.

---

## 2. Can the POI editor become the advanced authoring environment?

### 2.1 There are two editors, and only one is in active work

- **System:** standalone World Builder and in-game `?editor`.
- **Files:** `tools/poi-editor/` (README, `src/`, `src/ui/`), `src/poi/poiEditorMount.js`, `src/ui/poi/`.
- **Evidence:** `tools/poi-editor/README.md:3-4`: "The in-game editor at `/play/?editor` is the one in active work; this
  one stays as it is." Sizes: `tools/poi-editor/src` 3,504 lines; `src/ui/poi` 4,963 lines; `src/poi` 12,517 lines.
  Shared cores: `createPoiEdit` (`src/poi/poiEdit.js`) and `src/poi/poiDmEdit.js` are used by both editors (README,
  DM suite; card `poi-standing-and-in-game-editor`).
- **Impact:** the editing logic (undo, selection, DM rows, law) is already separated from either shell. The asset that
  carries over is `src/poi/`, not either UI.
- **Recommendation:** build the workshop on `src/poi/` cores and treat both current shells as clients of them.
- **Risks:** forking a third editor shell would triple the UI to maintain.

### 2.2 Constraints of the standalone builder

- **System:** `tools/poi-editor` (`/builder/`).
- **Evidence:**
  - Outside the interface checks: `tools/uiCheck.mjs:45-46` reads `src/` and `staff.html` only. No file in
    `tools/poi-editor/src/ui/` or `editor.css` reads `var(--ui-*)` or imports `src/ui/kit` (grep, empty).
  - Outside `npm run check`: the `check` script runs `npm run build` (main Vite config) only (`package.json:17`). The
    builder is built by `selfhost/Dockerfile:17-18` and copied to `/srv/builder` (`:30`); Caddy redirects `/builder`
    to `/builder/editor.html` (`selfhost/Caddyfile:46-48`).
  - Needs the player's own ARENA2 files on the live page ("File, Game files... asks for yours once", README).
  - Has a docked multi-panel layout with splitters (`tools/poi-editor/src/ui/layout.js:6-31`).
  - Draws only the base terrain from WOODS.WLD, not the runtime's flattening and road cuts (README, World and decoration).
- **Impact:** it has the workspace layout Storyforge wants, but it sits outside the theme, the kit and the checks, and
  its own README freezes it.
- **Recommendation:** do not grow the standalone builder into the workshop. Keep it as the asset-heavy 3D tool it is.
- **Risks:** a page outside `uiCheck` will drift from the four themes, which the interface rules forbid for game
  windows (`docs/UI.md`, "One implementation per window").

### 2.3 Constraints of the in-game editor

- **System:** `?editor` and `?live`.
- **Files:** `src/platform/onlineLane.js`, `src/poi/poiEditorMount.js`, `src/poi/poiLive.js`.
- **Evidence:** `ONLINE_REFUSED_FLAGS` includes `editor` and `live` (`onlineLane.js:21`); an online boot drops them.
  `startPoiEditor` requires a session and `poiMe` builder role (`poiEditorMount.js`). Drafts run DM content only in the
  editor's offline Test, on a test copy of gold and items; the service refuses a draft's claim with `poi-not-live`
  (SCHEMA-V2.md:20). Live preview streams the open draft over `BroadcastChannel` `bunnyfall-poi-live`
  (`poiLive.js:5,15`). No `src/ui/poi/*.js` file imports the kit (grep `kit/kit.js`: 0 in each); ten of them carry
  legacy rows in `tools/uiCheck.baseline.json:139-148` (for example `poiEditorPanel.js`: 27 literal colours, 7 rounded
  corners).
- **Impact:** the in-game editor is the right place for spatial work (real terrain, real collision, playtest), but it
  is offline-only by design, so it cannot host Director mode or collaborative live editing.
- **Recommendation:** the division follows the constraints:

  | Work | Where | Why |
  |---|---|---|
  | Placement of parts, flats, NPCs, routes, zones, encounters | in-game `?editor` (offline) | real world and terrain; already built |
  | Playtest | in-game editor Test (offline), then an `unlisted`/`playtest` live revision | Test settles on a copy; a real playtest needs the service to accept a non-public revision |
  | Overview, characters, dialogue, logic, objectives, documents, rewards, chapters, collaborators, validation, publication | a workshop page under `src/` (Vite entry like `staff.html`) | non-spatial; needs themes, kit, checks; can run while online |
  | Storyteller and Director | in game, online, through relay frames | needs other players and the relay |
  | Heavy 3D asset import, UV, glTF | standalone builder | already there, needs ARENA2 files |

  The workshop and the in-game editor can share the open project the way `?live` shares a draft today
  (`BroadcastChannel`), or through the draft on the service.
- **Risks:** two surfaces editing one draft need a conflict rule. `savePoiDraft` overwrites the author's open draft in
  one statement (`poi.js:147-150`) and has no base-sha check, so last write wins between two tabs of one author.

### 2.4 How a large multi-panel workspace fits the kit

- **System:** UI kit and themes.
- **Files:** `src/ui/kit/kit.js`, `src/ui/kit/kitCss.js`, `src/ui/kit/roles.js`, `src/ui/kit/page.js`,
  `src/tools/staff/theme.js`, `docs/UI.md`.
- **Evidence:** kit window sizes stop at `lg` = `min(920px, 100%)` (`kitCss.js:24-26`). Exports
  (`kit.js:12-397`) are window, dialogs, panel, tabs, input, field, select, check, row, list, meter, tip, menu, toast;
  there is no splitter, dock, tree, table, inspector or node-graph piece (grep `split|dock|tree` in kit files: 0). Full
  pages that are not the game exist: `staff.html` calls `wearTheme` (`src/tools/staff/theme.js:48`), which maps the
  panel's own classes onto the frame roles (`STAFF_ROLES`, `:12`) and re-declares names per context with `contextCss`
  (`:55`); `wearKit` (`src/ui/kit/page.js`) serves smaller pages. `docs/UI.md` allows a window's own layout CSS (grid,
  sizes, gaps) as long as colours, fonts, borders and states come from roles and tokens. Layout must not be keyed on a
  theme (`docs/UI.md`, "Layout belongs to no theme").
- **Impact:** a workshop fits as a full page in the staff panel's manner. The missing pieces are layout primitives,
  which `docs/UI.md` permits a page to own.
- **Recommendation:** add `workshop.html` as a Vite input beside `staff` and `skins` (`vite.config.js` `input`), wear
  the theme with `wearKit`, and add the missing primitives to the kit (a split pane, a tree, a property grid) as new
  `ui-` roles registered in `KIT_ROLES` so `uiCheck` checks them. The dialogue and event graphs can reuse
  `src/ui/poi/poiDialogueMapView.js` and the builder's `ui/eventGraph.js` logic, re-dressed in roles.
- **Risks:** each new role must be added to `FRAME_ROLES` or `uiCheck` fails ("the kit's ... is missing from
  FRAME_ROLES", `uiCheck.mjs`). Porting `src/ui/poi` panels into the kit lowers the baseline but is real work.

---

## 3. Permissions: can the model express scoped, capability-based rights?

### 3.1 Global roles are handle lists in configuration

- **System:** account roles.
- **Files:** `server-account/src/titles.js`, `server-account/src/staff.js`, `server-account/src/poi.js`,
  `selfhost/accounts.toml`.
- **Evidence:** `developerHandles`, `moderatorHandles` read `DEVELOPER_HANDLES`, `MODERATOR_HANDLES`
  (`titles.js:51-57`); tier glyphs read `DUNGEON_MASTER_HANDLES` and others (`TIER_LISTS`, `:65-78`). `staffRole` returns
  `admin` for developers, `moderator` for `canModerate`, else null (`staff.js:84-88`). `isOwner` adds `OWNER_HANDLES`
  (`:93`). POI roles: `approver` from `APPROVER_HANDLES`, `builder` from approver, developer or `BUILDER_HANDLES`
  (`poi.js:15-21`). These keys are set in `selfhost/accounts.toml` (lines 18-34). Two role bits live in the database:
  `players.staff_mod` (added and removed with audit, admin-only, `staff.js:370-393`) and `players.staff_suspended`
  (`:431,447`), which `isDeveloper`, `isModerator` and `holdsTier` honour (`titles.js:86-96`).
- **Impact:** every global role except moderator needs a config edit and a service restart. Builder and approver are
  global: a builder can save a draft for any POI id and lists every POI (`listPoi`, `poi.js:278-298`); nothing ties a POI
  to its creator beyond `poi_docs.created_by`, which no permission check reads (grep `created_by` in `poi.js`: insert and
  reads for display only).
- **Recommendation:** keep these roles for staff. Storyforge rights must not be new handle lists.
- **Risks:** making "creator" a handle list would make every creator a global builder of every project.

### 3.2 Resource-scoped checks exist, written inside the SQL write

- **System:** home ownership, guild ranks, vault grants.
- **Files:** `server-account/src/decor.js`, `src/net/guildLaw.js`, `src/net/hallLaw.js`, `src/net/guildPowers.js`,
  `server-account/src/guildVault.js`, `src/net/homeLaw.js`, `server-account/src/homes.js`.
- **Evidence:** `OWNS` is an `EXISTS` predicate joining `homes` and `guild_members` with the rank list for `decorate`,
  embedded in each decor `INSERT`/`UPDATE`/`DELETE` (`decor.js:50-54`, used at `:342,385,400,447`). Rank power tables
  are static per rank (`GUILD_POWERS`, `guildLaw.js:14-25`; `HALL_POWERS`, `hallLaw.js:2-8`). One per-member override
  exists: vault `vault_level` and `vault_limit` set by the guildmaster, checked in the same `UPDATE` that changes them
  (`guildVault.js:168-182`). Home entry is a coarse enum `private | party | public | guild` (`homeLaw.js:3`).
- **Impact:** the codebase already does "may this account do this act on this resource", atomically, in SQL. It has
  no general table of grants: each subsystem hard-codes its own.
- **Recommendation:** Storyforge needs one membership table keyed by project, with a capability set per member,
  checked with an `EXISTS` predicate inside every write, as `OWNS` does. Suggested shape:
  `sf_members(project_id, player_id, role, caps, granted_by, granted_at, revoked_at)` with `role` in
  `owner | editor | writer | tester | director` and `caps` an explicit list (`edit.dialogue`, `edit.logic`,
  `edit.layout`, `playtest`, `submit`, `direct.live`, `manage.members`). The role names a default set; `caps`
  overrides, like `VAULT_RANK_DEFAULTS` plus the per-member vault grant.
- **Risks:** a capability check done in JavaScript before a separate write reopens the race the `OWNS` pattern closes.

### 3.3 Storyteller rights are global in space and time-bound only

- **System:** storyteller grant.
- **Files:** `src/net/storytellerLaw.js`, `server-account/src/storyteller.js`, `server/src/social/storyteller.js`,
  `src/net/identityToken.js`.
- **Evidence:** `storyRight` is true for the `dev` or `dm` glyph, or a token claim `sy` later than now
  (`storytellerLaw.js:12-16`); grants last at most `STORY_GRANT_HOURS_MAX` 72 h (`:13`). The relay checks it on every
  frame (`server/src/social/storyteller.js:70`) and then speaks to any room the socket is in; a frame may carry a
  position `p` anywhere in the room (`storyPos` accepts magnitudes below 1e9). The claim has no scope field
  (`Claims` typedef, `identityToken.js:73`; `sy` at `:126,169`). Relay tokens live at most `MAX_TTL_S` 300 s
  (`identityToken.js:20`). **Unverified:** a grant revoked early (hours 0) reaches an open socket only when a new token
  is presented, since the relay copies `sy` from the hello claims (`server/src/message/entry.js:47`).
- **Impact:** the Director requirement "scoped to the project or scene, never global" cannot be met by the current
  grant: a storyteller can narrate, play music and pin scene notes in any room in the world.
- **Recommendation:** add a scoped claim, for example `sd: [projectId, roomKey, until]`, minted only for members with
  `direct.live` on a project whose live session is open, and make the relay accept director frames only in that room.
  `instanceAdmission` (`src/net/instanceRoom.js:50`) already returns `staff | owner | party` for ketch rooms and shows
  the relay can scope admission per room.
- **Risks:** online rooms are public since `ONLINE-PUBLIC` (card `instances-retired-public-place-rooms`): a "scene
  room" shared with uninvolved players means a director's lines reach bystanders. Scoping to a room key is necessary
  but not sufficient; the relay would also need a session roster.

### 3.4 Director NPC puppeteering does not exist

- **System:** staff `/spawn`, storyteller `/npc`, spawn grants.
- **Files:** `src/tools/staffCommandsHost.js`, `src/net/staffCommands.js`, `src/net/grantLaw.js`,
  `server/src/index.js`; card `spawn-grants-overview`.
- **Evidence:** `/npc` sends a speech line at a position; it moves no entity. `/spawn` asks the service whether the
  caller is staff (through `staffVanish`) and then spawns locally (`staffCommandsHost.js:63-74`); authority over the
  spawned enemy is the relay's spawn-grant system, whose mode defaults to `measure` when `GRANT_MODE` is unset (card
  `spawn-grants-overview`; `selfhost/relay.toml` sets no `GRANT_MODE`). No module controls an NPC on behalf of another
  player (grep `puppet|possess` finds only combat AI files).
- **Impact:** Director puppeteering is new work on the relay: an authority that lets one socket drive a named NPC
  entity that other clients render.
- **Recommendation:** scope it to NPCs declared in the project's live revision (the v2 `npcs` rows), moved by
  relay-validated frames, never to world NPCs or enemies outside the project.
- **Risks:** with grants in `measure`, any client-side spawn path is not enforced; a Director encounter must go through
  a signed order (1.5), not through `/spawn`.

### 3.5 Separation of duties in review

- **System:** POI review.
- **Files:** `server-account/src/poi.js`.
- **Evidence:** approvers also hold builder rights (`poi.js:19`). `reviewPoi` reads `kind, doc, doc_sha, state` and
  never `author` (`poi.js:215`); nothing refuses an approver approving a revision they authored.
- **Impact:** for staff-built POIs this was a choice. For player publication, a creator who is also a reviewer could
  publish their own work.
- **Recommendation:** Storyforge review should refuse `reviewer = author` and reviewers who are project members.
- **Risks:** on a small server there may be one approver; the rule needs an owner override that is audited.

### 3.6 What must be added (permissions)

1. A project entity with an owner (`sf_projects`), and the membership and capability table in 3.2.
2. A pure law module with the capability names, role defaults and `sfMay(member, cap)`, shared by client, service and
   relay (the `guildPowers.js` and `storytellerLaw.js` pattern).
3. Capability checks embedded in each write statement.
4. A scoped relay claim for Director sessions (3.3) and a room roster.
5. Review rules: no self-review, no member review (3.5).
6. Staff powers kept separate: Storyforge capabilities never imply `staffRole`, `vanish`, `/greed`, staff events or
   moderation; moderation of Storyforge content uses staff roles, not project roles.

---

## 4. Moderation, audit, quotas

### 4.1 Account moderation is complete; content moderation is per subsystem

- **System:** chat safety and sanctions.
- **Files:** `server-account/src/safety.js`, `server-account/src/sanctions.js`, `server-account/src/discord.js`,
  `src/net/safety/safetyLaw.js`, `server-account/migrations/0156_staff_cases_fix.sql`; cards `chat-safety-overview`,
  `chat-safety-sanctions-bans-and-discord`, `chat-safety-reports-cases-and-auto-mute`.
- **Evidence:** witnessed chat reports with relay-signed lines open `mod_cases`; a mute ladder, bans, freezes, relay
  enforcement and a Discord queue exist. Report reasons are chat reasons
  (`REPORT_REASONS`, `safetyLaw.js:9`). `mod_cases.kind` is constrained: `CHECK (kind IN ('chat', 'spawn'))`
  (`0156_staff_cases_fix.sql:30`).
- **Impact:** there is no way for a player to report a POI or an adventure, and no case kind for one. A moderator
  (`canModerate`) has no POI power: a builder asks for a retirement (`requestRetire`, `poi.js:198`) and only an
  approver decides it (`reviewPoi`, `poi.js:210-211`) or rolls back (`poi.js:251-252`).
- **Recommendation:** add an `adventure` case kind (or a separate `sf_reports` table), a moderator act
  `suspend` that hides a live version without an approver's revision, and an act `revoke` on a member's capability.
- **Risks:** SQLite cannot alter a CHECK constraint; adding `adventure` to `mod_cases.kind` needs a table rebuild
  migration with its indexes and triggers. A separate table avoids that.

### 4.2 The staff audit log covers the staff panel, not the game-side staff acts

- **System:** `staff_audit`.
- **Files:** `server-account/src/staff.js`, `server-account/migrations/0144_staff_panel.sql`,
  `server-account/src/staffCommands.js`, `server-account/src/routes/worldRoutes.js`,
  `server-account/src/storyteller.js`, `server-account/src/routes/storytellerRoutes.js`, `server-account/src/written.js`.
- **Evidence:** `auditStatement` (`staff.js:123`) writes `actor, role, act, target, detail, key_id, outcome`; every
  staff panel route receives an `audit` function (`staff.js:315-316`). Retention is `STAFF_AUDIT_KEEP_S` 30 days
  (`staff.js:45`) with a trigger refusing younger deletions (card `staff-panel-overview`). Game-side staff routes write
  no audit row:
  - `/v1/staffcmd/storyteller` calls `storyGrantCmd` (`storytellerRoutes.js:17`), which updates
    `players.storyteller_until` and `storyteller_by` only (`storyteller.js:44-51`); the panel's form does audit
    (`storyteller.js:54-62`).
  - `/v1/staffcmd/greed` inserts into `staff_gifts` up to `GREED_GOLD_MAX` 1,000,000 gold (`staffCommands.js:5,35-44`);
    `/v1/staffcmd/vanish` updates `vanish_on`; `worldRoutes.js:164-170` writes no audit.
  - `staffHideBook` hides or unhides a book with no audit (`written.js:110-115`).
- **Impact:** the existing log would not show who handed out storyteller rights from chat. Storyforge needs a
  permanent trail for publication decisions, suspensions and capability changes; 30 days is too short for that.
- **Recommendation:** give Storyforge its own append-only `sf_audit` table with no retention sweep (the `poi_revs`
  model: "nothing is deleted"), and route the game-side staff acts above through `auditStatement`.
- **Risks:** an append-only table grows without bound; size it by acts per project (small for a small server).

### 4.3 POI decisions are already a permanent trail

- **System:** `poi_revs`.
- **Evidence:** reviewer id, name, time, note and decision mark stay on the revision row; rollbacks are revisions of
  their own (0116_poi.sql header and columns).
- **Impact:** if adventures reuse `poi_revs`, review history is already permanent.
- **Recommendation:** keep it, and add membership and moderation events to `sf_audit`.
- **Risks:** none beyond 4.2.

### 4.4 Rate limits and quotas

- **System:** rate limiters and POI quotas.
- **Files:** `server-account/src/accounts.js`, `server-account/src/poi.js`, `src/net/storytellerLaw.js`,
  `server/src/relay.js` (`tokenGate`).
- **Evidence:** `overRate` is a fixed-window counter in D1 (`accounts.js:355-363`) used under 54 distinct key prefixes in 56
  files (grep over `server-account/src`). `overAccountRate` is in isolate memory with up to `ACCOUNT_RATE_KEYS` 50,000 keys
  (`accounts.js:366-370` and following); the staff panel uses it at 120 a minute (`staff.js:43,314`). POI quotas: `POI_OPEN_REVS` 200
  open revisions per builder, `POI_QUEUE_MAX` 50, `POI_UPLOAD_DAY_BYTES` 1 GiB per day reserved atomically before the
  R2 put (`poi.js:24-29,87-88,145`), shelf 2000. Relay: storyteller frames 2/s burst 4 (`storytellerLaw.js:29-30`).
- **Impact:** the building blocks for quotas exist. POI quotas were set for a few trusted builders: 1 GiB a day and 200
  open revisions per author are far above what a player creator should have.
- **Recommendation:** per-creator quotas in a law file: projects per account, open drafts, submissions per day,
  collaborators per project, live sessions per day, upload bytes per day (well under 1 GiB), playtest invitations.
- **Risks:** `overAccountRate` resets when the isolate restarts; use `overRate` (D1) for anything that protects
  storage or other players.

### 4.5 Rewards are bounded only by approvers

- **System:** POI trade and event settlement.
- **Evidence:** SCHEMA-V2.md Decisions 5: "Gold bound. Up to the save's gold limit. Approvers decide what is sane."
  `GIVE_MAX` 40 records (card `poi-runtime-and-world-builder`).
- **Impact:** a player-authored adventure that gives items and gold is an economy source with no budget.
- **Recommendation:** a reward budget per adventure version, enforced by the service at settlement, with defaults
  well below staff POIs.
- **Risks:** without it, review becomes the only defence against inflation.

### 4.6 Any session can set a global world moment

- **System:** shared quest moments.
- **Files:** `server-account/src/routes/momentRoutes.js`, `server-account/src/moments.js`, `src/quests/momentLaw.js`.
- **Evidence:** `POST /v1/moments/set` calls `setMoment` for any authenticated session (`momentRoutes.js:11-15`);
  `setMoment` checks only the key's shape and value length, then `INSERT OR IGNORE` (first set stands) into
  `world_moments` (`moments.js:18-29`). It does not check that the caller's character holds the quest named in `quest`.
- **Impact:** world state shared by every player is writable by any client. Storyforge must not route adventure
  outcomes through this path.
- **Recommendation:** namespaced, project-scoped state (`poi_global` variables already are server-kept and per POI);
  separately, consider restricting `/v1/moments/set` to keys the calling quest declares.
- **Risks:** changing `/v1/moments/set` affects the 427 quest files that may use `moment` effects; check with
  `tools/questCheck.mjs` before tightening.

---

## 5. Missing prerequisites, and the smallest first step

### 5.1 Missing prerequisites

| Prerequisite | Exists? | Evidence |
|---|---|---|
| Project entity with owner | No | `poi_docs.created_by` is not used for permission (3.1) |
| Membership and capabilities | No | only fixed rank tables and the vault override (3.2) |
| Scoped live rights | No | `sy` is global (3.3) |
| NPC puppeteering authority | No | 3.4 |
| Objectives, chapters, documents in the authored format | No | SCHEMA-V2.md:99; quest files are bundled (1.3) |
| Shared multiplayer adventure state | No | DM runtime is per client (1.2) |
| Authorable interiors and dungeons | No | POIs are overland only; `interior` not read (1.6) |
| Temporary scene props | No | decor and camps are owner-bound (1.6) |
| Playtest, unlisted, suspended states | No | `poi_revs.state` values (1.1) |
| Player reports and moderator suspend for content | No | 4.1 |
| Permanent creator audit | Partly | `poi_revs` history; `staff_audit` is 30 days and misses game-side acts (4.2, 4.3) |
| Creator quotas and reward budgets | No | POI quotas sized for staff (4.4, 4.5) |
| Workshop layout primitives in the kit | No | 2.4 |
| Interface checks over the builder | No | `uiCheck.mjs:45-46` (2.2) |

### 5.2 Smallest independently verifiable first step (authoring and permissions)

A pure capability law with tests, no server, no migration, no UI:

- **New file** `src/net/storyforge/sfCapabilityLaw.js`: the capability names, role names, each role's default set, a
  validator for a member row (`sfMemberOk`), and `sfMay(member, cap, nowS)` honouring `revokedAt`. Import nothing
  outside `src/net/` so `server-account/` and `server/` can load it (as `poiTradeLaw.js` and `storytellerLaw.js` do).
  It states, as data, that no capability implies a staff role.
- **New file** `tools/sfCapability.test.mjs`: every role's defaults, overrides, revocation, unknown capabilities
  refused, and a test that the capability list contains no staff act name (`vanish`, `greed`, `spawn`, `staff*`,
  `mute`, `ban`).
- **Verify:** `node --test tools/sfCapability.test.mjs`, `npx eslint src/net/storyforge/sfCapabilityLaw.js`,
  `npm run types`, and `npm run codex -- diff main HEAD` (add a card for the new subsystem, then `npm run codex:check`).

The next step, also independently verifiable, puts it on the service:

- **New migration** `server-account/migrations/02xx_storyforge_projects.sql`: `sf_projects`, `sf_members`, `sf_audit`
  (append-only, no sweep).
- **New module** `server-account/src/storyforge/projects.js` and `server-account/src/routes/storyforgeRoutes.js`: create
  a project, list mine, add, change and revoke a member, each write carrying an `EXISTS` capability predicate and an
  `sf_audit` row in the same batch.
- **Registration:** each path in `ROUTES` (`server-account/src/service.js`) and handled through `index.js`; then
  `node tools/routesCheck.mjs`.
- **Verify** against the real service: `BUNNYFALL_DATA=<scratch> node selfhost/start.mjs`, two guests from
  `POST /v1/auth/guest`, linked as required, and calls proving that a non-member and a revoked member are refused and
  that each act left one `sf_audit` row.

Small fixes that serve Storyforge and stand alone: write `staff_audit` rows for `/v1/staffcmd/storyteller`,
`/v1/staffcmd/greed`, `/v1/staffcmd/vanish` and `staffHideBook` (4.2); refuse self-review in `reviewPoi` (3.5).

### 5.3 Risks of the plan as a whole

- The relay's `Room` and `bootWorld` are host files that must not grow (`CLAUDE.md`, `tools/worldBudgetCheck.mjs`).
  Director frames belong in a new `server/src/social/` module beside `storyteller.js`, wired by one line.
- Online rooms are public; any live-session feature reaches bystanders unless a roster is added (3.3).
- Moving adventures onto `poi_revs` couples Storyforge to the staff POI pipeline; a bug in one affects the other.
  A separate table copying its guards (one open draft per author, `doc_sha` match on decision, decision mark) is the
  safer split, at the cost of duplicated code.
