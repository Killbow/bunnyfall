# Grand Cities: towns with a skyline

Design, 2026-12-06. Status: draft for the owner's approval.

## Intent and the why

The Wild Lands pass made the land worth riding through. The towns at the end of the ride are still Daggerfall's: a
flat carpet of one- and two-storey boxes under the same brown roof, laid on a grid, with nothing taller than a house
and nothing green inside the walls. The owner held up two pictures: a modern open-world city (pale stone, steep blue
slate, half-timbered upper floors, bell towers and a cathedral over a terraced old town, cypresses, chimney smoke,
mountains in haze) beside a Daggerfall Cartographer view of Daggerfall city. Their words: "we need to somehow bridge
the two".

As with the Wild Lands, the reference is a **philosophy, not graphics**. What makes the modern city read as grand is
composition, and composition survives 64-pixel textures and low polygons:

| The modern city has | Daggerfall's city has | Gap closed by |
|---|---|---|
| A skyline: towers, a cathedral, a keep, rising above the roofs | Nothing above roof height except the odd castle | Part 4, towers and spires |
| Varied, steep roofs in a material that says "city" (slate) | One roof picture per climate set, mostly thatch | Part 1, roof sets |
| Roofs dressed: chimneys, dormers, ridge caps, finials | Bare roof planes | Part 2, roof dressing |
| Three- and four-storey houses, jettied upper floors | One or two storeys, all the same height | Part 3, taller houses |
| Smoke, trees, green in the streets, air between you and the far towers | Smokeless chimneys, no street trees, fog only by distance | Part 5, a living city's air |
| The city seen from far away, a destination on the horizon | Towns exist only inside the streamed square | Part 6, far skyline |

This document covers town exteriors. Interiors, layouts (the blocks themselves) and NPCs are out of scope.

## What is there today (checked against the code)

- **Pipeline.** `layoutLocation` lays out the RMB blocks (`src/world/locationLayout.js:20`), `pixelBuild.js:438-482`
  loops every placed model, applies the climate swap (`remapSubMeshes`, `:444`), records a home frame per building
  (`pixelHomeFrames`, `:465`: box, foot rects, `buildingType`, faction, parts) and merges the model into one
  `StaticBatchBuilder` per pixel (`addStatic`, `:369`, `:480`). One draw per texture per pixel.
- **Two seams already exist** for changing one building:
  - Geometry: the Cromwark ruin carver rewrites a building's mesh before it is batched (`pixelBuild.js:447-451`,
    `src/world/wild/cromwarkRuins.js`). Taller houses and roof dressing can go through the same seam.
  - Textures: `StaticBatchBuilder.add` takes a key resolver per model (`src/render/staticBatch.js:110`); `addStatic`
    already switches between two (`pixelBuild.js:369`). A resolver per building varies roofs and keeps the batch.
    (Player homes use `homeLookRemap` instead and leave the batch; that stays as it is.)
- **Roofs are their own faces.** Every classic model keeps roofs in texture family 69 (70 in winter), and
  `homeLookPart` (`src/world/homeLook.js:14`) already classifies roof, wall, window and door faces.
- **The roof pictures are the problem.** Each climate set has four 64x64 roofs (checked in ARENA2): temperate 369 is
  thatch, sod, red tile and brown shingle; 169 mountain is the same four; 069 desert is mud, mossy mud, a pink
  pattern and thatch; 469 swamp has the only grey tile. There is **no slate anywhere** in the temperate set, and Vanilla Enhanced does not replace roofs.
- **Beautiful Cities and Villages** (on by default) replace layouts and add hills, domes with spires and DET chimney
  flues (`townStandIns.js`, `detStandIns.js:189-200`), but their smoke markers are not carried: chimneys are
  smokeless (`vendor/beautiful-cities/README.md:84`).
- **A procedural architecture kit exists and is unused in the world.** `src/world/capitalShapes.js` has `taper`, `cap`,
  `roundTower`, `squareTower`, `pyramid`, `gableRoof`, `dome`, `crenels`, `wallRun` on `MeshBuilder`; only the menu's
  Imperial City uses it (`src/ui/introCity.js`). Its output is what `addStatic` and `registerCustomModel` take.
- **Smoke columns from house tops exist**: `eventPillarHost.js:49-66` already picks house tops from `homeFrames` and
  draws small columns for world events.
- **Air.** `fogGlsl.js` is distance fog only; there is no height fog or aerial colour shift on land. Sun shadow
  cascades reach 240 m (`shadowPass.js:40`).
- **Distance.** Towns draw only inside the streamed square (`landView.js`, default 5 pixels with enhanced outdoors).
  The far ring is heights and colours only. Landmarks already have far twins (`src/world/landmarks/landmarkFar.js`),
  the pattern for a far skyline.

## Goals

1. From a rooftop or a hill, a city reads as a city: a roofscape of varied, dressed roofs broken by towers and spires,
   with one or two buildings that own the skyline.
2. Town rank shows at a glance: a hamlet is thatch and sod, a market town shingle and tile, a capital slate, stone and
   towers. Each region keeps its own material (High Rock slate, Hammerfell flat roofs and domes, the Wrothgarians dark
   stone and steep slate, the swamps reed and grey tile).
3. Streets feel lived in from above: smoke from chimneys, trees in squares and along walls.
4. A city is visible from the road before you reach it: its towers stand on the horizon.

## Non-goals

- New layouts, moved buildings, new streets or new blocks. The blocks stay as Daggerfall and the town mods lay them.
- Interiors. A taller house is taller outside only; its door and interior are unchanged.
- Terraced or hill-built cities (reshaping the ground under towns). The ground law keeps towns level; a later project.
- NPC density, markets and street life.

## Anti-goals (a failure even if it works)

- A modern or photoreal look. Everything stays in Daggerfall's palette and pixel scale: new pictures go through
  `dfLook` at 64 px, new geometry is low-poly.
- Players seeing different towns. Every roof, storey, chimney and tower is a pure function of world data (location,
  block, record index, climate, season), never of saved player state.
- A door, a sign, a quest marker, a player home's look, a guild banner or a decor piece moved, buried or blocked.
- A new wall you can walk into that you cannot see, or a tower you can see and walk through.
- A frame-rate loss a mid-range PC notices inside Daggerfall, Wayrest or Sentinel (the densest towns).

## Constraints (from the code)

- Host files do not grow: new modules under `src/world/city/`, wired by a line or two in `pixelBuild.js` and the
  frame code (`tools/worldBudgetCheck.mjs`).
- Every new switch is a row in `src/mods/features.js` (group `world`, store `prefs`, `online: true` for anything that
  changes colliders), with a reader beside `rockPaintOn` in `src/scenes/shared.js`.
- Geometry that changes collision goes into the collider from the same reshaped mesh, in both exterior paths: the
  streamed world (`pixelBuild.js`) and the classic exterior (`src/scenes/exterior.js:773`, `:937`).
- Ruined Cromwark towns, player homes (`homeLookRemap`) and the magic tavern keep their own handling: grand-city
  changes skip those buildings or compose with them, never fight them.
- Winter: every new roof set has a snow twin, as family 70 does; seasons rebuild the batch (`seasonReskin.js`).
- New rules get a codex card; a players' change gets a `CHANGELOG.md` line.

## Approaches considered

1. **Higher-resolution texture pack only** (sharper roofs and walls). Cheap, but the Cartographer picture's problem is
   not resolution: it is uniform height, uniform material and no vertical accents. A sharper flat carpet is still flat.
2. **Hand-made replacement models per building** (as some DFU model mods do). The strongest result per
   building, but hundreds of models, a long art pipeline, and licences to check. Out of reach for this group.
3. **Procedural dressing over the classic buildings** (chosen). Keep every classic model, its doors and its interior,
   and add what composition needs: roof materials by rank and region, roof furniture, extra storeys, towers, smoke,
   trees, a far skyline. All deterministic, all in the palette, each part behind its own switch.

## The design

Six parts, shipped in this order, each behind its own switch so it can be judged alone. Part 0 comes first.

### Part 0: the test bench (and a look before building)

`tools/cityShots.mjs` (a sibling of `tools/wildLandsShots.mjs` that reads a spots file and takes `SHOT_EXE`) with
`tools/citySpots.json`: Daggerfall, Wayrest, Sentinel (capitals), a market town, a village, a desert town and a
Wrothgarian town, each from the street (eye 1.7 m), a rooftop (24 m), high (70 m) and from the road outside (300 m
off). Before shots go to the owner with this document. Every later part is judged by before/after pairs from it.

### Part 1: Roof sets by rank and region (switch `city-roofs`)

- **New roof art**, painted in code like the port and capital art (`dfLook` at upload, archive in the pseudo-archive
  range): blue-grey slate, dark slate, fish-scale slate (towers), terracotta pantile, weathered cedar shingle, lead
  (domes and flat roofs), each with a snow twin. Studio art can replace any of them later (`public/art/studio/`).
- **The pick**: `roofOf(location, block, recordIndex, buildingType, climate)` in `src/world/city/roofLaw.js`, pure. A
  location's rank (hamlet, village, town, city, capital, from its type and building count) and its region's palette
  give a weighted set; the record's hash picks within it, so neighbours vary but a street keeps a family look.
  Temples, palaces and guild halls take the set's best material.
- **Applied through a per-building resolver** in the static batch, so the batch keeps one draw per texture. The roof's
  UVs are untouched: the new pictures tile on the classic UVs.
- Player homes keep their chosen roof (their `homeLook` wins), Cromwark ruins keep theirs.

### Part 2: Roof dressing (switch `city-roof-dressing`)

From the roof faces of each building (family 69/70), find the ridges, eaves and gable ends, then add:

- **Chimney stacks** on ridges and gable ends (one to three per house, stone or brick by region), with a cap.
- **Dormers** on long roof slopes of two-storey houses in towns and cities.
- **Ridge caps and finials**, gable crosses on temples, weather vanes on guild halls.
- **Eaves** a few hands deeper, so roofs cast a line of shadow on the walls.

Built in `src/world/city/roofDress.js` as extra geometry per building, merged into the same batch, added to the
collider only where it stands proud of the roof (stacks; dormers are inside the roof's own silhouette). Chimney tops
are recorded on the home frame for Part 5's smoke.

### Part 3: Taller houses (switch `city-storeys`, online-forced)

In towns and cities, a share of houses (by rank: none in hamlets, about a third in cities, half in capitals, more near
the centre) gains one or two storeys:

- The mesh is cut at the eave line: everything above it (the roof) moves up by a storey, and a band of wall is built
  round the eave outline in the building's own wall texture, with windows in the building's own window picture.
- **Jettying** (an upper floor stepping out over the street by half a metre) in High Rock and the Wrothgarians,
  plastered or timbered walls by region; flat walls in Hammerfell.
- Doors, signs and the ground floor never move. The extra storey is outside only.
- Goes through the ruin carver's seam (`pixelBuild.js:447`), so the collider, the home frame box, the shadow cells and
  the window-room pass (`realWindows.js`) all see the taller mesh. The home frame's box grows, so banners, festival
  dressing and event smoke follow.
- Never on: player homes (their owners chose a house; they keep it as it was), the magic tavern, ruins, and guild halls whose banner
  would end up under a jetty (the builder checks).

### Part 4: Towers and spires (switch `city-towers`, online-forced)

The skyline's punctuation, built from `capitalShapes.js` (moved to a shared place, textured with the Part 1 art and
painted stone):

- **Temples** gain a bell tower or a spire beside or over the entrance gable; the Nine's chapels a lantern tower.
- **Palaces and castles** gain corner turrets with pointed roofs and a keep tower over the hall.
- **Guild halls** (the seven Bunnyfall guilds and the classic ones) gain a small tower or a cupola with their colour.
- **City walls** gain round or square towers at their corners and gatehouse towers at the gates (models 446/447).
- **A clock or watch tower** stands in the largest open square of each city and capital, at most one per town.

Each tower's footprint is checked against doors (a clear lane in front of every door), streets (`roads` and the town's
walkable grid), flats and the other buildings' foot rects. A tower that cannot be placed is skipped, never squeezed.
Heights scale with rank: a village chapel's spire 15 m, a capital temple's tower 45 m.

### Part 5: A living city's air (switch `city-air`, visual only)

- **Chimney smoke** from Part 2's chimney tops: thin, wind-bent columns, more in winter, mornings and evenings, none
  in the heat of a desert afternoon. Drawn with the event smoke columns' code at a smaller scale, capped per pixel.
- **Street trees**: cypress, plane and fruit trees in squares and along the inside of the walls, picked by climate,
  using the low-poly trees (`lowPolyTrees.js`), kept off streets, doors and flats.
- **Aerial perspective over land**: a height-aware haze that cools and lightens distant towns and hills (the blue
  mountains behind the reference city), in `fogGlsl.js` for every outdoor lane, switchable on its own.

### Part 6: The far skyline (switch `city-far`, visual only)

Beyond the streamed square, each city and capital within the Land View distance draws a coarse twin: its walls, its
largest roofs as blocks, its towers (Part 4) as silhouettes, on the far ring's ground. The `landmarkFar.js` pattern,
with a budget per frame. Riding toward Daggerfall, you see its towers long before its gates.

## Climates and regions (the pick tables, a start for the builder)

| Region kind | Hamlet | Town | City and capital | Towers |
|---|---|---|---|---|
| High Rock (temperate) | thatch, sod | cedar shingle, red tile | blue slate, dark slate, a little tile | fish-scale slate spires, pale stone |
| Wrothgarian (mountain) | sod, shingle | dark slate | dark slate | squat square towers, steep roofs |
| Hammerfell (desert) | flat mud | terracotta, flat plaster | flat plaster, lead domes | domes with spires (the BC `domeModel`), minarets |
| Swamps and woods | reed thatch | grey tile, shingle | grey tile, slate | timber belfries |

## Calls made by the designer (open to the owner)

- **Taller houses are online-forced** (they change the collider: everyone must agree where a roof is). Dressing and
  roofs are online-forced too so screenshots match; smoke, trees, haze and the far skyline are per player.
- **Player homes are never reshaped or re-roofed** by this project; their owner's look wins.
- **The share of tall houses and the tower heights** are set against the probe's shots, owner approved per part.
- **Climbing onto roofs and towers** stays as today: wherever the motor's 70-degree rule allows; no new traversal.

## Left to the builder

- The roof-ridge finder's tolerance on the classic meshes (some roofs are hipped, some flat, some one-sided).
- Exact rank thresholds (building counts) and the region-to-palette map for regions not listed.
- Polygon counts, the smoke particle budget, the far skyline's LOD.
- Tests: node tests for determinism (same building, same roof, storey and tower everywhere), for doors (no new face
  within a lane in front of any door), and the probe as the visual check.

## Later projects (not this design)

1. Terraced and hill cities: reshaping the ground under the large towns so an old town climbs to its palace.
2. Market stalls, awnings, washing lines, carts and barrels in the streets.
3. Night: lit windows on the new storeys, lanterns on towers, a lit city on the horizon.
