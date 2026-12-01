# F1 progress (defence follow-ups, owner decisions M4 and M5)

Worktree `.claude/worktrees/f1-defence`. Base: `combat/integration` `e4b0b505a0` (R0-R5, R6.1, R6.2). Two PRs, both on
`combat/integration`, no shared file but `CHANGELOG.md` (one line each) and `tools/combatAudit/staProbes.mjs` (one block
each: a trivial merge).

## F1a fold armour points (M4, STA-10 / EQP-07), branch `combat/f1-armour-points`

Done:
- `src/combat/pcaao.js`: `pcaaoFoldArmourPoints(target, part)` (a player's `entityMods` `armorParts`: Firmament
  `armor`, set, affix and heirloom lines; foes 0); `pcaaoArmorMaterialIdentifier(armor, points = 0)` reads the row from
  `int((unhardened armour value + points) / 2)` clamped 1..10. The weapon and unarmed reductions and
  `pcaaoCompareShieldToUnderArmor` pass the struck part's points. The row's keep then passes R4.2's `armourKeepCurve`
  (least 0.25) and the blow the R4.1 guard floor, as any piece's does.
- `pcaaoArmorToHit`: the points leave the to-hit sum on a part with a piece worn (a piece's own value never moves it
  under PCAAO); on a bare part they stay on it, so a robed mage's Firmament armour still does what it did.
- Not changed: shield rows (material-only, as before); the `StrengthensArmor` / `WeakensArmor` enchantments stay the
  classic to-hit term with the EQP-14 sign (they are not fold points; the domain line named `enchantments.js`, but it
  holds no armour fold); the stock (non-PCAAO) core `formulas.js calculateSuccessfulHit`; `meleeCleave.js armourKeep`
  (a cleave's share off a foe; a player is its target only in PvP).
- Probes: `staProbes.mjs` `STA-fold-armour` (leather cuirass +20: row 1 -> 10, keep vs an iron longsword 0.880 ->
  0.408 = a Daedric cuirass's, chest to-hit term 80 -> 100, bare head 80); `staEhp.mjs` build `light+fold20`.
- Cards: `defence-guard-floor-and-glance`, `pcaao-armor-reduction-shields-and-wear`,
  `pcaao-hit-damage-and-condition-bands`, `balance-arc-overview`. Changelog line.

Acceptance (`staEhp.mjs`, `sta_ehp_physical.csv`): composite guard keep >= 0.15 for every build: **PASS** (0.1963 /
0.1982, unchanged: the guards do not depend on armour). New rows, light (thief leather) vs light+fold20:

| tier | monster mean per swing | class foe mean | class-foe EHP vs naked | class-foe EHP, all guards |
|---|---|---|---|---|
| early L5 | 3.24 -> 1.41 | 6.80 -> 3.11 | 81 -> 177 | 409 -> 894 |
| mid L20 | 14.33 -> 6.76 | 12.20 -> 5.62 | 292 -> 634 | 1,474 -> 3,196 |
| end L40 | 37.98 -> 24.46 | 26.87 -> 13.16 | 674 -> 1,376 | 3,399 -> 6,942 |

+20 points roughly double a leather wearer's physical EHP (leather 3 + 20 reads the Daedric row, and the weight-gated
glance stays). Plate is already at row 10 from Ebony/Daedric up, so a heavy build gains nothing past mid-game: the
points help light and medium armour most. Owner to confirm this is the intended size (it is option (b) of R4's note).

`golden.mjs --check`: only `staEhp` differs (stdout and the three new rows); every other probe the same. Checks: lint
(changed files), `npm run types`, `worldBudgetCheck`, `routesCheck`, `codex:check` pass; `eqpProbes`, `xvItemsNet`,
`netProbe` clean; `characterScaling.csv` unchanged (no build carries folds).

## F1b online health by class (M5, STA-12), branch `combat/f1-online-hp`

Done:
- `src/characters/renownLayer.js`: `classHpScale(e)` = `career.hitPointsPerLevel / 13` clamped 0.5..1.5 (no career 1;
  a custom class by its own 4..30 value), `classScaledHp(e, hp)` (floor), `onlineFirmHp(e, flat, pct, most)` =
  `min(scaled most, scaled flat + pct)`. `setRenownLayer` scales Renown health (magicka unscaled).
- `src/characters/firmamentPowers.js` `firmamentLayer`: the flat `hp` line and its shared +75 cap scale; the `hpPct`
  line (already a share of the class's own floored health) does not. At scale 1 the value equals the old
  `capAt('hp', flat + pct)`.
- Offline untouched: both layers are online-only (`setRenownLayer(e, null)` sets none; `offlineVitals` strips them).
  The even-health floor (`levelEven.js`) is read only.
- Probes: `staProbes.mjs` `STA-online-hp-class`; `characterScaling.mjs` uses the production `classScaledHp` /
  `onlineFirmHp` (new column `hpClassScale`). It modelled the Firmament as 75 + 15% uncapped; production caps the two
  lines together at 75 (now the scaled 75), so the column now follows production. `staBuffs.mjs` Renown row text
  (and `buffs.csv` / `stacking_matrix.csv` regenerated: two rows were stale from R6.1).
- Card: new `online-health-layers-class-scale`; `firmament-budget-caps-and-powers`. Changelog line.

Acceptance (`character_scaling.csv`, warrior 20 HP a level : mage 6, Renown = min(50, level), full Firmament):

| level | offline | online + Renown, before -> after | online + Renown + Firmament, before (CSV model) -> after |
|---|---|---|---|
| 20 | 2.74x | 2.01x -> 2.49x | 1.80x -> 2.58x |
| 40 | 2.62x | 1.89x -> 2.29x | 1.80x -> 2.35x |
| 50 | 2.57x | 1.80x -> 2.19x | **1.74x -> 2.25x** (warrior 1,285 -> 1,257, mage 738 -> 559) |

On the production cap the L50 "before" is 1.71x (warrior 1,147, mage 671, thief 807); after, warrior 1,257 (+110),
mage 559 (-112), thief (10 a level) 755 (-52). Moves toward the offline 2.57x: **met**.

## Not verified / for the owner

- Browser testing was not possible in this session.
- Follow-up commit: the Firmament's flat line now reads "+N maximum Health, more for hardy classes and less for frail
  ones" (`firmamentLaw.js` words; N stays the unscaled pick). Renown health shows no number in the UI.
- No relay or account-service change: no redeploy needed.
