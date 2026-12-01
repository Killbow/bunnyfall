-- BUNNYFALL RP SUITE, SCENE BEACONS (server-account/src/storyteller.js, src/net/storytellerLaw.js): an open scene marked
-- on the held map for everyone at a map pixel, until it is closed or `ends_at` passes. One standing beacon a player.
CREATE TABLE IF NOT EXISTS scene_beacons (
  id         INTEGER PRIMARY KEY,
  player     TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  host_name  TEXT NOT NULL,
  px         INTEGER NOT NULL,
  py         INTEGER NOT NULL,
  place      TEXT NOT NULL DEFAULT '',
  text       TEXT NOT NULL,
  starts_at  INTEGER NOT NULL,
  ends_at    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_scene_beacons_ends ON scene_beacons (ends_at);
CREATE INDEX IF NOT EXISTS idx_scene_beacons_player ON scene_beacons (player, ends_at);
