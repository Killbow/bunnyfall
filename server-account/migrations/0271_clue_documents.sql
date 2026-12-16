-- Clue documents (RP8, server-account/src/clues.js, src/net/clueLaw.js): a clue's text, kept apart from player books,
-- with an id that is not a counter, and the people who may read it (holders and participants). readBook is unchanged.
CREATE TABLE IF NOT EXISTS clue_documents (
  id          TEXT PRIMARY KEY,
  author      TEXT NOT NULL,
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  revealed_at INTEGER,
  at          INTEGER NOT NULL,
  FOREIGN KEY (author) REFERENCES players(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_clue_documents_author ON clue_documents (author, at);
CREATE TABLE IF NOT EXISTS clue_access (
  clue_id    TEXT NOT NULL,
  player     TEXT NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('holder', 'participant')),
  granted_at INTEGER NOT NULL,
  PRIMARY KEY (clue_id, player, kind),
  FOREIGN KEY (clue_id) REFERENCES clue_documents(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_clue_access_player ON clue_access (player, kind);
