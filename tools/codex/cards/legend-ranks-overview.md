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
  - src/systems/legend/legendHost.js
  - src/systems/legend/legendActions.js
  - src/systems/legend/legendBus.js
  - src/systems/legend/legendStages.js
  - src/systems/legend/legendArenaHosts.js
  - src/world/legendStage/legendStageLevel.js
  - src/scenes/worldModes.js
  - server-account/src/legend.js
  - server-account/migrations/0262_legend_ranks.sql
  - server-account/src/renownTracks.js
  - server-account/src/routes/playRoutes.js
  - server-account/src/progress.js
routes:
  - /v1/renown/xp
  - /v1/legend/chapter
tables:
  - renown_tracks
  - players
replacesBible: []
related:
  - status-widget-tiles-and-renown-bar
  - integrity-progression-seats-and-enemy-forge
  - quest-system-overview
  - legend-james-chase
  - legend-odile-stage
  - legend-corvin-orrery
invariants:
  - "A Renown track stores XP up to `RENOWN_XP_KEEP` (`RENOWN_XP_MAX` + 5 x `RENOWN_XP_PER_LEGEND` = 9,048,110); the level still stops at `RENOWN_MAX` (50). Every writer of `renown_tracks.xp` clamps to `RENOWN_XP_KEEP`."
  - "`RENOWN_XP_PER_LEGEND` is what Renown 40 to 50 costs (1,345,890). Legend 1 to 5 open at Renown 10, 20, 30, 40, 50; Legend 6 to 10 at `RENOWN_XP_MAX` + n x `RENOWN_XP_PER_LEGEND` (`legendGateXp`)."
  - "A Legend rank is earned only by finishing its chapter; `legendChapterOpen(xp, held)` names the one chapter a track may play next."
  - "`/v1/legend/chapter` (`claimLegendChapter`) raises `renown_tracks.legend` from n - 1 to n only for the seated living character with `xp >= legendGateXp(n)`, in one batch with `players.legend_best = MAX(legend_best, n)`; a held chapter answers `repeat`."
  - "Legend titles and auras are account-wide: `titlesHeld` grants `legendTitlesFor(players.legend_best)` (1 `unsealed`, 2 `lastverse`, 3 `starbreaker`, 4 `shorer`, 5 `wabbajack`, 6 `relief`) and `aurasHeld` grants `legendAurasFor` (3 `orreryturning`)."
  - "Every chapter arena is a `LegendStageHost` in `createLegendArenas`; worldModes speaks only to the `legendStages` registry (`hostOf`, `host`, `hit`, `stand`, `look`, `frame`, `swing`, `press`, `state`), never to one arena."
  - "Each made level paints into its own texture archive (Sifrit 38700, James 38710, Odile 38720, orrery 38730, Hulda 38740, Aldous 38750, Edrin 38760); `tools/orrery.test.mjs` fails on a shared one."
  - "Chapter quest files are `LG01` to `LG10`; the host starts chapter n once it is open and not taken, and `legend chapter <n>` in the file's ending claims it."
  - "There is no hourly Renown bound (removed 2026-12-10). `players.renown_hour` and `renown_hour_xp` are no longer written; the progress line records the `renown` stream but never enforces it."
  - "Seat influence and Company territory are credited with every point a report credits, XP kept past Renown 50 included; a track already at `RENOWN_XP_KEEP` credits nothing."
traps:
  - "Asking one arena from inside another must leave the first (`enter` compares `hostOf(dungeonLoc).name` with the asked stage)."
  - "`renownProgress` still clamps to `RENOWN_XP_MAX`; use `legendXpProgress` for the XP past 50."
  - "A `max: true` answer now means the track reached `RENOWN_XP_KEEP`, not Renown 50."
  - "A stage that sends the player somewhere is entered with a message whose last named place (`_place_` or `__place_`) is that destination: the quest log, map diamond and compass follow the last place in the latest message, and a named place gets a \"Where is\" topic. A place in another town is also revealed with `reveal _place_`. Talk-tree and objective text reveal nothing. Running copies keep their saved script, so the host restarts a copy that lacks a message its file has (`tools/legendQuests.test.mjs`)."
  - "A chapter's guide is never cast `group Questor`: the host starts a chapter with no click, so a Questor binds to whichever NPC was clicked last and the guide stands nowhere. Cast a faction or a Resident placed with `at`; the host retires a running copy saved with a Questor guide and starts the chapter again (`tools/legendQuests.test.mjs`)."
dfu: []
tags:
  - legend
  - renown
  - progression
  - main-quest
---

# Legend Ranks

Legend ranks 1 to 10 are each character's long goal once Renown runs out. Each rank is one chapter of the Bunnyfall
main quest, "The Legend of the Bay". The law lives in `src/net/legendLaw.js`, shared by the client and
the account service.

## Gates

Legend 1 to 5 open at Renown 10, 20, 30, 40 and 50. Past Renown 50, XP is no longer discarded: it is kept in
`renown_tracks.xp` up to `RENOWN_XP_KEEP`, and Legend 6 to 10 each open after another 1,345,890 XP.

## Showing it

At Renown 50 the HUD's Renown bar (`renownHudView`) and the account page's Characters rows fill toward the next Legend
gate ("500,000 / 1,345,890 Legend XP").

## Chapters

`legendHost.js` holds the seated character's rank from the token mint (`legend`) and starts the next chapter's quest
file. The quest lines `legend arena <name> [<part>]` and `legend chapter <n>` (`legendActions.js`) reach the arena hosts and
the host through `legendBus.js` (party room: `legendRoomKey`).
Each arena is a host registered in `legendArenaHosts.js`, with its own `legend-*` subcard (chapter 1
`legend-james-chase`, 2 `legend-odile-stage`, 3 `legend-corvin-orrery`, 4 `legend-hulda-hall`, 5 `legend-aldous-hall`, 6 `legend-edrin-post`, 7 `legend-veyl-causeway`, 8 `legend-ysmay-veil`, 9 `legend-ilsabet-heart`, 10 `legend-rodney-throne`). The dungeon melee hit
frame calls `legendSwing`, which the registry hands to the arena the player stands in. In `?shot` pages,
`window.__legendArena(stage, part)` enters an arena, `('state')` reads it and `('pose', [x,y,z,yaw,pitch])` moves the
player.

## Reports

`renownReportSoon` sends held XP within a minute when it crosses a Renown level or Legend gate, else after five minutes.
