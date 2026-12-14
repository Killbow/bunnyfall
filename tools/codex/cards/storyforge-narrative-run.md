---
slug: storyforge-narrative-run
title: "Storyforge: Narrative Run and Scopes"
domain: poi
kind: subcard
parent: poi-editor-and-approvals-overview
files:
  - src/net/storyforge/narrativeRun.js
  - src/net/storyforge/narrativeScopes.js
  - src/poi/poiDmCore.js
  - src/poi/poiLawV2.js
  - tools/storyforgeNarrative.test.mjs
routes: []
tables: []
related:
  - storyforge-project-capabilities
invariants:
  - "Storyforge state lives in four scopes: scene (memory only, never written), run (run:<id>), campaign (camp:<id>) and character (char:<id>). A world variable binds one moment key and is read-only unless that key is in the run's allow list."
  - "Item, gold and trade actions, and writes to refused variables, are replaced when the run is built and logged as refused; they never execute. Player content cannot hand out rewards."
  - "World triggers are only questline acts (ACT_IDS); rolls draw from the run seed, so the same document, values, clock and seed give the same log and writes."
  - "The depth cap bounds a chain, not its fan-out: an event whose worst case starts more than EVENT_FANOUT_MAX (64) events at once (eventFanOut, poiLawV2.js) is refused when the run is built, and the core's delayed-event queue keeps at most EVENT_QUEUE_MAX (32)."
  - "The service can judge only conditions that read kept values (readsOnlyKept); a condition on scene state is not judgeable."
traps:
  - "The engine is poiDmCore.js; the run reuses its exports and does not fork it. Event depth stops at EVENT_DEPTH_MAX (16)."
---

The narrative runtime for player-authored adventures (roadmap SF2, Storyforge 0.1). `createRun(doc, { values, ids,
now, seed, allow })` plays a POI-shaped document (variables, events with When/If/Then) over the POI logic core with
the Storyforge scopes, and `writes()` returns the values the account service should store, grouped by scope id.
`keptBranch` is the branch the service would take from kept values alone. Nothing is wired into the game or the
services yet: the settlement route and its scope table come with Storyforge 0.3.
