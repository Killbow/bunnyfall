-- BUNNYFALL (2026-11-29): THE LUNGARIS CAMP WARDEN'S POLL (src/net/hopersHold.js CAMP_CHOICES, server-account/src/hopersHold.js).
-- One row an account: the primary key is the vote, so a second one changes nothing. `choice` is a CAMP_CHOICES id.
CREATE TABLE IF NOT EXISTS hold_votes (
  player TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  choice TEXT NOT NULL,
  at INTEGER NOT NULL
);
