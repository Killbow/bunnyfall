# Staff Events Overhaul: design

Date: 2026-12-02. Status: draft for the owner's approval.

## Why

Staff events are how the owner runs live moments for a small group of friends: drop an invasion somewhere, watch the
friends gather, fight, and bring down a boss. Today they let the owner down:

- **The boss does not show up.** In the last events the kill meter filled and the panel said "boss up", but nobody
  found it. A player's game stood it beside the event's pillar, which for an open-ground event is the centre of the
  map pixel (up to ~580 m from the fight), and nothing pointed anyone to it.
- **The text reads like a vanilla raid.** Start, boss and end lines go through the ordinary raid notice
  (`say` → `eventNotice('raid')`, `src/worldEvents/raidingParties.js:231`), not the orange Dungeon Master banner the
  owner uses with `/dm`.
- **The enemy list is short.** The panel offers Daggerfall's classic list plus Sifrit (`MONSTERS`,
  `src/tools/staffPanel.js:579`). It lacks the 50 Enemy Expansion creatures, the Magebreaker Sentinel, the Wererat and
  the Cromwark creatures, and it offers water-only creatures (Slaughterfish, Dreugh, Lamia) that cannot work on land.
- **Placement is coarse.** An event is a map pixel (819.2 m square). "Where I stand" throws away the exact position.
- **Everything is by hand.** Each event is typed in from scratch and started live.

Success: the owner drops an event exactly where they mean, the friends see orange DM lines, the boss reliably appears
where the fight is and is easy to find, every enemy in the game can be used, and events can be saved, scheduled and
chained without the owner sitting at the panel.

## Goals

Three stages, built and shipped in order. Each stage is useful on its own.

**Stage 1: make events work**
1. The boss stands where the players are, and players can find it.
2. The owner can see on the panel where the boss is and whether it is stuck.
3. A boss that cannot be stood never stalls the event silently.
4. An event never hangs because the boss was never called.
5. Event lines show in the DM banner (orange, or the colour the owner picks), in the owner's words.
6. Every enemy in the game can be picked, grouped by family; water-only creatures cannot be the boss.

**Stage 2: exact placement**
7. An event has an exact spot and a radius, not only a map pixel.
8. Pillar, spawns, boss, kill credit, smoke and purple sky all follow the spot.

**Stage 3: automation**
9. Save an event setup as a preset and start it in one click.
10. Schedule a preset: once at a time, or repeating weekly.
11. Optional auto-sizing from how many players are online and their levels.
12. Phases: when an event ends with its boss down, the next preset starts.

## Non-goals

- The rest of the staff panel. A separate session (`staff-panel-pass`) is reworking it and stays off the event form;
  this design owns the event form and the Events page's event row.
- New monster art or new monster kinds.
- Events inside dungeons or buildings. Events stay outdoors.
- A fully autonomous "director" that invents events with no preset. Schedules start presets the owner made.
- Changing boss combat rules (budget, armour, size, health rules stay as they are).

## Anti-goals (it fails if...)

- ...a boss can still be due or up for minutes with nobody able to find it, and the panel does not say so.
- ...an old event, saved book or older client breaks after an update.
- ...two bosses appear for one call because of the new fallback.
- ...scheduled events fire while the owner thinks they are off, or fire twice.

## Constraints

- Follow `CLAUDE.md` and `docs/GUIDE.md`: small host files (new modules wired by the existing hosts,
  `node tools/worldBudgetCheck.mjs`), new account routes in `ROUTES` (`server-account/src/service.js`,
  `node tools/routesCheck.mjs`), codex cards updated (`staff-events-*`), `CHANGELOG.md` lines, `npm run check`.
- `src/net/staffEvent/staffEventLaw.js` imports nothing (the relay's graph stays flat). Anything it needs is spelled out
  in it.
- The relay, account service and game deploy together on the owner's box, but players' open tabs may run an older
  game for a while. New event fields are optional: an older client must still run a newer event the old way.
- The live box pulls `main`: work goes on a branch, never merged to `main` unattended.

## Approaches considered

**A. Patch the boss and text only.** Fix the boss placement line and route text to the banner. Small and fast, but
leaves the short enemy list, the pixel-only placement and all the hand work. Rejected as the whole plan; it is the
core of Stage 1.

**B. Three stages: fix, then exact placement, then automation (chosen by the owner).** Stage 1 removes everything
that is broken today; Stage 2 changes the event's shape once, so Stage 3's presets and phases store exact spots from
the start.

**C. Rebuild events as a general scripted-encounter system** (triggers, actions, a visual editor). Most flexible, but
far larger than a group of friends needs, and it would delay the fixes. Rejected.

## Design

### Stage 1: make events work

**1a. The boss stands at the fight.** Root cause: `spawn()` in `src/worldEvents/raidingParties.js` (the `raid.staff`
branch near line 371) builds `{ min: 8, max: 45, los: false, ...o, near: foot }`, so the pillar foot always overrides
the spot `staffBossPlace()` chose beside the biggest group (`staffBossSpot`). Change: for `boss` and `mid`, keep the
group spot when there is one; use the pillar foot only when no player is placed (and for packs, as today). The boss's
spot is the biggest group within `STAFF_BOSS_GROUP_M`, which already includes the runner.

**1b. The boss is findable.**
- A beam over the living boss: reuse the event pillar's renderer (`createEventPillar`, `src/worldEvents/eventPillarHost.js`)
  with a second, narrower column that follows the boss's feet (gold, matching the boss's yellow glow). Peers draw it
  over the puppet, the runner over its own foe.
- A map mark and a compass mark at the boss while it stands, beside the event's mark (`staffMapMarks`).
- The boss line says roughly where: "…has come to {place}, by the {landmark or direction from the pillar}". Builder's
  call how precise; a compass direction and distance from the pillar is enough.

**1c. The owner sees it on the panel.** The cell does not know where the boss stands, so the runner's word carries the
boss's map pixel while it is up; the cell keeps the last one with the runner's name, and the hub's tell
(`staffEventTell`) passes both up. The account service shows them in the event row: "boss up near {pixel}, run by
{name}". Fields are optional on the wire. The Events page's row is shared with the `staff-panel-pass` session: whoever
lands second merges the other's row changes.

**1d. No silent stall.** When a boss spawn comes back empty, retry with a widening ring (45 m, 90 m, 150 m) around the
same spot, then beside the runner. After `STAFF_BOSS_PLACE_TRIES` (my call: 6) failures, swap the kind for the event's
first raider kind and say so to the cell, so the hub row reads "boss could not stand as {kind}, stood as {kind2}".
One call still gives one boss: the swap uses the same `bossFc`.

**1e. The boss is always called.** If every monster of the total has stood and fallen (`staffRaidRoom` is false and
nothing stands) and the meter has not called the boss, the runner's word carries a flag (`ex`, exhausted). The cell
treats it like a hand call: `staffBossCall` calls the boss once. Guards: the flag counts only from a socket on the
event's ground, and only once per event.

**1f. Event lines in the DM banner.** The raid host gets a `sayEvent(line, colour)` seam that `onlineSessionWorld.js`
fills with the same path `/dm` lines take (`dmBanner.show` plus the chat log's `dm: true` line). Staff event lines
(`staffAttackLine`, `staffBossLine`, `staffEndLine`, the board line) use it; other raids keep the raid notice. The
event gains an optional colour `dc` (one of `dmColourOf`'s colours); the form gets a colour picker beside the lines.
When the owner leaves a line empty, the default wording stays but shows in the banner.

**1g. The full enemy list.** One roster module, `src/net/staffEvent/staffEnemyRoster.js`, used by the panel and read
by the law's check:
- Entries `{ id, name, family, land, boss }`, built from `MOBILE_TYPES`, the Enemy Expansion ids and English names
  (`DEX_ENEMY_IDS`, the English fallbacks in `dexNames.js`), Sifrit, the Magebreaker Sentinel, the Wererat and the
  Cromwark creatures.
- Families: Beasts, Undead, Daedra, Monsters, Humans (classes), Expansion, Bosses.
- `land: false` for water-only kinds; the panel hides them from the boss picker and marks them in the monster picker.
- The law stays import-free: it gets a spelled-out `STAFF_EVENT_BOSS_BARRED` list for water-only ids, checked in
  `staffEventFault` for `b`. A roster test asserts the two agree.
- The panel's monster picker shows families as headings and lets the owner add a whole family.

### Stage 2: exact placement

**The spot.** The event gains optional `ox`, `oz` (metres inside its map pixel, 0–819) and `r` (radius in metres; my
call: 30–400, default 120). Without them an event behaves exactly as today.

- **Picking it.** "Where I stand" sends the player's feet as pixel plus offset. The in-game map pick
  (`staffFlatMapHost.js`) takes a click inside the pixel when zoomed in. The standalone panel takes offset fields.
- **Pillar and smoke.** `footOf` uses the spot; smoke picks houses within `r` of it.
- **Spawns.** Packs spawn 20–60 m from the spot, not around each player. The rally point and the boss fallback use it.
- **Kill credit.** The cell credits a word when the socket's pose is within `r` (plus a margin, my call: 40 m) of the
  spot, not when it is on the same pixel. That ends lost credit at pixel edges. Old events keep the pixel rule.
- **Being "in" the event.** `staffRaidHere` uses the same distance test for exact events, so the runner and the HUD
  agree with the cell.

### Stage 3: automation

**Presets.** A new D1 table (`staff_event_presets`: id, name, the event body without id/at/ue, created by/at) and
routes under `/v1/staff/event/presets` (list, save, delete), admin only. The start dialog gets "Save as preset" and
"Load preset"; the Events page lists presets with "Start now".

**Schedules.** A table `staff_event_schedule` (id, preset id, next run, repeat weekly or once, on/off, last result).
The account service's cron (`server-account/src/cron.js`) checks due rows each minute and starts them through the same
path as `op: 'start'`. A run that would exceed `STAFF_EVENTS_MAX` is skipped and recorded, never queued. The Events
page shows upcoming runs with a switch per schedule. Times are in the owner's local time zone, stored as UTC.

**Auto-sizing.** A preset can mark total, meter and boss health as "auto". At start, the account service fills them
from the online player count and their median level (data the status page already reads), with the owner's typed
values as the ceiling. The formula is the builder's, tuned so one player gets a short fight and a full group a long one.

**Phases.** A preset can name a next preset. When the cron's existing sync of live rows sees an event end with its
boss fallen (`why: 'boss'`), it starts the next one (at most one minute later). A phase may reuse the spot or have its
own. A chain stops if a phase fails to start, and the row says why.

## Decided by the owner

- The three-stage order: fix, exact placement, automation.
- Text goes through the `/dm` banner style.
- All enemies in the game belong in the picker.
- The staff panel session leaves the event form to this work.

## My calls (check these)

- The boss stands at the biggest group, not at the pillar.
- A gold beam and a map/compass mark show the boss.
- After 6 failed tries the boss swaps to the first raider kind rather than giving up.
- A fully spent event calls its boss by itself.
- Radius default 120 m, range 30–400 m, kill credit margin 40 m.
- Schedules skip, never queue, when the four-event limit is reached.

## Left to the builder

- Exact wire letters for new fields, and the relay version bump that gates them.
- How precise the boss line's "where" is.
- The auto-sizing formula.
- Tests: the simulation used in the investigation (a fake host driving `raidFrame` with a fake cell on
  `foldStaffWord`) is a good base for Stage 1 tests: boss placement, the exhausted call, the swap fallback.
