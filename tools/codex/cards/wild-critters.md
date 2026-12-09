---
slug: wild-critters
title: "Wild Critters: Harmless Wanderers and Feeding"
domain: world
kind: overview
parent: null
files:
  - src/world/critters/critterLaw.js
  - src/world/critters/critterArt.js
  - src/world/critters/critterHost.js
  - src/scenes/world.js
  - src/bestiary/kitTargets.js
  - tools/critterSprites.mjs
  - tools/critters.test.mjs
  - src/tools/critterLab.js
  - tools/crittersLabProbe.mjs
routes: []
tables: []
replacesBible: []
related:
  - bestiary-clues
invariants:
  - "spotsNear rolls each CELL_METRES (160 m) world cell once a day with rollsOf(cx, cz, day): every player sees the same critters at the same spots."
  - "A critter never spawns or steps where walkable is false: in any location rect, on water, or where the ground is not loaded."
  - "Feeding takes one fresh food (survival food below Rotten, or a foraged food), never a quest item; each critter eats once per day (critterDayKey)."
traps:
  - "Strip frames are uploaded bottom row first, as every billboard texture is (stripFrame)."
  - "Critters live in world coordinates and are placed with sceneOf each frame, so an origin rebase does not move them."
  - "Fed state is held in memory only; it resets on reload."
dfu: []
tags:
  - critters
  - wilderness
  - feeding
  - sprites
---
# Wild Critters: Harmless Wanderers and Feeding

Seven small creatures wander the wilderness outside towns (switch `critters` in `src/mods/contentOff.js`). They never fight.

## Rules (`critterLaw.js`)

`CRITTERS` lists each kind with its spawn weight, favourite foods (template indexes) and whether it sits. About `CELL_CHANCE` of the 160 m cells hold one critter on a given day. A walker wanders within `WANDER_METRES` of its spot, stops and looks at a player within `NOTICE_METRES`, and once fed follows the player for `FOLLOW_SECONDS`. Tritail is a sitter: it stays on its spot, turns toward a player within `SITTER_LOOK_METRES`, and plays its walk rows as fidgets. `pickFood` prefers a favourite, then any fresh food.

## Pictures (`critterArt.js`, `tools/critterSprites.mjs`)

Each kind is one strip, `public/art/bunnyfall-critters/<kind>.png`: twelve frames (front walk, back walk, idle, blink, eat), uploaded under `CRITTER_ARCHIVE` (900700) as `<kind>:<frame>`. The back picture shows when the viewer is behind the facing (`seenFromBehind`, with a margin). The tool's `--strip` option writes these strips from generated sheets, mapped to the game's palette. The lab page `critters.html` (`src/tools/critterLab.js`, screenshots by `tools/crittersLabProbe.mjs`) draws every kind in every pose with the game's renderer and no game data.

## World (`critterHost.js`)

A world addon: `exteriorPeople` keeps the critters within `ACTIVE_METRES`, steps them and pushes one billboard each. Targets go through `addKitTargets` under the key `kit:critter|<cell>`; the plaque offers Feed, Info mode reads the blurb.
