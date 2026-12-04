-- BUNNYFALL (2026-12-04, mech companion): a character's mech (server-account/src/mineMech.js).
-- mine_mech ONE ROW A CHARACTER: the step of eight its mech is built to (0 none), bought in order with the Stores' own
--           ore and, for the last two, its mech parts (mine_mech_parts, 0250).
-- CASCADE: an account that is gone takes it.
CREATE TABLE IF NOT EXISTS mine_mech (
  player  TEXT NOT NULL,
  char_id TEXT NOT NULL,
  step    INTEGER NOT NULL DEFAULT 0 CHECK (step BETWEEN 0 AND 8),
  PRIMARY KEY (player, char_id),
  FOREIGN KEY (player) REFERENCES players(id) ON DELETE CASCADE
);
