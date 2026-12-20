# L2: Company territory credited from server-decided work (design note)

Roadmap L2, audit LOOP-04, owner decision D-5 (a), 2026-12-14: territory credited from harvest, craft and farm work
that the server decides, capped per member per day. Status: design; nothing built yet.

## What the code does today (checked 2026-12-15)

- **The table.** `company_territory(week, guild_id, region, xp)` (`server-account/migrations/0197_company_territory.sql`) has no per-member column.
- **The only credit path.** `creditTerritory` (`server-account/src/territory.js:11-20`) caps one call at 5,000 xp. Its only caller is `/v1/renown/xp` (`playRoutes.js:337-343`).
  - That Renown xp is a client claim earned from kills and quests (`src/net/onlineWorld.js:511-521`).
  - The region comes from the client.
  - There is no daily cap or per-member cap.
- **Server-decided work already exists.** Each of these is an account-service route that rolls or computes the result and is idempotent on `rid`:
  - gathering: `/v1/prof/harvest`, `harvestNode`, which writes `node_harvests` rows keyed by UTC day (`profHarvest.js:218-394`);
  - crafting: `/v1/prof/craft` and the others, `craftCore` (`profCraft.js:388-480`);
  - farm chores: one per account per farm per day in `company_farm_chores` (`farms.js:176-185`).
- **Daily counter patterns to reuse:**
  - `node_harvests` counts per player and day (`profToday.js:31-35`);
  - the capped insert in `town_seat_renown` (`seatInfluence.js:265-269`).
- **Tests.** No test covers `creditTerritory`, `territoriesRead` or `farmInReach`.

## Proposal

1. **Law** (`src/net/territoryLaw.js`). Add `WORK_TERRITORY_XP = { harvest: 40, craft: 60, chore: 80 }` and `WORK_TERRITORY_DAY_MAX = 600` per member per day. A member reaches the cap with about ten mixed actions, so one member cannot carry a Company; the Company's total grows with its members.
2. **Table** (one additive migration, nothing changed or dropped): `company_territory_work(day, guild_id, player, xp)` with PK `(day, guild_id, player)`, rows kept 14 days.
3. **Credit.** `creditWork(ctx, player, kind, region)` in `territory.js`:
   - looks up the member's Company;
   - inserts with `MIN(?xp, MAX - banked) ... WHERE banked < MAX`, the seat pattern;
   - then calls the existing `creditTerritory` with what was banked.
   - The region is the server's own: the node's region for a harvest, the farm's map for a chore, and the workstation's town for a craft. A craft at no known station credits nothing.
4. **Hooks.** One line each after the route has succeeded and was not a repeat: `harvestNode`, `craftCore`, `farmChore`.
   - Renown-based credit stays as it is. The owner chose to add work, not replace kills.
5. **Client.** The Company page shows "Your work today: N of 600 toward territory", read from a new field on the existing territories read. No new route.

## Tests

- `tools/territoryWork.test.mjs`, over the fake D1 the other service tests use:
  - a harvest raises `company_territory.xp` in the node's region;
  - repeats (the same `rid`) do not;
  - the member stops at 600 a day and starts again the next UTC day;
  - a second member still earns;
  - a craft with no station and a member without a Company credit nothing.
- A CHANGELOG line and a codex card.

## Risks and open points

- An economy change: territory pushes the blight and feeds callings (`callingWork.js:29`). The xp values are a first pass for the owner to tune.
- The migration is additive. It needs an account-service deploy before the client shows the new line (old clients ignore the field).
- `body.territory` in `harvestNode` (+10% yield) is a client claim today (`profHarvest.js:375`). That is a separate fix: the server could compute it from `farmInReach`.
