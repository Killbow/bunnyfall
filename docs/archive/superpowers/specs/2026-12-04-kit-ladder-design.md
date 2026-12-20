# The Kit Ladder (deep caverns, Phase 3)

Phase 3 of `docs/archive/superpowers/specs/2026-12-03-deep-caverns-design.md` ("Phase 3: The kit ladder"). The owner asked for
Phases 3 and 4 to be built overnight without questions: every call below that the parent spec did not make is marked
**(call)** and is the owner's to overturn.

## Why

Caverns pay a lot of common ore and some rich ore. The kit ladder is the early and mid-game ore sink: a few one-time
upgrades that make the next trip down better. The mech (Phase 4) is the long sink.

## What it is

Four one-time upgrades, per character, bought **in order** (a ladder) at the Mining Society's desk with ore from the
character's Stores. **(call)** in order, so each rung is a step up and the last needs rich ore, as the parent spec's
costs say.

| Rung | Name | Effect | Cost (Stores, `own` ore) |
|---|---|---|---|
| 1 | **Iron braces** | each plank shores 1.5x (cap and fill) | 300 iron |
| 2 | **Bright lamps** | a lamp's light reaches 22 m instead of 14 | 400 copper, 200 tin |
| 3 | **Rockbreaker** | 1.5x damage to cavern rock walls | 800 iron, 300 silver |
| 4 | **Deep hopper** | the drill gives +1 ore a run and holds 100 instead of 75 | 1500 iron, 600 gold, 40 mithril |

**(call)** the order, names, numbers and costs. Iron and copper are what every cavern pays most of; silver and gold
are the mid seams; mithril is the commonest rich ore.

**(call)** "Bright lamps ... last longer": lamps already last until the mine resets, so the rung is a wider light only.
**(call)** "Deep hopper ... runs longer": a drill already runs until its seam is spent (the seam, not the drill, sets
its time), so the rung is more ore a run and a bigger hopper. 15 runs x (5 + 1) = 90 fits 100.

## Where the effects are judged

- **Braces, Rockbreaker, Deep hopper are judged by the relay** (they change shared state: stability, a wall's hit
  points, a drill's ore). The relay learns the character's rung the way it learns its level and arms: a new claim
  **`mk`** (0..4) on the identity token, minted by `/v1/auth/token` from the account service's record, attached on the
  socket at hello (`hello.js`) and read by the mine's ops (`by` already comes from the socket). A token is minted for
  each room, so a rung bought at the desk counts from the next mine entered.
- **Bright lamps is the page's**: the lamp's light radius is drawn by the page only (`MINE_LAMP_M`); the relay's lamp
  rule (no stray into a lit chamber) is unchanged.
- **The drill keeps its rung**: a drill set by a Deep hopper character carries `dh: 1` in the mine state, so the
  hopper and its receipt are judged by the drill, not by who empties it. The receipt's bound rises to 100.

## The record

- A migration (0251) adds `mine_ladder (player, char_id, rung INTEGER 0..4)`, one row a character, cascading with the
  player.
- `/v1/society/ladder` buys the next rung: the page sends `{ character, rung }` (the rung it is buying); the service
  debits each ore from `prof_stores` (`origin = 'own'`, guarded) and moves the rung `rung-1 -> rung` in one batch, or
  refuses: `ladder-order` (not the next rung), `ladder-top`, `ore-short`, `prof-need-account`. A replayed click is
  refused `ladder-order`, so ore is never taken twice.
- `/v1/society` returns `ladder` (the rung held) with the kit.
- Guests have no ladder.

## The desk

A new tab **Upgrades** on the Society desk (`src/guilds/societyDesk.js`): the four rungs, each with its effect and
cost; the next one buyable ("Buy for 300 iron"), held ones marked, later ones locked. A buy refreshes the Stores.
The desk is a legacy window (`tools/uiCheck.baseline.json`): the tab reuses its `row()` and `hint()` and adds no new
colours.

## Goals, non-goals, anti-goals

- **Goals**: four rungs; relay-judged effects that a page cannot claim without the record; the desk tab; a codex
  card; changelog lines.
- **Non-goals**: the mech (Phase 4); kits other than the four; refunds or selling a rung back.
- **Anti-goals**: a page that can claim a rung it has not bought; ore taken twice for one rung; an old page or old
  relay breaking the mine (the claim is optional: absent means rung 0).

## Constraints

- `npm run check` (routes, ui, codex, budget, types, build); relay version bump (`world289`), its history line.
- New route in `ROUTES` (`server-account/src/service.js`) and handled in `server-account/src/routes/playRoutes.js`.
- Content switch `kitLadder` in `src/mods/contentOff.js` (on); off, the desk hides the tab, the service refuses
  buys, and the token carries no `mk`.

## Approaches

1. **The rung on the identity token** (chosen): the existing, signed path for per-character facts (`cl`, `wa`);
   one read at mint, no new relay round trips.
2. A signed order sent after buying (as renown's `lv`): updates mid-session, but needs a new order kind and a frame,
   for a purchase made at a desk outside the mine.
3. Trust the page's word under a cap (as the smash material): cheapest, but a page could claim a rung it never
   bought, which is the anti-goal.
