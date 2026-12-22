# Daily Road

Three errands a UTC day for each account, shown on Notices of the Realm. Code: `src/net/dailyRoad/dailyRoadLaw.js`,
`server-account/src/dailyRoad.js`, `src/systems/dailyRoad/`. Card: `tools/codex/cards/daily-road.md`.

## Numbers (placeholders for the owner's balance review)

| What | Amount | Where |
|---|---|---|
| One errand | 25 Imperial Argents | `DAILY_ERRAND_PAY` |
| All three in a day | 50 more | `DAILY_ALL_PAY` |
| Swaps a day | 1 | `daily_road_rerolls` primary key |
| Gather errand | 5 harvests | `DAILY_ERRANDS.gather.need` |

A full day pays 125 Argents (1,250 gold at the Mark rate). For comparison: a craft writ pays 20 to 200, an Engine Fall
30, a Dagon gate 50. The owner chose Argents over Dusk Tokens (Sifrit's elite dungeons stay the token source).

## Errands

- Fight: Duty Finder run (entering counts), shadow hunter kill, Engine Fall held to the end.
- Craft: a crafting writ, five harvests, a motherlode.
- Town: a Hunters' Lodge bounty, a Court writ.

## Show on map
- dailyRoadPins.js picks the spot: the nearest town whose hall for the errand is in the discovery record (duty and bounty:
  Hunters' Lodge 2005; craft writs: Apothecaries' 2006 or Artisans' 2007), or the live Engine Fall star. The host adds
  it as a followed gold personal waypoint named after the errand, replacing an earlier one of the same name.
- No pin for Court writs (any town's board), gathering (anywhere), shadow hunts (the Hooded Lantern finds them) or
  motherlodes (the Motherlode Sense perk marks them); pinning those would bypass their own finders.

## Not built yet (from the proposal)

The weekly Bay Ledger, banking missed days, a party bonus, a realm-wide tally, Renown XP per errand and a Duty Finder
drop roll on the third errand.
