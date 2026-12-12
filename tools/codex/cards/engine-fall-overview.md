---
slug: engine-fall-overview
title: "Engine Fall: Schedule, Site, Circle and Waves"
domain: multiplayer
kind: overview
parent: null
files:
  - src/net/engineFall/engineFallLaw.js
  - src/net/engineFall/engineLedgerLaw.js
  - src/net/engineFall/engineSiteLaw.js
  - src/systems/engineFall/engineFallHost.js
  - src/systems/engineFall/engineFallClient.js
  - src/systems/engineFall/engineWaves.js
  - tools/engineWaveHold.test.mjs
  - src/systems/engineFall/engineCrater.js
  - src/ui/engineFall/engineTracker.js
  - src/ui/engineFall/engineMapMark.js
  - tools/engineMapMark.test.mjs
  - src/mods/contentOff.js
routes: []
tables: []
replacesBible: []
related:
  - engine-fall-relay-and-receipts
  - engine-fall-boss-and-shards
  - starfall-overview
invariants:
  - "`engineFallRuns` reads `contentOn('engineFall')`, which is `true` in `contentOff.js` (on since 2026-12-02); off, no omen, frame, or timer runs."
  - "A fall comes every `EF_EVERY_MS` (2 h) at :30 UTC (`engineTimes(n)`): omen 10 min before, window closes 30 min after; `engineFallN` picks the current window."
  - "The site is the `engineTally` of one `call` per signed-in account in the first `EF_CALL_MS` (60 s) of the omen: each proposed pixel scores the calls within `EF_CALL_PX` (Chebyshev) of it; ties go to the earliest call, then the lower pixel id."
  - "The proposing client prefers a flat spot: `engineCandidateNear` takes the nearest pixel whose ground rises at most `EF_FLAT_RISE_M` (5 m) across the circle (`engineSpotRise`, read from `gateGroundAt`), else the flattest; the relay only tallies pixels, so the wire is unchanged."
  - "Waves scale with `engineWaveSize` (the Starfall calculation) and the median level of the fighters (`medianLevel`, 1..60); gather 60 s, break 15 s, four waves, lost at 15 min."
  - "Both maps mark the fall (engineMapMarks, via engineMapMarksNow as the `engines` dep): from the omen once the relay has announced the site, until held, lost, or cold, as the board's live row; the parchment map paints a red cog (engineMapMark.js), the World Map its Engine Falls layer."
  - "Wave enemies are held to the fight (engineWaves hold/bound): ai.neverFlees (the motor's flee and the tactics flight both refuse it), holdTogether is set to the site (the target pick in exteriorFoes skips its own kin), and an enemy outside EF_CIRCLE_R for EF_PUT_BACK_MS (5 s) is moved back to half the radius on its side, else to the heart."
traps:
  - "Rule modules in `src/net/engineFall/` are pure: no clock, DOM or storage, because the relay imports them."
  - "Before the first wave, `out`, death, or `EF_SILENT_MS` (15 s) silence only removes a fighter, who may step back in; nobody left returns the fall to `waiting`. From the first wave on, out lasts for the rest of the fall."
  - "The client sends `out` only after `EF_EDGE_GRACE_MS` (3 s) past the 1.5 m slack (the tracker warns meanwhile), or at once on death; wave enemies are leashed `EF_LEASH_IN_M` (2 m) inside the line."
  - "Only the encounter owner (`ow: 1`) spawns waves and sends `kill` and `clear`; ownership passes to the latest sender."
dfu: []
tags:
  - engine-fall
  - world-events
  - waves
---

# Engine Fall: Schedule, Site, Circle and Waves

Engine Fall is an online world event with a red star falling every two hours; it is **switched on** (`engineFall: true`, since 2026-12-02). `engineFallLaw.js` holds the switch, the schedule, and the small calculations.

- **Site:** at the omen each client sends `site?` and signed-in clients make one `call`. The relay tallies the calls and tells everyone where the site is, which the client draws as a red streak, a crater (`engineCrater.js`), and a 20 m circle.
- **Ledger:** `engineLedgerLaw.js` folds messages (`in`, `out`, `here`, `kill`, `clear`, `fell`) through phases `waiting`, `gather`, `wave`, `break`, `boss`, then `held`, `lost` or `faded`.
- **Host:** `engineFallHost.js` is wired from the world; waves, tracker and the Heart live in their own modules beside it. `indoorFrame` still sends the omen's messages and ticks the claims.
