# Lane "loop": L1, L2, L5 leftovers

Branch `claude/lane-loop` (from `claude/renaissance-world-loop-ui`). Status rows for the parent to fold into the
roadmap and handoff.

| ID | Status | Evidence / tests | What is left |
|---|---|---|---|
| L1 | done | `tools/garrisonLaw.test.mjs` (10 tests: roles differ, all-spear equals the old numbers, healers, knights, march and patrol mix, reach, slow, watch ring edge, panel text, a 3-day reckoning over node:sqlite). Each rule was broken on purpose and the test failed. | The numbers below are a first pass for the owner to tune. Browser check of the panel and ring needs a live account service. |

## L1: garrison troop roles (numbers for the owner)

One table: `TROOP_ROLES` in `src/net/garrisonLaw.js`, with `PATROL_REACH_MAX`, `PATROL_SLOW_MAX` beside it and
`BLIGHT_GROW_MIN_PX_DAY` in `src/net/blightLaw.js`.

| Type | Gold | Push weight (march) | Saves (march) | Reach px (patrol) | Slow px/day (patrol) |
|---|---|---|---|---|---|
| Spear | 300 | 1 | 0 | 0 | 0 |
| Crossbow | 450 | 1 | 0 | 1 | 0 |
| Knight | 1200 | 2 | 0 | 0 | 0 |
| Battlemage | 1500 | 1 | 0 | 0 | 0.1 |
| Healer | 1000 | 0 | 1 | 0 | 0 |

- Push: `4 px * min(3, weight / 10)` a day (unchanged formula; spears give the old numbers).
- Loss: `max(1, ceil(heads / 10))` minus healers' saves, never below 0; the dead come from the march, spearmen first.
- Reach: up to 6 px per garrison, a full-strength ring round the garrison's town. Slow: up to 0.6 px a day per
  garrison; a sector's growth never drops below 0.5 px a day (base 1.5).
- Who goes where (orders stay counts): the march takes knights, spearmen, healers, battlemages, crossbows in that
  order; the patrol takes the rest, crossbows and battlemages first.

Choices made (not owner questions): the crossbow reach is its own ring round the garrison town rather than a widened
territory patch, because a garrison town need not lie in its Company's territory. The march mix is drawn from the
soldiers left after desertion, so a garrison short of supplies marches fewer (before, the push used the order count).
Battlemage slow uses the orders standing when the blight grows, read from `garrisons` (no new storage).
