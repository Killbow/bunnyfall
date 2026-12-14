-- Bard tips (decision D-9, server-account/src/tavernTips.js): a post letter can carry gold, claimed into a character
-- with the letter, and each tip is kept once by the tipper's request id.
ALTER TABLE server_post ADD COLUMN gold INTEGER NOT NULL DEFAULT 0 CHECK (gold >= 0);
CREATE TABLE IF NOT EXISTS tavern_tips (
  player   TEXT NOT NULL,
  rid      TEXT NOT NULL,
  char_id  TEXT NOT NULL,
  to_id    TEXT NOT NULL,
  gold     INTEGER NOT NULL,
  post_id  TEXT NOT NULL,
  at       INTEGER NOT NULL,
  PRIMARY KEY (player, rid)
);
CREATE INDEX IF NOT EXISTS idx_tavern_tips_day ON tavern_tips (player, at);
