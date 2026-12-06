-- The bestiary kit's hidden bosses: the titles an account earned by a character's first kill of a boss (its file's
-- `rewards.title`), space-separated, added once by the claim's batch (server-account/src/bestiary.js claimBoss) and read
-- by titlesHeld (server-account/src/titles.js).
ALTER TABLE players ADD COLUMN boss_titles TEXT NOT NULL DEFAULT '';
