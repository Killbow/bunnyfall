-- BUNNYFALL MERCHANT'S COUNTER, PHASE B (docs/superpowers/specs/2026-12-03-merchant-counter-phase-b-design.md): a shop
-- that grows (counterShift.js, src/net/counterShopLaw.js). counter_shops is a house's shop: its experience, the UTC day
-- xp_day (-1: never) whose experience xp_today holds under the daily limit, and its upgrades (space-separated ids). It is
-- the house's, so it goes with the house when it changes hands and is deleted with it (CASCADE). counter_unlocks is an
-- account's flex pieces; counter_spends is every League clerk purchase with its receipt, keyed by the request id.
-- players.counter_closed_at is when the account's last shift closed (the reopen cooldown counts from it).
CREATE TABLE IF NOT EXISTS counter_shops (
  map_id INTEGER, building_key INTEGER,
  xp INTEGER NOT NULL DEFAULT 0,
  xp_day INTEGER NOT NULL DEFAULT -1,
  xp_today INTEGER NOT NULL DEFAULT 0,
  upgrades TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (map_id, building_key),
  FOREIGN KEY (map_id, building_key) REFERENCES homes (map_id, building_key) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS counter_unlocks (
  player TEXT, piece TEXT, at INTEGER NOT NULL,
  PRIMARY KEY (player, piece)
);
CREATE TABLE IF NOT EXISTS counter_spends (
  player TEXT NOT NULL, txn TEXT NOT NULL, char_id TEXT NOT NULL, what TEXT NOT NULL, item TEXT NOT NULL,
  map_id INTEGER, building_key INTEGER, gold INTEGER NOT NULL, result TEXT NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (player, txn)
);
-- One open shift per account: opening reads the account's shifts by player.
CREATE INDEX IF NOT EXISTS counter_shifts_player ON counter_shifts (player);
ALTER TABLE players ADD COLUMN counter_closed_at INTEGER NOT NULL DEFAULT 0;
