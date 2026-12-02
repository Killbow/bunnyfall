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
  - tools/worldMap3d.test.mjs
  - tools/worldMapTravel.test.mjs
  - tools/worldMapRest.test.mjs
  - tools/worldMapZones.test.mjs
  - tools/worldMapOverworld.test.mjs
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
  - "Heights read the woods of the host through the far ring law: ringHeight(byte, landforms, cliffFadeAt) relative to sea, / TERRAIN_SIZE * MAP_RELIEF (24)."
  - "Places obey checkLocationDiscovered; undiscovered ones are never drawn, labelled, searched or routed to."
  - "Discovered standalone homes (farms, wealthy homes, and poor homes), temples, and graveyards have separate layers under Getting around. Everything and Plan a trip show them at local zoom. Search can find them at any zoom."
  - "Set out opens the travel card in the World Map itself (worldMapTravel.js): speed, passage, rest, journey, cost, Begin journey, reckoned by travel/travelCard.js (the travel law of the Held Map, shared), handed to the same onTravel (world.js travelPicked). Carriages, ship captains and zone maps stay with the Held Map."
  - "The Overworld (O) button and the O key follow the rule of the Held Map (onTravelView offered and travelViewAllowed): they close the map, then call onTravelView through afterClose (worldMapDoor.js), once the host has cleared the window: the view drops itself on its first frame while a window is up. The button is absent when the view is refused."
  - "The world rests under the open World Map: the street gate in scenes/frame/indoorsFrame.js returns (as for streetHeld) once worldMapRests has seen it up for WORLD_MAP_REST_AFTER (3) frames, so streaming, hosts and the scene draw stop while input, online and above phases run; the first frames run in full so the HUD hides."
  - "The Engine Falls layer (type engine, in Happening now and the plan and now presets) draws deps.engines, the marks of Engine Fall, in its red; the map reads them once when it opens."
  - "The Event zones layer (type zone, in Happening now and the plan and now presets) draws the posts of the Held Map: courtPosts(deps.wildMask) (Sentinel's warriors and the other courts) and holdMapPost (Hoper's Hold), each in its own colour (Mark colour); the Across the Bay list leaves them out."
  - "The live ink of the Held Map is drawn by worldMapFx.js on a 2D canvas (.wm-fx) between the WebGL canvas and the overlay, in screen space from the camera each frame: the garrisons' marches on Cromwark (layer march), the Sifrit dungeons (elite, eliteDungeonMapInk.js), gate, bounty and lode circles as true circles on the ground, raid, engine, festival, quest and trader glyphs (inkMap.js), travellers, mines and the wild marks. Cromwark's zone (layer wild, paintWildZone) is painted into the ground texture."
  - "A mark with an exact spot (ax, ay: a circle's centre) is pinned there, not to its pixel; each pin has a stem down to a dot on that spot."
  - "Ground textures repaint only for SURFACE_LAYERS; event marks redraw on the fx canvas at most 30 times a second, only while a moving layer is on."
  - "Ground tiles and tree flats are decoded at runtime from ARENA2 through textureArchive(); nothing ships."
traps:
  - "Thin dotted lines read as roads on the 3D ground: the marches are drawn wider and solid in the garrison's field and border colours, and dark circle inks (the black bounty ring) get a pale backing."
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

The map behind the travel key in the enhanced skin: the real Iliac Bay drawn as a small copy of the world (the ground
tiles of each climate, standing tree flats, stand-in houses, the far ring relief), in 3D or flat. Layers in five groups with
presets, an "Across the Bay" list of raids, festivals, gates, the blight, party, quests, rumours and dangerous roads, and
a journey card: the Basic Roads route, fast-travel days on foot, horse and ship by the travel law, and notes along the way
folded to what matters. "Set out" opens the travel card in the journey panel itself, by the travel law of the Held Map (`travel/travelCard.js`); "Parchment map" opens the Held Map.
Its own WebGL2 canvas (`worldMapGl.js`), freed on close. Design: `docs/superpowers/specs/2026-12-02-world-map-3d-design.md`.
