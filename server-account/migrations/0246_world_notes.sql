-- BUNNYFALL WRITTEN WORLD (2026-12-01): notes left in the world with /note (src/net/writtenLaw.js NOTE_*).
-- `room` is the relay room the author stood in and x/y/z their pose there; a note lives NOTE_KEEP_S. `signed` 0 shows
-- "unsigned" to readers (staff still see the account). `hidden` 1 after NOTE_REPORTS_HIDE reports.
CREATE TABLE IF NOT EXISTS world_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room TEXT NOT NULL,
  x REAL NOT NULL,
  y REAL NOT NULL,
  z REAL NOT NULL,
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  signed INTEGER NOT NULL DEFAULT 1,
  text TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS world_notes_room ON world_notes (room, expires_at);
CREATE INDEX IF NOT EXISTS world_notes_player ON world_notes (player, expires_at);
