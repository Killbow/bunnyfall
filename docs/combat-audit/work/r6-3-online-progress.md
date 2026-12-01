# R6.3-R6.6 progress (worker r6-3-online): abilities on the packet, online, in saves, announced

Worktree `.claude/worktrees/r6-3-online`, base `combat/integration` `e4b0b505a0` (R0-R5, R6.1, R6.2). Stacked branches:
`combat/r6-3-packet` -> `combat/r6-4-online` -> `combat/r6-5-saves` -> `combat/r6-6-cards` -> `combat/r6-1f-budget`
(owner decisions M17, M19). Probes run with `ARENA2_PATH` set. Browser testing was not possible in this session.

## R6.3 Abilities on the damage packet (branch `combat/r6-3-packet`; closes ABL-02)

- `openingPool.js abilityOpening(mult, situational, o)`: an ability blow is one multiplier (13 A6 category 6: its
  R6.1 budget, capstone power and a standing Edge Ritual inside it). Its conditional bonuses (rear, unaware, weak point,
  execution, counter, low health, marks, weapon openings/exploits, the archer's-axe opening) are openings (category 5):
  they join the core's opening pool (backstab, sneak, unaware lines, a pooled critical) and pool + `mult - 1` passes the
  opening curve (x3.0 asymptote), never below the ability's own `mult` (times a critical the core pooled: an opened hit
  is never below the unopened one) and never above the old product. The R3 rule for techniques, applied to abilities:
  `ability x opening` bounded jointly; a hit already past x3 on its own (One Perfect Stroke) gains nothing.
- `previewHits.previewDamage` takes the blow's pool (`opening`) and `situational`; `extra` stays the ability's own weight
  (Edge Ritual). `playerWeapon.resolveHit` and `arrowFlight.playerArrowHitFoe` pass the pool; the axe opening on an
  ability arrow moved from `extra` to `situational`.
- `maxHitChain.mjs` gains `abilityChains()`: six abilities (Veil Cut, Kidney Step, Silent Draw, Iai Cut, One Perfect
  Stroke, Nightfall) x five foe conditions, per landed hit, against the plain neutral swing and the ability's own neutral
  hit. Verdict: every opened hit <= max(x3 a neutral swing, the ability's own neutral hit).

Results (rank-120 hero, per landed hit, x plain neutral swing; before -> after):

| Ability | neutral | behind + unaware + backstab |
|---|---|---|
| Veil Cut | 1.46 -> 1.46 | 4.42 -> 2.09 |
| Kidney Step (dashes behind) | 3.23 -> 2.66 | 6.24 -> 2.76 |
| Silent Draw | 1.12 -> 1.12 | 3.60 -> 1.68 |
| Iai Cut | 1.88 -> 1.88 | 3.52 -> 2.27 |
| One Perfect Stroke | 9.73 -> 9.73 | 20.95 -> 9.75 |
| Nightfall (per beat) | 1.55 -> 1.55 | 3.51 -> 2.12 |

Verdict x2.153 (MISS) -> **x1.002 (PASS)**. The older offline table: One Perfect Stroke full chain 26.60 -> 12.27 a
swing; what is left over x9.44 is the Assassin path's +30% (category 4, multiplies across; martial paths are being
retired, R6.2b). Kidney Step's neutral number falls because its dash lands behind, and its rear bonus now bends.
`abilityDps.mjs` (budget measured with no conditional bonus) is unchanged.

Accept note: a capstone's single hit is x9.7 a swing on a neutral foe by its R6.1 budget (2.25x DPS over its lock), so
"<= 3x a neutral swing" holds for every hit except the capstone's own neutral strike, which openings no longer raise.
A capstone single hit <= x3 would need a capstone re-budget (owner decision, listed below).

Checks: `combatAbilityMilestones.test.mjs` (tests asserting the additive bonus now assert the pooled one; new test for
the joint bound), `combatAbilities.test.mjs`, `golden.mjs --check --only maxHitChain,meleeCore,rangedCore,abilityDps`:
every probe identical.
