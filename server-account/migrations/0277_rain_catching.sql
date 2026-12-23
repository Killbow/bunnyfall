-- RAIN CATCHING (2026-12-23): node_harvests learns the kind `water`, a Rain Bucket emptied into Rain Water (its node the
-- bucket's own key, `rain:<x>:<y>:<day>:<id>`, src/net/rainLaw.js). SQLite cannot widen a CHECK in place: the table is
-- rebuilt with every column and index carried over.
CREATE TABLE IF NOT EXISTS node_harvests_new (
  day              INTEGER NOT NULL,
  node             TEXT NOT NULL,
  kind             TEXT NOT NULL CHECK (kind IN ('herbs', 'food', 'ore', 'stone', 'logs', 'hide', 'fish', 'water')),
  player           TEXT NOT NULL,
  char_id          TEXT NOT NULL,
  profession       TEXT NOT NULL,
  material         TEXT NOT NULL,
  qty              INTEGER NOT NULL CHECK (qty >= 1),
  xp               INTEGER NOT NULL CHECK (xp >= 0),
  gem              TEXT,
  at               INTEGER NOT NULL,
  rid              TEXT NOT NULL,
  n                TEXT NOT NULL,
  deep_unconfirmed INTEGER NOT NULL DEFAULT 0 CHECK (deep_unconfirmed IN (0, 1)),
  extra            TEXT,
  tier             INTEGER NOT NULL DEFAULT 0 CHECK (tier BETWEEN 0 AND 7),
  extra_qty        INTEGER NOT NULL DEFAULT 1 CHECK (extra_qty >= 1),
  trophy           INTEGER NOT NULL DEFAULT 0 CHECK (trophy IN (0, 1)),
  carry            INTEGER NOT NULL DEFAULT 0 CHECK (carry IN (0, 1)),
  school           INTEGER NOT NULL DEFAULT 0 CHECK (school IN (0, 1)),
  PRIMARY KEY (day, node, kind, player, char_id),
  UNIQUE (player, rid),
  FOREIGN KEY (player) REFERENCES players(id) ON DELETE CASCADE
);
INSERT INTO node_harvests_new (day, node, kind, player, char_id, profession, material, qty, xp, gem, at, rid, n, deep_unconfirmed, extra, tier, extra_qty, trophy, carry, school)
  SELECT day, node, kind, player, char_id, profession, material, qty, xp, gem, at, rid, n, deep_unconfirmed, extra, tier, extra_qty, trophy, carry, school FROM node_harvests;
DROP TABLE node_harvests;
ALTER TABLE node_harvests_new RENAME TO node_harvests;
CREATE INDEX IF NOT EXISTS idx_node_harvests_today ON node_harvests (player, char_id, profession, day);
CREATE INDEX IF NOT EXISTS idx_node_harvests_account ON node_harvests (player, day, profession);
CREATE INDEX IF NOT EXISTS idx_node_harvests_day ON node_harvests (day);
CREATE INDEX IF NOT EXISTS idx_node_harvests_carry_day ON node_harvests (carry, day);
CREATE INDEX IF NOT EXISTS idx_node_harvests_char_day ON node_harvests (player, char_id, day, node, kind);
