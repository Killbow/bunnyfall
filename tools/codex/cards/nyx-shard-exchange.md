---
slug: nyx-shard-exchange
title: "Nyx Shard Exchange: Dusk Tokens for Welkynd Shards"
domain: economy
kind: subcard
parent: item-law-shop-rows
files:
  - src/net/nyxExchangeLaw.js
  - server-account/src/nyx.js
  - server-account/migrations/0273_nyx_shard_day.sql
  - src/world/wild/cromwarkHost.js
  - src/ui/nyxWindow.js
routes:
  - /v1/nyx/exchange
invariants:
  - "One Dusk Token buys `NYX_SHARDS_PER_TOKEN` (5) Welkynd Shards, in lots of `NYX_EXCHANGE_LOTS` (1, 5 or 25) tokens, up to `NYX_EXCHANGE_DAY_MAX` (100) tokens per account per day. `nyxExchangeDay` turns at 00:00 UTC."
  - "The server moves the ledger first: one batch inserts the `nyx_shard_day` (account, day) row, adds the tokens only while the day stays within the cap (stamping a fresh nonce), and raises `players.nyx_spent` (tokens leave the economy) only where that nonce is stored. It answers `{ given, taken, max }`; `n = 0` only reads the day."
  - "The client then spends `given` Dusk Tokens from the pack and adds `given * 5` Welkynd Shards, the cannon pattern: the server holds the count, the pack holds the items. Until 2026-12-21 the trade ran the other way (shards in, tokens out, `nyx_found` raised, 25 a week in `nyx_exchange`, migration 0260, no longer read)."
traps:
  - "A partial fill is possible near the cap: the client must spend tokens for `given`, never for the lot asked."
  - "A guest or an offline player cannot trade; the window disables the button rather than asking."
tags:
  - nyx
  - dusk-tokens
  - account
---

# Nyx Shard Exchange

Nyx's window (`src/ui/nyxWindow.js`) has a Welkynd Shards section after the titles. Each lot is a row naming the shards it gives, the day's room and the tokens it costs. `trade` in `src/world/wild/cromwarkHost.js` (`shardTrade` on the host, for tests) checks the tokens and the carry weight, calls `/v1/nyx/exchange` (`nyxExchange` in `server-account/src/nyx.js`), then takes the tokens and gives the shards the server granted.
