-- BUNNYFALL (2026-12-21): Nyx's shard trade now runs the other way (Dusk Tokens in, Welkynd Shards out) with a daily
-- cap, NYX_EXCHANGE_DAY_MAX tokens a day per account (src/net/nyxExchangeLaw.js, server-account/src/nyx.js
-- nyxExchange). The weekly table of 0260 counted the old direction and is no longer read.
--
-- nyx_shard_day  ONE ROW AN ACCOUNT AND UTC DAY: the tokens spent with Nyx that day. `nonce` names the trade that
--                last raised it, so the same batch moves the account's ledger (players.nyx_spent) by that trade alone.
CREATE TABLE IF NOT EXISTS nyx_shard_day (
  account TEXT    NOT NULL,
  day     INTEGER NOT NULL,
  tokens  INTEGER NOT NULL DEFAULT 0,
  nonce   TEXT    NOT NULL DEFAULT '',
  PRIMARY KEY (account, day)
) WITHOUT ROWID;
