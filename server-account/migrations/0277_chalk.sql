-- BUNNYFALL CHALK (2026-12-23): words chalked on walls and floors with /chalk (src/net/chalkLaw.js CHALK_*).
-- `room` is the relay room the writer stood in and x/y/z the spot in that room's wire frame; nx/ny/nz (the surface's
-- normal) and `turn` (the writing's turn) are in the scene's axes. A mark lives CHALK_KEEP_S. `hidden` 1 after CHALK_REPORTS_HIDE reports.
CREATE TABLE IF NOT EXISTS chalk_marks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room TEXT NOT NULL,
  x REAL NOT NULL,
  y REAL NOT NULL,
  z REAL NOT NULL,
  nx REAL NOT NULL,
  ny REAL NOT NULL,
  nz REAL NOT NULL,
  turn REAL NOT NULL DEFAULT 0,
  colour INTEGER NOT NULL DEFAULT 0,
  size INTEGER NOT NULL DEFAULT 0,
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  text TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS chalk_marks_room ON chalk_marks (room, expires_at);
CREATE INDEX IF NOT EXISTS chalk_marks_player ON chalk_marks (player, expires_at);
CREATE TABLE IF NOT EXISTS chalk_reports (
  chalk INTEGER NOT NULL REFERENCES chalk_marks(id) ON DELETE CASCADE,
  reporter TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  PRIMARY KEY (chalk, reporter)
);
