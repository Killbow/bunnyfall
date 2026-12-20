# SF-WORLD audit: world, networking, instances and persistence for Storyforge

Audit of `main` at `352e24778b` (2026-12-14). Read-only: no code was changed. Scope: the relay `Room` model, existing
instance-like constructs, entering and leaving places, who owns foes and NPCs, persistence (client saves, account
service D1, relay storage), and anchor-like placement. Every claim cites a file and line or a command and its output.
Claims not checked in a running game are marked **unverified**.

Method: `npm run codex -- cards|card|schema|routes` (the codex MCP server was down), the cards in `tools/codex/cards/`,
grep, and one throwaway node probe kept outside the repository (described in 1.1). `node --test tools/royalRelay.test.mjs`
was run to confirm the relay test harness works (25 pass, 0 fail).

Storyforge model under audit: (a) the persistent shared world, (b) adventure anchors in it, (c) isolated adventure
instances holding creator-configured NPCs, encounters, objects and narrative state, with several transitions between
the world and instances in one adventure.

---

## Summary

- The relay already runs one Durable Object per room key and will hand **any** well-formed key that has no recognised
  prefix to a plain `Room` (probe in 1.1). Such a room carries presence, local chat and storyteller frames, but no
  shared world memory, enemy stream, doors/levers, loot or hits, and **no admission control**.
- Location separation is not isolation. Public dungeon and interior rooms are keyed by map id alone, and the relay never
  checks that a client is at the place it names (1.2). The old owner/epoch quest instances were retired (`ONLINE-PUBLIC`).
- Admission-controlled rooms do exist (`owned:`, `eg:`, `sd:`, `kt:`, private arena sessions, gate courts), each built
  for one feature. Elite Breach (`eg:`) is the closest template: a synthetic level, its own room prefix, a short-lived
  signed admission order from the account service, a relay-run brain, and signed receipts (2.2).
- Entities are simulated by clients: the eldest live socket (the seat) in a dungeon, the spawner's owner in an outdoor
  cell. Quest and World Builder (POI) encounter foes and NPCs are not networked at all; each client runs its own copy
  (1.6). Relay-run "brains" exist only for named endgame encounters, and their outcomes pay through signed receipts.
- On this server the account service stores saves but does not judge them (`JUDGE_OFF = "on"`), so the client is
  authoritative over its own save; only service-settled acts (POI trades and events, receipts) are checked (1.5).
- The World Builder (POI) store is the strongest base for authored, versioned content: revisions, approval, content
  hashed assets, a DM runtime (NPCs, dialogue, encounters, variables, events, trades) and service settlement. It places
  content only at exterior map pixels, runs locally on each client, and settles only against the **current** live
  revision, which would break any run in progress when a creator publishes (3.2).
- Hybrid instances are feasible as additive work (a new room kind, an admission order, a run registry, pinned
  revisions). Nothing found requires a destructive migration or replacing the networking. Decisions that need the
  owner are listed in 4.9.

---

## 1. Is the hybrid instance architecture feasible today? Isolation, leaks, authority

### 1.1 Room routing admits any well-formed key

- **System:** relay Worker entry and room selection.
- **Files:** `server/src/worker/entry.js:27-44`, `src/net/wire.js:1096-1100` (`roomOf`, `isRoomKey`),
  `server/src/relayScale.js:82-93` (`askRoom`), `server/src/room/doors.js` (final branch, socket accept).
- **Evidence:** `roomOf` accepts `/room/<[A-Za-z0-9_.,:+-]{1,80}>` (`wire.js:1097`). `entry.js` refuses only keys with a
  known prefix that fails its own validator (`chat:`, `owned:`, `gate:`, `siege:`, `royal:`, `arena:`, `sd:`, `eg:`,
  `kt:`, coarse cell nodes) and passes everything else to `askRoom` (`entry.js:44`). A node probe that imported
  `entry.js` with a fake `ROOMS` namespace (no Room code ran) printed:

  ```
  adv:run-abc123                                   200
  story:x                                          200
  town:m123                                        200
  dungeon:m123                                     200
  dungeon:m123.i0011223344556677.deadbeef          200
  owned:abc                                        404 no such private room
  eg:zz                                            404 no such room
  chat:nope                                        404 no such room
  interior:m5.7                                    200
  reached a Room object: ["adv:run-abc123","story:x","town:m123","dungeon:m123","dungeon:m123.i0011223344556677.deadbeef","interior:m5.7"]
  ```

  The frames such a room supports follow from each frame's room-kind gate (grep of `server/src/message/frames/*.js`):
  `world` and `act` need `isWorldRoom`; `foes` and `hit` need a world or cell room; `own` needs a world room; `party`,
  `quest`, `amap`, `trade` and other social frames need the social hub. `chat` (local), `story`, `roll`, `narrate`,
  `say` and poses carry no kind gate.
- **Impact for Storyforge:** a client can open an instance-like room under a new prefix today with no relay change. It
  would show other members and carry local chat and storyteller lines, but no shared doors, loot, enemies or hits, and
  anyone who knows or guesses the key can join.
- **Recommendation:** give instances their own prefix with a validator in `entry.js`, an admission check in
  `helloFrame` (`server/src/message/frames/hello.js`), and an explicit decision on which world-room capabilities the
  prefix gets (see 4.1).
- **Risks:** a guessable run id is a joinable instance. Widening `isWorldRoom` changes both ends at once, because
  `wire.js` is shared by the client and the relay.

### 1.2 Location separation is not isolation

- **System:** public place rooms (`ONLINE-PUBLIC`).
- **Files:** `src/net/online.js:343-354` (`roomKeyFor`), `src/net/wire.js:465-470` (`WORLD_ROOM`),
  `server/src/message/frames/hello.js:43`, card `instances-retired-public-place-rooms`.
- **Evidence:** `roomKeyFor` mints `dungeon:m<id>[.m|.s]` and `interior:m<id>.<key>` with the comment "ONLINE-PUBLIC: a
  dungeon or a building has one public room - no owner/epoch instance beside it" (`online.js:350`). `WORLD_ROOM` admits
  only those two shapes (`wire.js:469`). `helloFrame` verifies the identity token (`hello.js:43`) and then applies
  admission only for `owned:`, royal caravan, gate, `sd:`, `eg:`, `kt:`, arena floor and battle rooms (`hello.js:50-82`);
  nothing compares the room key with where the player is. The card records that owner/epoch instance rooms, door
  popups and per-quest admission were removed, and warns not to compose `instanceRoomOf` into `roomKeyFor`.
- **Impact for Storyforge:** putting an adventure inside an existing dungeon or building would share that place's room
  with every other player there, including its world memory, acts, layout enemies and loot claims. Being "somewhere
  else" in the world is a client choice, not a relay guarantee.
- **Recommendation:** never host an instance on a public `dungeon:` or `interior:` key. Use a distinct key whose
  admission the relay enforces.
- **Risks:** reviving the retired owner/epoch keys reverses a recorded design decision (owner approval, 4.9).

### 1.3 Admission-controlled rooms that already exist

- **System:** per-feature admission.
- **Files and evidence:**
  - `owned:` personal interiors: owner digest or staff only (`src/net/privateInterior.js:49-53`, called at
    `hello.js:50`). Per character, so no guests.
  - `eg:` Elite Breach: the hello requires the company's breach (`server/src/world/eg.js:235-241`), then the `in` word
    carries a 60-second order of kind `egadmit` minted by the account service (`server-account/src/eg.js:181`) and
    verified by the relay (`eg.js:265`; `ORDER_KINDS`, `ORDER_TTL_S = 60` at `src/net/identityToken.js:227-228`).
  - `sd:` Shattered Hour: realm roster, seat caps, fallen list (`server/src/world/sd.js:172-197`, `hello.js:57-62`).
  - `kt:` Sky-Ketch: staff, owner digest, then party via the hub "kin door" (`server/src/world/wdun.js:118`,
    card `instance-owner-digest-and-party-kin-door`).
  - Private arena sessions: membership checked even for room chat (`server/src/social/chatLines.js:52-53`).
- **Impact for Storyforge:** the relay has three working admission styles (token-derived owner digest, signed
  short-lived order from the account service, party membership asked of the hub). Each is hard-wired to its feature.
- **Recommendation:** reuse the signed-order style for instances: the account service knows the run and its roster,
  the relay verifies with the key it already holds.
- **Risks:** parties live only in relay hub storage (`party:<id>`, `server/src/room/keys.js:30`; no D1 table found by
  `npm run codex -- schema party`), so the account service cannot mint a party-scoped order without its own roster.

### 1.4 Entity authority: client-simulated, relay-bounded

- **System:** dungeon seat, cell spawner ownership, hits, spawn grants.
- **Files:** `server/src/message/dispatch.js:46`, `server/src/message/frames/world.js:7`,
  `server/src/message/frames/act.js:6`, `src/net/wire.js:1164-1167`, `server/src/room/foes.js` (`_foesSend`,
  `_hitFunnel`), `server/src/world/grant.js` (`_grantStripped`, `_foesBounded`), `selfhost/relay.toml`,
  `src/net/relayCfg.js:69-74`.
- **Evidence:** in a world room only the seat (`_hostOf()`) may send `world` and `foes`; a frame from anyone else is
  junked (`dispatch.js:46`, `world.js:7`). Any authenticated peer may send `act`, and the relay fans its `data` without
  checking its contents: `parseClient` requires only a non-array object for `foes`, `hit`, `act` and `own`
  (`wire.js:1164-1167`). Hits go to the enemy's owner client (`_hitFunnel` sends to `tws`). The relay bounds enemy stat
  records (`_foesBounded` through `foeStatsRefusal`) and strips ungranted enemies only when `grantStrip` is `on`.
  `selfhost/relay.toml` sets `PEER_BLOWS = "measure"` and no `GRANT_MODE` or `GRANT_STRIP`; values can also be set at
  runtime in hub storage (`relayCfgValue`, `relayCfg.js:69-74`), which this audit cannot see. **unverified**: the live
  runtime values.
- **Impact for Storyforge:** combat inside an instance, if built on world-room frames, would be simulated by one member's
  client and trusted. Kills, deaths and encounter completion would be client claims.
- **Recommendation:** accept client simulation for moment-to-moment combat (the rest of the game works this way), and
  make anything that pays rewards or changes shared narrative state a service-settled or relay-signed act (1.5, 4.5).
- **Risks:** a modified client can complete encounters at will; on a friends' server this matches the existing trust
  level (1.5) but should be a stated owner decision.

### 1.5 Where authoritative outcomes exist today

- **System:** relay brains and signed receipts; realm saves.
- **Files:** relay brains imported by `server/src/world/gate.js:3`, `sd.js`, `sdFight.js`, `eg.js`, `ketch.js`,
  `serpent.js`, `mine.js`, `mineWidow.js`, `server/src/games/arena.js`, `server/src/pvp/siege.js`; receipt minting at
  `server/src/world/sdFight.js:131`; redemption route `/v1/sd/claim` in `server-account/src/service.js:311`;
  `selfhost/accounts.toml:14-15`; `server-account/src/bunnyfall.js:5-8`; card `realm-saves-and-mod-save-hooks`.
- **Evidence:** `gateBrain.js` defines boss position, speed and reach (`COURT_CENTRE`, `BOSS_SPEED`), and the gate part
  ticks it on the room alarm (`gate.js:66`). The Shattered Hour mints `h1` receipts per fighter on the relay
  (`sdFight.js:131`) that the account service redeems. Realm saves are stored by the service with a lease and `seq + 1`,
  but `selfhost/accounts.toml:15` sets `JUDGE_OFF = "on"` ("no anti-cheat on a friends' server - saves are stored, never
  judged") and `bunnyfall.js:8` reads it.
- **Impact for Storyforge:** two proven paths for trustworthy outcomes: (1) a relay brain owns the encounter and signs a
  receipt, (2) the account service settles a declared act against the stored save (POI trades and events, 3.2).
  Everything else a client writes into its save is accepted.
- **Recommendation:** for Storyforge rewards and campaign flags use path (2) first (cheaper, already generic through the
  POI settlement code); keep path (1) for special encounters only.
- **Risks:** a relay brain per creator encounter does not scale to arbitrary authored content; brains are hand-written
  per feature.

### 1.6 Quest, POI and creator entities are local per client

- **System:** private quest foes, POI DM runtime.
- **Files:** `src/characters/exteriorFoes.js:549`, `:688`, `:1559-1560`; `src/poi/poiDmRuntime.js:193`;
  `src/poi/poiHostWorld.js:48`; card `online-coop-shared-dungeon-and-interior-rooms` ("Quest spawns, summons, and dropped
  piles stay local to their owner").
- **Evidence:** "Private quest enemies and placed ones with no site never ride; each client stands its own"
  (`exteriorFoes.js:1559-1560`). Targeting for placed foes without a site excludes peers (`exteriorFoes.js:688`). POI
  encounter foes are spawned `placed: true, transient: true` with no site (`poiDmRuntime.js:193`). `grep -c
  "relay\|online\|send("` returns 0 for `src/poi/poiNpcs.js` and `src/poi/poiDmRuntime.js`. POI variables are kept in
  the browser's own storage (`poiHostWorld.js:48`) unless the service settles them.
- **Impact for Storyforge:** creator NPCs, dialogue, encounters and object states currently "isolate" only by never
  being shared. Two players in the same adventure would each see their own NPCs and fight their own foes; co-op inside an
  adventure does not exist yet.
- **Recommendation:** a networked runtime for instance members is a prerequisite (4.6). Keep the single-player local mode
  as the fallback.
- **Risks:** making POI runtime shared changes assumptions in `poiDmCore.js` (one character's view); the local mode must
  keep working for solo play and offline.

### 1.7 What crosses between groups (leaks)

- **System:** chat routing, party features, room-scoped broadcasts, storyteller state.
- **Files:** `server/src/social/chatLines.js:17-51`, `:52-67`; `server/src/message/frames/narrate.js`;
  `server/src/message/frames/say.js`; `server/src/social/storyteller.js:13`, `:56-57`;
  `server/src/message/frames/trav.js:16`; `server/src/room/hub/who.js`.
- **Evidence:**
  - Local chat goes to sockets of the same room in range (`chatLines.js:64-67`). Party, guild and whisper lines go
    through the social hub to members wherever they are (`chatLines.js:17-51`), by design.
  - `/dm` narration and the developer `red` line fan to every socket in the sender's room only (`narrate.js`, `say.js`).
  - Storyteller scene notes and music are stored per room under `story:here` for `STORY_KEEP_MS` (6 h,
    `src/net/storytellerLaw.js:27`; `storyteller.js:13`). Storyteller frames are refused only in chat rooms
    (`storyteller.js:56-57`).
  - Party travel (`trav`, with map pixel `p`) and party automap merge (`amap`, social hub) share position and maps with
    party members.
  - The hub `find` list carries names and badges, not rooms (`who.js`).
- **Impact for Storyforge:** with a distinct instance key, room-scoped state (local chat, narration, scene notes, world
  memory) stays inside the instance. Party chat, party travel marks and automap merge cross the boundary to party
  members, which suits group adventures but reveals an instance's existence and layout to party members outside it.
  If an instance reused a public key, every room-scoped item above would leak to strangers in that place.
- **Recommendation:** keep instances on their own keys; decide whether `amap` merge should skip instance maps.
- **Risks:** low; the hub does not publish room membership.

### 1.8 Verdict for question 1

The hybrid model is feasible as an extension of the existing room engine, not as configuration of what is there. The
relay can host an instance room per run (one Durable Object per key, storage per room, alarm per room). Missing today:
admission for a new prefix, the world-room capabilities for it, a networked runtime for creator entities, and
authoritative settlement tied to a run. Entities are client-owned everywhere except hand-built relay brains.

---

## 2. Which existing constructs can host instances and anchors

### 2.1 Public dungeon and interior rooms

- **System:** `dungeon:` and `interior:` world rooms.
- **Files:** `src/net/wire.js:469`, card `online-coop-shared-dungeon-and-interior-rooms`, `server/src/room/store.js:9-14`.
- **Evidence:** chunked world memory kept 30 days (`WORLD_TTL_MS`, `wire.js:197-198`), seat failover, loot claim
  judging, respawn timers.
- **Impact for Storyforge:** suitable as **anchor surroundings** (an entrance inside a classic dungeon) but not as
  instances (1.2).
- **Recommendation:** use only for anchors; the transition into the instance swaps the room key.
- **Risks:** an anchor that changes world memory in a public room changes it for everyone.

### 2.2 Elite Breach (`eg:`): the closest instance template

- **System:** Elite Breach halls.
- **Files:** `src/world/eliteGates/egHall.js:34` (`egHallLocation`), `src/scenes/worldModes.js:13702` (`roomIdentity`
  kind `eg`), `src/net/onlineWorld.js:1707-1725` (key choice by kind), `src/net/eliteGates/egLaw.js:33-34`,
  `server/src/world/eg.js:235-265`, `server-account/src/eg.js:181`.
- **Evidence:** a synthetic dungeon location built by `egHallLocation`, its own `roomIdentity` kind, its own key
  `eg:<b>`, a hello gate, a signed `egadmit` order per player, a relay brain and receipts.
- **Impact for Storyforge:** every layer an instance needs exists here once, for one feature: synthetic geometry,
  distinct key, admission, relay state, rewards.
- **Recommendation:** model the instance kind on this path (a `roomIdentity` kind, a key builder in `onlineWorld.js`, a
  hello gate, a signed order) rather than inventing a new transport.
- **Risks:** `eg` is tied to one breach at a time and to company membership (`eg.js:239`); copying it whole would bring
  feature-specific rules.

### 2.3 Synthetic map-id lanes

- **System:** synthetic dungeon rooms that still match `WORLD_ROOM`.
- **Files:** `src/net/wire.js:2692-2698` (sea vault lanes `0xe7`, `0xe8`), `src/net/wire.js:2768-2769` (`WDUN_SALT = 7`,
  `spawnedHallMapId`), `src/net/mine/mineWire.js:6`, `src/net/mine/mineSites.js:6`, `tools/mineWire.test.mjs:11`.
- **Evidence:** mines and spawned halls encode a map pixel into a map id with salt 7 in the top bits; the test asserts
  `MINE_WIRE_SALT === MINE_SALT`. Sea vaults use lanes `0xe7` and `0xe8`. No central registry of lanes was found (the
  pseudo-archive registry `src/world/eliteGates/pseudoArchives.js` is for texture archives only).
- **Impact for Storyforge:** a synthetic map id would give an instance world memory, the enemy stream, acts and loot
  without new relay frames, because the key is a `WORLD_ROOM`. It would not give admission.
- **Recommendation:** do not use this for instances that need isolation; if used for previews, register the lane.
- **Risks:** lane collisions are silent; any client can compute and join the room.

### 2.4 Other admission-gated rooms

- **System:** `owned:` interiors, private arena sessions, Sky-Ketch, mines.
- **Files:** `src/net/privateInterior.js:1-53`; card `arena-relay-rooms-and-private-sessions`;
  `server/src/world/ketch.js`; `server/src/world/mine.js:1-60`.
- **Evidence:** `owned:` is owner-only per character. Arena private sessions use 6-character codes, membership, host
  rules and an 8-hour life. Sky-Ketch admits owner and party through the kin door and is time-bounded
  (`ketchRoomHolds`, `entry.js:37`). A mine keeps its whole state in room storage under `mine`, judged by a pure brain,
  ticked by the room alarm, and turns over weekly (`mine.js:1-5`, `MINE_KEY`, `MINE_TICK_MS`).
- **Impact for Storyforge:** the mine is the model for per-run relay state (pure brain in `src/net/`, storage per room,
  alarm, fan to members). The kin door is the model for party admission without the account service.
- **Recommendation:** borrow the mine's structure for a run's live narrative state, and the kin door for "the party of
  the run owner may enter" as an alternative to an order.
- **Risks:** each of these is wired into `hello.js` by name; a sixth special case grows `helloFrame`, which the guide
  asks to keep small (`docs/GUIDE.md`, "The hosts do not grow").

### 2.5 Storyteller tools

- **System:** live DM tools.
- **Files:** `server/src/social/storyteller.js`, `src/rp/storyteller/`, `src/net/storytellerLaw.js`, migration
  `0249_scene_beacons.sql`, card `rp-storyteller-tools`.
- **Evidence:** NPC lines, narration, sounds and handouts fan by range in the current room; scene note and music kept
  per room for 6 hours; beacons kept in D1 `scene_beacons (px, py, place, text, starts_at, ends_at)`. Rights come from
  the `dm`/`dev` glyph or a signed `sy` claim.
- **Impact for Storyforge:** a ready "storyteller present" layer that works in any non-chat room, including a new
  instance room, with no change.
- **Recommendation:** let instance rooms accept storyteller frames from the run's creator (a run-scoped right) as a
  later step.
- **Risks:** rights today are global, not per room.

### 2.6 World Builder (POI): authored content and anchors in the open world

- **System:** POI store, feed, runtime and settlement.
- **Files:** `server-account/migrations/0116_poi.sql`, `0194_poi_v2_dm.sql`; `server-account/src/poi.js`,
  `poiTrade.js`; `src/poi/poiLaw.js:100`, `:204`, `:339`; `src/poi/poiLawV2.js:3-27`, `:68-97`; cards
  `poi-editor-and-approvals-overview`, `poi-revision-store-and-shelf`, `poi-runtime-and-world-builder`.
- **Evidence:** documents with revisions (`draft`, `submitted`, `approved`, `rejected`, `withdrawn`), approval before
  any player sees them, content-hashed assets, and a DM layer with NPC routes, dialogue, encounters (up to 16, 24 foes
  each), interactives (chest, door, switch, quest object, trigger), variables with scopes `event`, `instance`,
  `character`, `poi_global`, events with triggers and actions such as `start_encounter`, `spawn_npc`, `give_item`
  (`poiLawV2.js:59-97`). Placement is an exterior map pixel only: `place` keys `px, py, x, z, y, ground, r, s`
  (`poiLaw.js:204`, checked at `:100`).
- **Impact for Storyforge:** the authoring language and the review pipeline largely exist. Missing: placement inside
  interiors, dungeons or instances; a shared runtime; run-pinned revisions (3.2).
- **Recommendation:** treat a POI document (or a successor schema) as the unit of published adventure content; add an
  "instance" placement mode rather than a separate store.
- **Risks:** the approval roles are staff lists (`APPROVER_HANDLES`, `BUILDER_HANDLES`); opening authoring to all
  players is a permissions question for the authoring audit.

### 2.7 Anchor precedents in D1

- **System:** player-owned or player-placed things tied to a place.
- **Files and evidence (`npm run codex -- schema <q>`):** `homes (map_id, building_key)` (0010), `board_notes (map_id,
  ..., button, expires_at)` (0026), `letters (to_id, ...)` (0007), `player_festivals (map_id, town, ...)` (0187),
  `fest_offerings (map_id, building_key)` (0140), `camps (px, py, x, y, z, ...)` (0207), `counter_stalls (map_id, px,
  py, x, y, z, yaw, state, ...)` (0252), `scene_beacons (px, py, place, ...)` (0249).
- **Impact for Storyforge:** every anchor kind in the brief has a precedent: door or building (`homes`,
  `fest_offerings`), notice (`board_notes`), letter (`letters`), NPC at an establishment (festival at an innkeeper),
  world prop at a spot (`camps`, `counter_stalls`), map mark (`scene_beacons`).
- **Recommendation:** one `adventure_anchors` table keyed like these (map id plus building key, or map pixel plus local
  position), pointing at a published adventure revision, instead of new columns on each existing table.
- **Risks:** anchors on owned homes or quest sites collide with rules such as card
  `quest-sites-and-homed-reseating`; anchor placement must be checked against them.

### 2.8 Regional slots and rotation

- **System:** deterministic site laws and the Abyss director.
- **Files:** `src/net/mine/mineSites.js`, `src/mods/forts/fortSites.js`, `server/src/world/bossSite.js`,
  `src/net/sdLaw.js`, card `abyss-dungeons-overview`.
- **Evidence:** sites are chosen by pure hash laws shared by both ends; the Abyss director runs one global Hollow
  through phases `risen`, `found`, `fell`, `gone` with a strictly increasing slot counter (`sdslot`).
- **Impact for Storyforge:** "regional slots hosting rotating community content" maps onto a site law (which ruins or
  caves are slots) plus a director (which adventure occupies a slot this week).
- **Recommendation:** compute slots with a pure law in `src/net/`; keep the rotation schedule in D1 so it survives
  relay restarts.
- **Risks:** slots must avoid existing site users (mines, forts, bosses, quest sites); the site laws do not share one
  exclusion list.

### 2.9 Transitions between world and instance

- **System:** mode changes and room key choice.
- **Files:** `src/scenes/worldModes.js:13702-13703` (`roomIdentity`), `src/net/onlineWorld.js:1707-1725`,
  `src/scenes/worldModes.js:8451` (`enterDungeonDoor`), card `world-modes-and-transitions`.
- **Evidence:** the online room follows `roomIdentity()`: `gate`, `sd`, `eg`, `kt`, `arena`, `dungeon`, `interior`
  (with `private`). The door path calls `tryEnterDungeon` directly. Leaving and entering are client decisions; the relay
  only sees a new socket to a new key.
- **Impact for Storyforge:** several world/instance transitions per adventure need a new `roomIdentity` kind and a
  return point. The client already moves between synthetic levels and the world (Elite Breach, Shattered Hour).
- **Recommendation:** an `adv` kind in `roomIdentity` plus a key branch in `onlineWorld.js` (two lines in hosts, logic
  in a new module, as the guide requires).
- **Risks:** `worldModes.js` (14,890 lines) and `world.js` are protected hosts; new logic must live in its own module.

### 2.10 Quest files

- **System:** quest files and compiler.
- **Files:** `src/quests/fileList.js:1-2`, `src/quests/questLaw.js` (typedefs), `src/quests/files/` (427 files).
- **Evidence:** quests are plain objects validated by `questLaw.js`, but they are bundled by static import ("run `node
  tools/questFileList.mjs` after adding a file", `fileList.js:2`). The law allows `raw` script tasks in the classic quest
  machine's grammar (`ScriptTask` typedef).
- **Impact for Storyforge:** published player adventures cannot be quest files without a deploy. The shape could be
  reused for data delivered at runtime, but `raw` tasks would need to be refused for untrusted authors.
- **Recommendation:** for runtime content prefer the POI document path; consider a quest-file subset only after the
  narrative audit decides.
- **Risks:** running untrusted classic quest scripts is outside this audit's scope and needs review.

---

## 3. Persistence: where run, campaign and character-narrative state can live; versioning

### 3.1 Existing state stores

| Store | Files / table | Keyed by | Fit for Storyforge |
|---|---|---|---|
| POI kept variables | `poi_state_vars (poi_id, scope_id, var, value)` (`0194_poi_v2_dm.sql`) | `scope_id` is free text: `char:<id>` or `poi` today | Run scope (`run:<id>`) and party scope fit the primary key without a schema change; the settlement code handles only `character` and `poi_global` (`poiTrade.js:293-311`) |
| POI claim counts | `poi_trade_claims (poi_id, claim, scope)` | `char:`, `acct:`, `day:`, `cool:`, `global` | Once-per-run rewards fit a new scope string |
| POI settled acts | `poi_txn_log (txn_id, ..., poi_id, rev, kind, result)` | client `txnId` | Already records the revision; idempotent |
| Realm saves | R2 object plus `realm_characters` (lease, seq) | character | Client-authored character narrative (mod save data); unjudged on this server (1.5) |
| Shared moments | `world_moments (key, value, quest, char_id, player, at)` (`0258`) | global key, first set stands | World-level consequences of a campaign; global and staff-cleared only |
| Questline steps | `ql_steps (account, line, step, opened_at, done_at, seen_at, choice)` (`0133`) | account, line, step | Campaign progress witnessed by receipts; per account, not per character |
| Relay room storage | Durable Object storage per key (`mine`, `story:here`, `world:<n>`) | room key | Live run state while members are present; world rooms kept 30 days (`wire.js:197`) |
| Relay receipts | `*Receipt.js` in `src/net/` (e.g. `sdReceipt.js`) | signed claims | Encounter outcomes the relay witnessed |

Evidence for the POI variable scopes: `persists = (v) => v?.scope === 'character' || v?.scope === 'poi_global'`
(`src/poi/poiDmCore.js:52`); `instance` and `event` scope variables are never kept or settled.

- **Impact for Storyforge:** run-scoped narrative state has a natural home in `poi_state_vars` with a new scope id and
  a run registry beside it. Character narrative across adventures could live in the same table under `char:<id>` with an
  adventure id, or in mod save data if client authority is acceptable. Campaign-wide world effects have the
  `world_moments` precedent but are global.
- **Recommendation:** add, do not repurpose: a run table and run-scoped rows; keep `world_moments` for staff-approved
  world consequences only.
- **Risks:** `world_moments` is first-set-stands for the whole world; letting player adventures write it would make
  player content change the shared world irreversibly (owner approval, 4.9).

### 3.2 Versioning of published content

- **System:** POI revisions and live settlement.
- **Files:** `server-account/migrations/0116_poi.sql` (header and `poi_docs`, `poi_revs`), `server-account/src/
  poiTrade.js:39-44`, card `poi-runtime-and-world-builder`.
- **Evidence:** "EVERY CHANGE IS A REVISION AND NONE REACHES A PLAYER UNAPPROVED ... Nothing is deleted ... a rollback
  points `live_rev` at an earlier approved revision" (`0116_poi.sql` header). Settlement loads the document only if it is
  the live one:

  ```js
  const d = await db.prepare('SELECT live_rev FROM poi_docs WHERE id = ?').bind(poi).first();
  if (!d || d.live_rev !== rev) return { error: 'poi-not-live' };
  ```

  (`poiTrade.js:41-42`). The game feed `/v1/poi/live` streams only live revisions (card).
- **Impact for Storyforge:** immutable approved revisions already exist, which is what published adventures need. But a
  run started on revision 3 fails every settlement with `poi-not-live` as soon as revision 4 is approved, and a client
  has no public way to fetch revision 3 again.
- **Recommendation:** pin each run to an approved revision at start; settle against the run's revision (approved, not
  retired by a safety takedown) instead of `live_rev`; add a read route for an approved revision named by an active run.
- **Risks:** a takedown for safety must still stop pinned runs; the pin needs a "revoked" state distinct from
  "superseded".

### 3.3 Migrations and test support

- **Evidence:** 259 migration files, the newest `0265_mine_finds.sql` (`ls server-account/migrations`); applied once
  through the `d1_migrations` ledger (`0194_poi_v2_dm.sql` header); `selfhost/start.mjs:59` applies them locally;
  `tools/lib/d1Sqlite.mjs` runs every migration over node's SQLite for tests.
- **Impact for Storyforge:** new tables are routine and testable in node.
- **Recommendation:** additive migrations only (`CREATE TABLE IF NOT EXISTS`), with a `tools/*.test.mjs` per route.
- **Risks:** a new route must be added to `ROUTES` in `server-account/src/service.js` as well as `index.js`
  (`docs/GUIDE.md`, checked by `node tools/routesCheck.mjs`).

---

## 4. Missing prerequisites and architectural changes

### 4.1 An instance room kind

- **What:** a key format (for example `adv:<16 hex run id>`), a validator in a new law module, a refusal in
  `server/src/worker/entry.js` for malformed keys of that prefix, and a decision on capabilities: which of `world`,
  `act`, `foes`, `own`, `hit`, loot claims the kind supports. Today those are gated by `isWorldRoom`, `streamsFoes` and
  `lootRoom` in `src/net/wire.js:469-507`.
- **Why:** 1.1, 1.2.
- **Change type:** additive; needs a `RELAY_VERSION` bump (now `world306`, `wire.js:825`) and a client capability check
  in the existing `relaySupports*` style.

### 4.2 Admission

- **What:** a new order kind (for example `advadmit`) in `ORDER_KINDS` and `orderValid`
  (`src/net/identityToken.js:227-280`), minted by the account service for each roster member of a run, verified by the
  relay at hello or first word (as `eg.js:265`), with the run id and pinned revision inside the signed claims.
- **Why:** 1.3; parties are relay-only, so either the service keeps a run roster or the relay checks the kin door.

### 4.3 Run registry in D1

- **What:** `adventure_runs` (run id, adventure id, pinned revision, owner, roster, state, created, expires) and
  `adventure_anchors` (place key, adventure id, revision, state). Run-scoped variables as `poi_state_vars` rows under
  `scope_id = 'run:<id>'`.
- **Why:** 3.1, 2.7.

### 4.4 Pinned revisions

- **What:** settlement against the run's revision (`poiTrade.js:39-44`), a read route for that revision, a revoked state.
- **Why:** 3.2.

### 4.5 Authority model (owner decision)

- **What:** choose between (a) client simulation by the instance seat with service-settled rewards and flags, and (b)
  relay-run encounters. (a) reuses the dungeon seat and the POI settlement code; (b) needs a brain per encounter kind.
- **Why:** 1.4, 1.5. Evidence that (a) matches current trust: `JUDGE_OFF = "on"` and `PEER_BLOWS = "measure"`.

### 4.6 Shared runtime for creator entities

- **What:** the POI DM state (dialogue progress, variables, interactive states, encounter state) shared by instance
  members. Either a relay part holding run state in room storage, modelled on `MinePart` (`server/src/world/mine.js`),
  or service-held state polled by members. Encounter foes would need to ride the instance's enemy stream instead of
  being `placed` without a site (`exteriorFoes.js:1559-1560`).
- **Why:** 1.6.

### 4.7 Placement beyond exterior pixels

- **What:** anchors inside interiors and dungeons, and instance geometry. Today POI `place` is an exterior map pixel
  (`poiLaw.js:204`). Instance geometry options: a classic block layout built as a synthetic location (the
  `egHallLocation` approach), or a POI scene placed in an empty synthetic location.
- **Why:** 2.6, 2.2.

### 4.8 Smaller items

- A registry of synthetic map-id lanes if any are added (2.3).
- Room-scoped storyteller rights for creators (2.5).
- Whether party automap merge should skip instance maps (1.7).
- A sweep for expired run rooms (relay storage is per key; world rooms keep 30 days, `wire.js:197`).

### 4.9 Items that need owner approval

| Item | Why it needs approval |
|---|---|
| Reviving owner/epoch instance rooms or any per-quest room in `roomKeyFor` | Reverses the recorded `ONLINE-PUBLIC` decision (card `instances-retired-public-place-rooms`) |
| Letting player adventures write `world_moments` or other global world state | First set stands for the whole world; only staff can clear (`0258_world_moments.sql` header) |
| Anchors that change public dungeon or interior world memory | Changes the shared world for every visitor (2.1) |
| The authority model in 4.5 | Decides whether creator encounters can pay rewards on client claims |
| Turning on `grantMode` enforce, `grantStrip` or `PEER_BLOWS = enforce`, or turning the save judge back on | Changes the trust level of the whole server (`selfhost/relay.toml`, `selfhost/accounts.toml:15`) |
| Opening POI-style authoring beyond `BUILDER_HANDLES` / `APPROVER_HANDLES` | Moves publishing from staff to players (permissions audit) |

No destructive migration and no replacement of the networking architecture was found to be necessary. All
prerequisites above are additive.

---

## 5. Smallest independently verifiable first step

**Step 1: the instance room law and its door, with no client change.**

- **New file `src/net/adventureRoom.js`** (pure, shared by both ends like `privateInterior.js`): `ADV_PREFIX`,
  `adventureRoomOf(runId)` minting `adv:<16 lowercase hex>`, `isAdventureRoom(key)`, `runIdOfRoom(key)`, and
  `adventureAdmits(claims, key, subject, nowS)` that takes already-verified order claims and answers whether this
  subject may enter this room now (claims name the run, the subject, and an expiry).
- **One line in `server/src/worker/entry.js`** beside the other prefix checks: refuse `adv:` keys that
  `isAdventureRoom` rejects with 404, as `owned:` and `eg:` are refused today (`entry.js:28-36`).
- **New test `tools/adventureRoom.test.mjs`**, runnable with `node --test`:
  1. key law: round trip of `adventureRoomOf`/`runIdOfRoom`; malformed ids refused; the key passes `isRoomKey`
     (`wire.js:1100`) and is not a `WORLD_ROOM`, cell or chat key (so no existing capability opens by accident).
  2. Worker door: import `server/src/worker/entry.js` with a fake `ROOMS` namespace (the same technique as the probe in
     1.1) and assert `adv:<bad>` answers 404 while `adv:<good>` reaches a Room, and that every key listed in 1.1 keeps its
     current answer.
  3. admission: `adventureAdmits` admits the named subject before expiry and refuses another subject, another run, and
     an expired claim.

Why this step: it changes no behaviour for any existing key, needs no migration, no client change and no relay frame,
and its result is checked entirely in node, as `tools/royalRelay.test.mjs` and `tools/engineRelay.test.mjs` check relay
parts with fake storage.

**Step 2 (next, also node-verifiable):** the order kind and the run registry. Add `advadmit` to `ORDER_KINDS` and
`orderValid` (`src/net/identityToken.js`), a migration `0266_adventure_runs.sql`, and
`server-account/src/adventureRuns.js` that creates a run pinned to an approved POI revision and mints one order per
roster member. Test with `tools/lib/d1Sqlite.mjs` (as `tools/mineLadderService.test.mjs` does) that a run pins the
revision current at start, that approving a newer revision does not change the pin, and that the minted order verifies
with `verifyOrder(..., { kind: 'advadmit' })` and is refused under any other kind. Register the route in both
`server-account/src/index.js` and `ROUTES` in `server-account/src/service.js`, and run `node tools/routesCheck.mjs`.

Only after these two steps does the hello gate (`hello.js`) and the client (`roomIdentity`, `onlineWorld.js`) need to
change.
