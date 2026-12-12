-- Company callings (src/net/callingWorkLaw.js): the shared state of each calling's work, one JSON row per Company
-- (contracts and Word, haze research, Eyes and leads, Hearth residents, Council votes). `rev` counts writes, so two
-- members acting together cannot both write over the same state: the second is told to try again.
CREATE TABLE IF NOT EXISTS company_calling (
  guild_id   TEXT PRIMARY KEY,
  state      TEXT NOT NULL DEFAULT '{}',
  rev        INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE
);
