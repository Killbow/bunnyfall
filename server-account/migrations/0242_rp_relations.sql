-- BUNNYFALL (2026-12-01, RP suite "Who you are"): one character's word about another (src/net/rpProfileLaw.js RP_KINDS).
-- One-sided by design: a row forces nothing on the other character. Public rows show on the Story tab; a pair of
-- public rows each naming the other reads as mutual.
CREATE TABLE IF NOT EXISTS rp_relations (
  character TEXT NOT NULL REFERENCES realm_characters(id) ON DELETE CASCADE,
  other TEXT NOT NULL REFERENCES realm_characters(id) ON DELETE CASCADE,
  player TEXT NOT NULL,
  kind TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  public INTEGER NOT NULL DEFAULT 1,
  at INTEGER NOT NULL,
  PRIMARY KEY (character, other)
);
CREATE INDEX IF NOT EXISTS rp_relations_other ON rp_relations (other, character);
