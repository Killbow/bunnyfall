-- L2 (D-5 a, 2026-12-16): Company territory credited from server-decided work (harvest, craft, farm chore), capped
-- per member account per UTC day (src/net/territoryLaw.js WORK_TERRITORY_DAY_MAX). Additive: one new table.
-- `last` and `n` are the amount and nonce of the latest credit, so the same batch credits exactly what it banked.
-- Rows older than WORK_TERRITORY_KEEP_DAYS are dropped by the next credit from the same account.
CREATE TABLE IF NOT EXISTS company_territory_work (
  day       INTEGER NOT NULL,
  guild_id  TEXT NOT NULL,
  player    TEXT NOT NULL,
  xp        INTEGER NOT NULL CHECK (xp >= 0),
  last      INTEGER NOT NULL CHECK (last >= 0),
  n         TEXT NOT NULL,
  PRIMARY KEY (day, guild_id, player),
  FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_company_territory_work_player ON company_territory_work (player, day);
