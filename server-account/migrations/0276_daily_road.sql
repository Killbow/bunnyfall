-- BUNNYFALL (2026-12-22): the Daily Road, three errands a UTC day for each account (src/net/dailyRoad/dailyRoadLaw.js,
-- server-account/src/dailyRoad.js). The errands are picked by the law and checked against records the game already
-- keeps; the pay is a Marks ledger line of kind 'daily' (rid daily:<day>:<slot>, and daily:<day>:all for the bonus),
-- so this table holds only the day's one swap.
--
-- daily_road_rerolls  ONE ROW AN ACCOUNT AND UTC DAY: the slot the account swapped that day.
CREATE TABLE IF NOT EXISTS daily_road_rerolls (
  account TEXT    NOT NULL,
  day     INTEGER NOT NULL,
  slot    INTEGER NOT NULL CHECK (slot >= 0 AND slot <= 2),
  at      INTEGER NOT NULL,
  PRIMARY KEY (account, day),
  FOREIGN KEY (account) REFERENCES players(id) ON DELETE CASCADE
) WITHOUT ROWID;

-- The errand reads count a day's rows by account; these two tables had no index that starts with the account.
CREATE INDEX IF NOT EXISTS boss_claims_player_at ON boss_claims (player, at);
CREATE INDEX IF NOT EXISTS engine_falls_account_at ON engine_falls (account, at);
