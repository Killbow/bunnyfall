# SF-NARRATIVE: Storyforge narrative runtime (quests, dialogue, triggers, state, authority)

Audit of the working tree at `352e24778b` (2026-12-14). Read-only: no code was changed. Scope: the classic quest
machine and quest files, staff-made and player-made event formats, NPC dialogue and talk, interaction triggers, and
where quest and dialogue state lives and who is authoritative. World instances, authoring permissions and the economy
are covered by the other `SF-*` audits and are mentioned here only where the narrative runtime depends on them.

Method: the `codex` MCP server was down, so `npm run codex -- cards|card|routes|schema|module` and the cards in
`tools/codex/cards/` were read first; modules were then read directly. Commands run and their results are quoted
where they support a claim. "Storyforge runtime" below means the When / If / Then / Remember model in the brief.

## Summary

- The repository already holds a declarative When / If / Then / Remember engine: the World Builder's v2 POI game
  logic (`src/poi/poiDmCore.js`, law in `src/poi/poiLawV2.js`). It has closed trigger, condition and action lists,
  hard limits, scoped variables, a recursion bound, an injected clock, an event log, and a server half
  (`server-account/src/poiTrade.js`) that re-evaluates conditions on server-kept state and settles items, gold and
  variables in one guarded, idempotent batch.
- The quest files' story format (`src/quests/questLaw.js`, `compile.js`, `actions.js`, `conversation.js`) is the
  best existing authoring shape for stages, objectives and branching dialogue, with static reachability checks and
  seeded skill gates. It runs on the classic machine, client-side only.
- The classic quest machine is a DFU port tied to the world, the text layer and the client save. It should not
  become the shared runtime. A new grammar should not be written either. The runtime should be the POI logic core
  generalized to Storyforge scopes, reusing the quest files' dialogue and validation shapes, and driving shared
  actions through adapters.
- Authority today: classic quest and quest-file state is client-only (the realm checkpoint is stored as sent on
  this server). Server-side validation exists only for POI events and trades, questline end claims, and shared
  moments (shape only). No dialogue state is validated anywhere.

## 1. What exists that the narrative runtime can build on

### 1.1 POI v2 game logic: an existing When / If / Then / Remember engine

- **System:** World Builder POI logic ("DM content").
- **Files:** `src/poi/poiLawV2.js`, `src/poi/poiDmCore.js`, `src/poi/poiDmRuntime.js`, `src/poi/poiDmTest.js`,
  `tools/poiDmCore.test.mjs` (and 10 more `tools/poiDm*.test.mjs`).
- **Evidence:**
  - Closed vocabularies: `POI_TRIGGER_KINDS = ['enter_area', 'interact', 'npc_talk', 'waypoint_reached', 'chained']`,
    `POI_CONDITION_KINDS = ['all', 'any', 'has_item', 'has_gold', 'var']`, 16 `POI_ACTION_KINDS` (`say`, `set_var`,
    `set_state`, `start_encounter`, `end_encounter`, `start_route`, `stop_route`, `spawn_npc`, `despawn_npc`,
    `open_dialogue`, `open_trade`, `give_item`, `take_item`, `give_gold`, `take_gold`, `trigger_event`),
    `POI_VAR_SCOPES = ['event', 'instance', 'character', 'poi_global']`, `POI_LIMIT_MODES` (`poiLawV2.js:67-74`).
  - Hard bounds: `POI_V2_LIMITS` caps events at 64, conditions at 16 with depth 4, actions at 32 per list, dialogues
    at 32 with 64 nodes and 8 options, variables at 64, text at 240 characters, the whole document at 256 KiB
    (`poiLawV2.js:3-27`); the validator checks condition depth and budget (`poiLawV2.js:176-197`) and every action's
    fields (`poiLawV2.js:209-247`). `trigger_event` delay is bounded to 86400 s (`poiLawV2.js:242`).
  - The evaluator: `evalWhen` (`poiDmCore.js:18-39`), `runEvent` with then/else branches and
    `EVENT_DEPTH_MAX = 16` (`poiDmCore.js:6`, `284-310`), `fire` matching a trigger against every event's trigger
    fields (`poiDmCore.js:312-334`), `advance(dm, dt)` running delayed events on an injected clock
    (`poiDmCore.js:336-347`), interactives with lock and key items (`poiDmCore.js:398-422`), dialogues whose options
    carry a condition, a cooldown and a `then` (`poiDmCore.js:442-485`), and an append-only log of every trigger,
    branch and action (`note`, `poiDmCore.js:172`).
  - Determinism: `grep -c "Math.random\|Date.now" src/poi/poiDmCore.js` returns 0; time enters only as `dm.now`.
  - Limits on repeated claims: `claimRule` (`once_per_char`, `once_per_account`, `daily_per_char`,
    `global_stock`, cooldowns; `poiDmCore.js:60-72`) and `eventRule` (an event that gives without taking runs once
    per character; `poiDmCore.js:77-81`).
  - The client host fires the triggers in the world: `enter_area` (`poiDmRuntime.js:709`), `npc_talk`
    (`poiDmRuntime.js:632`), `waypoint_reached` (`poiDmRuntime.js:737`), `interact` through `useInteractive`.
  - `node --test tools/poiDmCore.test.mjs`: 20 tests, 20 pass.
- **Impact for Storyforge:** this is the When (trigger), If (condition), Then (bounded action) and Remember (scoped
  variable) model the brief describes, already bounded, deterministic, validated, and in production.
- **Recommendation:** make this engine the Storyforge narrative runtime by generalizing it (section 2), not by
  writing a parallel one. POIs then become one host of the shared runtime.
- **Risks:** the vocabulary is POI-local: keys refer to the document's own interactives, encounters, NPCs and routes,
  in the POI's coordinate frame. The `dm` object mixes logic with world simulation (walkers, NPC routes,
  `poiDmCore.js:515-568`). `give_item` and `give_gold` mint rewards; open authoring needs reward budgets.

### 1.2 POI server settlement: the existing server-validated Then and Remember

- **System:** `/v1/poi/event-claim` and `/v1/poi/trade` on the account service.
- **Files:** `server-account/src/poiTrade.js`, `src/poi/poiSettle.js`, `server-account/migrations/0194_poi_v2_dm.sql`.
- **Evidence:**
  - The server imports the same pure core from `src/` (`poiTrade.js:8`: `evalWhen`, `varsRead`, `persists`,
    `claimRule`, `eventRule`, `recipeWhy`, `takesOf`, `gateCtx`).
  - "Items and gold never move on the client's word" (`poiTrade.js:2-3`). The server loads the approved document by
    id and revision (`liveDoc`, `poiTrade.js:40-46`), loads kept variables for `char:<id>` and the shared `poi` scope
    (`keptVars`, `poiTrade.js:57-63`), refuses a condition that reads a scope it does not keep
    (`readsOnlyKept`, `poiTrade.js:169`, used at `:185` and `:239`), evaluates the branch itself
    (`poiTrade.js:256`), applies limits, takes and gives goods on the stored save, and writes variables
    (`poiTrade.js:300-313`). A shared variable read by the condition is guarded so two characters cannot both pass
    (`realm_tx_guard`, `poiTrade.js:293-298`); shared counters move by SQL arithmetic (`poiTrade.js:304-308`).
  - Idempotency and audit: a `txnId` settles once and a repeat returns the stored answer (`replayOf`,
    `poiTrade.js:49-55`; table `poi_txn_log`). Settlement runs under the realm lease and sequence
    (`prepareRealmRecord`, `poiTrade.js:111`).
  - `npm run codex -- schema poi` lists `poi_state_vars pk=(poi_id,scope_id,var)`,
    `poi_trade_claims pk=(poi_id,claim,scope)`, `poi_txn_log pk=(txn_id)` (migration 0194).
  - `npm run codex -- routes poi` lists `/v1/poi/event-claim [session, primary]` and `/v1/poi/trade`
    (`poiTrade.js:16`).
- **Impact for Storyforge:** a working pattern for server-judged conditions on server-kept state, atomic settlement,
  limits, idempotent receipts and a result log.
- **Recommendation:** Storyforge actions with consequences settle through this pattern (generalized route or a sibling
  route built from the same helpers). `scope_id` is already a free-form string (`char:<id>`, `poi`), so `run:<id>`
  and `camp:<id>` fit the same key shape.
- **Risks:** the trigger is not verified: `grep -n "trigger\|position\|pose" server-account/src/poiTrade.js` finds
  nothing, so the server trusts that the player entered the area, talked or interacted. Encounter completion
  (`completeEncounter`, `poiDmCore.js:378-389`) is reported by the client. `event` and `instance` variables are never
  seen by the server.

### 1.3 Quest files, story format: authoring shape for stages, objectives and branching dialogue

- **System:** quest files (new format), compiled to the classic machine.
- **Files:** `src/quests/questLaw.js`, `src/quests/compile.js`, `src/quests/actions.js`, `src/quests/questState.js`,
  `src/quests/conversation.js`, `tools/questCheck.mjs`, `tools/questWalk.mjs`.
- **Evidence:**
  - Shape: a stage has `objectives`, `talk` (a dialogue tree per speaker) and `ends: [{ when, to }]`
    (`questLaw.js:23-32`). Objective kinds `go, talk, find, defeat, use, protect, choose, survive, act`; effects
    `choose, stage, give, take, gold, fight, shop, moment` (`questLaw.js:54-57`). Stage-end conditions are a closed
    regex set (`done`, `choice <b> is <v>`, `[not] moment <key>`, `task`, `talked`; `questLaw.js:82-90`).
  - Static validation `questProblems` (`questLaw.js:140-296`): every stage reachable, every dialogue node reachable
    from the first, no dead-end stage, every moment reader has a fallback, every `act` objective names a known act
    (`questLaw.js:225`). Codes in `PROBLEM_CODES` (`questLaw.js:66-67`).
  - Dialogue runtime: gates (`skill`, `standing`, `item`, `choice`), a skill gate rolled once and seeded by quest uid
    and node (`seededRoll`, FNV-1a plus mulberry32, `conversation.js:26-37`, `:86`), effects run as a compiled task so
    the machine saves them (`conversation.js:131-135`).
  - Running state `quest.qs` (stage, objectives, choices, convo rolls, talked, acts, ending; `questState.js:8-13`),
    checked field by field on load (`readQs`, `questState.js:25-36`), saved with the quest (`quest.js:366`, `:382`).
  - `node tools/questWalk.mjs FERRY01` plays the story file through in Node (talk with gates, go, find, defeat,
    a choice, "ending: success; choices {"help":"yes","fate":"hand"}").
  - Usage: 426 quest files, 375 translated (`grep -l '"from"' src/quests/files/*.js | wc -l`), 51 story-format files
    (FERRY01, LG01-LG10, RQ*01-10).
- **Impact for Storyforge:** the adventure skeleton (stages, objectives, endings) and branching dialogue with gates
  already have a law, a reachability checker, a seeded roll and a Node walker.
- **Recommendation:** reuse `questProblems`' graph checks and the dialogue node and reply shape for Storyforge
  dialogue; reuse `seededRoll` and `gateChance` for every Storyforge roll.
- **Risks:** see 2.3: the format leaks the classic grammar (`tasks`), all 51 story files use it, and it runs only on
  the client.

### 1.4 The acts bus: a closed vocabulary of world triggers

- **System:** questline acts.
- **Files:** `src/systems/questlines/qlActs.js`, `src/quests/actions.js`.
- **Evidence:** `ACT_KINDS` lists the world acts (`fish-caught`, `raid-repelled`, `star-taken`, legend acts, and so
  on) and `ACT_IDS` freezes them (`qlActs.js`); `noteAct(kind, n)` refuses an unknown act and fans out to
  `hearActs` listeners; `hearQuestAct` counts acts into every running quest file's `qs.acts` (`actions.js:247-252`);
  `QsWhen` reads `act <kind> <n>` relative to the count when the stage began (`actions.js:221-225`). The code that
  says each act is listed in card `questlines-script-authoring`.
- **Impact for Storyforge:** "When the player does X in the world" triggers exist as a named, closed list with one
  emitter API.
- **Recommendation:** Storyforge world triggers subscribe through `hearActs`; new world triggers are added to
  `ACT_KINDS`, not invented per adventure.
- **Risks:** acts are said by the client. Only questline end claims check them against server receipts (1.6).

### 1.5 Shared moments: world-scoped state with first-set-wins

- **System:** shared moments.
- **Files:** `src/quests/momentLaw.js`, `src/quests/moments.js`, `src/quests/momentDoor.js`,
  `server-account/src/moments.js`, `server-account/src/routes/momentRoutes.js`, migration 0258.
- **Evidence:** a key of two to four dotted words, a value of up to 64 characters (`momentLaw.js:72-80`); the account
  service inserts or ignores, so the first set stands and a later setter learns the standing value
  (`moments.js:18-31`); quest files read `when moment` and set with the `moment` effect, which names the stage to take
  when the moment is already set (`actions.js:125-150`, `questLaw.js:207-213`). Staff list and clear them with an
  audit row (card `quest-files-moments`). `node --test tools/worldMoments.test.mjs`: 8 tests, 8 pass.
- **Impact for Storyforge:** a durable, server-held, world-visible flag store with a staff view: the natural
  "official world state" read path.
- **Recommendation:** Storyforge conditions read moments; writes go through an allow-list (section 4).
- **Risks:** any signed-in session may set any well-formed key: `momentRoutes.js:11-15` forwards every POST to
  `setMoment`, which checks only key and value shape (`moments.js:21`). Nothing ties a key to a quest file or a
  stage. This contradicts "official world state read-only except approved paths".

### 1.6 Witnessed claims and signed receipts: server proof that something happened

- **System:** questline claims, world-event receipts, spawn grants.
- **Files:** `server-account/src/questlines.js`, `src/net/questlineClaims.js`, `src/net/*Receipt.js`,
  `src/net/grantLaw.js`, `server/src/index.js`.
- **Evidence:** `/v1/ql/claim` settles an end step only when a receipt row (`gate_kills`, `eg_redoubts`, `sd_kills`,
  `serpent_kills`, `stars_held`, `ketch_voyages`) falls inside the line's window, in step order (card
  `questlines-service-claims-titles-and-weir-key`; route `/v1/ql/claim` at `server-account/src/routes/playRoutes.js:256`
  per `npm run codex -- routes "ql/"`). Relay encounters mint Ed25519 receipts with disjoint prefixes (`r1`, `e1`,
  `n1`, ...; card `world-events-and-signed-receipts`). Spawn grants sign enemy spawns on the relay (card
  `spawn-grants-overview`).
- **Impact for Storyforge:** the pattern for verifying triggers that matter ("the encounter was cleared", "the boss
  fell") without trusting the client.
- **Recommendation:** Storyforge encounter triggers that pay rewards consume a relay receipt or grant record, as
  questline claims do.
- **Risks:** each existing receipt kind is bespoke to its event; a Storyforge encounter receipt is new relay work.

### 1.7 Storyteller tools: live scene state on the relay

- **System:** RP storyteller (`/npc`, `/narrate`, `/scene`, `/music`, `/handout`, `/beacon`).
- **Files:** `server/src/social/storyteller.js`, `src/net/storytellerLaw.js`, `src/rp/storyteller/*.js`,
  `server-account/src/storyteller.js` (grants, migration 0248), scene beacons (migration 0249).
- **Evidence:** the relay keeps a room's scene note and music under storage key `story:here` with an expiry
  (`storyteller.js:12-37`; `npm run codex -- schema story` lists that room key); only a storyteller may speak,
  checked from the token's glyphs or a timed `sy` grant (`storytellerLaw.js:15-16`, `storyteller.js:70`).
- **Impact for Storyforge:** "live director sessions" already have a relay-side right check, room-scoped kept state
  and a staff-lent grant with an audit row.
- **Recommendation:** Storyforge scene scope and director actions live on the relay Room in the same way
  (room storage key, token right, rate meter), not in the account service.
- **Risks:** the storyteller state is free text; it has no structured variables a condition could read.

### 1.8 Dialogue and talk

- **System:** quest-file conversations, POI dialogues, group talk, classic town talk.
- **Files:** `src/quests/talkDoor.js`, `src/quests/talkEnv.js`, `src/quests/groupTalk.js`,
  `src/ui/conversation/conversationWindow.js`, `src/ui/poiDmPanel.js`, `src/talk/townTalk.js`, `src/talk/talk.js`.
- **Evidence:**
  - The talk door is wired by one call where an NPC is clicked (`worldModes.js:3176`, `:4670`, `:6198`):
    `questTalkFirst` opens the quest conversation if the clicked NPC is a speaker in the current stage, with
    Daggerfall's talk one reply away (`talkDoor.js:50-58`).
  - Two dialogue windows exist: `conversationWindow.js` (111 lines) consumes a `conv` object with `line()`,
    `replies()`, `pick(i)`, `done`, `close()` (`conversationWindow.js:39-55`, `:90`), opened from `talkEnv.js:44-50`;
    `poiDmPanel.js` (109 lines) has its own `dialogue(name, line, options, onPick, onClose)` (`poiDmPanel.js:40-46`).
  - Group talk: one shared window for a party; a reply marked `party` needs every joined member's agreement; a silent
    member takes the neutral reply after `CONVERSATION_WAIT_S = 30` (card `quest-files-party`,
    `questLaw.js:61-64`).
  - Town talk is Daggerfall's topic tree, where-is and rumours (`townTalk.js:1-2`, imports of `topicTree.js` and
    `talkTopics.js`), not authored branching dialogue.
- **Impact for Storyforge:** branching dialogue, gates, party consensus and the click entry point exist.
- **Recommendation:** Storyforge dialogue produces the `conv` interface and opens `conversationWindow.js`; the POI
  panel's dialogue moves to the same window. Entry stays the talk door.
- **Risks:** a third dialogue window would break the one-window rule in `CLAUDE.md` and `docs/UI.md`.

### 1.9 Interactions and triggers in the world

- **System:** POI interactives, classic quest clicks, activation.
- **Files:** `src/poi/poiDmCore.js`, `src/poi/poiDmRuntime.js`, `src/systems/quest/resourceBehaviour.js`,
  `src/systems/quest/questClickFirst.js`, `src/player/activate.js`.
- **Evidence:** POI interactive kinds `chest, door, switch, quest_object, trigger` with states
  (`poiLawV2.js:59-66`), handled by `useInteractive` (`poiDmCore.js:398-422`); a `stateVar` lets a kept variable drive
  an interactive's state for everyone (`followKeptStates`, `poiDmCore.js:427-438`; the law requires a `character` or
  `poi_global` string variable, `poiLawV2.js:398-401`). Classic quest resources take clicks through
  `QuestResourceBehaviour.doClick` and tick the machine at once (`questClickFirst.js:1-10`). Reach constants come from
  `activate.js:11-22`.
- **Impact for Storyforge:** interactable objects, area triggers and NPC triggers exist for placed content.
- **Recommendation:** Storyforge places its triggers through the POI host (instances are in the WORLD audit's scope).
- **Risks:** all triggers are detected on the client.

### 1.10 Staff events, live events, mod quests

- **Staff events** (`server-account/src/staffEvents.js`, `server/src/staffEvents.js`): an admin-staged invasion is a
  signed `sevent` order pushed to the relay hub and recorded in `staff_events` (card `staff-events-overview`). It is
  an encounter director, not a narrative format; its signed-order pattern suits director-triggered encounters.
- **Live events** (`/event`): a frozen, append-only name list `LIVE_EVENTS = ["dread", "sunbaby"]` relayed as
  `{ kind, at }` (card `live-events-word-gate-overview`). A pattern for closed, staff-only world beats.
- **DFU mod quest scripts** become quest files through the translator, proven by round trip, switched by
  `quests.<mod>` (card `quest-files-translator`). There is no separate mod quest format to reconcile.
- **Player festivals** (`src/net/playerFestivalLaw.js`, `server-account/src/playerFestival.js`) are a hosted social
  buff, not a narrative format.

## 2. Extend the classic quest machine, or a small runtime beside it

### 2.1 What is classic-script-specific and client-bound

- **System:** classic quest machine (`src/systems/quest/`).
- **Evidence:**
  - Vocabulary: 82 action templates in `src/systems/quest/actions.js` (3087 lines), plus 4 in
    `questActionsExtension.js`, 6 questline, 5 vampire, 4 legend, 7 quest-file templates
    (`grep -c "static typeName"`). The grammar is DFU QBN text matched by regex patterns.
  - World coupling: `place.js` imports the text layer, map and block formats, layout pins, Cromwark settlements,
    wild zones and world data replacement (`place.js:4-25`); `person.js` imports factions, races, guild services and
    talk topics (`person.js:4-21`). Building addresses are checked against the game's maps with `ARENA2_PATH`
    (card `quest-files-law`).
  - No server runs it: `grep -rln "src/systems/quest/\|src/quests/" server server-account` returns only
    `server-account/src/moments.js`, which imports `momentLaw.js` alone.
  - State: per character, inside the client save (`snapshotPlayer` `quest` field, `save.js:152-153`;
    `composeSessionState` takes `questBridge.snapshot()`, `save.js:697`).
  - Content delivery: quest files are bundled through a generated static list (`src/quests/index.js:50-66`,
    `fileList.js`) and need `node tools/questFileList.mjs` and a client release; a running quest keeps its parsed
    actions in the save, so a changed file does not change a running copy (card `quest-files-compile`).
- **Impact for Storyforge:** player-authored content needs runtime delivery, server re-evaluation and new scopes;
  none of these fit the machine without bundling the world into a Worker.
- **Recommendation:** leave the classic machine as the runner of classic, mod, questline and hand-written quests.
- **Risks:** none from leaving it; extending it would put a 3000-line, world-coupled grammar at the centre of
  player authoring.

### 2.2 What is deterministic

- **Evidence:** the machine runs in Node with tables loaded and an injected clock (`fileMachine`,
  `tools/fixtures/quests/nodeQuests.mjs:19-28`). Its rolls are injectable but default to `Math.random`
  (`quest.js:60`, `actions.js:353`, `:1228`, `:1925`, `place.js:166`, `person.js:230`). Shared copies use a seeded
  draw (`sharedPickRoll`, card `quest-share-shape-pause-hooks-and-rest-sync`). Quest-file skill gates are seeded
  (`conversation.js:86`). The POI core uses no randomness at all (1.1).
- **Impact:** determinism is achievable in the classic machine only by injecting rolls everywhere; the POI core is
  deterministic by construction.

### 2.3 The story format still leaks the classic grammar

- **Evidence:** a stage may carry `tasks` whose lines are emitted verbatim (`compile.js:141`, `:159`); cast entries
  are classic resource tails such as `'group Resident2 female local'`, `'is 2 Thief'`, `'gold range 200 to 400'`
  (`questLaw.js:9-13`); the `fight` effect compiles to a classic `create foe` line (`compile.js:63`).
  `grep -l "tasks" src/quests/files/{FERRY01,LG*,RQ*}.js | wc -l` returns 51: every story file uses the escape
  hatch (FERRY01 places its lantern and spawns its thieves through `tasks`).
- **Impact for Storyforge:** the quest-file law is not a closed vocabulary. Bounding it for players would mean
  white-listing classic script lines, which is the "arbitrary code" the brief excludes.
- **Recommendation:** borrow the story format's authoring shape and checks, not its execution path.

### 2.4 Conclusion

The classic machine should not become the shared runtime, and Storyforge should not add a third grammar beside quest
files and POI logic. The recommended shape is:

1. **One narrative core**, generalized from `poiDmCore.js`: triggers, conditions, actions, variables, limits, log,
   injected clock and rolls. POIs keep using it; Storyforge adventures, encounters and director beats use it.
2. **Scopes added to its variable model:** `scene` (relay room, like `instance`), `run` (adventure run),
   `campaign`, `character`, plus read-only world bindings. Server-kept scopes extend `persists`
   (`poiDmCore.js:52`) and `readsOnlyKept` (`poiTrade.js:169`).
3. **Authoring checks borrowed from quest files:** stage and node reachability, dead ends, moment fallbacks, seeded
   gates (`questLaw.js:280-294`, `conversation.js:26-37`).
4. **Shared actions through adapters**, each an existing system: dialogue through `conversationWindow.js`;
   encounters through the POI encounter host and relay grants; world flags through moments (allow-listed); world
   triggers through `hearActs`; rewards through the POI settlement path.
5. **Classic quests interoperate read-only**, the way the questlines layer observes the machine without being
   imported by it (`BINDING_KINDS`, `qlLaw.js:22`; card `questlines-arc-overview`): a Storyforge condition may read
   `started` / `ended` / `success` of a named quest; starting a classic quest is at most an allow-listed action.

## 3. Authority

### 3.1 What is validated server-side today

| State | Where it lives | Server check | Evidence |
|---|---|---|---|
| Classic and quest-file progress (`quest.qs`, tasks, resources) | client save, realm checkpoint in R2 | none; this server stores checkpoints as sent | `save.js:152-153`, `:697`; `JUDGE_OFF = "on"` (`selfhost/accounts.toml:15`), meaning "stores a realm checkpoint as sent, without the item, ledger, wealth budget, or census checks" (`server-account/src/bunnyfall.js:3`) |
| Quest rewards (gold, items) | client save | none | `GivePc` pays through `hooks.addGold` (`src/systems/quest/actions.js:1310-1317`) |
| Dialogue position, gate rolls, choices | `quest.qs.convo`, `choices` | none | `conversation.js:84-87`, `questState.js:8-13` |
| Party objective credit and group choices | relay `qf` frame | rate meter and party membership only | `server/src/message/frames/qf.js:4-18` |
| Shared quest copies | relay `quest` frame | rate and byte meters, party membership; content is checked on the receiving client | `server/src/message/frames/quest.js:3-24`; `receiveSharedQuest` dry run (card `online-coop-party-quest-trade-and-ally-cast`) |
| Staff `/quest <slug>` | client | the service is asked whether the caller is staff, then the quest starts locally | `src/tools/staffCommandsHost.js:44-49`, `src/quests/staffQuest.js:21-34` |
| Shared moments | D1 `world_moments` | key and value shape; first set wins | `moments.js:18-31`, `momentRoutes.js:11-15` |
| Questline end steps, titles, Weir Key | D1 `ql_steps`, `players` | witnessed receipts in window and order | `server-account/src/questlines.js`; card `questlines-service-claims-titles-and-weir-key` |
| POI event and trade results, `character` and `poi_global` variables | D1 `poi_state_vars`, `poi_trade_claims`, `poi_txn_log`; realm record | condition re-evaluated on kept state, goods on the stored save, limits, txn replay; trigger not checked | 1.2 |
| Storyteller speech and scene note | relay room storage | storyteller right from token | `storytellerLaw.js:15-16`, `storyteller.js:70` |

No dialogue state is validated anywhere, and no quest stage transition is known to any server.

### 3.2 What server validation would need

- **Account service, for durable Remember and consequential Then.** `run`, `campaign` and `character` variables,
  limits and rewards settle as POI events do: the approved document loaded by id and revision, conditions evaluated
  with the shared pure core imported from `src/`, writes and goods in one `prepareRealmRecord` batch with a guard on
  shared reads, a `txnId` receipt, and a result row. New routes go into `ROUTES` in
  `server-account/src/service.js` and a handler in `index.js` (checked by `node tools/routesCheck.mjs`). The
  imported law must stay under `src/` and Worker-safe (card `poi-runtime-and-world-builder`, invariant on
  `poiTradeLaw.js`).
- **Relay Room, for scene state, director sessions and witnessed triggers.** Scene variables and director commands
  follow the storyteller pattern (room storage key, token right, rate meters). Triggers that pay (encounter cleared,
  area held) are proven by relay records: spawn grants and a receipt the account service verifies, as `/v1/ql/claim`
  and the world-event claims do.
- **Document approval.** Only approved revisions run with consequences, as POIs stream only `poi_docs.live_rev`
  (card `poi-editor-and-approvals-overview`) and settlement refuses a revision that is not live (`liveDoc`,
  `poiTrade.js:40-46`).
- **Authority classes per action.** Cosmetic actions (`say`, dialogue moves, `set_state` on a scene object) can stay
  client-side; anything that changes kept state, inventory, gold, standing or world flags must be service-settled;
  triggers that unlock rewards must be relay-witnessed. The POI core already separates the second group
  (`needsService`, `poiDmCore.js:220-224`).

## 4. Missing prerequisites and architectural changes

1. **Scopes.** `POI_VAR_SCOPES` has `event`, `instance`, `character`, `poi_global` (`poiLawV2.js:68`). There is no
   adventure-run or campaign identity, and no table keyed by them. Needed: run and campaign ids (minted and owned on
   the account service), a scope table of the `poi_state_vars` shape keyed by document, scope id and variable, and
   the rule for which scopes the server keeps.
2. **Official world state as read-only bindings with approved write paths.** Moments are world-writable by any
   session (1.5). Needed: a closed list of world readings (moments, game time, region, faction standing, classic
   quest status), and an allow-list naming which approved documents may set which moment keys, checked on the
   service.
3. **Trigger proof.** The server does not verify any narrative trigger today (1.2, 3.1). Each trigger kind needs an
   authority class and, where it pays, a relay-witnessed record.
4. **Runtime delivery and revision pinning.** Quest files ship in the bundle (2.1). Storyforge documents must stream
   like POIs (`/v1/poi/live` with ETag, card `poi-runtime-and-world-builder`) and a run must pin its revision, so an
   edit never changes a run in progress.
5. **Exported validators.** The POI condition and action checks are closures inside `poiV2Problems`, which needs a
   kit from `poiDocProblems`: calling `poiV2Problems(raw)` directly throws "Cannot destructure property 'say' of
   'kit'" (probe run during this audit). Reusing them for Storyforge documents requires lifting `condition` and
   `action` to exported functions with unchanged output, covered by the existing `tools/poiLaw.test.mjs` and
   `tools/poiEditV2.test.mjs`.
6. **Separate logic from world simulation in the POI core.** Walkers and routes (`poiDmCore.js:515-568`) and the
   trigger, condition and action engine share one module and one `dm` object. A narrative core module with the
   engine alone, re-exported by `poiDmCore.js`, keeps POIs working and gives Storyforge the engine without the POI
   world.
7. **One dialogue window.** Two exist (1.8). Unify on `conversationWindow.js` before Storyforge dialogue lands.
8. **Server-side run log.** The `dm.log` is client memory; the server keeps only settled results in `poi_txn_log`.
   An auditable run needs a run log table (append-only rows of trigger, branch and settled actions), readable from
   the staff panel like the moments page.
9. **Reward bounds for player authors.** POI gifts are minted with `GIVE_MAX` and `mintGift` rules (card
   `poi-runtime-and-world-builder`); player-authored rewards need budgets per adventure. This is owned by the
   social and economy audit but blocks any `give_*` action for players.
10. **Shared seeded roll.** `seededRoll` and `gateChance` live in `src/quests/conversation.js`, which imports the
    quest machine's `Symbol`; a pure home for them is needed before the server imports them.
11. **Host budget.** `node tools/worldBudgetCheck.mjs` reports `src/scenes/worldModes.js` at 14772 of 14832
    non-empty lines; Storyforge wiring goes in a dedicated module installed by `bootWorld`, not into the hosts.

## 5. Smallest independently verifiable first step

**Step: a Storyforge scope layer over the existing POI logic core, pure and Node-tested, with no wiring into the game
or the services.**

Files to add:

- `src/storyforge/narrativeScopes.js` (pure): the Storyforge scope list (`scene`, `run`, `campaign`, `character`)
  and read-only world bindings; `scopeIdOf(variable, ids)` producing keys in the `poi_state_vars` form (`char:<id>`,
  `run:<id>`, `camp:<id>`; scene kept in memory like `instance`); `keptByService(variable)` and
  `readsOnlyKept(doc, condition)` analogues of `persists` and `poiTrade.js:169`; `writeAllowed(variable, ids, allow)`
  refusing writes to world bindings except allow-listed moment keys (`momentKeyOk` from
  `src/quests/momentLaw.js`).
- `src/storyforge/narrativeRun.js` (pure): `createRun(doc, { values, ids, now, seed })` builds a `dm` with
  `createDm`, fires triggers with `fire`, advances time with `advance`, and returns `{ writes, log }` with writes
  grouped by scope id, using only `poiDmCore.js` exports (`createDm`, `fire`, `runEvent`, `advance`, `evalWhen`,
  `varsRead`, `needsService`, `claimRule`, `eventRule`). World triggers are accepted only from `ACT_IDS`
  (`src/systems/questlines/qlActs.js`). Rolls use `seededRoll` and `gateChance` from `src/quests/conversation.js`.
- `tools/storyforgeNarrative.test.mjs` (`node --test`):
  - the same document, values, clock and seed give an identical log and identical writes (determinism);
  - writes land in the right scope ids, and a `run` write never touches `character` state;
  - a write to a world binding outside the allow-list is refused and logged;
  - a chain of `trigger_event` stops at `EVENT_DEPTH_MAX` (16);
  - a condition reading `scene` state is reported as not judgeable by the service, as `poi-var-scope` is today;
  - the branch the run takes equals `evalWhen` on the kept values alone, the check the server would make.

Why this step: it proves, without touching working code, that the POI engine can be the shared runtime under the four
Storyforge scopes, and it fixes the contract the later server route needs (which writes the service settles, which
reads it can judge). Next steps, each verifiable on its own: lift the POI condition and action validators to exports
(4.5); split the engine out of `poiDmCore.js` behind its existing exports (4.6); add a settlement route modelled on
`eventClaimPoi` with a scope table migration (3.2); add relay-witnessed encounter triggers (1.6).
