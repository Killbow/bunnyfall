-- BUNNYFALL MERCHANT'S COUNTER, PHASE C (docs/superpowers/specs/2026-12-03-merchant-counter-phase-c-design.md): the
-- market stall (counterStall.js, src/net/counterStallLaw.js). A row is rented at a town's Wagon Yard ('held': until is
-- the hold's end, nothing paid), set down outdoors in that town ('up': the spot in the camp frame, until is the rental's
-- end) and ends 'down' when it is packed up or lapses. Its stock is ordinary trader listings with vendor_map = map_id and
-- vendor_id = id. The band is the town's prosperity band the client named when it rented or last renewed (the fee's).
CREATE TABLE IF NOT EXISTS counter_stalls (
  id TEXT PRIMARY KEY, player TEXT NOT NULL, char_id TEXT NOT NULL, owner_name TEXT NOT NULL DEFAULT '',
  map_id INTEGER NOT NULL, region INTEGER NOT NULL, band TEXT NOT NULL,
  px INTEGER, py INTEGER, x REAL, y REAL, z REAL, yaw REAL NOT NULL DEFAULT 0,
  state TEXT NOT NULL CHECK (state IN ('held','up','down')),
  rented_at INTEGER NOT NULL, placed_at INTEGER, until INTEGER NOT NULL
);
-- One stall per account, held or standing: two characters or two tabs renting at once leave one row.
CREATE UNIQUE INDEX IF NOT EXISTS counter_stalls_one ON counter_stalls (player) WHERE state IN ('held', 'up');
-- "Stalls near" reads a pixel box; the trader and patron paths read a town's standing stalls.
CREATE INDEX IF NOT EXISTS counter_stalls_pixel ON counter_stalls (px, py) WHERE state = 'up';
CREATE INDEX IF NOT EXISTS counter_stalls_map ON counter_stalls (map_id) WHERE state = 'up';
