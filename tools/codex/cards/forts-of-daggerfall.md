---
slug: forts-of-daggerfall
title: "Forts of Daggerfall: Places, Fit Rules and the Fort Builder"
domain: world
kind: overview
files:
  - src/mods/forts/fortSites.js
  - src/mods/modWorldData.js
  - src/world/forts/fortPixel.js
  - src/world/forts/fortLevel.js
  - src/world/forts/fortKit.js
  - tools/fortSitesCheck.mjs
  - tools/fortBuildAll.mjs
routes: []
tables: []
related:
  - beautiful-towns-layout-mods-overview
  - forts-of-daggerfall-people
invariants:
  - "Setting `fortsofdaggerfall` / Enabled is on by default and on online, where the room owns it (`ONLINE_ROOM_MOD_KEYS`); off, no fort file is registered and nothing changes."
  - "Every held-back fort has a reason in `fortSites.js`: city forts within 40 m of a city, the Wrothgarian Mountains, forts on river water. `tools/fortSitesCheck.mjs` measures them and fails on a mismatch or a served fort near a town or another mod's place."
  - "A fort place is `cityOff` in the pixel build and gets no magic tavern, merchant yard or guild hall."
traps:
  - "Dungeon forts hide the DUNGAA15 block and its door; the keep's cellar entrance (a `kind: 'cellar'` hook) is the only dungeon door."
  - "The builder only draws. The people and the crewed ballistas are card `forts-of-daggerfall-people`; ladders, moving gates, traps and quests are hooks (`fortHooks.js`, `FortLevel.hooks`) for later phases."
tags:
  - mods
  - forts
  - world-data
---

# Forts of Daggerfall

The vendored mod (`vendor/fortsofdaggerfall/`) serves 258 places and their `FOD_*` blocks through the world-data door;
224 are served after the fit rules. `sites.json` lists each site's plan, block and measured city gap.

`fortPixel.js` builds a `FortLevel` from the site's layout (`Layouts/<site>.json`) on the fort block's centre, 5 cm
over the ground, as FortMod.cs does. The kit turns the C#'s boxes into one static mesh (a sub-mesh per texture) and one
collider; flats and classic models go through the pixel build. Each built fort leaves a record (`fortRecordOf(mapId)`):
its origin, named boxes (keep, towers, walls, walks), marks and hooks, and `ground` (`fortGroundAt`): its paths and
floors, 0.45 m wider, grow no ground cover, and its yard (the cells inside the curtain) keeps the meadow but not the
forest and jungle floor carpets (scenes/frame/airFrame.js reads it off the pixel's `fort`).

`node tools/fortBuildAll.mjs` builds every plan in node.
