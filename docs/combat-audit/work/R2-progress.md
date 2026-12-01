# R2 progress (one damage path, identical numbers)

Worktree `.claude/worktrees/r2-damage-path`. Base: `combat/integration` `d8d41898c` (R0 + R1).

## PR A - R2.1 + R2.2 (branch `combat/r2-damage-path`, base `combat/integration`)

Done:
- `tools/combatAudit/foeDoorCases.mjs` + `docs/combat-audit/data/foe_door_cases.csv` (baseline recorded on the base
  hosts, before extraction; first commit `1d8bc8fac`, extended by the starCircle target, re-recorded on the base host
  files copied from `d8d41898c`).
  - exterior: `createExteriorFoes` is built in node with inert stubs, its own `damageFoe` is called (online: `setNet({})`).
  - dungeon: `buildDungeonContext` cannot run in node; its `damageFoe` and the closures it calls are lifted from source
    with acorn and evaluated with the host's real imports (any `_foeDoor*` declaration is lifted too).
  - cases: source (melee, spell, whole, peer, round, foe, bypass) x target (plain, staffBoss, sifrit, titanheart, ward,
    traitBoss, shielded, starCircle) x n (1, 4), 3 writes each. `--check` compares with the CSV.
  - mutation check: changing STAR_CIRCLE_SHARE use or the court spell share in foeDoor.js makes `--check` fail.
- `src/combat/core/foeDoor.js` `applyFoeDamage(foe, amount, opts, deps)`, modes `FOE_DOOR_EXTERIOR` / `FOE_DOOR_DUNGEON`,
  `deps.between` = the host step between striker side and health side (HUD marks, puppet diverts, hostility).
- `exteriorFoes.js damageFoe` and `dungeonContext.js damageFoe` are wrappers (gates, door, then bout/death/wind-up/knock).
  Dungeon deps live in hoisted `_foeDoorDeps()` (built on first blow: no TDZ during the build's awaits).
- Cards: new `damage-packet-and-foe-door`; `damage-and-hit-resolution-across-modes` updated.

Results (PR A, commit f6af79127 + cards):
- golden.mjs --check: every probe identical (meleeCore 187 s).
- foeDoorCases.mjs --check: identical (224 cases x 3 writes, both modes).
- R1 probes netProbe, eqpProbes, staProbes, xvItemsNet, xvMagicBosses, xvOver100, ballistaBurst, cleaveOnce: no FAIL or
  REGRESSED line, and each prints byte-for-byte what it printed with the base hosts.
- npm run lint, npm run types, worldBudgetCheck, routesCheck, codex:check: pass. npx vite build: EMFILE (known).
- Cards also touched: boss-traits-striker-and-owner-halves (bossTakeAt now called from the door).

## PR B - R2.3 + R2.4 (branch `combat/r2-damage-packet`, base `combat/r2-damage-path`)

Not started yet.
