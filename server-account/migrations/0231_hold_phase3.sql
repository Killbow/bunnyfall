-- BUNNYFALL (2026-12-01, the owner: "phase 3 of the lungaris project ... reset the score and make the new score start from 0"):
-- HOPER'S HOLD PHASE THREE. Every donation now says which phase of the supply drive it went to and when (unix seconds).
-- The rows already here are phases one and two (phase 2 by default); the meter counts only phase 3 rows, so it starts at 0.
-- Players keep the points they earned. `at` lets the service cap what one account gives in a UTC day (HOLD_DAILY_CAP).
ALTER TABLE hold_donations ADD COLUMN phase INTEGER NOT NULL DEFAULT 2;
ALTER TABLE hold_donations ADD COLUMN at INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS hold_donations_phase ON hold_donations(phase, player, at);
