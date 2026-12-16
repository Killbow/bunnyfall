-- Venues (RP11-RP15, server-account/src/venues.js, src/net/venueLaw.js): a record on a private home that names it a
-- tavern (or inn, shop, hall, chapel), with a description, an open-until time and the staff the owner named. Rows go
-- with the home; a venue whose home changed hands reads as gone (venues.player must still own it). A Company hall's
-- venue names its Company (guild_id) and stands while the Company holds the hall; its Captain acts as the owner.
CREATE TABLE IF NOT EXISTS venues (
  map_id       INTEGER NOT NULL,
  building_key INTEGER NOT NULL,
  player       TEXT NOT NULL,
  char_id      TEXT NOT NULL,
  guild_id     TEXT,
  region       INTEGER NOT NULL,
  kind         TEXT NOT NULL,
  name         TEXT NOT NULL,
  descr        TEXT NOT NULL DEFAULT '',
  open_until   INTEGER,
  opened_by    TEXT,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  PRIMARY KEY (map_id, building_key),
  FOREIGN KEY (map_id, building_key) REFERENCES homes(map_id, building_key) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_venues_open ON venues (open_until);
CREATE INDEX IF NOT EXISTS idx_venues_player ON venues (player);
CREATE TABLE IF NOT EXISTS venue_staff (
  map_id       INTEGER NOT NULL,
  building_key INTEGER NOT NULL,
  player       TEXT NOT NULL,
  role         TEXT NOT NULL,
  granted_at   INTEGER NOT NULL,
  PRIMARY KEY (map_id, building_key, player),
  FOREIGN KEY (map_id, building_key) REFERENCES venues(map_id, building_key) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_venue_staff_player ON venue_staff (player);
-- Append-only record of what owners and staff did at a venue (decision D-13: hosting is scoped and audited).
CREATE TABLE IF NOT EXISTS venue_audit (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  map_id       INTEGER NOT NULL,
  building_key INTEGER NOT NULL,
  actor        TEXT NOT NULL,
  act          TEXT NOT NULL,
  detail       TEXT NOT NULL DEFAULT '',
  at           INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_venue_audit_place ON venue_audit (map_id, building_key, at);
