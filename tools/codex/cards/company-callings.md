---
slug: company-callings
title: "Company Callings, the Calling Door and Room, and the Chronicle"
domain: account
kind: subcard
parent: homes-camps-guilds-and-territories
files:
  - src/net/callingLaw.js
  - server-account/src/callings.js
  - server-account/src/companyWeb.js
  - server-account/migrations/0263_company_chronicles.sql
  - src/guilds/callingRoomHost.js
  - src/guilds/callingRoomModel.js
  - src/guilds/callingRoomArt.js
  - src/guilds/callingRoomWords.js
  - src/guilds/callingInstall.js
  - src/guilds/callingWorld.js
routes:
  - /v1/calling
  - /v1/calling/chapter
  - /v1/calling/hall
tables:
  - company_chronicle
  - company_chronicle_log
related:
  - company-farm-market-day
invariants:
  - "A calling is found by the Company's tag (`callingOfTag`), so `renameGuild` refuses a new tag for the six calling tags (`guild-tag-calling`)."
  - "A calling door (`CALLING_PIECES`, model 991900 + index) is placed only in its own Company's hall, free, not stored, once per building (`callingDecorAllowed`)."
  - "The calling room stands in the hall's own interior, `CALLING_ROOM_DROP` metres below the first landing, and is stood before the fall failsafe reads the collider's bounds; `stand` also lowers an existing failsafe."
  - "A Chronicle chapter advances only from n - 1 to n in one UPDATE, so members finishing together advance it once; the first finisher is logged."
traps:
  - "Moving the room's origin rule (`ctx.landing`) moves every visitor's position in it: peers and saves read the room by its coordinates."
  - "The Loom picture (record `ROOM_TEX.loom`) is uploaded live and is not a vendor texture; an archive load would otherwise replace it."
dfu: []
tags:
  - company
  - calling
  - chronicle
  - house-of-spiders
---

# Company Callings, the Calling Door and Room, and the Chronicle

`src/net/callingLaw.js` gives each of six player Companies a calling, found by its tag. Only built callings offer a door; the House of Spiders (HOS, The Open Web) is the first. Its farms take a daily chore from any linked character (`server-account/src/farms.js` open chore), and its web is the regions where members earned Renown in the last `WEB_WEEKS` seat weeks (`companyWeb.js`).

The hall's decorator lists the calling door under a Calling tab (`src/homes/decorTool.js`, `src/ui/decorPanel.js`). Pressing the placed door calls `createCallingRoom().pressDoor` from `activateDecor` in `worldModes.js`: the room, built by code (`callingRoomModel.js`, pictures in `callingRoomArt.js` archives 99193 and 99194), was stood into the same interior context with its own collider bucket, draws and lights, so the step needs no load and peers in the room see each other. The way out lands in front of the door. The room's targets are the way out, the Loom (map painted from `/v1/calling/hall` and the political map, `callingWorld.js`), Rena Telvayn (a billboard; a supplied `art/bunnyfall-npcs/rena-telvayn.png` replaces her painted sprite) and the House Ledger (`/v1/calling`). `tools/callingRoomProbe.mjs` takes screenshots.
