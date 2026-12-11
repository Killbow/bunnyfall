-- Company callings (src/net/callingLaw.js): each Company's Chronicle. `chapter` is the last chapter any member
-- finished, `facts` the choices those chapters recorded (a JSON object of short words), read by later chapters.
-- company_chronicle_log keeps who finished which chapter first, for the Company page.
CREATE TABLE IF NOT EXISTS company_chronicle (
  guild_id   TEXT PRIMARY KEY,
  chapter    INTEGER NOT NULL DEFAULT 0,
  facts      TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS company_chronicle_log (
  guild_id   TEXT NOT NULL,
  chapter    INTEGER NOT NULL,
  name       TEXT NOT NULL,
  facts      TEXT NOT NULL DEFAULT '{}',
  at         INTEGER NOT NULL,
  PRIMARY KEY (guild_id, chapter),
  FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE
);
