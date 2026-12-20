# Lane "loop": L1, L2, L5 leftovers

Branch `claude/lane-loop` (from `claude/renaissance-world-loop-ui`). Status rows for the parent to fold into the
roadmap and handoff.

| ID | Status | Evidence / tests | What is left |
|---|---|---|---|
| L5 leftovers | done | `tools/starfallRetired.test.mjs` (6 tests: no `starfall/` module or import left, no `star` frame on either end and the old frame is refused, claim 410 and the record readers, Starfall Glass still an item, Engine Fall keeps its pieces, an old save holding Starfall Glass loads through `restorePlayer`). Mutations caught: a `starfall/` file reappearing; the glass template retired on load. `tools/engineFall.test.mjs` still passes. | Nothing for the owner. Relay and client must deploy together as usual; an old client never sends `star` (no night ever ran). |
| L2 | done | `tools/territoryWork.test.mjs` (6 tests on the real schema via `tools/lib/d1Sqlite.mjs`: credit and partial cap, next day, second member, no Company or bad input, 14-day sweep, a gathering-only Company's strength and that one member's ceiling is below several members', a real felling credits once and its repeat does not, a farm chore and a cooked dish credit their regions, the client keeps the work line). Each hook, the partial cap and the nonce guard were broken on purpose and a test failed. | Numbers below for the owner. The migration is `0267`; if another lane also takes `0267`, renumber one. Browser check needs a live account service. |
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

## L2: territory from work (numbers for the owner)

One table: `WORK_TERRITORY_XP`, `WORK_TERRITORY_DAY_MAX`, `WORK_TERRITORY_KEEP_DAYS` in `src/net/territoryLaw.js`.

| Work | XP per act | Region credited |
|---|---|---|
| Harvest (fresh, not a repeat) | 40 | The node's region, only on confirmed ground (the March's rule). Hides and cave veins: none. |
| Craft (anvil or bench) | 60 | The crafter's Company hall region (`homes`). No hall: none. |
| Farm chore (once a farm a day) | 80 | The farm's region as stored at purchase (`company_farms.region`). |

- Cap: 600 xp per account per UTC day across all work and Companies. The act that crosses the cap banks only what is left.
- Rows in `company_territory_work` are kept 14 days; each credit drops its own account's older rows.
- Steady state for capped daily work: one member gives strength about 7,875 (fill 0.20, radius about 11.6 px);
  three give 23,625 (fill 0.34, radius about 15.6 px), above the blight hold minimum. More members, more land.
- Renown credit is unchanged (the owner chose to add work, not replace kills).

Choices made (not owner questions): the design note had crafts credit "the workstation's town", but the client only
names the station when its Company holds that seat, so a craft credits the hall region the service already knows.
Hides and cave veins have no ground region the service can check, so they credit nothing. The credit runs after the
act's own batch and logs a failure without failing the harvest, craft or chore (as the Renown credit does).
Additive migration only: `server-account/migrations/0267_company_territory_work.sql` (one new table and index).

## L5 leftovers: Starfall untangled

- Moved into Engine Fall (git mv, history kept): `world/engineFall/craterModel.js` and `craterArt.js` (were
  `world/starfall/starModel.js`, `starArt.js`), `render/engineFall/fallPass.js` (`FallPassRenderer`, `FALL_PROGRAMS`),
  `systems/engineFall/engineSounds.js`; the crater's ground constants into `engineCrater.js`; `engineWaveSize` written
  out in `engineFallLaw.js` with the same numbers (4 to 24).
- Kept for saves under neutral names: `items/starglass.js`, `starglassRow.js`, `starglassArt.js` (Starfall Glass in
  packs), `net/starRecord.js` (the profile's "Stars held"), `server-account/src/stars.js` `starRecordOf`. The
  Thirteenth Frostfall questline's `starfall` need is now always false; progress already made is kept.
- Removed: every other `starfall/` module (host, client, covens, sites, rewards, spoils, words, night, claims,
  receipt, law, HUD plate and bar, map mark), the `star` wire frame on client and relay, the relay's `StarPart`,
  hub word and internal route, the account claim code, the foe-door circle ward, the event-board and timer `star`
  rows and colours, the map and compass star marks, `tools/starHudProbe.mjs`, and the five Starfall codex cards
  (replaced by `starfall-retired`).
- Kept on purpose: the hub's sweep of stored `starrc:` receipts (it only expires old storage); the `star` grant kind
  and Starfall's site shape, which Engine Fall uses; the violet `star` boss-bar theme, which the Orrery fight uses.
- Untouched storage: `stars_held`, `star_spoils`, relay keys. No migration.
