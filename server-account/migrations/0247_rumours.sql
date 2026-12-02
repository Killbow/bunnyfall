-- BUNNYFALL WRITTEN WORLD (2026-12-01): rumours made of players' deeds (server-account/src/written.js harvestRumours).
-- `src` keys the deed it came from, so a harvest run twice adds nothing. `region` -1 is said anywhere. `rumour_optout`
-- is one row a character that asked not to be named; `written_marks` keeps the last harvest time.
CREATE TABLE IF NOT EXISTS rumours (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  src TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL,
  player TEXT,
  char_id TEXT,
  name TEXT NOT NULL,
  other TEXT,
  other_char TEXT,
  what TEXT,
  region INTEGER NOT NULL DEFAULT -1,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS rumours_at ON rumours (at);
CREATE TABLE IF NOT EXISTS rumour_optout (
  char_id TEXT PRIMARY KEY,
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS written_marks (
  k TEXT PRIMARY KEY,
  v INTEGER NOT NULL
);
