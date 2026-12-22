-- DUSK DUNGEONS (server-account/src/dusk.js, src/net/dusk/duskLaw.js): one row a burned Dusk Amulet.
--
-- dusk_runs  ONE ROW A RUN: its number is the Dusk Dungeon's room (1..499999), `site` the dungeon's map id, `burner`
--            the account that burned the amulet and `char_id` its seated realm character (or `a:<account>`), which
--            the day's burns count against. `members` is a JSON list of 1 to 4 account ids, the burner first: they may
--            enter the run and mine its Star Glass veins (svein:<run>:<slot> in node_harvests).
CREATE TABLE IF NOT EXISTS dusk_runs (
  id      INTEGER PRIMARY KEY,
  site    INTEGER NOT NULL,
  burner  TEXT NOT NULL,
  char_id TEXT NOT NULL,
  members TEXT NOT NULL,
  day     INTEGER NOT NULL,
  at      INTEGER NOT NULL,
  FOREIGN KEY (burner) REFERENCES players(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS dusk_runs_at ON dusk_runs (at);
CREATE INDEX IF NOT EXISTS dusk_runs_day ON dusk_runs (burner, char_id, day);
