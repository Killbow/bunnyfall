---
slug: forts-of-daggerfall-people
title: "Forts of Daggerfall: Garrisons, Lords, Heads and the Bounty Warden"
domain: world
kind: overview
files:
  - src/mods/forts/people/fortPeopleLaw.js
  - src/mods/forts/people/fortGarrison.js
  - src/mods/forts/people/fortWorld.js
  - src/mods/forts/people/fortKinds.js
  - src/mods/forts/people/fortArt.js
  - src/mods/forts/people/fortHeads.js
  - src/mods/forts/people/fortBallistas.js
  - src/mods/forts/people/bountyWarden.js
  - src/mods/forts/people/townSoldiers.js
  - tools/fortPeople.test.mjs
routes: []
tables: []
related:
  - forts-of-daggerfall
invariants:
  - "Everything here runs only with `fortsofdaggerfall` / Enabled; TownSoldiers is its own setting, off by default. Off, no kind, sprite, head template or garrison is registered."
  - "A fort's population lives in the save key `fortsofdaggerfall.people`; peers agree through fact sites `<px>,<py>:fort.<id>.<slot>.<0|1>` (wodShared.js WOD_SITE_RE) and the garrison claim `<px>,<py>:fort.g`."
  - "Every balance number changed from the C# is listed with its reason in docs/notes/forts-of-daggerfall.md (the fortPeopleLaw.js section)."
traps:
  - "A lord killed clears the fort until REGARRISON_DAYS; the rest of the garrison disbands on the next visit."
  - "Fort ballista bolts pass the fort's own people (fortBallistas.js damageFoe); Dungeon Systems spares only the shooter."
  - "The Warden stands only in a Hunters' Lodge, which exists only online; forts are on online (the room's switch)."
tags:
  - mods
  - forts
---

# Forts of Daggerfall: the people

`fortGarrison.js` (a world addon) opens a fort within 170 m and builds its roster from the plan (`fortRoster`): town
forts get regional soldiers, wall and keep-roof archers, ballista crews and sometimes a caged outlaw; raider forts get
the plan's brigands or orcs, a named lord (a leveled champion), Bodius at his fort, wall archers, crews, chained hounds
and caged prisoners. Cage levers open from the hover broker.

A lord's corpse holds his spoils and his head (item 42000, `fortHeads.js`). The Bounty Warden (`bountyWarden.js`) is an
extra person in the Hunters' Lodge and pays 800-1600 gold (Mercantile, Lodge rank)
plus 3-6 Welkynd Shards a head. The mod's frames carry no billboard scale, so `fortArt.js` gives each kind the scale
that stands its record 0 as tall as its base enemy's (shrink only).

Ballistas are Dungeon Systems' (`fortBallistas.js`), crewed through `setCrew`. `townSoldiers.js` walks soldiers in city
streets. Prisoners' rewards and contracts are hooks for the quests phase.
