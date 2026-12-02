-- BUNNYFALL (2026-12-02): a look per character (src/net/skinLaw.js, server-account/src/skins.js). Each character keeps a default
-- skin and a rule per situation (swim, ride, ...); `rules` is the JSON of situation -> skin id. A skin ban clears them.
CREATE TABLE IF NOT EXISTS skin_looks (
  player       TEXT NOT NULL,
  char_id      TEXT NOT NULL,
  default_skin TEXT,
  rules        TEXT NOT NULL DEFAULT '{}',
  updated_at   INTEGER NOT NULL,
  PRIMARY KEY (player, char_id)
);
