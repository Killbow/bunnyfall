# L1: a role for each garrison troop type (design note)

Roadmap L1, audit LOOP-03, owner decision D-4 (a), 2026-12-14: each troop type has a role (patrol reach, blight
push, upkeep). Status: design; nothing built yet.

## What the code does today (checked 2026-12-15)

- `src/net/garrisonLaw.js:5-11`: five types, and they differ only in gold and daily upkeep:
  - spear: 300 gold; food 1
  - crossbow: 450 gold; food 1, planks 1
  - knight: 1200 gold; food 2, ingots 1
  - mage: 1500 gold; food 1, herbs 1
  - healer: 1000 gold; food 1, herbs 1
- Every effect reads counts only:
  - The march pushes the blight by `marchPushPx(n) = 4 * min(3, n / 10)` px (`:42`).
  - The march loses `marchLoss(n) = max(1, ceil(0.1 n))` troops (`:43`). Losses come spear first, in TROOP_KEYS order (`:71`).
  - Patrol routes hold counts per route and only draw walkers (`src/justice/garrisonPatrols.js:102`).
- The account service decides the outcome. `server-account/src/garrisons.js` `reckon` (`:40-75`) runs up to 14 days through `garrisonDay` and calls `blightNudge(sector, marchPushPx(march))`.
  - The client only measures the sector and draws walkers. The relay has no garrison code.
- Blight: it grows 1.5 px a day, and a push moves it 4 px (`src/net/blightLaw.js:5-13`).
  - Territory patches hold the edge, scaled by `territoryFill(strength)` (`src/net/territoryLaw.js:23`). Garrisons do not feed territory today.
- No test imports garrisonLaw, garrisons.js, blightLaw or territoryLaw.

## Proposal

Keep one law (`garrisonLaw.js`), read by both the account service's reckoning and the client's report and UI. Orders
stay counts per route plus a march count. The march's composition is drawn from the garrison in a fixed order (the
fighters first). No new table: `troops` and `orders` JSON already hold everything; `report` gains the per-role lines.

| Type | Role | Rule (per head, in the march or on patrol) |
|---|---|---|
| Spear | upkeep: the cheap body | Counts 1 toward march push and patrol. Food only; dies first. The baseline the others are measured against. |
| Knight | blight push | Counts 2 toward `marchPushPx` (the cap of 3 tens stays, so a few knights reach it sooner). Costs ingots. |
| Healer | keeps the march alive | Each healer in the march saves one loss from `marchLoss`, never below 0; a march of healers alone pushes nothing. |
| Crossbow | patrol reach | Each crossbow on patrol adds 1 px to the garrison town's territory patch radius against the blight, up to +6 (`blightEdge` reads it through the same patch list). |
| Mage | holds ground | Each mage on patrol slows the blight's growth in the garrison's sector by 0.1 px a day, up to 0.6 (growth never below 0.5). |

The acceptance is "two troop types of the same price differ in what they do". Healer (1000) and knight (1200) are close
in price and differ in kind. A spear and a crossbow differ by role (push or reach).

## Where it goes

- `src/net/garrisonLaw.js`:
  - `marchMix(troops, n)`: which heads march.
  - `marchPushPx(mix)` and `marchLoss(mix)` read the mix instead of a number. The old one-number signature stays as an all-spear mix, so old reports still read.
  - `patrolReachPx(troops, orders)` and `growthSlow(troops, orders)`.
- `server-account/src/garrisons.js` `reckon`: passes the mix and writes `report.pushed`, `report.saved`, `report.reach` and `report.slow`.
  - `server-account/src/blight.js`: growth reads the sector's slow (an `extras` field, no migration).
- `src/guilds/rodneyBlight.js`: the town's patch radius adds the reported reach. The account service reports it; the client never computes its own.
- `src/ui/socialPanel.js` `guildGarrisonNodes`: one role line per type, and the report's new lines.
- `tools/garrisonLaw.test.mjs`: every rule above, the caps, an all-spear march equal to today's numbers, and the reckoning's daily loop over a fake store.
- A codex card, and a CHANGELOG line.

## Risks and open points

- A balance change to a live economy system. The numbers above are a first pass; the owner may want to tune them before
  release. No existing garrison loses anything: old troops keep their type.
- The account service and the client must deploy together (the report shape grows; old clients ignore new fields).
- Not needed: a migration, a relay change, or a change to territory strength itself.
