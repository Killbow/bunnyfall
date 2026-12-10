---
slug: nyx-shard-exchange
title: "Nyx Shard Exchange: Welkynd Shards for Dusk Tokens"
domain: economy
kind: subcard
parent: item-law-shop-rows
files:
  - src/net/nyxExchangeLaw.js
  - server-account/src/nyx.js
  - server-account/migrations/0260_nyx_exchange.sql
  - src/world/wild/cromwarkHost.js
  - src/ui/nyxWindow.js
routes:
  - /v1/nyx/exchange
invariants:
  - "`NYX_SHARDS_PER_TOKEN` (5) shards buy one Dusk Token, in lots of `NYX_EXCHANGE_LOTS` (1 or 5) tokens, up to `NYX_EXCHANGE_WEEK_MAX` (25) tokens per account per week. `nyxExchangeWeek` turns on Monday 00:00 UTC."
  - "The server moves the ledger first: one batch inserts the `nyx_exchange` (account, week) row, adds the tokens only while the week stays within the cap (stamping a fresh nonce), and raises `players.nyx_found` only where that nonce is stored. It answers `{ given, taken, max }`; `n = 0` only reads the week."
  - "The client then spends `given * 5` Welkynd Shards and gives `given` Dusk Tokens to the pack, the cannon pattern: the server holds the count, the pack holds the items."
traps:
  - "A partial fill is possible near the cap: the client must spend shards for `given`, never for the lot asked."
  - "A guest or an offline player cannot trade; the window disables the button rather than asking."
tags:
  - nyx
  - dusk-tokens
  - account
---

# Nyx Shard Exchange

Nyx's window (`src/ui/nyxWindow.js`) has a Welkynd Shards section after the titles. Each lot is a row with its token count, the week's room and the shards it costs. `trade` in `src/world/wild/cromwarkHost.js` checks the pack, calls `/v1/nyx/exchange` (`nyxExchange` in `server-account/src/nyx.js`), then takes the shards and gives the tokens the server granted.
