---
slug: server-restart-notice
title: "Server Restart Notice Order and Storage Key"
domain: multiplayer
kind: subcard
parent: staff-panel-overview
files:
  - src/net/restartLaw.js
  - server/src/restartNotice.js
  - src/ui/restartCountdown.js
routes: []
tables: []
related:
  - wire-protocol-and-frame-dispatch
invariants:
  - "`RESTART_KEY` (`restart:at`) stays outside every key prefix the relay hub sweeps and deletes, so a pending restart notice survives the sweeps."
  - "A pending restart time that is past, or further out than `RESTART_MAX_S` plus a minute, is refused or cleared instead of announced."
traps:
  - "`src/net/restartLaw.js` is in the relay bundle through `src/net/wire.js`, so editing it changes the relay and needs a relay redeploy."
dfu: []
tags:
  - restart
  - relay
  - notice
---

# Server Restart Notice Order and Storage Key

The hub stores the time of a coming server restart under `RESTART_KEY` and tells connecting players how many milliseconds remain. `src/net/restartLaw.js` holds the limits (`RESTART_MIN_S`, `RESTART_MAX_S`) and the reminder steps (`RESTART_REMINDERS_S`). `server/src/restartNotice.js` reads, clears, and sets the stored time, and `src/ui/restartCountdown.js` shows the countdown on the player's screen.
