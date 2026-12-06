-- BUNNYFALL WRITTEN WORLD (2026-12-06): a note a storyteller signs with another name (/npcnote, the chat box's DM bar).
-- `as_name` is the name readers see in place of the author's; NULL for every ordinary note. `name` keeps the author's
-- own character name, which note keepers (staff and Dungeon Masters) still see.
--
-- Applied exactly once through the `d1_migrations` ledger.
ALTER TABLE world_notes ADD COLUMN as_name TEXT;
