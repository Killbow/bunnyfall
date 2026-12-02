-- BUNNYFALL (2026-12-01, RP suite "Who you are"): a character's RP profile and RP status (src/net/rpProfileLaw.js,
-- server-account/src/rpProfile.js). One row a realm character. `body` is the profile's fields as JSON, cleaned and
-- masked by the law; `name` is the character's name as the player last showed it, which readers ask by with the
-- account. `status` is an RP_STATUSES word ('' none). `cleared_by` is set when staff removed the words.
CREATE TABLE IF NOT EXISTS rp_profiles (
  character TEXT PRIMARY KEY REFERENCES realm_characters(id) ON DELETE CASCADE,
  player TEXT NOT NULL,
  name TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT '',
  status_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0,
  cleared_by TEXT
);
CREATE INDEX IF NOT EXISTS rp_profiles_by_name ON rp_profiles (player, name COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS rp_profiles_looking ON rp_profiles (status, status_at);
