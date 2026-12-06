-- BUNNYFALL (2026-12-04, kit ladder): the Mining Society's upgrades (server-account/src/mineLadder.js).
-- mine_ladder ONE ROW A CHARACTER: the rung of the four it holds (0..4), bought in order with the Stores' own ore.
-- CASCADE: an account that is gone takes it.
CREATE TABLE IF NOT EXISTS mine_ladder (
  player  TEXT NOT NULL,
  char_id TEXT NOT NULL,
  rung    INTEGER NOT NULL DEFAULT 0 CHECK (rung BETWEEN 0 AND 4),
  PRIMARY KEY (player, char_id),
  FOREIGN KEY (player) REFERENCES players(id) ON DELETE CASCADE
);
