# The living roleplay world

The roleplay part of the renaissance: make roleplay an organic possibility throughout the game, so players create
stories, venues, organizations, events and history for one another without staff. Storyforge (player-authored
adventures) is its flagship and has its own file, [STORYFORGE.md](STORYFORGE.md). Backlog rows are in
[ROADMAP.md](ROADMAP.md) (IDs `RP*` and `SF*`), owner questions in [DECISIONS.md](DECISIONS.md).

Evidence for every finding below is in the area audits: `work/RP-PRESENCE.md` (identity, poses, sitting, consent),
`work/RP-COMMS.md` (chat, Companies, taverns, commerce), `work/SF-SOCIAL.md` (documents, letters, boards, contracts,
dice, events, reward paths), `work/SF-AUTHORING.md` (POI editor, housing, permissions, moderation), `work/SF-WORLD.md`
(rooms, instances, persistence), `work/SF-NARRATIVE.md` (quests, dialogue, logic engines).

## Direction

- Players provide characters, relationships and stories; the game provides reliable tools, boundaries and venues.
- An evening without combat, quests or stat gains should be fully supported: running a tavern, a ceremony, a
  mystery, a book, an expedition, a contract.
- Optional, never a progression track. No roleplay XP, no participation currency, nothing that rewards message
  volume or time near others.
- Consent first: no tool lets one player impose an interaction, a relationship or a lasting consequence on another.
- Generous where nothing is at stake (text, descriptions, cosmetics); strict where gold, items, rewards, world state
  or other players' screens are involved, and there the server decides.
- Reuse before build. Most of the pieces exist; the work is joining them, closing gaps, and making them reachable.

## What exists (verified)

| Domain | Already there | Gaps that matter |
|---|---|---|
| Identity | First and last names, an RP profile with 13 fields including "hooks", RP status sent with position, one-way relationships, story reports | Profile shown even to blocked accounts; no occupation or written titles; online name limit 24 while chargen accepts 31 to 41 (D4) |
| Presence | 38 text gestures with effects, emote wheel, chair sitting others see, speech bubbles, voices, languages, typing dots | Gestures do not move the body; peers show walk, sit on chairs, climb, ride, gather, swing, cast; sneaking is never sent; 3D bodies need Morrowind data, so every new pose needs a 2D form |
| Consent | Trade, duel, wedding, contest and page requests ask accept or decline; a server-stored block list | Blocks are all or nothing; "Busy" holds nothing back; blocks did not cover touch emotes and contests (D1, D2 fixed), contest results carry no account id (D3) |
| Chat | Local 60 m, shout 180 m, low 15 m, whispers, party, Company, `/me`, `/rp`, OOC, storyteller narration, signed lines for reports, sanctions, tabs, search, timestamps, popout | No event or venue channel; history lost on reload; no IC/OOC filter; no controller chat; opens on World; hearing ignores floors; the relay sends every Local line to the whole interior and clients filter |
| Documents | Player books, notes left in the world (storytellers can sign as an NPC), letters through `server_post`, a rumour feed from world events | Books readable and copyable by sequential id; no clue access rule; book ids capped at 45,535 for the server |
| Boards and events | Town noticeboards with fixed action buttons, festivals, scene beacons | Festivals and beacons start only now (no calendar); festival fee charged and refunded on the client; host name not checked |
| Contracts and trade | Commission escrow (`writs.js`) keyed by request id with refunds; every player-to-player transfer settled by the account service with replay guards | Escrow in Argents only; bard tips move no gold although both players are told they did (reproduced) |
| Groups | Parties; Companies (6 members, one per character) with halls | No social organization layer beside Companies |
| Venues | NPC tavern shifts settled server-side, rounds, busking, card tables, room rental, home traders with a regional board, public home entry | No "this property is a tavern, open now" record, no bartender role, no menu view over the home trader, no sitting on decor chairs, no venue-scoped hosting |
| Creator tools | Storyteller grant: NPC lines, narration, scene notes, music, handouts, beacons, relay-rolled dice | Grant works in every room (time-limited only); in-game staff acts write no audit row; dice stat is client-reported and not stored |
| Moderation | Account sanctions, reports for chat and spawns, staff audit log (30 days) | No reports for POIs, books by players, adventures; Discord-tab lines cannot be reported or blocked; the relay does not enforce the code of conduct |

## Shared architecture (decided)

No new services. Each domain maps onto what the repository already has.

- **Identity**: the RP profile (`rpProfile.js`) and names; visibility keys added to the profile, not a new store.
- **Authored content**: player books, notes and `server_post` letters; Storyforge clues get their own read rule (by
  holder, participant or reveal) through a new route, leaving `readBook` as it is for shelves and decor.
- **Organizations and permissions**: one capability law (`sfCapabilityLaw.js`, pure) checked inside SQL writes the
  way `OWNS` already is; Companies stay as they are; a social organization layer reuses the same law.
- **Places**: homes and properties own venues; a venue is a record on an existing property, not a new building type.
- **Activities**: festivals, beacons, storyteller sessions and Storyforge runs share one listing with an optional
  start time.
- **Transactions**: `server_post` for delivery, the commission escrow for player funds, the POI settle step for
  approved system budgets. Nothing new mints gold or items.
- **Interactions and consent**: one `mayReach(sender, me, kind)` check used by every request, emote effect and prompt,
  with per-kind preferences and Busy respected.
- **Narrative state**: the World Builder v2 logic engine (`poiDmCore.js`) generalized; see STORYFORGE.md.
- **Moderation**: report kinds extended to authored content; an append-only audit for creator and staff acts.

## Phase order, and why

The brief's phases hold, with two changes backed by the audits:

1. **Consent and blocks move to the very front** (Phase 1). Verified defects let a blocked player reach someone
   (D1-D3). They are small and break the consent pillar.
2. **Security gaps that any player-content system would inherit come before Storyforge 0.3**: any signed-in session
   can set any world moment for everyone (`server-account/src/moments.js:18-31`), in-game staff acts write no audit
   row, POI approval does not separate author and approver, and the relay admits any unknown room key
   (`server/src/worker/entry.js:28-44`).

| Phase | Content | Vertical slice |
|---|---|---|
| 1 Social foundations | RP1-RP7: blocks, one consent check, name length, chat tab memory and Local default, ground poses, decor chairs, inspect window | - |
| 2 Authored content | RP8-RP10: clue read rule, board categories and scheduled listings, report kinds for authored content | - |
| 3 Venues | RP11-RP15: venue record, open-now directory, menu over home trader, bartender capability, real tips | A: the living tavern |
| 4 Contracts | RP16-RP17: escrow beyond Argents, commission flow with crafting | D: merchant and artisan |
| 5 Scenes and creators | SF1-SF4: capability law, projects and audit tables, scoped storyteller grant, moments allow-list | C: the ceremony |
| 6 Adventures | Storyforge 0.2-0.3 (STORYFORGE.md) | B: the caravan |
| 7 History | Chronicles as data, research journals, approved POI submissions | E: the community story |
| 8 Polish | UX, two-client tests, moderation drills, profiling | - |

## Progress

| Item | State | Verified by |
|---|---|---|
| RP1 blocks cover touch emotes (D1) and contests (D2) | done | `tools/rpBlock.test.mjs` (the contest part fails without the fix); D1 rests on `ChatLog.push` returning null for a blocked sender, which the test checks. Not seen with two clients |
| RP1 contest results carry the account id (D3) | open | needs a relay change in `server/src/message/frames/rpr.js` |

## Scorecard (baseline, 1-10)

Scored from the audits; nothing here was tested with real players. "U" marks a score with no runtime evidence.

| Category | Now | Basis |
|---|---|---|
| Character expression | 6 | wardrobe, custom paperdolls, gestures; poses limited |
| Character identity | 5 | profile and names exist; visibility and inspection weak |
| Social interaction | 5 | gestures and requests exist; no body poses, blocks had holes |
| Chat usability | 6 | channels and ranges exist; history, filters, controller missing |
| Physical immersion | 4 U | chairs only; no ground poses |
| Establishment functionality | 3 | pieces exist, no venue concept |
| Event organization | 3 | start-now only, no calendar |
| Player content creation | 5 | books, notes, POI v2 for staff builders |
| Creator accessibility | 3 U | POI editor is staff-only and offline |
| Narrative flexibility | 4 | storyteller tools; no player adventures |
| Economic integration | 6 | settled transfers and escrow; tips fake, passive trader income |
| Community discovery | 4 | boards and beacons; no directory |
| Persistence | 6 | server-stored content; chat history lost |
| Multiplayer reliability | 5 U | client-simulated NPCs and foes, local lines filtered by clients |
| Moderation effectiveness | 4 | account tools good; authored content and staff acts not covered |
| Accessibility | 5 U | kit and themes; no controller chat |
| Performance | U | not measured for scenes |
| Maintainability | 6 | shared kit and laws; some duplication (two dialogue windows) |
| Overall cohesion | 4 | strong pieces, weakly joined |
