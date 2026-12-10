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
  - "`EnginePart` is installed on the relay `Room`; frames are `{t:'ef', k}` with k `call`, `site?`, `in`, `out`, `here`, `kill`, `clear`, `hit`, `ah`; the relay sends `ef` to a socket only after that socket has sent one itself (`efh`)."
  - "Cell rooms keep `efl:<n>@<px>,<py>` and the social room `efs:<n>`; checkpoints are saved every 2 s and at every phase change."
  - "`hit` passes a rate limit (a bucket holding 20 s of reference DPS) before `engineBossTake`; the relay records `fell` in the ledger when the boss falls."
  - "`ah` (the fighter's companions and summons) passes its own per-account rate limit in `rec.ab` (`EF_ALLY_PURSE`: 2 blows a second, at most 1.5x the reference per blow, a bucket holding 3 s of reference that refills 0.25x a second). That holds them to a quarter of the reference DPS over time; it never touches `hb` and gives no presence and no credit. Only an enrolled fighter inside the circle may send it. Clients send it only to `world296`+ (`ENGINE_ALLY_RELAY_MIN`), through `engineAllyGate`."
  - "Receipts `n1.<body>.<sig>` carry `{n,px,py,s,w,b,exp}`, minted once at `held` or `lost`, `said` stored before sending; claims credit `3` per wave and `10` for the boss, a Heart Cinder at `25%`."
  - "Minted receipts are also POSTed to the hub (`/internal/ef/rc`, every 5 s until `told`); it stores each account's signed receipts under `efrc:<acct>` for 24 h (`_sweepHub`) and sends them on arrival and at every hello."
traps:
  - "`engine_falls` is keyed by fall `n` and account: the cinder credit is written only when that row was new (`changes() > 0`), so a replay pays nothing."
  - "Refusals are non-2xx `{error}`; a repeat is `200 {ok:false, why:'claimed'}` with `own` so a client can recover a lost response; guests get `why:'guest'`."
  - "The alarm runs `_efBeat` first and re-arms no later than the fall's due time, whatever other parts set."
  - "`_efCellWord` re-reads the record after awaiting the site, so two first `in` messages join one ledger; `in` takes the verified `cl` whenever present."
dfu: []
tags:
  - engine-fall
  - relay
  - receipts
  - cinders
---

# Engine Fall: Relay Part, Frames and Receipts

`server/src/world/engineFall.js` creates the site (social room) and the ledger and boss (cell room). When switched off, every entry returns before touching storage. `RELAY_VERSION` `world282` is the minimum (`ENGINE_RELAY_MIN`); the client sends these messages only to relays at or above it. The Royal Wagon's minimum is `world283` (`ROYAL_WAGON_RELAY_MIN`).

Receipts are verified by `server-account/src/engineFall.js`; `GET /v1/engine/cinders` returns the balance. The client takes `rc` from the fall's cell or the hub; the claim queue removes duplicates.
