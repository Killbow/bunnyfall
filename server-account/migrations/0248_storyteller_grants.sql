-- BUNNYFALL RP SUITE, STORYTELLER TOOLS (server-account/src/storyteller.js, src/net/storytellerLaw.js): staff lend a player
-- the storyteller's tools until `storyteller_until` (unix seconds; 0 none). The game's mint signs it into the token as
-- `sy`, and the relay reads it; `storyteller_by` names who granted it.
ALTER TABLE players ADD COLUMN storyteller_until INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN storyteller_by TEXT;
