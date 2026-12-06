-- BUNNYFALL (2026-12-06, quest files): shared moments (server-account/src/moments.js, the law in src/quests/momentLaw.js).
-- world_moments ONE ROW A MOMENT: a key one player's quest set for the whole world, e.g. `wayrest.ferry-closed`. The
--               first set stands: a later set finds the row and changes nothing. Staff can clear one
--               (/v1/staff/moments/clear), after which the next set stands.
-- No foreign key: a moment outlives the account and the character that set it.
CREATE TABLE IF NOT EXISTS world_moments (
  key     TEXT PRIMARY KEY,
  value   TEXT,
  quest   TEXT NOT NULL DEFAULT '',
  char_id TEXT,
  player  TEXT,
  at      INTEGER NOT NULL
);
