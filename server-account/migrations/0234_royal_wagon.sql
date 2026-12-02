-- ROYAL WAGON (2026-12-02) - AN ACCOUNT'S ROYAL WAGON TIERS AND ITS HOMING STAR.
--
--   npx wrangler d1 migrations apply daggerfall-accounts --remote
--
-- Applied exactly once through the `d1_migrations` ledger, which the
-- deploy runs.
--
-- royal_wagon  ONE ROW AN ACCOUNT, written at its first tier: the tier of
--              each upgrade track (speed 0..5, security 0..10, homing
--              0..5; src/net/royalWagon/royalWagonLaw.js ROYAL_MAX) and
--              `homing_at`, the epoch second the homing star was last used
--              (0 = never). A tier is sold by one guarded UPDATE (track =
--              from + 1 WHERE track = from) in the same batch as the save's
--              gold and the engine_cinders debit
--              (server-account/src/royalWagon.js buyRoyalTier).
--
-- A guest writes no row. CASCADE: an account that is gone takes it.
CREATE TABLE IF NOT EXISTS royal_wagon (
  account   TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  speed     INT NOT NULL DEFAULT 0,
  security  INT NOT NULL DEFAULT 0,
  homing    INT NOT NULL DEFAULT 0,
  homing_at INT NOT NULL DEFAULT 0
);
