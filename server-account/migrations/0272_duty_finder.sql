-- DUTY FINDER (server-account/src/duty.js, src/net/duty/dutyLaw.js): queue tickets at a Hunters' Lodge, the runs the
-- matchmaker forms from them, and who entered each run, which counts the daily runs (eight a character a UTC day).
--
-- duty_queue    ONE ROW A WAITING PARTY, keyed by the account that queued it. `members` is a JSON list of 1 to 4
--               account ids, the leader first. `fill` 1 waits for others to make four; 0 goes as the party stands.
--               `run` is set once the matchmaker places the ticket; such rows are cleared at the next read.
-- duty_runs     ONE ROW A RUN: its number is its dungeon room (1..499999), its duty, and the members it was formed for.
-- duty_entries  ONE ROW A MEMBER WHO ENTERED A RUN: the row is the day's count, so entering the same run again costs
--               nothing. `char_id` is the seated realm character, or `a:<account>` without one.
CREATE TABLE IF NOT EXISTS duty_queue (
  leader  TEXT PRIMARY KEY,
  duty    TEXT NOT NULL,
  members TEXT NOT NULL,
  size    INTEGER NOT NULL,
  fill    INTEGER NOT NULL,
  at      INTEGER NOT NULL,
  run     INTEGER,
  FOREIGN KEY (leader) REFERENCES players(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS duty_runs (
  id      INTEGER PRIMARY KEY,
  duty    TEXT NOT NULL,
  members TEXT NOT NULL,
  at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS duty_runs_at ON duty_runs (at);

CREATE TABLE IF NOT EXISTS duty_entries (
  run     INTEGER NOT NULL,
  player  TEXT NOT NULL,
  char_id TEXT NOT NULL,
  day     INTEGER NOT NULL,
  at      INTEGER NOT NULL,
  PRIMARY KEY (run, player),
  FOREIGN KEY (player) REFERENCES players(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS duty_entries_day ON duty_entries (player, char_id, day);
