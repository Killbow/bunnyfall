-- Commissions paid in gold (RP16, server-account/src/goldCommissions.js): the poster's gold leaves their realm record
-- into this row's escrow when it is posted; the crafter is paid, or the poster refunded, by a post letter carrying gold.
-- Separate from `commissions` (Imperial Argents), whose ledger and state machine are unchanged.
CREATE TABLE IF NOT EXISTS gold_commissions (
  id          TEXT PRIMARY KEY,
  poster      TEXT NOT NULL,
  poster_char TEXT NOT NULL,
  crafter     TEXT,
  region      INTEGER NOT NULL CHECK (region >= 0 AND region <= 61),
  recipe      TEXT NOT NULL,
  quality     INTEGER CHECK (quality IS NULL OR (quality >= 0 AND quality <= 4)),
  pay         INTEGER NOT NULL CHECK (pay >= 1 AND pay <= 1000000),
  tax         INTEGER NOT NULL DEFAULT 0 CHECK (tax >= 0),
  at          INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  state       TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'filled', 'withdrawn', 'declined', 'expired')),
  closed_at   INTEGER,
  returned    INTEGER NOT NULL DEFAULT 0 CHECK (returned IN (0, 1)),
  provenance  TEXT,
  filled_char TEXT,
  fill_rid    TEXT,
  rid         TEXT NOT NULL,
  n           TEXT NOT NULL,
  fn          TEXT,
  UNIQUE (poster, rid),
  FOREIGN KEY (poster) REFERENCES players(id) ON DELETE CASCADE,
  FOREIGN KEY (crafter) REFERENCES players(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_gold_commissions_poster ON gold_commissions (poster, state);
CREATE INDEX IF NOT EXISTS idx_gold_commissions_crafter ON gold_commissions (crafter, state);
CREATE UNIQUE INDEX IF NOT EXISTS idx_gold_commissions_fill ON gold_commissions (crafter, fill_rid) WHERE fill_rid IS NOT NULL;
