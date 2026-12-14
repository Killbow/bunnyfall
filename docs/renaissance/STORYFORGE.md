# Storyforge

Player-authored adventures, scenes and campaigns, physically connected to the Iliac Bay. The flagship of the
roleplay work ([ROLEPLAY.md](ROLEPLAY.md)); it is that brief's adventure framework, not a second one. Evidence is in
`work/SF-NARRATIVE.md`, `work/SF-WORLD.md`, `work/SF-AUTHORING.md` and `work/SF-SOCIAL.md`.

## Reconciliation with the existing work

1. **What already supports Storyforge.**
   - The World Builder (POI) v2 logic, `src/poi/poiDmCore.js` with the rules in `poiLawV2.js`, is already a bounded
     When/If/Then/Remember engine: closed lists of triggers, conditions and 16 actions, a recursion cap of 16,
     variables scoped to event, instance, character or POI, an injected clock, no randomness, an event log.
   - Its server half, `server-account/src/poiTrade.js`, re-checks conditions against server state and settles items,
     gold and variables in one batch, replaying a repeated request from its stored answer.
   - The POI store (`server-account/src/poi.js`, migration 0116) is a revisioned publication pipeline: draft,
     submitted, approved, rejected, withdrawn, retire, rollback; a decision is refused if the document changed.
   - Quest files (`questLaw.js`, `conversation.js`) give the authoring shape for branching dialogue with seeded skill
     gates and reachability checks.
   - The storyteller tools cover most of Storyteller mode; staff events (signed order, relay brain, receipts paid once)
     are the pattern for Director encounters; Elite Breach (`eg:` rooms with a signed 60 s admission order) is the
     template for adventure instances.
   - Anchors: homes, board notes, letters, camps, stalls and beacons already have tables; the Abyss director's rotating
     site is the precedent for regional slots.
2. **What needs adjusting.**
   - `poiDmCore` must be split from the POI world simulation, and its validators exported.
   - Two dialogue windows exist; Storyforge needs one.
   - POI settlement refuses non-live revisions (`poiTrade.js:41-42`): runs must pin a revision or they break when the
     creator publishes.
   - POI reward limits are per character (an account holds six) and have no total value cap.
3. **What can be reused as is.** `server_post` (delivery, idempotent, claim once), the commission escrow
   (`writs.js`), the POI settle step, relay dice, `poi_state_vars.scope_id` (free text, so `run:<id>` fits), `ql_steps`
   as the campaign-step precedent.
4. **Missing prerequisites.** A capability model scoped to a project (roles today are global handle lists); project,
   member and audit tables; an adventure room kind with admission (the relay admits any unknown key to a plain Room);
   an `advadmit` order kind; a run registry with pinned revisions; a shared runtime for creator NPCs and encounters
   (quest and POI NPCs are not networked; each client runs its own); a witness for triggers that pay rewards; report
   kinds and moderator powers over adventures; a moments allow-list.
5. **Is the hybrid instance model feasible?** Yes, as additive work. Location rooms are keyed by map id and are not
   isolation; an adventure needs its own room key, admitted by a signed order, with run state in relay storage like the
   mine. No destructive migration and no networking replacement is needed.
6. **Roadmap change.** Security gaps any player-content system would inherit move before Storyforge 0.3 (ROLEPLAY.md,
   phase order). Storyforge 0.1 is three pure, node-testable modules before any table or route.
7. **Next independently verifiable milestone.** Storyforge 0.1 below.

## Architecture

- **Layers.** Persistent world (unchanged); anchors (records on existing properties, notes, letters, NPCs, regional
  slots, each tied to a published adventure revision); instances (an `adv:` room per run, admitted by a signed order,
  with its own state).
- **Narrative runtime.** One engine, generalized from `poiDmCore`: When (closed trigger list), If (closed condition
  list), Then (closed action list, each an adapter onto an existing system: conversation window, quest acts, moments
  read-only, POI encounters, relay grants), Remember (scopes: character, run, campaign, scene; official world state
  read-only except through allow-listed paths). Budgets per event and per run; deterministic given a seed; every
  rewarding action settled by the account service.
- **Project.** One document format, the POI v2 document extended with chapters, collaborators and publication
  settings; Storyteller, Architect and Director are views on it, not formats.
- **Permissions.** Capabilities per project (edit, test, direct, publish, manage members), checked in SQL like `OWNS`;
  no project capability implies a global staff role; author and approver separated for anything published.
- **Rewards.** Social (documents, cosmetic props) freely; player-funded through escrow; system budgets only for
  approved adventures through the POI settle step with per-account limits and a value cap. Playtests pay nothing.
- **Publication.** The POI revision states, plus suspended and unlisted; a run pins the revision it started on.

## Milestones

| Milestone | Content | Acceptance | Status |
|---|---|---|---|
| 0.1 Foundations | `src/net/storyforge/sfCapabilityLaw.js` (who may do what in a project); `src/net/storyforge/narrativeRun.js` and `narrativeScopes.js` over `poiDmCore` exports (scopes, budgets, refused world writes); `src/net/storyforge/adventureRoom.js` (room key law and a pure admission check) with one refusal line in the relay entry | Each module has a node test that fails without it; existing room keys behave as before | done |
| 0.2 Storyteller | Scoped storyteller grant, scene listing with start time, clue documents with their own read rule, relay dice stored with the stat checked | A small scene runs with two clients | planned |
| 0.3 Architect | Project and member tables, run registry with pinned revisions, `advadmit`, anchors, objectives and dialogue in the runtime; the caravan vertical slice | The caravan plays end to end with two clients; reward paid once | planned |
| 0.4 Worldbuilder | Placement and playtest in `?editor` online for project members; workshop panels as a themed page | A creator builds and playtests a room | planned |
| 0.5 Director | Director screen, NPC puppeteering (new relay work), overrides recorded | A live session with an improvised branch | planned |
| 0.6 Workshop | Library, reusable assets with pinned dependencies, collaborators, reports | Publish, find, play, report | planned |
| 1.0 Living Legends | Campaigns across chapters, featured adventures, canon review | A two-chapter campaign carries a consequence | planned |

## Approval boundaries

Those of all three briefs apply. Before: unrestricted scripting, global staff powers for creators, unrestricted world
modification, unrestricted spawning, unrestricted system rewards, major dependencies, replacing quest or networking
architecture, destructive migrations, irreversible official world changes, and any push or merge to main.
