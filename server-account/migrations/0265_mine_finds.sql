-- BUNNYFALL (2026-12-12, mine situations): a cavern situation's shares paid (server-account/src/mineFind.js).
-- mine_finds ONE ROW AN ACCOUNT A FIND: `id` is the receipt's mine, reset, account and find kind, so a share pays one
--            character of the account once, whoever carries its receipt twice. `nonce` is the request's own: the
--            Stores, the Survey Seals and the XP are written only where this request's row took.
-- CASCADE: an account that is gone takes it.
CREATE TABLE IF NOT EXISTS mine_finds (
  id      TEXT PRIMARY KEY,
  player  TEXT NOT NULL,
  char_id TEXT NOT NULL,
  at      INTEGER NOT NULL,
  nonce   TEXT NOT NULL,
  FOREIGN KEY (player) REFERENCES players(id) ON DELETE CASCADE
);
