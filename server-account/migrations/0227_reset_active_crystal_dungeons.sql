-- Retire open keys without announcing player victories or reusing a live client's key.
DELETE FROM elite_dungeon_presence WHERE key IN (SELECT key FROM elite_dungeons WHERE cleared_at IS NULL);
UPDATE elite_dungeons SET cleared_at = 0 WHERE cleared_at IS NULL;
