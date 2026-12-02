-- ENGINE FALL (2026-12-02) - THE ROYAL WAGON'S ENGINE FALLS, AND ITS CINDERS.
--
--   npx wrangler d1 migrations apply daggerfall-accounts --remote
--
-- Applied exactly once through the `d1_migrations` ledger, which the
-- deploy runs. Deploy the relay first: it signs the receipts this service
-- counts.
--
-- Every two hours a wagon engine falls at a site the players call. The
-- relay keeps the fall's ledger and, when it is won, signs a receipt for
-- each account that fought it (src/net/engineFall/engineReceipt.js - `n1`,
-- under GATE_SIGNING_KEY). The account it names carries it here; this
-- service verifies it with the relay's public half and credits Star
-- Cinders once (server-account/src/engineFall.js claimEngine).
--
-- engine_falls   ONE ROW A FALL AN ACCOUNT FOUGHT - the primary key is (n,
--                account), `n` the fall's number: a receipt counts once
--                whatever happens to it. `waves` and `boss` are what the
--                receipt said, `heart` is the Heart Cinder the SERVER's own
--                die gave this claim (1 or 0, never read from a receipt).
--                `cid` is the device's claim id, so a retry of an answer
--                lost after the commit finds the row its own.
-- engine_cinders ONE ROW AN ACCOUNT: its balance of Star Cinders and of
--                Heart Cinders. Credited in the same batch as the row above,
--                and only when that insert wrote a row.
--
-- A guest writes no rows. CASCADE: an account that is gone takes both.
CREATE TABLE IF NOT EXISTS engine_falls (
  n       INTEGER NOT NULL,
  account TEXT NOT NULL,
  cid     TEXT,
  waves   INTEGER NOT NULL,
  boss    INTEGER NOT NULL,
  heart   INTEGER NOT NULL DEFAULT 0,
  at      INTEGER NOT NULL,
  PRIMARY KEY (n, account),
  FOREIGN KEY (account) REFERENCES players(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS engine_cinders (
  account TEXT PRIMARY KEY,
  cinders INTEGER NOT NULL DEFAULT 0,
  hearts  INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (account) REFERENCES players(id) ON DELETE CASCADE
);
