-- BUNNYFALL (2026-12-03, cavern boss): Vaskarra's kills paid (server-account/src/mineWidow.js).
-- mine_widow_kills ONE ROW AN ACCOUNT A KILL: `id` is the receipt's mine, reset and account, so a kill pays one
--                  character of the account once, whoever carries its receipt twice. `nonce` is the request's own: the
--                  Stores, the XP and the mech part are written only where this request's row took.
-- mine_mech_parts  ONE ROW A CHARACTER: its count of mech parts (bound by nature: a count, never an item), spent by
--                  the mech (Phase 4). No cap.
-- CASCADE: an account that is gone takes both.
CREATE TABLE IF NOT EXISTS mine_widow_kills (
  id      TEXT PRIMARY KEY,
  player  TEXT NOT NULL,
  char_id TEXT NOT NULL,
  at      INTEGER NOT NULL,
  nonce   TEXT NOT NULL,
  FOREIGN KEY (player) REFERENCES players(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS mine_mech_parts (
  player  TEXT NOT NULL,
  char_id TEXT NOT NULL,
  parts   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (player, char_id),
  FOREIGN KEY (player) REFERENCES players(id) ON DELETE CASCADE
);
