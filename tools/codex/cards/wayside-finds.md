---
slug: wayside-finds
title: "Wayside Finds: Scenes Beside the Roads and Waymarkers"
domain: world
kind: overview
parent: null
files:
  - src/world/wayside/waysideLaw.js
  - src/world/wayside/waysideHost.js
  - src/world/wayside/waysideWords.js
  - src/scenes/world.js
  - tools/wayside.test.mjs
routes: []
tables: []
replacesBible: []
related:
  - wild-critters
  - world-of-daggerfall-overview
invariants:
  - "findsInPixel rolls each road map pixel once a game week from (pixel, week): every player sees the same finds in the same places. A pixel with a location holds none."
  - "A scene stands ROADSIDE_M (cache CACHE_M) from its road's middle and is dropped when another road passes within ROAD_CLEAR_M (pointNearPath); a waymarker stands every week in the widest gap of a junction (3+ roads), SIGN_CLEAR_M from each road."
  - "Searched finds are kept per character in the mod save record Wayside as { taken: { 'px,py:week': week } }; readTaken drops weeks older than KEEP_WEEKS and caps at TAKEN_MAX."
traps:
  - "The first piece of a kind is a generated picture (WAYSIDE_ARCHIVE, public/art/bunnyfall-wayside/) and the one the kit target sits on; the rest are classic flats (archives 205, 206, 211)."
  - "Loot is the World of Daggerfall treasure pile roll (DUNGEON_LOOT_KEYS[WOD_LOOT_LOCATION_INDEX]); the pile is seeded unsaved on the pixel, so leaving it behind loses it."
  - "Ambushes spawn loose transient foes like the hold-ups (exteriorFoes.spawnFoe); outcomeOf is seeded, so a reload never rerolls them."
dfu: []
tags:
  - wilderness
  - roads
  - loot
---
# Wayside Finds

Small scenes beside the roads outside towns (switch `wayside` in `src/mods/contentOff.js`): a broken cart, a fallen
traveller, an abandoned camp, a stone cairn further off the road, a roadside grave, and a waymarker at every
junction.

## Rules (`waysideLaw.js`)

`KINDS` lists each kind's weight, its action and its pieces with metre offsets: the pressed piece is one of the generated pictures in `public/art/bunnyfall-wayside/`
(`WAYSIDE_ARCHIVE`, loaded by `waysideArt.js`, with an optional picture once taken: cairn-open, grave-tended), the rest
classic flats. About `FIND_CHANCE` of
road pixels hold a scene each week. `outcomeOf` says what a press brings: loot rolls, and bandits (`WRECK_AMBUSH`,
`CACHE_GUARDED`) or a ghost at night (`GRAVE_GHOST`). `signRoads` walks each road out of a junction, shortest first, to
the first town within `SIGN_REACH_PX`. All numbers are placeholders for the owner.

## World (`waysideHost.js`)

A world addon beside the critters: `exteriorPeople` keeps the finds within `ACTIVE_METRES`, stands their billboards on
the ground and registers kit targets under `kit:wayside|<id>`. Search, Open or Pay respects marks the find taken, says
its note (`waysideWords.js`), seeds a loot pile and may call foes. Read on a waymarker lists the roads. In shot mode the
addon is `window.__wayside`.
