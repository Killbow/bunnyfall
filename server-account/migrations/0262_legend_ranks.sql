-- Legend ranks (src/net/legendLaw.js): the rank a character holds, 0 to 10, raised one chapter at a time by
-- /v1/legend/chapter (server-account/src/legend.js claimLegendChapter), and the highest rank any of an account's
-- characters has reached, which grants the account its Legend titles (server-account/src/titles.js titlesHeld).
ALTER TABLE renown_tracks ADD COLUMN legend INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN legend_best INTEGER NOT NULL DEFAULT 0;
