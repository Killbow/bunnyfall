# Grand Cities: towns that look like cities

Design, 2026-12-06. Status: direction and order approved by the owner; each part is approved on its before/after shots.

## Intent and the why

The Wild Lands pass made the land worth riding through. The towns at the end of the ride are still Daggerfall's: a
flat carpet of one- and two-storey boxes on a grid of empty paving, the same wall and roof pictures repeated, nothing
taller than a house, nothing in the streets, nothing green inside the walls, and a hundred people spread over a
capital. The owner held up two pictures: a modern open-world city (pale stone, steep blue slate, half-timbered upper
floors, bell towers and a cathedral over a terraced old town, cypresses, smoke, mountains in haze) beside a Daggerfall
Cartographer view of Daggerfall city. Their words: "we need to somehow bridge the two", and in review: "its not only
about the color of the roofs, its everything about the cities that looks bad", and "verticality and better crowding
and decorations too".

As with the Wild Lands, the reference is a **philosophy, not graphics**. What makes the modern city read as a city is
composition and density, and both survive 64-pixel textures and low polygons. Below, the city is read layer by layer,
from the skyline down to the cobbles; every layer has a part.

## The audit: every layer, side by side

| Layer | The modern city | Daggerfall's city today | Part |
|---|---|---|---|
| Skyline | Bell towers, a cathedral, a keep and turrets rise far above the roofs; one building owns the view | Nothing above roof height but the odd castle | 1 Towers |
| Height | Three and four storeys, upper floors jutting over the street, houses of different heights side by side | One or two storeys, all the same height | 2 Taller houses |
| Roofs | Steep slate and tile, dormers, chimneys, ridge caps, deep eaves | Four roof pictures per climate, mostly thatch; bare planes | 3 Roofs |
| Walls | Stone plinths, timber framing, plaster, quoins, shutters, recessed windows, balconies, ivy | One 64-px wall picture tiled flat over the whole face; windows painted on | 4 Facades |
| Ground | Cobbled lanes with kerbs and gutters, squares, steps, walls and gardens behind houses | Wide flat paving squares, grass carpet between houses, buildings standing on the ground with no foot | 5 Streets |
| Density | Houses shoulder to shoulder, the street a continuous frontage; crowds in squares | Gaps between houses, lots of empty ground; about 96 walkers in all of Daggerfall | 6 Crowding |
| Things | Stalls and awnings, carts, barrels, crates, signs on brackets, lanterns, banners, washing, flowers, wells, statues | Almost nothing between the houses | 7 Street dressing |
| Air | Chimney smoke, trees in squares, blue haze on far towers and mountains | Smokeless chimneys, no street trees, fog only by distance | 8 City air |
| Distance | The city is on the horizon before you reach it | Towns exist only inside the streamed square | 9 Far skyline |

## What is there today (checked against the code)

- **Pipeline.** `layoutLocation` lays out the RMB blocks (`src/world/locationLayout.js:20`), `pixelBuild.js:438-482`
  loops every placed model, applies the climate swap (`remapSubMeshes`, `:444`), records a home frame per building
  (`pixelHomeFrames`, `:465`: box, foot rects, `buildingType`, faction, parts) and merges the model into one
  `StaticBatchBuilder` per pixel (`addStatic`, `:369`, `:480`). One draw per texture per pixel.
- **Two seams already exist** for changing one building:
  - Geometry: the Cromwark ruin carver rewrites a building's mesh before it is batched (`pixelBuild.js:447-451`,
    `src/world/wild/cromwarkRuins.js`). Taller houses, facades and roof dressing can go through the same seam, so the
    collider, the shadow cells and the home frame see the new mesh.
  - Textures: `StaticBatchBuilder.add` takes a key resolver per model (`src/render/staticBatch.js:110`); `addStatic`
    already switches between two (`pixelBuild.js:369`). A resolver per building varies roofs and walls and keeps the
    batch. (Player homes use `homeLookRemap` and leave the batch; that stays as it is.)
- **Faces know what they are.** Classic models keep roofs in texture family 69 (70 in winter), and `homeLookPart`
  (`src/world/homeLook.js:14`) already classifies roof, wall, window and door faces.
- **The roof pictures are few.** Each climate set has four 64x64 roofs (checked in ARENA2): temperate 369 is thatch,
  sod, red tile and brown shingle; 169 mountain is the same four; 069 desert is mud, mossy mud, a pink pattern and
  thatch; 469 swamp has the only grey tile. There is **no slate anywhere**, and Vanilla Enhanced does not replace roofs.
- **Beautiful Cities and Villages** (on by default) replace layouts and add hills, domes with spires and DET chimney
  flues (`townStandIns.js`, `detStandIns.js:189-200`), but their smoke markers are not carried: chimneys are
  smokeless (`vendor/beautiful-cities/README.md:84`).
- **A procedural architecture kit exists and is unused in the world.** `src/world/capitalShapes.js` has `taper`, `cap`,
  `roundTower`, `squareTower`, `pyramid`, `gableRoof`, `dome`, `crenels`, `wallRun` on `MeshBuilder`; only the menu's
  Imperial City uses it (`src/ui/introCity.js`). Its output is what `addStatic` and `registerCustomModel` take.
- **People.** Walkers follow classic Daggerfall: `POP_PER_16_BLOCKS = 24` (`src/characters/townPopulation.js:7`), so an
  8x8 capital holds about 96, seen within 120 m (`POP_VISIBLE_RANGE`).
- **Smoke columns from house tops exist**: `eventPillarHost.js:49-66` already picks house tops from `homeFrames` and
  draws small columns for world events.
- **Air.** `fogGlsl.js` is distance fog only; there is no height fog or aerial colour shift on land. Sun shadow
  cascades reach 240 m (`shadowPass.js:40`).
- **Distance.** Towns draw only inside the streamed square (`landView.js`, default 5 pixels with enhanced outdoors).
  The far ring is heights and colours only. Landmarks already have far twins (`src/world/landmarks/landmarkFar.js`),
  the pattern for a far skyline.

## Goals

1. From a rooftop or a hill, a city reads as a city: a dense roofscape of varied, dressed roofs at varied heights,
   broken by towers and spires, with one or two buildings that own the skyline.
2. From the street, a city feels built up and lived in: continuous frontages, facades with depth, cobbled lanes, things
   in the street, and enough people that a square feels busy.
3. Town rank shows at a glance: a hamlet is low, loose, thatch and sod; a market town is tighter, shingle and tile; a
   capital is tall, packed, slate and stone, with towers. Each region keeps its own materials and shapes.
4. A city is visible from the road before you reach it: its towers stand on the horizon.

## Non-goals

- Interiors. A taller house is taller outside only; its door and interior are unchanged.
- Moving or removing any classic building, street or block. New things are added into empty ground only.
- Terraced or hill-built cities (reshaping the ground under towns): the ground law keeps towns level; a later project.
- NPC behaviour (schedules, talk, crime). Part 6 changes how many walk, not what they do.

## Anti-goals (a failure even if it works)

- A modern or photoreal look. Everything stays in Daggerfall's palette and pixel scale: new pictures go through
  `dfLook` at 64 px, new geometry is low-poly.
- Players seeing different towns. Every roof, storey, tower, infill house and prop is a pure function of world data
  (location, block, record index, climate, season), never of saved player state.
- A door, a sign, a quest marker, a player home's chosen look, a guild banner, a market stall or a decor piece moved, buried
  or blocked. A street walkers and journeys use, closed.
- A new wall you can walk into that you cannot see, or a tower you can see and walk through.
- A frame-rate loss a mid-range PC notices inside Daggerfall, Wayrest or Sentinel (the densest towns).

## Constraints (from the code)

- Host files do not grow: new modules under `src/world/city/`, wired by a line or two in `pixelBuild.js`,
  `exterior.js` and the frame code (`tools/worldBudgetCheck.mjs`).
- Every new switch is a row in `src/mods/features.js` (group `world`, store `prefs`, `online: true` for anything that
  changes colliders), with a reader beside `rockPaintOn` in `src/scenes/shared.js`.
- Geometry that changes collision goes into the collider from the same mesh, in both exterior paths: the streamed
  world (`pixelBuild.js`) and the classic exterior (`src/scenes/exterior.js:773`, `:937`).
- Anything placed in the street keeps out of the walkers' nav grid lanes (`src/world/cityNavigation.js`) or updates
  the grid, so townsfolk, guards, wagons and Travel Options journeys never walk through it or get stuck on it.
- Ruined Cromwark towns, a player home's chosen look (`homeLookRemap`), the magic tavern, merchant stalls (`src/trade/counter/counterStallWorld.js`),
  yards and festivals keep their own handling: grand-city changes skip those places or compose with them.
- Winter: every new picture has a snow twin, as family 70 does; seasons rebuild the batch (`seasonReskin.js`).
- New rules get a codex card; a players' change gets a `CHANGELOG.md` line.

## Approaches considered

1. **Higher-resolution texture pack only.** Cheap, but the problem is not resolution: it is uniform height, uniform
   materials, empty ground and no vertical accents. A sharper empty carpet is still an empty carpet.
2. **Hand-made replacement models per building** (as some DFU model mods do). The strongest result per building, but
   hundreds of models, a long art pipeline and licences to check. Out of reach for this group, and it still leaves
   the streets empty.
3. **Procedural dressing over the classic towns** (chosen). Keep every classic model, its doors and its interior, and
   add what composition and density need: towers, storeys, roof and wall materials, facade depth, street surfaces,
   infill, props, people, smoke, trees and a far skyline. All deterministic, all in the palette, each part behind its
   own switch, and each part judged on its own before/after shots.

## The design

Ten parts. Part 0 comes first; after it, the order is by how much each changes the picture for its cost, and the owner
may reorder.

### Part 0: the test bench

`tools/wildLandsShots.mjs` with `SHOT_SPOTS=tools/citySpots.json SHOT_OUT=tools/shots/city`: Daggerfall, Wayrest and
Sentinel (capitals), Midbury (a large town), Arkbridge (a village), Alik'ra (desert) and Wrothgaria (mountains), each
from a rooftop (24 m) and from high (70 m), the capitals from the street too. Every later part is judged by
before/after pairs from it.

### Part 1: Towers and spires (switch `city-towers`, online-forced) - verticality

The skyline's punctuation, built from `capitalShapes.js` (moved to a shared place, textured with Part 3's art and
painted stone):

- **Temples** gain a bell tower or a spire by the entrance gable; the Nine's chapels a lantern tower.
- **Palaces and castles** gain corner turrets with pointed roofs and a keep tower over the hall.
- **Guild halls** (the seven Bunnyfall guilds and the classic ones) gain a small tower or a cupola in their colour.
- **City walls** gain round or square towers at their corners and gatehouse towers at the gates (models 446/447), and
  stand taller in capitals.
- **A clock or watch tower** in the largest square of each city and capital, at most one per town.

Each tower's footprint is checked against doors (a clear lane in front of every door), streets, flats and the other
buildings' foot rects. A tower that cannot be placed is skipped, never squeezed. Heights scale with rank: a village
chapel's spire 15 m, a capital temple's tower 45 m, the palace keep the tallest thing in town.

### Part 2: Taller houses (switch `city-storeys`, online-forced) - verticality

In towns and cities, a share of houses (none in hamlets, about a third in towns, half in cities, more near the centre
and on main streets, so the town rises toward its heart) gains one or two storeys:

- The mesh is cut at the eave line: the roof moves up by a storey, and a band of wall is built round the eave outline
  in the building's own wall picture, with windows in its own window picture.
- **Jettying** (an upper floor stepping out over the street by half a metre) in High Rock and the Wrothgarians; flat
  walls in Hammerfell.
- Doors, signs and the ground floor never move. The extra storey is outside only.
- Through the ruin carver's seam, so the collider, home frame box, shadow cells and window rooms (`realWindows.js`)
  see the taller mesh, and banners, festival dressing and event smoke follow the new roof.
- Player homes take part like any house (owner's call). Homes leave the batch (`homeLookRemap`), so their reshaped
  mesh is uploaded on its own. Their yards keep measuring the original ground floor: the yard lot and foot rects
  (`src/homes/homeYards.js` `yardLot`, `modelFootRects`) are taken from the classic model, never from a jetty or
  dormer, so no decor piece an owner already placed becomes refused, buried or moved.
- Never on the magic tavern, ruins, and guild halls whose banner would end up under a jetty.

### Part 2c: Raised ground (switch `city-terraces`, online-forced) - verticality

Asked for by the owner after Part 2: "currently daggerfall cities are all on a flat plane, i want verticality in
cities, raised elevation, raised parts with stairs that go up them". Real hill towns step up their ground: an upper
town on a rise, terraces held by retaining walls, stepped streets, and the castle or the great church on top.

Today every town is one flat plane: `blendLocationTerrain` (`src/world/terrainTiles.js`) sets the whole location rect
to one height and every model, flat and light sits at `locLocal[1]`.

**The shape (a pure function of world data, like the towers and storeys):**

- **Levels on the ground tile grid.** Each 6.4 m ground tile of the town (the grid of the street painting and of the
  height samples) gets a level 0..n, one level = two storeys (6.4 m: real cliffs and long stairways, owner's call).
  Hamlets and villages: none. Towns: up to 1. Cities: up to 2, capitals 3 (by `townRank`, as the storeys are).
- **Where the high ground goes** (owner's call: the land and a crown): the land the town was flattened from leans one way (the rim heights round the
  location rect); the uphill side rises. On top of that, the town's crown (the palace or castle, else the largest
  temple, else the centre) sits on the highest level, so the town climbs toward its heart as Parts 1 and 2 do.
- **Edges never cut what stands.** Every model (a building's parts together), the ground before each of its doors, a
  harbour and a merchant yard keep one level; edges run between them, on tile lines. The plan names each model's
  level (`models`), and the game lifts it by that, not by the ground under its middle. The wall's, fields' and empty
  blocks, one tile round them, and water that shows stay on the ground. Where a raised model hangs over lower ground
  (Castle Daggerfall's walls and towers in their moat), **stone plinths** carry it from the ground up. Yard lots are
  not held (they glued whole streets into one piece); yard decor follows the ground under each piece instead.
- **Where a street crosses an edge: a ramp or stairs** (owner's call: smoother paths). A ramp is a sloped street,
  four tiles a level (6.4 m over 25.6 m), wherever the street has the room; stairs run two tiles where it has not.
  Up to three tiles wide, centred on the crossing, laid on the low side, cut into the high side or across the edge.
  A walker steps off a flight's foot sideways (the parapet is open there).
- **Every place stays reached.** A place is an open street tile or the ground at a door. Walkers cross between tiles
  through open nav cells side by side (an alley, a gatehouse, a courtyard half built over count, a nook behind a
  house is no place). Any place the flat town reached is still reached, by flat ground or flights. Where one is cut
  off, the cut-off part moves (down to its neighbour, or up one level once), never the whole terrace; only a part
  that cannot move erodes the ground across it, a unit a round.
- **Elsewhere an edge is a retaining wall** in the town wall's stone for the climate (sandstone in the desert), with
  a parapet on the high side on every edge, open only at stairs and ramps (owner's call: nobody falls).
- **The raised ground wears the same street tiles**: its top is drawn by the terrain shader, which paints by the
  ground's own x and z (`vLocalXZ / uTileSize`), so the cobbles, grass and paths carry straight on up.

**How the game takes it:**

- **One height for everyone.** The ground height every system reads (`terrainHeightWorld.js` `heightAt`: the player,
  town walkers, horses, merchants, camps, events, arrows, rain, about 60 readers) returns the terrace top, through a
  per-pixel override like the deep waters' `floorLocalY`. Readers need no change of their own.
- **What stands on a tile rises with it**: models (with their colliders, doors, home frames, signs, banners, storeys
  and roofs), flats, lights, NPC spots, animals, wells, ground towers. Interiors do not change: the door back out
  lands on the terrace.
- **Walls and parapets are colliders**, so nobody walks up a wall or falls off an edge. Town walkers' paths are cut
  at edges and joined at stairs.
- **Player homes ride with their house.** The house rises with its level, and its yard decor with it (pieces are
  saved relative to the house). The raised tops are solid, so the decor tool's aim lands on them and a new piece sits
  on the ground where it is put. A piece saved before the terraces on a lot that crosses an edge keeps its old height
  over the house and may float or sink; its owner moves it. (Shifting saved pieces by the ground under them would mean
  changing what every piece's saved height means, on the server and in the tool, for a handful of yards.)
- **Placed by the ground under them:** flats, lights, hearths, NPC spots, animals, springs, windmills, the clock tower,
  the Gothway boards and the festival's witch dressing (a spot over an edge from its door is no spot).
- Off, on the classic skin, or on the dev scene: the town is flat, as today. The far ring keeps the flat town until
  the pixel is built.

**Steps:** (1) the planner (`src/world/city/terraces.js`, `terraceKit.js`; `tools/terraces.test.mjs`; review renders by
`tools/cityPlan.mjs`), approved by the owner before anything else; (2) the game: height
override, lifts, wall, parapet, stair and ramp meshes, colliders, walker paths; (3) an audit of every placer that
reads `locLocal[1]` rather than the ground height, then a browser walk through Daggerfall, Sentinel and a port.

### Part 3: Roofs (switches `city-roofs`, `city-roof-dressing`)

- **New roof art**, painted in code like the port and capital art (`dfLook` at upload): blue-grey slate, dark slate,
  fish-scale slate (towers), terracotta pantile, weathered cedar shingle, lead (domes and flat roofs), each with a snow
  twin. Studio art can replace any of them later (`public/art/studio/`).
- **The pick**: `roofOf(location, block, recordIndex, buildingType, climate)` in `src/world/city/roofLaw.js`, pure. A
  location's rank and its region's palette give a weighted set; the record's hash picks within it, so neighbours vary
  but a street keeps a family look. Temples, palaces and guild halls take the set's best material. Applied through a
  per-building resolver, so the batch keeps one draw per texture.
- **Dressing**: chimney stacks on ridges and gable ends, dormers on long slopes, ridge caps and finials, gable crosses
  on temples, weather vanes on guild halls, eaves a few hands deeper so roofs throw a shadow line on the walls.
  Chimney tops are recorded on the home frame for Part 8's smoke.

### Part 4: Facades (switch `city-facades`)

The walls are where the eye sits from the street, and today they are one picture stretched flat:

- **Wall pictures by building and rank**: new painted walls (dressed limestone, whitewashed plaster, timber framing in
  three patterns, brick, rubble stone), picked like the roofs, so neighbouring houses differ.
- **Depth**: a stone plinth along the foot of every wall (so a building meets the ground), corner quoins, string
  courses between storeys, window frames and sills standing a few centimetres proud, shutters beside some windows,
  door surrounds and steps, small balconies on upper floors in towns and cities.
- **Life on the walls**: ivy on some walls in temperate towns, flower boxes under some windows, lanterns on brackets
  beside inn and shop doors.

Built from the wall faces of each building (family test as `homeLookPart`), merged into the batch. Thin details stay
out of the collider; plinths and steps go in.

### Part 5: Streets and ground (switch `city-streets`)

- **Lanes and squares**: the paving picture varies by town rank and part of town (cobbles in streets, large flags in
  squares, packed earth in villages), with kerb stones and a gutter where paving meets a wall or the grass.
- **Gardens and yards**: grass between houses becomes kitchen gardens, yards with fences and low walls, a well, a
  woodpile, so open ground reads as used, not left over.
- **Steps and edges**: where a building's floor stands above the ground, a step or a plinth instead of a floating
  edge; where a Beautiful Cities hill meets a street, a retaining wall.

Ground pictures through the terrain tile path (the ground set's records, as the winter Vanilla Enhanced change did);
fences, walls and steps as batched geometry kept off the nav grid's lanes.

### Part 6: Crowding (switches `city-infill`, online-forced, and `city-crowds`) - density

Two kinds of crowding:

- **Built density (infill)**: empty lots along streets in towns and cities fill with narrow houses, lean-tos,
  workshops and garden walls, so a street reads as a continuous frontage. Infill is outside-only (no door that opens;
  a shuttered or barred door), built from the classic house models where one fits the lot, else from the kit. The lot
  finder keeps every street lane of the nav grid, every door's lane, every flat and every quest site free; capitals
  fill most, villages not at all.
- **People**: more walkers in towns and cities, scaled by rank and hour (busy at midday and market days, thin at
  night): a start of two to three times `POP_PER_16_BLOCKS` in capitals, with standing groups in squares and by stalls,
  within a budget per graphics preset (the people lane draws billboards; the count is what costs). Classic offline
  mode keeps Daggerfall's number.

### Part 7: Street dressing (switch `city-props`) - decorations

Things in the street, placed by rules, never by hand:

- **Markets**: in the largest squares, stalls with striped awnings, crates of produce, sacks, barrels and a cart, more
  on market days (the town economy's calendar).
- **By doors**: hanging signs on brackets (by building type: an anvil, a tankard, a bottle), barrels and crates by shops
  and inns, benches by taverns, hay and a trough by stables.
- **Across lanes**: washing lines and bunting between close upper floors, banners of the region on main streets and the
  palace approach.
- **Landmarks of a square**: a well or a fountain, a statue on a plinth, a market cross, a pillory by the guard house.
- **Edges**: lamp posts along main streets (lit at night through the street lights' existing lane, `cityLights.js`),
  fences and hedges on garden edges, flower tubs.

Props that a body could walk into are colliders; small ones are not. All are kept off the nav grid's lanes and doors'
lanes. The props are **generated models** (the owner asked for them), made in the next section's pipeline; the game's
own flats (barrels, crates, carts) fill in only where a generated piece is not made yet.

### The props pipeline (generated models for Parts 1, 6 and 7)

The way the home pieces are already made (`src/world/homeDecorModels.js` built in code, painted by
`homeDecorArt.js`, registered with `registerCustomModel`), applied to the town:

1. **Models in code**: `src/world/city/props/`, one file per family (market, signs, lights, water, monuments, yard,
   lanes, towers), built on `MeshBuilder` and the shapes kit (`capitalShapes.js`: `robedFigure` for statues, `dome`,
   `taper`, `wallRun` already exist). Metres, y up, standing on the ground at their origin, front toward -z. Low-poly:
   a budget per piece (a sign or a crate a few dozen triangles, a stall or a fountain a few hundred, a tower under two
   thousand).
2. **Pictures in code**: `src/world/city/propArt.js` paints each piece's pictures at 64 or 128 px and passes them
   through `dfLook`, so they sit in Daggerfall's palette with its grain. A seeded variant per piece (two to four:
   awning stripes, sign trades, barrel hoops, statue stone), a snow twin where snow lies, studio art can replace any.
   One new pseudo-archive range in `src/world/eliteGates/pseudoArchives.js` (checked by `pseudoArchiveCollisions`).
3. **Registered** as custom models (`registerCustomModel`, `climateFree: true`, ids in one new range), so the
   static batch, the collider, shadows and the decor scanner all treat them like any model.
4. **Reviewed before placed**: `tools/cityPropSheet.mjs` draws every piece and variant from three sides into one PNG
   with `tools/meshSheets.mjs`'s software renderer (seconds, no GPU). The owner approves the sheet; then the placement
   rules put them in towns and the probe shows them in place.
5. **First pieces**, in the order the parts need them: market stall with awning, handcart, hay wagon, barrel and crate
   stacks, sacks; hanging signs for each trade (smith, tavern, alchemist, armourer, general store, bank, library,
   guild); lamp post and bracket lantern (flames through `cityLights.js`); well, fountain, trough; statue on a plinth,
   market cross, pillory; bench, flower tub, flower box, woodpile, fence and hedge runs; washing line, bunting and
   banner poles; awnings over shop doors; and the Part 1 towers and Part 6 infill houses from the same kit.

The street pieces also join the home decor catalogue (owner's call), so players can place a fountain in their yard.

### Part 8: City air (switch `city-air`, visual only)

- **Chimney smoke** from Part 3's chimney tops: thin, wind-bent columns, more in winter, mornings and evenings, none in
  the heat of a desert afternoon. Drawn with the event smoke columns' code at a smaller scale, capped per pixel.
- **Street trees**: cypress, plane and fruit trees in squares, gardens and along the inside of the walls, by climate,
  using the low-poly trees (`lowPolyTrees.js`), kept off streets, doors and flats.
- **Aerial perspective over land**: a height-aware haze that cools and lightens distant towers, towns and hills (the
  blue mountains behind the reference city), in `fogGlsl.js` for every outdoor lane, switchable on its own.

### Part 9: The far skyline (switch `city-far`, visual only)

Beyond the streamed square, each city and capital within the Land View distance draws a coarse twin: its walls, its
largest roofs as blocks, its towers (Part 1) as silhouettes, on the far ring's ground. The `landmarkFar.js` pattern,
with a budget per frame. Riding toward Daggerfall, you see its towers long before its gates.

## Climates and regions (the pick tables, a start for the builder)

| Region kind | Hamlet | Town | City and capital | Towers | Walls |
|---|---|---|---|---|---|
| High Rock (temperate) | thatch, sod | cedar shingle, red tile | blue slate, dark slate, a little tile | fish-scale slate spires, pale stone | timber framing, plaster, limestone |
| Wrothgarian (mountain) | sod, shingle | dark slate | dark slate | squat square towers, steep roofs | rubble stone, dark timber |
| Hammerfell (desert) | flat mud | terracotta, flat plaster | flat plaster, lead domes | domes with spires (the BC `domeModel`), minarets | whitewash, sandstone |
| Swamps and woods | reed thatch | grey tile, shingle | grey tile, slate | timber belfries | timber, brick |

## Decided by the owner in review

- **Order**: towers first, then taller houses, then crowding and decorations; roofs, facades and the rest after.
- **Infill houses have no interiors.** Their doors are shut for good (a barred door, as some classic houses have).
- **The tower kit's look** (bell tower, chapel spire, keep, turret, wall tower, clock tower, cupola, as drawn by
  `tools/cityPropSheet.mjs` on 2026-12-06) is approved.
- **Street pieces join the home decor catalogue**: players may place the props pipeline's pieces in their yards.
- **Decor before the rest** (2026-12-06, after raised ground): "it still doesn't read as a busy city, it still isn't cool
  and fantasy enough". The owner chose:
  - **Lived-in streets with magic landmarks**: the streets fill with believable things (stalls, awnings, signs, carts,
    lanterns), and each city gets a few magical showpieces (a guild's lamp pylon, a shrine of the Divines, an enchanted
    fountain) and rune lanterns that light streets blue at night. Magic you notice, in Daggerfall's look.
  - **Crowds too**: Part 6's walkers come with the props, not later.
  - **Markets and doorsteps first**: the first sheet is stalls (four canvases and goods), crates, barrels, sacks, a
    handcart, nine trade signs, a bench, a flower tub and box, shop awnings, an oil lantern post, a rune lantern and a
    wall lantern (`src/world/city/props/`, pictures in `propArt.js`, archive 99190). Landmarks are the next sheet.
- **Player homes' exteriors change with the town**: storeys, roof dressing, facade details, roof and wall materials.
  A roof, wall, window or door picture the owner chose in the home's look still wins over the town's pick, and the
  yard and its decor are measured as before (Part 2).

## Calls made by the designer (open to the owner)

- **Online forcing**: everything that changes a collider or what stands where (towers, storeys, infill, props that
  block) is online-forced, so everyone agrees where a wall is. Pictures and facades are online-forced too so
  screenshots match. Smoke, trees, haze, the far skyline and the walker count follow each player's preset.
- **The shares** (tall houses, infill, props, walkers) and tower heights are set against the probe's shots, owner
  approved per part.
- **Climbing onto roofs and towers** stays as today: wherever the motor's 70-degree rule allows; no new traversal.

## Left to the builder

- The eave and ridge finder's tolerance on the classic meshes (hipped, flat and one-sided roofs).
- The lot finder for infill and props against the nav grid, doors, flats, quest sites and decor.
- Exact rank thresholds (building counts) and the region-to-palette map for regions not listed.
- Polygon counts, prop instancing, the smoke and walker budgets per preset, the far skyline's LOD.
- Tests: node tests for determinism (same building, same result everywhere), for doors and lanes (nothing new within
  a door's lane or a street lane), and the probe as the visual check.

## Later projects (not this design)

1. Terraced and hill cities: reshaping the ground under the large towns so an old town climbs to its palace.
2. Night: lit windows on the new storeys, lanterns on towers, a lit city on the horizon.
3. Districts with their own character (a docks quarter, a temple quarter, a slum) chosen from the blocks' kinds.
