-- BUNNYFALL (2026-12-01, RP suite "Who you are"): a player's report of an RP profile's words, read and acted on by staff
-- (`/story reports`, `/story clear <name>` in chat; server-account/src/rpProfile.js).
CREATE TABLE IF NOT EXISTS rp_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  character TEXT NOT NULL,
  name TEXT NOT NULL,
  reporter TEXT NOT NULL,
  why TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL,
  closed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS rp_reports_open ON rp_reports (closed, id);
CREATE INDEX IF NOT EXISTS rp_reports_by ON rp_reports (reporter, at);
