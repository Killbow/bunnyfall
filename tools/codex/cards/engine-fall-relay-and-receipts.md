---
slug: engine-fall-relay-and-receipts
title: "Engine Fall: Relay Part, Frames and Receipts"
domain: multiplayer
kind: subcard
parent: engine-fall-overview
files:
  - server/src/world/engineFall.js
  - server/src/room/hub/hello.js
  - server/src/message/frames/ef.js
  - src/net/engineFall/engineReceipt.js
  - src/net/engineFall/engineClaims.js
  - server-account/src/engineFall.js
  - server-account/migrations/0233_engine_fall.sql
routes:
  - /v1/engine/claim
  - /v1/engine/cinders
tables:
  - engine_falls
  - engine_cinders
replacesBible: []
related:
  - engine-fall-overview
  - engine-fall-boss-and-shards
  - world-events-and-signed-receipts
invariants:
  - "`EnginePart` is installed on the relay `Room`; frames are `{t:'ef', k}` with k `call`, `site?`, `in`, `out`, `here`, `kill`, `clear`, `hit`, `ah`; a socket is sent `ef` only after it sent one itself (`efh`)."
  - "Cell rooms keep `efl:<n>@<px>,<py>` and the social room `efs:<n>`; checkpoints are saved every 2 s and at every phase change."
  - "`hit` passes a rate bucket (purse of 20 s of reference DPS) before `engineBossTake`; the relay folds `fell` when the boss falls."
  - "`ah` (the fighter's companions and summons) passes its own per-account purse `rec.ab` (`EF_ALLY_PURSE`: 2 a second, 1.5x ref a blow, 3x ref deep, 0.25x ref a second): at most a quarter of the reference DPS held up, never `hb`, no presence, no credit; only from an enrolled fighter inside the circle. Clients say it only to `world296`+ (`ENGINE_ALLY_RELAY_MIN`), through `engineAllyGate`."
  - "Receipts `n1.<body>.<sig>` carry `{n,px,py,s,w,b,exp}`, minted once at `held` or `lost`, `said` stored before sending; claims credit `3` per wave and `10` for the boss, a Heart Cinder at `25%`."
  - "Minted receipts are also POSTed to the hub (`/internal/ef/rc`, every 5 s until `told`); it keeps signed own ones under `efrc:<acct>` 24 h (`_sweepHub`) and hands them on arrival and at every hello."
traps:
  - "`engine_falls` is keyed by fall `n` and account: the cinder credit is written only when that row was new (`changes() > 0`), so a replay pays nothing."
  - "Refusals are non-2xx `{error}`; a repeat is `200 {ok:false, why:'claimed'}` with `own` for lost-answer recovery; guests get `why:'guest'`."
  - "The alarm runs `_efBeat` first and re-arms no later than the fall's due time, whatever other parts set."
  - "`_efCellWord` re-reads the record after awaiting the site, so two first `in` words join one ledger; `in` takes the verified `cl` whenever present."
dfu: []
tags:
  - engine-fall
  - relay
  - receipts
  - cinders
---

# Engine Fall: Relay Part, Frames and Receipts

`server/src/world/engineFall.js` makes the site (social room) and the ledger and boss (cell room). When switched off, every entry returns before touching storage. `RELAY_VERSION` `world282` is the floor (`ENGINE_RELAY_MIN`); the client sends words only to relays at or above it. The Royal Wagon's floor is `world283` (`ROYAL_WAGON_RELAY_MIN`).

Receipts are verified by `server-account/src/engineFall.js`; `GET /v1/engine/cinders` returns the balance. The client takes `rc` from the fall's cell or the hub; the claim queue dedupes.
