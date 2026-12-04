-- BUNNYFALL MERCHANT'S COUNTER, PHASE A (docs/superpowers/specs/2026-12-03-merchant-counter-design.md): a player works their home trader as a shop
-- (counterShift.js, src/net/counterLaw.js). counter_shifts keeps a character's shift, its 128-bit secret and its
-- dealt customer's budget, patience and mood among it, which never leave the service; a compare-and-swap version and
-- the request receipts in counter_txns make every answer replay-safe. counter_sales is a sale's own row, keyed by the
-- listing, so a piece sells once. counter_ledger is the account's counter gold for all time (the League titles);
-- counter_today is the gold of the UTC day counter_day (-1: never), held under the day's cap by the sale's own INSERT.
CREATE TABLE IF NOT EXISTS counter_shifts (
  character TEXT PRIMARY KEY REFERENCES realm_characters(id) ON DELETE CASCADE,
  player TEXT NOT NULL, version INTEGER NOT NULL, state TEXT NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS counter_txns (
  character TEXT NOT NULL REFERENCES realm_characters(id) ON DELETE CASCADE,
  txn TEXT NOT NULL, result TEXT NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (character, txn)
);
CREATE TABLE IF NOT EXISTS counter_sales (
  listing TEXT PRIMARY KEY,
  player TEXT NOT NULL,
  char_id TEXT NOT NULL,
  seller TEXT NOT NULL,
  map INTEGER NOT NULL,
  kind TEXT NOT NULL,
  pct INTEGER NOT NULL,
  price INTEGER NOT NULL,
  tax INTEGER NOT NULL,
  fee INTEGER NOT NULL,
  gets INTEGER NOT NULL,
  at INTEGER NOT NULL,
  day INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS counter_sales_player_day ON counter_sales (player, day);
ALTER TABLE players ADD COLUMN counter_ledger INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN counter_day INTEGER NOT NULL DEFAULT -1;
ALTER TABLE players ADD COLUMN counter_today INTEGER NOT NULL DEFAULT 0;
