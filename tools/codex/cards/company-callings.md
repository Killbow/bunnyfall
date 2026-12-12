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
  - server-account/src/callingWork.js
  - src/net/callingWorkLaw.js
  - server-account/migrations/0263_company_chronicles.sql
  - server-account/migrations/0264_company_calling_work.sql
  - src/guilds/callingRooms/index.js
  - src/guilds/callingKeeperDoll.js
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
  - /v1/calling/act
tables:
  - company_calling
  - company_chronicle
  - company_chronicle_log
related:
  - company-farm-market-day
invariants:
  - "A calling is found by the Company's tag (`callingOfTag`), so `renameGuild` refuses a new tag for the six calling tags (`guild-tag-calling`)."
  - "A calling door (`CALLING_PIECES`, model 991950 + index; 991900-991907 belong to the Merchant League pieces) is placed only in its own Company's hall, free, not stored, once per building (`callingDecorAllowed`)."
  - "The calling room stands in the hall's own interior, `CALLING_ROOM_DROP` metres below the first landing, and is stood before the fall failsafe reads the collider's bounds; `stand` also lowers an existing failsafe."
  - "A Chronicle chapter advances only from n - 1 to n in one UPDATE, so members finishing together advance it once; the first finisher is logged."
  - "A calling's work state is one JSON row (`company_calling`) written only where `rev` is unchanged, in one batch with any treasury or Stores move; a lost race is `calling-busy`."
  - "Calling work reads only server records: Renown XP per region and week (`company_territory`), the treasury, and the Company's own Stores rows (`dep_player = ''`)."
traps:
  - "Moving the room's origin rule (`ctx.landing`) moves every visitor's position in it: peers and saves read the room by its coordinates."
  - "Live pictures (the Loom, the Crimson Ledger's board, the map table, the book of names) are uploaded with `paintLive` and are not vendor textures; an archive load would otherwise replace them."
  - "Keepers and Hearth residents are paperdoll billboards on `PEER_ARCHIVE` (`lookDollTexture`), so the doll art must be loaded (`dollDeps`)."
dfu: []
tags:
  - company
  - calling
  - chronicle
  - house-of-spiders
---

# Company Callings, the Calling Door and Room, and the Chronicle

`src/net/callingLaw.js` gives each of six player Companies a calling, found by its tag. Each calling's hall offers a free door (decorator Calling tab); pressing it calls `createCallingRoom().pressDoor` from `activateDecor` in `worldModes.js`. The room is stood into the same interior context (own collider bucket, draws, lights), so the step needs no load and peers see each other.

A room is one definition in `src/guilds/callingRooms/` (model, lights, pieces, `stateModel` for what grows, `figures`, `talk`, `press`), built from `callingRoomModel.js`. Keepers (`KEEPERS`) and House Dioran's residents are composed by the paperdoll (`callingKeeperDoll.js`).

Work (`callingWorkLaw.js`, numbers for review; `server-account/src/callingWork.js`): TACC contracts with a price and Word, TWC haze jars banked from Wrothgarian Renown and studied, FRAT Eyes and signatures, STAR pleas and fed residents, ORC weekly vote and Works from the Stores. HOS keeps its web (`companyWeb.js`). `/v1/calling/hall` returns `work` to any visitor; members act through `/v1/calling/act`. `tools/callingRoomProbe.mjs` screenshots every room.
