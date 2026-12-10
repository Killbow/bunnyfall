---
slug: legend-ranks-overview
title: "Legend Ranks: the Long Goal on Top of Renown"
domain: account
kind: overview
parent: null
files:
  - src/net/legendLaw.js
  - src/net/renown.js
  - src/net/renownTracker.js
  - src/ui/hudRenown.js
  - src/ui/enhancedAccount.js
  - server-account/src/renownTracks.js
  - server-account/src/routes/playRoutes.js
  - server-account/src/progress.js
routes:
  - /v1/renown/xp
tables:
  - renown_tracks
replacesBible: []
related:
  - status-widget-tiles-and-renown-bar
  - integrity-progression-seats-and-enemy-forge
  - quest-system-overview
invariants:
  - "A Renown track stores XP up to `RENOWN_XP_KEEP` (`RENOWN_XP_MAX` + 5 x `RENOWN_XP_PER_LEGEND` = 9,048,110); the level still stops at `RENOWN_MAX` (50). Every writer of `renown_tracks.xp` clamps to `RENOWN_XP_KEEP`."
  - "`RENOWN_XP_PER_LEGEND` is what Renown 40 to 50 costs (1,345,890). Legend 1 to 5 open at Renown 10, 20, 30, 40, 50; Legend 6 to 10 at `RENOWN_XP_MAX` + n x `RENOWN_XP_PER_LEGEND` (`legendGateXp`)."
  - "A Legend rank is earned only by finishing its chapter; `legendChapterOpen(xp, held)` names the one chapter a track may play next."
  - "There is no hourly Renown bound (removed 2026-12-10). `players.renown_hour` and `renown_hour_xp` are no longer written; the progress line records the `renown` stream but never enforces it."
  - "Seat influence and Company territory are credited only with `belowMax`, the part of a report that moved the track below Renown 50, so XP kept past 50 changes nothing there."
traps:
  - "`renownProgress` still clamps to `RENOWN_XP_MAX`; use `legendXpProgress` for the XP past 50."
  - "A `max: true` answer now means the track reached `RENOWN_XP_KEEP`, not Renown 50."
dfu: []
tags:
  - legend
  - renown
  - progression
  - main-quest
---

# Legend Ranks

Legend ranks 1 to 10 are each character's long goal once Renown runs out. Each rank is one chapter of the Bunnyfall
main quest, "The Legend of the Bay", and its boss. The law lives in `src/net/legendLaw.js`, shared by the client and
the account service.

## Gates

Legend 1 to 5 open at Renown 10, 20, 30, 40 and 50. Past Renown 50, XP is no longer discarded: it is kept in
`renown_tracks.xp` up to `RENOWN_XP_KEEP`, and Legend 6 to 10 each open after another 1,345,890 XP.

## Showing it

At Renown 50 the HUD's Renown bar (`renownHudView`) and the account page's Characters rows fill toward the next Legend
gate ("500,000 / 1,345,890 Legend XP").

## Reports

`renownReportSoon` sends the held XP within a minute when it would cross a Renown level or a Legend gate
(`renownNextMarkXp`), and otherwise gathers it for five minutes.
