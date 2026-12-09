-- BUNNYFALL (2026-12-09): Nyx trades Welkynd Shards for Dusk Tokens, NYX_EXCHANGE_WEEK_MAX a week per account
-- (src/net/nyxExchangeLaw.js, server-account/src/nyx.js nyxExchange).
--
-- nyx_exchange  ONE ROW AN ACCOUNT AND WEEK: the tokens traded for that week. `nonce` names the trade that last
--               raised it, so the same batch moves the account's ledger (players.nyx_found) by that trade alone.
CREATE TABLE IF NOT EXISTS nyx_exchange (
  account TEXT    NOT NULL,
  week    INTEGER NOT NULL,
  tokens  INTEGER NOT NULL DEFAULT 0,
  nonce   TEXT    NOT NULL DEFAULT '',
  PRIMARY KEY (account, week)
) WITHOUT ROWID;
