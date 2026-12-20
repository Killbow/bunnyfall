# World Map 3D: design

Date: 2026-12-02. Status: approved by the owner through three mockups ("style is so much better yes ... start building
the real one"). Mockups: https://claude.ai/artifact/7dGjM6mqZxR1oqaNNSFMkN (version 3 is the agreed look).

## Why

The owner wants the world map redone "so it's easier to plan a journey and see what's happening across the world":
roads, settlements, trade routes, company holdings and active events easier to find and understand at a glance, more
filtering and more clarity, and a 3D map instead of the flat 2D one.

The look was settled by mockup: **the 3D world you walk in, at a smaller resolution.** The game's own ground tiles per
climate, its own tree sprites standing up, roads as dirt, little towns, the real relief. Not a painted or parchment map.

History: a 3D relief map (`overworldMap.js`, U61) was retired in MAP1 (2026-09-18) at the request of Mac, the previous
owner of upstream DFO Online. The current owner overruled that retirement. The Held Map stays; this map sits in front.

## Goals

- One screen that shows the whole Iliac Bay as a miniature of the real world, in 3D (tilt, turn, zoom) and flat (top
  down), switchable.
- **Planning a journey:** pick a place, see the road route from where you are, the time on foot and on horse by the
  game's own travel law, and what is on the way (dangerous roads, raids, blight, entering company land), folded so only
  notable stops show. "Set out" opens the travel card in the World Map itself (speed, passage, rest, cost, Begin journey), reckoned by the Held Map's law shared in `src/travel/travelCard.js`, so every travel law stays in one place. (Changed 2026-12-02 by the owner: it first reopened the Held Map.)
- **Seeing what is happening:** an "Across the Bay" list of live events (raids, festivals, gates and other world events,
  the blight, party members, quests, rumours, dangerous roads), each one click away on the map.
- **Filters:** layers in five groups (getting around, trade, who holds what, happening now, people), with presets
  (Everything, Plan a trip, Trade run, What's on).
- **Trade:** the player's invested regions and their links, rumours of who wants what, dangerous roads (overland trade,
  `src/trade/overland/`).
- **Who holds what:** company territories and city charters (`companyTerritory`).
- Search for any discovered place.

## Non-goals

- Replacing Travel Options, carriages, a ship captain's passage or portal stones. They keep the Held Map.
- Real town geometry. Towns are stand-in houses; RMB blocks at low detail can come later.
- Seasons, weather or time of day on the map.
- New server routes or save data.

## Anti-goals (it fails if...)

- ...it shows places the player has not discovered (the classic discovery law must hold).
- ...it lets the player travel on rules that differ from the Held Map's (no second travel law).
- ...it grows `world.js` by more than a few wiring lines, or slows the game when closed.
- ...the heights do not match the world (it must read the same woods and height law the far ring draws).

## Approaches considered

1. **Own WebGL2 canvas in a DOM window (chosen).** The map is a `townTalk` overlay window with its own canvas and its
   own small WebGL2 renderer (terrain mesh, tree billboards, instanced houses). Isolated from the game renderer's state
   rules; the mockup's structure carries over; disposing it frees its GPU memory. Costs a second GL context while open.
2. A foreign pass in the shared GL context, like the retired `overworldRenderer.js`. One context, but every state the
   pass touches must be bracketed (`markForeignPass`), and the second `beginFrame` must coexist with the host's frame.
   More risk for no visible gain.
3. The Overworld Travel View as the map. It is live 3D but streams only about 28 km around the player; the Bay is about
   800 km. It cannot show the whole world.

## How it works

- **Data** (`worldMapData.js`, pure): from the host's `woods` (the same object the streamed world and far ring read,
  so Tamriel and Ether edits match), `maps` (climate, region), the roads net (`deps.roads()`, Basic Roads masks) and
  `mapDict` (places, through `checkLocationDiscovered`). Heights use the far ring's law: `ringHeight(byte, landforms,
  cliffFade) / TERRAIN_SIZE`, exaggerated by one constant. Ground record per map pixel: water, dirt, grass or stone, from
  a deterministic noise plus height (stone up high) and beaches (dirt by water), in the climate's ground archive
  (`getWorldClimateSettings`). Trees from `TREE_RECORDS` of the climate's nature archive, denser per climate.
- **Art** (`worldMapArt.js`): ground tiles (archives 2, 102, 302, 402, records 0 to 3) and tree flats decoded at runtime
  through `textureArchive()` into one atlas. Nothing new ships.
- **Surface** (`worldMapTexture.js`): one canvas texture, up to 2 px per map pixel, ground tiles shrunk to 16 px, rivers in the
  water tile, roads and tracks in dirt, town ground, faint region borders; overlay layers (company land, blight, trade
  links, dangerous roads) repaint it when toggled.
- **Renderer** (`worldMapGl.js`): WebGL2 on the window's canvas. Terrain grid at every second map pixel, lit by one sun;
  trees as distance-sized point sprites thinned when far; houses and keeps as instanced boxes with roofs.
- **Camera** (`worldMapCamera.js`, pure): orbit target, distance, yaw, pitch; drag pans, wheel zooms to the cursor,
  right drag turns and tilts, Flat eases to top-down.
- **Window** (`worldMapWindow.js`): DOM chrome (layers, map stage, journey card, Across the Bay), labels placed with
  collision by priority (cities, then towns, villages, dungeons), event markers, the route drawn as a screen-space line.
- **Marks** (`worldMapMarks.js`, pure): normalises the Held Map's existing deps (raids, festivals, gate and other world
  marks, quests, party, territories, charters, blight) and the trade book (invested regions, heard rumours) into one
  list for the markers and the feed.
- **Route** (`worldMapRoute.js`, pure): Dijkstra over the Basic Roads direction bits (tracks cost more, dangerous road
  pixels cost more when "avoid" is on), then the notes along it.
- **Door**: the travel key opens this map when the enhanced skin is on and the new Features switch `world-map-3d` (pref
  `worldMap3d`, on by default) is on; otherwise the Held Map as today. A "Parchment map" button opens the Held Map.
  "Set out" opens the travel card in the journey panel (`worldMapTravel.js`); Begin journey closes the map and hands the
  trip to the Held Map's own `onTravel` (`travelPicked` in `scenes/world.js`).

## Builder's calls (made without the owner, open to change)

- The ground record noise and thresholds; the height exaggeration (x24 like the retired relief); tree densities.
- Dangerous roads: road and track pixels within the outlaw reach of hideouts the player has heard of, and inside the
  blight (roadDanger's level 3). Ordinary roads are not marked.
- Travel time on the card: foot and horse from `calculateTravelTime` (the Held Map's law); a wagon line is not shown.
- Online, where land travel is refused, Begin journey is refused by the same `travelPicked`, which says so.
