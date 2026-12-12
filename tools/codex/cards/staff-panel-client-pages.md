---
slug: staff-panel-client-pages
title: "Staff Panel Client: Pages, Shared Pieces, and Addresses"
domain: account
kind: subcard
parent: staff-panel-overview
files:
  - staff.html
  - src/tools/staffPanel.js
  - src/tools/staff/core.js
  - src/tools/staff/fmt.js
  - src/tools/staff/ui.js
  - src/tools/staff/theme.js
  - src/tools/staff/readable.js
  - src/tools/staff/store.js
  - src/tools/staff/nav.js
  - src/tools/staff/dialogs.js
  - src/tools/staff/events.js
  - src/tools/staff/pages/home.js
  - src/tools/staff/pages/char.js
  - src/tools/staff/pages/charTabs.js
  - src/tools/staff/pages/tools.js
  - tools/staffPanelFormat.test.mjs
routes:
  - /v1/staff/chars
  - /v1/staff/home
  - /v1/staff/player
  - /v1/staff/chats
  - /v1/staff/skins/queue
tables: []
related:
  - staff-panel-overview
  - staff-panel-desk-and-feeds
  - staff-events-overview
invariants:
  - "Every page registers itself with `page()` in `src/tools/staff/nav.js` and draws from its address (`#key/arg`); `staffPanel.js` only signs in, draws the navigation, routes, and handles shortcuts."
  - "`load()` in `ui.js` drops a response when a newer request has taken over its panel, so a slow tab never draws over the one opened after it."
  - "Every staff act code the server audits has display text in `ACT_WORDS` (`fmt.js`) or reads as a look; `tools/staffPanelFormat.test.mjs` scans `server-account/src` for `audit('...')` to keep it so."
  - "`/v1/staff/player` returns a tab under `data`; read `j.data`, never the top level."
traps:
  - "`src/tools/staff/events.js` belongs to the staff events work: the panel pass moved it there unchanged and does not edit it."
  - "Names for skills and worn slots are spelled out in `names.js` instead of imported, because `characters/skills.js` and `paperdoll.js` pull the text manager and item templates into the panel."
dfu: []
tags:
  - staff
  - panel
  - ui
---

# Staff Panel Client: Pages, Shared Pieces, and Addresses

`staff.html` loads `src/tools/staffPanel.js`, the entry. Shared pieces live in `src/tools/staff/`: `core.js` (requests that never throw, with a short read cache by path and body, `forget()` after an act), `fmt.js` (times, gold, field names, act and error text), `ui.js` (sortable tables, lazy tabs, skeletons, dialogs with a typed-name confirmation), `readable.js` (any response with ids shown as names), `store.js` (the character list from `/v1/staff/chars`, cached for 45 s and indexed by character and account), and `dialogs.js` (every act on a player; after one only that player's flags and cached data change).

Pages in `src/tools/staff/pages/`: Home (paperdolls waiting, players online, live events, the `/v1/staff/home` watches), Players, a character's page with lazy tabs and the server's tab badges, Paperdolls, Events, Reports, Inbox (staff chats from `staffFreeze.js`), Sanctions, Watch list, Notices, Audit log, and Tools (`#tool/<name>`).
