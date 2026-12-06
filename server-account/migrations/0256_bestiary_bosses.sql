-- BESTIARY KIT (2026-12-06) - HIDDEN BOSSES: WHO KILLED WHICH, THE WEEKLY LOCK, AND THE PLAQUES.
--
--   npx wrangler d1 migrations apply daggerfall-accounts --remote
--
-- Deploy the relay first: it signs the receipts this service counts (`z1`, src/net/bestiary/bossReceipt.js, under
-- GATE_SIGNING_KEY). The account a receipt names carries it here (server-account/src/bestiary.js claimBoss).
--
-- boss_kills   ONE ROW A CHARACTER AND BOSS: its first rewarded kill and its last. `char_id` is the receipt's
--              character (a realm character, or `a:<account>` without one). A kill rewards exclusively the first
--              time, ordinarily once `last_at` is a week old, and not at all inside the week; only a rewarded kill
--              moves `last_at`.
-- boss_claims  ONE ROW A KILL A CHARACTER CLAIMED - (boss, char_id, k), `k` the relay's wake time: a receipt counts
--              once, and its replay answers the spoils it was given.
-- boss_plaques ONE ROW A BOSS: the names of its first killers ever (a JSON list), written once.
--
-- A guest writes no rows. CASCADE: an account that is gone takes its kills and claims; a plaque stays.
CREATE TABLE IF NOT EXISTS boss_kills (
  char_id  TEXT NOT NULL,
  player   TEXT NOT NULL,
  boss     TEXT NOT NULL,
  first_at INTEGER NOT NULL,
  last_at  INTEGER NOT NULL,
  PRIMARY KEY (char_id, boss),
  FOREIGN KEY (player) REFERENCES players(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS boss_claims (
  boss    TEXT NOT NULL,
  char_id TEXT NOT NULL,
  k       INTEGER NOT NULL,
  player  TEXT NOT NULL,
  spoils  TEXT NOT NULL,
  at      INTEGER NOT NULL,
  PRIMARY KEY (boss, char_id, k),
  FOREIGN KEY (player) REFERENCES players(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS boss_plaques (
  boss  TEXT PRIMARY KEY,
  names TEXT NOT NULL,
  at    INTEGER NOT NULL
);
