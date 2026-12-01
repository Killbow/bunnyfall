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

## R4.2 glance and armour curve (branch `combat/r4-2-glance`, base `combat/r4-1-floor`)

Reading of the acceptance: 13 A3 sets "heavy / light / unarmoured kept (armour only) ~35% / ~60% / ~85%" (today 18% /
72% / 85%) and "Dodging 100 + AGI 100 avoid ~25% of blows". The fix plan's "heavy keeps 35% from armour" is read as
A3's *kept* share (heavy plate lets ~35% of a blow through), not as a 35% reduction (plate already reduces ~81%).
If the lead meant the other reading, the armour curve is one function (`armourKeepCurve`), one call site
(`pcaao.js playerArmour`) and `DEFENCE.ARMOUR`: drop those and the glance stands alone.

Done:
- `defence.js`: `DEFENCE.ARMOUR` `{ kneeKeep: 0.55, leastKeep: 0.25 }` and `armourKeepCurve` (same log-space bend as
  the guard floor); `DEFENCE.GLANCE` `{ share: 0.25, atFull: 0.44, dodgeWeight: 0.75, agilityWeight: 0.25,
  reflexSpan: 0.25, weightKg: 28 }` and `glanceChance(dodging, agility, wornKg)` = `0.44 x bend(0.75 D/100 +
  0.25 (AGI-50)/50) x (1 - kg/28)` (spec A RT-05 gate; reflex whole to 1, bent towards 1.25: at most 55%).
- `pcaao.js`: `pcaaoArmorDamageReductionWithWeapon` / `WithUnarmed` pass the player's reduced blow through the curve
  (foes keep the rows), so `characterScaling.mjs`' keep column and every host see it; armour pierce acts after it.
- `src/combat/glance.js` (new leaf): `wornArmourKg` (every worn Armor piece, shield included), `playerGlanceChance`,
  `glanceBlow`; the first term of the `calculateAttackDamage` tail (`formulas.glance`, A6 category `armour`), so both
  cores and every host (dungeon, street, guards, archers) roll it; "The blow glances off." through the host's `say`;
  `notes.glanced`. Only a non-player's blow at a non-peer player; PvP unchanged.
- Probes: `staEhp.mjs` applies the production glance after PCAAO (columns `wornKg`, `glanceChance`, `*GlanceRate`,
  `*Avoided`); `characterScaling.mjs` columns `wornKg`, `glanceChance`; `staProbes.mjs` `STA-glance`,
  `STA-armour-curve`. `meleeCore.mjs` needs no edit: its enemy-to-player rows and the natural-resist probe move.

Acceptance (`sta_ehp_physical.csv`, before = R4.1 branch; `character_scaling.csv`):

| tier | build | kg | glance chance | landed blows glanced (monster / class foe) | damage avoided | EHP vs naked, monster | class foe |
|---|---|---|---|---|---|---|---|
| early L5 | light | 12.25 | 0.086 | 0.080 / 0.081 | 6% | 86 -> 91 | 76 -> 81 |
| early L5 | heavy / hybrid | 32.25 | 0 | 0 | 0 | 178 -> 178 | 146 -> 146 |
| early L5 | mage | 0 | 0.127 | 0.122 / 0.119 | 9% | 52 -> 57 | 50 -> 55 |
| mid L20 | light | 12.25 | 0.225 | 0.240 / 0.224 | 17-18% | 243 -> 295 | 244 -> 293 |
| mid L20 | heavy (ebony plate + kite) | 16 | 0.171 | 0.161 / 0.178 | 12% | 1006 -> 955 | 1006 -> 979 |
| mid L20 | mage | 0 | 0.374 | 0.401 / 0.380 | 28-30% | 138 -> 197 | 138 -> 192 |
| mid L20 | hybrid (chain) | 28.5 | 0 | 0 | 0 | 697 -> 630 | 677 -> 618 |
| end L40 | light | 12.25 | **0.247** | **0.236 / 0.262** | 18-19% | 692 -> 839 | 548 -> 675 |
| end L40 | heavy | 40 | 0 | 0 | 0 | 3381 -> **1980** | 4271 -> **2061** |
| end L40 | mage | 0 | 0.418 | 0.389 / 0.425 | 29-31% | 313 -> 441 | 314 -> 456 |
| end L40 | hybrid | 34.25 | 0 | 0 | 0 | 2022 -> 1520 | 2299 -> 1600 |

- Light build avoids ~25% of landed blows at end (0.236-0.262): **met**. Light total keep (armour 0.74 x glance
  0.81) ~0.60, A3's light ~60%.
- Heavy armour keep vs an iron longsword (`pcaaoKeepVsIronSword`, warrior plate): L20 0.42 -> 0.45, L30 0.22 -> 0.36,
  L40 0.19 -> **0.35**, L50 0.18 -> **0.35**: **met** (A3 ~35%). Thief leather 0.74 and mage 0.86 unchanged.
- Daggerfall's weights make ebony plate as light as leather (12.25 kg for the seven pieces), so the mid-tier "heavy"
  archetype (ebony plate + kite shield, 16 kg) glances 17%. That is the weight gate working as specified (spec A gates
  on kilograms, not on the armour's class); flagged for the owner.
- The guard floor of R4.1 is unchanged (the glance and armour are mitigation, before the guards, as 13 A5).

Not done in this half (R4.2 lists them as closed by 13 C4; left for the lead with a recommendation):
- STA-10 / EQP-07 (fold "Armor Rating" points worth 1/5 of an item point; under PCAAO they only move the to-hit sum,
  which sits clamped at 97 for raw 105-226): scaling x5 would make "+N armour" lines the dominant defence against
  the 97 clamp; relabelling them as "-N to be hit" would still overstate them. Recommendation: relabel the display
  (`entityArmorDisplayMod`, the Firmament `armor` words) in a UI PR, or fold the points into the armour curve's keep.
- STA-12 (online HP layers compress warrior:mage HP to 1.74x at L45): an HP-layer change (Renown, Firmament, the
  even-HP floor) outside the defence files; not touched.

Other datasets that read enemy-to-player damage will move with R4.2 (not regenerated here; other lane / the lead):
`enemyDatasets.mjs` (kill cost), `benchmarks.mjs` if a row takes foe damage, `bossDatasets.mjs` (boss blows at the
player). `golden.mjs --check --only staEhp,meleeCore`: both differ (staEhp: glance and armour columns; meleeCore:
`melee_enemy_to_player.csv` and the natural-resist probe's player-on-daedric rows in `melee_core_probes.json`);
`melee_core.csv` and `melee_core_speed.csv` (player -> foe) identical.

Checks: lint (changed files), `npm run types`, `worldBudgetCheck`, `routesCheck`, `codex:check` pass;
`combatAbilities` + `combatAbilityMilestones` tests 72/72; `eqpProbes`, `xvItemsNet`, `netProbe`, `xvOver100`,
`cleaveOnce`, `foeDoorCases --check` clean. Browser testing was not possible in this session.

## Follow-up on `combat/r4-2-glance`: `BALANCE.enforce.defence` on

- `balanceConfig.js` `enforce: { offence: true, defence: true }` (both R4 halves merge as one release). As with
  `enforce.offence`, nothing reads the flag to switch: the guard floor (`playerDoor.js`), the armour curve (`pcaao.js`)
  and the glance (`glance.js`, the formula tail's first term) always apply. `foeDoorCases.mjs` now requires both flags
  on (it required `defence === false`); `foe_door_cases.csv` identical.
- New `staProbes.mjs` `STA-glance-production`: monster 23's blows at an unarmoured Dodging 100 / AGI 100 player
  through the production `calculateAttackDamage`: 831 / 1,882 landed blows glanced (0.442, chance 0.440).
- Rerun: `staEhp.mjs` and `characterScaling.mjs` byte-identical to the R4.2 commit; `staProbes.mjs` no REGRESSED.
  No acceptance number was measured with the flag forced on in a probe: every probe calls the production functions
  (`guardFloor`, `hurtPlayer`, `pcaaoArmorDamageReductionWith*`, `glanceBlow`, `calculateAttackDamage`).

## STA-10 / EQP-07 and STA-12: need owner decisions (no third PR)

- STA-10 / EQP-07: plan 13 C4 says "armour points from folds at item value", but under PCAAO an item's armour point
  has no to-hit value (the player's armour term is a flat 100) and reduces damage only through the material row. The
  owner has to choose what a fold point is worth: (a) x5 to-hit points (classic item value; a Firmament 10 + legendary
  20 on one part is -150 to-hit, so foes land ~3% and the 15% guard floor and A5's "Dodging does not move the to-hit
  sum" no longer hold), (b) added to the piece's armour value for the PCAAO row (leather +20 reads as Daedric), or
  (c) display and wording only (EQP-07's no-risk option). EQP-07 itself says scaling needs STA/ENM sign-off.
- STA-12: the audit marks it "Decision for design". Reaching warrior:mage >= 2.0 at L45 online means changing which
  online HP layers are class-blind (Renown +3 HP per Renown, Firmament +75, the even-HP floor), and that changes every
  online character's max HP. The owner has to pick the layer(s) and the shape (scale by class HP per level, or trim
  the flat layers).
