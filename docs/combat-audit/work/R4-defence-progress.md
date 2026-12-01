# R4 progress, defence half (R4.1 guard floor, R4.2 glance)

Worktree `.claude/worktrees/r4-defence`. Base: `combat/integration` `33f1ecbb6` (R0-R3). The enemy, boss and ally half
(R4.3-R4.5) runs in a parallel worktree; this half touches no enemy, encounter, boss or ally file.

## R4.1 guard floor (branch `combat/r4-1-floor`, base `combat/integration`)

Done:
- `src/combat/balance/defence.js` (new leaf): `DEFENCE.GUARD` `{ floor: 0.15, kneeKeep: 0.40 }` and `guardComposite`:
  the product of every guard's keep bent on -ln(keep) with R3's `hyperbolicAboveKnee` (whole down to 0.40, towards
  0.15; 0.15 only for a keep of 0). `balanceConfig.js` re-exports it in one line; `BALANCE.enforce.defence` is left as
  it was so the two R4 halves do not both edit that table (flip it at the R4 merge).
- `src/combat/core/playerDoor.js`: `guardFloor(dmg, guarded, tail, evade)` and the door order: evasion roll,
  `playerDamageMods` (guard registries, Bulwark), floor, hit caps, Shield pool. The composite counts:
  - the formula tail's guards: shield-block share (`registerBlowTakenMod(..., { guard: true })`, `blowTakenGuardScale`)
    and the racial guard (`racialGuardKeep`), noted by `formulas.js` with `noteTailGuard` on a foe blow at the player
    and taken by the next foe blow through the door;
  - what `playerDamageMods` let through (`guarded / dmg`, so rounding, owed carries and Bulwark count as they are);
  - the evasions as expected value: `registerPlayerBlowEvasion(name, fn, chanceOf)`; `playerEvadeChance` combines
    them as independent chances. Chances added for Firmament evade, the martial paths (Dancer's Step, Phantom Strike's
    window), the Seer's Foresight; Dawnward and the Raven's evasion moved out of `lootDamageMod` into `lootEvade`
    (`lootEvadeChance`: Dawnward one blow in `charges + 1`).
  - Unyielding moved out of `lootDamageMod` into `registerPlayerBlowCap` (`lootBlowCap`), after the floor (spec A RT-02).
  - A mod that returns 0 (the editor, Ketch "down", the Elite Breach witness) is a veto the floor does not lift.
- Probes: `staEhp.mjs` gains `guardKeepRaw` / `guardKeep` / `clsEhpAllGuardsRaw` / `clsEhpAllGuards` per build (every
  registry at its top through `guardRoom`, the build's own shield-block share, the largest racial guard 15%, every
  evasion at its top: Raven 15%, Dawnward 1/6, Firmament 10%, Phantom Strike 1/3, Foresight 1/8 = 62.8%) and a PASS
  line; `staProbes.mjs` `STA-guard-floor` (the stack through `hurtPlayer`, 20,000 seeded blows) and
  `STA-cap-after-floor`; `STA-zero-floor` text says a 0 is a veto. `staBuffs.mjs` rows say where each guard sits.
- Cards: new `defence-guard-floor-and-glance`; `power-ceiling-overview`, `combat-formulas-and-power-ceiling`,
  `damage-and-hit-resolution-across-modes`, `damage-packet-and-foe-door`, `arcane-path-passives-and-signature-riders`.

Acceptance (`staEhp.mjs`, `sta_ehp_physical.csv`; before = the same stack without the floor):

| tier | build | guard keep before | after | class-foe EHP, all guards, before | after |
|---|---|---|---|---|---|
| early L5 | light / mage | 0.0339 | 0.1982 | 2,245 / 1,472 | 383 / 251 |
| early L5 | heavy / hybrid | 0.0298 | 0.1963 | 4,914 | 746 |
| mid L20 | light / heavy / mage / hybrid | 0.0339 / 0.0298 / 0.0339 / 0.0298 | 0.1982 / 0.1963 / 0.1982 / 0.1963 | 7,196 / 33,762 / 4,066 / 22,736 | 1,229 / 5,125 / 694 / 3,451 |
| end L40 | light / heavy / mage / hybrid | 0.0339 / 0.0298 / 0.0339 / 0.0298 | 0.1982 / 0.1963 / 0.1982 / 0.1963 | 16,180 / 143,381 / 9,263 / 77,162 | 2,763 / 21,763 / 1,582 / 11,712 |

Composite keep >= 0.15 for every build: **PASS**. `STA-guard-floor`: raw 2.99% -> 20.0% landed (curve 19.6%).
The armour-only columns of `sta_ehp_physical.csv` do not move in R4.1 (no guard in that measurement).

`golden.mjs --check --only staEhp,meleeCore`: meleeCore **same** (the floor never binds without guards; the tail note
draws no roll), staEhp differs (the new columns). Checks: `npm run lint` (changed files), `npm run types`,
`worldBudgetCheck`, `routesCheck`, `codex:check` pass; `tools/combatAbilities.test.mjs` 21/21; `eqpProbes`,
`xvItemsNet`, `netProbe`, `gapPeripheral`, `staBuffs` run clean.
