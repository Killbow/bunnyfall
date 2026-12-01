-- BUNNYFALL WRITTEN WORLD (2026-12-01): player-written books (src/net/writtenLaw.js, server-account/src/written.js).
-- One draft an account (`written_drafts`), written page by page from a blank journal; binding copies it into
-- `written_books` and the journal item becomes the book (its `message` names the id). `hidden` is 1 when reports or
-- staff hid it; a hidden book reads as torn out. `written_reports` holds one report a reader a thing (books and notes).
CREATE TABLE IF NOT EXISTS written_drafts (
  player TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  pages TEXT NOT NULL DEFAULT '[]',
  at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS written_books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  char_id TEXT,
  author TEXT NOT NULL,
  title TEXT NOT NULL,
  pages TEXT NOT NULL,
  region INTEGER NOT NULL DEFAULT -1,
  copies INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  bound_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS written_books_player ON written_books (player, bound_at);
CREATE TABLE IF NOT EXISTS written_reports (
  kind TEXT NOT NULL,
  item INTEGER NOT NULL,
  reporter TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  PRIMARY KEY (kind, item, reporter)
);
