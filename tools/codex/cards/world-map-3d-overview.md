---
slug: world-map-3d-overview
title: "World Map 3D: the Bay as a Small Copy of the World, Layers and Route Planner"
domain: ui
kind: overview
parent: null
files:
  - src/ui/worldMap3d/worldMapWindow.js
  - src/ui/worldMap3d/worldMapData.js
  - src/ui/worldMap3d/worldMapGl.js
  - src/ui/worldMap3d/worldMapArt.js
  - src/ui/worldMap3d/worldMapTexture.js
  - src/ui/worldMap3d/worldMapCamera.js
  - src/ui/worldMap3d/worldMapRoute.js
  - src/ui/worldMap3d/worldMapMarks.js
  - src/ui/worldMap3d/worldMapLayers.js
  - src/ui/worldMap3d/worldMapDoor.js
  - src/ui/worldMap3d/worldMapStyle.js
  - src/ui/worldMap3d/worldMapTravel.js
  - src/travel/travelCard.js
  - src/ui/worldMap3d/worldMapRest.js
  - src/ui/worldMap3d/worldMapFx.js
  - src/ui/worldMap3d/worldMapFind.js
  - src/ui/worldMap3d/worldMapEvents.js
  - tools/worldMap3d.test.mjs
  - tools/worldMapTravel.test.mjs
  - tools/worldMapRest.test.mjs
  - tools/worldMapZones.test.mjs
  - tools/worldMapOverworld.test.mjs
  - tools/worldMapFind.test.mjs
  - tools/worldMapEvents.test.mjs
routes: []
tables: []
related:
  - held-map-overview
  - overland-trade-overview
  - travel-view-overworld-overview
invariants:
  - "The travel key opens the World Map first when worldMap3dWorn() (enhanced skin, pref worldMap3d not false, no ?worldmap=held, WebGL2); a gotoPlace, quest pins, carriages and portal stones still open the Held Map."
  - "The pref only picks which map comes first: the World Map's Parchment map button and the Held Map's 3D map button (heldMapExtras, shown while worldMap3dOffered) each reopen the travel key on the other once (worldMapThisOpen)."
  - "It is built from the deps of the Held Map (buildTravelMapWindow with extra.worldMap) plus worldMapExtras: one set of marks, no second data path."
  - "Heights are computed with the far ring's own height rule: ringHeight(byte, landforms, cliffFadeAt) relative to sea, / TERRAIN_SIZE * MAP_RELIEF (24)."
  - "Places obey checkLocationDiscovered; undiscovered ones are never drawn, labeled or searched. The one exception is a quest pin: its card resolves the location itself (pinPlace, placeOfSummary) so it can be routed to and set out for, since the quest already told where it is."
  - "Discovered standalone homes (farms, wealthy homes, and poor homes), temples, and graveyards have separate layers under Getting around. Everything and Plan a trip show them at local zoom. Search can find them at any zoom."
  - "Search lists up to 8 matches under the box (worldMapFind.js suggestPlaces: whole name, then start, then a later word, then anywhere; cities before towns before villages and sites; nearest first). Arrows move, Enter picks, Escape closes the list before it closes the map."
  - "The left side is the events list (feedRows, sectioned by worldMapEvents.js eventSections: your quests, then within NEAR_PX of you, then the Bay, nearest first). The chips (EVENT_FILTERS, eventGroup) filter the list and dim the other pins. Pins within CLUSTER_PX on screen join one numbered pin, except at the closest zoom; a stack on one pixel stays spread."
  - "A pin or row opens the floating card: the event at its head, then the place card for its spot (pinPlace: a town or site, else a dungeon; dungeons stay out of placeAt, which also lists the towns on the way). An event away from any place reads as a spot in its region, with no Set out. With nothing picked, the card is away."
  - "The layer switches sit behind Map layers; village, home, temple and graveyard start off (QUIET_BY_DEFAULT). Layer groups fold. The open groups, the filter and the layers survive a close. Colours come from the --ui-* tokens."
  - "Set out opens the travel card in the World Map itself (worldMapTravel.js). The card shows speed, passage, rest, journey, cost, and Begin journey, computed by travel/travelCard.js (the Held Map's travel rules, shared) and handed to the same onTravel (world.js travelPicked). Carriages, ship captains and zone maps stay with the Held Map."
  - "The Overworld (O) button and the O key follow the rule of the Held Map (onTravelView offered and travelViewAllowed): they close the map, then call onTravelView through afterClose (worldMapDoor.js), once the host has cleared the window: the view drops itself on its first frame while a window is up. The button is absent when the view is refused."
  - "The world idles under the open World Map: the street gate in scenes/frame/indoorsFrame.js returns (as for streetHeld) once worldMapRests has seen it up for WORLD_MAP_REST_AFTER (3) frames, so streaming, hosts and the scene draw stop while input, online and above phases run; the first frames run in full so the HUD hides."
  - "The Engine Falls layer (type engine, in Happening now and the plan and now presets) draws deps.engines, the marks of Engine Fall, in its red; the map reads them once when it opens."
  - "The Event zones layer (type zone, in Happening now and the plan and now presets) draws the posts of the Held Map: courtPosts(deps.wildMask) (Sentinel's warriors and the other courts) and holdMapPost (Hoper's Hold), each in its own color (Mark color); the Across the Bay list leaves them out."
  - "The live ink of the Held Map is drawn by worldMapFx.js on a 2D canvas (.wm-fx) between the WebGL canvas and the overlay, in screen space from the camera each frame: the garrisons' marches on Cromwark (layer march), the Sifrit dungeons (elite, eliteDungeonMapInk.js), gate, bounty and lode circles as true circles on the ground, raid, engine, festival, quest and trader glyphs (inkMap.js), travelers, mines and the wild marks. Cromwark's zone (layer wild, paintWildZone) is painted into the ground texture."
  - "A mark with an exact spot (ax, ay: a circle's center) is pinned there, not to its pixel; each pin has a stem down to a dot on that spot."
  - "Ground textures repaint only for SURFACE_LAYERS; event marks redraw on the fx canvas at most 30 times a second, only while a moving layer is on."
  - "Ground tiles and tree flats are decoded at runtime from ARENA2 through textureArchive(); nothing ships."
traps:
  - "Thin dotted lines read as roads on the 3D ground: the marches are drawn wider and solid in the garrison's field and border colors, and dark circle inks (the black bounty ring) get a pale backing."
  - "The route Dijkstra keeps distances in Float64: a Float32 store rounds 1.414 down and every diagonal step is skipped as stale."
  - "The slab under the map must sit below the deepest sea (-0.068 * MAP_RELIEF) or it covers the water."
  - "Card text in held-map-overview that forbids a 3D map recorded the previous owner's choice; the current owner overruled it (2026-12-02)."
tags:
  - world-map
  - map
  - webgl
  - travel
  - trade
---

# World Map 3D

The map behind the travel key in the enhanced skin shows the real Iliac Bay as a small copy of the world, in 3D or flat.
It draws the ground tiles of each climate, upright tree flats, stand-in houses, and the far ring relief. It has layers in
five groups with presets; an "Across the Bay" list of raids, festivals, gates, the blight, party, quests, rumors, and
dangerous roads; and a journey card with the Basic Roads route, fast-travel days on foot, by horse, and by ship under the
Held Map's travel rules, and notes along the way trimmed to what matters. "Set out" opens the travel card in the
journey panel itself, using the Held Map's travel rules (`travel/travelCard.js`); "Parchment map" opens the Held Map.
The map has its own WebGL2 canvas (`worldMapGl.js`), freed on close. Design: `docs/archive/superpowers/specs/2026-12-02-world-map-3d-design.md`.
