-- RP9: a board note may be a listing: a category (adventure or event; NULL is a plain note) and an optional start
-- time in unix seconds (src/net/boardLaw.js noteWords). Additive: old notes read as plain notes with no start.
ALTER TABLE board_notes ADD COLUMN kind TEXT;
ALTER TABLE board_notes ADD COLUMN starts_at INTEGER;
